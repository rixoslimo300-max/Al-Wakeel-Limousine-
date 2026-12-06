import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus, Save, Power, RefreshCw } from 'lucide-react';
import { auth } from '../lib/firebaseAuth';
import { db, collection, doc, onSnapshot } from '../lib/firebaseFirestore';
import { commitAdminAuditBatch } from '../lib/adminAudit';

type AdminRole = 'manager' | 'operations' | 'content_editor' | 'viewer';
type AdminRecord = {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
};

const PERMISSIONS = [
  ['bookings.read', 'عرض الحجوزات'],
  ['bookings.manage', 'إدارة الحجوزات والرحلات'],
  ['pricing.manage', 'إدارة الأسعار'],
  ['fleet.manage', 'إدارة الأسطول والفئات'],
  ['drivers.manage', 'إدارة السائقين'],
  ['content.manage', 'إدارة المحتوى'],
  ['media.manage', 'إدارة الصور والوسائط'],
  ['members.read', 'قراءة دليل الأعضاء'],
  ['members.manage', 'إدارة الأعضاء'],
  ['analytics.read', 'عرض التحليلات'],
  ['presence.read', 'عرض المستخدمين الموجودين'],
  ['audit.read', 'قراءة سجل التدقيق'],
  ['audit.write', 'تسجيل عمليات التدقيق'],
  ['messages.send', 'إرسال الرسائل'],
] as const;

const inputClass = 'min-h-11 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#C9A96B]';

