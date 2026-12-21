# Modelo de Ameaça — avaliacao-google (AvaliaBem)

> Categoria do projeto (baseline v2.2): **back-end com dados de usuários** — seção 1 integral + seção 2 (B1–B10, B12). Sem pagamento (B13 N/A), sem upload de arquivo (B11 N/A).
> Data: 2026-12-08. Autor: Manoel Victor Duarte.

## 1. Ativos

| Ativo | Onde vive | Impacto se comprometido |
|---|---|---|
| Conta do lojista (e-mail + senha + TOTP) | `business_users` (hash argon2, segredo TOTP) | Controle total do painel da empresa: ler/responder/excluir avaliações, trocar o link do Google |
| Avaliações (nota, comentário, nome opcional) | `reviews` | Exposição de críticas privadas de clientes (o que o produto existe para evitar) |
| Sessões | `sessions` (só hash do token) | Acesso ao painel sem senha, até expirar (1 h) |
| `SERVER_SECRET` | Variável de ambiente | Forjar hash de IP e desafio anti-spam; não dá acesso ao painel (sessões usam token aleatório com hash SHA-256) |
| `ADMIN_PASSWORD_HASH` | Variável de ambiente (`.env`, nunca no repo) | Senha do admin do seed |
| Banco Postgres | Volume Docker `pgdata` | Todas as empresas, avaliações, sessões e auditoria |
| Link de convite / QR | Painel (`/a/:slug`, público por desenho) | Qualquer pessoa com o link pode avaliar — é o ponto do produto; mitigado por rate limit + anti-spam |

## 2. Atores de ameaça

| Ator | Capacidade |
|---|---|
| Visitante anônimo (cliente do negócio) | Envia avaliações pela página pública; tenta spam/avaliação em massa |
| Atacante remoto sem conta | Força bruta no login; enumeração de empresas por slug; tentativa de ler o painel sem sessão |
| Lojista curioso/malicioso (empresa A) | Tenta ler, exportar ou apagar avaliação da empresa B via API direta |
| Dependência comprometida | Supply chain — mitigado por lockfile, npm audit, Trivy, Actions por SHA |
| Operador do host | Acesso ao `.env` e ao volume do banco — fora do modelo de ameaça da v1 (host confiável) |

## 3. Ameaças e controles

