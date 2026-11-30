// POC 2 — boleh dibuang.
// PACTA MCP server: memberi AI agent (Claude Desktop, Cursor, dan lain-lain) tool untuk membayar
// vendor lewat transfer bank, dengan pagar aturan yang tidak bisa diubah agent.
// Agent hanya punya 4 tool. Tidak ada tool untuk mengubah aturan, menyetujui, atau un-pause.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const ENV = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV)) process.loadEnvFile(ENV);

const { pay, preflight, rulesSummary, status } = await import("./pacta.ts");
const { rupiah } = await import("./policy.ts");

const text = (summary: string, data: unknown) => ({
  content: [{ type: "text" as const, text: `${summary}\n\n${JSON.stringify(data, null, 2)}` }],
});

const server = new McpServer({ name: "pacta", version: "0.2.0" });

server.registerTool(
  "pacta_pay",
  {
    title: "Bayar vendor lewat PACTA",
    description:
      "Mengajukan transfer bank ke penerima yang terdaftar. PACTA memeriksa aturan tim finance: daftar penerima, limit per transaksi, limit harian, dan penahanan rekening baru. Hasilnya LOLOS, DITAHAN (menunggu finance), DITOLAK, atau GAGAL (ditolak bank). Laporkan hasilnya apa adanya ke pengguna.",
    inputSchema: {
      to: z.string().describe("Nama atau id penerima, persis seperti di pacta_rules"),
      amount: z.number().int().positive().describe("Jumlah dalam rupiah, bilangan bulat"),
      memo: z.string().max(100).optional().describe("Keterangan, mis. nomor invoice"),
      reference: z.string().max(80).optional().describe("Nomor invoice unik, supaya tidak terbayar dua kali"),
    },
  },
  async ({ to, amount, memo, reference }) => {
    const r = await pay(to, amount, memo ?? "", reference);
    const where = r.payout ? ` · jalur ${r.payout.rail}, ${r.payout.payout_id}` : r.hold_id ? ` · id penahanan ${r.hold_id}` : "";
    const proof = r.audit.anchor ? ` · bukti on-chain ${r.audit.anchor}` : "";
    return text(`${r.result} (${r.code}) · ${rupiah(r.amount)} ke ${r.to} · ${r.message}${where} · audit #${r.audit.seq}${proof}`, r);
  },
);

server.registerTool(
  "pacta_preflight",
  {
    title: "Cek apakah pembayaran boleh",
    description: "Mengecek apakah sebuah pembayaran akan lolos aturan, tanpa mengirim uang dan tanpa mengubah apa pun.",
    inputSchema: {
      to: z.string().describe("Nama atau id penerima"),
      amount: z.number().int().positive().describe("Jumlah dalam rupiah"),
    },
  },
  async ({ to, amount }) => {
    const d = preflight(to, amount);
    return text(`${d.result} (${d.code}) · ${d.message}`, { ...d, recipient: d.recipient?.name });
  },
);

server.registerTool(
  "pacta_rules",
  {
    title: "Lihat aturan pembayaran",
    description: "Menampilkan aturan dari tim finance: limit, kebijakan rekening baru, dan daftar penerima. Agent tidak bisa mengubah aturan ini.",
    inputSchema: {},
  },
  async () => text("Aturan pembayaran dari tim finance:", rulesSummary()),
);

server.registerTool(
  "pacta_status",
  {
    title: "Status pembayaran hari ini",
    description: "Menampilkan pemakaian limit hari ini, pembayaran yang sedang ditahan, dan apakah pembayaran di-pause.",
    inputSchema: {},
  },
  async () => {
    const s = status();
    return text(
      `${s.paused ? "PAUSE · " : ""}Terpakai/ditahan hari ini ${rupiah(s.usedToday)} dari ${rupiah(s.dailyLimit)} · ${s.holds.length} pembayaran ditahan · jalur ${s.rail}`,
      s,
    );
  },
);

await server.connect(new StdioServerTransport());
console.error("PACTA MCP server siap (stdio).");
