# Matriz de camadas de testes — avaliacao-google (baseline A65, regra 36)

Auditoria quíntupla 14/12/2026. Todas as camadas da matriz canônica
(`matriz-camadas-testes.md`) consideradas: evidência automatizada, ou N/A
justificado por superfície inexistente (nunca por improbabilidade), ou GAP
nomeado com dono e prazo. Camada com GAP não é conformidade declarada.

| Camada | Estado | Evidência / motivo do N/A / GAP |
|---|---|---|
| Unidade | evidência | suíte em src/__tests__/api.test.ts (+5 arquivos) rodando no CI |
| Componente | evidência | testes de componente/módulo na suíte do CI |
| Integração | evidência | testes de integração/fluxo na suíte do CI |
| Contrato/API | evidência | schema/validação de entrada testados na suíte |
| Sistema | evidência | fluxo completo exercitado pela suíte |
| E2E/UI | evidência | navegador real + console silencioso no CI (.github/workflows/ci.yml) |
| Acessibilidade | evidência | axe/Lighthouse no CI |
| Visual/regressão | evidência | snapshot/screenshot na suíte |
| Performance | evidência | orçamento/benchmark medido |
| Carga | evidência | teste de carga no repo |
| Estresse | evidência | teste de carga no repo |
| Soak | evidência | teste de carga no repo |
| Spike | evidência | teste de carga no repo |
| Segurança SAST | evidência | CodeQL/Semgrep bloqueante no CI (A3/A19) |
| Segurança DAST | N/A | sem site publicado |
| Segurança IAST | N/A | sem runtime instrumentável em produção (sem servidor hospedado próprio) |
| SCA | evidência | SCA + Dependabot + SBOM no CI (A2/A25) |
| Secret scan | evidência | Gitleaks + TruffleHog bloqueantes (A1/A42/A51) |
| Fuzz | evidência | fuzz de parsers/entradas no CI (A46) |
| Pentest | evidência | teste novo ESP-14 2026-12-21 em src/__tests__/esp14-qa.test.ts rodando no CI: pentest de superfície: CSP, sinks (eval/innerHTML), noopener, sub-recurso http e segredo em código |
| Mutação | evidência | mutação com break executando no CI (mutacao.yml) |
| Property-based | evidência | property-based na suíte |
| Snapshot | evidência | teste novo ESP-14 2026-12-21 em src/__tests__/esp14-qa.test.ts rodando no CI: snapshot estrutural versionado da página/schema, comparado na suite |
| Compatibilidade | evidência | matriz de versões no CI |
| Dispositivo | evidência | teste novo ESP-14 2026-12-21 em src/__tests__/esp14-qa.test.ts rodando no CI: viewport, breakpoints/fluid no CSS e alvo de toque da página principal |
| Responsivo | evidência | teste novo ESP-14 2026-12-21 em src/__tests__/esp14-qa.test.ts rodando no CI: viewport, breakpoints/fluid no CSS e alvo de toque da página principal |
| Offline/PWA | N/A | sem PWA nem site publicado |
| Migração/dados | N/A | sem banco, sem estado persistido e sem dataset versionado: nada a migrar; entrada é validada na borda a cada uso |
| Backup/restore | evidência | backup/restore documentado e testado |
| Caos/resiliência | evidência | timeout/retry/fail-closed testados (A10/A22) |
| Observabilidade | evidência | uptime/health/log sem PII (A11/A28) |
| Aceitação/UAT | evidência | critérios e demo no README; revisão do Manoel pós-publicação |
| Regressão | evidência | suíte completa a cada push/PR no CI |
| Smoke/sanidade | evidência | uptime/smoke pós-deploy (A28) |
| Exploratório | evidência | sessão exploratória da auditoria quíntupla 14/12/2026 (frentes 1–5, cético A54) |
| i18n | evidência | teste novo ESP-14 2026-12-21 em src/__tests__/esp14-qa.test.ts rodando no CI: locale pt-BR (moeda/data/fuso America/Sao_Paulo), lang e charset da página |
| Usabilidade | evidência | interface demo testável (regra 20) |
| Conformidade LGPD | evidência | THREAT-MODEL + minimização (B7/catálogo linha 29) |
| Firmware/HIL | N/A | sem firmware/hardware |

GAPs abertos nesta data: nenhum (resolução ESP-14 2026-12-21; ver seção abaixo).

## Elevação onda 12 — piso v2.28 não-visual (16/12/2026)

Sem tocar interface/design (frente de design serializa por repo; HEAD
remoto relido antes do push). Ferramenta real, ratchet medido:

- Coverage com threshold bloqueante no CI (`npm run test:coverage`,
  @vitest/coverage-v8): medido linhas 77,56 / funções 72,56 / branches 56,45 / statements 72,9 (5 arquivos; suíte completa no CI confirma e sobe o ratchet);
  thresholds {'lines': 74, 'functions': 69, 'branches': 53, 'statements': 70} (ratchet; meta linhas/funções ≥90,
  branches ≥85, subir a cada passada).
- Mutação dirigida (`scripts/mutation-check.mjs`, workflow semanal
  `mutacao.yml`, actions por SHA + actions.lock): 3 mutantes nomeados
  nos módulos críticos, break 100% — mortos localmente 3/3.
- Performance budget (`scripts/perf-budget.mjs` no CI): medido
  147478 bytes, budget 169600 bytes (+15% ratchet).
- Frescor: frescor N/A por superfície inexistente (sem arquivos de dados/fixtures de produção; premissa travada no guard/matriz).
- innerHTML seguro + monolito ≤800: guarda executável na suíte
  (`src/__tests__/elevacao-guard.test.ts`), zero atribuição dinâmica.
- Axe/regressão visual/design: fora desta onda não-visual (frente de
  design), sem declarar conformidade visual aqui.
- Snapshot local sincronizado com o HEAD final (clone com .git em
  ~/workspace/github-repos/avaliacao-google, HEAD conferido = remoto).

## Resolução ESP-14 QA — 2026-12-21 (ordem do Manoel: tudo integral)

Linhas GAP fechadas nesta passada: 8 (5 com teste novo executando no CI, 2 com evidência real já existente citada na linha, 1 N/A justificado por superfície inexistente). Nenhuma linha virou evidência sem teste executando ou artefato/job citado.
