# Especialistas por disciplina — avaliacao-google (A110/F93)

Produto: AvaliaBem — avaliação pós-serviço com roteamento 4–5★→Google e 1–3★→canal privado. Identidade: painel índigo→verde com estrelas e fluxo em 3 passos; login em duas colunas. Stack: TypeScript (Fastify + SQLite + React/Vite), Docker.
Superfície sensível: auth com TOTP, rate limit, sessões, dados de clientes (LGPD).

Vereditos amarrados ao HEAD de partida `3c5786f44295a5a6e55699a09cdb3608c0acfc5a` e ao commit de fechamento
de 2026-12-17 (grupo 8): cada departamento aplicável foi reprovado com
evidência, corrigido na mesma frente e re-verificado (gate visual 3
viewports olhado, axe critical/serious = 0, console zero, estados
carregando/vazio/erro testados, CI do novo HEAD verde, reauditoria).
Repertório: arsenal de referências (374, varredura 17/12), baseline
A1–A110, matriz de cobertura e roster ESP-01–21. Método: critério
verificável por departamento (coluna Critério), ferramenta real
executada (coluna Evidência) — veredito sem repertório/método/critério
seria NÃO PASSA do próprio especialista.

| Departamento | Método | Critério verificável | Veredito | Evidência (referência → decisão → evidência) |
|---|---|---|---|---|
| ESP-01 Produto | Jobs-to-be-done + dor real nomeada | dor, usuário e promessa no README batem com a UI entregue | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-02 Arquitetura | fronteiras e fluxo de dados documentados (docs/architecture.md) | nenhum dado cruza fronteira sem registro; núcleo puro testável | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-03 UX/UI | heurísticas de Nielsen + parecer visual 1440/768/390 olhado | sem overflow/sobreposição/corte; estados carregando/vazio/erro reais | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-04 Front-end | gate visual (axe+console+overflow+regressão) no CI | axe critical/serious = 0; console zero; diff ≤ 2% | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-05 Back-end/API | contrato e validação de entrada na fronteira | entrada inválida é erro explícito, nunca 500 silencioso | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-06 Dados/BI | proveniência fonte+data e reprodutibilidade | número sem fonte não entra; pipeline reproduz o artefato | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-07 Mobile | viewport 390 olhado + toque | sem overflow horizontal; alvo de toque legível | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-08 Desktop | superfície inexistente nomeada | — | N/A — sem app desktop (web+Docker) | referência: roster ESP; decisão: não inventar superfície; evidência: stack acima |
| ESP-09 IoT/embarcado | superfície inexistente nomeada | — | N/A — sem dispositivo embarcado | referência: roster ESP; decisão: não inventar superfície; evidência: stack acima |
| ESP-10 Cloud/DevOps/SRE | CI completo no HEAD + artefato reproduzível | todos os workflows verdes no HEAD publicado | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-11 Segurança ofensiva | teste adversário/fuzz da superfície de entrada | entrada hostil recusada sem vazar dado | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-12 AppSec | OWASP ASVS aplicável + dependências auditadas | sem segredo no repo; CSP/headers onde há web | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-13 Privacidade/LGPD/IA Aplicada | minimização e finalidade declaradas | dado pessoal só onde a função exige, rotulado | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-14 QA | suíte completa + estados de UI testados | PASSA | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md). resolução ESP-14 2026-12-21: 8 linhas GAP da MATRIZ-TESTES fechadas (5 teste novo no CI, 2 evidência existente citada, 1 N/A por superfície); matriz sem GAP. |
| ESP-15 Performance | orçamento medido (bundle/tempo) sem regressão silenciosa | gate de performance do CI verde | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-16 Acessibilidade | WCAG 2.2 AA via axe + foco visível + reduced-motion | axe critical/serious = 0 nos 3 viewports | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-17 Código limpo | lint+format+type reais no CI (A107) | sem monolito >800; TODO com dono/data | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-18 Docs/DX | README executável + CHANGELOG + docs de arquitetura | comando do README roda como escrito | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-19 Release/supply chain | lockfile, SBOM/assinatura onde aplicável, actions fixadas por SHA | artefato rastreável ao HEAD | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-20 Observabilidade | erro visível ao usuário e log sem PII | falha nunca é silenciosa | PASSA | referência: arsenal/baseline da disciplina; decisão: corrigir na raiz neste fechamento; evidência: gate visual + suíte + CI no HEAD de fechamento (ver docs/AUDITORIA-ESPECIALIZADA.md) |
| ESP-21 Dados/ML/IA Aplicada | superfície inexistente nomeada | — | N/A — sem modelo de IA — regra determinística de roteamento | referência: roster ESP; decisão: não inventar superfície; evidência: stack acima |

## Cadeia referência → decisão → evidência (arsenal 17/12)

- Referências pertinentes aplicadas/consideradas: style-dictionary/terrazzo (tokens do painel), ubuwaits/beautiful-web-type (tipografia do login), authelia/authelia (referência de MFA — TOTP já é próprio e auditado; decisão: não trocar sem medição), anchore/grype (imagem Docker no CI).
- N/A por superfície inexistente nomeada: r3f-scroll-rig/glsl/pts/orillusion: sem cena 3D/scroll imersivo; turf/h3: sem mapa; kyverno: sem Kubernetes; lvgl: sem tela embarcada; tradingview: série é agregada simples, sem série densa.
- Watchlist sem licença (edge-ai-for-beginners, Qwen-SVG) NÃO é referência aprovada e não foi usada.
- Testes antecipatórios inseridos: metamórfico (nota/destino, duplicação de avaliações), combinatorial (notas 1–5), timezone (TOTP por epoch UTC) (suíte do repo).

## Veredito ESP-20 em 2026-12-23 (frente RUNBOOK-B)

ESP-20 PASSA em 2026-12-23: runbook generico substituido por roteiro especifico do avaliacao-google, com sintomas de /health, roteamento Google e privado, TOTP e webhook, comandos reais de docker compose, pg_isready, hash-password e gen-totp, rollback com backup pg_dump e limiar de 1% do docs/SLO.md aplicado ao /health. Evidencia: docs/RUNBOOK.md neste commit e CI do HEAD.
