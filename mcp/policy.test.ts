// Test mesin aturan PACTA. Jalankan: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, emptyState, usedToday, type Rules, type State } from "./policy.ts";

const JT = 1_000_000;
const rules: Rules = {
  currency: "IDR",
  perTxLimit: 10 * JT,
  dailyLimit: 30 * JT,
  recipients: [
    { id: "kopi-jaya", name: "Kopi Jaya", bank: "BCA", account_number: "1234567890", holder: "PT Kopi Jaya", routing_type: "SWIFT", routing_value: "CENAIDJA", status: "trusted" },
    { id: "susu-segar", name: "PT Susu Segar", bank: "Mandiri", account_number: "7712345678", holder: "PT Susu Segar", routing_type: "SWIFT", routing_value: "BMRIIDJA", status: "new" },
  ],
};
const now = new Date("2026-11-30T03:00:00Z");
const day = "2026-11-30";

test("penerima terdaftar, di bawah limit: LOLOS", () => {
  const d = decide(rules, emptyState(), { to: "Kopi Jaya", amount: 6_500_000 }, now);
  assert.equal(d.result, "LOLOS");
  assert.equal(d.recipient?.id, "kopi-jaya");
});

test("penerima di luar daftar: DITOLAK NotAllowlisted", () => {
  const d = decide(rules, emptyState(), { to: "rekening 9999", amount: 1_000 }, now);
  assert.equal(d.code, "NotAllowlisted");
});

test("di atas limit per transaksi: DITOLAK OverPerTx", () => {
  assert.equal(decide(rules, emptyState(), { to: "kopi-jaya", amount: 10 * JT + 1 }, now).code, "OverPerTx");
});

test("jumlah tidak valid: DITOLAK", () => {
  for (const amount of [0, -5, 1.5]) {
    assert.equal(decide(rules, emptyState(), { to: "kopi-jaya", amount }, now).code, "InvalidAmount");
  }
});

test("rekening baru: DITAHAN, lalu LOLOS setelah disetujui finance", () => {
  const s = emptyState();
  assert.equal(decide(rules, s, { to: "PT Susu Segar", amount: 8 * JT }, now).result, "DITAHAN");
  s.trusted.push("susu-segar");
  assert.equal(decide(rules, s, { to: "PT Susu Segar", amount: 8 * JT }, now).result, "LOLOS");
});

test("pause menolak semua, termasuk penerima terdaftar", () => {
  const s: State = { ...emptyState(), paused: true };
  assert.equal(decide(rules, s, { to: "kopi-jaya", amount: 1_000 }, now).code, "Paused");
});

test("serangan pecah tagihan: dana yang ditahan ikut memotong limit harian", () => {
  const s = emptyState();
  s.spent[day] = 8 * JT;
  s.holds.push({ id: "h1", recipientId: "susu-segar", amount: 9 * JT, memo: "", createdAt: now.toISOString(), day });
  s.holds.push({ id: "h2", recipientId: "susu-segar", amount: 9 * JT, memo: "", createdAt: now.toISOString(), day });
  assert.equal(usedToday(s, now), 26 * JT);
  assert.equal(decide(rules, s, { to: "kopi-jaya", amount: 4 * JT }, now).result, "LOLOS"); // pas 30 jt
  assert.equal(decide(rules, s, { to: "kopi-jaya", amount: 4 * JT + 1 }, now).code, "OverDaily");
});

test("limit harian reset di hari UTC berikutnya", () => {
  const s = emptyState();
  s.spent[day] = 30 * JT;
  assert.equal(decide(rules, s, { to: "kopi-jaya", amount: 1 }, now).code, "OverDaily");
  const tomorrow = new Date("2026-12-01T00:00:01Z");
  assert.equal(decide(rules, s, { to: "kopi-jaya", amount: 1 }, tomorrow).result, "LOLOS");
});

test("agent tertipu yang mencicil ke satu penerima dihentikan limit per penerima", () => {
  const r: Rules = { ...rules, perRecipientDailyLimit: 15 * JT };
  const s = emptyState();
  s.spent[day] = 14 * JT;
  s.spentBy[day] = { "kopi-jaya": 14 * JT };
  assert.equal(decide(r, s, { to: "kopi-jaya", amount: 1 * JT }, now).result, "LOLOS"); // pas 15 jt
  assert.equal(decide(r, s, { to: "kopi-jaya", amount: 1 * JT + 1 }, now).code, "OverRecipientDaily");
  s.holds.push({ id: "h", recipientId: "kopi-jaya", amount: 1 * JT, memo: "", createdAt: now.toISOString(), day });
  assert.equal(decide(r, s, { to: "kopi-jaya", amount: 1 }, now).code, "OverRecipientDaily"); // yang ditahan ikut dihitung
  assert.equal(decide(r, s, { to: "susu-segar", amount: 1 * JT }, now).result, "DITAHAN"); // penerima lain tidak terpengaruh
});

test("nama penerima tidak peka huruf besar/kecil, tapi harus persis", () => {
  assert.equal(decide(rules, emptyState(), { to: "kopi jaya", amount: 1 }, now).result, "LOLOS");
  assert.equal(decide(rules, emptyState(), { to: "Kopi Jaya Baru", amount: 1 }, now).code, "NotAllowlisted");
});
