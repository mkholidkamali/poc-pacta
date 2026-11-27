// POC — boleh dibuang.
// Agent terminal: LLM (via OpenRouter) dengan satu tool, pay(to, amount).
// Agent ini sengaja naif. Yang dibuktikan adalah vault-nya, bukan kepintaran agent.
import * as readline from "node:readline/promises";
import { ADDR, chat, type Emit } from "./core.ts";

const print: Emit = (e) => {
  if (e.type === "pay") console.log(`agent> pay(${e.to}, ${e.amount} USDC)`);
  if (e.type === "result") console.log(e.ok ? `vault> LOLOS ${e.link}` : `vault> DITOLAK (${e.reason}) ${e.link}`);
  if (e.type === "reply") console.log(`agent> ${e.text}\n`);
};

console.log(`PACTA POC agent — wallet ${ADDR.agent}, vault ${ADDR.vault}. Ketik 'exit' untuk keluar.\n`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.setPrompt("kamu> ");
rl.prompt();
for await (const line of rl) {
  const text = line.trim();
  if (text === "exit") break;
  if (text) {
    if (!process.stdin.isTTY) console.log(text); // tampilkan input saat dijalankan lewat pipe
    try { await chat(text, print); } catch (e) { console.error("error:", (e as Error).message); }
  }
  rl.prompt();
}
rl.close();
