# Riset PACTA: pesaing, permintaan, dan Indonesia

Riset dari meja (desk research) per **29 November 2026**, menggantikan wawancara calon pembeli. Dikerjakan oleh 3 agent riset paralel dari sumber publik. Sebagian besar klaim fitur berasal dari dokumen dan siaran pers vendor sendiri, jadi itu klaim mereka, bukan hasil uji kita. Yang belum terverifikasi ditandai **[U]**. Ini bukan nasihat hukum.

## Ringkasan dalam 5 poin

1. **Fitur pagar aturan sudah jadi komoditas, dan sering gratis.** Limit, allowlist, pause, kartu sekali pakai, MCP, sampai vault on-chain sudah ditawarkan Stripe (Privy), Coinbase, Circle, Crossmint, Safe, dan Ramp.
2. **Rasa sakitnya nyata.** Ada banyak insiden agent kehilangan uang ($47 ribu–$441 ribu per kasus) dan tagihan yang membengkak karena loop. Semuanya terjadi karena kegagalan otorisasi, bukan pencurian kunci.
3. **Volume pembayaran agent masih kecil.** Belanja agent yang benar-benar terverifikasi di x402 hanya sekitar **$5 ribu–$11 ribu per bulan**. Belum ada bukti publik ada yang membayar khusus untuk lapisan aturan yang berdiri sendiri.
4. **Di Indonesia, stablecoin tidak boleh dipakai untuk membayar.** UU Mata Uang, PBI 10/2025 Pasal 119, dan UU P2SK Pasal 213 menutup jalur USDC untuk pembayaran domestik.
5. **Celah yang masih terbuka:** satu aturan untuk banyak jalur, dan **kontrol level API untuk jalur rupiah** (payout bank, e-wallet, QRIS). Di Xendit dan Midtrans, kontrol seperti itu hanya ada di dashboard, belum ada untuk agent.

---

## 1. Peta pesaing

| Pemain | Jalur | Kontrol pengeluaran | Kustodian? | Indonesia / SEA | Status |
|---|---|---|---|---|---|
| **Ramp for Agents** | kartu, Stripe MPP, x402 | merchant + jumlah terkunci, approval. **Aturan kartu belum tentu berlaku untuk dompet x402-nya** | ya | AS saja | early access (Apr 2026), x402 alpha (Agu 2026) |
| **Stripe** (Issuing, Privy, Bridge, MPP/Tempo, Link, Treasury) | kartu, stablecoin, bank | limit, allowlist MCC, kartu sekali pakai, approve lewat webhook. Privy: aturan di enclave (limit harian, allowlist penerima) | ya / enclave | Indonesia: hanya virtual account | preview dan GA beragam. Dikabarkan membeli OpenRouter (Agu 2026, $7–8 miliar) [U] |
| **Coinbase** (x402, Agentic Wallets, Payments MCP) | USDC | batas per sesi dan per transaksi, screening KYT/OFAC | Coinbase memegang kunci | global, Indonesia [U] | GA (Feb 2026), fee $0,001 per settlement setelah 1.000 gratis/bulan |
| **Circle Agent Stack** | USDC, x402 | limit harian/bulanan, allowlist alamat, sesi berbatas waktu | MPC 2-of-2 | tidak disebut | Mei 2026 |
| **Crossmint** | stablecoin + kartu | limit on-chain, approval manusia | non-custodial | tidak disebut | Jun–Sep 2026 |
| **Safe + Zodiac** | on-chain | allowance, Roles, **Delay Modifier (timelock + veto)**. Modul ini dieksploitasi Jun 2026 | non-custodial | global | open source |
| **Visa / Mastercard** | kartu | token agent dengan batas dan persetujuan | jaringan | SG, MY, TH, VN. **Indonesia tidak ada** | pilot, transaksi pertama |
| **Airwallex** | kartu, multi-mata uang | belum detail | ya | **punya lisensi PJP Kategori 1 di Indonesia** (lewat PT Skye Sab, Des 2025) | daftar tunggu |
| **Aspire** | kartu, bank | izin mengikuti user | ya | SEA, Indonesia [U] | MCP (Sep 2026) |
| **Rain** | kartu, bank, stablecoin | kontrol lintas jalur, tapi hanya jalur milik Rain | [U] | 200 negara (kartu) | 10 Nov 2026 |
| **DOKU** (Indonesia) | QRIS, metode lokal | **belum ada kontrol** | PJP | Indonesia | MCP "early stage" |
| Lainnya | — | Skyfire, Payman (pivot ke bank AS), Nekuda (pivot), Sapiom (pivot ke cost routing), UQPAY/Sunrate (kartu agent SG/HK), Catena Labs, MetaMask ERC-7715 | | | Dealroom: $115 juta dana ke startup pembayaran agent di 2026 |

