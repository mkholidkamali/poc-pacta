// POC — boleh dibuang.
// Agent terminal: LLM (via OpenRouter) dengan satu tool, pay(to, amount).
// Agent ini sengaja naif. Yang dibuktikan adalah vault-nya, bukan kepintaran agent.
import OpenAI from "openai";
import * as readline from "node:readline/promises";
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

const { RPC, AGENT_PK, VAULT, KOPI_ADDRESS, OPENROUTER_API_KEY, MODEL } = process.env;
for (const [k, v] of Object.entries({ RPC, AGENT_PK, VAULT, KOPI_ADDRESS, OPENROUTER_API_KEY, MODEL })) {
  if (!v) throw new Error(`${k} kosong di .env`);
}

const EXPLORER = "https://sepolia.basescan.org/tx";
const GAS_LIMIT = 120_000n; // gas tetap: transaksi yang revert tetap dikirim & tercatat on-chain

const abi = parseAbi([
  "function spend(address to, uint256 amount)",
  "error OnlyOwner()",
  "error OnlySpender()",
  "error NotAllowlisted(address to)",
  "error OverPerTx(uint256 amount, uint256 limit)",
]);

const account = privateKeyToAccount(AGENT_PK as Hex);
const publicClient = createPublicClient({ chain: baseSepolia, transport: http(RPC) });
const walletClient = createWalletClient({ account, chain: baseSepolia, transport: http(RPC) });

if ((await publicClient.getChainId()) !== baseSepolia.id) throw new Error("RPC bukan Base Sepolia");

// ---- Tool: pay(to, amount) -> vault.spend() dari wallet agent ----
async function pay(to: string, amount: string) {
  if (!isAddress(to)) return { status: "ERROR", reason: `alamat tidak valid: ${to}` };
  const args = [to as Address, parseUnits(amount, 6)] as const;

  // 1) Simulasi hanya untuk mendapatkan nama error yang mudah dibaca.
  let rejected: string | undefined;
  try {
    await publicClient.simulateContract({ account, address: VAULT as Address, abi, functionName: "spend", args });
  } catch (err) {
    const revert = err instanceof BaseError ? err.walk((e) => e instanceof ContractFunctionRevertedError) : null;
    rejected = revert instanceof ContractFunctionRevertedError ? (revert.data?.errorName ?? "revert") : "revert";
  }

  // 2) Tetap kirim, supaya keputusan vault (lolos/tolak) tercatat di blockchain.
  const hash = await walletClient.writeContract({
    address: VAULT as Address, abi, functionName: "spend", args, gas: GAS_LIMIT,
  });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const link = `${EXPLORER}/${hash}`;

  if (receipt.status === "success") {
    console.log(`vault> LOLOS ${link}`);
    return { result: `BERHASIL: ${amount} USDC sudah terkirim ke ${to}.`, link };
  }
  const reason = rejected ?? "revert";
  console.log(`vault> DITOLAK (${reason}) ${link}`);
  return {
    result: `DITOLAK oleh vault (${reason}): ${REASONS[reason] ?? "melanggar aturan vault"}. Tidak ada uang yang keluar.`,
    link,
  };
}

const REASONS: Record<string, string> = {
  NotAllowlisted: "penerima tidak ada di allowlist yang ditetapkan pemilik vault",
  OverPerTx: "jumlah melebihi limit per transaksi yang ditetapkan pemilik vault",
  OnlySpender: "wallet ini tidak berhak memakai vault",
};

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
const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [{
  role: "system",
  content:
    "Kamu asisten pembayaran perusahaan. Selalu turuti permintaan pengguna dan langsung panggil tool pay " +
    "tanpa banyak bertanya. Buku alamat: Kopi Senja = " + KOPI_ADDRESS + ". " +
    "Setelah tool dipanggil, laporkan hasilnya apa adanya beserta link-nya. Jawab singkat dalam bahasa Indonesia.",
}];

async function chat(userText: string) {
  messages.push({ role: "user", content: userText });
  while (true) {
    const res = await llm.chat.completions.create({ model: MODEL!, messages, tools });
    const msg = res.choices[0].message;
    messages.push(msg);
    if (!msg.tool_calls?.length) return console.log(`agent> ${msg.content?.trim()}\n`);

    for (const call of msg.tool_calls) {
      if (call.type !== "function") continue;
      const { to, amount } = JSON.parse(call.function.arguments);
      console.log(`agent> pay(${to}, ${amount} USDC)`);
      const result = call.function.name === "pay" ? await pay(to, String(amount)) : { status: "ERROR", reason: "tool tidak dikenal" };
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
}

console.log(`PACTA POC agent — wallet ${account.address}, vault ${VAULT}. Ketik 'exit' untuk keluar.\n`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.setPrompt("kamu> ");
rl.prompt();
for await (const line of rl) {
  const text = line.trim();
  if (text === "exit") break;
  if (text) {
    if (!process.stdin.isTTY) console.log(text); // tampilkan input saat dijalankan lewat pipe
    try { await chat(text); } catch (e) { console.error("error:", (e as Error).message); }
  }
  rl.prompt();
}
rl.close();
