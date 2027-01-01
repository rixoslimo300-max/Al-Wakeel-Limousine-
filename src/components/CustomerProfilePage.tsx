import React, { useEffect, useMemo, useState } from 'react';
import DeleteAccountButton from './DeleteAccountButton';
import { onAuthStateChanged, updateProfile, User, signOut } from 'firebase/auth';
import {
  AlertCircle, ArrowLeft, ArrowLeftRight, ArrowUpRight, CalendarDays, CarFront,
  CheckCircle2, ChevronLeft, Clock3, Compass, Home,
  LogIn, Mail, MapPin, MapPinned, Pencil, Plus, RefreshCw,
  Save, Settings2, ShieldCheck, Sparkles, Trash2, UserRound, X
} from 'lucide-react';
import { auth } from '../lib/firebaseAuth';
import { startGoogleLogin } from '../lib/googleAuth';
import {
  db, collection, doc, onSnapshot, query, where, setDoc, deleteDoc
} from '../lib/firebaseFirestore';
import { useNotifications } from '../contexts/NotificationContext';
import { formatNotificationDateTime, NOTIFICATION_TYPE_LABELS_AR, resolveNotificationType } from '../lib/notificationPresentation';
import type { Booking } from '../types';
import { COMPANY_WHATSAPP_URL } from '../lib/companyContact';
import { formatDate } from '../lib/formatDate';
import { describeGoogleAuthFailure } from '../lib/authBrowser';
import { formatEgp } from '../lib/currency';

interface CustomerProfilePageProps {
  onOpenBookings: () => void;
  onBack: () => void;
  onOpenBooking?: (origin?: string, destination?: string) => void;
}

type AddressRecord = {
  id: string;
  label: string;
  formattedAddress: string;
  city: string;
  district: string;
  street: string;
  landmark: string;
  mapsUrl: string;
  createdAt?: string;
  updatedAt?: string;
};

type CustomerPreferences = {
  preferredCategory: string;
  passengers: number;
  luggage: number;
  defaultAddressId: string;
  frequentDestination: string;
};

const EMPTY_PREFERENCES: CustomerPreferences = {
  preferredCategory: '',
  passengers: 2,
  luggage: 2,
  defaultAddressId: '',
  frequentDestination: ''
};

const SERVICE_LABELS: Record<string, string> = {
  sedan_comfort: 'سيدان',
  suv_premium: 'SUV',
  mini_van: 'ميني فان',
  mini_van_premium: 'ميني فان فاخرة',
  van: 'Van',
  luxury: 'الفئة الفاخرة'
};


const statusLabel = (status: string) => ({
  pending_review: 'قيد المراجعة',
  quote_provided: 'عرض سعر متاح',
  pending_customer_approval: 'بانتظار موافقتك',
  confirmed: 'حجز مؤكد',
  in_progress: 'الرحلة جارية',
  completed: 'مكتملة',
  cancelled: 'ملغاة'
}[status] || 'تحديث الحجز');

const statusTone = (status: string) => ({
  pending_review: 'text-amber-200 bg-amber-300/10 border-amber-200/20',
  quote_provided: 'text-[#DFC89B] bg-[#C9A96B]/10 border-[#C9A96B]/20',
  pending_customer_approval: 'text-[#DFC89B] bg-[#C9A96B]/10 border-[#C9A96B]/20',
  confirmed: 'text-emerald-200 bg-emerald-300/10 border-emerald-200/20',
  in_progress: 'text-[#B7B7B7] bg-[#252525] border-white/10',
  completed: 'text-emerald-200 bg-emerald-300/10 border-emerald-200/20',
  cancelled: 'text-rose-200 bg-rose-300/10 border-rose-200/20'
}[status] || 'text-[#F6F5F1] bg-white/5 border-white/10');

