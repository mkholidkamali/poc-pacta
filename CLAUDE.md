# CLAUDE.md: konteks lengkap PACTA untuk AI yang melanjutkan

File ini sengaja berisi **semua** konteks dari sesi-sesi sebelumnya, supaya AI baru di laptop mana pun bisa langsung melanjutkan tanpa bertanya ulang. Kalau ada yang bertentangan antara file ini dan kode, kode yang benar. Perbarui file ini setiap ada keputusan baru.

## Kalau pengguna membuka sesi dengan "hi" atau sejenisnya

1. Balas dalam **bahasa Indonesia santai**, singkat.
2. Ringkas posisi sekarang dalam 3–5 poin (lihat "Status" di bawah).
3. Tanyakan hasil diskusi tim yang tertunda, satu per satu:
   - **Target pasar:** Indonesia (rupiah), global (USDC/x402), atau keduanya?
   - **Gerbang G9:** lanjut ke D0, pivot, atau berhenti?
   - Hasil ngobrol dengan calon pilot (Kata.ai, Qiscus, Mekari), kalau sudah.
   - Apakah key Xendit mode uji sudah ada?
4. Jangan mulai membangun fitur baru sebelum jawaban di atas jelas. Usulkan langkah berikutnya berdasarkan jawabannya.

## Proyeknya dalam satu paragraf

**PACTA = pagar uang untuk AI agent.** Slogan: *"AI boleh dibujuk, smart contract tidak."* AI agent boleh mengajukan pembayaran, tapi lapisan aturan PACTA yang memutuskan: allowlist penerima, limit per transaksi, limit harian, limit per penerima per hari, penahanan rekening baru (finance approve/veto), dan pause. Setiap keputusan dicatat di log yang tidak bisa diubah diam-diam. PACTA tidak memegang dana: agent dan uang tetap milik perusahaan, PACTA adalah satpam atau middleware di antaranya. Produk yang dijual: API + SDK + MCP server + dashboard finance + (nanti) intel ancaman bersama. Kompetitor utama sebagai pembanding: **Ramp** (AS, kartu korporat, Ramp for Agents).

## Status per 1 Desember 2026

- **POC 1 selesai:** vault smart contract di Base Sepolia (testnet), agent LLM yang dibujuk tetap ditolak vault, UI demo di `agent/` (port 3000).
- **Riset selesai** ([RESEARCH.md](RESEARCH.md)): fitur pagar sudah komoditas; volume pembayaran agent masih kecil; stablecoin dilarang untuk pembayaran di Indonesia; celah = kontrol lewat API di jalur rupiah, dan netral lintas jalur.
- **G7 (positioning sementara):** jalur rupiah untuk Indonesia. **Tapi per 1 Des 2026 pengguna bilang pasar global juga terbuka**, dan USDC/x402 diposisikan sebagai jalur kedua (pasar global), bukan dibuang. Keputusan akhir di diskusi tim.
- **POC 2 selesai:** PACTA MCP server di depan API payout Xendit (simulasi; Xendit mode uji siap begitu key diisi), 7 cek aturan, log berantai hash + anchor on-chain, UI demo dengan agent sungguhan di `mcp/` (port 3001).
- **G1–G8 selesai, G9 terbuka** (lihat [GOALS.md](GOALS.md)).
- **Halaman presentasi** ([docs/roadmap.html](docs/roadmap.html)): 11 bab, dipakai sebagai bahan presentasi ke tim. Versi online: artifact Claude https://claude.ai/artifact/7eDyQ31RGzD76kvchRRSr3 (milik pengguna; hanya bisa diperbarui dari Claude yang punya akses artifact). Versi lokal: `http://localhost:3001/presentasi` atau `http://localhost:3000/presentasi`.

### Yang masih menunggu pengguna
- Keputusan target pasar dan G9.
- Key Xendit mode uji (`XENDIT_SECRET_KEY`, harus diawali `xnd_development_`).
- Memasang PACTA MCP di Claude Desktop (`cd mcp; npm run finance -- config`, salin ke `claude_desktop_config.json`).
- Menghubungi calon pilot.

### Urutan yang direkomendasikan (pengguna setuju secara prinsip)
Demo POC ke 2–3 calon pilot dulu. Bangun D0 hanya kalau ada yang mau pilot, dan bentuk D0 sesuai kebutuhan mereka. Kandidat isi D0 ada di [NEXT.md](NEXT.md) ("Catatan dari POC 2").

### Calon pilot dan mitra (belum divalidasi)
- Utama: **Kata.ai**, **Qiscus** (platform agent AI), **Mekari/Qontak** (bisa menanam aturan agent).
- Kanal/mitra payout: Xendit, Flip, DOKU.
- Kripto/luar negeri: Indodax, Pintu, Reku, Tokocrypto, IDRX, StraitsX (SG), Coins.ph (PH).

## Peta repo

