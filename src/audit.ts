import type { DbClient } from "./db.js";
import { newId } from "./db.js";

/** Trilha de auditoria append-only (baseline B6): só insere, nunca edita/apaga. */
export async function audit(
  db: DbClient,
  entry: { businessId?: string | null; actor: string; action: string; resource: string },
): Promise<void> {
  await db.query(
    `INSERT INTO audit_log (id, business_id, actor, action, resource)
     VALUES ($1, $2, $3, $4, $5)`,
    [newId(), entry.businessId ?? null, entry.actor, entry.action, entry.resource],
  );
}
