-- Auditoria 12/12: segredo TOTP pendente vinculado ao servidor (setup),
-- expiração do pendente e último passo aceito (anti-replay).
ALTER TABLE business_users ADD COLUMN IF NOT EXISTS totp_pending_secret TEXT;
ALTER TABLE business_users ADD COLUMN IF NOT EXISTS totp_pending_expires_at TIMESTAMPTZ;
ALTER TABLE business_users ADD COLUMN IF NOT EXISTS totp_last_step BIGINT;