| Path | Isi |
|---|---|
| `src/PactaVaultPoc.sol`, `src/MockUSDC.sol` | Kontrak POC 1 (Solidity 0.8.24, OpenZeppelin 5) |
| `test/PactaVaultPoc.t.sol` | 7 test Foundry termasuk fuzz |
| `script/Deploy.s.sol`, `scripts/demo.sh` | Deploy dan demo on-chain |
| `agent/` | POC 1: agent LLM (viem + OpenRouter), CLI `agent.ts`, UI `web.ts` + `web/index.html` (port 3000) |
| `mcp/policy.ts` | Mesin aturan murni (`decide()`), 10 test di `policy.test.ts` |
| `mcp/rails.ts` | Payout: simulasi, atau Xendit Payouts v3 kalau key diisi |
| `mcp/pacta.ts` | `pay`, `preflight`, `status`, approve/veto, pause, log audit berantai, anchor on-chain |
| `mcp/server.ts` | MCP server stdio, 4 tool: `pacta_pay`, `pacta_preflight`, `pacta_rules`, `pacta_status` |
| `mcp/finance.ts` | CLI finance: `status`, `rules`, `approve`, `veto`, `pause`, `resume`, `log`, `verify`, `config` |
| `mcp/web.ts` + `mcp/web/index.html` | POC 2 UI (port 3001): chat agent + panel finance |
| `mcp/rules.json` | Aturan contoh: Rp 10 jt/transaksi, Rp 30 jt/hari, Rp 15 jt/penerima/hari, 4 penerima |
| `mcp/e2e.ts`, `mcp/anchor-check.ts` | Uji end-to-end lewat protokol MCP; cek anchor on-chain |
| `docs/roadmap.html` | Halaman presentasi (satu file HTML, tanpa build) |
| `README.md` | Cara menjalankan dari nol |
| `DEMO.md` | Naskah demo POC 1, POC 2, dan walkthrough presentasi per bab |
| `GOALS.md` | Goals G1–G9, kriteria G9, checklist tim |
| `PRODUCT.md` | Produk, positioning, Ramp, cara jual, roadmap. Tabel "Keputusan positioning (G7)" mengalahkan bagian lama |
| `RESEARCH.md` | Riset pesaing, permintaan, regulasi Indonesia/SEA, dengan sumber |
| `NEXT.md` | Selisih POC dengan D0, temuan dari agent sungguhan |

## Cara menjalankan

Prasyarat: Node 22+ (`process.loadEnvFile` dan `--env-file` dipakai), Git. Foundry hanya untuk kontrak (di Windows dipasang dari zip resmi, bukan `curl | bash`).

```powershell
cp .env.example .env          # isi OPENROUTER_API_KEY; MODEL sudah terisi
cd agent; npm install; npm run web     # POC 1 → http://localhost:3000
cd mcp; npm install; npm run web       # POC 2 → http://localhost:3001 (terminal lain)
# presentasi: http://localhost:3001/presentasi
cd mcp; npm test; npm run e2e          # test aturan + uji MCP end-to-end (tanpa key)
forge test -vv                         # test kontrak
```

POC 1 butuh wallet agent (`AGENT_PK` di `.env.example`, sengaja dibagikan) punya sedikit ETH Base Sepolia untuk gas. Kalau habis, isi dari faucet Base Sepolia. POC 2 jalan dalam mode simulasi tanpa key apa pun, kecuali chat agent yang butuh `OPENROUTER_API_KEY`.

## Fakta teknis penting

