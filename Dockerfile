# Imagem do robô do Telegram (Railway usa este arquivo automaticamente).
# Copia só o necessário: a lógica de sinais (public/) e a pasta do robô.
FROM node:22-alpine
WORKDIR /app
# Sem o package.json do site (que é "module"): aqui tudo roda como CommonJS
RUN echo '{"type":"commonjs"}' > package.json
COPY public/config.js public/motor.js ./public/
COPY telegram-bot/ ./telegram-bot/
CMD ["node", "telegram-bot/index.js"]
