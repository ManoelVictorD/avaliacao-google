# Runbook — avaliacao-google

1. Alerta de uptime/CI vermelho: confirme ao vivo (demonstração e
   console), nunca feche por silêncio.
2. Quebra causada por mudança recente: rollback (docs/ROLLBACK.md).
3. Falha de segurança: contenha, corrija com teste de regressão,
   registre no CHANGELOG.
4. Pós-incidente sem culpa: causa, impacto, correção e trava nova no
   checklist — na mesma passada.