export const AdminUsersPanel: React.FC = () => {
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminRole>('operations');
  const [active, setActive] = useState(true);
  const [permissions, setPermissions] = useState<string[]>(['bookings.read']);
  const [feedback, setFeedback] = useState('');

  const currentUser = auth.currentUser;
  const isSuperAdmin =
    currentUser?.email?.toLowerCase() === 'eyad.marine30@gmail.com' &&
    currentUser?.emailVerified === true;

  useEffect(() => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    return onSnapshot(collection(db, 'adminUsers'), snapshot => {
      const rows = snapshot.docs.map(item => ({ ...item.data(), uid: item.id } as AdminRecord));
      rows.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'ar'));
      setAdmins(rows);
      setLoading(false);
    }, () => {
      setFeedback('تعذر تحميل سجل المديرين. تحقق من اتصال الإدارة.');
      setLoading(false);
    });
  }, [isSuperAdmin]);

  const resetForm = () => {
    setEditingUid(null);
    setUid('');
    setEmail('');
    setDisplayName('');
    setRole('operations');
    setActive(true);
    setPermissions(['bookings.read']);
  };

  const editAdmin = (admin: AdminRecord) => {
    setEditingUid(admin.uid);
    setUid(admin.uid);
    setEmail(admin.email);
    setDisplayName(admin.displayName);
    setRole(admin.role);
    setActive(admin.active);
    setPermissions(admin.permissions || []);
    setFeedback('');
  };

  const togglePermission = (permission: string) => {
    setPermissions(current => current.includes(permission)
      ? current.filter(item => item !== permission)
      : [...current, permission]);
  };

  const saveAdmin = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isSuperAdmin || !uid.trim() || !email.trim() || !displayName.trim()) return;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid.trim())) {
      setFeedback('معرّف الحساب غير صالح. استخدم UID حساب Firebase الفعلي.');
      return;
    }
    setSaving(true);
    setFeedback('');
    const now = new Date().toISOString();
    const existing = admins.find(item => item.uid === uid.trim());
    const record: AdminRecord = {
      uid: uid.trim(),
      email: email.trim().toLowerCase(),
      displayName: displayName.trim(),
      role,
      active,
      permissions,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    try {
      await commitAdminAuditBatch(
        (batch) => batch.set(doc(db, 'adminUsers', record.uid), record),
        {
          action: editingUid ? 'adminUser.updated' : 'adminUser.created',
          entityType: 'adminUser',
          entityId: record.uid,
          summary: editingUid ? 'Updated administrator access and permissions' : 'Created administrator access record',
          details: { role: record.role, active: record.active, permissions: record.permissions },
        },
      );
      setFeedback(editingUid ? 'تم تحديث صلاحيات المدير.' : 'تمت إضافة المدير إلى سجل الصلاحيات.');
      resetForm();
    } catch {
      setFeedback('تعذر حفظ المدير. تأكد من أنك تستخدم حساب المدير الأعلى وأن UID صحيح.');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (admin: AdminRecord) => {
    if (!isSuperAdmin) return;
    try {
      await commitAdminAuditBatch(
        (batch) => batch.update(doc(db, 'adminUsers', admin.uid), {
          active: !admin.active,
          updatedAt: new Date().toISOString(),
        }),
        {
          action: admin.active ? 'adminUser.deactivated' : 'adminUser.activated',
          entityType: 'adminUser',
          entityId: admin.uid,
          summary: admin.active ? 'Deactivated an administrator account' : 'Reactivated an administrator account',
          details: { previousActive: admin.active, nextActive: !admin.active },
        },
      );
      setFeedback(admin.active ? 'تم إيقاف صلاحيات المدير.' : 'تم إعادة تفعيل المدير.');
    } catch {
      setFeedback('تعذر تغيير حالة المدير.');
    }
  };

  if (!isSuperAdmin) {
    return <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-5 text-sm text-rose-200">إدارة حسابات المديرين متاحة للمدير الأعلى فقط.</div>;
  }

  return (
    <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" dir="rtl">
      <form onSubmit={saveAdmin} className="rounded-3xl border border-[#C9A96B]/20 bg-[#242424] p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2 text-[#DFC89B]">
          <UserPlus size={18} />
          <h2 className="font-semibold text-white">{editingUid ? 'تعديل حساب مدير' : 'إضافة مدير جديد'}</h2>
        </div>
        <p className="text-xs leading-6 text-[#9A9A96]">أدخل UID لحساب موجود بالفعل في Firebase Authentication. هذه الشاشة تمنح صلاحيات الإدارة ولا تنشئ حساب تسجيل الدخول نفسه.</p>
        <label className="block text-xs text-[#B7B7B7]">Firebase UID<input required value={uid} onChange={e => setUid(e.target.value)} disabled={Boolean(editingUid)} className={inputClass + ' mt-2'} dir="ltr" /></label>
        <label className="block text-xs text-[#B7B7B7]">الاسم الظاهر<input required maxLength={120} value={displayName} onChange={e => setDisplayName(e.target.value)} className={inputClass + ' mt-2'} /></label>
        <label className="block text-xs text-[#B7B7B7]">البريد الإلكتروني<input required type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className={inputClass + ' mt-2'} dir="ltr" /></label>
        <label className="block text-xs text-[#B7B7B7]">الدور الوظيفي<select value={role} onChange={e => setRole(e.target.value as AdminRole)} className={inputClass + ' mt-2'}><option value="manager">مدير</option><option value="operations">التشغيل</option><option value="content_editor">محرر محتوى</option><option value="viewer">مشاهد</option></select></label>
        <div className="rounded-2xl border border-white/10 bg-[#171717] p-4">
          <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">الصلاحيات الممنوحة</h3><span className="text-[10px] text-[#9A9A96]">{permissions.length} صلاحية</span></div>
          <div className="grid gap-2 sm:grid-cols-2">
            {PERMISSIONS.map(([key, label]) => <label key={key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs text-[#D5D2C9] hover:bg-white/5"><input type="checkbox" checked={permissions.includes(key)} onChange={() => togglePermission(key)} className="accent-[#C9A96B]" />{label}</label>)}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-[#DFC89B]"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} className="accent-[#C9A96B]" /> الحساب نشط</label>
        <div className="flex gap-2">
          <button disabled={saving} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#C9A96B] px-4 text-sm font-bold text-[#171717] disabled:opacity-50"><Save size={16} />{saving ? 'جارٍ الحفظ...' : 'حفظ الصلاحيات'}</button>
          {editingUid && <button type="button" onClick={resetForm} className="rounded-xl border border-white/10 px-4 text-sm text-[#B7B7B7]">إلغاء</button>}
        </div>
      </form>

      <div className="rounded-3xl border border-[#C9A96B]/20 bg-[#242424] p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><ShieldCheck className="text-[#DFC89B]" size={18} /><h2 className="font-semibold text-white">المديرون المسجلون</h2></div><span className="text-xs text-[#9A9A96]">{admins.length} حساب</span></div>
        {feedback && <p role="status" className="mt-4 rounded-xl border border-[#C9A96B]/20 bg-[#101010] p-3 text-xs text-[#DFC89B]">{feedback}</p>}
        {loading ? <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#9A9A96]"><RefreshCw size={16} className="animate-spin" /> جاري تحميل المديرين...</div> : admins.length === 0 ? <p className="py-12 text-center text-sm text-[#9A9A96]">لا توجد حسابات مديرين إضافية.</p> : <div className="mt-5 space-y-3">{admins.map(admin => <article key={admin.uid} className="rounded-2xl border border-white/10 bg-[#171717] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold text-white">{admin.displayName}</h3><p className="mt-1 text-xs text-[#9A9A96]" dir="ltr">{admin.email}</p><p className="mt-1 break-all font-mono text-[10px] text-[#777]">{admin.uid}</p><p className="mt-2 text-[10px] text-[#DFC89B]">{admin.permissions?.length || 0} صلاحية · {admin.role}</p></div><span className={admin.active ? 'rounded-full bg-emerald-400/10 px-3 py-1 text-[10px] text-emerald-200' : 'rounded-full bg-rose-400/10 px-3 py-1 text-[10px] text-rose-200'}>{admin.active ? 'نشط' : 'موقوف'}</span></div><div className="mt-3 flex flex-wrap gap-2 border-t border-white/5 pt-3"><button type="button" onClick={() => editAdmin(admin)} className="rounded-lg border border-[#C9A96B]/25 px-3 py-2 text-xs text-[#DFC89B]">تعديل الصلاحيات</button><button type="button" onClick={() => toggleActive(admin)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-[#B7B7B7]"><Power size={13} />{admin.active ? 'إيقاف' : 'إعادة تفعيل'}</button></div></article>)}</div>}
      </div>
    </section>
  );
};
