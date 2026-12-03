# Sala de Sinais · Jogou Ganhou

Sala de sinais de roleta para os alunos, com login pela conta da Jogou Ganhou.

## Estado atual

- **Resultados: simulados.** Os números são gerados por fórmula a partir do horário, iguais para todos os alunos. A tela mostra o aviso "Modo simulação". Nada aqui vem de mesa real ainda.
- **Estratégias:** Números, Terminais, Dúzias e Colunas, em `public/motor.js`. São regras de padrão definidas por nós; nenhuma muda a vantagem da casa.
- **Login:** cadastro simples (nome, e-mail, WhatsApp). Não confere conta na casa nem confirma o e-mail.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `public/index.html` | Estrutura das telas (login, início, aulas, sinais, perfil) |
| `public/estilo.css` | Visual |
| `public/app.js` | Comportamento das telas e desenho do cilindro |
| `public/config.js` | Mesas (nome e link do jogo na casa), links, Instagram e aulas |
| `public/motor.js` | Fonte dos resultados e regras das estratégias |
| `netlify/functions/entrar.mts` | Recebe o cadastro e libera a entrada |
| `netlify/functions/alunos.mts` | Lista dos cadastrados (protegida por PIN) |
| `teste/motor.test.mjs` | Testes do motor (`npm run teste`) |

## Ver no computador

Abra `public/index.html` no navegador. Sem servidor, qualquer e-mail válido entra como visitante.

## Publicar no Netlify

```
npm install
netlify deploy --prod --dir=public --site d4792263-cdff-4700-9266-ffc9689baa44
```

Site: https://sinaisdomestre.netlify.app

Variáveis do site no Netlify: `SESSAO_SEGREDO` (assina a sessão) e `ADMIN_PIN` (protege a lista de alunos).
As variáveis `QC_*` e `REGRA_ACESSO` não são mais usadas e podem ser apagadas.

## Cadastro dos alunos

O aluno entra com nome, e-mail e WhatsApp. O cadastro fica guardado no Netlify Blobs (loja `alunos`).
Para baixar a lista (PowerShell, trocando o PIN):

```
Invoke-WebRequest "https://sinaisdomestre.netlify.app/api/alunos?formato=csv" -Headers @{"x-admin-pin"="SEU_PIN"} -OutFile alunos.csv
```

## Falta fazer

1. Fonte real dos resultados das mesas.
3. Com a fonte real, os sinais passam a vir do servidor, que confere a sessão antes de entregar.
