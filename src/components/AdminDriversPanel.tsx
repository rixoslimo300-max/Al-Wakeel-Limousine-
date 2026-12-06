import React, { useEffect, useMemo, useState } from 'react';
import { db, collection, doc, onSnapshot, handleFirestoreError, OperationType, isOfflineOrNetworkError } from '../lib/firebaseFirestore';
import { commitAdminAuditBatch } from '../lib/adminAudit';
import type { Driver } from '../types';
import { Plus, Save, Trash2, X, Users, Search } from 'lucide-react';

const emptyForm = { name: '', phone: '', vehicleAssigned: '', status: 'available' as Driver['status'] };

export const AdminDriversPanel: React.FC<{ canManage?: boolean }> = ({ canManage = false }) => {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => onSnapshot(collection(db, 'drivers'), snapshot => {
    setDrivers(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Driver)).sort((a,b) => a.name.localeCompare(b.name, 'ar')));
    setLoading(false);
  }, err => {
    setError(isOfflineOrNetworkError(err) ? 'تعذر الاتصال بقاعدة البيانات.' : 'تعذر تحميل بيانات السائقين.');
    setLoading(false);
    try { handleFirestoreError(err, OperationType.LIST, 'drivers'); } catch {}
  }), []);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return drivers.filter(d => !term || [d.name, d.phone, d.vehicleAssigned].some(v => (v || '').toLocaleLowerCase().includes(term)));
  }, [drivers, search]);

  const reset = () => { setForm(emptyForm); setEditingId(null); setError(''); };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim(), phone = form.phone.trim();
    if (!name || !phone) { setError('اسم السائق ورقم الهاتف مطلوبان.'); return; }
    setSaving(true); setError('');
    const id = editingId || (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `driver-${Date.now()}`);
    try {
      await commitAdminAuditBatch(
        (batch) => batch.set(doc(db, 'drivers', id), {
          id, name, phone, vehicleAssigned: form.vehicleAssigned.trim(), status: form.status,
          assignedBookingId: drivers.find(driver => driver.id === id)?.assignedBookingId || '',
          lastReleasedBookingId: drivers.find(driver => driver.id === id)?.lastReleasedBookingId || '',
        }, { merge: true }),
        {
          action: editingId ? 'driver.updated' : 'driver.created',
          entityType: 'driver',
          entityId: id,
          summary: editingId ? 'Updated a driver record' : 'Created a driver record',
          details: { status: form.status, vehicleAssigned: Boolean(form.vehicleAssigned.trim()) },
        },
      );
      reset();
    } catch (err) {
      setError(isOfflineOrNetworkError(err) ? 'لا يمكن الحفظ أثناء انقطاع الاتصال.' : 'فشل حفظ بيانات السائق. راجع صلاحية إدارة السائقين.');
      try { handleFirestoreError(err, OperationType.WRITE, `drivers/${id}`); } catch {}
    } finally { setSaving(false); }
  };
  const edit = (driver: Driver) => { setEditingId(driver.id); setForm({ name: driver.name, phone: driver.phone, vehicleAssigned: driver.vehicleAssigned || '', status: driver.status }); setError(''); };
  const remove = async (driver: Driver) => {
    if (driver.status === 'assigned' || driver.status === 'on_trip') {
      setError('لا يمكن حذف سائق مرتبط برحلة نشطة. أنهِ الرحلة أو حرّر التخصيص أولًا.');
      return;
    }
    if (!window.confirm(`تأكيد حذف بيانات السائق ${driver.name}؟`)) return;
    try {
      await commitAdminAuditBatch(
        (batch) => batch.delete(doc(db, 'drivers', driver.id)),
        { action: 'driver.deleted', entityType: 'driver', entityId: driver.id, summary: 'Deleted a driver record' },
      );
      if (editingId === driver.id) reset();
    }
    catch (err) { setError('تعذر حذف السائق.'); try { handleFirestoreError(err, OperationType.DELETE, `drivers/${driver.id}`); } catch {} }
  };
  const statusLabel = (status: Driver['status']) => status === 'available' ? 'متاح' : status === 'assigned' ? 'مخصص لرحلة' : status === 'on_trip' ? 'في رحلة' : 'غير متاح';
  const statusClass = (status: Driver['status']) => status === 'available' ? 'text-emerald-300 bg-emerald-500/10' : status === 'assigned' || status === 'on_trip' ? 'text-amber-300 bg-amber-500/10' : 'text-zinc-300 bg-zinc-500/10';

  return <section className="space-y-5" dir="rtl">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-white">إدارة السائقين</h2><p className="text-sm text-[#9A9A96] mt-1">سجل تشغيلي للسائقين وحالة التوفر والمركبة المرتبطة</p></div><div className="flex gap-2 text-sm"><span className="rounded-xl bg-[#242424] px-3 py-2">الإجمالي: {drivers.length}</span><span className="rounded-xl bg-[#242424] px-3 py-2">المتاح: {drivers.filter(d=>d.status==='available').length}</span></div></div>
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)] gap-5">
      {canManage && <form onSubmit={save} className="order-2 lg:order-1 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5 space-y-4">
        <div className="flex justify-between items-center"><h3 className="font-bold text-[#DFC89B]">{editingId ? 'تعديل بيانات السائق' : 'إضافة سائق جديد'}</h3>{editingId && <button type="button" onClick={reset} className="text-sm text-zinc-400">إلغاء التعديل</button>}</div>
        <label className="block text-sm text-zinc-300">اسم السائق<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} className="mt-1 w-full rounded-xl bg-[#101010] border border-white/10 p-3 text-white" maxLength={120} required /></label>
        <label className="block text-sm text-zinc-300">رقم الهاتف<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} className="mt-1 w-full rounded-xl bg-[#101010] border border-white/10 p-3 text-white" maxLength={35} required /></label>
        <label className="block text-sm text-zinc-300">المركبة المرتبطة<input value={form.vehicleAssigned} onChange={e=>setForm({...form,vehicleAssigned:e.target.value})} placeholder="اختياري" className="mt-1 w-full rounded-xl bg-[#101010] border border-white/10 p-3 text-white" maxLength={120} /></label>
        <label className="block text-sm text-zinc-300">حالة التشغيل<select disabled={Boolean(editingId && drivers.find(d => d.id === editingId && (d.status === 'assigned' || d.status === 'on_trip')))} value={form.status} onChange={e=>setForm({...form,status:e.target.value as Driver['status']})} className="mt-1 w-full rounded-xl bg-[#101010] border border-white/10 p-3 text-white"><option value="available">متاح</option><option value="assigned">مخصص لرحلة</option><option value="on_trip">في رحلة</option><option value="offline">غير متاح</option></select></label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button disabled={saving} className="w-full rounded-xl bg-[#C9A96B] text-[#101010] font-bold p-3 flex justify-center gap-2 disabled:opacity-50"><Save size={18}/>{saving ? 'جارٍ الحفظ...' : editingId ? 'حفظ التعديلات' : 'إضافة السائق'}</button>
      </form>}
      {!canManage && <p className="order-2 lg:order-1 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 text-sm text-zinc-400">وضع الاطلاع فقط. لا تملك صلاحية تعديل بيانات السائقين.</p>}
      <div className="order-1 lg:order-2 space-y-3">
        <div className="relative"><Search className="absolute right-3 top-3.5 text-zinc-500" size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث بالاسم أو الهاتف أو المركبة" className="w-full rounded-xl bg-[#1b1b1b] border border-white/10 p-3 pr-10 text-white"/></div>
        {loading ? <p className="text-center text-zinc-400 p-8">جارٍ تحميل السائقين...</p> : filtered.length === 0 ? <div className="rounded-2xl border border-white/10 p-8 text-center text-zinc-400"><Users className="mx-auto mb-2"/>{drivers.length ? 'لا توجد نتائج مطابقة.' : 'لم تتم إضافة سائقين بعد.'}</div> :
          filtered.map(driver=><article key={driver.id} className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><div className="font-bold text-white">{driver.name}</div><div className="text-sm text-zinc-400 mt-1" dir="ltr">{driver.phone}</div><div className="text-xs text-zinc-500 mt-1">{driver.vehicleAssigned || 'لا توجد مركبة مرتبطة'}</div><span className={`inline-block mt-2 rounded-full px-3 py-1 text-xs ${statusClass(driver.status)}`}>{statusLabel(driver.status)}</span></div>
            {canManage && <div className="flex gap-2"><button type="button" onClick={()=>edit(driver)} className="rounded-lg border border-[#C9A96B]/30 px-3 py-2 text-sm text-[#DFC89B]">تعديل</button><button type="button" onClick={()=>remove(driver)} aria-label={`حذف ${driver.name}`} className="rounded-lg border border-red-500/20 p-2 text-red-300"><Trash2 size={17}/></button></div>}
          </article>)
        }
      </div>
    </div>
  </section>;
};