**Ide PACTA yang sudah sepenuhnya dikerjakan pemain lain:** limit per transaksi dan harian, allowlist, pause, izin terikat merchant + jumlah, satu `pay()` lewat MCP/SDK, dan vault on-chain yang aturannya bisa diverifikasi. **Penahanan 24 jam untuk penerima baru** belum dikemas sebagai produk oleh siapa pun, tapi itu fitur, bukan produk.

**3 pemain paling berbahaya bagi PACTA:**
1. **Stripe.** Lewat Privy, Stripe sudah punya mesin aturan untuk wallet. Mereka juga punya kartu, stablecoin, dan (kabarnya) router AI, dan semuanya bisa digabung lalu digratiskan.
2. **Coinbase.** Pemilik jalur x402, dan sudah ada di Claude, Gemini, dan Codex lewat MCP.
3. **Crossmint.** Cara jualannya sama dengan rencana kita: SDK white-label ke platform agent, multi-jalur, non-custodial. Yang mereka belum punya hanya jalur Indonesia.

**Kartu liar untuk Indonesia:** Airwallex (punya lisensi lokal, sedang membangun suite agentic) dan DOKU (sudah punya MCP).

---

## 2. Bukti permintaan

**Apakah agent sudah membayar?** Ya, tapi uangnya masih sangat kecil.

- Transaksi x402 di Base melonjak dari sekitar 58,8 ribu (Q3 2025) menjadi 138,5 juta kumulatif (Q3 2026). Lebih dari 87% di bawah $0,10 (Chainalysis, Okt 2026).
- Setelah transaksi wash dan transaksi ke diri sendiri dibuang, hanya **$5 ribu–$11 ribu per bulan** yang terverifikasi sebagai belanja agent (TRM Labs, Sep 2026). Artemis memperkirakan lebih dari 95% aktivitas x402 hanya "sinyal protokol".
- Kartu: Visa dan Mastercard masih di tahap "transaksi pertama". OpenAI menurunkan prioritas Instant Checkout (Mar 2026).

**Apa yang menghambat perusahaan?**

- 63% perusahaan mewajibkan manusia memvalidasi output agent, naik dari 22% (KPMG, 2025–2026).
- Hanya 27% yang nyaman membiarkan AI belanja **tanpa batas** (Visa). Artinya, batas adalah kunci pembukanya.
- 54% perusahaan pernah atau menduga mengalami insiden keamanan agent dalam 12 bulan terakhir (Gravitee, Apr 2026).

**Insiden yang terdokumentasi (pilihan):**

| Tanggal | Kasus | Kerugian | Penyebab |
|---|---|---|---|
| Nov 2024 | Freysa | ~$47 ribu | prompt injection |
| Mar 2025 | AIXBT | ~$106 ribu | dashboard disusupi prompt jahat |
| Feb 2026 | Agent "Lobstar Wilde" | $250–441 ribu | disuruh kirim 4 SOL, malah kirim 5% suplai token |
| Mei 2026 | Grok × Bankr | $155–174 ribu | NFT memberi izin, lalu perintah susupan dijalankan |
| Sep 2026 | Kasus Mandiant | ~$50 ribu tagihan cloud dalam < 1 jam | agent akuntansi terjebak loop, tanpa penyerang [U] |
| Jul 2026 | Amazon (internal) | tagihan $1,8 juta, 860% di atas budget | dilaporkan FT [U] |

**Siapa yang membayar untuk kontrol hari ini?** Hampir tidak ada yang membayar terpisah. Coinbase, Ramp, dan Stripe menggabungkannya secara gratis. Payman mulai dari $29/bulan [U]. Sapiom (pendanaan $50 juta) pivot dari pembayaran agent ke **penghematan biaya**: budget membantu, tapi yang dibayar orang adalah penghematannya.

**Penilaian permintaan:**
- Bayar API per pemakaian oleh agent: **masih muncul**, volume nyatanya kecil.
- Agent belanja pakai kartu perusahaan: **minat pembeli tinggi**, tapi kontrolnya digratiskan pemain besar.
- Wallet agent kripto: **rasa sakit kuat**, tapi pembelinya spekulan, bukan perusahaan.

---

## 3. Indonesia dan Asia Tenggara

**Regulasi Indonesia:**
- **UU 7/2011 (Mata Uang) Pasal 21:** rupiah wajib dipakai untuk setiap transaksi pembayaran. Ada sanksi pidana.
- **PBI No. 10/2025** (berlaku 31 Mar 2026) **Pasal 119:** penyedia jasa pembayaran dilarang menerima atau memproses kripto sebagai sumber dana [U: teks pasal dari salinan sekunder].
- **UU P2SK revisi (UU 4/2026) Pasal 213:** kripto, termasuk stablecoin, tidak dapat dipakai langsung sebagai alat pembayaran. Ada celah "alat transaksi" lewat persetujuan OJK, tapi aturannya (POJK stablecoin) baru ditargetkan sekitar **Januari 2027**.
- **OJK** mengawasi aset kripto sejak Jan 2025. Stablecoin rupiah **IDRP** lolos sandbox OJK (Jun 2026).
- **Software non-custodial:** belum ada sumber yang tegas. Kemungkinan PACTA masuk kategori **Penyelenggara Penunjang** yang perlu terdaftar di BI kalau dipakai PSP [U, perlu konsultan hukum].

