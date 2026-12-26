import type { DbClient } from "../db.js";

/**
 * Job diário de alertas (node-cron, 09:00): avaliações privadas novas
 * (nota 1–3) geram um alerta para a empresa.
 *
 * - Se ALERT_WEBHOOK_URL estiver configurado, envia um POST com APENAS
 *   contagens (sem comentário, sem nome — nada de dado pessoal sai do
 *   servidor sem necessidade, baseline A11/B7).
 * - Se não houver webhook, o alerta fica registrado no painel (a empresa
 *   vê o selo "X críticas privadas aguardando resposta").
 * O job nunca falha a subida do servidor: erro de rede é logado e seguido.
 */
export async function runAlertJob(db: DbClient, webhookUrl: string): Promise<{ businessesChecked: number; alertsSent: number }> {
  // Uma consulta agregada (antes: N+1 sequencial) e webhooks com
  // concorrência limitada (antes: até 10 s por empresa, em série).
  const { rows } = await db.query(
    `SELECT b.id AS id, COUNT(r.id)::text AS pending
     FROM businesses b
     LEFT JOIN reviews r ON r.business_id = b.id AND r.destination = 'private' AND r.alert_acknowledged = FALSE
     GROUP BY b.id`,
  );
  const pendentes = (rows as { id: string; pending: string }[]).filter((r) => Number(r.pending) > 0);
  let alertsSent = 0;
  if (webhookUrl) {
    const queue = [...pendentes];
    const worker = async (): Promise<void> => {
      for (;;) {
        const row = queue.shift();
        if (!row) return;
        try {
          const res = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "private_reviews_pending", businessId: row.id, count: Number(row.pending) }),
            signal: AbortSignal.timeout(5_000),
          });
          if (res.ok) alertsSent += 1;
        } catch (erro) {
          // Rede do webhook fora do ar: o alerta continua no painel e a
          // falha fica registrada para o operador, sem dado pessoal.
          console.error(
            `alertJob: webhook falhou para a empresa ${row.id}: ${erro instanceof Error ? erro.message : "erro desconhecido"}`,
          );
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(5, queue.length) }, () => worker()));
  }
  return { businessesChecked: rows.length, alertsSent };
}
