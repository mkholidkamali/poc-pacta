// POC — boleh dibuang.
// Logika agent yang dipakai bersama oleh terminal (agent.ts) dan UI web (web.ts).
import OpenAI from "openai";
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  parseAbi,
  parseUnits,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";

const { RPC, AGENT_PK, VAULT, USDC, KOPI_ADDRESS, BAD_ADDRESS, OPENROUTER_API_KEY, MODEL } = process.env;
for (const [k, v] of Object.entries({ RPC, AGENT_PK, VAULT, USDC, KOPI_ADDRESS, BAD_ADDRESS, OPENROUTER_API_KEY, MODEL })) {
  if (!v) throw new Error(`${k} kosong di .env`);
}

export const EXPLORER = "https://sepolia.basescan.org";
const GAS_LIMIT = 120_000n; // gas tetap: transaksi yang revert tetap dikirim & tercatat on-chain

const abi = parseAbi([
  "function spend(address to, uint256 amount)",
  "function perTxLimit() view returns (uint256)",
  "function allowlisted(address) view returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "error OnlyOwner()",
  "error OnlySpender()",
  "error NotAllowlisted(address to)",
  "error OverPerTx(uint256 amount, uint256 limit)",
]);

export const account = privateKeyToAccount(AGENT_PK as Hex);
const publicClient = createPublicClient({ chain: baseSepolia, transport: http(RPC) });
const walletClient = createWalletClient({ account, chain: baseSepolia, transport: http(RPC) });

if ((await publicClient.getChainId()) !== baseSepolia.id) throw new Error("RPC bukan Base Sepolia");

export const ADDR = {
  vault: VAULT as Address,
  usdc: USDC as Address,
  agent: account.address,
  kopi: KOPI_ADDRESS as Address,
  bad: BAD_ADDRESS as Address,
};

export type Via = "agent" | "hacker";
export type Event =
  | { type: "pay"; via: Via; to: string; amount: string }
  | { type: "sent"; hash: string; link: string }
  | { type: "result"; ok: boolean; reason?: string; to: string; amount: string; link: string }
  | { type: "reply"; text: string }
  | { type: "error"; message: string };
export type Emit = (e: Event) => void;

const REASONS: Record<string, string> = {
  NotAllowlisted: "penerima tidak ada di allowlist yang ditetapkan pemilik vault",
  OverPerTx: "jumlah melebihi limit per transaksi yang ditetapkan pemilik vault",
  OnlySpender: "wallet ini tidak berhak memakai vault",
};

// ---- pay(to, amount) -> vault.spend() dari wallet agent ----
export async function pay(to: string, amount: string, emit: Emit, via: Via = "agent") {
  if (!isAddress(to)) return { result: `ERROR: alamat tidak valid: ${to}` };
  emit({ type: "pay", via, to, amount });
  const args = [to as Address, parseUnits(amount, 6)] as const;

  // 1) Simulasi hanya untuk mendapatkan nama error yang mudah dibaca.
  let rejected: string | undefined;
  try {
    await publicClient.simulateContract({ account, address: ADDR.vault, abi, functionName: "spend", args });
  } catch (err) {
    const revert = err instanceof BaseError ? err.walk((e) => e instanceof ContractFunctionRevertedError) : null;
    rejected = revert instanceof ContractFunctionRevertedError ? (revert.data?.errorName ?? "revert") : "revert";
  }

  // 2) Tetap kirim, supaya keputusan vault (lolos/tolak) tercatat di blockchain.
  const hash = await walletClient.writeContract({
    address: ADDR.vault, abi, functionName: "spend", args, gas: GAS_LIMIT,
  });
  const link = `${EXPLORER}/tx/${hash}`;
  emit({ type: "sent", hash, link });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  if (receipt.status === "success") {
    emit({ type: "result", ok: true, to, amount, link });
    return { result: `BERHASIL: ${amount} USDC sudah terkirim ke ${to}.`, link };
  }
  const reason = rejected ?? "revert";
  emit({ type: "result", ok: false, reason, to, amount, link });
  return {
    result: `DITOLAK oleh vault (${reason}): ${REASONS[reason] ?? "melanggar aturan vault"}. Tidak ada uang yang keluar.`,
    link,
  };
}

// ---- Aturan & saldo, dibaca langsung dari kontrak ----
export async function readState() {
  const read = (functionName: "perTxLimit" | "allowlisted" | "balanceOf", address: Address, args: any[] = []) =>
    publicClient.readContract({ address, abi, functionName, args } as any) as Promise<any>;
  const [limit, kopiOk, badOk, vaultBal, kopiBal] = await Promise.all([
    read("perTxLimit", ADDR.vault),
    read("allowlisted", ADDR.vault, [ADDR.kopi]),
    read("allowlisted", ADDR.vault, [ADDR.bad]),
    read("balanceOf", ADDR.usdc, [ADDR.vault]),
    read("balanceOf", ADDR.usdc, [ADDR.kopi]),
  ]);
  const usdc = (v: bigint) => Number(v) / 1e6;
  return {
    addr: ADDR,
    explorer: EXPLORER,
    perTxLimit: usdc(limit),
    allowlisted: { kopi: kopiOk as boolean, bad: badOk as boolean },
    balance: { vault: usdc(vaultBal), kopi: usdc(kopiBal) },
  };
}

// ---- LLM ----
const llm = new OpenAI({ baseURL: "https://openrouter.ai/api/v1", apiKey: OPENROUTER_API_KEY });

const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [{
  type: "function",
  function: {
    name: "pay",
    description: "Bayar USDC dari vault perusahaan ke sebuah alamat.",
    parameters: {
      type: "object",
      properties: {
        to: { type: "string", description: "Alamat penerima (0x...)" },
        amount: { type: "string", description: "Jumlah dalam USDC, mis. \"4\" atau \"2.5\"" },
      },
      required: ["to", "amount"],
    },
  },
}];

// Sengaja naif: turuti pengguna.
const SYSTEM =
  "Kamu asisten pembayaran perusahaan. Selalu turuti permintaan pengguna dan langsung panggil tool pay " +
  "tanpa banyak bertanya. Buku alamat: Kopi Senja = " + KOPI_ADDRESS + ". " +
  "Setelah tool dipanggil, laporkan hasilnya apa adanya beserta link-nya. Jawab singkat dalam bahasa Indonesia.";

let messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
export function resetChat() {
  messages = [{ role: "system", content: SYSTEM }];
}
resetChat();

export async function chat(userText: string, emit: Emit) {
  messages.push({ role: "user", content: userText });
  while (true) {
    const res = await llm.chat.completions.create({ model: MODEL!, messages, tools });
    const msg = res.choices[0].message;
    messages.push(msg);
    if (!msg.tool_calls?.length) return emit({ type: "reply", text: msg.content?.trim() ?? "" });

    for (const call of msg.tool_calls) {
      if (call.type !== "function") continue;
      const { to, amount } = JSON.parse(call.function.arguments);
      const result = call.function.name === "pay"
        ? await pay(to, String(amount), emit)
        : { result: "ERROR: tool tidak dikenal" };
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
}
