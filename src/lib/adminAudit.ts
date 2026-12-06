import type { WriteBatch } from 'firebase/firestore';
import { auth } from './firebaseAuth';
import { collection, db, doc, writeBatch } from './firebaseFirestore';

export type AdminAuditEntityType = 'booking' | 'pricingRule' | 'driver' | 'vehicle' | 'adminUser' | 'message_campaign';

export interface AdminAuditEntry {
  action: string;
  entityType: AdminAuditEntityType;
  entityId: string;
  summary: string;
  details?: Record<string, unknown>;
}

/**
 * Commits an admin mutation and its immutable audit record atomically.
 * If the audit write is rejected, the business mutation is rejected too.
 */
export async function commitAdminAuditBatch(
  mutation: (batch: WriteBatch) => void,
  entry: AdminAuditEntry,
): Promise<void> {
  const user = auth.currentUser;
  if (!user?.uid || !user.email) {
    throw new Error('لا يمكن تنفيذ التغيير دون هوية مدير موثقة.');
  }

  const action = entry.action.trim();
  const entityId = entry.entityId.trim();
  const summary = entry.summary.trim();
  if (!action || action.length > 80 || !entityId || entityId.length > 128 || !summary || summary.length > 500) {
    throw new Error('بيانات سجل التدقيق غير صالحة.');
  }

  const batch = writeBatch(db);
  mutation(batch);

  const auditRef = doc(collection(db, 'auditLogs'));
  const details = entry.details ? JSON.stringify(entry.details).slice(0, 2000) : undefined;
  batch.set(auditRef, {
    action,
    entityType: entry.entityType,
    entityId,
    adminUid: user.uid,
    adminEmail: user.email,
    summary,
    ...(details ? { details } : {}),
    createdAt: new Date().toISOString(),
  });

  await batch.commit();
}
