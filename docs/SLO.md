# SLO e recuperação — AvaliaBem — avaliação pós-serviço (feliz → Google, insatisfeito → privado)

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Quando chamar uma pessoa (ESP-20, 2026-12-26)

Chama pessoa o acúmulo de avaliação privada crítica sem resposta quando o
webhook de alerta também falha: a empresa não fica sabendo, o cliente
insatisfeito espera e a crítica pode virar avaliação pública, que é o
impacto que o produto existe para evitar. A ação é olhar o painel, responder
pelo canal privado e conferir a URL do webhook, cuja falha agora fica
registrada no log do job diário. Avaliação privada isolada com webhook
entregue não chama ninguém fora do horário comercial: o selo no painel
basta. Queda da página pública de avaliação chama na hora, pois bloqueia
o cliente no momento de avaliar.