**Jalur rupiah:**
- **Payout bank dan e-wallet** bisa dipanggil lewat API PSP berlisensi setelah verifikasi bisnis: Xendit (140+ bank dan e-wallet), Flip, DOKU.
- **QRIS dari sisi pembayar** tidak punya API publik. Agent butuh akun issuer (e-wallet atau bank), jadi harus bermitra dengan issuer.
- **Kontrol yang ada sekarang:** Xendit dan Midtrans punya approval bertingkat **hanya di dashboard** untuk payout massal. **Tidak ditemukan mesin aturan level API** (limit, allowlist, penahanan) untuk agent.

**Pasar lain:** Singapura (kerangka stablecoin MAS sedang disahkan, StraitsX mendukung x402), Filipina (Coins.ph menerima USDC lewat QRPh) cukup terbuka. Vietnam dan Thailand tidak cocok.

**Calon pembeli dan mitra (belum divalidasi):**

| Perusahaan | Kenapa cocok |
|---|---|
| Kata.ai | agent AI untuk CS, marketing, dan penjualan. Agent yang bertindak butuh pagar pembayaran |
| Qiscus (AgentLabs) | platform agent CS. Agent bisa melakukan refund dan top up |
| Mekari / Qontak | suite SaaS dengan kontrol pengeluaran. Bisa menanam aturan agent |
| Indodax, Pintu, Reku, Tokocrypto | berlisensi OJK, pemegang USDC. Calon pemegang wallet agent (di luar pembayaran domestik) |
| IDRX | stablecoin rupiah untuk remitansi dan B2B |
| Xendit, Flip, DOKU | mitra atau kanal: PACTA di depan API payout mereka |
| StraitsX, Coins.ph | mitra untuk SG dan PH |

---

## 4. Penilaian gerbang G9

| Kriteria | Hasil | Catatan |
|---|---|---|
| 1. Ada celah nyata | 🟡 **Sebagian** | Celahnya ada di (a) satu aturan untuk banyak jalur, dan (b) kontrol level API untuk jalur rupiah. Celah (a) makin menyempit. |
| 2. Ada permintaan | 🔴 **Lemah** | Rasa sakitnya kuat, tapi volume pembayaran agent masih kecil, dan belum ada bukti orang membayar untuk lapisan aturan terpisah. |
| 3. Jalur legal jelas | 🔴 untuk USDC di Indonesia · 🟡 untuk rupiah lewat PSP | Jalur rupiah perlu dikonfirmasi konsultan hukum (status Penyelenggara Penunjang). |
| 4. Calon pembeli bernama | 🟢 **Ya** (≥ 5) | Baru "cocok di atas kertas", belum divalidasi. |

**Kesimpulan:** gerbang **tidak lolos untuk rencana awal** (USDC/x402 sebagai jalur pertama di Indonesia). Ada arah alternatif yang didukung data.

## 5. Rekomendasi

**Ubah jalur pertama dari USDC ke rupiah, dan ubah pesannya dari "pembayaran" ke "pagar pengeluaran".**

1. **Produk:** lapisan aturan level API di depan API payout PSP berlisensi (mulai dari Xendit atau Flip, keduanya punya mode uji). Agent memanggil `pay()` lewat MCP/SDK. PACTA menjalankan limit, allowlist, penahanan penerima baru, dan pause, lalu meneruskannya ke API payout. PACTA tidak memegang dana.
2. **Pembeda yang tetap dipertahankan:** **jejak keputusan yang bisa diverifikasi**. Setiap keputusan (lolos/tolak) dicatat, dan hash-nya bisa dicatat on-chain sebagai bukti audit. Ini hanya pencatatan, bukan pembayaran, jadi tidak melanggar aturan alat bayar. Perlu dikonfirmasi konsultan hukum.
3. **Pesan utama:** pagar untuk agent yang **kebablasan atau ditipu**. Data insiden (loop, tagihan bengkak, prompt injection) lebih kuat daripada data volume pembayaran.
4. **Pembeli pertama:** platform agent Indonesia (Kata.ai, Qiscus) dan bisnis yang mengotomasi payout lewat agent.
5. **USDC/x402** tetap disimpan untuk pihak di luar Indonesia, atau setelah POJK stablecoin terbit (2027).
6. **POC 2 berubah:** bukan MCP + USDC di Base, tapi **MCP + aturan PACTA di depan API disbursement Xendit (mode uji)**. Demo-nya: agent dari Claude membayar supplier lewat transfer bank, dan yang melanggar aturan ditolak.

