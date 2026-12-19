# AvaliaBem — avaliação pós-serviço (feliz → Google, insatisfeito → privado)

> **O cliente feliz vai para o Google. O insatisfeito vai para o canal privado da empresa — onde a crítica chega sem virar avaliação pública.**

O negócio local implora por avaliação e, sem filtro, leva a avaliação ruim direto para o público — sem chance de recuperar o cliente. O **AvaliaBem** resolve isso: depois do atendimento, o cliente abre o link (ou o QR do balcão), dá de 1 a 5 estrelas e escreve como foi. Nota **4–5**: ele é direcionado ao perfil da empresa no Google, onde a avaliação pública ajuda a reputação. Nota **1–3**: a mensagem vai para o **canal privado** — a empresa recebe um alerta no painel, responde ao cliente e resolve antes que vire avaliação pública. Nada é escondido: a crítica privada fica registrada no painel, com alerta e confirmação de resposta.

## Captura de tela

![Captura de tela da interface do projeto](tests/visual/baselines/desktop-1440.png)

## Validação da dor (antes de codar)

1. **Quem paga:** o dono de negócio local (salão, oficina, restaurante, clínica, loja) que vive de avaliação no Google.
2. **Qual dor:** "imploro por avaliação e a ruim vai direto para o público — eu nem fico sabendo antes, nem tenho chance de resolver."
3. **O que ele usa hoje:** pede no WhatsApp, no boca a boca ou não pede — e torce para ninguém avaliar mal.
4. **Quanto vale resolver:** uma avaliação pública ruim afasta clientes novos por meses; uma crítica resolvida em privado pode virar a próxima avaliação 5 estrelas.
5. **Como ele descobre:** busca no GitHub por automação de avaliação pós-serviço em pt-BR, e conteúdo do autor no LinkedIn.
6. **Menor entregável que prova o valor:** esta v1 — um comando Docker, link/QR de convite + página pública + painel com alertas funcionando.

## O que faz (v1)

- **Página pública de avaliação** (`/a/:slug`) — mobile-first, 1 a 5 estrelas, comentário, nome opcional, desafio anti-spam (soma simples, uso único) e honeypot anti-bot. Sem conta, sem cadastro do cliente.
- **Roteamento feliz/privado** — nota 4–5 → botão para o perfil da empresa no Google (link configurável pelo lojista); nota 1–3 → canal privado, sem link do Google, com alerta no painel.
- **Painel do lojista** (`/painel`) — nota média, total de avaliações, % que foi para o Google, distribuição por nota, evolução diária (últimos 30 dias), lista de avaliações com filtro (todas / Google / privadas), alertas de críticas privadas aguardando resposta (com confirmação de atendimento), link de convite + QR para imprimir, configurações (nome, link do Google, mensagem de agradecimento), troca de senha, segundo fator (TOTP) e exportação CSV (LGPD).
- **Disparo pós-serviço** — o painel gera o link de convite e o QR: imprima no balcão, no cardápio ou na comanda, ou envie o link por WhatsApp depois do atendimento. O disparo é manual (copiar/enviar), de propósito: a v1 **não** envia WhatsApp automaticamente.
- **Login com TOTP** — senha com política (mín. 12 caracteres, hash argon2) + segundo fator TOTP (app autenticador) + bloqueio progressivo após 5 falhas em 15 min + sessão de 1 h (cookie HttpOnly, SameSite=Lax).
- **Isolamento por lojista** — cada consulta do painel é filtrada pelo `business_id` da sessão, no servidor. Avaliação de outra empresa nunca aparece, nem por API direta (testado: GET, DELETE e exportação).
- **Auditoria** — trilha append-only de login, logout, atualização da empresa, confirmação de alerta, TOTP, troca de senha e exclusão de avaliação.
- **LGPD** — minimização (só nome opcional e comentário; IP guardado só como hash); exportação CSV (art. 18 — acesso/portabilidade) e exclusão de avaliação pelo painel (art. 18, VI — eliminação).
- **Job diário de alertas** — todo dia às 09:00 (America/Sao_Paulo), avaliações privadas pendentes geram alerta (webhook opcional com **só contagens**, sem comentário nem nome, ou só o selo no painel).

