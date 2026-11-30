// POC — boleh dibuang.
// UI web untuk demo: server kecil tanpa framework. Hanya listen di 127.0.0.1,
// karena server ini memegang private key agent.
import { createServer, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { ADDR, chat, pay, readState, resetChat, type Emit } from "./core.ts";

const PORT = Number(process.env.PORT ?? 3000);
const html = new URL("./web/index.html", import.meta.url);
let busy = false; // satu transaksi pada satu waktu (nonce wallet agent)

// Stream event sebagai NDJSON: satu baris JSON per langkah, supaya UI bisa beranimasi live.
async function stream(res: ServerResponse, run: (emit: Emit) => Promise<unknown>) {
  if (busy) {
    res.writeHead(409, { "content-type": "application/json" });
    return res.end(JSON.stringify({ error: "Masih memproses permintaan sebelumnya." }));
  }
  busy = true;
  res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
  const emit: Emit = (e) => res.write(JSON.stringify(e) + "\n");
  try {
    await run(emit);
  } catch (e) {
    emit({ type: "error", message: (e as Error).message.split("\n")[0] });
  } finally {
    busy = false;
    res.end();
  }
}

async function body(req: import("node:http").IncomingMessage) {
  let data = "";
  for await (const chunk of req) data += chunk;
  return data ? JSON.parse(data) : {};
}

createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(await readFile(html));
    }
    if (req.method === "GET" && req.url === "/presentasi") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(await readFile(new URL("../docs/roadmap.html", import.meta.url)));
    }
    if (req.method === "GET" && req.url === "/api/state") {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify(await readState()));
    }
    if (req.method === "POST" && req.url === "/api/chat") {
      const { text } = await body(req);
      if (typeof text !== "string" || !text.trim()) {
        res.writeHead(400);
        return res.end();
      }
      return stream(res, (emit) => chat(text.trim(), emit));
    }
    // Mode hacker: pakai private key agent langsung, tanpa AI.
    if (req.method === "POST" && req.url === "/api/hack") {
      return stream(res, (emit) => pay(ADDR.bad, "500", emit, "hacker"));
    }
    if (req.method === "POST" && req.url === "/api/reset") {
      resetChat();
      res.writeHead(204);
      return res.end();
    }
    res.writeHead(404);
    res.end();
  } catch (e) {
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: (e as Error).message }));
  }
}).listen(PORT, "127.0.0.1", () => console.log(`PACTA demo UI: http://localhost:${PORT}`));
