import crypto from "node:crypto";
import { q, q1 } from "./db";

export async function notify(userId: string, type: string, title: string, body?: string, link?: string): Promise<void> {
  await q("INSERT INTO notifications (id, user_id, type, title, body, link, created_at) VALUES (?,?,?,?,?,?,?)", [
    crypto.randomUUID(),
    userId,
    type,
    title,
    body ?? null,
    link ?? null,
    new Date().toISOString()
  ]);
}

export async function audit(
  actorId: string | null,
  action: string,
  entity?: string | null,
  entityId?: string | null,
  meta?: Record<string, unknown> | null,
  ip?: string | null
): Promise<void> {
  await q("INSERT INTO audit_logs (id, actor_id, action, entity, entity_id, meta, ip_hash, created_at) VALUES (?,?,?,?,?,?,?,?)", [
    crypto.randomUUID(),
    actorId,
    action,
    entity ?? null,
    entityId ?? null,
    meta ? JSON.stringify(meta) : null,
    ip ? crypto.createHash("sha256").update(ip).digest("hex") : null,
    new Date().toISOString()
  ]);
}

export async function setting(key: string, fallback = ""): Promise<string> {
  const row = await q1<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]);
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await q("INSERT INTO settings (key, value) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key = ?)", [key, value, key]);
  await q("UPDATE settings SET value = ? WHERE key = ?", [value, key]);
}
