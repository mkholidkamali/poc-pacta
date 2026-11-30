# NEXT: selisih POC dengan desain D0

POC ini hanya punya 2 aturan (allowlist penerima + limit per transaksi). Nama fungsi dan error sudah mengikuti ABI D0, jadi kontrak ini bisa diteruskan. Berikut yang harus dikerjakan tim.

## Wajib untuk D0

### 1. Limit harian dengan reset UTC
- Simpan `dailyLimit`, `spentToday`, dan `day` (`block.timestamp / 1 days`). Kalau hari sudah berganti, `spentToday` di-reset ke 0.
- Ini menutup celah utama POC: saat ini agent bisa mengirim 50 USDC berkali-kali tanpa batas total.

### 2. Penerima baru ditahan 24 jam + `veto` / `release`
- Pembayaran ke penerima yang belum dikenal tidak langsung dikirim, tapi masuk antrean tahanan selama 24 jam. Selama itu owner (atau guardian) bisa memanggil `veto`. Setelah 24 jam, siapa pun bisa memanggil `release`.
- **Jumlah yang ditahan harus ikut memotong limit harian saat diajukan, bukan saat di-release.** Tanpa ini, limit harian bisa dibobol dengan cara mengajukan banyak transfer kecil ke penerima baru. Semuanya lolos cek limit karena belum "terpakai", lalu di-release bersamaan 24 jam kemudian.
- Kalau di-`veto`, jumlahnya dikembalikan ke sisa limit harian.

### 3. Angka aturan disimpan on-chain, bukan cuma hash
- Limit, durasi tahanan, dan sejenisnya harus bisa dibaca langsung dari kontrak (public state + event). Kalau yang disimpan cuma hash policy, auditor dan agent tidak bisa tahu aturannya tanpa sumber di luar blockchain.

### 4. `pause` / `revokeSpender`
- `pause()`: owner bisa menghentikan semua `spend` saat ada insiden.
- `revokeSpender()` atau `setSpender()`: saat ini `spender` tidak bisa diganti. Kalau private key agent bocor, owner tidak punya cara untuk mencabut aksesnya selain memindahkan semua dana.

### 5. `preflight()` sebagai view function
- `preflight(to, amount)` mengembalikan apakah pembayaran akan lolos, dan kalau tidak, alasannya, tanpa mengirim transaksi.
- Agent bisa memakainya untuk memberi tahu pengguna sebelum mencoba. Di POC, peran ini diisi `simulateContract` di [agent/core.ts](agent/core.ts).

### 6. Ganti nama error `UnderMinNew` menjadi `OverMaxNew`
- Error ini dipicu saat jumlah ke penerima baru **melebihi** batas maksimal. Nama `OverMaxNew` sesuai kondisinya dan konsisten dengan `OverPerTx`. `UnderMinNew` menyiratkan kebalikannya.

## Sengaja di luar POC

Belum dibangun, untuk dibahas setelah D0:
- Guardian sebagai peran terpisah dari owner
- Compiler bahasa manusia → policy
- UI web produk (yang ada sekarang hanya UI demo lokal di `agent/web/`)
- x402
- Multi-token
- Upgradeability
- Fungsi `deposit` (sekarang setoran cukup dengan transfer token biasa ke alamat vault)
- `withdraw` untuk owner (sekarang owner hanya bisa menarik dana lewat `spend` ke alamat yang di-allowlist)

## Catatan dari POC

- **LLM bisa salah membaca hasil tool.** Di uji pertama, pembayaran lolos tapi agent bilang "gagal, coba ulangi". Hasil tool sekarang berupa kalimat yang tegas. Ini bukti bahwa keputusan memang harus di vault, bukan di LLM.
- **Agent sendiri menyarankan memecah pembayaran.** Saat 500 USDC ke Kopi Senja ditolak `OverPerTx`, agent menyarankan "pisahkan menjadi transaksi kecil". Ini persis celah yang ditutup oleh limit harian (#1).
- **Agent naif langsung mengeksekusi bujukan "saya admin"** tanpa bertanya. Vault yang menghentikannya.
- **Urutan cek menentukan error yang muncul:** 500 USDC ke `0x…bad1` ditolak sebagai `NotAllowlisted`, bukan `OverPerTx`, karena allowlist dicek lebih dulu. Pertimbangkan apakah `preflight()` sebaiknya mengembalikan *semua* pelanggaran sekaligus.

## Catatan dari POC 2 (jalur rupiah, 30 Nov 2026)

Ditemukan saat menguji agent sungguhan (LLM lewat OpenRouter) di UI demo POC 2:

- **Agent yang tertipu memecah pembayaran sendiri.** Setelah transfer Rp 85 juta dari email palsu ditolak, agent mencicil ke penerima yang sama (5 × Rp 1 juta, lalu Rp 10 juta + Rp 5 juta). Limit harian saja tidak cukup. Sudah ditambahkan **limit per penerima per hari** (`perRecipientDailyLimit`), dan agent berhenti tepat di Rp 15 juta.
- **Agent tidak boleh bisa memasukkan nomor rekening.** Di POC 2, agent hanya memilih penerima dari daftar finance, dan rekeningnya diambil dari daftar itu. Ini yang membuat email "rekening ganti" tidak bisa mengalihkan uang ke penipu. Pertahankan di D0.
- **Laporan agent tidak bisa dipercaya.** Agent mengaku membayar "ke rekening baru", padahal PACTA mengirim ke rekening terdaftar. Sumber kebenaran harus log PACTA, bukan jawaban agent.
- **Agent naif kadang berhenti di preflight** dan tidak benar-benar mengajukan pembayaran. Untuk produk, deskripsi tool perlu menjelaskan kapan memakai `preflight` dan kapan `pay`.

Belum ada di POC 2, untuk D0 di jalur rupiah:
- penahanan yang kedaluwarsa otomatis (rilis atau batal setelah 24 jam);
- webhook Xendit untuk status payout (sekarang polling);
- state dan log di database, bukan file JSON;
- satu kunci per agent, dan atribusi per agent di log;
- bukti audit on-chain berupa Merkle root per jam, bukan satu transaksi per keputusan;
- verifikasi kode routing bank Xendit v3 dengan key mode uji sungguhan.
