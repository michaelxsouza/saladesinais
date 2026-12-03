import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { createHmac } from "node:crypto";

// Cadastro/entrada na sala.
// POST /api/entrar { nome, whatsapp } -> { ok, nome, token, expira }
// Guarda o cadastro no Netlify Blobs (loja "alunos", uma ficha por WhatsApp).
// Quem já tem cadastro entra de novo com o mesmo número (a ficha é atualizada).
//
// Variáveis no Netlify:
//   SESSAO_SEGREDO   texto longo e aleatório para assinar a sessão

const DIAS_SESSAO = 30;

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function limparNome(v: unknown): string | null {
  const s = String(v ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim();
  return s.length >= 2 && s.length <= 80 ? s : null;
}

// Aceita (31) 99999-9999, 31999999999, +55 31 99999-9999... e guarda como 5531999999999.
function limparWhatsapp(v: unknown): string | null {
  let d = String(v ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return /^55\d{10,11}$/.test(d) ? d : null;
}

function sessao(chave: string, segredo: string) {
  const expira = Date.now() + DIAS_SESSAO * 864e5;
  const carga = Buffer.from(JSON.stringify({ i: chave, e: expira })).toString("base64url");
  const assinatura = createHmac("sha256", segredo).update(carga).digest("base64url");
  return { token: carga + "." + assinatura, expira };
}

export default async (req: Request) => {
  if (req.method !== "POST") return json({ ok: false, mensagem: "método não permitido" }, 405);
  const segredo = Netlify.env.get("SESSAO_SEGREDO") || "";
  if (!segredo) return json({ ok: false, mensagem: "Cadastro em manutenção. Tente mais tarde." }, 503);

  let corpo: any = null;
  try { corpo = await req.json(); } catch {}
  if (corpo?.site) return json({ ok: false, mensagem: "Não foi possível concluir o cadastro." }, 400); // campo-isca contra robôs

  const nome = limparNome(corpo?.nome);
  const whatsapp = limparWhatsapp(corpo?.whatsapp);
  if (!nome) return json({ ok: false, campo: "nome", mensagem: "Digite seu nome." }, 400);
  if (!whatsapp) return json({ ok: false, campo: "whatsapp", mensagem: "Digite seu WhatsApp com DDD." }, 400);

  try {
    const loja = getStore("alunos");
    const agora = new Date().toISOString();
    const antiga: any = await loja.get(whatsapp, { type: "json" });
    await loja.setJSON(whatsapp, {
      nome, whatsapp,
      criadoEm: antiga?.criadoEm || agora,
      ultimoAcesso: agora,
      acessos: (antiga?.acessos || 0) + 1,
    });
  } catch {
    return json({ ok: false, mensagem: "Não foi possível salvar seu cadastro agora. Tente de novo." }, 502);
  }

  return json({ ok: true, nome: nome.split(" ")[0], ...sessao(whatsapp, segredo) });
};

export const config: Config = { path: "/api/entrar" };
