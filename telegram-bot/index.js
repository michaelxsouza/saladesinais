"use strict";
/* Robô de sinais no Telegram — Sinais do Mestre
 *
 * Fica conectado à mesma fonte de resultados do site, roda a MESMA lógica de sinais
 * (public/motor.js) e publica no grupo/canal do Telegram:
 *   1) ENTRADA confirmada (uma mensagem por sinal)
 *   2) a própria mensagem é EDITADA com o andamento e o resultado: GREEN ou RED
 *
 * Variáveis de ambiente (NUNCA no código nem no git):
 *   WS_KEY              chave da fonte de resultados (a mesma WS_KEY da Netlify)
 *   TELEGRAM_BOT_TOKEN  token do bot (@BotFather)
 *   TELEGRAM_CHAT_ID    id do grupo/canal (ex.: -1001234567890)
 * Opcionais:
 *   TELEGRAM_THREAD_ID  id do tópico, se o grupo usar tópicos
 *   MESAS               mesas seguidas, separadas por "|"  (padrão: Immersive Roulette - Evolution)
 *   ESTRATEGIAS         ids separados por vírgula (padrão: todas) — numeros,terminais,duzias,colunas,somasub
 *   UM_POR_VEZ          "0" para permitir vários sinais abertos ao mesmo tempo (padrão: 1 por vez)
 *   LINK_JOGAR          link do botão "ENTRAR NA MESMA ROLETA !" (padrão: urlCasa do config.js)
 *   TEXTO_BOTAO         texto do botão (padrão: ENTRAR NA MESMA ROLETA !)
 *   TEXTO_PLATAFORMA    linha de divulgação da plataforma (padrão: igual ao robô atual do canal)
 *   DRY_RUN             "1" para só mostrar no console, sem enviar nada
 *   PORT                se definida, abre um endereço de saúde (alguns hosts exigem)
 */
const path = require("path");

globalThis.window = globalThis;
require(path.join(__dirname, "..", "public", "config.js"));
require(path.join(__dirname, "..", "public", "motor.js"));
const M = globalThis.Motor;

const env = process.env;
const DRY = env.DRY_RUN === "1";
const TOKEN = env.TELEGRAM_BOT_TOKEN || "";
const CHAT = env.TELEGRAM_CHAT_ID || "";
const THREAD = env.TELEGRAM_THREAD_ID || "";
const WS_KEY = env.WS_KEY || "";
const WS_URL = env.WS_URL || "wss://ws.grupoautoma.com/roulette";
const MESAS_SEGUIDAS = (env.MESAS || "Immersive Roulette - Evolution").split("|").map((s) => s.trim()).filter(Boolean);
const UM_POR_VEZ = env.UM_POR_VEZ !== "0";
const LINK_JOGAR = env.LINK_JOGAR || (globalThis.SALA_CONFIG && globalThis.SALA_CONFIG.urlCasa) || "";
const TEXTO_BOTAO = env.TEXTO_BOTAO || "ENTRAR NA MESMA ROLETA !";
const TEXTO_PLATAFORMA = env.TEXTO_PLATAFORMA !== undefined ? env.TEXTO_PLATAFORMA : "Plataforma com 30% de cashback diario";
const IDS_ESTR = env.ESTRATEGIAS ? env.ESTRATEGIAS.split(",").map((s) => s.trim()) : null;
const ESTRATEGIAS = M.ESTRATEGIAS.filter((e) => !e.composta && (!IDS_ESTR || IDS_ESTR.indexOf(e.id) >= 0));

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (t) => String(t == null ? "" : t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

/* ---------- estado (em memória) ---------- */
const estado = {
  enviados: {},        // id do sinal -> { msg, status, tentativa }
  aberto: null,        // id do sinal em jogo (quando UM_POR_VEZ)
  vistos: new Set(),   // sinais que não devem ser enviados (já existiam ao ligar, ou foram ignorados)
  iniciado: {}         // mesa.id -> true depois da primeira leitura
};

/* ---------- Telegram ---------- */
async function tg(metodo, corpo) {
  if (DRY) {
    console.log("[DRY_RUN]", metodo, "\n" + (corpo.text || "") + "\n");
    return { ok: true, result: { message_id: Math.floor(Math.random() * 1e6) } };
  }
  for (let i = 0; i < 3; i++) {
    let r;
    try {
      r = await fetch("https://api.telegram.org/bot" + TOKEN + "/" + metodo, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(corpo)
      });
    } catch (e) { await esperar(1500); continue; } // não imprime o erro: pode conter a URL com o token
    const j = await r.json().catch(() => ({}));
    if (j.ok) return j;
    if (r.status === 429) { await esperar(((j.parameters && j.parameters.retry_after) || 3) * 1000 + 200); continue; }
    if (j.description && /not modified/i.test(j.description)) return { ok: true };
    console.error("Telegram", metodo, r.status, j.description || "");
    return j;
  }
  return { ok: false };
}

