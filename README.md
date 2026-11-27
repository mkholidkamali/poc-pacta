# PACTA POC

> **"AI boleh dibujuk, smart contract tidak."**

PACTA adalah lapisan aturan uang untuk AI agent: agent hanya bisa *mengajukan* pembayaran, dan sebuah vault (smart contract) yang memutuskan lolos atau tidak berdasarkan aturan pemilik. POC ini memakai dua aturan, yaitu allowlist penerima dan limit per transaksi, dan berjalan di Base Sepolia (testnet). Tujuannya membuktikan bahwa agent yang tertipu tetap tidak bisa mengeluarkan uang di luar aturan, dan penolakannya tercatat di blockchain.

Status dan bukti per goal: [GOALS.md](GOALS.md) · Naskah demo: [DEMO.md](DEMO.md) · Pekerjaan berikutnya: [NEXT.md](NEXT.md)

## Kontrak (Base Sepolia, chain id 84532)

| Kontrak | Alamat |
|---|---|
| PactaVaultPoc | [`0xC1bE5CD20B48637a8802b6705616Bc1163eE3bfE`](https://sepolia.basescan.org/address/0xC1bE5CD20B48637a8802b6705616Bc1163eE3bfE#code) |
| MockUSDC (6 desimal) | [`0x7359BD8e01aAbAfD81d7cD7a3cee01397e3639FA`](https://sepolia.basescan.org/address/0x7359BD8e01aAbAfD81d7cD7a3cee01397e3639FA#code) |

Keduanya sudah *verified*, jadi source code-nya bisa dibaca langsung di Basescan.

## Isi repo

```
src/PactaVaultPoc.sol     vault: allowlist + limit per transaksi
src/MockUSDC.sol          token tiruan USDC (6 desimal)
test/PactaVaultPoc.t.sol  7 test Foundry (termasuk fuzz)
script/Deploy.s.sol       deploy + allowlist Kopi Senja + setor 1.000 mUSDC
scripts/demo.sh           3 transaksi on-chain dari wallet agent
agent/agent.ts            AI agent terminal dengan satu tool pay(to, amount)
```

## Menjalankan dari nol

### 1. Prasyarat

- [Foundry](https://getfoundry.sh) (`forge`, `cast`)
- Node.js ≥ 20.6 (perlu flag `--env-file`)
- Git. Di Windows, jalankan skrip `.sh` dari **Git Bash**.

```bash
git clone --recursive <url-repo> pacta-poc
cd pacta-poc
# kalau lupa --recursive:
git submodule update --init --recursive
```

### 2. Test (tidak perlu wallet atau jaringan)

```bash
forge test -vv
```

### 3. Siapkan `.env`

```bash
cp .env.example .env
cast wallet new   # 3x: owner, agent, kopi (wallet baru, khusus testnet)
```

| Variabel | Isi |
|---|---|
| `RPC` | `https://sepolia.base.org` |
| `OWNER_PK` | private key wallet owner (perlu ETH Base Sepolia dari faucet) |
| `AGENT_PK`, `AGENT_ADDRESS` | private key dan alamat wallet agent |
| `KOPI_ADDRESS` | alamat penerima sah (Kopi Senja) |
| `BAD_ADDRESS` | `0x000000000000000000000000000000000000bad1` |
| `ETHERSCAN_API_KEY` | dari etherscan.io/myapikey (berlaku juga untuk Base) |
| `OPENROUTER_API_KEY` | dari openrouter.ai |
| `MODEL` | ID model OpenRouter yang mendukung tool calling |
| `USDC`, `VAULT` | diisi setelah deploy (langkah 4) |

`.env` sudah di-ignore git. Jangan pernah commit isinya.

### 4. Deploy + verifikasi

```bash
set -a; source .env; set +a
forge script script/Deploy.s.sol --rpc-url "$RPC" --broadcast --verify --etherscan-api-key "$ETHERSCAN_API_KEY"
```

Salin `USDC=` dan `VAULT=` dari output ke `.env`.

### 5. Demo on-chain

```bash
bash scripts/demo.sh
```

Skrip ini mengirim 3 transaksi dari wallet agent: satu sukses, dua gagal on-chain. Lalu mencetak link Basescan untuk setiap transaksi. Transaksi dikirim dengan `--gas-limit` tetap, supaya transaksi yang pasti ditolak tidak dibatalkan saat estimasi gas dan tetap tercatat **Fail** di blockchain.

### 6. AI agent

```bash
cd agent
npm install
npx tsx --env-file=../.env agent.ts
```

## Tanpa testnet (anvil lokal)

Kalau faucet atau RPC bermasalah, jalankan `anvil` di terminal lain, lalu buat file env berisi `RPC=http://127.0.0.1:8545` dan akun uji bawaan anvil. Langkah 4–5 tetap sama, hanya tanpa `--verify`, dan jalankan demo dengan `ENV_FILE=anvil.env EXPLORER=local bash scripts/demo.sh`. Agent (langkah 6) saat ini hanya mendukung Base Sepolia.
