import React, { useMemo, useState } from 'react';
import type { Booking } from '../types';
import { BarChart3, TrendingUp, Wallet, ClipboardList } from 'lucide-react';

type Period = 'all' | '30' | '7' | 'today';
const money = (n:number) => `${Math.round(n).toLocaleString('en-US')} ج.م`;
export const AdminAnalyticsPanel: React.FC<{ bookings: Booking[] }> = ({ bookings }) => {
  const [period,setPeriod] = useState<Period>('30');
  const filtered = useMemo(() => {
    if (period === 'all') return bookings;
    const now = new Date();
    const start = new Date(now);
    if (period === 'today') start.setHours(0,0,0,0);
    else start.setDate(start.getDate() - Number(period));
    return bookings.filter(b => { const d = new Date(b.createdAt); return !Number.isNaN(d.getTime()) && d >= start && d <= now; });
  },[bookings,period]);
  const stats = useMemo(() => {
    const completed = filtered.filter(b=>b.status==='completed');
    const confirmed = filtered.filter(b=>['confirmed','in_progress','completed'].includes(b.status));
    const collected = filtered.filter(b=>b.paymentStatus==='cash_collected').reduce((s,b)=>s+(b.finalAgreedPrice ?? b.estimatedPrice ?? 0),0);
    const expected = confirmed.filter(b=>b.paymentStatus!=='cash_collected').reduce((s,b)=>s+(b.finalAgreedPrice ?? b.estimatedPrice ?? 0),0);
    const average = completed.length ? completed.reduce((s,b)=>s+(b.finalAgreedPrice ?? b.estimatedPrice ?? 0),0)/completed.length : 0;
    const counts = [
      {label:'بانتظار المراجعة',count:filtered.filter(b=>b.status==='pending_review').length},
      {label:'بانتظار موافقة العميل',count:filtered.filter(b=>b.status==='quote_provided'||b.status==='pending_customer_approval').length},
      {label:'مؤكدة / قيد التنفيذ',count:filtered.filter(b=>b.status==='confirmed'||b.status==='in_progress').length},
      {label:'مكتملة',count:completed.length},
      {label:'ملغاة',count:filtered.filter(b=>b.status==='cancelled').length}
    ];
    return {total:filtered.length,completed:completed.length,collected,expected,average,counts};
  },[filtered]);
  const max = Math.max(1,...stats.counts.map(x=>x.count));
  return <section className="space-y-5" dir="rtl">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-white">تحليلات التشغيل والأداء</h2><p className="text-sm text-[#9A9A96] mt-1">مؤشرات محسوبة مباشرة من سجلات الحجوزات الحالية</p></div><select value={period} onChange={e=>setPeriod(e.target.value as Period)} className="rounded-xl bg-[#242424] border border-[#C9A96B]/30 p-3 text-white"><option value="today">اليوم</option><option value="7">آخر 7 أيام</option><option value="30">آخر 30 يومًا</option><option value="all">كل الفترات</option></select></div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5"><ClipboardList className="text-[#C9A96B] mb-3"/><div className="text-sm text-zinc-400">إجمالي الحجوزات</div><div className="text-2xl font-bold text-white mt-1">{stats.total}</div></article>
      <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5"><Wallet className="text-emerald-300 mb-3"/><div className="text-sm text-zinc-400">المبالغ المحصلة والمسجلة</div><div className="text-2xl font-bold text-white mt-1">{money(stats.collected)}</div></article>
      <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5"><TrendingUp className="text-amber-300 mb-3"/><div className="text-sm text-zinc-400">قيمة الحجوزات المؤكدة غير المحصلة</div><div className="text-2xl font-bold text-white mt-1">{money(stats.expected)}</div></article>
      <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5"><BarChart3 className="text-[#C9A96B] mb-3"/><div className="text-sm text-zinc-400">متوسط قيمة الرحلة المكتملة</div><div className="text-2xl font-bold text-white mt-1">{money(stats.average)}</div></article>
    </div>
    <div className="rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5 space-y-5"><div><h3 className="font-bold text-white">توزيع حالات الحجوزات</h3><p className="text-xs text-zinc-500 mt-1">الأعداد ضمن الفترة المختارة</p></div>{stats.counts.map(item=><div key={item.label} className="space-y-2"><div className="flex justify-between text-sm"><span className="text-zinc-300">{item.label}</span><strong className="text-white tabular-nums">{item.count}</strong></div><div className="h-2 rounded-full bg-[#303030] overflow-hidden"><div className="h-full rounded-full bg-[#C9A96B] transition-all" style={{width:`${item.count/max*100}%`}}/></div></div>)}</div>
    <p className="text-xs leading-6 text-zinc-500">ملاحظة محاسبية: «المحصل» يجمع الحجوزات المسجلة بحالة دفع نقدي محصل، و«المؤكد غير المحصل» يعرض قيمة الحجوزات المؤكدة أو قيد التنفيذ أو المكتملة التي لم تُسجل كمحصلة. هذه مؤشرات تشغيلية وليست دفتر حسابات أو كشفًا ماليًا معتمدًا.</p>
  </section>;
};
