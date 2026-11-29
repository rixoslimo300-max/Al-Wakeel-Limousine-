import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, updateProfile, User } from 'firebase/auth';
import { UserRound, Mail, CalendarDays, Save, LogIn, ClipboardList, ShieldCheck } from 'lucide-react';
import { auth } from '../lib/firebase';
import { startGoogleLogin } from '../lib/googleAuth';

interface CustomerProfilePageProps {
  onOpenBookings: () => void;
  onBack: () => void;
}

export const CustomerProfilePage: React.FC<CustomerProfilePageProps> = ({ onOpenBookings, onBack }) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [name, setName] = useState(auth.currentUser?.displayName || '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    let robots = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const createdRobots = !robots;
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    const previousRobots = robots.content;
    document.title = 'بروفايل العميل | Al Wakeel Limousine';
    robots.content = 'noindex, nofollow';
    return () => {
      document.title = previousTitle;
      if (createdRobots) robots?.remove();
      else if (robots) robots.content = previousRobots;
    };
  }, []);

  useEffect(() => onAuthStateChanged(auth, (current) => {
    setUser(current);
    setName(current?.displayName || '');
  }), []);

  const saveName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || user.isAnonymous) return;
    const cleanName = name.trim();
    if (!cleanName) { setError('اكتب الاسم الذي تريد ظهوره في حسابك.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      await updateProfile(user, { displayName: cleanName });
      await user.reload();
      setUser(auth.currentUser);
      setNotice('تم تحديث اسم الحساب بنجاح.');
    } catch {
      setError('تعذر تحديث الاسم الآن. تحقق من الاتصال ثم حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const login = async () => {
    setError(''); setNotice('');
    try { await startGoogleLogin(true); }
    catch { setError('تعذر بدء تسجيل الدخول. حاول مرة أخرى.'); }
  };

  return (
    <main className="min-h-[70vh] bg-[#101D2D] text-[#F6F5F1] px-4 sm:px-6 py-10 sm:py-16" dir="rtl">
      <div className="max-w-3xl mx-auto">
        <button onClick={onBack} className="text-sm text-[#C9A96B] mb-7 hover:text-[#DFC89B]">العودة للرئيسية</button>
        <div className="rounded-3xl border border-[#C9A96B]/25 bg-[linear-gradient(145deg,#192d43,#101d2d_72%)] p-5 sm:p-9 shadow-2xl">
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-[#C9A96B]/15 border border-[#C9A96B]/30 flex items-center justify-center text-[#DFC89B]">
              <UserRound className="w-7 h-7" />
            </div>
            <div className="text-right">
              <p className="text-xs text-[#C9A96B] tracking-widest" dir="ltr">CUSTOMER ACCOUNT</p>
              <h1 className="font-page-title text-white mt-1">بروفايل العميل</h1>
            </div>
          </div>

          {!user || user.isAnonymous ? (
            <div className="rounded-2xl bg-[#0B1522]/70 border border-white/10 p-6 text-right">
              <h2 className="font-card-heading text-white mb-2">سجّل الدخول لفتح حسابك</h2>
              <p className="font-body text-[#AEBBC6] mb-5">يتيح لك تسجيل الدخول بحساب Google عرض بيانات حسابك وإدارة اسم الملف الشخصي والوصول إلى سجل حجوزاتك.</p>
              <button onClick={login} className="inline-flex items-center gap-2 rounded-xl bg-[#C9A96B] text-[#101D2D] font-bold px-5 py-3">
                <LogIn className="w-4 h-4" /> تسجيل الدخول باستخدام Google
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 mb-7 p-4 rounded-2xl bg-[#0B1522]/65 border border-white/10">
                {user.photoURL ? <img src={user.photoURL} alt="" className="w-14 h-14 rounded-full object-cover" /> : <div className="w-14 h-14 rounded-full bg-[#C9A96B]/15 flex items-center justify-center"><UserRound className="text-[#C9A96B]" /></div>}
                <div className="min-w-0 text-right">
                  <p className="font-semibold text-white truncate">{user.displayName || 'عميل الوكيل'}</p>
                  <p className="text-sm text-[#9A9A96] flex items-center gap-2 mt-1" dir="ltr"><Mail className="w-3.5 h-3.5" />{user.email || '—'}</p>
                </div>
              </div>
              <form onSubmit={saveName} className="space-y-4">
                <label className="block text-sm text-[#C9A96B] text-right" htmlFor="customer-profile-name">الاسم الظاهر في الحساب</label>
                <input id="customer-profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full min-h-12 rounded-xl border border-[#C9A96B]/30 bg-[#0B1522] px-4 text-white text-right outline-none focus:border-[#DFC89B]" />
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#C9A96B] text-[#101D2D] font-bold px-5 py-3 disabled:opacity-50">
                  <Save className="w-4 h-4" /> {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
              </form>
              <div className="grid sm:grid-cols-2 gap-3 mt-7">
                <div className="rounded-xl border border-white/10 bg-[#0B1522]/55 p-4 text-right">
                  <CalendarDays className="w-5 h-5 text-[#C9A96B] mb-2" />
                  <p className="text-xs text-[#9A9A96]">تاريخ إنشاء الحساب</p>
                  <p className="text-sm text-white mt-1">{user.metadata.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString('ar-EG') : 'غير متاح'}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B1522]/55 p-4 text-right">
                  <ShieldCheck className="w-5 h-5 text-[#C9A96B] mb-2" />
                  <p className="text-xs text-[#9A9A96]">حالة الحساب</p>
                  <p className="text-sm text-white mt-1">{user.emailVerified ? 'البريد الإلكتروني مؤكد' : 'لم يتم تأكيد البريد الإلكتروني'}</p>
                </div>
              </div>
              <button onClick={onOpenBookings} className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl border border-[#C9A96B]/40 text-[#DFC89B] font-semibold px-5 py-3 hover:bg-[#C9A96B]/10">
                <ClipboardList className="w-4 h-4" /> الانتقال إلى سجل حجوزاتي
              </button>
            </>
          )}
          {error && <p role="alert" className="text-sm text-red-300 mt-4">{error}</p>}
          {notice && <p role="status" className="text-sm text-emerald-300 mt-4">{notice}</p>}
        </div>
      </div>
    </main>
  );
};