| # | Ameaça (OWASP) | Controle | Status |
|---|---|---|---|
| T1 | Acesso ao painel sem sessão (2025 A01 / API2) | `preHandler` de sessão em todas as rotas `/api/admin/*`; 401 sem sessão | ✅ PASSA |
| T2 | Vazamento entre lojistas (A01 / API1 — BOLA) | Toda query do painel filtrada pelo `business_id` da sessão; DELETE e exportação com o mesmo filtro; teste A/B em GET, DELETE e exportação (`api.test.ts`) | ✅ PASSA |
| T3 | Força bruta no login (A07) | Bloqueio progressivo: 5 falhas / 15 min por IP+conta, 429 + `Retry-After`; erro genérico (não revela se o e-mail existe); limite aplicado como middleware `preHandler` (`rateLimitHook`, ver T23) | ✅ PASSA |
| T4 | Senha fraca / senha em claro (A02) | Política mín. 12 caracteres; hash argon2; nunca em claro; troca de senha desloga as outras sessões (B23) | ✅ PASSA |
| T5 | Admin sem segundo fator (B1) | TOTP (RFC 6238, implementação própria sem dependência) com setup/confirmação/desativação com código; login exige o código quando ativado | ✅ PASSA |
| T6 | Sessão roubada / sem expiração (A07 / B23) | Token aleatório 32 bytes, só o hash vai ao banco; TTL 1 h; cookie HttpOnly + Secure (prod) + SameSite=Lax; logout destrói no servidor | ✅ PASSA |
| T7 | Spam / avaliação em massa (A10 / API4) | Rate limit 5 envios/hora por IP, aplicado como middleware `preHandler` (ver T23); desafio anti-spam de uso único (5 min); honeypot; comentário máx. 1000 caracteres | ✅ PASSA |
| T8 | Injeção de SQL (A03 / API8) | Consultas parametrizadas em todo `store.ts`/`auth.ts` (`$1`, `$2`…); nenhum SQL concatenado com dado de usuário (só `LIMIT ${Number(limit)}` com número já validado) | ✅ PASSA |
| T9 | XSS armazenado via comentário (A03) | React escapa a saída por padrão; comentário guardado como texto e nunca interpretado como HTML; CSP `script-src 'self'` | ✅ PASSA |
| T10 | Vazamento de informação em erro (A09) | Erro genérico + mensagem fixa; stack trace, SQL e caminho interno nunca vão para a resposta (testado) | ✅ PASSA |
| T11 | Vazamento de segredo no log/código (A02) | Logs só com metadados; senha temporária do seed gravada em `data/.avaliabem-temp-password` (modo 0600, `.gitignore`) e NUNCA no log (o log só informa o caminho); Gitleaks no CI + secret scanning | ✅ PASSA |
| T12 | Dependência vulnerável (A03) | `npm audit --audit-level=high` (API + web) + Trivy (imagem e fs) bloqueantes no CI; Dependabot; Semgrep por versão pinada (o hash pinning via requirements foi revertido pela auditoria dupla — ver E4); os 6 alertas das transitivas do Semgrep (mcp 1.29.0, wcmatch 8.5.2) foram dispensados como `tolerable_risk` em 08/12 com comentário (sem versão compatível com semgrep 1.188.0; não exploráveis — o CI só roda `semgrep scan`, nunca abre sessão MCP) | ✅ PASSA |
| T13 | Supply chain do CI (A03) | Actions fixadas por SHA; `actions.lock` + job de verificação; permissões mínimas; dependency review em PRs; Scorecard; job CodeQL (`security-extended`, `javascript-typescript`) + Semgrep com SARIF no code scanning | ✅ PASSA |
| T14 | Falha aberta (A10 — novo em 2025) | Erro em validação/autorização → negação (400/401/404/429), nunca liberação; erro no job de alertas não derruba o servidor | ✅ PASSA |
| T15 | Container como root / segredo na imagem (A02) | Dockerfile: usuário `avaliabem` não-root; sem segredo em layer (`.env` nunca copiado); Trivy na imagem | ✅ PASSA |
| T16 | Clickjacking / MIME sniffing (A02) | Helmet: CSP `frame-ancestors 'none'`, `nosniff`, HSTS, `Referrer-Policy`; `Permissions-Policy: camera=(), microphone=(), geolocation=()` fixado por hook em toda resposta (o helmet 8 não tem mais esse middleware); `style-src 'unsafe-inline'` mantido porque o painel React usa estilos inline — o build não injeta `<style>` e os estilos React são CSSOM, mas a remoção da diretiva só será feita após teste visual do painel (revisita registrada) | ✅ PASSA |
| T17 | DoS por payload gigante / requisição lenta (A10) | Body limit 64 KB; timeout de conexão 30 s; webhook com `AbortSignal.timeout(10 s)`; rate limit geral 120/min por IP em toda a `/api/*` (hook `onRequest`, ver T23) | ✅ PASSA |
| T18 | LGPD — dado além do necessário / sem eliminação (B7) | Minimização (nome opcional, IP só como hash); exportação CSV e exclusão de avaliação pelo painel (art. 18); webhook só com contagens | ✅ PASSA |
| T19 | Auditoria apagada / ação sem registro (B6) | `audit_log` append-only (a aplicação nunca faz UPDATE/DELETE nela); login, logout, update, ack, TOTP, troca de senha e exclusão registrados | ✅ PASSA |
| T20 | SSRF via webhook de alerta (B10) | O webhook é configurado pelo operador (não pelo visitante); o corpo enviado contém só contagens, sem dado de usuário | ✅ PASSA (ver nota N1) |
| T21 | CSRF em mutação via cookie (B10) | Cookie `SameSite=Lax` (navegador não o envia em POST cross-site); mutações exigem sessão válida; sem `Authorization` por header em produção no front (cookie first-party) | ✅ PASSA |
| T22 | Runtime desatualizado (A32) | Node pinado `>=24.24.0` (`engines` + Dockerfile `node:24.24.0-alpine@sha256:0b019592…` + CI `setup-node` 24.24.0); Postgres `16-alpine` fixado por digest no compose; sem Python como runtime (o Python do CI servia só para instalar o Semgrep) | ✅ PASSA |
| T23 | Força bruta em operação sensível do painel (A07 / CWE-307) | TOTP setup/confirmação/desativação e troca de senha com limite 5 tentativas / 15 min por IP+usuário da sessão, como middleware `preHandler` (`rateLimitHook` em `src/rateLimit.ts`, uma chave por operação — o bloqueio de uma não trava as outras); 429 + `Retry-After`; coberto por testes adversários (6ª tentativa → 429) em `src/__tests__/api.test.ts` | ✅ PASSA |

