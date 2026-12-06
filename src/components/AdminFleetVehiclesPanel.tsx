import React, { useEffect, useMemo, useState } from 'react';
import { db, collection, doc, onSnapshot } from '../lib/firebaseFirestore';
import { commitAdminAuditBatch } from '../lib/adminAudit';
import type { FleetVehicle } from '../types';
import { CarFront, Save, Search, Trash2 } from 'lucide-react';

const blank = { make: '', model: '', year: new Date().getFullYear(), color: '', plateNumber: '', category: 'sedan_comfort', passengers: 4, luggage: 3, status: 'available' as FleetVehicle['status'], notes: '' };
const input = 'w-full rounded-xl border border-white/10 bg-[#101010] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C9A96B]';

export const AdminFleetVehiclesPanel: React.FC<{ canManage?: boolean }> = ({ canManage = false }) => {
  const [items, setItems] = useState<FleetVehicle[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => onSnapshot(collection(db, 'fleetVehicles'), snap => {
    setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as FleetVehicle)).sort((a,b) => a.model.localeCompare(b.model, 'ar')));
    setLoading(false);
  }, () => { setError('تعذر تحميل سجل الأسطول الداخلي.'); setLoading(false); }), []);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return items.filter(v => !q || [v.make, v.model, v.plateNumber, v.color, v.category].some(x => String(x || '').toLocaleLowerCase().includes(q)));
  }, [items, search]);

  const reset = () => { setForm(blank); setEditing(null); setError(''); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.make.trim() || !form.model.trim() || !form.plateNumber.trim() || !form.color.trim()) { setError('أكمل بيانات السيارة الأساسية ورقم اللوحة.'); return; }
    setSaving(true); setError('');
    const id = editing || (crypto.randomUUID ? crypto.randomUUID() : `fleet-${Date.now()}`);
    const now = new Date().toISOString();
    try {
      await commitAdminAuditBatch(
        (batch) => batch.set(doc(db, 'fleetVehicles', id), {
          ...form, id, make: form.make.trim(), model: form.model.trim(), color: form.color.trim(),
          plateNumber: form.plateNumber.trim(), notes: form.notes.trim(),
          assignedBookingId: items.find(vehicle => vehicle.id === id)?.assignedBookingId || '',
          lastReleasedBookingId: items.find(vehicle => vehicle.id === id)?.lastReleasedBookingId || '',
          createdAt: items.find(v => v.id === id)?.createdAt || now, updatedAt: now,
        }),
        {
          action: editing ? 'vehicle.updated' : 'vehicle.created',
          entityType: 'vehicle',
          entityId: id,
          summary: editing ? 'Updated a fleet vehicle record' : 'Created a fleet vehicle record',
          details: { make: form.make.trim(), model: form.model.trim(), year: form.year, category: form.category, status: form.status, passengers: form.passengers, luggage: form.luggage },
        },
      );
      reset();
    } catch { setError('تعذر حفظ السيارة. تحقق من اتصالك وصلاحية الإدارة.'); }
    finally { setSaving(false); }
  };
  const edit = (v: FleetVehicle) => { setEditing(v.id); setForm({ make:v.make, model:v.model, year:v.year, color:v.color, plateNumber:v.plateNumber, category:v.category, passengers:v.passengers, luggage:v.luggage, status:v.status, notes:v.notes || '' }); setError(''); };
  const remove = async (v: FleetVehicle) => {
    if (v.status === 'assigned') { setError('لا يمكن حذف سيارة مرتبطة برحلة؛ غيّر حالتها أولًا بعد مراجعة الرحلات.'); return; }
    if (!window.confirm(`حذف السيارة ${v.make} ${v.model} — ${v.plateNumber}؟`)) return;
    try {
      await commitAdminAuditBatch(
        (batch) => batch.delete(doc(db, 'fleetVehicles', v.id)),
        { action: 'vehicle.deleted', entityType: 'vehicle', entityId: v.id, summary: 'Deleted a fleet vehicle record', details: { category: v.category, status: v.status } },
      );
      if (editing === v.id) reset();
    }
    catch { setError('تعذر حذف السيارة.'); }
  };
  const statusLabel = (s: FleetVehicle['status']) => ({ available:'متاحة', assigned:'مخصصة لرحلة', maintenance:'صيانة', inactive:'خارج الخدمة' }[s]);
  return <section dir="rtl" className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold text-white">سجل الأسطول الداخلي</h2><p className="mt-1 text-sm text-zinc-400">بيانات تشغيلية خاصة بالمديرين فقط؛ لا تظهر للعميل.</p></div><div className="flex gap-2 text-xs"><span className="rounded-xl bg-[#242424] px-3 py-2">الإجمالي {items.length}</span><span className="rounded-xl bg-[#242424] px-3 py-2">المتاح {items.filter(v=>v.status==='available').length}</span></div></header>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.9fr)]">
      {canManage && <form onSubmit={save} className="order-2 space-y-3 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-5 lg:order-1">
        <h3 className="font-bold text-[#DFC89B]">{editing ? 'تعديل بيانات السيارة' : 'تسجيل سيارة جديدة'}</h3>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-zinc-300">الماركة<input className={input+' mt-1'} value={form.make} onChange={e=>setForm({...form,make:e.target.value})} maxLength={80} required /></label>
          <label className="text-xs text-zinc-300">الموديل<input className={input+' mt-1'} value={form.model} onChange={e=>setForm({...form,model:e.target.value})} maxLength={100} required /></label>
          <label className="text-xs text-zinc-300">سنة الصنع<input type="number" min="1990" max="2100" className={input+' mt-1'} value={form.year} onChange={e=>setForm({...form,year:Number(e.target.value)})} required /></label>
          <label className="text-xs text-zinc-300">اللون<input className={input+' mt-1'} value={form.color} onChange={e=>setForm({...form,color:e.target.value})} maxLength={40} required /></label>
          <label className="col-span-2 text-xs text-zinc-300">رقم اللوحة<input dir="ltr" className={input+' mt-1 text-left'} value={form.plateNumber} onChange={e=>setForm({...form,plateNumber:e.target.value})} maxLength={40} required /></label>
          <label className="text-xs text-zinc-300">فئة التشغيل<select className={input+' mt-1'} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option value="sedan_comfort">سيدان</option><option value="suv_premium">SUV</option><option value="mini_van">ميني فان</option><option value="mini_van_premium">ميني فان فاخرة</option><option value="van">Van</option></select></label>
          <label className="text-xs text-zinc-300">الحالة<select disabled={Boolean(editing && items.find(v => v.id === editing && v.status === 'assigned'))} className={input+' mt-1'} value={form.status} onChange={e=>setForm({...form,status:e.target.value as FleetVehicle['status']})}><option value="available">متاحة</option><option value="assigned">مخصصة لرحلة</option><option value="maintenance">صيانة</option><option value="inactive">خارج الخدمة</option></select></label>
          <label className="text-xs text-zinc-300">عدد الركاب<input type="number" min="1" max="20" className={input+' mt-1'} value={form.passengers} onChange={e=>setForm({...form,passengers:Number(e.target.value)})} /></label>
          <label className="text-xs text-zinc-300">عدد الحقائب<input type="number" min="0" max="30" className={input+' mt-1'} value={form.luggage} onChange={e=>setForm({...form,luggage:Number(e.target.value)})} /></label>
        </div>
        <label className="block text-xs text-zinc-300">ملاحظات داخلية<textarea className={input+' mt-1'} rows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} maxLength={1000}/></label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex gap-2"><button disabled={saving} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C9A96B] p-3 font-bold text-[#101010] disabled:opacity-50"><Save size={16}/>{saving?'جارٍ الحفظ...':editing?'حفظ التعديلات':'إضافة السيارة'}</button>{editing&&<button type="button" onClick={reset} className="rounded-xl border border-white/10 px-4 text-sm">إلغاء</button>}</div>
      </form>}
      {!canManage && <p className="order-2 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 text-sm text-zinc-400 lg:order-1">وضع الاطلاع فقط. لا تملك صلاحية تعديل سجل الأسطول.</p>}
      <div className="order-1 space-y-3 lg:order-2">
        <div className="relative"><Search className="absolute right-3 top-3.5 text-zinc-500" size={16}/><input className={input+' pr-10'} value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث بالموديل أو اللوحة أو اللون"/></div>
        {loading?<p className="p-8 text-center text-zinc-400">جارٍ تحميل الأسطول...</p>:filtered.length===0?<p className="rounded-2xl border border-white/10 p-8 text-center text-zinc-400">لا توجد سيارات مسجلة.</p>:filtered.map(v=><article key={v.id} className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-white">{v.make} {v.model} ({v.year})</h3><p className="mt-1 text-sm text-[#DFC89B]">{v.color} · <span dir="ltr">{v.plateNumber}</span></p><p className="mt-1 text-xs text-zinc-400">{v.passengers} ركاب · {v.luggage} حقائب · {v.category}</p><span className="mt-2 inline-block rounded-full bg-white/5 px-3 py-1 text-xs text-zinc-300">{statusLabel(v.status)}</span></div><CarFront className="text-[#C9A96B]" size={22}/></div>
          {canManage && <div className="mt-3 flex gap-2 border-t border-white/5 pt-3"><button type="button" onClick={()=>edit(v)} className="rounded-lg border border-[#C9A96B]/30 px-3 py-2 text-xs text-[#DFC89B]">تعديل</button><button type="button" onClick={()=>remove(v)} className="rounded-lg border border-red-500/20 p-2 text-red-300" aria-label="حذف السيارة"><Trash2 size={15}/></button></div>}
        </article>)}
      </div>
    </div>
  </section>;
};
