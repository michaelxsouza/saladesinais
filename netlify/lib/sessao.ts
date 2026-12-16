// Sessão da sala: cookie HttpOnly assinado (HMAC) emitido pelo servidor no login.
// O segredo fica só na variável de ambiente SESSAO_SEGREDO (Netlify) — nunca no código.

import { createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "sala_sessao";
export const DURACAO_S = 8 * 3600; // 8 h, igual à sessão do front

function assinar(carga: string, segredo: string): string {
  return createHmac("sha256", segredo).update(carga).digest("base64url");
}

export function criarToken(segredo: string, duracaoS = DURACAO_S): string {
  const carga = Buffer.from(JSON.stringify({ e: Date.now() + duracaoS * 1000 })).toString("base64url");
  return carga + "." + assinar(carga, segredo);
}

export function tokenValido(token: string, segredo: string): boolean {
  if (!token || !segredo) return false;
  const partes = token.split(".");
  if (partes.length !== 2 || !partes[0] || !partes[1]) return false;
  const esperado = Buffer.from(assinar(partes[0], segredo));
  const recebido = Buffer.from(partes[1]);
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return false;
  try {
    const { e } = JSON.parse(Buffer.from(partes[0], "base64url").toString());
    return typeof e === "number" && e > Date.now();
  } catch {
    return false;
  }
}

export function lerCookie(req: Request, nome: string): string {
  const h = req.headers.get("cookie") ?? "";
  for (const p of h.split(";")) {
    const i = p.indexOf("=");
    if (i > 0 && p.slice(0, i).trim() === nome) return p.slice(i + 1).trim();
  }
  return "";
}

export function sessaoOk(req: Request, segredo: string): boolean {
  return tokenValido(lerCookie(req, COOKIE), segredo);
}

export function cookieSessao(token: string, duracaoS = DURACAO_S): string {
  return `${COOKIE}=${token}; Max-Age=${duracaoS}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

export function cookieLimpar(): string {
  return `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;
}
