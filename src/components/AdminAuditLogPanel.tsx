import React, { useEffect, useState } from 'react';
import { collection, db, limit, onSnapshot, orderBy, query } from '../lib/firebaseFirestore';

type AuditRecord = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  adminEmail: string;
  summary: string;
  details?: string;
  createdAt: string;
};

const entityLabels: Record<string, string> = {
  booking: 'حجز',
  pricingRule: 'تسعير',
  driver: 'سائق',
  vehicle: 'سيارة',
  adminUser: 'حساب إداري',
  siteContent: 'محتوى الموقع',
  mediaAsset: 'مكتبة الوسائط',
  message_campaign: 'حملة رسائل',
};

export const AdminAuditLogPanel: React.FC = () => {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const auditQuery = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100));
    return onSnapshot(
      auditQuery,
      (snapshot) => {
        setRecords(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as AuditRecord)));
        setLoading(false);
        setError('');
      },
      () => {
        setError('تعذر تحميل سجل التدقيق. تحقق من صلاحية قراءة السجل والاتصال.');
        setLoading(false);
      },
    );
  }, []);

  return (
    <section className="space-y-4" dir="rtl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">سجل التدقيق الإداري</h2>
          <p className="mt-1 text-sm text-zinc-400">آخر 100 عملية إدارية مسجلة، مع هوية المنفذ وتوقيت العملية</p>
        </div>
        <span className="rounded-xl border border-white/10 bg-[#1b1b1b] px-3 py-2 text-xs text-[#DFC89B]">{records.length} سجل</span>
      </header>

      {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-200">{error}</p>}
      {loading ? (
        <p className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-sm text-zinc-400">جارٍ تحميل سجل التدقيق...</p>
      ) : records.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-sm text-zinc-400">لا توجد عمليات مسجلة حتى الآن.</p>
      ) : (
        <div className="space-y-3">
          {records.map((record) => (
            <article key={record.id} className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#C9A96B]/10 px-3 py-1 text-xs text-[#DFC89B]">{entityLabels[record.entityType] || record.entityType}</span>
                    <span className="font-mono text-[11px] text-zinc-500">{record.action}</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-white">{record.summary}</p>
                  <p className="mt-1 break-all text-xs text-zinc-400">{record.adminEmail}</p>
                  <p className="mt-1 font-mono text-[10px] text-zinc-600">{record.entityId}</p>
                </div>
                <time className="shrink-0 text-xs text-zinc-500" dir="ltr">
                  {Number.isNaN(Date.parse(record.createdAt)) ? record.createdAt : new Date(record.createdAt).toLocaleString('ar-EG')}
                </time>
              </div>
              {record.details && <details className="mt-3 border-t border-white/5 pt-3">
                <summary className="cursor-pointer text-xs text-[#DFC89B]">تفاصيل العملية</summary>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words rounded-xl bg-black/20 p-3 text-[11px] text-zinc-400" dir="ltr">{record.details}</pre>
              </details>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
