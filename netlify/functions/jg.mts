import type { Config } from "@netlify/functions";
import { criarToken, cookieSessao, cookieLimpar } from "../lib/sessao.ts";

// Proxy seguro para a API da Jogou Ganhou.
// Chama a JG API diretamente com Origin correto.
// Nunca repassa Sec-Fetch-Site do navegador.
// Cookies separados por jogador via header x-jg-cookie.

const JG = "https://jogouganhou.io";
const WS_KEY = process.env.WS_KEY ?? "";
const SESSAO_SEGREDO = process.env.SESSAO_SEGREDO ?? "";

// Só estes sites podem chamar a API pelo navegador (CORS).
const ORIGENS = new Set([
  "https://sinaisdomestre.netlify.app",
  "https://sinaisdomestre.com",
  "https://www.sinaisdomestre.com",
]);
function origemPermitida(req: Request): string {
  const o = req.headers.get("origin") ?? "";
  return ORIGENS.has(o) ? o : "";
}

// Limite de tentativas de login (por IP e por e-mail). Memória da instância:
// freia força bruta básica sem depender de banco.
const JANELA_MS = 15 * 60 * 1000;
const MAX_TENTATIVAS = 8;
const tentativas = new Map<string, { n: number; ate: number }>();
function bloqueado(chave: string): boolean {
  const t = tentativas.get(chave);
  if (!t) return false;
  if (t.ate < Date.now()) { tentativas.delete(chave); return false; }
  return t.n >= MAX_TENTATIVAS;
}
function falhou(chave: string) {
  const t = tentativas.get(chave);
  if (!t || t.ate < Date.now()) tentativas.set(chave, { n: 1, ate: Date.now() + JANELA_MS });
  else t.n++;
  if (tentativas.size > 5000) for (const [k, v] of tentativas) if (v.ate < Date.now()) tentativas.delete(k);
}

// ID fixo da Roleta Brasileira Live (atualizado em 26/12/2026: a JG trocou o jogo para playtech/roleta-brasileira)
const GAME_ID_BRASILEIRA = "53615cf4-ec4e-4f51-97a1-28d09b2312f9";

// Verifica chave de admin (usado apenas para ações internas)
function isAdmin(req: Request) {
  return req.headers.get("x-ws-key") === WS_KEY && WS_KEY !== "";
}

let origemAtual = "";
function json(body: unknown, status = 200, extra: [string, string][] = []) {
  const h = new Headers({
    "content-type": "application/json",
    "cache-control": "no-store",
    "vary": "Origin",
  });
  if (origemAtual) h.set("access-control-allow-origin", origemAtual);
  for (const [k, v] of extra) h.append(k, v);
  return new Response(JSON.stringify(body), { status, headers: h });
}

// Headers base para chamar a JG API — Origin obrigatório, sem Sec-Fetch-Site
function jgHeaders(cookie?: string, ua?: string): Record<string, string> {
  const h: Record<string, string> = {
    "content-type": "application/json",
    "origin": "https://jogouganhou.io",
    "referer": "https://jogouganhou.io/",
    "x-requested-with": "XMLHttpRequest",
  };
  if (cookie) h["cookie"] = cookie;
  // User-Agent: usa o do aluno se disponível, senão um neutro
  h["user-agent"] = ua && ua.length > 10 ? ua : "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  return h;
}