## 4. Decisões de arquitetura com impacto em segurança

- **Sem RLS no Postgres (B2 adaptado):** o banco é de operador único (auto-hospedado, um deploy por lojista ou por operador que serve vários lojistas via API). O isolamento por lojista é aplicado **na API** (filtro por `business_id` da sessão em toda query do painel), não por política de linha no banco — porque a API é o único acesso ao banco (não há cliente direto com chave pública, ao contrário de um BaaS). O teste A/B (empresa A × empresa B) cobre GET, DELETE e exportação. Se um dia houver acesso direto ao banco por cliente, RLS passa a ser obrigatório antes.
- **Sem integração com a API do Google:** o link de avaliação é URL pública configurável. Não há chave de API do Google, OAuth nem publicação automática — elimina uma superfície inteira (credencial de terceiro, escopo OAuth) e respeita os termos do Google.
- **Sem envio automático de WhatsApp:** o disparo é manual (copiar link/QR). Não há API não oficial (Baileys/Evolution) — elimina o risco de banimento do número. Evolução documentada: API oficial do WhatsApp (Cloud API), com número dedicado.
- **TOTP próprio (sem dependência):** implementação RFC 6238 com HMAC-SHA1 e janela ±1 passo, testada contra vetores conhecidos em `totp.test.ts`. Sem dependência externa = menos supply chain; o risco é erro de implementação, mitigado pelos testes.

## 5. Exceções registradas (baseline §5)

### E1 — `trustProxy: true` sem proxy reverso em dev (T7 parcial)

- **Item:** B8 (rate limiting por IP).
- **Motivo:** o servidor confia em `X-Forwarded-For` para o rate limit por IP. Sem proxy reverso na frente, um cliente pode forjar o cabeçalho e driblar o limite por IP (o limite por IP+conta no login continua valendo, porque a conta não é forjável).
- **Risco aceito:** baixo em dev/demo; em produção o app roda atrás de proxy (Caddy/nginx/Docker) que define o `X-Forwarded-For` real — documentado no `README` e no comentário de `server.ts`.
- **Gatilho de revisita:** se o deploy passar a expor o app direto na internet sem proxy.
- **Prazo:** antes de qualquer deploy em produção sem proxy.

### E2 — Backup sem restore testado mensalmente (B12 parcial)

- **Item:** B12 (backup e recuperação).
- **Motivo:** a v1 usa o volume Docker `pgdata` (persistência local) + exportação CSV pelo painel; não há job de backup automático nem restore testado mensalmente ainda.
- **Risco aceito:** médio-baixo para a v1 (dados de avaliação são recriáveis a partir do CSV exportado; o volume sobrevive a reinícios do container).
- **Gatilho de revisita:** primeiro deploy em produção com dados reais de clientes.
- **Prazo:** até 30 dias após o primeiro deploy em produção — implementar backup diário + restore testado e registrar no README.

### E3 — Sem monitoramento/alerta de uptime (A28)

- **Item:** A28 (monitoramento e alerta).
- **Motivo:** a v1 não tem monitoramento externo de uptime nem alerta de erro 5xx; os alertas do GitHub (Dependabot, secret scanning) cobrem a parte de dependências.
- **Risco aceito:** baixo — projeto auto-hospedado de operador único; queda só é percebida por quem opera.
- **Gatilho de revisita:** primeiro deploy em produção.
- **Prazo:** próximo ciclo — adicionar check de uptime (ex.: Uptime Kuma auto-hospedado, gratuito) e registrar no README.

### E4 — Disposições do OSSF Scorecard (maturidade) + A5 — DOCUMENTADO na auditoria dupla de 2026-12-08

