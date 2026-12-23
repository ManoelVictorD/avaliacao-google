# Runbook de operacao: avaliacao-google (AvaliaBem)

Superficie operada: servico Fastify em src/server.ts com Postgres,
painel web em web/, roteamento da avaliacao em src/routing.ts, login de
administrador com TOTP em src/auth.ts e src/totp.ts, e alerta por
webhook no job src/jobs/alertJob.ts. Sem DATABASE_URL o servidor usa
Postgres em memoria (pg-mem) e o dado some no reinicio: isso e modo
demo, nunca producao.

## Sintomas

- GET /health sem resposta, ou respondendo diferente de ok true.
- Cliente feliz nao chegando ao Google, ou insatisfeito caindo em
  pagina publica em vez do canal privado.
- Administrador sem conseguir entrar, ou TOTP recusando codigo certo.
- Alerta de avaliacao negativa nao chegando no webhook.
- Servidor recusando subir citando NODE_ENV ou SERVER_SECRET. Isso e
  a trava fail-closed de src/config.ts funcionando, nao defeito.

## Diagnostico com comandos do repo

```bash
curl -s http://127.0.0.1:3000/health
docker compose ps
docker compose logs --tail=100 app
docker compose exec db pg_isready -U avaliabem -d avaliabem
npm ci
npx vitest run src/__tests__/api.test.ts src/__tests__/routing.test.ts src/__tests__/totp.test.ts
npm run lint
npm run typecheck
```

- Saude: /health responde ok, service avaliacao-google e version.
  Se o app esta de pe e o banco nao, o pg_isready separa as culpas.
- Configuracao: confira somente os nomes das variaveis presentes
  (PGHOST, PGPORT, PGUSER, PGDATABASE, PUBLIC_BASE_URL, ADMIN_EMAIL,
  ADMIN_PASSWORD_HASH, SERVER_SECRET, ALERT_WEBHOOK_URL). Nunca
  imprima valor de segredo em log, issue ou print.
- Roteamento errado: reproduza com avaliacao de teste e confira
  src/routing.ts e src/routes/public.ts antes de culpar o link do
  Google cadastrado pelo negocio.
- Sem Docker, npm run dev sobe a API em http://localhost:3000 com
  banco em memoria, util para separar defeito de codigo de defeito de
  ambiente.

## Mitigacao

- App caido com banco saudavel: docker compose restart app. Nunca
  rode docker compose down -v em producao: o volume pgdata guarda as
  avaliacoes e o cadastro do negocio.
- Segredo vazado: gere outro com openssl rand -hex 32, troque
  SERVER_SECRET no ambiente e reinicie o app. Sessoes antigas caem,
  e isso e o efeito esperado da rotacao.
- Senha de administrador perdida: gere hash novo com
  npm run hash-password e atualize ADMIN_PASSWORD_HASH no ambiente.
  TOTP perdido se resolve com npm run gen-totp e novo cadastro no
  painel, nunca desligando o segundo fator.
- Webhook mudo: confira ALERT_WEBHOOK_URL no ambiente e o log do job
  em src/jobs/alertJob.ts. Avaliacao negativa registrada sem alerta e
  incidente de produto, mesmo com /health verde.
- Primeira subida sem ADMIN_PASSWORD_HASH grava senha temporaria em
  arquivo modo 0600 fora do log. Apague o arquivo apos o primeiro
  acesso, troque a senha e ative o TOTP, como manda o README.

## Rollback

Antes de qualquer rollback com banco envolvido, faca backup com
docker compose exec db pg_dump -U avaliabem avaliabem. Volte o codigo
para a tag boa anterior e suba com docker compose up --build. As
migracoes migrations/001_init.sql e migrations/002_totp_hardening.sql
nao se revertem na mao: se a versao antiga nao convive com o esquema
novo, restaure o backup em banco limpo e registre a perda de janela
no CHANGELOG. O app escuta so em 127.0.0.1: exposicao publica e via
proxy reverso com TLS, nunca direto.

## Subida e verificacao de saude

```bash
docker compose up --build
curl -s http://127.0.0.1:3000/health
npm test
npm run build
```

Saude completa exige /health ok, login de administrador com TOTP,
uma avaliacao feliz de teste chegando ao destino Google e uma
insatisfeita caindo no privado com alerta disparado. So /health verde
nao prova o fluxo.

## Limiares do SLO

Para o AvaliaBem, docs/SLO.md reserva 1% de orcamento mensal de erro
das verificacoes de
uptime. Este repo nao tem workflow de uptime nem Pages: a verificacao
vale sobre o /health do ambiente onde o servico roda, e falha de
roteamento ou de alerta conta como erro mesmo com o processo de pe.

## Escalacao e contato

Dono: ManoelVictorD. Problema de uso entra por issue com o template
do repo (SUPPORT.md), sem dado de cliente nem avaliacao real no
relato. Falha de seguranca segue o relato privado do SECURITY.md.
Pos-incidente sem culpa: causa, impacto, correcao e trava nova no
CHANGELOG na mesma passada.
