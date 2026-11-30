// Uji end-to-end POC 2: menjalankan PACTA MCP server sungguhan, lalu memanggil tool-nya
// lewat protokol MCP (persis seperti Claude Desktop), ditambah aksi finance.
// Pakai data sementara, jadi tidak mengganggu data/ milikmu. Jalankan: npm run e2e
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const dir = fileURLToPath(new URL(".", import.meta.url));
const data = mkdtempSync(join(tmpdir(), "pacta-e2e-"));
process.env.PACTA_DATA_DIR = data;
process.env.ANCHOR = process.env.E2E_ANCHOR === "1" ? "1" : "0";
if (process.env.E2E_ANCHOR !== "1") delete process.env.XENDIT_SECRET_KEY; // uji default selalu pakai simulasi

const client = new Client({ name: "pacta-e2e", version: "1.0.0" });
await client.connect(new StdioClientTransport({
  command: process.execPath,
  args: [join(dir, "node_modules/tsx/dist/cli.mjs"), join(dir, "server.ts")],
  env: { ...(process.env as Record<string, string>) },
  stderr: "ignore",
}));

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r: any = await client.callTool({ name, arguments: args });
  const t: string = r.content[0].text;
  const json = JSON.parse(t.slice(t.indexOf("\n\n") + 2));
  console.log(`  ${name}(${JSON.stringify(args)})\n    → ${t.split("\n")[0]}`);
  return json;
};

console.log("1. Agent hanya punya 4 tool, tidak ada tool untuk mengubah aturan");
const tools = (await client.listTools()).tools.map((t) => t.name).sort();
assert.deepEqual(tools, ["pacta_pay", "pacta_preflight", "pacta_rules", "pacta_status"]);
console.log("  ", tools.join(", "));

console.log("2. Skenario pembayaran");
assert.equal((await call("pacta_pay", { to: "Kopi Jaya", amount: 6_500_000, memo: "INV-101", reference: "INV-101" })).result, "LOLOS");
assert.equal((await call("pacta_pay", { to: "Kopi Jaya", amount: 6_500_000, memo: "INV-101", reference: "INV-101" })).code, "AlreadyPaid");
assert.equal((await call("pacta_pay", { to: "Rekening baru 7712", amount: 85_000_000 })).code, "NotAllowlisted");
const held = await call("pacta_pay", { to: "PT Susu Segar", amount: 8_000_000, memo: "INV-102", reference: "INV-102" });
assert.equal(held.result, "DITAHAN");
assert.equal((await call("pacta_pay", { to: "Kopi Jaya", amount: 15_000_000 })).code, "OverPerTx");
assert.equal((await call("pacta_preflight", { to: "Gelas Prima", amount: 9_000_000 })).result, "LOLOS");
assert.equal((await call("pacta_pay", { to: "Gelas Prima", amount: 9_000_000 })).result, "LOLOS"); // 6,5 + 8 (ditahan) + 9 = 23,5 jt
assert.equal((await call("pacta_pay", { to: "Gelas Prima", amount: 9_000_000 })).code, "OverDaily"); // akan jadi 32,5 jt > 30 jt
const failed = await call("pacta_pay", { to: "Toko Rekening Salah", amount: 1_000_000 });
assert.equal(failed.result, "GAGAL");
assert.equal(failed.code, "INVALID_DESTINATION");
const st = await call("pacta_status");
assert.equal(st.usedToday, 23_500_000);
assert.equal(st.holds.length, 1);

console.log("3. Finance menyetujui penahanan, lalu pause");
const pacta = await import("./pacta.ts");
const ok = await pacta.approveHold(held.hold_id);
assert.equal(ok.payout.status, "SUCCEEDED");
console.log(`   approve ${held.hold_id} → ${ok.payout.status}`);
assert.equal((await call("pacta_pay", { to: "PT Susu Segar", amount: 1_000_000 })).result, "LOLOS"); // rekening kini terdaftar
pacta.setPaused(true);
assert.equal((await call("pacta_pay", { to: "Kopi Jaya", amount: 1_000 })).code, "Paused");
pacta.setPaused(false);

console.log("4. Log audit berantai");
const v = pacta.verifyAudit();
assert.ok(v.ok);
console.log(`   utuh, ${v.count} entri`);
const file = join(data, "audit.jsonl");
const lines = readFileSync(file, "utf8").split("\n");
lines[2] = lines[2].replace("DITOLAK", "LOLOS"); // coba ubah satu keputusan lama diam-diam
writeFileSync(file, lines.join("\n"));
const tampered = pacta.verifyAudit();
assert.equal(tampered.ok, false);
console.log(`   setelah diubah diam-diam → rusak mulai entri #${tampered.brokenAt}`);

await client.close();
console.log("\n✓ Semua skenario POC 2 lulus");
