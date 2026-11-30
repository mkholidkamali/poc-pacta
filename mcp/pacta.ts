// POC 2 — boleh dibuang.
// Inti PACTA. Aturan ada di rules.json (hanya finance yang mengubah), state di data/state.json,
// log audit berantai di data/audit.jsonl. Dipakai MCP server (agent) dan CLI finance.
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { decide, dayKey, emptyState, rupiah, usedToday, type Decision, type Rules, type State } from "./policy.ts";
import { payout, railName, type PayoutResult } from "./rails.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = process.env.PACTA_DATA_DIR ?? join(HERE, "data");
const RULES_FILE = process.env.PACTA_RULES ?? join(HERE, "rules.json");
const STATE_FILE = join(DATA, "state.json");
const AUDIT_FILE = join(DATA, "audit.jsonl");
const ANCHOR_FILE = join(DATA, "anchors.jsonl");

export const AUDIT_PATH = AUDIT_FILE;
export const loadRules = (): Rules => JSON.parse(readFileSync(RULES_FILE, "utf8"));

// Untuk demo: mulai dari nol (hapus state, log audit, dan catatan anchor lokal).
export function resetAll() {
  for (const f of [STATE_FILE, AUDIT_FILE, ANCHOR_FILE]) rmSync(f, { force: true });
}
const loadState = (): State => (existsSync(STATE_FILE) ? { ...emptyState(), ...JSON.parse(readFileSync(STATE_FILE, "utf8")) } : emptyState());
function saveState(s: State) {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}

// ---------- Log audit berantai ----------
// Setiap entri memuat hash entri sebelumnya. Mengubah satu entri lama merusak semua hash
// sesudahnya, jadi log tidak bisa diubah diam-diam. Hash bisa dicatat on-chain sebagai bukti.
export type AuditEntry = {
  seq: number;
  time: string;
  actor: "agent" | "finance";
  action: string;
  detail: Record<string, unknown>;
  prevHash: string;
  hash: string;
};

export const readAudit = (): AuditEntry[] =>
  existsSync(AUDIT_FILE) ? readFileSync(AUDIT_FILE, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];

const hashOf = (e: Omit<AuditEntry, "hash">) => "0x" + createHash("sha256").update(JSON.stringify(e)).digest("hex");

function audit(actor: AuditEntry["actor"], action: string, detail: Record<string, unknown>): AuditEntry {
  const prev = readAudit().at(-1);
  const base = { seq: (prev?.seq ?? 0) + 1, time: new Date().toISOString(), actor, action, detail, prevHash: prev?.hash ?? "0x0" };
  const entry = { ...base, hash: hashOf(base) };
  mkdirSync(DATA, { recursive: true });
  appendFileSync(AUDIT_FILE, JSON.stringify(entry) + "\n");
  return entry;
}

export function verifyAudit(): { ok: boolean; count: number; brokenAt?: number } {
  const log = readAudit();
  let prevHash = "0x0";
  for (const { hash, ...base } of log) {
    if (base.prevHash !== prevHash || hashOf(base) !== hash) return { ok: false, count: log.length, brokenAt: base.seq };
    prevHash = hash;
  }
  return { ok: true, count: log.length };
}

// Catat hash on-chain (Base Sepolia) sebagai bukti audit. Ini pencatatan, bukan pembayaran.
// Opsional: aktif kalau ANCHOR=1 dan RPC + ANCHOR_PK (atau AGENT_PK) ada.
// ponytail: satu transaksi per keputusan; produksi sebaiknya satu Merkle root per jam.
async function anchor(entry: AuditEntry): Promise<string | undefined> {
  const pk = process.env.ANCHOR_PK ?? process.env.AGENT_PK;
  if (process.env.ANCHOR !== "1" || !pk || !process.env.RPC) return undefined;
  try {
    const { createWalletClient, http } = await import("viem");
    const { privateKeyToAccount } = await import("viem/accounts");
    const { baseSepolia } = await import("viem/chains");
    const account = privateKeyToAccount(pk as `0x${string}`);
    const wallet = createWalletClient({ account, chain: baseSepolia, transport: http(process.env.RPC) });
    const tx = await wallet.sendTransaction({ to: account.address, value: 0n, data: entry.hash as `0x${string}` });
    const link = `https://sepolia.basescan.org/tx/${tx}`;
    appendFileSync(ANCHOR_FILE, JSON.stringify({ seq: entry.seq, hash: entry.hash, tx, link }) + "\n");
    return link;
  } catch (e) {
    console.error("anchor gagal:", (e as Error).message);
    return undefined;
  }
}

function addSpentBy(state: State, day: string, recipientId: string, amount: number) {
  state.spentBy[day] ??= {};
  state.spentBy[day][recipientId] = (state.spentBy[day][recipientId] ?? 0) + amount;
}

// ---------- Aksi agent ----------
export type PayResult = {
  result: Decision["result"] | "GAGAL";
  code: string;
  message: string;
  to: string;
  amount: number;
  hold_id?: string;
  payout?: PayoutResult;
  audit: { seq: number; hash: string; anchor?: string };
};

export const preflight = (to: string, amount: number): Decision => decide(loadRules(), loadState(), { to, amount }, new Date());