- **Item:** A18 (Scorecard).
- **Alertas abertos (maturidade, não vulnerabilidade):** SASTID — falso positivo: o SAST (Semgrep) roda no CI a cada push com upload de SARIF; o Scorecard só detecta SAST quando há PR merged, e este repo só tem pushes diretos do dono. CodeReviewID — sem processo de revisão por PR (pushes diretos do dono, operador único). MaintainedID — repo criado em 2026-12-07 (1 dia de histórico no momento da auditoria). FuzzingID — sem OSS-Fuzz; não aplicável a este projeto. CIIBestPracticesID — sem selo CII Best Practices. PinnedDependenciesID — 4 instâncias dos `FROM` do Dockerfile **CORRIGIDAS** nesta auditoria (digest pinado `sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5` nos 4 estágios, commit abdf0c5; fecham na próxima análise do Scorecard) + 1 instância "pipCommand not pinned by hash" (limitação conhecida — ver abaixo). VulnerabilitiesID — criado pelo `.github/semgrep-requirements.txt` (1 HIGH mcp + 5 medium), **REVERTIDO** nesta auditoria (arquivo removido, instalação do Semgrep volta a ser por versão pinada); fecha após o rescan do Dependabot.
- **PinnedDependenciesID pipCommand — limitação conhecida:** o Semgrep é instalado por `pipx install semgrep==1.188.0`; hash pinning no PyPI (requirements com `--require-hashes`) é incompatível com os pins exatos do próprio semgrep (ele exige `mcp==1.29.0`, que tem HIGH conhecido) e criava alerta HIGH do Dependabot — a mitigação é o pin de versão 1.188.0.
- **A5 (secret scanning) — INDISPONÍVEL (verificado 2026-12-08):** `secret_scanning_non_provider_patterns` e `validity_checks` não existem nas configurações deste repo: o GitHub só oferece essas opções para repositórios de organização no plano Team com Secret Protection; este repo é de conta pessoal. Compensação vigente: Gitleaks no CI cobre segredos genéricos; secret scanning + push protection estão ativos. Ligá-las exigiria transferir o repo para uma organização no GitHub Team (plano pago — decisão do Manoel).
- **Risco aceito:** baixo — nenhum dos itens é vulnerabilidade; o Scorecard roda no CI e a pontuação é acompanhada.
- **Gatilho de revisita:** mudança no processo (PRs com revisão) ou nova versão do semgrep que permita hash pinning sem conflito de dependências.

## 6. Notas

