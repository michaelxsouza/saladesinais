"use strict";
/* Descobre o ID do canal/grupo do Telegram.
 *
 * Como usar (o token fica só no seu computador, não cole em lugar nenhum):
 *   1. Adicione o bot como ADMINISTRADOR do canal/grupo.
 *   2. Publique qualquer mensagem no canal (ou envie /start@NomeDoBot no grupo).
 *   3. Rode:   TELEGRAM_BOT_TOKEN=seu_token node telegram-bot/descobrir-chat-id.js
 *      (no Windows PowerShell:  $env:TELEGRAM_BOT_TOKEN="seu_token"; node telegram-bot/descobrir-chat-id.js)
 */
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
if (!TOKEN) { console.error("Defina TELEGRAM_BOT_TOKEN."); process.exit(1); }

(async () => {
  const r = await fetch("https://api.telegram.org/bot" + TOKEN + "/getUpdates").catch(() => null);
  const j = r ? await r.json().catch(() => ({})) : {};
  if (!j.ok) { console.error("Não consegui falar com o Telegram. Confira o token."); process.exit(1); }
  const chats = new Map();
  for (const u of j.result || []) {
    const c = (u.channel_post || u.message || u.my_chat_member || u.edited_channel_post || {}).chat;
    if (c) chats.set(c.id, c);
  }
  if (!chats.size) {
    console.log("Nenhum chat encontrado ainda. Publique uma mensagem no canal/grupo (com o bot como administrador) e rode de novo.");
    return;
  }
  for (const c of chats.values()) console.log(c.id, "|", c.type, "|", c.title || c.username || "");
})();