export const CustomerProfilePage: React.FC<CustomerProfilePageProps> = ({ onOpenBookings, onBack, onOpenBooking }) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [activeSection, setActiveSection] = useState('overview');
  const [name, setName] = useState(auth.currentUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [preferences, setPreferences] = useState<CustomerPreferences>(EMPTY_PREFERENCES);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const {
    notifications: inboxMessages,
    unreadCount: unreadNotificationsCount,
    markAsRead: markMessageRead,
    markAllAsRead: markAllMessagesRead,
  } = useNotifications();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addressSaving, setAddressSaving] = useState(false);
  const [editingAddress, setEditingAddress] = useState<AddressRecord | null>(null);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [addressForm, setAddressForm] = useState({ label: 'المنزل', formattedAddress: '', city: 'الإسكندرية', district: '', street: '', landmark: '', mapsUrl: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const createdRobots = !robots;
    if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
    const previousRobots = robots.content;
    document.title = 'مساحتي الشخصية | Al Wakeel Limousine';
    robots.content = 'noindex, nofollow';
    return () => {
      document.title = previousTitle;
      if (createdRobots) robots?.remove();
      else if (robots) robots.content = previousRobots;
    };
  }, []);

  useEffect(() => onAuthStateChanged(auth, current => {
    setUser(current);
    setName(current?.displayName || '');
    setLoading(false);
  }), []);

  useEffect(() => {
    if (!user || user.isAnonymous) {
      setAddresses([]);
      setBookings([]);
      setPhone('');
      setPreferences(EMPTY_PREFERENCES);
      return;
    }
    const customerRef = doc(db, 'customers', user.uid);
    const stopCustomer = onSnapshot(customerRef, snapshot => {
      const data = snapshot.data();
      setPhone(typeof data?.phone === 'string' ? data.phone : '');
      setPreferences({ ...EMPTY_PREFERENCES, ...(data?.preferences || {}) });
    }, () => setError('تعذر تحميل بيانات حسابك. تحقق من الاتصال ثم أعد المحاولة.'));
    const stopAddresses = onSnapshot(collection(db, 'customers', user.uid, 'addresses'), snapshot => {
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as AddressRecord));
      rows.sort((a, b) => (a.label || '').localeCompare(b.label || '', 'ar'));
      setAddresses(rows);
    }, () => setError('تعذر تحميل العناوين المسجلة.'));
    const stopBookings = onSnapshot(query(collection(db, 'bookings'), where('customerId', '==', user.uid)), snapshot => {
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as Booking));
      rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setBookings(rows);
    }, () => setError('تعذر تحميل ملخص الرحلات حاليًا.'));
    return () => { stopCustomer(); stopAddresses(); stopBookings(); };
  }, [user]);

  const activeBookings = useMemo(() => bookings.filter(item => !['completed', 'cancelled'].includes(item.status)), [bookings]);
  const nextBooking = useMemo(() => activeBookings.find(item => ['confirmed', 'pending_customer_approval', 'quote_provided', 'pending_review'].includes(item.status)), [activeBookings]);
  const defaultAddress = addresses.find(item => item.id === preferences.defaultAddressId);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || user.isAnonymous) return;
    const cleanName = name.trim();
    if (!cleanName) { setError('اكتب الاسم الذي تريد ظهوره في حسابك.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      await updateProfile(user, { displayName: cleanName });
      const updatedAt = new Date().toISOString();
      await setDoc(doc(db, 'customers', user.uid), {
        displayName: cleanName,
        phone: phone.trim(),
        email: user.email || '',
        preferences,
        updatedAt,
      }, { merge: true });
      await setDoc(doc(db, 'customerDirectoryProfiles', user.uid), {
        displayName: cleanName.slice(0, 80),
        phone: phone.trim().slice(0, 35),
        ...(user.emailVerified && user.email ? { email: user.email.slice(0, 254) } : {}),
        updatedAt,
      }, { merge: true });
      await user.reload();
      setUser(auth.currentUser);
      setNotice('تم حفظ بيانات حسابك بنجاح.');
    } catch {
      setError('تعذر حفظ البيانات الآن. تحقق من الاتصال ثم حاول مرة أخرى.');
    } finally { setSaving(false); }
  };

  const saveAddress = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || user.isAnonymous) return;
    const cleanAddress = addressForm.formattedAddress.trim();
    if (!cleanAddress) { setError('أدخل العنوان بالتفصيل قبل الحفظ.'); return; }
    setAddressSaving(true); setError(''); setNotice('');
    const addressId = editingAddress?.id || doc(collection(db, 'customers', user.uid, 'addresses')).id;
    const payload = { ...addressForm, formattedAddress: cleanAddress, updatedAt: new Date().toISOString(), ...(editingAddress ? {} : { createdAt: new Date().toISOString() }) };
    try {
      await setDoc(doc(db, 'customers', user.uid, 'addresses', addressId), payload, { merge: Boolean(editingAddress) });
      if (!preferences.defaultAddressId) {
        const nextPreferences = { ...preferences, defaultAddressId: addressId };
        setPreferences(nextPreferences);
        await setDoc(doc(db, 'customers', user.uid), { preferences: nextPreferences, updatedAt: new Date().toISOString() }, { merge: true });
      }
      setAddressFormOpen(false); setEditingAddress(null);
      setAddressForm({ label: 'المنزل', formattedAddress: '', city: 'الإسكندرية', district: '', street: '', landmark: '', mapsUrl: '' });
      setNotice('تم حفظ العنوان بنجاح.');
    } catch { setError('تعذر حفظ العنوان. تحقق من البيانات والاتصال.'); }
    finally { setAddressSaving(false); }
  };

  const editAddress = (address: AddressRecord) => {
    setEditingAddress(address);
    setAddressForm({ label: address.label, formattedAddress: address.formattedAddress, city: address.city || '', district: address.district || '', street: address.street || '', landmark: address.landmark || '', mapsUrl: address.mapsUrl || '' });
    setAddressFormOpen(true);
  };

  const removeAddress = async (address: AddressRecord) => {
    if (!user || user.isAnonymous || !window.confirm('هل تريد حذف هذا العنوان؟')) return;
    try {
      await deleteDoc(doc(db, 'customers', user.uid, 'addresses', address.id));
      if (preferences.defaultAddressId === address.id) {
        const nextPreferences = { ...preferences, defaultAddressId: '' };
        setPreferences(nextPreferences);
        await setDoc(doc(db, 'customers', user.uid), { preferences: nextPreferences, updatedAt: new Date().toISOString() }, { merge: true });
      }
      setNotice('تم حذف العنوان.');
    } catch { setError('تعذر حذف العنوان حاليًا.'); }
  };

  const setDefaultAddress = async (addressId: string) => {
    if (!user || user.isAnonymous) return;
    const nextPreferences = { ...preferences, defaultAddressId: addressId };
    setPreferences(nextPreferences);
    try {
      await setDoc(doc(db, 'customers', user.uid), { preferences: nextPreferences, updatedAt: new Date().toISOString() }, { merge: true });
      setNotice('تم تحديث عنوانك الافتراضي.');
    } catch { setError('تعذر تحديث العنوان الافتراضي.'); }
  };

  const savePreferences = async () => {
    if (!user || user.isAnonymous) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await setDoc(doc(db, 'customers', user.uid), { preferences, updatedAt: new Date().toISOString() }, { merge: true });
      setNotice('تم حفظ تفضيلات رحلاتك.');
    } catch { setError('تعذر حفظ التفضيلات حاليًا.'); }
    finally { setSaving(false); }
  };

  // Notification read state updates are handled centrally via NotificationContext.

  const login = async () => {
    setError('');
    try { await startGoogleLogin(true); }
    catch (error) { const authError = error as { code?: string; message?: string }; console.error('[Google Auth] sign-in failed', { code: authError?.code ?? 'unknown', message: authError?.message ?? String(error) }); setError(describeGoogleAuthFailure(error)); }
  };

  const navItems = [
    { id: 'overview', label: 'نظرة عامة', icon: Compass },
    { id: 'profile', label: 'بياناتي', icon: UserRound },
    { id: 'bookings', label: 'رحلاتي', icon: CarFront },
    { id: 'messages', label: inboxMessages.some(item => !item.isRead) ? 'رسائلي • جديد' : 'رسائلي', icon: Mail },
    { id: 'addresses', label: 'عناويني', icon: MapPinned },
    { id: 'preferences', label: 'تفضيلاتي', icon: Settings2 },
    { id: 'support', label: 'المساعدة والحساب', icon: ShieldCheck }
  ];

  if (loading) return <main dir="rtl" className="min-h-[70vh] bg-[#101010] flex items-center justify-center text-[#DFC89B]"><div className="flex items-center gap-3"><RefreshCw className="animate-spin" /> جارٍ تجهيز مساحتك الشخصية...</div></main>;

  if (!user || user.isAnonymous) return (
    <main dir="rtl" className="min-h-[75vh] px-4 py-12 bg-[#101010] text-white flex items-center justify-center">
      <div className="w-full max-w-lg rounded-[2rem] border border-[#C9A96B]/25 bg-gradient-to-br from-[#292929] via-[#252525] to-[#101010] p-7 sm:p-10 text-center shadow-2xl">
        <div className="mx-auto mb-5 h-16 w-16 rounded-2xl border border-[#C9A96B]/30 bg-[#C9A96B]/10 flex items-center justify-center"><UserRound className="h-8 w-8 text-[#DFC89B]" /></div>
        <p className="text-[11px] tracking-[.28em] text-[#C9A96B]" dir="ltr">AL WAKEEL / MY ACCOUNT</p>
        <h1 className="mt-3 text-2xl font-semibold">مساحتك الشخصية</h1>
        <p className="mt-3 text-sm leading-7 text-[#B7B7B7]">سجّل الدخول للوصول إلى بياناتك وعناوينك المحفوظة ومتابعة رحلاتك وإعادة الحجز بسهولة.</p>
        <button onClick={login} className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#DFC89B] to-[#B58D4C] px-6 font-bold text-[#171717] shadow-lg shadow-amber-950/20 transition hover:-translate-y-0.5"><LogIn size={17} /> الدخول باستخدام Google</button>
        <button onClick={onBack} className="mx-auto mt-4 flex items-center gap-2 text-sm text-[#B7B7B7] hover:text-white"><ArrowLeft size={15} /> العودة للموقع</button>
        {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
      </div>
    </main>
  );

  return (
    <main dir="rtl" className="min-h-screen overflow-hidden bg-[#181818] text-[#F7F5EF] px-3 py-6 sm:px-6 sm:py-10">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(201,169,107,.13),transparent_68%)]" />
      <div className="relative mx-auto max-w-7xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <button onClick={onBack} className="inline-flex items-center gap-2 text-sm text-[#9A9A96] transition hover:text-[#DFC89B]"><ArrowLeft size={16} /> الموقع الرئيسي</button>
          <p className="text-[11px] tracking-[.25em] text-[#C9A96B]" dir="ltr">AL WAKEEL / PRIVATE ACCOUNT</p>
        </div>
        <section className="relative overflow-hidden rounded-[2rem] border border-[#C9A96B]/25 bg-gradient-to-br from-[#2A2A2A] via-[#252525] to-[#171717] p-5 sm:p-8 shadow-[0_24px_80px_rgba(0,0,0,.28)]">
          <div className="pointer-events-none absolute -left-16 -top-24 h-64 w-64 rounded-full border border-[#DFC89B]/10 shadow-[0_0_80px_rgba(201,169,107,.12)]" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {user.photoURL ? <img src={user.photoURL} alt="" className="h-16 w-16 rounded-2xl border border-[#DFC89B]/40 object-cover shadow-xl" /> : <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DFC89B]/30 bg-[#DFC89B]/10"><UserRound className="text-[#DFC89B]" size={30} /></div>}
              <div>
                <p className="text-xs text-[#DFC89B]">مرحبًا بعودتك</p>
                <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">{user.displayName || name || 'عميل الوكيل'}</h1>
                <p className="mt-1 text-xs text-[#B7B7B7]" dir="ltr">{user.email}</p>
              </div>
            </div>
            <button onClick={() => onOpenBooking?.(defaultAddress?.formattedAddress)} className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#E1C995] to-[#B48B4A] px-5 text-sm font-bold text-[#171717] shadow-lg shadow-black/20 transition duration-300 hover:-translate-y-1 hover:shadow-[0_12px_35px_rgba(201,169,107,.22)]">
              <Plus size={17} /> حجز رحلة جديدة <ArrowUpRight size={15} className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </button>
          </div>
          <div className="relative mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'إجمالي الرحلات', value: bookings.length, icon: CarFront },
              { label: 'رحلات نشطة', value: activeBookings.length, icon: Clock3 },
              { label: 'عناوين محفوظة', value: addresses.length, icon: MapPin },
              { label: 'رحلات مكتملة', value: bookings.filter(item => item.status === 'completed').length, icon: CheckCircle2 }
            ].map((item, index) => <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[.045] p-3.5 backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:border-[#DFC89B]/30" style={{ transitionDelay: `${index * 35}ms` }}><item.icon className="mb-3 text-[#DFC89B]" size={18} /><p className="text-2xl font-semibold tabular-nums">{item.value}</p><p className="mt-1 text-xs text-[#9A9A96]">{item.label}</p></div>)}
          </div>
        </section>

        <div className="mt-5 grid gap-5 lg:grid-cols-[245px_minmax(0,1fr)]">
          <aside className="h-fit rounded-3xl border border-white/10 bg-[#222222]/90 p-2 backdrop-blur-xl lg:sticky lg:top-5">
            <p className="px-4 pb-2 pt-3 text-[11px] tracking-widest text-[#9A9A96]">مساحة العميل</p>
            <nav className="grid grid-cols-3 gap-1 sm:grid-cols-6 lg:grid-cols-1">
              {navItems.map(item => <button key={item.id} onClick={() => setActiveSection(item.id)} className={`flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-right text-xs transition-all duration-200 ${activeSection === item.id ? 'bg-gradient-to-l from-[#C9A96B]/20 to-[#C9A96B]/5 text-[#F2DDB3] ring-1 ring-[#C9A96B]/25 shadow-lg' : 'text-[#9A9A96] hover:bg-white/5 hover:text-white'}`}><item.icon size={17} className="shrink-0" /><span>{item.label}</span>{activeSection === item.id && <ChevronLeft size={14} className="mr-auto hidden lg:block" />}</button>)}
            </nav>
            <div className="mx-3 my-3 hidden border-t border-white/10 lg:block" />
            <button onClick={onOpenBookings} className="hidden w-full items-center gap-2 rounded-xl px-4 py-3 text-xs text-[#9A9A96] transition hover:bg-white/5 hover:text-[#DFC89B] lg:flex"><CalendarDays size={16} /> سجل الحجوزات الكامل</button>
          </aside>

          <section className="min-w-0">
            {activeSection === 'overview' && <div className="space-y-5">
              <div className="flex items-end justify-between"><div><p className="text-[11px] tracking-[.2em] text-[#C9A96B]">YOUR JOURNEY</p><h2 className="mt-1 text-xl font-semibold">ملخص رحلاتك</h2></div><button onClick={onOpenBookings} className="text-xs text-[#DFC89B] hover:text-white">عرض الكل ←</button></div>
              {nextBooking ? <article className="overflow-hidden rounded-3xl border border-[#C9A96B]/25 bg-gradient-to-br from-[#292929] to-[#222222] p-5 shadow-xl">
                <div className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 text-xs text-[#DFC89B]"><Sparkles size={14} /> أقرب رحلة</span><span className={`rounded-full border px-3 py-1 text-xs ${statusTone(nextBooking.status)}`}>{statusLabel(nextBooking.status)}</span></div>
                <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                  <div><p className="text-xs text-[#9A9A96]">نقطة الانطلاق</p><p className="mt-1 font-medium">{nextBooking.pickupLocation}</p></div>
                  <div className="hidden text-[#C9A96B] sm:block"><ArrowLeftRight size={22} /></div>
                  <div><p className="text-xs text-[#9A9A96]">الوجهة</p><p className="mt-1 font-medium">{nextBooking.dropoffLocation}</p></div>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4"><span className="flex items-center gap-2 text-xs text-[#B7B7B7]"><CalendarDays size={14} className="text-[#C9A96B]" />{formatDate(nextBooking.pickupDateTime)}</span><button onClick={onOpenBookings} className="text-xs text-[#DFC89B] hover:text-white">تفاصيل الحجوزات <ChevronLeft size={13} className="inline" /></button></div>
              </article> : <div className="rounded-3xl border border-dashed border-[#C9A96B]/25 bg-[#222222]/70 p-7 text-center"><CarFront size={28} className="mx-auto text-[#C9A96B]" /><h3 className="mt-3 font-semibold">رحلتك القادمة تبدأ من هنا</h3><p className="mt-2 text-xs text-[#9A9A96]">لا توجد حجوزات نشطة حاليًا. يمكنك إنشاء حجزك التالي في خطوات بسيطة.</p><button onClick={() => onOpenBooking?.(defaultAddress?.formattedAddress)} className="mt-5 rounded-xl bg-[#C9A96B] px-5 py-3 text-xs font-bold text-[#171717]">ابدأ حجز رحلة</button></div>}
              <div className="rounded-3xl border border-white/10 bg-[#222222]/80 p-5"><div className="flex items-center justify-between"><h3 className="font-semibold">آخر التحديثات</h3><span className="text-xs text-[#9A9A96]">مباشر</span></div>{bookings.slice(0,3).length ? <div className="mt-3 divide-y divide-white/5">{bookings.slice(0,3).map(item => <div key={item.id} className="flex items-center justify-between gap-3 py-3"><div className="min-w-0"><p className="truncate text-sm">{item.pickupLocation} <span className="text-[#C9A96B]">←</span> {item.dropoffLocation}</p><p className="mt-1 text-xs text-[#9A9A96]">{formatDate(item.createdAt)}</p></div><span className={`shrink-0 rounded-full border px-2.5 py-1 text-xs ${statusTone(item.status)}`}>{statusLabel(item.status)}</span></div>)}</div> : <p className="py-6 text-center text-xs text-[#9A9A96]">ستظهر هنا آخر تحديثات حجوزاتك.</p>}</div>
              {defaultAddress && <button onClick={() => setActiveSection('addresses')} className="flex w-full items-center gap-3 rounded-2xl border border-[#C9A96B]/20 bg-[#C9A96B]/[.06] p-4 text-right transition hover:bg-[#C9A96B]/10"><Home className="text-[#DFC89B]" /><span className="min-w-0 flex-1"><span className="block text-xs text-[#9A9A96]">عنوانك الافتراضي</span><span className="mt-1 block truncate text-sm">{defaultAddress.label} · {defaultAddress.formattedAddress}</span></span><ChevronLeft className="text-[#DFC89B]" size={16} /></button>}
            </div>}

            {activeSection === 'profile' && <div className="rounded-3xl border border-white/10 bg-[#222222]/85 p-5 sm:p-7"><p className="text-[11px] tracking-widest text-[#C9A96B]">PERSONAL DETAILS</p><h2 className="mt-1 text-xl font-semibold">بياناتي الشخصية</h2><form onSubmit={saveProfile} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs text-[#B7B7B7]">الاسم الظاهر<input value={name} onChange={e => setName(e.target.value)} maxLength={80} className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#181818] px-4 text-sm text-white outline-none transition focus:border-[#C9A96B]/60" /></label><label className="text-xs text-[#B7B7B7]">رقم الهاتف<input value={phone} onChange={e => setPhone(e.target.value)} type="tel" maxLength={35} placeholder="+20..." className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#181818] px-4 text-left text-sm text-white outline-none transition focus:border-[#C9A96B]/60" dir="ltr" /></label></div>
              <div className="rounded-xl border border-white/5 bg-white/[.03] p-4"><p className="flex items-center gap-2 text-xs text-[#9A9A96]"><Mail size={14} /> البريد الإلكتروني</p><p className="mt-2 text-sm" dir="ltr">{user.email}</p><p className="mt-2 text-xs text-[#9A9A96]">{user.emailVerified ? 'البريد مؤكد' : 'البريد غير مؤكد'}</p></div>
              <button disabled={saving} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#C9A96B] px-5 text-sm font-bold text-[#171717] transition hover:-translate-y-0.5 disabled:opacity-50"><Save size={16} />{saving ? 'جارٍ الحفظ...' : 'حفظ البيانات'}</button>
            </form></div>}

            {activeSection === 'messages' && <div className="rounded-3xl border border-white/10 bg-[#222222]/85 p-5 sm:p-7">
              <p className="text-[11px] tracking-widest text-[#C9A96B]">YOUR INBOX</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">رسائلك وإشعارات حسابك</h2>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#9A9A96]">{unreadNotificationsCount} غير مقروءة</span>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllMessagesRead()}
                      className="rounded-lg border border-[#C9A96B]/30 px-3 py-1.5 text-xs text-[#DFC89B] hover:bg-[#C9A96B]/10"
                    >
                      تحديد الكل كمقروء
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-[#9A9A96]">الإشعارات وتحديثات الحجوزات والرسائل الموجهة إلى حسابك تظهر هنا فورًا.</p>
              <div className="mt-5 space-y-3">
                {inboxMessages.map(message => {
                  const messageType = resolveNotificationType(message);
                  return (
                    <article key={message.id} className={'rounded-2xl border p-4 ' + (message.isRead ? 'border-white/10 bg-[#181818]/60' : 'border-[#C9A96B]/35 bg-[#C9A96B]/[.06]')}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="font-semibold text-white">{message.title}</h3>
                        <span className="text-xs text-[#9A9A96]">{formatNotificationDateTime(message.createdAt)}</span>
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#D5D2C9]">{message.body}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
                        <span className="text-xs text-[#DFC89B]">
                          {NOTIFICATION_TYPE_LABELS_AR[messageType]}
                        </span>
                        <div className="flex items-center gap-2">
                          {(message.bookingId || message.targetRoute === 'my-bookings') && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!message.isRead) void markMessageRead(message);
                                onOpenBookings();
                              }}
                              className="rounded-lg bg-[#C9A96B]/15 border border-[#C9A96B]/30 px-3 py-1.5 text-xs font-semibold text-[#DFC89B]"
                            >
                              عرض الحجز
                            </button>
                          )}
                          {message.isRead ? (
                            <span className="text-xs text-[#9A9A96]">تمت القراءة</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void markMessageRead(message)}
                              className="rounded-lg border border-[#C9A96B]/30 px-3 py-1.5 text-xs text-[#DFC89B]"
                            >
                              تحديد كمقروءة
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
                {!inboxMessages.length && <div className="rounded-2xl border border-dashed border-white/10 py-14 text-center"><Mail className="mx-auto text-[#C9A96B]" size={27} /><p className="mt-3 text-sm">لا توجد رسائل أو إشعارات حتى الآن</p><p className="mt-1 text-xs text-[#9A9A96]">ستظهر هنا أي إشعارات أو رسائل موجهة إلى حسابك.</p></div>}
              </div>
            </div>}

            {activeSection === 'bookings' && <div className="rounded-3xl border border-white/10 bg-[#222222]/85 p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[11px] tracking-widest text-[#C9A96B]">TRIP HISTORY</p><h2 className="mt-1 text-xl font-semibold">رحلاتي</h2></div><button onClick={onOpenBookings} className="text-xs text-[#DFC89B]">التفاصيل الكاملة</button></div><div className="mt-5 space-y-3">{bookings.slice(0,6).map(item => <article key={item.id} className="rounded-2xl border border-white/10 bg-[#181818]/70 p-4 transition hover:border-[#C9A96B]/30"><div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full border px-3 py-1 text-[11px] ${statusTone(item.status)}`}>{statusLabel(item.status)}</span><span className="text-[11px] text-[#9A9A96]">{formatDate(item.createdAt)}</span></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><div><p className="text-[11px] text-[#9A9A96]">من</p><p className="mt-1 text-sm">{item.pickupLocation}</p></div><div><p className="text-[11px] text-[#9A9A96]">إلى</p><p className="mt-1 text-sm">{item.dropoffLocation}</p></div></div><div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 text-xs"><span className="text-[#9A9A96]">{formatDate(item.pickupDateTime)}</span><span className="text-[#DFC89B]">{item.estimatedPrice == null ? 'عرض سعر مطلوب' : `${formatEgp(item.estimatedPrice)}`}</span></div></article>)}{!bookings.length && <div className="py-12 text-center text-sm text-[#9A9A96]">لا توجد رحلات مسجلة حتى الآن.</div>}</div><button onClick={onOpenBookings} className="mt-4 w-full rounded-xl border border-[#C9A96B]/30 py-3 text-xs text-[#DFC89B] transition hover:bg-[#C9A96B]/10">فتح سجل الحجوزات وإدارة الطلبات</button></div>}

            {activeSection === 'addresses' && <div className="rounded-3xl border border-white/10 bg-[#222222]/85 p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[11px] tracking-widest text-[#C9A96B]">SAVED PLACES</p><h2 className="mt-1 text-xl font-semibold">عناويني المسجلة</h2><p className="mt-1 text-xs text-[#9A9A96]">احتفظ بعناوينك المتكررة لتسهيل إعداد الرحلة التالية.</p></div><button onClick={() => { setEditingAddress(null); setAddressForm({ label: 'المنزل', formattedAddress: '', city: 'الإسكندرية', district: '', street: '', landmark: '', mapsUrl: '' }); setAddressFormOpen(true); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#C9A96B] px-4 text-xs font-bold text-[#171717]"><Plus size={15} /> إضافة عنوان</button></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">{addresses.map(address => <article key={address.id} className="group rounded-2xl border border-white/10 bg-[#181818]/70 p-4 transition duration-300 hover:-translate-y-1 hover:border-[#C9A96B]/35 hover:shadow-xl"><div className="flex items-start justify-between"><div className="flex items-center gap-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#C9A96B]/10 text-[#DFC89B]"><MapPin size={18} /></span><div><p className="font-medium">{address.label}</p><p className="text-xs text-[#9A9A96]">{[address.district,address.city].filter(Boolean).join('، ')}</p></div></div>{preferences.defaultAddressId === address.id && <span className="rounded-full border border-[#C9A96B]/25 bg-[#C9A96B]/10 px-2 py-1 text-xs text-[#DFC89B]">افتراضي</span>}</div><p className="mt-4 min-h-10 text-xs leading-6 text-[#B7B7B7]">{address.formattedAddress}</p>{address.landmark && <p className="mt-1 text-xs text-[#9A9A96]">علامة مميزة: {address.landmark}</p>}<div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">{preferences.defaultAddressId !== address.id && <button onClick={() => setDefaultAddress(address.id)} className="text-xs text-[#DFC89B] hover:text-white">تعيين افتراضي</button>}<button onClick={() => editAddress(address)} className="mr-auto inline-flex items-center gap-1 text-xs text-[#9A9A96] hover:text-white"><Pencil size={12} /> تعديل</button><button onClick={() => removeAddress(address)} className="inline-flex items-center gap-1 text-xs text-rose-300/80 hover:text-rose-200"><Trash2 size={12} /> حذف</button>{address.mapsUrl && <a href={address.mapsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#9A9A96] hover:text-[#DFC89B]"><MapPinned size={12} /> الخريطة</a>}</div>{onOpenBooking && <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => onOpenBooking(address.formattedAddress)} className="rounded-lg bg-[#C9A96B]/10 py-2 text-xs text-[#DFC89B] transition hover:bg-[#C9A96B]/20">استخدام كنقطة انطلاق</button><button onClick={() => onOpenBooking(undefined, address.formattedAddress)} className="rounded-lg bg-white/5 py-2 text-xs text-[#B7B7B7] transition hover:bg-white/10">استخدام كوجهة</button></div>}</article>)}</div>{!addresses.length && <div className="mt-5 rounded-2xl border border-dashed border-white/10 py-12 text-center"><MapPinned className="mx-auto text-[#C9A96B]" size={26} /><p className="mt-3 text-sm">لم تضف عناوين بعد</p><p className="mt-1 text-xs text-[#9A9A96]">أضف المنزل أو العمل أو أي وجهة تستخدمها باستمرار.</p></div>}
              {addressFormOpen && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="بيانات العنوان"><form onSubmit={saveAddress} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#C9A96B]/25 bg-[#222222] p-5 shadow-2xl sm:rounded-3xl sm:p-7"><div className="flex items-center justify-between"><div><p className="text-[11px] tracking-widest text-[#C9A96B]">ADDRESS BOOK</p><h3 className="mt-1 text-lg font-semibold">{editingAddress ? 'تعديل العنوان' : 'إضافة عنوان جديد'}</h3></div><button type="button" onClick={() => { setAddressFormOpen(false); setEditingAddress(null); }} className="rounded-lg bg-white/5 p-2 text-[#B7B7B7]"><X size={17} /></button></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-xs text-[#B7B7B7]">اسم العنوان<select value={addressForm.label} onChange={e => setAddressForm({...addressForm,label:e.target.value})} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm"><option>المنزل</option><option>العمل</option><option>منزل العائلة</option><option>عنوان آخر</option></select></label><label className="text-xs text-[#B7B7B7]">المدينة<input value={addressForm.city} onChange={e => setAddressForm({...addressForm,city:e.target.value})} maxLength={80} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label><label className="text-xs text-[#B7B7B7] sm:col-span-2">العنوان بالتفصيل *<textarea required value={addressForm.formattedAddress} onChange={e => setAddressForm({...addressForm,formattedAddress:e.target.value})} maxLength={500} rows={2} placeholder="اسم الشارع، رقم العقار، الدور..." className="mt-2 w-full rounded-xl border border-white/10 bg-[#181818] p-3 text-sm outline-none focus:border-[#C9A96B]/60" /></label><label className="text-xs text-[#B7B7B7]">المنطقة<input value={addressForm.district} onChange={e => setAddressForm({...addressForm,district:e.target.value})} maxLength={100} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label><label className="text-xs text-[#B7B7B7]">الشارع / تفاصيل إضافية<input value={addressForm.street} onChange={e => setAddressForm({...addressForm,street:e.target.value})} maxLength={160} className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label><label className="text-xs text-[#B7B7B7] sm:col-span-2">علامة مميزة<input value={addressForm.landmark} onChange={e => setAddressForm({...addressForm,landmark:e.target.value})} maxLength={160} placeholder="بجوار..." className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label><label className="text-xs text-[#B7B7B7] sm:col-span-2">رابط الموقع على الخريطة (اختياري)<input value={addressForm.mapsUrl} onChange={e => setAddressForm({...addressForm,mapsUrl:e.target.value})} type="url" maxLength={500} placeholder="https://maps.google.com/..." dir="ltr" className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-left text-sm" /></label></div><div className="mt-5 flex gap-2"><button disabled={addressSaving} className="min-h-12 flex-1 rounded-xl bg-[#C9A96B] text-sm font-bold text-[#171717] disabled:opacity-50">{addressSaving ? 'جارٍ الحفظ...' : 'حفظ العنوان'}</button><button type="button" onClick={() => setAddressFormOpen(false)} className="rounded-xl border border-white/10 px-5 text-sm text-[#B7B7B7]">إلغاء</button></div></form></div>}
            </div>}

            {activeSection === 'preferences' && <div className="rounded-3xl border border-white/10 bg-[#222222]/85 p-5 sm:p-7"><p className="text-[11px] tracking-widest text-[#C9A96B]">TRAVEL PREFERENCES</p><h2 className="mt-1 text-xl font-semibold">تفضيلات رحلاتك</h2><p className="mt-2 text-xs text-[#9A9A96]">تساعدك هذه الاختيارات على تجهيز حجزك القادم بصورة أسرع، ويمكنك تعديلها في أي وقت.</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><label className="text-xs text-[#B7B7B7]">فئة الخدمة المفضلة<select value={preferences.preferredCategory} onChange={e => setPreferences({...preferences,preferredCategory:e.target.value})} className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm"><option value="">بدون تفضيل</option>{Object.entries(SERVICE_LABELS).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label><label className="text-xs text-[#B7B7B7]">الوجهة المتكررة<input value={preferences.frequentDestination} onChange={e => setPreferences({...preferences,frequentDestination:e.target.value})} maxLength={200} placeholder="مثال: مطار برج العرب" className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label><label className="text-xs text-[#B7B7B7]">عدد الركاب المعتاد<input type="number" min={1} max={50} value={preferences.passengers} onChange={e => setPreferences({...preferences,passengers:Math.min(50,Math.max(1,Number(e.target.value)||1))})} className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label><label className="text-xs text-[#B7B7B7]">عدد الحقائب المعتاد<input type="number" min={0} max={50} value={preferences.luggage} onChange={e => setPreferences({...preferences,luggage:Math.min(50,Math.max(0,Number(e.target.value)||0))})} className="mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#181818] px-3 text-sm" /></label></div><button onClick={savePreferences} disabled={saving} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#C9A96B] px-5 text-sm font-bold text-[#171717] disabled:opacity-50"><Save size={16} />{saving ? 'جارٍ الحفظ...' : 'حفظ التفضيلات'}</button></div>}

            {activeSection === 'support' && <div className="space-y-4"><div className="rounded-3xl border border-white/10 bg-[#222222]/85 p-5 sm:p-7"><p className="text-[11px] tracking-widest text-[#C9A96B]">SUPPORT & SECURITY</p><h2 className="mt-1 text-xl font-semibold">المساعدة وإدارة الحساب</h2><div className="mt-5 grid gap-3 sm:grid-cols-2"><a href={COMPANY_WHATSAPP_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#181818] p-4 transition hover:border-[#C9A96B]/40"><span className="rounded-xl bg-emerald-400/10 p-3 text-emerald-300"><Mail size={18} /></span><span><b className="block text-sm">التواصل مع الدعم</b><small className="mt-1 block text-[#9A9A96]">مساعدة بخصوص حجزك</small></span><ChevronLeft className="mr-auto text-[#9A9A96]" size={16} /></a><button onClick={onOpenBookings} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#181818] p-4 text-right transition hover:border-[#C9A96B]/40"><span className="rounded-xl bg-[#C9A96B]/10 p-3 text-[#DFC89B]"><CalendarDays size={18} /></span><span><b className="block text-sm">مساعدة بشأن حجز قائم</b><small className="mt-1 block text-[#9A9A96]">افتح تفاصيل حجوزاتك</small></span><ChevronLeft className="mr-auto text-[#9A9A96]" size={16} /></button></div><div className="mt-5 rounded-2xl border border-white/10 bg-[#181818]/70 p-4"><div className="flex items-center gap-2 text-sm"><ShieldCheck size={17} className="text-[#DFC89B]" /> حماية بيانات الحساب</div><p className="mt-2 text-xs leading-6 text-[#9A9A96]">بيانات حسابك وعناوينك مرتبطة بهويتك المسجلة، ولا تظهر لعملاء آخرين. لا نستخدم عنوانك المحفوظ في أي حجز دون اختيارك ومراجعته.</p><p className="mt-3 text-[11px] text-[#9A9A96]">تاريخ إنشاء الحساب: {formatDate(user.metadata.creationTime)}</p></div></div><button onClick={() => signOut(auth)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-rose-300/20 bg-rose-400/[.06] text-sm text-rose-200 transition hover:bg-rose-400/10"><LogIn size={16} /> تسجيل الخروج</button><DeleteAccountButton user={user} /></div>}
          </section>
        </div>
        {(notice || error) && <div role={error ? 'alert' : 'status'} className={`fixed bottom-5 left-4 right-4 z-[120] mx-auto flex max-w-xl items-center gap-3 rounded-2xl border p-4 text-sm shadow-2xl backdrop-blur-xl ${error ? 'border-[#C9A96B]/25 bg-[#171717]/95 text-[#F6F5F1]' : 'border-[#C9A96B]/25 bg-[#171717]/95 text-[#DFC89B]'}`}>{error ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}<span className="flex-1">{error || notice}</span><button onClick={() => { setError(''); setNotice(''); }} aria-label="إغلاق"><X size={16} /></button></div>}
      </div>
    </main>
  );
};