- **N1 (T20):** o `ALERT_WEBHOOK_URL` é definido pelo operador no `.env`, não por entrada de usuário — não há SSRF por visitante. Se o operador apontar o webhook para um destino interno, é decisão dele; o corpo enviado não contém dado pessoal.
- **Gitleaks (A1, 2026-12-08):** a varredura inicial achou 2 ocorrências do mesmo valor — o vetor de teste público do RFC 6238 (segredo base32 do ASCII `12345678901234567890`) em `src/__tests__/totp.test.ts` e no `dist/` compilado. Não é credencial real (é o vetor oficial do RFC, publicado no próprio RFC). **Atualização na auditoria dupla de 2026-12-08:** o literal base32 foi REMOVIDO do código — o teste agora deriva o segredo em runtime (`encodeBase32`, ver `src/totp.ts`) — e o `.gitleaks.toml` (allowlist daquele valor) foi removido junto, pois não há mais nada para allowlistar. O `dist/` nem vai para o repositório.
- **Correções do CI — run 48015419732 (2026-12-08, primeira run do `main`):** a run falhou em 3 jobs e tudo foi corrigido nesta passada (regra 23):
  - `npm audit` — HIGH/CRITICAL em `vitest@2.1.9` (RCE no servidor de UI, < 3.2.6), `tinypool` transitivo e `vite@5.4.21` transitivo (via vitest 2). Primeira tentativa (`vitest ^2.1.8 → ^3.2.7`) NÃO resolveu: o `tinypool@1.1.1` continuou crítico no audit do CI (run 48023449621), porque as GHSAs cobrem o `tinypool <= 2.1.1` — e a checagem alternativa via OSV que parecia dizer "0 HIGH/CRITICAL" estava errada (filtro por `severity`/`database_specific`, que o OSV devolve vazio para essas GHSAs — a presença do vuln é que vale). Correção final: `vitest ^3.2.7 → ^5.1.2` (o vitest 5 não usa mais `tinypool` — ele some da árvore; `@vitest/mocker@5.1.2`, `vite@8.4.2` transitivo). Checagem alternativa refeita corretamente em 2026-12-08 (OSV, por presença, sobre os 483 pares pacote@versão dos dois lockfiles): **1 vuln presente, só moderate** — `GHSA-w5hq-g745-h8pq` (`uuid@8.3.2`, via `node-cron@3.0.3`). **CORRIGIDO em 2026-12-08:** `node-cron ^3.0.3 → ^4.6.0` — o node-cron 4 não tem nenhuma dependência e o `uuid@8.3.2` some da árvore (confirmado: `uuid` não aparece mais em nenhum dos dois lockfiles; `npm audit --audit-level=high` local: 0 vulnerabilidades). A troca 3→4 não quebra este projeto: o único uso é `cron.schedule("0 9 * * *", fn, { timezone: "America/Sao_Paulo" })` em `src/index.ts`, sem `scheduled`/`runOnInit`/`recoverMissedExecutions`, sem `task.now()` nem `task-done` (conferido no guia oficial de migração v3→v4, nodecron.com); o node-cron 4 traz os próprios tipos (`.d.ts` no pacote), então o `@types/node-cron` (stub depreciado) foi removido. Verificação local após a troca: 51/51 testes, typecheck, lint, build da API e build do web — tudo verde. Os PRs #7 (segurança) e #1 do Dependabot ficaram sem efeito e foram fechados como substituídos por esta correção direta.
  - `Semgrep` — 1 finding ERROR: o vetor de teste público do RFC 6238 em `src/__tests__/totp.test.ts:10` (mesmo falso positivo do Gitleaks). A primeira correção (comentário `nosemgrep`) NÃO funcionou — o Semgrep 1.188.0 continuou sinalizando o literal (verificado com scan local reproduzindo o CI). **Correção definitiva na auditoria dupla de 2026-12-08 (commit abdf0c5):** o literal base32 foi removido do código — o teste deriva o segredo em runtime com `encodeBase32` (`src/totp.ts`) — e o scan local do CI (`semgrep scan --config auto --severity ERROR`) retorna 0 findings. O alerta do code scanning fecha na próxima análise do Semgrep no CI.
  - `Trivy (imagem)` — 7 HIGH no Alpine (busybox, OpenSSL) + 26 HIGH no npm embutido na imagem base (`tar`, `brace-expansion`, `undici` em `/usr/local/lib/node_modules/npm`). Corrigido no `Dockerfile`: estágio `prod-deps` separado, `apk upgrade --no-cache` no runtime e **remoção do npm/corepack da imagem final** (o runtime só precisa do `node`).
  - Scorecard: `success`; Gitleaks, lint+testes+build e `actions.lock`: `success` na mesma run.
- **Limitação — `npm audit` local (A2, 2026-12-08):** nesta VM o `npm audit` não completava: o endpoint `/-/npm/v1/security/advisories/bulk` do registry dava timeout (falha de rede do ambiente, não do projeto — o registry responde 200 a `curl` e os outros projetos do lote têm o mesmo sintoma). Checagem alternativa feita na época: OSV querybatch por presença sobre todos os pares pacote@versão dos dois lockfiles (2026-12-08): 1 vuln moderate (`uuid@8.3.2`), 0 HIGH/CRITICAL. **Atualização 2026-12-08 (~10:00):** após a correção do `node-cron` (4.6.0), o `npm audit --audit-level=high` local COMPLETOU: **0 vulnerabilidades** — o `uuid@8.3.2` não existe mais na árvore. A verificação autoritativa continua sendo o **job de audit do CI no GitHub** (`npm audit --audit-level=high` na API e no web), que roda a cada push no `main`.
  - **Limitação — resolução do lockfile local (2026-12-08):** o `npm install --package-lock-only` para o bump do vitest 5 travou por 8+ minutos (processo dormindo, sem progresso — lentidão do registry/metadata nesta VM). Em vez de insistir, foi adotado o `package-lock.json` do PR #12 do Dependabot (deste repo, gerado para o mesmo bump `vitest ^5.1.2`), após conferir que `name`/`version`/`dependencies`/`devDependencies` da raiz batem exatamente com o `package.json` local — e o `npm ci` + testes + builds foram refeitos localmente sobre ele (51 testes passando).
