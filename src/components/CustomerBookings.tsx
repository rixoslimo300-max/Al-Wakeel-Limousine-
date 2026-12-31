import React, { useEffect, useState } from 'react';
import { Booking, BookingStatus } from '../types';
import { auth } from '../lib/firebaseAuth';
import {
  db,
  collection,
  query,
  where,
  writeBatch,
  doc,
  getDocFromServer,
  onSnapshot,
  OperationType,
  handleFirestoreError,
  isOfflineOrNetworkError
} from '../lib/firebaseFirestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { startGoogleLogin, startGoogleAccountLink, switchToExistingGoogleAccount } from '../lib/googleAuth';
import {
  Calendar,
  MapPin,
  Phone,
  Clock,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  DollarSign,
  User as UserIcon,
  WifiOff,
  Link2,
  XCircle,
  ArrowLeftRight
} from 'lucide-react';
import { formatEgp } from '../lib/currency';

interface CustomerBookingsProps {
  onOpenBooking: () => void;
}

const CANCELLABLE_STATUSES: BookingStatus[] = [
  'pending_review',
  'quote_provided',
  'pending_customer_approval',
];

export const CustomerBookings: React.FC<CustomerBookingsProps> = ({ onOpenBooking }) => {
  const [user, setUser] = useState<User | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [queryTimedOut, setQueryTimedOut] = useState(false);
  const [queryError, setQueryError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [offlineNotice, setOfflineNotice] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [accountConflict, setAccountConflict] = useState(false);
  const [linkingAccount, setLinkingAccount] = useState(false);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setLoading(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    // Clear prior account data immediately on sign-out/account switch to avoid
    // briefly rendering another customer's bookings while the next query loads.
    setBookings([]);
    setOfflineNotice(false);
    setQueryTimedOut(false);
    setQueryError(false);
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(() => {
      setLoading(false);
      setQueryTimedOut(true);
    }, 4500);

    try {
      const q = query(
        collection(db, 'bookings'),
        where('customerId', '==', user.uid)
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          clearTimeout(timer);
          setOfflineNotice(false);
          setQueryTimedOut(false);
          setQueryError(false);
          const list: Booking[] = [];
          snapshot.forEach((docSnap) => {
            list.push({ id: docSnap.id, ...docSnap.data() } as Booking);
          });
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setBookings(list);
          setLoading(false);
        },
        (error) => {
          clearTimeout(timer);
          setQueryTimedOut(false);
          if (isOfflineOrNetworkError(error)) {
            setOfflineNotice(true);
            setQueryError(false);
            setLoading(false);
            return;
          }
          setOfflineNotice(false);
          setQueryError(true);
          setLoading(false);
          try {
            handleFirestoreError(error, OperationType.GET, 'bookings');
          } catch {
            // Logged via handleFirestoreError
          }
        }
      );

      return () => {
        clearTimeout(timer);
        unsubscribe();
      };
    } catch (error) {
      clearTimeout(timer);
      setQueryTimedOut(false);
      if (isOfflineOrNetworkError(error)) {
        setOfflineNotice(true);
      } else {
        setQueryError(true);
      }
      setLoading(false);
    }
  }, [user, retryNonce]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleGoogleSignIn = async () => {
    try {
      await startGoogleLogin(false);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        showNotice('error', 'تعذر تسجيل الدخول بحساب جوجل حالياً.');
      }
    }
  };

  const handleLinkGoogleAccount = async () => {
    if (!auth.currentUser || !auth.currentUser.isAnonymous || linkingAccount) return;
    setLinkingAccount(true);
    setAccountConflict(false);
    try {
      await startGoogleAccountLink();
      // Redirect navigation completes the operation; success is reflected by the returned auth state.
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use') {
        setAccountConflict(true);
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        showNotice('error', 'تعذر ربط الحساب بحساب جوجل حالياً.');
      }
    } finally {
      setLinkingAccount(false);
    }
  };

  const handleSwitchToExistingGoogle = async () => {
    setAccountConflict(false);
    try {
      await switchToExistingGoogleAccount();
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        showNotice('error', 'تعذر تسجيل الدخول بحساب جوجل المسجل.');
      }
    }
  };

  const commitCancellation = async (source: Booking) => {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', source.id), { status: 'cancelled' });
    batch.set(doc(db, 'bookingCancellationEvents', source.id), {
      bookingId: source.id,
      customerId: source.customerId,
      // An older booking may have no name stored; the security rules accept an
      // empty value for fields the booking itself does not carry.
      customerName: source.customerName || '',
      customerPhone: source.customerPhone || '',
      pickupLocation: source.pickupLocation || '',
      dropoffLocation: source.dropoffLocation || '',
      pickupDateTime: source.pickupDateTime || '',
      createdAt: new Date().toISOString(),
      status: 'pending',
    });
    await batch.commit();
  };

  const handleCancelBooking = async (booking: Booking) => {
    if (!CANCELLABLE_STATUSES.includes(booking.status) || booking.assignmentStatus !== 'unassigned') {
      showNotice('error', booking.assignmentStatus !== 'unassigned'
        ? 'بدأت ترتيبات تخصيص السيارة أو السائق لهذا الحجز. يرجى التواصل مع المكتب لإتمام الإلغاء.'
        : 'لا يمكن إلغاء الحجز بعد تأكيده أو بدء تنفيذه. يرجى التواصل مع مكتب الحجز.');
      setConfirmCancelId(null);
      return;
    }

    setCancellingId(booking.id);
    try {
      try {
        await commitCancellation(booking);
      } catch (firstError) {
        if (isOfflineOrNetworkError(firstError)) throw firstError;
        // The office may have changed the trip after this page loaded, and the
        // security rules reject a cancellation event built from the old values.
        // Re-read the booking from the server once and retry with what it holds now.
        const snapshot = await getDocFromServer(doc(db, 'bookings', booking.id));
        const fresh: Booking | null = snapshot.exists()
          ? { ...booking, ...(snapshot.data() as Partial<Booking>), id: booking.id }
          : null;
        if (!fresh) throw firstError;
        if (!CANCELLABLE_STATUSES.includes(fresh.status) || fresh.assignmentStatus !== 'unassigned') {
          setConfirmCancelId(null);
          showNotice('error', 'حالة الحجز اتغيرت من المكتب ومبقاش ينفع يتلغي من التطبيق. تواصل مع المكتب لإتمام الإلغاء.');
          return;
        }
        await commitCancellation(fresh);
      }
      setConfirmCancelId(null);
      showNotice('success', 'تم إلغاء طلب الحجز بنجاح.');
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        showNotice('error', 'تعذر إلغاء الحجز في وضع عدم الاتصال.');
      } else {
        showNotice('error', 'بيانات الحجز اتغيرت، حدّث الصفحة وحاول تاني.');
        try {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${booking.id}`);
        } catch {
          // Logged via handleFirestoreError
        }
      }
    } finally {
      setCancellingId(null);
    }
  };

  const getStatusBadge = (status: Booking['status']) => {
    switch (status) {
      case 'pending_review':
        return <span className="bg-[#C6A66B]/10 text-[#C6A66B] border border-[#C6A66B]/30 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><Clock className="w-3.5 h-3.5 shrink-0" /> قيد المراجعة والتحقق</span>;
      case 'quote_provided':
        return <span className="bg-[#C9A96B]/10 text-[#DFC89B] border border-[#C9A96B]/30 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><DollarSign className="w-3.5 h-3.5 shrink-0" /> تم إصدار عرض السعر</span>;
      case 'pending_customer_approval':
        return <span className="bg-purple-500/10 text-purple-400 border border-purple-500/30 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><RefreshCw className="w-3.5 h-3.5 shrink-0" /> بانتظار موافقة العميل</span>;
      case 'confirmed':
        return <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><CheckCircle className="w-3.5 h-3.5 shrink-0" /> حجز مؤكد هاتفياً</span>;
      case 'in_progress':
        return <span className="bg-[#252525] text-[#B7B7B7] border border-white/10 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" /> الرحلة قيد التنفيذ حالياً</span>;
      case 'completed':
        return <span className="bg-green-500/10 text-green-400 border border-green-500/30 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><CheckCircle className="w-3.5 h-3.5 shrink-0" /> رحلة مكتملة (تم الدفع)</span>;
      case 'cancelled':
        return <span className="bg-red-500/10 text-red-400 border border-red-500/30 px-3 py-1 rounded-lg font-label inline-flex items-center gap-1.5 whitespace-nowrap"><AlertCircle className="w-3.5 h-3.5 shrink-0" /> ملغى</span>;
      default:
        return <span className="bg-[#171717] text-[#9A9A96] px-3 py-1 rounded-lg font-label">{status}</span>;
    }
  };

  if (!user) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-5 py-6 bg-[#171717] text-[#F5F1E9]">
        <div className="bg-[#222222] border border-[#C6A66B]/30 p-8 sm:p-10 rounded-3xl max-w-md text-center space-y-5 shadow-2xl">
          <UserIcon className="w-12 h-12 text-[#C6A66B] mx-auto" />
          <h1 className="font-section-heading text-white">حجوزاتي</h1>
          <p className="font-body font-semibold text-[#F5F1E9]">يرجى تسجيل الدخول لعرض حجوزاتك</p>
          <p className="font-body text-[#9A9A96]">
            يمكنك تسجيل الدخول باستخدام حساب جوجل الخاص بك لمتابعة حالة طلبات الحجز وعروض الأسعار بدقة، أو إنشاء حجز جديد مباشرة.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="flex-1 min-h-[44px] bg-[#C6A66B] hover:bg-[#d2b376] text-[#171717] font-bold px-5 py-2.5 rounded-xl text-sm transition-colors"
            >
              تسجيل الدخول بحساب جوجل
            </button>
            <button
              type="button"
              onClick={onOpenBooking}
              className="flex-1 min-h-[44px] bg-[#171717] border border-[#C6A66B]/30 text-white hover:border-[#C6A66B] px-5 py-2.5 rounded-xl text-sm transition-colors"
            >
              طلب حجز جديد
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#171717] text-[#F5F1E9] py-8 sm:py-12 px-5 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#C6A66B]/20 pb-5">
          <div>
            <h1 className="font-page-title text-white">سجل الحجوزات ومتابعة التنفيذ</h1>
            <p className="font-body text-[#9A9A96] mt-1">تتبع حالة طلبات النقل الخاصة بك وتفاصيل الأسعار المؤكدة هاتفياً.</p>
          </div>
          <button
            type="button"
            onClick={onOpenBooking}
            className="min-h-[44px] bg-gradient-to-r from-[#C6A66B] to-[#B08E4F] hover:from-[#d2b376] text-[#171717] font-bold px-5 py-2.5 rounded-xl shadow-lg text-sm self-start sm:self-auto whitespace-nowrap"
          >
            + طلب حجز جديد
          </button>
        </div>

        {user.isAnonymous && (
          <div className="bg-[#222222] border border-[#C6A66B]/35 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Link2 className="w-5 h-5 text-[#C6A66B] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-white">أنت تتصفح حجوزات جلسة الضيف الحالية</p>
                  <p className="font-sub text-[#9A9A96] mt-0.5">
                    اربط هذه الجلسة بحساب جوجل للاحتفاظ بحجوزاتك الحالية ومتابعتها لاحقاً من أي جهاز.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={linkingAccount}
                onClick={handleLinkGoogleAccount}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#C6A66B] hover:bg-[#d2b376] text-[#171717] font-bold text-xs sm:text-sm whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {linkingAccount ? 'جاري الربط...' : 'ربط الحجوزات بحساب جوجل'}
              </button>
            </div>

            {accountConflict && (
              <div className="bg-[#171717] border border-amber-500/40 rounded-xl p-3.5 text-xs space-y-2.5">
                <p className="text-amber-200 leading-relaxed">
                  حساب جوجل المختار مسجل مسبقاً كحساب مستقل، ولا يمكن دمجه مع جلسة الضيف الحالية. يمكنك الانتقال إلى حسابك المسجل أو الاستمرار في جلسة الضيف الحالية للحفاظ على عرض هذه الطلبات.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleSwitchToExistingGoogle}
                    className="px-3.5 py-1.5 rounded-lg bg-[#C6A66B] text-[#171717] font-bold"
                  >
                    الانتقال لحساب جوجل المسجل
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountConflict(false)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#222222] border border-[#C6A66B]/25 text-[#9A9A96]"
                  >
                    البقاء في الجلسة الحالية
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-2xl p-4 font-sub border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-300'
            }`}
          >
            {feedback.message}
          </div>
        )}

        {offlineNotice && (
          <div className="bg-[#222222] border border-[#C6A66B]/30 rounded-2xl p-4 flex items-center gap-3 text-sm text-[#C6A66B]">
            <WifiOff className="w-5 h-5 shrink-0" />
            <span className="font-sub">يتم عرض البيانات المحفوظة محلياً نظراً لعدم توفر اتصال مباشر بالخادم حالياً.</span>
          </div>
        )}

        {loading ? (
          <div className="text-center py-20 font-body text-[#9A9A96]">جاري تحميل الحجوزات...</div>
        ) : queryTimedOut ? (
          <div role="alert" className="bg-[#222222] border border-amber-500/30 rounded-3xl p-8 sm:p-12 text-center space-y-4">
            <WifiOff className="w-12 h-12 text-amber-300 mx-auto" />
            <h3 className="font-section-heading text-white">لم يصل رد من خدمة الحجوزات</h3>
            <p className="font-body text-[#9A9A96] max-w-lg mx-auto">لم نتمكن من التحقق من سجل حجوزاتك خلال المهلة المحددة. هذا لا يعني أنه لا توجد حجوزات؛ حاول إعادة الاتصال.</p>
            <button type="button" onClick={() => { setQueryTimedOut(false); setLoading(true); setRetryNonce((value) => value + 1); }} className="min-h-[44px] bg-[#C6A66B] hover:bg-[#d2b376] text-[#171717] font-bold px-6 py-3 rounded-xl">إعادة المحاولة</button>
          </div>
        ) : queryError ? (
          <div role="alert" className="bg-[#222222] border border-red-500/30 rounded-3xl p-8 sm:p-12 text-center space-y-4">
            <AlertCircle className="w-12 h-12 text-red-300 mx-auto" />
            <h3 className="font-section-heading text-white">تعذر تحميل سجل الحجوزات</h3>
            <p className="font-body text-[#9A9A96] max-w-lg mx-auto">حدث خطأ أثناء قراءة بيانات الحجوزات. لم نتمكن من التحقق من وجود طلبات سابقة؛ حاول مرة أخرى.</p>
            <button type="button" onClick={() => { setQueryError(false); setLoading(true); setRetryNonce((value) => value + 1); }} className="min-h-[44px] bg-[#C6A66B] hover:bg-[#d2b376] text-[#171717] font-bold px-6 py-3 rounded-xl">إعادة المحاولة</button>
          </div>
        ) : bookings.length === 0 ? (
          <div className="bg-[#222222] border border-[#C6A66B]/20 rounded-3xl p-10 sm:p-14 text-center space-y-4 shadow-2xl">
            <Calendar className="w-14 h-14 text-[#C6A66B]/60 mx-auto" />
            <h3 className="font-section-heading text-white">لا توجد حجوزات سابقة</h3>
            <p className="font-body text-[#9A9A96] max-w-md mx-auto">
              لم تقم بتقديم أي طلبات حجز بعد. ابدأ الآن باختيار خدمتك المفضلة وتقديم طلب الحجز الخاص بك.
            </p>
            <button
              onClick={onOpenBooking}
              className="bg-[#C6A66B] hover:bg-[#d2b376] text-[#171717] font-bold px-7 py-3 rounded-xl text-sm transition-colors"
            >
              احجز رحلتك الأولى
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {bookings.map((booking) => {
              const canCancel = CANCELLABLE_STATUSES.includes(booking.status) && booking.assignmentStatus === 'unassigned';
              return (
                <div
                  key={booking.id}
                  className="bg-[#222222] border border-[#C6A66B]/20 hover:border-[#C6A66B]/50 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#C6A66B]/20 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-label text-[#9A9A96] font-mono">رقم الطلب: #{booking.id.slice(0, 8)}</span>
                        {booking.hasReturnTrip && (
                          <span className="text-xs bg-[#C9A96B]/15 text-[#C9A96B] border border-[#C9A96B]/30 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                            <ArrowLeftRight className="w-3 h-3" />
                            ذهاب وعودة (تسعير منفصل)
                          </span>
                        )}
                        {booking.requiresCapacityReview && (
                          <span className="text-xs bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-md">
                            يتطلب مراجعة السعة وتأكيد المركبة
                          </span>
                        )}
                      </div>
                      <h3 className="font-card-heading text-white">{booking.serviceCategoryLabel || booking.serviceName}</h3>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {getStatusBadge(booking.status)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                    <div className="space-y-3">
                      <div className="flex items-start gap-2.5 text-[#F5F1E9]/90">
                        <MapPin className="w-4 h-4 text-[#C6A66B] shrink-0 mt-1" />
                        <div>
                          <span className="font-label text-[#9A9A96] block">نقطة الانطلاق (الذهاب):</span>
                          <span className="font-medium text-white">{booking.pickupLocation}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 text-[#F5F1E9]/90">
                        <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                        <div>
                          <span className="font-label text-[#9A9A96] block">وجهة الوصول (الذهاب):</span>
                          <span className="font-medium text-white">{booking.dropoffLocation}</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-start gap-2.5 text-[#F5F1E9]/90">
                        <Calendar className="w-4 h-4 text-[#C6A66B] shrink-0 mt-1" />
                        <div>
                          <span className="font-label text-[#9A9A96] block">موعد رحلة الذهاب:</span>
                          <span className="font-medium text-white" dir="ltr">{booking.pickupDateTime.replace('T', ' ')}</span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 text-[#F5F1E9]/90">
                        <Phone className="w-4 h-4 text-[#C6A66B] shrink-0 mt-1" />
                        <div>
                          <span className="font-label text-[#9A9A96] block">رقم الهاتف المحمول:</span>
                          <span className="font-medium text-white" dir="ltr">{booking.customerPhone}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#171717] p-4 sm:p-5 rounded-xl border border-[#C6A66B]/20 space-y-2.5 flex flex-col justify-center">
                      {booking.hasReturnTrip && (
                        <>
                          <div className="flex justify-between font-sub text-xs">
                            <span className="text-[#9A9A96]">سعر الذهاب:</span>
                            <span className="text-[#F6F5F1] font-semibold tabular-nums">
                              {(booking.outboundPricingType || booking.pricingType) === 'fixed' && typeof (booking.outboundPrice ?? booking.estimatedPrice) === 'number' && (booking.outboundPrice ?? booking.estimatedPrice)! > 0
                                ? formatEgp(booking.outboundPrice ?? booking.estimatedPrice)
                                : 'عرض سعر خاص'}
                            </span>
                          </div>
                          <div className="flex justify-between font-sub text-xs">
                            <span className="text-[#9A9A96]">سعر العودة:</span>
                            <span className="text-[#F6F5F1] font-semibold tabular-nums">
                              {booking.returnPricingType === 'fixed' && typeof (booking.returnPrice ?? booking.returnEstimatedPrice) === 'number' && (booking.returnPrice ?? booking.returnEstimatedPrice)! > 0
                                ? formatEgp(booking.returnPrice ?? booking.returnEstimatedPrice)
                                : 'عرض سعر خاص'}
                            </span>
                          </div>
                        </>
                      )}

                      <div className="flex justify-between font-sub">
                        <span className="text-[#9A9A96]">{booking.hasReturnTrip ? 'إجمالي المبدئي:' : 'قيمة الرحلة:'}</span>
                        {booking.pricingType === 'quote_required' || booking.estimatedPrice === 0 ? (
                          <span className="font-semibold text-[#C6A66B]">عرض سعر خاص</span>
                        ) : (
                          <span className="font-bold text-[#F6F5F1] tabular-nums">{formatEgp(booking.estimatedPrice)}</span>
                        )}
                      </div>
                      {booking.finalAgreedPrice !== undefined && (
                        <div className="flex justify-between text-sm pt-2.5 border-t border-[#C6A66B]/20">
                          <span className="text-[#C6A66B] font-bold">السعر النهائي المؤكد:</span>
                          <span className="font-bold text-[#C6A66B] tabular-nums">{formatEgp(booking.finalAgreedPrice)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-sub pt-1">
                        <span className="text-[#9A9A96]">حالة الدفع:</span>
                        <span className="text-[#C6A66B] font-medium">
                          {booking.paymentStatus === 'cash_collected' ? 'تم الدفع' : 'نقداً عند الركوب'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {booking.hasReturnTrip && (
                    <div className="bg-[#171717]/80 border border-[#C6A66B]/20 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-[#9A9A96] block mb-0.5">انطلاق العودة:</span>
                        <span className="text-white font-medium">{booking.returnPickupLocation || booking.dropoffLocation}</span>
                      </div>
                      <div>
                        <span className="text-[#9A9A96] block mb-0.5">وجهة العودة:</span>
                        <span className="text-white font-medium">{booking.returnDropoffLocation || booking.pickupLocation}</span>
                      </div>
                      <div>
                        <span className="text-[#9A9A96] block mb-0.5">موعد العودة / الفئة:</span>
                        <span className="text-[#C9A96B] font-medium" dir="ltr">
                          {booking.returnPickupDateTime ? booking.returnPickupDateTime.replace('T', ' ') : 'غير محدد'}
                        </span>
                        {booking.returnServiceCategoryLabel && (
                          <span className="block text-[#B7B7B7] mt-0.5">{booking.returnServiceCategoryLabel}</span>
                        )}
                      </div>
                    </div>
                  )}

                  {(booking.airline || booking.flightNumber || (booking.hasReturnTrip && (booking.returnAirline || booking.returnFlightNumber))) && (
                    <section aria-label="بيانات رحلات الطيران" className="bg-[#171717]/80 border border-[#C6A66B]/25 rounded-2xl p-4 sm:p-5 space-y-4">
                      <h4 className="text-sm font-bold text-[#C6A66B]">بيانات الطيران المرتبطة بالحجز</h4>
                      {(booking.airline || booking.flightNumber) && (
                        <div className="space-y-2">
                          <p className="text-xs font-bold text-white">رحلة الذهاب</p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            {booking.airline && <div><span className="text-[#9A9A96] block mb-1">شركة الطيران</span><span className="text-white font-medium">{booking.airline}</span></div>}
                            {booking.flightNumber && <div><span className="text-[#9A9A96] block mb-1">رقم الرحلة</span><span className="text-white font-medium" dir="ltr">{booking.flightNumber}</span></div>}
                          </div>
                        </div>
                      )}
                      {booking.hasReturnTrip && (booking.returnAirline || booking.returnFlightNumber) && (
                        <div className="space-y-2 border-t border-white/10 pt-3">
                          <p className="text-xs font-bold text-white">رحلة العودة</p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                            {booking.returnAirline && <div><span className="text-[#9A9A96] block mb-1">شركة الطيران</span><span className="text-white font-medium">{booking.returnAirline}</span></div>}
                            {booking.returnFlightNumber && <div><span className="text-[#9A9A96] block mb-1">رقم الرحلة</span><span className="text-white font-medium" dir="ltr">{booking.returnFlightNumber}</span></div>}
                          </div>
                        </div>
                      )}
                    </section>
                  )}

                  {booking.priceNotes && (
                    <div className="bg-[#C6A66B]/10 border border-[#C6A66B]/30 p-4 rounded-2xl font-sub text-[#C6A66B]">
                      <span className="font-bold block mb-1">ملاحظات الإدارة / السعر:</span>
                      <p>{booking.priceNotes}</p>
                    </div>
                  )}

                  {canCancel && (
                    <div className="pt-2 border-t border-[#C6A66B]/15 flex flex-wrap items-center justify-end gap-2.5">
                      {confirmCancelId === booking.id ? (
                        <>
                          <span className="text-xs text-amber-300">هل تؤكد رغبتك في إلغاء هذا الطلب؟</span>
                          <button
                            type="button"
                            disabled={cancellingId === booking.id}
                            onClick={() => handleCancelBooking(booking)}
                            className="px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 text-xs font-bold disabled:opacity-60"
                          >
                            {cancellingId === booking.id ? 'جاري الإلغاء...' : 'تأكيد إلغاء الحجز'}
                          </button>
                          <button
                            type="button"
                            disabled={cancellingId === booking.id}
                            onClick={() => setConfirmCancelId(null)}
                            className="px-4 py-2 rounded-xl bg-[#171717] border border-[#C6A66B]/25 text-[#9A9A96] text-xs"
                          >
                            تراجع
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171717] hover:bg-red-500/10 border border-red-500/30 text-red-300 text-xs font-semibold transition-colors"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>إلغاء الحجز</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
};