export default async (req: Request) => {
  const url = new URL(req.url);
  const acao = url.searchParams.get("acao") ?? "";

  // User-Agent do aluno (para manter na sessão)
  const ua = req.headers.get("user-agent") ?? "";
  origemAtual = origemPermitida(req);
  const origemHeader = req.headers.get("origin") ?? "";

  // ── CORS preflight ──────────────────────────────────────────
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: origemAtual ? {
        "access-control-allow-origin": origemAtual,
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type, x-jg-cookie, x-ws-key",
        "vary": "Origin",
      } : {},
    });
  }

  // Requisição de outro site (Origin presente e não autorizado): recusa.
  if (origemHeader && !origemAtual && acao !== "") {
    return json({ ok: false, mensagem: "Origem não permitida." }, 403);
  }

  // ── LOGIN ───────────────────────────────────────────────────
  if (req.method === "POST" && acao === "login") {
    const body = await req.json().catch(() => ({})) as Record<string, string>;
    const email = body.email ?? "";
    const senha = body.senha ?? body.password ?? "";
    if (!email || !senha) return json({ ok: false, mensagem: "E-mail e senha são obrigatórios." }, 400);

    const ip = req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?";
    const kIp = "ip:" + ip, kMail = "em:" + email.toLowerCase().slice(0, 120);
    if (bloqueado(kIp) || bloqueado(kMail)) {
      return json({ ok: false, mensagem: "Muitas tentativas. Aguarde alguns minutos e tente de novo." }, 429);
    }

    const r = await fetch(`${JG}/api/auth/login`, {
      method: "POST",
      headers: jgHeaders(undefined, ua),
      body: JSON.stringify({ email, password: senha }),
    }).catch(() => null);

    if (!r) return json({ ok: false, mensagem: "Erro de conexão com o servidor." }, 502);

    // Captura cookies Set-Cookie da resposta
    const setCookie = r.headers.getSetCookie?.() ?? [];
    const cookieStr = setCookie.join("; ").replace(/;\s*(expires|path|domain|secure|httponly|samesite)[^;]*/gi, "").trim();

    const data = await r.json().catch(() => null);

    if (!r.ok || !data) {
      const msg = data?.message ?? "E-mail ou senha incorretos.";
      falhou(kIp); falhou(kMail);
      return json({ ok: false, mensagem: msg }, 401);
    }

    tentativas.delete(kMail);
    // Sessão da sala: cookie HttpOnly assinado que libera /api/sinais.
    const extra: [string, string][] = SESSAO_SEGREDO ? [["set-cookie", cookieSessao(criarToken(SESSAO_SEGREDO))]] : [];
    return json({ ok: true, cookie: cookieStr, usuario: data }, 200, extra);
  }

  // ── ME (dados do usuário) ───────────────────────────────────
  if (req.method === "GET" && acao === "me") {
    const cookie = req.headers.get("x-jg-cookie") ?? "";
    if (!cookie) return json({ ok: false, mensagem: "Sem sessão." }, 401);

    const r = await fetch(`${JG}/api/auth/me`, {
      headers: jgHeaders(cookie, ua),
    }).catch(() => null);

    if (!r) return json({ ok: false, mensagem: "Erro de conexão." }, 502);
    if (r.status === 401) return json({ ok: false, mensagem: "Sessão expirada." }, 401);

    const data = await r.json().catch(() => null);
    return json({ ok: true, usuario: data });
  }

  // ── CARTEIRA ────────────────────────────────────────────────
  if (req.method === "GET" && acao === "carteira") {
    const cookie = req.headers.get("x-jg-cookie") ?? "";
    if (!cookie) return json({ ok: false, mensagem: "Sem sessão." }, 401);

    // Tenta múltiplos endpoints — a JG pode ter mudado o caminho
    const walletEndpoints = [
      "/api/wallet/balance",
      "/api/wallet",
      "/api/user/wallet",
      "/api/account/balance",
      "/api/v1/wallet/balance",
    ];
    let data: unknown = null;
    for (const ep of walletEndpoints) {
      const r = await fetch(`${JG}${ep}`, {
        headers: jgHeaders(cookie, ua),
      }).catch(() => null);
      if (!r) continue;
      if (r.status === 401) return json({ ok: false, mensagem: "Sessão expirada." }, 401);
      if (r.status === 200) {
        data = await r.json().catch(() => null);
        break;
      }
    }
    if (!data) return json({ ok: false, mensagem: "Não foi possível buscar o saldo." }, 502);
    return json({ ok: true, carteira: data });
  }

  // ── JOGAR — cria sessão de jogo e devolve URL do iframe ─────
  if (req.method === "POST" && acao === "jogar") {
    const cookie = req.headers.get("x-jg-cookie") ?? "";
    if (!cookie) return json({ ok: false, mensagem: "Sem sessão." }, 401);

    const body = await req.json().catch(() => ({})) as Record<string, string>;
    // gameId pode vir do frontend; fallback para Roleta Brasileira
    const gameId = body.gameId ?? GAME_ID_BRASILEIRA;
    const device = body.device ?? (ua.toLowerCase().includes("mobile") ? "mobile" : "desktop");

    const r = await fetch(`${JG}/api/games/session/start`, {
      method: "POST",
      headers: jgHeaders(cookie, ua),
      body: JSON.stringify({ game: gameId, device }),
    }).catch(() => null);

    if (!r) return json({ ok: false, mensagem: "Erro ao abrir sessão de jogo." }, 502);

    if (r.status === 401) return json({ ok: false, mensagem: "Sessão expirada. Faça login novamente." }, 401);
    if (r.status === 428) return json({ ok: false, mensagem: "Verificação humana necessária. Entre em contato com o suporte." }, 428);
    if (r.status === 429) return json({ ok: false, mensagem: "Muitas tentativas. Aguarde um momento." }, 429);

    if (!r.ok) {
      const err = await r.json().catch(() => ({})) as Record<string, unknown>;
      return json({ ok: false, mensagem: (err.message as string) ?? "Erro ao iniciar jogo.", code: err.code }, r.status);
    }

    const data = await r.json().catch(() => null) as Record<string, unknown> | null;
    if (!data?.url) return json({ ok: false, mensagem: "URL do jogo não retornada." }, 500);

    // Nunca logar a URL — é pessoal
    return json({ ok: true, url: data.url, sessionId: data.id ?? data.session_id ?? null });
  }

  // ── PING — mantém a sessão de jogo viva ─────────────────────
  if (req.method === "POST" && acao === "ping") {
    const cookie = req.headers.get("x-jg-cookie") ?? "";
    if (!cookie) return json({ ok: false, mensagem: "Sem sessão." }, 401);

    const body = await req.json().catch(() => ({})) as Record<string, string>;
    const sessionId = body.sessionId ?? "";
    if (!sessionId) return json({ ok: false, mensagem: "sessionId obrigatório." }, 400);

    const r = await fetch(`${JG}/api/games/session/${sessionId}/ping`, {
      method: "POST",
      headers: jgHeaders(cookie, ua),
      body: JSON.stringify({}),
    }).catch(() => null);

    if (!r) return json({ ok: false, mensagem: "Erro de conexão." }, 502);
    if (r.status === 401) return json({ ok: false, sessaoEncerrada: true }, 200);

    const data = await r.json().catch(() => ({})) as Record<string, unknown>;
    // Se "ended" a sessão foi encerrada pelo servidor
    const ended = data.status === "ended" || data.ended === true;
    return json({ ok: true, sessaoEncerrada: ended });
  }

  // ── LOGOUT ──────────────────────────────────────────────────
  if (req.method === "POST" && acao === "logout") {
    const limpar: [string, string][] = [["set-cookie", cookieLimpar()]];
    const cookie = req.headers.get("x-jg-cookie") ?? "";
    if (!cookie) return json({ ok: true }, 200, limpar); // sem sessão, já "deslogado"

    // Fire-and-forget — não bloqueia o frontend
    fetch(`${JG}/api/auth/logout`, {
      method: "POST",
      headers: jgHeaders(cookie, ua),
      body: JSON.stringify({}),
    }).catch(() => {});

    return json({ ok: true }, 200, limpar);
  }

  return json({ ok: false, mensagem: "Ação desconhecida." }, 400);
};

export const config: Config = { path: "/api/jg" };
