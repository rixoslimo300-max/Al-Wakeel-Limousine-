import React, { useEffect, useMemo, useState } from 'react';
import { collection, db, doc, onSnapshot } from '../lib/firebaseFirestore';
import { auth } from '../lib/firebaseAuth';
import { commitAdminAuditBatch } from '../lib/adminAudit';

type MediaCategory = 'logo' | 'vehicle' | 'service' | 'banner' | 'icon' | 'other';
type MediaAsset = {
  id: string;
  title: string;
  url: string;
  altText: string;
  category: MediaCategory;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdByUid: string;
};

const categories: Array<[MediaCategory, string]> = [
  ['logo', 'الشعارات'],
  ['vehicle', 'صور السيارات'],
  ['service', 'صور الخدمات'],
  ['banner', 'صور الواجهات'],
  ['icon', 'الأيقونات'],
  ['other', 'أخرى'],
];

const blank = {
  title: '',
  url: '',
  altText: '',
  category: 'vehicle' as MediaCategory,
  active: true,
};

const validMediaUrl = (value: string) =>
  /^https:\/\/[^/\s]+\/\S*$/i.test(value.trim()) || /^\/(assets|images)\/\S+$/i.test(value.trim());

export const AdminMediaPanel: React.FC = () => {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<MediaCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => onSnapshot(
    collection(db, 'mediaAssets'),
    (snapshot) => {
      setAssets(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as MediaAsset)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)));
      setLoading(false);
      setError('');
    },
    () => {
      setLoading(false);
      setError('تعذر تحميل مكتبة الوسائط. تحقق من صلاحية media.manage والاتصال.');
    },
  ), []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('ar');
    return assets.filter((asset) =>
      (filter === 'all' || asset.category === filter) &&
      (!needle || [asset.title, asset.altText, asset.url].some((value) => String(value || '').toLocaleLowerCase('ar').includes(needle)))
    );
  }, [assets, filter, search]);

  const reset = () => {
    setForm(blank);
    setEditingId(null);
    setError('');
    setNotice('');
  };

  const edit = (asset: MediaAsset) => {
    setEditingId(asset.id);
    setForm({
      title: asset.title,
      url: asset.url,
      altText: asset.altText,
      category: asset.category,
      active: asset.active,
    });
    setError('');
    setNotice('');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const actor = auth.currentUser;
    if (!actor?.uid || !actor.email) {
      setError('تعذر تحديد هوية المسؤول. أعد تسجيل الدخول ثم حاول مرة أخرى.');
      return;
    }
    if (!form.title.trim() || !form.altText.trim() || !validMediaUrl(form.url)) {
      setError('أدخل اسمًا ووصفًا بديلًا ورابط HTTPS أو مسارًا محليًا يبدأ بـ /assets/ أو /images/.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    const id = editingId || crypto.randomUUID();
    const now = new Date().toISOString();
    const record = {
      id,
      title: form.title.trim().slice(0, 120),
      url: form.url.trim().slice(0, 2048),
      altText: form.altText.trim().slice(0, 180),
      category: form.category,
      active: form.active,
      createdAt: assets.find((asset) => asset.id === id)?.createdAt || now,
      updatedAt: now,
      createdByUid: assets.find((asset) => asset.id === id)?.createdByUid || actor.uid,
    };

    try {
      await commitAdminAuditBatch(
        (batch) => batch.set(doc(db, 'mediaAssets', id), record),
        {
          action: editingId ? 'mediaAsset.updated' : 'mediaAsset.created',
          entityType: 'mediaAsset',
          entityId: id,
          summary: editingId ? 'Updated a media asset reference' : 'Created a media asset reference',
          details: { title: record.title, category: record.category, active: record.active },
        },
      );
      setForm(blank);
      setEditingId(null);
      setError('');
      setNotice(editingId ? 'تم تحديث بيانات الوسيط.' : 'تمت إضافة الوسيط إلى المكتبة.');
    } catch (saveError) {
      console.error('Media asset save failed:', saveError);
      setError('تعذر حفظ الوسيط. تحقق من صلاحية media.manage وصحة الرابط.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (asset: MediaAsset) => {
    if (!window.confirm('هل تريد حذف مرجع الوسيط من المكتبة؟ لن يُحذف الملف الأصلي من مصدره.')) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await commitAdminAuditBatch(
        (batch) => batch.delete(doc(db, 'mediaAssets', asset.id)),
        {
          action: 'mediaAsset.deleted',
          entityType: 'mediaAsset',
          entityId: asset.id,
          summary: 'Deleted a media asset reference',
          details: { title: asset.title, category: asset.category },
        },
      );
      if (editingId === asset.id) reset();
      setNotice('تم حذف مرجع الوسيط من المكتبة.');
    } catch (deleteError) {
      console.error('Media asset delete failed:', deleteError);
      setError('تعذر حذف الوسيط. تحقق من صلاحية media.manage.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4" dir="rtl">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">مكتبة الصور والوسائط</h2>
          <p className="mt-1 text-sm text-zinc-400">إدارة روابط الصور ووصفها وتصنيفها دون إضافة تكلفة تخزين أو رفع ملفات إلى خدمة مدفوعة</p>
        </div>
        <span className="rounded-xl border border-white/10 bg-[#1b1b1b] px-3 py-2 text-xs text-[#DFC89B]">{assets.length} وسيط</span>
      </header>

      <form onSubmit={save} className="space-y-3 rounded-2xl border border-[#C9A96B]/20 bg-[#1b1b1b] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-white">{editingId ? 'تعديل مرجع الوسيط' : 'إضافة وسيط جديد'}</h3>
          {editingId && <button type="button" onClick={reset} className="text-xs text-zinc-400">إلغاء التعديل</button>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-zinc-400">اسم الوسيط
            <input value={form.title} maxLength={120} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#101010] px-3 text-sm text-white" placeholder="صورة السيارة الأمامية" />
          </label>
          <label className="text-xs text-zinc-400">التصنيف
            <select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value as MediaCategory }))} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#101010] px-3 text-sm text-white">
              {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <label className="block text-xs text-zinc-400">رابط الصورة
          <input value={form.url} maxLength={2048} onChange={(event) => setForm((current) => ({ ...current, url: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#101010] px-3 text-sm text-white" placeholder="https://... أو /assets/..." dir="ltr" />
        </label>
        <label className="block text-xs text-zinc-400">الوصف البديل للصورة
          <input value={form.altText} maxLength={180} onChange={(event) => setForm((current) => ({ ...current, altText: event.target.value }))} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#101010] px-3 text-sm text-white" placeholder="مثال: الواجهة الأمامية لسيارة سوإيست S07 ضمن فئة بريميوم" />
        </label>
        <p className="text-[11px] leading-6 text-zinc-500">اكتب ما يظهر في الصورة بدقة: نوع السيارة وموديلها وزاوية التصوير أو الجزء الظاهر. أضف اسم المدينة أو الخدمة فقط إذا كان السياق مرتبطًا بها، وتجنب تكرار الكلمات المفتاحية أو وصف شيء غير ظاهر.</p>
        {form.url && validMediaUrl(form.url) && (
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101010] p-3">
            <img src={form.url} alt={form.altText || 'معاينة الوسيط'} loading="lazy" className="h-20 w-28 rounded-lg object-cover" />
            <span className="text-xs text-zinc-400">معاينة الصورة</span>
          </div>
        )}
        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={form.active} onChange={(event) => setForm((current) => ({ ...current, active: event.target.checked }))} className="accent-[#C9A96B]" />
          وسيط نشط ومتاح للاستخدام
        </label>
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        {notice && <p role="status" className="text-xs text-emerald-200">{notice}</p>}
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="rounded-xl bg-[#C9A96B] px-5 py-3 text-sm font-bold text-[#171717] disabled:opacity-50">{saving ? 'جارٍ الحفظ...' : editingId ? 'حفظ التعديل' : 'إضافة إلى المكتبة'}</button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث بالاسم أو الرابط أو الوصف" className="min-h-10 min-w-[220px] flex-1 rounded-xl border border-white/10 bg-[#101010] px-3 text-xs text-white" />
        <select value={filter} onChange={(event) => setFilter(event.target.value as MediaCategory | 'all')} className="min-h-10 rounded-xl border border-white/10 bg-[#101010] px-3 text-xs text-white">
          <option value="all">كل التصنيفات</option>
          {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {loading ? <p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6 text-center text-sm text-zinc-400">جارٍ تحميل المكتبة...</p> : filtered.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6 text-center text-sm text-zinc-400">لا توجد وسائط في هذا التصنيف.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((asset) => (
            <article key={asset.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b1b]">
              <img src={asset.url} alt={asset.altText} loading="lazy" className="h-40 w-full bg-[#101010] object-cover" />
              <div className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <strong className="text-sm text-white">{asset.title}</strong>
                  <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-zinc-400">{categories.find(([value]) => value === asset.category)?.[1] || 'أخرى'}</span>
                </div>
                <p className="line-clamp-2 text-[10px] text-zinc-500">{asset.altText}</p>
                <p className="break-all text-[10px] text-zinc-600" dir="ltr">{asset.url}</p>
                <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-2">
                  <span className={asset.active ? 'text-[10px] text-emerald-200' : 'text-[10px] text-zinc-500'}>{asset.active ? 'نشط' : 'موقوف'}</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => edit(asset)} className="rounded-lg border border-[#C9A96B]/25 px-3 py-1.5 text-[10px] text-[#DFC89B]">تعديل</button>
                    <button type="button" disabled={saving} onClick={() => void remove(asset)} className="rounded-lg border border-red-400/20 px-3 py-1.5 text-[10px] text-red-200 disabled:opacity-40">حذف</button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