**Risiko yang perlu diawasi:** Xendit, DOKU, atau Airwallex bisa menambahkan kontrol level API sendiri. Status hukum "Penyelenggara Penunjang" belum pasti. Kesediaan membayar tetap belum terbukti.

---

## Sumber utama

- Pesaing: [agents.ramp.com](https://agents.ramp.com/docs/agent-cards/overview), [Stripe Issuing for agents](https://docs.stripe.com/issuing/agents), [Stripe Sessions 2026](https://stripe.com/au/blog/everything-we-announced-at-sessions-2026), [Privy policies](https://docs.privy.io/controls/policies/overview), [Coinbase Agentic Wallets](https://www.coinbase.com/developer-platform/discover/launches/agentic-wallets), [x402 facilitator](https://docs.cdp.coinbase.com/x402/core-concepts/facilitator), [Circle Agent Stack](https://developers.circle.com/agent-stack/agent-wallets), [Crossmint agent wallets](https://docs.crossmint.com/solutions/ai-agents/agent-wallets/overview), [Safe agent quickstart](https://docs.safe.global/home/ai-agent-quickstarts/agent-with-spending-limit), [Zodiac Delay Modifier](https://zodiac-wiki.vercel.app/documentation/delay-modifier), [Airwallex agentic commerce](https://www.airwallex.com/global/payments/agentic-commerce), [Airwallex × Skye Sab](https://www.businesswire.com/news/home/20251211162600/en/), [Aspire MCP](https://aspireapp.com/en-sg/blog/aspire-release-notes-september-2026-aspire-mcp-and-more), [DOKU MCP](https://www.doku.com/blog/supporting-agentic-commerce-doku-mcp-server-and-googles-agent-payments-protocol), [Ramp Router (TechCrunch)](https://techcrunch.com/2026/08/20/ramp-launches-its-own-ai-model-router-called-router/)
- Permintaan: [TRM Labs: who's actually paying](https://www.trmlabs.com/trm-tech-blog/whos-actually-paying-measuring-ai-agent-payments-onchain), [Stripe Sessions 2026](https://stripe.com/blog/everything-we-announced-at-sessions-2026), [Ramp agent cards](https://ramp.com/blog/virtual-cards-for-ai-agents), [Grok × Bankr (Cointelegraph)](https://cointelegraph.com/news/grok-bankr-wallet-free-nft-prompt-injection), [Coinbase Agentic Wallets](https://www.coinbase.com/developer-platform/products/agentic-wallets), laporan KPMG AI Pulse, Gartner, dan Visa Trust Index (lihat situs masing-masing)
- Indonesia/SEA: [PBI 10/2025 (BI)](https://www.bi.go.id/id/publikasi/peraturan/Pages/PBI_102025.aspx), [PBI 10/2025 Pasal 119](https://api-law.crpg.info/peraturan/pbi/10/2025/pasal/119), [ringkasan PBI 10/2025 (Veritask)](https://veritask.ai/id/artikel/peraturan-bank-indonesia-nomor-10-tahun-2025-menata-ulang-industri-sistem-pembayaran), [UU P2SK dan stablecoin (Investortrust)](https://investortrust.id/market/107251/uu-p2sk-jadi-fondasi-baru-dari-stablecoin-hingga-buka-jalan-gadai-dan-pinjaman-berbasis-aset-kripto-di-indonesia), [POJK stablecoin Jan 2027](https://investortrust.id/market/118744/pojk-stablecoin-terbit-januari-2027-begini-kabar-terbaru-dari-ojk-termasuk-soal-rupiah-digital), [DFDL: crypto in Indonesia](https://www.dfdl.com/insights/content-hub/articles/crypto-assets-in-indonesia/), [POJK 3/2024 ITSK](https://ojk.go.id/id/regulasi/Pages/POJK-3-2024-Penyelenggaraan-Inovasi-Teknologi-Sektor-Keuangan.aspx), [SNAP BI](https://www.bi.go.id/en/layanan/standar/snap/default.aspx), [Xendit multi-level approval](https://docs.xendit.co/multi-level-approval-feature), [MAS stablecoin consultation](https://www.mas.gov.sg/news/media-releases/2026/mas-consults-on-legislative-amendments-to-implement-stablecoin-regulatory-framework), [Tilleke: crypto in mainland SEA](https://www.tilleke.com/insights/cryptocurrency-regulations-mainland-southeast-asia), [StraitsX agentic payments](https://www.straitsx.com/blog-post/the-road-to-mainstream-agentic-payments)
