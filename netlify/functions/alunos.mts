import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";

// Lista dos cadastrados na sala — só para o dono.
// GET /api/alunos            (cabeçalho x-admin-pin) -> JSON { total, alunos: [...] }
// GET /api/alunos?formato=csv (cabeçalho x-admin-pin) -> planilha CSV (abre no Excel)

const csv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default async (req: Request) => {
  const pin = Netlify.env.get("ADMIN_PIN") || "";
  if (!pin || req.headers.get("x-admin-pin") !== pin)
    return new Response(JSON.stringify({ ok: false, mensagem: "não autorizado" }), { status: 401, headers: { "content-type": "application/json" } });

  const loja = getStore("alunos");
  const { blobs } = await loja.list();
  const alunos: any[] = [];
  for (const b of blobs) { const a = await loja.get(b.key, { type: "json" }); if (a) alunos.push(a); }
  alunos.sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));

  if (new URL(req.url).searchParams.get("formato") === "csv") {
    const linhas = ["nome;email;whatsapp;cadastro;ultimo_acesso;acessos",
      ...alunos.map((a) => [a.nome, a.email, a.whatsapp, a.criadoEm, a.ultimoAcesso, a.acessos].map(csv).join(";"))];
    return new Response("﻿" + linhas.join("\r\n"), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="alunos-sala-de-sinais.csv"', "cache-control": "no-store" } });
  }
  return new Response(JSON.stringify({ ok: true, total: alunos.length, alunos }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
};

export const config: Config = { path: "/api/alunos" };