## O que NÃO faz (limites honestos da v1)

- **Não integra com a API do Google.** O link de avaliação é uma URL pública configurável pelo lojista (Google Maps → Compartilhar). Não há chave de API do Google, não há publicação automática de avaliação no Google — isso seria contra os termos do Google e exigiria OAuth da empresa.
- **Não envia WhatsApp automaticamente.** O envio do link é manual (copiar o link / QR e mandar pelo WhatsApp do negócio). Não há integração com API não oficial de WhatsApp (Baileys/Evolution) — ela traz **risco de banimento do número**. Se um dia houver envio automático, o caminho é a **API oficial do WhatsApp (Cloud API)**, com número dedicado e regras de uso seguro. Nada nesta v1 depende de WhatsApp para funcionar.
- **Não modera nem esconde avaliação pública.** O que já foi publicado no Google não passa por aqui — o produto evita que a próxima crítica chegue lá sem filtro, não apaga o passado.
- **Não é multi-usuário por empresa na v1.** Uma conta por empresa (um e-mail + senha + TOTP). Multi-usuário e papéis são roadmap.
- **Banco em memória é só demo.** Sem `DATABASE_URL`, o servidor usa Postgres em memória (pg-mem) — os dados somem no reinício. Em produção, use o `docker-compose.yml` (Postgres 16).
- **Sem e-mail transacional.** Recuperação de senha por e-mail não existe na v1 — a senha é definida por hash no `.env` (ver abaixo) e trocada no painel.

## Como rodar

### Pré-requisitos

- Node.js **≥ 24.24.0** (baseline de segurança A32 — o release de 09/dez/2026 corrige CVEs no runtime; o Node 24.22.1 do sistema está abaixo do mínimo, use `~/workspace/tools/node-24.24.0/bin` ou instale a versão pinada).
- Docker + Docker Compose (para o modo produção com Postgres). Sem Docker, rode em modo demo (banco em memória).

### Docker (recomendado)

```bash
cp .env.example .env
# Gere o hash da senha do admin:
npm ci
npm run hash-password -- 'SuaSenhaForte123!'
# Cole o hash em ADMIN_PASSWORD_HASH no .env e gere o segredo:
# SERVER_SECRET: openssl rand -hex 32
docker compose up --build
```

Abra `http://localhost:3000` → login com `ADMIN_EMAIL` e a senha que você definiu. O painel mostra o link de convite (`/a/salao-exemplo`) e o QR.

### Desenvolvimento (sem Docker)

```bash
npm ci
npm run dev            # API em http://localhost:3000 (banco em memória)
npm --prefix web run dev  # front em http://localhost:5173 (proxy para a API)
```

Sem `ADMIN_PASSWORD_HASH`, a primeira subida cria a conta demo e grava a senha temporária em `data/.avaliabem-temp-password` (modo 0600, só o operador lê) — ela **nunca** aparece no log; o log informa apenas o caminho do arquivo. Apague o arquivo após o primeiro acesso, troque a senha no painel e ative o TOTP. `NODE_ENV` é allowlist fail-closed (apelidos de produção como `prod`/`prd` contam como produção, valor desconhecido não sobe e sem `NODE_ENV` o padrão é produção; `npm run dev` fixa `development`). Fora de development explícito, `SERVER_SECRET` (>= 16 caracteres) é obrigatório — sem ele o servidor não sobe e o segredo público dev-only nunca é usado.

### Testes e build

```bash
npm ci && npm test && npm run build   # API: testes + build
npm --prefix web ci && npm --prefix web run build  # front
npm run lint && npm run typecheck
```

## Fluxo feliz / privado (como testar em 2 minutos)

1. No painel, copie o link de convite (`/a/salao-exemplo`) e abra numa aba anônima.
2. Dê **5 estrelas**, escreva "Atendimento impecável!" e envie → a tela mostra o botão **"Avaliar no Google"** com o link do perfil.
3. Abra o link de novo, dê **2 estrelas**, escreva "Demorou demais e ninguém avisou." → a tela confirma que a mensagem foi enviada **em privado** para a equipe — sem botão do Google.
4. Volte ao painel → a avaliação de 2 estrelas está em **Alertas** (crítica privada aguardando resposta) e a de 5 estrelas em **Avaliações → Foram p/ o Google**. Confirme o alerta como respondido.
5. Teste adversário: 6 logins com senha errada → bloqueio 429; avaliação de outra empresa nunca aparece no painel (isolamento testado em `src/__tests__/api.test.ts`).

