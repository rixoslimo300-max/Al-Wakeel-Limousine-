import { useState } from 'react';
import { reauthenticateWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebaseAuth';

const ENDPOINT = 'https://al-wakeel-booking-reminders.rixos-limo300.workers.dev/api/account/delete';

const MESSAGES: Record<string, string> = {
  active_bookings: 'لديك حجز لم ينتهِ بعد. ألغِه أو تواصل مع المكتب ثم أعد المحاولة.',
  admin_account: 'لا يمكن حذف حساب إداري من هنا.',
  recent_login_required: 'أعد تسجيل الدخول ثم حاول مرة أخرى.',
};

export default function DeleteAccountButton({ user }: { user: User }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setBusy(true);
    setError('');
    try {
      // First await in the click, so iOS Safari still allows the popup.
      if (!user.isAnonymous) await reauthenticateWithPopup(user, googleProvider);
      const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { authorization: `Bearer ${await user.getIdToken(true)}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(MESSAGES[body.error] || 'تعذر حذف الحساب. حاول مرة أخرى.');
        return;
      }
      await signOut(auth);
    } catch {
      setError('تعذر حذف الحساب. تأكد من الاتصال وحاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  if (!confirming) {
    return <button type="button" onClick={() => setConfirming(true)} className="min-h-12 w-full rounded-xl border border-rose-400/30 text-sm text-rose-300">حذف الحساب</button>;
  }
  return (
    <div className="space-y-3 rounded-2xl border border-rose-400/30 p-4">
      <p className="text-sm leading-7">سيتم حذف حسابك وعناوينك وإشعاراتك، وإزالة بياناتك الشخصية من الرحلات المنتهية. لا يمكن التراجع.</p>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <div className="flex gap-3">
        <button type="button" disabled={busy} onClick={handleDelete} className="min-h-12 flex-1 rounded-xl bg-rose-700 text-sm text-white disabled:opacity-50">{busy ? 'جارٍ الحذف…' : 'تأكيد الحذف'}</button>
        <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="min-h-12 flex-1 rounded-xl border border-white/20 text-sm">رجوع</button>
      </div>
    </div>
  );
}