# Política de Segurança — avaliacao-google (AvaliaBem)

## Como reportar uma vulnerabilidade

**Não abra uma issue pública.** Envie um e-mail para **victorduarterabelo@gmail.com** com o assunto `[SECURITY] avaliacao-google — <resumo>`, descrevendo o problema, como reproduzir e o impacto estimado.

- **Prazo de resposta:** até 5 dias úteis para o primeiro retorno; correção de vulnerabilidade crítica em até 24 h após a confirmação.
- **O que não reportar como vulnerabilidade:** a senha temporária impressa **uma vez no log** na primeira subida sem `ADMIN_PASSWORD_HASH` (é o comportamento documentado — em produção, defina o hash no `.env`); a limitação de `trustProxy` sem proxy reverso (documentada no THREAT-MODEL como risco aceito — nunca exponha o app direto sem proxy em produção).

## O que o projeto faz com dados

- **Dados armazenados (Postgres):** empresas (nome, slug, link do Google, mensagem de agradecimento); usuários da empresa (e-mail, hash argon2 da senha, segredo TOTP); avaliações (nota, comentário, nome opcional do cliente, destino google/privado, **hash do IP** — nunca o IP em claro, flag de alerta); sessões (hash do token, expiração); trilha de auditoria append-only.
- **Minimização (LGPD):** só o necessário é coletado — nome do cliente é opcional, não há CPF, e-mail ou telefone do cliente, e o IP vira hash com o segredo do servidor. O lojista é o controlador dos dados dos clientes dele: cabe a ele ter base legal para usá-los e atender pedidos dos titulares. O sistema dá a ele as ferramentas: exportação CSV (acesso/portabilidade, art. 18) e exclusão de avaliação pelo painel (eliminação, art. 18, VI).
- **Envios externos:** nenhum dado pessoal sai do servidor por padrão. O webhook opcional de alertas (`ALERT_WEBHOOK_URL`) envia **só contagens** (tipo, `businessId`, quantidade) — sem comentário e sem nome. O link do Google é uma URL pública configurada pelo lojista; não há integração com API do Google.
- **Logs:** só metadados de operação (rota, status, contagem de alertas). Nunca senha, token, segredo TOTP, comentário de avaliação nem dado pessoal.
- **Sem telemetria, sem analytics, sem cookies de rastreamento.** O único cookie é o de sessão (`avaliabem_session`, HttpOnly, Secure em produção, SameSite=Lax, 1 h).

## Superfície de ataque (resumo)

| Superfície | Proteção |
|---|---|
| Página pública (`/api/public/:slug`) | Rate limit 5/hora por IP, desafio anti-spam de uso único, honeypot, validação Zod, sem dado sensível na resposta |
| Login (`/api/auth/login`) | Argon2, bloqueio progressivo (5 falhas / 15 min), TOTP quando ativado, erro genérico (não revela se o e-mail existe), sessão de 1 h |
| Painel (`/api/admin/*`) | Sessão obrigatória em todas as rotas; toda query filtrada pelo `business_id` da sessão (isolamento por lojista); validação Zod |
| Banco (Postgres) | Consultas parametrizadas; sem RLS (banco de operador único — o isolamento é aplicado na API, ver THREAT-MODEL); backup via volume Docker + exportação CSV |
| Front-end (React) | CSP restritiva (`script-src 'self'`), React escapa a saída por padrão, sem dependência externa em runtime |
| CI / supply chain | Gitleaks, npm audit, Trivy, Semgrep + SARIF, dependency review, Actions por SHA + actions.lock, Scorecard |

O modelo de ameaça completo — incluindo riscos aceitos e exceções — está em [THREAT-MODEL.md](THREAT-MODEL.md).

## Plano de resposta a incidente

O plano completo está em [INCIDENT-RESPONSE.md](INCIDENT-RESPONSE.md) — triagem, contenção por cenário (senha/TOTP comprometidos, vazamento de avaliação de outra empresa, banco exposto, imagem vulnerável, painel alterado), comunicação e post-mortem. Resumo:

1. **Quem age:** o mantenedor (Manoel Victor Duarte).
2. **Conter:** trocar a senha no painel (desloga todas as sessões) ou rodar o `SERVER_SECRET` e reiniciar (invalida todas as sessões); se o banco foi exposto, isolar o host e preservar os dados para análise.
3. **Prazo:** crítico (vazamento entre empresas, sessão tomada) em até 24 h; demais em até 5 dias úteis.
4. **Comunicar:** o lojista afetado é avisado por e-mail (após a correção) e, se houver dado pessoal de cliente exposto, avalia-se a comunicação aos titulares e à ANPD nos prazos da LGPD.
5. **Registrar:** post-mortem curto no THREAT-MODEL (o que aconteceu, o que foi corrigido, o que mudou no checklist).
