// Cek sekali: satu keputusan PACTA dicatat on-chain (Base Sepolia) sebagai bukti audit.
// Jalankan: npm run anchor-check   (butuh RPC + AGENT_PK/ANCHOR_PK di ../.env, memakai sedikit gas testnet)
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, http } from "viem";
import { baseSepolia } from "viem/chains";

const ENV = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV)) process.loadEnvFile(ENV);
process.env.PACTA_DATA_DIR = mkdtempSync(join(tmpdir(), "pacta-anchor-"));
process.env.ANCHOR = "1";
delete process.env.XENDIT_SECRET_KEY;

const { pay } = await import("./pacta.ts");
const r = await pay("Kopi Jaya", 250_000, "anchor-check");
console.log(`${r.result} · audit #${r.audit.seq} · hash ${r.audit.hash}`);
if (!r.audit.anchor) throw new Error("Tidak ada bukti on-chain. Cek RPC dan AGENT_PK/ANCHOR_PK di .env.");

const txHash = r.audit.anchor.split("/").pop() as `0x${string}`;
const client = createPublicClient({ chain: baseSepolia, transport: http(process.env.RPC) });
const receipt = await client.waitForTransactionReceipt({ hash: txHash });
const tx = await client.getTransaction({ hash: txHash });
console.log(`On-chain: ${receipt.status} di blok ${receipt.blockNumber} · ${r.audit.anchor}`);
console.log(tx.input === r.audit.hash ? "✓ Data transaksi sama persis dengan hash audit" : "✗ Data transaksi berbeda dari hash audit");
