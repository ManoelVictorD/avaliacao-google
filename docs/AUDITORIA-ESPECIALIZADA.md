# Auditoria especializada — 9 auditores (17/12/2026)

Data: 2026-12-17 (passada das 05:30 -03). HEAD auditado: `9ecf9522a7d450ffc510adb211df28cbdf65ec1d`.
Método: captura desktop/tablet/mobile com `capturar.py` olhada com rubrica
(sobreposição, fora de card, corte, overflow, vazio preso, `[object`, datas
pt-BR), axe-core, assinatura de layout de `auditores.py` comparada aos
vizinhos do lote, percurso de usuário exercido no navegador, suíte do repo
antes/depois. Evidência bruta (screenshots, JSON de captura/axe/percurso,
assinaturas) em `hidden_files/auditoria-especializada-2026-12-17-0530/evidencia (goal seven-per-day-github-projects-program)/avaliacao-google/` e arquivos do lote na mesma pasta.

Defeito bloqueante encontrado e corrigido nesta passada: o painel nascia **sem estilo** — `web/vite.config.ts` não registrava o plugin do Tailwind v4, então o CSS gerado tinha só o preflight e nenhum utilitário (screenshot `antes-desktop.png`: texto cru no canto). Correção: plugin `@tailwindcss/vite` registrado + landmark `<main>` no login + regressões nomeadas em `src/__tests__/elevacao-guard.test.ts`. Re-captura `depois-*.png` mostra o cartão índigo→verde com tipografia serifada.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 design/personalidade | PASSA | Identidade própria (índigo/verde-estrela, Georgia no título, metáfora da avaliação que vai para o Google × crítica privada); assinatura de layout × vizinhos do lote: máxima 0,200 (cobra-pix, também login) — abaixo de 0,80, sem arquétipo repetido (`assinaturas-lote-a.json`) |
| AUD-02 layout visual | PASSA | Antes: sem estilo (corrigido). Depois: desktop/tablet/mobile olhados, overflowX=0 nos 3, sem sobreposição/corte; `depois.json` |
| AUD-03 UX/navegação | PASSA | Percurso exercido: Tab foca e-mail, submit vazio barrado pela validação, rotas login/dashboard/avaliação pública com `<main>`; estado de erro do login com `role=alert` (`percurso-lote-a.json`) |
| AUD-04 acessibilidade/performance | PASSA | axe antes: landmark-one-main+region (moderate); depois: 0 violações (`axe-depois.json`). Budget: `perf-budget` 150.412/172.345 bytes; dist web 316.185 bytes |
| AUD-05 front-end/console | PASSA | Console 0 erros/avisos nos 3 viewports depois da correção; guarda anti-innerHTML na suíte; nenhum `dangerouslySetInnerHTML` |
| AUD-06 back-end/segurança | PASSA | Suíte 73/73 (71 antes + 2 regressões): auth argon2/TOTP, rate-limit, validação zod, testes adversários existentes verdes |
| AUD-07 full-stack | PASSA | Fluxo login→dashboard e avaliação pública cobertos pelos testes de API/integração da suíte; build web (`vite build`) verde |
| AUD-08 arsenal/referências | PASSA | arsenal consultado nesta passada: `referencias-github-arsenal.md` (a11yproject, OWASP CheatSheetSeries, awesome-design-systems) e `dashboards-modernos-referencias-ideias.md` (KPI com contexto, torre de controle) → decisão: landmark/contraste (a11yproject) e auth segura (OWASP Cheat Sheets) → evidência: `<main>` no login, axe 0, argon2+rate-limit no servidor |
| AUD-09 cético independente | NÃO PASSA — aguardando cético independente | Quem corrigiu não se autoaprova; outro agente re-audita do zero com a folha de contato |

Testes: 71/71 antes, 73/73 depois. Sem defeito aberto conhecido nesta passada além do AUD-09.

## AUD-09 — cético independente (17/12/2026, segunda verificação)
Independência: agente diferente de quem auditou/corrigiu AUD-01..08; fonte viva conferida antes da leitura deste documento (tarball do HEAD remoto `60cb6b50f636510a0702f08f53fda41f972943a9`, captura própria nos 3 viewports quando há UI, suíte rodada, folha de contato desktop/mobile olhada procurando gêmeo/arquétipo repetido).
Tentativas de refutação:
- AUD-01 gêmeo de login: folha de contato desktop/mobile comparada com cobra-pix/estoque-zero/mei-no-azul/titular-direto — cartão centrado é superfície de login, mas cabeçalho índigo→verde-estrela, Georgia e metáfora avaliação×crítica privada distinguem; assinatura registrada 0,200, sem arquétipo repetido além do login
- AUD-02/05 captura própria 3 viewports do build web: overflowX=0, console 0 erros/avisos, sem corte/sobreposição nos screenshots olhados
- AUD-05 innerHTML: varredura em src/web sem innerHTML/dangerouslySetInnerHTML fora da guarda de teste
- AUD-06/07 suíte rodada do zero: 73/73 verdes
Nenhuma refutação prosperou: cada PASSA/N/A de AUD-01..08 se sustenta na evidência própria do cético.
| AUD-09 cético independente | PASSA | Tentativas de refutação registradas acima; folha de contato olhada; independência registrada |
