import type { Config } from "@netlify/functions";

// GET /api/sinais  →  Server-Sent Events com últimos resultados de cada mesa
// O frontend escuta e atualiza o histórico em tempo real.
// A chave do WebSocket fica na variável de ambiente WS_KEY (Netlify env vars) —
// nunca vai ao browser nem fica exposta no repositório.

const WS_URL = "wss://ws.grupoautoma.com/roulette";
const WS_KEY = process.env.WS_KEY ?? "";

// Mantém um cache dos últimos resultados para entregar imediatamente ao conectar.
// (escopo do processo — compartilhado entre invocações quentes da função)
const cache: Record<string, number[]> = {};
let wsConn: WebSocket | null = null;
let wsReconect: ReturnType<typeof setTimeout> | null = null;

function iniciarWS() {
  if (!WS_KEY) return; // sem chave configurada, não conecta
  if (wsConn && (wsConn.readyState === WebSocket.OPEN || wsConn.readyState === WebSocket.CONNECTING)) return;
  try {
    wsConn = new WebSocket(`${WS_URL}?key=${WS_KEY}`);
    wsConn.onmessage = (ev) => {
      try {
        const d = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
        if (d.game && Array.isArray(d.results)) {
          cache[d.key || d.game] = d.results.map(Number);
        }
      } catch {}
    };
    wsConn.onerror = () => { wsConn?.close(); };
    wsConn.onclose = () => {
      wsConn = null;
      if (!wsReconect) wsReconect = setTimeout(() => { wsReconect = null; iniciarWS(); }, 5000);
    };
  } catch {}
}

iniciarWS();

export default async (_req: Request) => {
  // Aguarda até 3 s para o WS ter alguma coisa, se o cache estiver vazio
  if (Object.keys(cache).length === 0) {
    await new Promise<void>((res) => setTimeout(res, 3000));
  }

  // Snapshot atual do cache
  const dados = Object.entries(cache).map(([key, results]) => ({ key, results }));

  const corpo = dados.map((d) => `data: ${JSON.stringify(d)}\n\n`).join("") +
    "event: fim\ndata: ok\n\n";

  return new Response(corpo, {
    status: 200,
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
};

export const config: Config = { path: "/api/sinais" };