function enviar(texto, opcoes) {
  const c = { chat_id: CHAT, text: texto, parse_mode: "HTML", disable_web_page_preview: true };
  if (THREAD) c.message_thread_id = Number(THREAD);
  if (opcoes && opcoes.botao && /^https?:\/\//.test(LINK_JOGAR)) {
    c.reply_markup = { inline_keyboard: [[{ text: TEXTO_BOTAO, url: LINK_JOGAR }]] };
  }
  if (opcoes && opcoes.responder) { c.reply_to_message_id = opcoes.responder; c.allow_sending_without_reply = true; }
  return tg("sendMessage", c);
}

/* ---------- texto das mensagens ---------- */
const BOLA = { verde: "🟢", vermelho: "🔴", preto: "⚫" };
const ficha = (n) => BOLA[M.cor(n)] + n;

// Mensagem de entrada — mesmo visual do robô atual do canal
function mensagemEntrada(mesa, s) {
  var entrada = s.aposta
    ? "Entrada na " + s.aposta.map(esc).join(" + ")
    : "Entrada nos números: " + s.alvos.map(ficha).join(" ");
  var linhas = [
    "🍀 <b>ENTRADA CONFIRMADA</b> 🍀",
    "",
    "🎰 Roleta: " + esc(mesa.nome) + (mesa.provedor ? " - " + esc(mesa.provedor) : ""),
    "💡 Estrategia:  " + esc(s.estr),
    "🎯 " + entrada,
    "",
    "🧠 Gestão até " + s.tentativas + " repetição"
  ];
  if (TEXTO_PLATAFORMA) linhas.push("", esc(TEXTO_PLATAFORMA));
  linhas.push("⚠️ Jogue com responsabilidade.⚠️");
  return linhas.join("\n");
}

// Resposta ao resultado (vai como resposta à mensagem da entrada)
function mensagemResultado(s) {
  if (s.status === "green") return "Green ✅\n" + s.numero + (s.tentativa > 1 ? "\n(" + s.tentativa + "ª tentativa)" : "");
  return "Red ❌\n" + s.numero;
}

/* ---------- lógica ---------- */
function mesaDe(wsKey) {
  var m = M.MESAS.filter((x) => x.wsKey === wsKey)[0];
  if (m) return m;
  var partes = wsKey.split(" - ");
  return { id: wsKey, nome: partes[0], provedor: partes[1] || "", semente: 1, wsKey: wsKey };
}

