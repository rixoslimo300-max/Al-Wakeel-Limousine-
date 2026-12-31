import React, { useMemo, useState } from 'react';
import type { Booking } from '../types';
import { BarChart3, TrendingUp, Wallet, ClipboardList, Route, CarFront, Percent, XCircle } from 'lucide-react';
import { formatEgp } from '../lib/currency';

type Period = 'all' | '90' | '30' | '7' | 'today';
const money = (n: number) => `${formatEgp(Math.round(n))}`;
const amountOf = (b: Booking) => Math.max(0, Number(b.finalAgreedPrice ?? b.estimatedPrice ?? 0) || 0);
const categoryName = (b: Booking) => b.serviceCategoryLabel || b.serviceCategory || b.vehicleCategoryId || 'غير محدد';

export const AdminAnalyticsPanel: React.FC<{ bookings: Booking[] }> = ({ bookings }) => {
  const [period, setPeriod] = useState<Period>('30');
  const filtered = useMemo(() => {
    if (period === 'all') return bookings;
    const now = new Date();
    const start = new Date(now);
    if (period === 'today') start.setHours(0, 0, 0, 0);
    else start.setDate(start.getDate() - Number(period));
    return bookings.filter((b) => {
      const date = new Date(b.createdAt);
      return !Number.isNaN(date.getTime()) && date >= start && date <= now;
    });
  }, [bookings, period]);

  const stats = useMemo(() => {
    const byStatus = {
      pending: filtered.filter((b) => b.status === 'pending_review').length,
      quote: filtered.filter((b) => b.status === 'quote_provided' || b.status === 'pending_customer_approval').length,
      confirmed: filtered.filter((b) => b.status === 'confirmed').length,
      inProgress: filtered.filter((b) => b.status === 'in_progress').length,
      completed: filtered.filter((b) => b.status === 'completed').length,
      cancelled: filtered.filter((b) => b.status === 'cancelled').length,
    };
    const collectedBookings = filtered.filter((b) => b.paymentStatus === 'cash_collected');
    const collected = collectedBookings.reduce((sum, b) => sum + amountOf(b), 0);
    const confirmedUnpaid = filtered.filter((b) => ['confirmed', 'in_progress', 'completed'].includes(b.status) && b.paymentStatus !== 'cash_collected');
    const outstanding = confirmedUnpaid.reduce((sum, b) => sum + amountOf(b), 0);
    const completedBookings = filtered.filter((b) => b.status === 'completed');
    const completedValue = completedBookings.reduce((sum, b) => sum + amountOf(b), 0);
    const priced = filtered.filter((b) => amountOf(b) > 0);
    const quoteRequests = filtered.filter((b) => b.pricingType === 'quote_required' || b.outboundPricingType === 'quote_required' || b.returnPricingType === 'quote_required');
    const assigned = filtered.filter((b) => b.assignmentStatus === 'assigned');
    const routeCounts = new Map<string, number>();
    const categoryCounts = new Map<string, number>();
    for (const booking of filtered) {
      const route = `${booking.pickupLocation || '—'} ← ${booking.dropoffLocation || '—'}`;
      routeCounts.set(route, (routeCounts.get(route) || 0) + 1);
      const category = categoryName(booking);
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    }
    const topRoutes = [...routeCounts].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const categories = [...categoryCounts].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const paidRate = filtered.length ? collectedBookings.length / filtered.length * 100 : 0;
    const completionRate = filtered.length ? byStatus.completed / filtered.length * 100 : 0;
    const assignmentRate = filtered.length ? assigned.length / filtered.length * 100 : 0;
    return {
      total: filtered.length, byStatus, collected, outstanding, completedValue,
      averageCompleted: completedBookings.length ? completedValue / completedBookings.length : 0,
      averagePriced: priced.length ? priced.reduce((sum, b) => sum + amountOf(b), 0) / priced.length : 0,
      quoteCount: quoteRequests.length, assigned: assigned.length, topRoutes, categories,
      paidRate, completionRate, assignmentRate,
    };
  }, [filtered]);

  const maxRoute = Math.max(1, ...stats.topRoutes.map((item) => item[1]));
  const maxCategory = Math.max(1, ...stats.categories.map((item) => item[1]));
  const Metric = ({ icon: Icon, label, value, note }: { icon: React.ElementType; label: string; value: string | number; note?: string }) => (
    <article className="rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5">
      <Icon className="mb-3 text-[#C9A96B]" />
      <div className="text-sm text-zinc-400">{label}</div>
      <div className="mt-1 text-2xl font-bold text-white">{value}</div>
      {note && <div className="mt-1 text-[11px] text-zinc-500">{note}</div>}
    </article>
  );

  return <section className="space-y-5" dir="rtl">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-bold text-white">تحليلات التشغيل والأداء</h2><p className="mt-1 text-sm text-[#9A9A96]">قراءة تشغيلية للحجوزات والتحصيل والتخصيص والطلب على الوجهات</p></div>
      <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="rounded-xl border border-[#C9A96B]/30 bg-[#242424] p-3 text-white">
        <option value="today">اليوم</option><option value="7">آخر 7 أيام</option><option value="30">آخر 30 يومًا</option><option value="90">آخر 90 يومًا</option><option value="all">كل الفترات</option>
      </select>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5">
      <div className="min-w-0">
        <h3 className="font-bold text-white">زيارات الموقع وتجربة التصفح</h3>
        <p className="mt-1 text-xs leading-6 text-zinc-400">
          قياس مشاهدات الصفحات والتنقل داخل التطبيق ومؤشرات الأداء عبر Cloudflare Web Analytics للموقع alwakeel-limousine.com.
        </p>
        <p className="mt-1 text-[10px] text-zinc-500">تظهر البيانات بعد بدء استقبال الزيارات، وقد لا تشمل المتصفحات التي تحجب أدوات القياس.</p>
      </div>
      <a href="https://dash.cloudflare.com/" target="_blank" rel="noreferrer" className="shrink-0 rounded-xl border border-[#C9A96B]/30 px-4 py-3 text-xs font-semibold text-[#DFC89B] hover:bg-[#C9A96B]/10">
        فتح لوحة Cloudflare
      </a>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={ClipboardList} label="إجمالي الحجوزات" value={stats.total} />
      <Metric icon={Wallet} label="المبالغ المحصلة والمسجلة" value={money(stats.collected)} note="الحجوزات المسجلة نقدًا كمحصلة فقط" />
      <Metric icon={TrendingUp} label="قيمة مؤكدة غير محصلة" value={money(stats.outstanding)} note="تقدير من السعر النهائي أو التقديري" />
      <Metric icon={BarChart3} label="متوسط الرحلة المكتملة" value={money(stats.averageCompleted)} />
      <Metric icon={Route} label="طلبات تتطلب عرض سعر" value={stats.quoteCount} />
      <Metric icon={CarFront} label="حجوزات تم تخصيصها" value={stats.assigned} note={`معدل التخصيص ${stats.assignmentRate.toFixed(1)}٪`} />
      <Metric icon={Percent} label="معدل إكمال الحجوزات" value={`${stats.completionRate.toFixed(1)}٪`} />
      <Metric icon={XCircle} label="الحجوزات الملغاة" value={stats.byStatus.cancelled} />
    </div>
    <div className="grid gap-5 xl:grid-cols-2">
      <div className="space-y-4 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5">
        <div><h3 className="font-bold text-white">توزيع حالات الحجوزات</h3><p className="mt-1 text-xs text-zinc-500">عدد الطلبات في الفترة المحددة</p></div>
        {[
          ['بانتظار المراجعة', stats.byStatus.pending],
          ['عرض سعر / انتظار الموافقة', stats.byStatus.quote],
          ['مؤكدة', stats.byStatus.confirmed],
          ['قيد التنفيذ', stats.byStatus.inProgress],
          ['مكتملة', stats.byStatus.completed],
          ['ملغاة', stats.byStatus.cancelled],
        ].map(([label, count]) => <div key={String(label)} className="space-y-2">
          <div className="flex justify-between text-sm"><span className="text-zinc-300">{label}</span><strong className="text-white tabular-nums">{count}</strong></div>
          <div className="h-2 overflow-hidden rounded-full bg-[#303030]"><div className="h-full rounded-full bg-[#C9A96B]" style={{ width: `${Number(count) / Math.max(1, stats.total) * 100}%` }} /></div>
        </div>)}
      </div>
      <div className="space-y-4 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5">
        <div><h3 className="font-bold text-white">أكثر الوجهات طلبًا</h3><p className="mt-1 text-xs text-zinc-500">بحسب نقطة الانطلاق والوجهة المسجلتين</p></div>
        {stats.topRoutes.length ? stats.topRoutes.map(([label, count]) => <div key={label} className="space-y-2">
          <div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate text-zinc-300">{label}</span><strong className="text-white tabular-nums">{count}</strong></div>
          <div className="h-2 overflow-hidden rounded-full bg-[#303030]"><div className="h-full rounded-full bg-[#C9A96B]" style={{ width: `${count / maxRoute * 100}%` }} /></div>
        </div>) : <p className="text-sm text-zinc-500">لا توجد بيانات في الفترة المختارة.</p>}
      </div>
      <div className="space-y-4 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5">
        <div><h3 className="font-bold text-white">الطلب حسب فئة الخدمة</h3><p className="mt-1 text-xs text-zinc-500">فئات الخدمة كما سُجلت في الحجوزات</p></div>
        {stats.categories.length ? stats.categories.map(([label, count]) => <div key={label} className="space-y-2">
          <div className="flex justify-between text-sm"><span className="text-zinc-300">{label}</span><strong className="text-white tabular-nums">{count}</strong></div>
          <div className="h-2 overflow-hidden rounded-full bg-[#303030]"><div className="h-full rounded-full bg-[#C9A96B]" style={{ width: `${count / maxCategory * 100}%` }} /></div>
        </div>) : <p className="text-sm text-zinc-500">لا توجد بيانات في الفترة المختارة.</p>}
      </div>
      <div className="space-y-3 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5">
        <h3 className="font-bold text-white">ملخص القيمة المالية</h3>
        <div className="flex items-center justify-between border-b border-white/5 py-3 text-sm"><span className="text-zinc-400">إجمالي قيمة الرحلات المكتملة</span><strong className="text-white">{money(stats.completedValue)}</strong></div>
        <div className="flex items-center justify-between border-b border-white/5 py-3 text-sm"><span className="text-zinc-400">متوسط قيمة الحجز المسعّر</span><strong className="text-white">{money(stats.averagePriced)}</strong></div>
        <div className="flex items-center justify-between py-3 text-sm"><span className="text-zinc-400">نسبة التحصيل من عدد الحجوزات</span><strong className="text-white">{stats.paidRate.toFixed(1)}٪</strong></div>
      </div>
    </div>
    <p className="text-xs leading-6 text-zinc-500">هذه تحليلات تشغيلية محسوبة من سجلات الحجوزات المتاحة للمستخدم الإداري. لا تمثل صافي الربح أو المصروفات أو عمولات السائقين؛ فهذه البيانات غير موجودة في نموذج الحجز الحالي، كما أن مؤشرات التحصيل تعتمد على حالة الدفع المسجلة يدويًا.</p>
  </section>;
};
