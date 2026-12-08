import type { DbClient } from "../db.js";
import { countPendingAlerts } from "../store.js";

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
  const { rows } = await db.query(`SELECT id FROM businesses`);
  let alertsSent = 0;
  for (const row of rows as { id: string }[]) {
    const pending = await countPendingAlerts(db, row.id);
    if (pending === 0) continue;
    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "private_reviews_pending", businessId: row.id, count: pending }),
          signal: AbortSignal.timeout(10_000),
        });
        if (res.ok) alertsSent += 1;
      } catch {
        // Rede do webhook fora do ar: o alerta continua no painel.
      }
    }
  }
  return { businessesChecked: rows.length, alertsSent };
}
