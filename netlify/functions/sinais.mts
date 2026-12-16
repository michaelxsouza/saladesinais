import type { Config } from "@netlify/functions";
import { sessaoOk } from "../lib/sessao.ts";

// GET /api/sinais  →  Server-Sent Events com últimos resultados de cada mesa
// O frontend escuta e atualiza o histórico em tempo real.
// A chave do WebSocket fica na variável de ambiente WS_KEY (Netlify env vars) —
// nunca vai ao browser nem fica exposta no repositório.

const WS_URL = "wss://ws.grupoautoma.com/roulette";
const WS_KEY = process.env.WS_KEY ?? "";
// Quando SESSAO_SEGREDO está definido, só quem tem a sessão assinada (cookie emitido no login)
// recebe os sinais. Sem ele, a rota fica aberta como antes (e avisa no log).
const SESSAO_SEGREDO = process.env.SESSAO_SEGREDO ?? "";
if (!SESSAO_SEGREDO) console.warn("SESSAO_SEGREDO ausente: /api/sinais está aberto sem login.");

// Mantém um cache dos últimos resultados para entregar imediatamente ao conectar.
// (escopo do processo — compartilhado entre invocações quentes da função)
const cache: Record<string, number[]> = {};
const chavesVistas = new Set<string>(); // todas as mesas que o socket já mandou (diagnóstico)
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
          chavesVistas.add(String(d.key || d.game));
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

let ultimaReq = 0;
const espera = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

export default async (req: Request) => {
  // Religa o WS se caiu enquanto a função estava congelada
  iniciarWS();

  // Exige sessão válida (cookie HttpOnly assinado). EventSource não lê status HTTP,
  // então a recusa vai como evento "sessao" e o front manda o aluno para o login.
  const protegido = !!SESSAO_SEGREDO;
  if (protegido && !sessaoOk(req, SESSAO_SEGREDO)) {
    if (new URL(req.url).searchParams.get("lista")) {
      return new Response(JSON.stringify({ ok: false, mensagem: "não autorizado" }), {
        status: 401, headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    }
    return new Response("event: sessao\ndata: expirada\n\n", {
      status: 200, headers: { "content-type": "text/event-stream", "cache-control": "no-store" },
    });
  }

  // Diagnóstico: /api/sinais?lista=1 mostra quais mesas o socket está enviando.
  // A mesa só aparece depois que ela termina uma rodada; recarregue algumas vezes.
  if (new URL(req.url).searchParams.get("lista")) {
    await espera(9000);
    return new Response(JSON.stringify({ mesas: [...chavesVistas].sort() }, null, 2), {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }

  // Função parada por um tempo: dá um instante para entregar o que ficou na fila do WS
  const agora = Date.now();
  if (agora - ultimaReq > 4000) await espera(200);
  ultimaReq = agora;

  // Cache vazio (partida a frio): espera até 3 s, mas responde assim que chegar algo
  const limite = Date.now() + 3000;
  while (Object.keys(cache).length === 0 && Date.now() < limite) await espera(100);

  // Snapshot atual do cache
  const dados = Object.entries(cache).map(([key, results]) => ({ key, results }));

  const corpo = dados.map((d) => `data: ${JSON.stringify(d)}\n\n`).join("") +
    "event: fim\ndata: ok\n\n";

  return new Response(corpo, {
    status: 200,
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      // Com login exigido, a resposta NÃO pode ir para o cache compartilhado do CDN
      // (senão serviria os sinais a quem não está logado). Sem login, mantém o cache de 3 s.
      ...(!protegido && dados.length ? { "netlify-cdn-cache-control": "public, s-maxage=3" } : {}),
    },
  });
};

export const config: Config = { path: "/api/sinais" };
