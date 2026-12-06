import React, { useEffect, useMemo, useState } from 'react';
import { collection, db, onSnapshot } from '../lib/firebaseFirestore';
import { mergeCustomerRecipients, type CustomerRecipient } from '../lib/customerRecipients';
import type { Booking } from '../types';

interface AdminMembersPanelProps {
  customerBookings: Booking[];
  canReadBookings: boolean;
}

const formatDate = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ar-EG');
};

const formatMoney = (value: number) =>
  new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 0 }).format(value) + ' ج.م';

export const AdminMembersPanel: React.FC<AdminMembersPanelProps> = ({ customerBookings, canReadBookings }) => {
  const [profiles, setProfiles] = useState<CustomerRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  useEffect(() => onSnapshot(
    collection(db, 'customers'),
    (snapshot) => {
      setProfiles(snapshot.docs.map((item) => ({
        ...item.data(),
        id: item.id,
        source: 'profile',
      }) as CustomerRecipient));
      setLoading(false);
      setError('');
    },
    () => {
      setLoading(false);
      setError('تعذر تحميل دليل العملاء. تحقق من صلاحية قراءة الأعضاء والاتصال.');
    },
  ), []);

  const customers = useMemo(
    () => mergeCustomerRecipients(profiles, customerBookings),
    [profiles, customerBookings],
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('ar');
    if (!needle) return customers;
    return customers.filter((customer) =>
      [customer.displayName, customer.phone, customer.email, customer.id]
        .some((value) => String(value || '').toLocaleLowerCase('ar').includes(needle))
    );
  }, [customers, search]);

  const selected = customers.find((customer) => customer.id === selectedUid) || null;
  const selectedBookings = useMemo(() => {
    if (!selectedUid) return [];
    return customerBookings
      .filter((booking) => booking.customerId === selectedUid)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [customerBookings, selectedUid]);

  const stats = useMemo(() => {
    const completed = selectedBookings.filter((booking) => booking.status === 'completed');
    const cancelled = selectedBookings.filter((booking) => booking.status === 'cancelled');
    const active = selectedBookings.filter((booking) => !['completed', 'cancelled'].includes(booking.status));
    const collected = completed
      .filter((booking) => booking.paymentStatus === 'cash_collected')
      .reduce((sum, booking) => sum + (booking.finalAgreedPrice ?? booking.estimatedPrice ?? 0), 0);
    return { total: selectedBookings.length, completed: completed.length, cancelled: cancelled.length, active: active.length, collected };
  }, [selectedBookings]);

  return (
    <section className="space-y-4" dir="rtl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">دليل العملاء</h2>
          <p className="mt-1 text-sm text-zinc-400">ملفات العملاء وسجل الحجوزات الموحّد، مع إزالة التكرار حسب معرّف الحساب</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#1b1b1b] px-3 py-2 text-xs text-[#DFC89B]">{customers.length} عميل</div>
      </header>

      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="ابحث بالاسم أو الهاتف أو البريد أو UID"
        className="min-h-11 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#C9A96B]"
      />

      {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-200">{error}</p>}
      {loading ? (
        <p className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-sm text-zinc-400">جارٍ تحميل دليل العملاء...</p>
      ) : filtered.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-8 text-center text-sm text-zinc-400">لا توجد نتائج مطابقة.</p>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {filtered.map((customer) => {
            const trips = customerBookings.filter((booking) => booking.customerId === customer.id);
            const latest = [...trips].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
            return (
              <button
                key={customer.id}
                type="button"
                onClick={() => setSelectedUid(customer.id)}
                className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 text-right transition-colors hover:border-[#C9A96B]/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <strong className="block truncate text-sm text-white">{customer.displayName || 'عميل الوكيل'}</strong>
                    <span className="mt-1 block text-xs text-[#DFC89B]" dir="ltr">{customer.phone || '—'}</span>
                    <span className="mt-1 block truncate text-[10px] text-zinc-500" dir="ltr">{customer.email || customer.id}</span>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/10 px-2 py-1 text-[10px] text-zinc-400">
                    {customer.source === 'profile' ? 'ملف حساب' : 'من حجز سابق'}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 text-xs">
                  <span className="text-zinc-400">{canReadBookings ? trips.length + ' رحلة مسجلة' : 'تفاصيل الرحلات تتطلب صلاحية bookings.read'}</span>
                  {canReadBookings && <span className="text-zinc-500">{latest ? 'آخر حجز: ' + formatDate(latest.createdAt) : 'لا توجد حجوزات'}</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/75 p-0 sm:items-center sm:p-5" onClick={() => setSelectedUid(null)}>
          <section className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#181818] p-5 shadow-2xl sm:rounded-3xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-white">{selected.displayName || 'عميل الوكيل'}</h3>
                <p className="mt-1 break-all text-xs text-zinc-500" dir="ltr">{selected.id}</p>
              </div>
              <button type="button" onClick={() => setSelectedUid(null)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-zinc-300">إغلاق</button>
            </div>
            {canReadBookings ? <>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['إجمالي الرحلات', stats.total],
                ['المكتملة', stats.completed],
                ['النشطة', stats.active],
                ['الملغاة', stats.cancelled],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl bg-[#101010] p-3 text-center">
                  <span className="block text-[10px] text-zinc-500">{label}</span>
                  <strong className="mt-1 block text-lg text-[#DFC89B]">{value}</strong>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-xl border border-white/10 bg-[#101010] p-3">
              <span className="text-xs text-zinc-500">المبالغ المحصلة من الرحلات المكتملة</span>
              <strong className="mt-1 block text-lg text-white">{formatMoney(stats.collected)}</strong>
            </div>
            <div className="mt-5 space-y-3">
              <h4 className="text-sm font-semibold text-white">سجل الرحلات</h4>
              {selectedBookings.length === 0 ? (
                <p className="rounded-xl bg-[#101010] p-5 text-center text-xs text-zinc-500">لا توجد حجوزات مرتبطة بهذا الحساب.</p>
              ) : selectedBookings.map((booking) => (
                <article key={booking.id} className="rounded-xl border border-white/10 bg-[#101010] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm text-white">{booking.pickupLocation} ← {booking.dropoffLocation}</strong>
                    <span className="text-[10px] text-[#DFC89B]">{booking.status}</span>
                  </div>
                  <p className="mt-2 text-xs text-zinc-400">{formatDate(booking.pickupDateTime)} · {booking.passengersCount} ركاب · {booking.luggageCount} حقائب</p>
                  <p className="mt-1 text-xs text-zinc-500">السعر: {booking.finalAgreedPrice ?? booking.estimatedPrice ?? 'عرض سعر'} ج.م · السيارة: {booking.assignedVehicleModel || 'غير مخصصة'} · السائق: {booking.assignedDriverName || 'غير محدد'}</p>
                </article>
              ))}
            </div>
            </> : (
              <p className="mt-5 rounded-xl border border-white/10 bg-[#101010] p-4 text-xs text-zinc-400">
                بيانات الرحلات والتخصيص غير معروضة لأن حسابك لا يملك صلاحية قراءة الحجوزات.
              </p>
            )}
          </section>
        </div>
      )}
    </section>
  );
};
