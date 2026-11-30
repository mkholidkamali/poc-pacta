// POC 2 — boleh dibuang.
// Jalur payout rupiah. Dua mode:
//  - "simulasi" (default): meniru Xendit mode uji, termasuk nomor rekening "ajaib" untuk gagal.
//  - "xendit-test": Xendit Payouts v3 sungguhan, aktif kalau XENDIT_SECRET_KEY diisi.
//    Hanya menerima key mode uji (xnd_development_...), jadi POC ini tidak pernah memindahkan uang sungguhan.
import { randomUUID } from "node:crypto";
import type { Recipient } from "./policy.ts";

export type PayoutResult = {
  rail: "simulasi" | "xendit-test";
  payout_id: string;
  status: "SUCCEEDED" | "FAILED" | "PENDING";
  failure_code?: string;
};

// Sama dengan skenario uji di docs Xendit (docs.xendit.co/docs/test-scenarios-payouts).
const MAGIC_FAILURES: Record<string, string> = {
  "121212": "INVALID_DESTINATION",
  "999999": "REJECTED_BY_CHANNEL",
  "123456": "TEMPORARY_TRANSFER_ERROR",
  "98018521": "TRANSFER_ERROR",
};

export const railName = (): PayoutResult["rail"] => (process.env.XENDIT_SECRET_KEY ? "xendit-test" : "simulasi");

export async function payout(r: Recipient, amount: number, memo: string, idempotencyKey: string): Promise<PayoutResult> {
  return process.env.XENDIT_SECRET_KEY ? xendit(r, amount, memo, idempotencyKey) : simulate(r);
}

function simulate(r: Recipient): PayoutResult {
  const failure = MAGIC_FAILURES[r.account_number];
  const payout_id = "po-sim-" + randomUUID();
  return failure ? { rail: "simulasi", payout_id, status: "FAILED", failure_code: failure } : { rail: "simulasi", payout_id, status: "SUCCEEDED" };
}

const XENDIT = "https://api.xendit.co/v3/payouts";
const FINAL_FAIL = ["FAILED", "REJECTED", "CANCELLED", "REVERSED"];

async function xendit(r: Recipient, amount: number, memo: string, idempotencyKey: string): Promise<PayoutResult> {
  const key = process.env.XENDIT_SECRET_KEY!;
  if (!key.startsWith("xnd_development_")) throw new Error("POC ini hanya menerima key Xendit mode uji (xnd_development_...).");
  const headers = {
    Authorization: "Basic " + Buffer.from(key + ":").toString("base64"),
    "api-version": "2025-09-01",
    "content-type": "application/json",
  };
  const body = {
    reference_id: idempotencyKey,
    recipient: {
      type: "BUSINESS",
      business_name: r.holder,
      relationship: "SUPPLIER",
      account_details: {
        currency: "IDR",
        account_country: "ID",
        account_holder_name: r.holder,
        account_number: r.account_number,
        routing_type_1: r.routing_type,
        routing_value_1: r.routing_value,
      },
      // ponytail: alamat placeholder untuk mode uji; produksi butuh alamat asli penerima.
      address: { country: "ID", province_state: "DKI Jakarta", city: "Jakarta", street_line_1: "-", street_line_2: "-", postal_code: "10110" },
    },
    payout_details: { source_currency: "IDR", destination_currency: "IDR", destination_amount: amount },
    source_of_fund: "BUSINESS_REVENUE",
    purpose_code: "OTHER",
    description: memo.slice(0, 15),
  };

  const res = await fetch(XENDIT, { method: "POST", headers: { ...headers, "idempotency-key": idempotencyKey }, body: JSON.stringify(body) });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Xendit ${res.status}: ${data.error_code ?? ""} ${data.message ?? ""}`.trim());

  // Status awal selalu ACCEPTED; di mode uji biasanya final dalam beberapa detik.
  let p = data;
  for (let i = 0; i < 8 && p.status !== "SUCCEEDED" && !FINAL_FAIL.includes(p.status); i++) {
    await new Promise((ok) => setTimeout(ok, 1500));
    const g = await fetch(`${XENDIT}/${data.payout_id}`, { headers });
    if (g.ok) p = await g.json();
  }
  const status = p.status === "SUCCEEDED" ? "SUCCEEDED" : FINAL_FAIL.includes(p.status) ? "FAILED" : "PENDING";
  return { rail: "xendit-test", payout_id: data.payout_id, status, failure_code: p.failure_code ?? undefined };
}