## Arquitetura

```
web/ (React + Vite + Tailwind) ──► Fastify + TypeScript (src/)
                                        │ Zod (validação) · argon2 · TOTP próprio (RFC 6238)
                                        │ rate limit · audit append-only · helmet/CSP
                                        ▼
                                   Postgres 16 (docker-compose)
                                   ou pg-mem (demo/testes — mesmo SQL)
```

Identidade visual própria: índigo `#3730A3`, verde `#16A34A`, amarelo-estrela `#EAB308`, fundo `#F8FAFC`. Nunca o navy/teal/âmbar da Armadaine.

## Segurança

- **Auth forte (B1):** senha mín. 12 caracteres, argon2, TOTP obrigatório quando ativado, sessão de 1 h, logout invalida no servidor, troca de senha desloga as outras sessões.
- **Isolamento (B2/B9):** `business_id` da sessão em toda query do painel; teste A/B (empresa A × empresa B) em GET, DELETE e exportação.
- **Validação (A9):** Zod em toda entrada (rotas públicas, auth, admin).
- **Rate limiting (B8):** login 5 tentativas / 15 min por IP+conta (bloqueio progressivo, 429 + `Retry-After`); envio público 5/hora por IP.
- **Audit logging (B6):** tabela `audit_log` append-only (a aplicação nunca faz UPDATE/DELETE nela).
- **LGPD (B7):** minimização, hash de IP, exportação CSV e exclusão pelo painel.
- **Headers (A7):** helmet com CSP restritiva (`script-src 'self'`, sem `unsafe-inline`/`unsafe-eval` em scripts; `style-src` mantém `'unsafe-inline'` porque o painel React usa estilos inline — ver THREAT-MODEL §3), HSTS, nosniff, `frame-ancestors 'none'`, Permissions-Policy (`camera=(), microphone=(), geolocation=()`).
- **Exposição / TLS (B3):** o compose só publica `127.0.0.1:3000`; em produção, exponha via proxy reverso com TLS (Caddy/nginx) — nunca exponha o app direto. O Postgres não tem porta publicada (só a rede interna do compose) e sua imagem está fixada por digest.
- **Erro genérico (A8) e logs sem dado sensível (A11)** — a senha temporária da conta demo vai para `data/.avaliabem-temp-password` (0600), nunca para o log.
- CI com Gitleaks, `npm audit --audit-level=high`, Semgrep + SARIF, Trivy, Scorecard, dependency review, Actions fixadas por SHA + `actions.lock`. Ver [SECURITY.md](SECURITY.md) e [THREAT-MODEL.md](THREAT-MODEL.md).

## Dados de exemplo

Todos os dados do seed são **sintéticos**: empresa "Salão Exemplo" (`salao-exemplo`), e-mail `admin@avaliabem.local`, avaliações de teste ("Cliente Teste", "Atendimento impecável!"). Nenhum dado real de pessoa ou empresa.

## Roadmap

- Multi-usuário por empresa, com papéis (dono / atendente).
- Envio automático do convite pela API oficial do WhatsApp (Cloud API) — número dedicado, opt-in do cliente.
- Recuperação de senha por e-mail (SMTP próprio) + confirmação de e-mail no cadastro.
- Resposta da empresa ao cliente insatisfeito pelo próprio painel (com registro).
- Classificação automática do motivo da crítica (atraso, atendimento, preço) e relatório mensal.
- Backup automático do Postgres com teste de restore mensal (hoje: volume Docker + exportação CSV).

## Licença

MIT — ver [LICENSE](LICENSE).

## Canário de detecção (A49)

Este repositório tem um canário de detecção (tripwire) plantado: https://canarytokens.com/traffic/static/s5kkafykuqx37057av4rx09p7/post.jsp

Se essa URL for acessada, um alerta é disparado para o mantenedor — é o alarme de que alguém está sondando o repositório. Não acesse a URL do canário.


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm start
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
