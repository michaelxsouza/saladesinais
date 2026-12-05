import type { Config } from "@netlify/functions";

// Proxy seguro para a API da Jogou Ganhou.
// Chama a JG API diretamente com Origin correto.
// Nunca repassa Sec-Fetch-Site do navegador.
// Cookies separados por jogador via header x-jg-cookie.

const JG = "https://jogouganhou.io";
const WS_KEY = process.env.WS_KEY ?? "";

// ID fixo da Roleta Brasileira Live (confirmado pelo time JG)
const GAME_ID_BRASILEIRA = "ba98551e-3ebc-4e8c-8759-bb3603ea54b5";

// Verifica chave de admin (usado apenas para ações internas)
function isAdmin(req: Request) {
  return req.headers.get("x-ws-key") === WS_KEY && WS_KEY !== "";
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "access-control-allow-origin": "*",
      "cache-control": "no-store",
    },
  });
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

  // ── CORS preflight ──────────────────────────────────────────
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type, x-jg-cookie, x-ws-key",
      },
    });
  }

  // ── LOGIN ───────────────────────────────────────────────────
  if (req.method === "POST" && acao === "login") {
    const body = await req.json().catch(() => ({})) as Record<string, string>;
    const email = body.email ?? "";
    const senha = body.senha ?? body.password ?? "";
    if (!email || !senha) return json({ ok: false, mensagem: "E-mail e senha são obrigatórios." }, 400);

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
      return json({ ok: false, mensagem: msg }, 401);
    }

    return json({ ok: true, cookie: cookieStr, usuario: data });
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
    const cookie = req.headers.get("x-jg-cookie") ?? "";
    if (!cookie) return json({ ok: true }); // sem sessão, já "deslogado"

    // Fire-and-forget — não bloqueia o frontend
    fetch(`${JG}/api/auth/logout`, {
      method: "POST",
      headers: jgHeaders(cookie, ua),
      body: JSON.stringify({}),
    }).catch(() => {});

    return json({ ok: true });
  }

  return json({ ok: false, mensagem: "Ação desconhecida." }, 400);
};

export const config: Config = { path: "/api/jg" };