- **Jaringan:** Base Sepolia, chain id 84532, RPC `https://sepolia.base.org`. Hanya testnet.
- **Kontrak:** MockUSDC `0x7359BD8e01aAbAfD81d7cD7a3cee01397e3639FA`, PactaVaultPoc `0xC1bE5CD20B48637a8802b6705616Bc1163eE3bfE` (verified di Basescan). Limit 50 USDC/transaksi, Kopi Senja di-allowlist.
- **`spend(to, amount)`** mengecek: `OnlySpender` → `NotAllowlisted` → `OverPerTx`. Transaksi yang ditolak dikirim dengan `--gas-limit 120000` supaya tetap masuk blok dan tercatat Fail.
- **Urutan cek POC 2 (`decide()`):** AlreadyPaid (idempotensi `reference`) → Paused → InvalidAmount → NotAllowlisted → OverPerTx → OverDaily (tahanan ikut dihitung) → OverRecipientDaily → NewRecipientHold (DITAHAN) → LOLOS. Hari dihitung UTC.
- **Agent tidak pernah memasukkan nomor rekening.** Agent memilih penerima dari daftar finance; rekening diambil dari `rules.json`. Ini yang membuat email "rekening ganti" gagal.
- **Tidak ada tool MCP untuk mengubah aturan, approve, atau unpause.** Itu hanya lewat panel/CLI finance.
- **Xendit Payouts v3:** `POST https://api.xendit.co/v3/payouts`, header `api-version: 2025-09-01`, Basic auth (key + ":"), `idempotency-key`. Status ACCEPTED → SUCCEEDED/FAILED (POC polling, produk perlu webhook). Nomor rekening uji 121212 memicu `INVALID_DESTINATION`. Routing bank v3 belum diverifikasi dengan key sungguhan.
- **Blockchain dipakai untuk dua hal:** (1) POC 1: membayar, uangnya di vault dan aturannya dijalankan kontrak; (2) POC 2: bukti audit, hash entri log terbaru dikirim sebagai transaksi 0 ETH ke diri sendiri dengan `data = hash` (aktif kalau `ANCHOR=1`). Contoh tx: https://sepolia.basescan.org/tx/0xb08327c4e42a453511991f405c6e28489689d2b300985e2e184de0465063d72b. Tidak dipakai untuk menyimpan rupiah atau data pribadi.
- **Variabel `.env`:** `RPC`, `OWNER_PK` (kosong, jangan dibagikan), `AGENT_PK` (dibagikan), `AGENT_ADDRESS`, `KOPI_ADDRESS`, `BAD_ADDRESS`, `ETHERSCAN_API_KEY`, `OPENROUTER_API_KEY`, `MODEL`, `USDC`, `VAULT`, `XENDIT_SECRET_KEY`, `ANCHOR`, `ANCHOR_PK`, opsional `PACTA_DATA_DIR`, `PACTA_RULES`, `PACTA_WEB_PORT`.
- **Data runtime POC 2** ada di `mcp/data/` (gitignored): state, log audit, catatan anchor.
- **Regulasi Indonesia:** UU 7/2011 Pasal 21 (wajib rupiah), PBI 10/2025 Pasal 119, UU P2SK (UU 4/2026) Pasal 213. POJK stablecoin ditargetkan ±Januari 2027. PACTA mungkin perlu terdaftar sebagai "Penyelenggara Penunjang" di BI (perlu konsultan hukum).

## Aturan keamanan (dari pengguna, wajib)

- **Jangan pernah membaca, menampilkan, atau menyalin isi `.env`.** Untuk mengecek variabel terisi: `test -n "$VAR" && echo ok`, tanpa mencetak nilainya.
- `.env` harus tetap di `.gitignore`.
- **Hanya testnet** (Base Sepolia, chain id 84532). Jangan pernah memakai RPC mainnet. Xendit hanya key mode uji.
- **Jangan instal apa pun tanpa izin.**
- Kalau `MODEL` kosong, tanya dulu, jangan menebak.
- Jangan commit `OWNER_PK` atau API key. `AGENT_PK` di `.env.example` memang sengaja dibagikan.

## Cara bekerja dengan pengguna

- **Bahasa:** Indonesia santai. Kalau pengguna bilang capek atau "lagi gabisa mikir", jawab dengan daftar ringkas, bukan esai.
- **Git:** Conventional Commits dengan body. **Commit boleh, push hanya kalau pengguna bilang "push"** untuk batch itu.
- **Desain:** neo-brutalism dengan warna tegas, **tanpa pink atau pastel** ("lebih lakik"). Font Bricolage Grotesque + IBM Plex Sans/Mono. Latar krem `#FBF7EE` untuk halaman panjang, kuning `#FFC629` untuk UI demo. Palet: ink `#151515`, biru `#1D4ED8`, navy `#0F1B33`, oranye `#FF6B00`, hijau `#15803D`, merah `#DC2626`, red-ink `#B91C1C`. Kontras teks minimal 4.5:1. Pengguna menolak versi brutalism kaku dan font stencil.
- Pengguna suka **visual dan contoh konkret** (use case, siapa memakai apa) supaya temannya paham.
- Kalau pengguna bilang "gas" atau "aku accept semua keputusan mu", kerjakan sendiri sampai selesai, lalu beri rekap yang jelas.
- Setelah mengubah `docs/roadmap.html`, cek di browser (DOM + kontras), lalu kalau punya akses artifact, publikasikan ulang ke URL artifact yang sama.

## Jebakan yang sudah pernah ditemui

- LLM bisa salah membaca hasil tool yang terlalu pendek ("LOLOS"). Hasil tool harus kalimat tegas.
- Agent yang tertipu **mencicil sendiri** untuk mengakali limit. Itu alasan ada limit per penerima per hari.
- Laporan agent tidak bisa dipercaya (mengaku bayar "ke rekening baru"). Sumber kebenaran = log PACTA.
- Agent naif kadang berhenti di `preflight` dan tidak membayar. System prompt demo menyuruh langsung `pacta_pay`.
- Memori agent harus di-reset per skenario demo, kalau tidak agent menolak membayar karena ingat percakapan lama.
- Di dalam iframe artifact, `IntersectionObserver` mengabaikan `rootMargin`. Penanda fase roadmap karena itu dihitung dari posisi scroll.
- Saat mengedit HTML lewat skrip Node, jangan pakai `String.replace` dengan string pengganti yang berisi `$$` (jadi `$`). Pakai split/join atau fungsi pengganti.
- `forge init --no-commit` tidak dikenal versi Foundry yang dipakai; `foundry.lock` di Windows sempat berisi path backslash.
