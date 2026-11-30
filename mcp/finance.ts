// POC 2 — boleh dibuang.
// CLI untuk tim finance. Ini pengganti dashboard: hanya finance yang bisa approve, veto, pause.
// Pakai: npm run finance -- <perintah>
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ENV = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(ENV)) process.loadEnvFile(ENV);

const { approveHold, readAudit, rulesSummary, setPaused, status, verifyAudit, vetoHold } = await import("./pacta.ts");
const { rupiah } = await import("./policy.ts");

const [cmd, arg] = process.argv.slice(2);
const HELP = `Perintah:
  status          pemakaian limit hari ini dan pembayaran yang ditahan
  rules           aturan dan daftar penerima
  approve <id>    setujui pembayaran yang ditahan (rekening jadi terdaftar)
  veto <id>       batalkan pembayaran yang ditahan
  pause / resume  hentikan atau lanjutkan semua pembayaran
  log [n]         n entri audit terakhir (default 10)
  verify          cek apakah log audit utuh (tidak diubah diam-diam)
  config          blok konfigurasi untuk Claude Desktop`;

switch (cmd) {
  case "status": {
    const s = status();
    console.log(`${s.paused ? "⛔ PAUSE\n" : ""}Hari ${s.day} · jalur ${s.rail}`);
    console.log(`Terpakai/ditahan: ${rupiah(s.usedToday)} dari ${rupiah(s.dailyLimit)} (maks ${rupiah(s.perTxLimit)} per transfer)`);
    console.log(s.holds.length ? "Ditahan:" : "Tidak ada pembayaran yang ditahan.");
    for (const h of s.holds) console.log(`  ${h.id}  ${h.recipient}  ${rupiah(h.amount)}  ${h.memo}`);
    break;
  }
  case "rules":
    console.log(JSON.stringify(rulesSummary(), null, 2));
    break;
  case "approve": {
    const r = await approveHold(arg);
    console.log(`Disetujui: ${rupiah(r.amount)} ke ${r.recipient} · ${r.payout.status} (${r.payout.rail}, ${r.payout.payout_id}) · audit #${r.audit.seq}${r.audit.anchor ? " · " + r.audit.anchor : ""}`);
    break;
  }
  case "veto": {
    const r = await vetoHold(arg);
    console.log(`Diveto: ${rupiah(r.amount)} ke ${r.recipient} dibatalkan, limit hari ini kembali · audit #${r.audit.seq}`);
    break;
  }
  case "pause":
  case "resume":
    console.log(`${cmd === "pause" ? "Semua pembayaran di-pause" : "Pembayaran dilanjutkan"} · audit #${setPaused(cmd === "pause").seq}`);
    break;
  case "log":
    for (const e of readAudit().slice(-Number(arg ?? 10))) {
      console.log(`#${e.seq} ${e.time} ${e.actor}/${e.action} ${JSON.stringify(e.detail)} ${e.hash.slice(0, 12)}…`);
    }
    break;
  case "verify": {
    const v = verifyAudit();
    console.log(v.ok ? `✓ Log audit utuh (${v.count} entri)` : `✗ Log audit rusak mulai entri #${v.brokenAt}`);
    process.exitCode = v.ok ? 0 : 1;
    break;
  }
  case "config": {
    const dir = fileURLToPath(new URL(".", import.meta.url)).replace(/\\/g, "/");
    console.log(JSON.stringify({
      mcpServers: {
        pacta: { command: "node", args: [`${dir}node_modules/tsx/dist/cli.mjs`, `${dir}server.ts`] },
      },
    }, null, 2));
    break;
  }
  default:
    console.log(HELP);
}
