import React, { useEffect, useMemo, useState } from 'react';
import { collection, db, limit, onSnapshot, orderBy, query } from '../lib/firebaseFirestore';

type PresenceRecord = {
  uid: string;
  displayName: string;
  isAnonymous: boolean;
  state: 'active' | 'background' | 'offline';
  lastSeenAt: string;
};

const formatLastSeen = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'وقت غير معروف' : date.toLocaleString('ar-EG');
};

export const AdminPresencePanel: React.FC = () => {
  const [records, setRecords] = useState<PresenceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const presenceQuery = query(collection(db, 'userPresence'), orderBy('lastSeenAt', 'desc'), limit(200));
    return onSnapshot(
      presenceQuery,
      (snapshot) => {
        setRecords(snapshot.docs.map((item) => item.data() as PresenceRecord));
        setLoading(false);
        setError('');
      },
      () => {
        setLoading(false);
        setError('تعذر تحميل حالة المستخدمين. تحقق من صلاحية presence.read والاتصال.');
      },
    );
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const withStatus = useMemo(() => records.map((record) => {
    const age = now - Date.parse(record.lastSeenAt);
    const online = Number.isFinite(age) && age >= 0 && age < 120_000 && record.state !== 'offline';
    return {
      ...record,
      online,
      label: !online ? 'غير متصل' : record.state === 'background' ? 'في الخلفية' : 'نشط الآن',
    };
  }), [records, now]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('ar');
    if (!needle) return withStatus;
    return withStatus.filter((record) =>
      [record.displayName, record.uid].some((value) => String(value || '').toLocaleLowerCase('ar').includes(needle))
    );
  }, [withStatus, search]);

  const counts = useMemo(() => ({
    active: withStatus.filter((record) => record.online && record.state === 'active').length,
    background: withStatus.filter((record) => record.online && record.state === 'background').length,
    offline: withStatus.filter((record) => !record.online).length,
  }), [withStatus]);

  return (
    <section className="space-y-4" dir="rtl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">المستخدمون المتصلون</h2>
          <p className="mt-1 text-sm text-zinc-400">حالة جلسات الحسابات النشطة والضيوف، دون جمع الموقع الجغرافي أو بيانات الجهاز</p>
        </div>
        <span className="rounded-xl border border-white/10 bg-[#1b1b1b] px-3 py-2 text-xs text-[#DFC89B]">{withStatus.length} جلسة مرصودة</span>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {[
          ['نشط الآن', counts.active],
          ['في الخلفية', counts.background],
          ['غير متصل', counts.offline],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-xl border border-white/10 bg-[#1b1b1b] p-3 text-center">
            <span className="block text-[10px] text-zinc-500">{label}</span>
            <strong className="mt-1 block text-xl text-[#DFC89B]">{value}</strong>
          </div>
        ))}
      </div>

      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="ابحث بالاسم أو UID"
        className="min-h-11 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#C9A96B]"
      />

      {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-200">{error}</p>}
      {loading ? (
        <p className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-sm text-zinc-400">جارٍ تحميل الجلسات...</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-sm text-zinc-400">لا توجد جلسات مطابقة.</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((record) => (
            <article key={record.uid} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm text-white">{record.displayName || 'زائر الوكيل'}</strong>
                  <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-zinc-400">{record.isAnonymous ? 'جلسة ضيف' : 'حساب مسجل'}</span>
                </div>
                <p className="mt-1 break-all font-mono text-[10px] text-zinc-600">{record.uid}</p>
                <p className="mt-1 text-xs text-zinc-500">آخر نشاط: {formatLastSeen(record.lastSeenAt)}</p>
              </div>
              <span className={record.online ? 'rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1 text-xs text-emerald-200' : 'rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-500'}>
                {record.label}
              </span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
