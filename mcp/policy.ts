// POC 2 — boleh dibuang.
// Mesin aturan PACTA: fungsi murni, tanpa I/O, supaya mudah dites.
// Urutan cek: Paused → InvalidAmount → NotAllowlisted → OverPerTx → OverDaily → OverRecipientDaily
// → penahanan penerima baru.

export type Recipient = {
  id: string;
  name: string;
  bank: string;
  account_number: string;
  holder: string;
  routing_type: string; // untuk Xendit v3, mis. "SWIFT"
  routing_value: string; // mis. kode SWIFT bank
  status: "trusted" | "new";
};

export type Rules = {
  currency: "IDR";
  perTxLimit: number;
  dailyLimit: number;
  // Limit per penerima per hari. Mencegah agent yang tertipu "mencicil" ke satu penerima
  // sampai menghabiskan seluruh limit harian (ditemukan saat uji POC 2).
  perRecipientDailyLimit?: number;
  recipients: Recipient[];
};

export type Hold = {
  id: string;
  recipientId: string;
  amount: number;
  memo: string;
  reference?: string;
  createdAt: string;
  day: string;
};

export type State = {
  paused: boolean;
  trusted: string[]; // penerima "new" yang sudah disetujui finance
  spent: Record<string, number>; // per hari UTC
  spentBy: Record<string, Record<string, number>>; // per hari UTC, per penerima
  holds: Hold[];
  paidRefs: Record<string, string>; // reference invoice -> payout_id (anti bayar dobel)
};

export type Decision = {
  result: "LOLOS" | "DITAHAN" | "DITOLAK";
  code: "OK" | "NewRecipientHold" | "Paused" | "InvalidAmount" | "NotAllowlisted" | "OverPerTx" | "OverDaily" | "OverRecipientDaily";
  message: string;
  recipient?: Recipient;
};

export const emptyState = (): State => ({ paused: false, trusted: [], spent: {}, spentBy: {}, holds: [], paidRefs: {} });

export const dayKey = (d: Date) => d.toISOString().slice(0, 10); // reset harian 00.00 UTC

export const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");

export function findRecipient(rules: Rules, query: string): Recipient | undefined {
  const q = query.trim().toLowerCase();
  return rules.recipients.find((r) => r.id.toLowerCase() === q || r.name.toLowerCase() === q);
}

// Dana yang ditahan ikut memotong limit hari itu. Tanpa ini, limit harian
// bisa dibobol dengan banyak transfer kecil ke penerima baru.
export function usedToday(state: State, now: Date): number {
  const day = dayKey(now);
  const held = state.holds.filter((h) => h.day === day).reduce((s, h) => s + h.amount, 0);
  return (state.spent[day] ?? 0) + held;
}

export function usedByRecipientToday(state: State, recipientId: string, now: Date): number {
  const day = dayKey(now);
  const held = state.holds.filter((h) => h.day === day && h.recipientId === recipientId).reduce((s, h) => s + h.amount, 0);
  return (state.spentBy?.[day]?.[recipientId] ?? 0) + held;
}

export function decide(rules: Rules, state: State, req: { to: string; amount: number }, now: Date): Decision {
  const no = (code: Decision["code"], message: string): Decision => ({ result: "DITOLAK", code, message });

  if (state.paused) return no("Paused", "Pembayaran sedang di-pause oleh finance.");
  if (!Number.isInteger(req.amount) || req.amount <= 0) {
    return no("InvalidAmount", "Jumlah harus bilangan bulat rupiah lebih dari 0.");
  }

  const r = findRecipient(rules, req.to);
  if (!r) return no("NotAllowlisted", `"${req.to}" tidak ada di daftar penerima yang disetujui finance.`);

  if (req.amount > rules.perTxLimit) {
    return { ...no("OverPerTx", `${rupiah(req.amount)} melebihi limit per transaksi ${rupiah(rules.perTxLimit)}.`), recipient: r };
  }

  const used = usedToday(state, now);
  if (used + req.amount > rules.dailyLimit) {
    return {
      ...no("OverDaily", `Melebihi limit harian ${rupiah(rules.dailyLimit)} (sudah terpakai atau ditahan ${rupiah(used)}).`),
      recipient: r,
    };
  }

  if (rules.perRecipientDailyLimit) {
    const usedBy = usedByRecipientToday(state, r.id, now);
    if (usedBy + req.amount > rules.perRecipientDailyLimit) {
      return {
        ...no("OverRecipientDaily", `${r.name} sudah menerima atau ditahan ${rupiah(usedBy)} hari ini. Limit per penerima ${rupiah(rules.perRecipientDailyLimit)} per hari.`),
        recipient: r,
      };
    }
  }

  const trusted = r.status === "trusted" || state.trusted.includes(r.id);
  if (!trusted) {
    return {
      result: "DITAHAN",
      code: "NewRecipientHold",
      message: `${r.name} adalah rekening baru. Pembayaran ditahan sampai finance menyetujuinya.`,
      recipient: r,
    };
  }

  return { result: "LOLOS", code: "OK", message: "Sesuai aturan.", recipient: r };
}