async function processar(mesa) {
  var jobs = [];
  var ultimo;
  ESTRATEGIAS.forEach(function (e) {
    var d = M.analisar(mesa, e, Date.now());
    if (!d.modoReal) return; // sem dados reais não envia nada
    ultimo = d.ultimos[0];
    d.sinais.forEach(function (s) { jobs.push(s); });
  });
  jobs.sort(function (a, b) { return a.idx - b.idx; }); // cronológico; estável entre estratégias

  var primeira = !estado.iniciado[mesa.id];
  estado.iniciado[mesa.id] = true;

  for (var i = 0; i < jobs.length; i++) {
    var s = jobs[i];
    var reg = estado.enviados[s.id];

    if (!reg) {
      if (estado.vistos.has(s.id)) continue;
      // ao ligar, só aceita sinal recém-disparado (tentativa 1); o resto é histórico
      if (s.status !== "ativo" || (primeira && s.tentativa > 1)) { estado.vistos.add(s.id); continue; }
      if (UM_POR_VEZ && estado.aberto) { estado.vistos.add(s.id); continue; }
      var r = await enviar(mensagemEntrada(mesa, s), { botao: true });
      if (r.ok && r.result) {
        estado.enviados[s.id] = { msg: r.result.message_id, status: "ativo", tentativa: s.tentativa };
        estado.aberto = s.id;
      }
    } else if (reg.status === "ativo" && s.status !== "ativo") {
      reg.status = s.status;
      if (estado.aberto === s.id) estado.aberto = null;
      await enviar(mensagemResultado(s), { responder: reg.msg });
    }
  }

  // trava de segurança: se o sinal aberto saiu da janela de dados, libera
  if (estado.aberto && !jobs.some(function (s) { return s.id === estado.aberto; })) estado.aberto = null;

  // limpa memória
  var ids = Object.keys(estado.enviados);
  if (ids.length > 300) ids.slice(0, ids.length - 300).forEach(function (k) { delete estado.enviados[k]; });
  if (estado.vistos.size > 3000) estado.vistos = new Set(Array.from(estado.vistos).slice(-1500));
}

/* ---------- conexão com a fonte de resultados ---------- */
let fila = Promise.resolve();

function conectar() {
  const ws = new WebSocket(WS_URL + "?key=" + encodeURIComponent(WS_KEY));
  let ultimaMsg = Date.now();
  const cao = setInterval(function () {
    if (Date.now() - ultimaMsg > 180000) { console.warn("Sem dados há 3 min, reconectando…"); try { ws.close(); } catch (e) {} }
  }, 30000);

  ws.onopen = function () { console.log("Conectado à fonte de resultados. Mesas seguidas:", MESAS_SEGUIDAS.join(" | ")); };
  ws.onmessage = function (ev) {
    ultimaMsg = Date.now();
    try {
      var d = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
      var key = d.key || d.game;
      if (!key || !Array.isArray(d.results) || MESAS_SEGUIDAS.indexOf(key) < 0) return;
      M.atualizarHistorico(key, d.results.map(Number));
      fila = fila.then(function () { return processar(mesaDe(key)); }).catch(function (e) { console.error("Erro ao processar:", e.message); });
    } catch (e) {}
  };
  ws.onerror = function () { try { ws.close(); } catch (e) {} };
  ws.onclose = function () {
    clearInterval(cao);
    console.warn("Conexão fechou; tentando de novo em 5 s…");
    setTimeout(conectar, 5000);
  };
}

async function main() {
  const faltando = [];
  const modoTeste = process.argv.indexOf("--teste") >= 0;
  if (!WS_KEY && !modoTeste) faltando.push("WS_KEY");
  if (!DRY && !TOKEN) faltando.push("TELEGRAM_BOT_TOKEN");
  if (!DRY && !CHAT) faltando.push("TELEGRAM_CHAT_ID");
  if (faltando.length) { console.error("Faltam variáveis de ambiente: " + faltando.join(", ")); process.exit(1); }

  if (process.argv.indexOf("--teste") >= 0) {
    const r = await enviar("✅ <b>Robô do Sinais do Mestre conectado.</b>\nSe você está vendo esta mensagem, o envio para o Telegram está funcionando.");
    console.log(r.ok ? "Mensagem de teste enviada." : "Falhou — confira o token e o ID do grupo (o bot precisa ser administrador).");
    process.exit(r.ok ? 0 : 1);
  }

  if (env.PORT) require("http").createServer(function (q, r) { r.end("ok"); }).listen(Number(env.PORT));
  conectar();
}

if (require.main === module) main();
module.exports = { processar, estado, mesaDe, mensagemEntrada, mensagemResultado };