export async function pay(to: string, amount: number, memo = "", reference?: string): Promise<PayResult> {
  const rules = loadRules();
  const state = loadState();
  const now = new Date();
  const day = dayKey(now);
  let out: Omit<PayResult, "audit">;

  // Invoice yang sama tidak boleh dibayar dua kali, misalnya saat agent mencoba ulang.
  if (reference && state.paidRefs[reference]) {
    out = { result: "DITOLAK", code: "AlreadyPaid", message: `Invoice ${reference} sudah dibayar (${state.paidRefs[reference]}).`, to, amount };
  } else {
    const d = decide(rules, state, { to, amount }, now);
    const name = d.recipient?.name ?? to;
    if (d.result === "DITOLAK") {
      out = { result: "DITOLAK", code: d.code, message: d.message, to: name, amount };
    } else if (d.result === "DITAHAN") {
      const hold = { id: "hold-" + randomUUID().slice(0, 8), recipientId: d.recipient!.id, amount, memo, reference, createdAt: now.toISOString(), day };
      state.holds.push(hold);
      saveState(state);
      out = { result: "DITAHAN", code: d.code, message: d.message, to: name, amount, hold_id: hold.id };
    } else {
      const p = await payout(d.recipient!, amount, memo, reference ? `pacta-${reference}` : `pacta-${randomUUID()}`);
      if (p.status === "FAILED") {
        out = { result: "GAGAL", code: p.failure_code ?? "PAYOUT_FAILED", message: `Lolos aturan, tapi transfer gagal di jalur payout (${p.failure_code}). Tidak ada uang keluar.`, to: name, amount, payout: p };
      } else {
        state.spent[day] = (state.spent[day] ?? 0) + amount;
        addSpentBy(state, day, d.recipient!.id, amount);
        if (reference) state.paidRefs[reference] = p.payout_id;
        saveState(state);
        out = { result: "LOLOS", code: "OK", message: p.status === "SUCCEEDED" ? "Transfer berhasil." : "Transfer diterima, menunggu status akhir dari bank.", to: name, amount, payout: p };
      }
    }
  }

  const e = audit("agent", "pay", { to: out.to, amount, memo, reference, result: out.result, code: out.code, hold_id: out.hold_id, payout_id: out.payout?.payout_id, rail: out.payout?.rail });
  return { ...out, audit: { seq: e.seq, hash: e.hash, anchor: await anchor(e) } };
}

export function status() {
  const rules = loadRules();
  const state = loadState();
  const now = new Date();
  return {
    paused: state.paused,
    rail: railName(),
    day: dayKey(now),
    usedToday: usedToday(state, now),
    dailyLimit: rules.dailyLimit,
    perTxLimit: rules.perTxLimit,
    holds: state.holds.map((h) => ({ ...h, recipient: rules.recipients.find((r) => r.id === h.recipientId)?.name })),
  };
}

export function rulesSummary() {
  const rules = loadRules();
  const state = loadState();
  return {
    currency: rules.currency,
    perTxLimit: rupiah(rules.perTxLimit),
    dailyLimit: rupiah(rules.dailyLimit),
    perRecipientDailyLimit: rules.perRecipientDailyLimit ? rupiah(rules.perRecipientDailyLimit) : "tidak ada",
    newRecipientPolicy: "rekening baru ditahan sampai finance menyetujui",
    owner: "tim finance (agent tidak bisa mengubah aturan)",
    recipients: rules.recipients.map((r) => ({
      name: r.name,
      bank: r.bank,
      account: "••••" + r.account_number.slice(-4),
      status: r.status === "trusted" || state.trusted.includes(r.id) ? "terdaftar" : "baru (ditahan)",
    })),
  };
}

// ---------- Aksi finance (tidak tersedia untuk agent) ----------
export async function approveHold(id: string) {
  const rules = loadRules();
  const state = loadState();
  const hold = state.holds.find((h) => h.id === id);
  if (!hold) throw new Error(`Penahanan ${id} tidak ditemukan.`);
  if (state.paused) throw new Error("Pembayaran sedang di-pause. Jalankan resume dulu.");
  const r = rules.recipients.find((x) => x.id === hold.recipientId)!;

  const p = await payout(r, hold.amount, hold.memo, hold.reference ? `pacta-${hold.reference}` : `pacta-${hold.id}`);
  state.holds = state.holds.filter((h) => h.id !== id);
  if (!state.trusted.includes(r.id)) state.trusted.push(r.id);
  if (p.status !== "FAILED") {
    state.spent[hold.day] = (state.spent[hold.day] ?? 0) + hold.amount; // tetap tercatat di hari pengajuan
    addSpentBy(state, hold.day, r.id, hold.amount);
    if (hold.reference) state.paidRefs[hold.reference] = p.payout_id;
  }
  saveState(state);
  const e = audit("finance", "approve", { hold_id: id, to: r.name, amount: hold.amount, payout_id: p.payout_id, status: p.status, failure_code: p.failure_code });
  return { recipient: r.name, amount: hold.amount, payout: p, audit: { seq: e.seq, hash: e.hash, anchor: await anchor(e) } };
}

export async function vetoHold(id: string) {
  const state = loadState();
  const hold = state.holds.find((h) => h.id === id);
  if (!hold) throw new Error(`Penahanan ${id} tidak ditemukan.`);
  state.holds = state.holds.filter((h) => h.id !== id);
  saveState(state);
  const name = loadRules().recipients.find((x) => x.id === hold.recipientId)?.name;
  const e = audit("finance", "veto", { hold_id: id, to: name, amount: hold.amount });
  return { recipient: name, amount: hold.amount, audit: { seq: e.seq, hash: e.hash, anchor: await anchor(e) } };
}

export function setPaused(paused: boolean) {
  const state = loadState();
  state.paused = paused;
  saveState(state);
  return audit("finance", paused ? "pause" : "resume", {});
}
