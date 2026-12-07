# Robô de sinais no Telegram — Sinais do Mestre

Fica ligado 24h, recebe cada resultado da roleta na hora, roda a mesma lógica de sinais do site
(`public/motor.js`) e publica no canal/grupo:

1. **ENTRADA CONFIRMADA** (com o botão "ENTRAR NA MESMA ROLETA !")
2. Quando o sinal fecha, responde à mensagem com **Green ✅ + número** (ou **Red ❌ + número**)

Segue a mesma mesa do site: `Immersive Roulette - Evolution` (mude em `MESAS`).

## 1. Criar o bot (uma vez)

1. No Telegram, fale com **@BotFather** → `/newbot` → escolha nome e usuário. Ele devolve o **token**.
2. Adicione o bot ao canal/grupo como **administrador**, com permissão para **publicar mensagens**.
3. Publique qualquer mensagem no canal e rode, no seu computador, para descobrir o ID (algo como `-100123…`):

   ```powershell
   $env:TELEGRAM_BOT_TOKEN="SEU_TOKEN"; node telegram-bot/descobrir-chat-id.js
   ```

> O token e a `WS_KEY` **nunca** vão para o código nem para o git. Só nas variáveis do servidor.

## 2. Variáveis de ambiente

| Variável | Obrigatória | O que é |
|---|---|---|
| `WS_KEY` | sim | a mesma chave que está na Netlify |
| `TELEGRAM_BOT_TOKEN` | sim | token do @BotFather |
| `TELEGRAM_CHAT_ID` | sim | ID do canal/grupo |
| `LINK_JOGAR` | recomendado | link do botão (a mesa Immersive na jogouganhou.io, com seu link de afiliado) |
| `MESAS` | não | mesas seguidas, separadas por `\|` (padrão: Immersive Roulette - Evolution) |
| `ESTRATEGIAS` | não | `numeros,terminais,duzias,colunas,somasub` (padrão: todas) |
| `UM_POR_VEZ` | não | `0` para permitir vários sinais abertos ao mesmo tempo (padrão: um por vez) |
| `TEXTO_BOTAO` | não | texto do botão |
| `TEXTO_PLATAFORMA` | não | linha de divulgação (vazio = não mostra) |
| `TELEGRAM_THREAD_ID` | não | tópico, se o grupo usar tópicos |
| `DRY_RUN` | não | `1` = só mostra no console, não envia |

## 3. Hospedar (Railway)

1. Suba o repositório para o GitHub.
2. Railway → **New Project → Deploy from GitHub repo**.
3. Em **Settings → Deploy → Start Command**: `node telegram-bot/index.js`
4. Em **Variables**, cadastre as variáveis acima.
5. Teste o envio uma vez: `node telegram-bot/index.js --teste` (com as variáveis no ambiente).

Precisa de Node 22 ou mais novo (usa `fetch` e `WebSocket` nativos, sem instalar nada).

## Como funciona

- Cada resultado novo chega pelo WebSocket e é processado na hora.
- Um sinal por vez: enquanto um está aberto, os novos gatilhos de outras estratégias esperam.
- Ao ligar, só publica sinal recém-disparado; o histórico antigo é ignorado (não manda sinal velho).
- Se o servidor reiniciar com um sinal aberto, esse sinal fica sem resultado no canal.
- Se a conexão cair ou ficar 3 minutos sem dados, reconecta sozinho.
