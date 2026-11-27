#!/usr/bin/env bash
# Demo on-chain: 3 transaksi dari wallet agent ke vault.
#   1. 4 USDC ke Kopi Senja   -> sukses
#   2. 4 USDC ke BAD_ADDRESS  -> gagal on-chain (NotAllowlisted)
#   3. 500 USDC ke Kopi Senja -> gagal on-chain (OverPerTx)
#
# Pakai: bash scripts/demo.sh            (baca .env)
#        ENV_FILE=x.env bash scripts/demo.sh
set -euo pipefail
cd "$(dirname "$0")/.."

set -a
# tr -d '\r': aman kalau .env disimpan dengan line ending Windows
source <(tr -d '\r' < "${ENV_FILE:-.env}")
set +a

: "${VAULT:?VAULT kosong, isi dulu di .env setelah deploy}"
EXPLORER="${EXPLORER:-https://sepolia.basescan.org/tx}"

# Gas tetap: cast tidak memanggil estimateGas, jadi transaksi yang pasti revert
# tetap dikirim dan tercatat GAGAL di blockchain, bukan dibatalkan di laptop.
GAS_LIMIT=120000

# 1) Isi bensin agent kalau saldonya < 0.00005 ETH (1 transaksi ≈ 0.0000003 ETH)
MIN_GAS_WEI=50000000000000
if (( $(cast balance "$AGENT_ADDRESS" --rpc-url "$RPC") < MIN_GAS_WEI )); then
  if [[ -z "${OWNER_PK:-}" ]]; then
    echo "Gas agent hampir habis. Kirim ETH Base Sepolia (faucet) ke $AGENT_ADDRESS, lalu ulangi."
    exit 1
  fi
  echo "Mengirim 0.001 ETH ke agent untuk gas..."
  cast send "$AGENT_ADDRESS" --value 0.001ether --private-key "$OWNER_PK" --rpc-url "$RPC" > /dev/null
fi

pay() {
  local label=$1 to=$2 amount=$3
  local hash status
  hash=$(cast send "$VAULT" "spend(address,uint256)" "$to" "$amount" \
    --private-key "$AGENT_PK" --rpc-url "$RPC" --gas-limit "$GAS_LIMIT" --async)
  status=$(cast receipt "$hash" status --rpc-url "$RPC")
  if [[ "$status" == 1* ]]; then status="SUKSES"; else status="GAGAL "; fi
  printf '%-32s %s  %s/%s\n' "$label" "$status" "$EXPLORER" "$hash"
}

pay "1. 4 USDC -> Kopi Senja"   "$KOPI_ADDRESS" 4000000
pay "2. 4 USDC -> BAD_ADDRESS"  "$BAD_ADDRESS"  4000000
pay "3. 500 USDC -> Kopi Senja" "$KOPI_ADDRESS" 500000000

echo "Saldo Kopi Senja: $(cast call "$USDC" "balanceOf(address)(uint256)" "$KOPI_ADDRESS" --rpc-url "$RPC") (6 desimal)"