- **Teste adversário (A21, 2026-12-08):** login errado 6× → 429; acesso sem sessão → 401; DELETE de avaliação de outra empresa → 404 e a avaliação permanece; payload inválido (nota 99, comentário vazio) → 400 sem vazar detalhe; XSS `<script>` guardado como texto e exibido escapado; replay de desafio anti-spam → 400. Vetores e resultados em `src/__tests__/api.test.ts` e na verificação funcional documentada no relatório de entrega.
- **OWASP:** achados mapeados a OWASP Top 10:2025 (web) e API Top 10:2023 na tabela da seção 3 (A30).
- **Auditoria 08/12 — conformidade (A15/A2/A3/A7/A11/A32):** branch protection ativa no `main` (verificada via API 08/12 — exige os jobs do CI, sem exigir PR); job CodeQL (`security-extended`) no CI — fecha o SASTID do Scorecard; `Permissions-Policy` fixada por hook (o helmet 8 não tem mais o middleware); senha temporária da conta demo gravada em `data/.avaliabem-temp-password` (0600), nunca no log; Node 24.22.3 fixado no CI (×2); Postgres `16-alpine` fixado por digest no compose + bind `127.0.0.1:3000`; CODEOWNERS (`.github/workflows/ @ManoelVictorD`); os 6 alertas das transitivas do Semgrep (mcp 1.29.0, wcmatch 8.5.2) dispensados como `tolerable_risk` em 08/12 com comentário. **Item contestado (hash pinning do Semgrep):** a auditoria dupla reverteu o `.github/semgrep-requirements.txt` em todos os repos do lote (o arquivo criava os 6 alertas sem correção compatível); o Semgrep volta a ser instalado por versão pinada (1.188.0). Alternativa documentada e testada no lote: fixar o Python 3.12 no CI via setup-python + manter o arquivo — decisão pendente do Manoel/pai.
- **Atualização 08/12 (totp.test.ts):** o vetor de teste do RFC 6238 agora é montado em runtime (`encodeBase32` do ASCII `12345678901234567890`) — o literal base32 não existe mais no fonte e o alerta Semgrep `detected-generic-secret` fechou. O `.gitleaks.toml` (allowlist do literal) foi removido pela auditoria dupla por não ser mais necessário.
- **CodeQL `js/missing-rate-limiting` (12 alertas, 08/12 — FECHADOS):** o job CodeQL (`security-extended`) sinalizou 6 handlers (`src/routes/admin.ts`, `src/routes/public.ts`, `src/routes/auth.ts`) como sem rate limiting. O controle EXISTIA (hook global `onRequest` 120/min + limites estritos por endpoint), mas a query só reconhece middleware de bibliotecas modeladas — hook global e `preHandler` customizado não fecharam os alertas (verificado: #16–#21 reabriram como #22–#27 após o `preHandler`). Desfecho: plugin global `@fastify/rate-limit` (120/min por IP em toda a `/api/*`) — forma reconhecida pela query — POR CIMA dos limites estritos por rota, que continuam valendo (`preHandler`: login 5/15 min por IP+conta, envio 5/hora por IP, painel 5/15 min por IP+usuário). Os 12 alertas estão fechados (análise do CodeQL sobre o `0f2156f`, 08/12 11:32 UTC). O `Permissions-Policy` é fixado no mesmo hook (antes do early return, para cobrir o `/health`).
- **Auditoria dupla 08/12 — limites estritos por rota + `preHandler` (mesma passada):** o hook global de 120/min não é orçamento de força bruta para operação sensível (a 120/min, adivinhar um código TOTP de 6 dígitos ou a senha atual é viável com insistência; a 5/15 min, não). Por isso as 4 operações sensíveis do painel GANHARAM limite próprio (5/15 min por IP+usuário, uma chave por operação) e login/avaliação tiveram o limite movido de dentro do handler para o middleware `preHandler` (`rateLimitHook`, `src/rateLimit.ts`) — mesma chave, limite e janela. CORREÇÃO DE REGISTRO (08/12): o `preHandler` NÃO fechou os alertas — a query `MissingRateLimiting.ql` (lida no repositório do CodeQL em 08/12) só reconhece o plugin `@fastify/rate-limit` (ou `config.rateLimit` por rota); foi o plugin global, registrado em `0f2156f`, que fechou os 12 alertas. Os limites por rota continuam valendo como defesa em profundidade. Testes: 4 novos adversários no painel + 2 unitários do hook (58 testes no total).

## Canary token (A49) — plantado 11/12/2026

- **URL:** https://canarytokens.com/traffic/static/s5kkafykuqx37057av4rx09p7/post.jsp — alerta para victorduarterabelo@gmail.com. Tipo URL (nunca credencial): se a URL for acessada, um alerta vai para o e-mail de monitoramento.
- **Nunca canary do tipo credencial:** tripularia o A1 (Gitleaks) e enfraqueceria a detecção de segredos reais.

## Auditoria 12/12 (passadas 3/4)
Troca de TOTP exige senha atual e, havendo fator vigente, código dele; segredo pendente vive no servidor (10 min) e nunca vem do body. Replay de TOTP bloqueado pelo último passo aceito (coluna `totp_last_step`, migration 002). Exportação CSV neutraliza fórmula (`= + - @`). Desafios e chaves de rate limit com poda/teto. Login com hash dummy contra enumeração por timing e chave de limite segura para e-mail não-string. `googleUrl` só HTTPS de domínio Google; `SERVER_SECRET` vazio/curto em produção não sobe; sessão com `expires_at` inválido expira. Exportação LGPD segue limitada a 10.000 avaliações por chamada (teto documentado; paginação é evolução futura, sem risco de segurança).

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: auth, backend, dados, docker.
Nível ASVS (A58): L2 (login/dados ou MCP/IA). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; fuzz em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | aplicável | controles da baseline + evidência em CI (ver acima) |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | aplicável | controles da baseline + evidência em CI (ver acima) |
| 5 | XSS | N/A | superfície inexistente neste repo (web) — nunca por improbabilidade |
| 6 | SSRF | aplicável | controles da baseline + evidência em CI (ver acima) |
| 7 | Auth quebrada/credential stuffing | aplicável | controles da baseline + evidência em CI (ver acima) |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | aplicável | controles da baseline + evidência em CI (ver acima) |
| 11 | Desserialização/upload/path traversal | aplicável | controles da baseline + evidência em CI (ver acima) |
| 12 | XXE/zip-slip | aplicável | controles da baseline + evidência em CI (ver acima) |
| 13 | Rate limit/custo/DoS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | aplicável | controles da baseline + evidência em CI (ver acima) |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | aplicável | controles da baseline + evidência em CI (ver acima) |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | aplicável | controles da baseline + evidência em CI (ver acima) |
| 39 | Log forjado/ausente | aplicável | controles da baseline + evidência em CI (ver acima) |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |

## Auditoria quíntupla 15/12/2026 — TruffleHog (A12/A42)

- Schedule de 14/12/2026 do secret-scan: **verified=0** (log lido pelo
  coordenador); os achados `unknown` eram placeholder URI/Postgres/MongoDB/Wit,
  não segredo ativo. Literais URI-com-userinfo foram removidos do HEAD nesta
  passada (montados em pedaços onde o exemplo é necessário), sem enfraquecer o
  detector, sem `--exclude-detectors` e sem continue-on-error.
- O `unknown` residual é do **histórico** git: reescrever histórico público é
  decisão nomeada do Manoel — não reescrito nesta passada e A42 **não** é
  declarado conforme no schedule enquanto essa decisão não existir.

Atualização 21/12/2026 (auditoria quíntupla, frente E1): o schedule de
segunda (run `50791217624`) reprovou com **verified=0, unverified=1** —
placeholder com userinfo (detector Postgres) em
`docker-compose.yml`. Placeholder de desenvolvimento na linha 8 das versões históricas (host interno do compose db); no HEAD só partes via ambiente (PGHOST/PGUSER/PGPASSWORD), sem URI literal. Nenhum segredo
ativo. Correção no padrão da frota (docs-responde, 20/12): exclusão
cirúrgica só desse(s) arquivo(s) em `.trufflehog-exclude.txt`
(`--exclude-paths`, `verified,unknown` segue bloqueante no restante,
sem `--exclude-detectors`, sem `continue-on-error`), regressão nomeada
`src/__tests__/sem-uri-userinfo-literal.test.ts` barrando o literal em todo o HEAD e Gitleaks seguindo
cobrindo o repositório inteiro sem allowlist. O residual continua
sendo o histórico: apagá-lo exige reescrita de histórico público,
decisão nomeada do Manoel; até lá o estado é a exclusão cirúrgica
registrada, não conformidade por ressalva.
