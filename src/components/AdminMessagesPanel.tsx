import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Mail,
  RefreshCw,
  Send,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { auth } from '../lib/firebaseAuth';
import { collection, db, doc, isOfflineOrNetworkError, onSnapshot, setDoc, updateDoc } from '../lib/firebaseFirestore';
import {
  dispatchAdminNotificationCampaign,
  formatNotificationDateTime,
  NOTIFICATION_TYPE_LABELS_AR,
  validateNotificationDraft,
} from '../lib/notifications';
import type {
  Booking,
  CampaignDelivery,
  NotificationCampaign,
  NotificationCategory,
  NotificationRouteTarget,
  NotificationType,
} from '../types';

type CustomerRecipient = {
  id: string;
  displayName?: string;
  phone?: string;
  email?: string;
  source: 'profile' | 'booking';
};
type TargetAudienceMode = 'single_user' | 'group' | 'all_users';

interface AdminMessagesPanelProps {
  canSendMessages: boolean;
  canReadRecipients: boolean;
  customerBookings: Booking[];
}

const inputClass =
  'min-h-11 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#C9A96B]';

const SCOPE_LABELS_AR: Record<TargetAudienceMode, string> = {
  single_user: 'مستخدم محدد',
  group: 'مجموعة محددة',
  all_users: 'جميع المستخدمين',
};

export const AdminMessagesPanel: React.FC<AdminMessagesPanelProps> = ({
  canSendMessages,
  canReadRecipients,
  customerBookings,
}) => {
  const [customers, setCustomers] = useState<CustomerRecipient[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [search, setSearch] = useState('');
  const [targetScope, setTargetScope] = useState<TargetAudienceMode>('group');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [notificationType, setNotificationType] = useState<NotificationType>('admin_message');
  const [category, setCategory] = useState<NotificationCategory>('general');
  const [targetRoute, setTargetRoute] = useState<'none' | NotificationRouteTarget>('none');
  const [preview, setPreview] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Retry-safe campaign tracking
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [succeededIds, setSucceededIds] = useState<string[]>([]);
  const [failedIds, setFailedIds] = useState<string[]>([]);

  // Dispatch & Read-Status Log
  const [campaigns, setCampaigns] = useState<NotificationCampaign[]>([]);
  const [scheduledCampaigns, setScheduledCampaigns] = useState<Array<{id:string;title:string;scheduledAt:string;status:string;recipientCount:number;deliveredCount:number;failedCount:number}>>([]);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [expandedCampaignId, setExpandedCampaignId] = useState<string | null>(null);
  const [deliveries, setDeliveries] = useState<CampaignDelivery[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);

  useEffect(() => {
    if (!canReadRecipients) {
      setCustomers([]);
      setLoadingCustomers(false);
      return;
    }
    setLoadingCustomers(true);
    return onSnapshot(
      collection(db, 'customers'),
      (snapshot) => {
        const rows = snapshot.docs.map(
          (item) => ({ ...item.data(), id: item.id, source: 'profile' }) as CustomerRecipient
        );
        rows.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'ar'));
        setCustomers(rows);
        setLoadingCustomers(false);
      },
      () => {
        setFeedback('تعذر تحميل دليل العملاء. تحقق من منح صلاحية قراءة الأعضاء.');
        setLoadingCustomers(false);
      }
    );
  }, [canReadRecipients]);

  useEffect(() => {
    if (!canSendMessages) {
      setScheduledCampaigns([]);
      return;
    }
    return onSnapshot(
      collection(db, 'scheduledNotificationCampaigns'),
      (snapshot) => {
        const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as {
          id:string; title:string; scheduledAt:string; status:string;
          recipientCount:number; deliveredCount:number; failedCount:number;
        }));
        rows.sort((a,b) => Date.parse(a.scheduledAt)-Date.parse(b.scheduledAt));
        setScheduledCampaigns(rows);
      },
      () => setFeedback('تعذر تحميل قائمة الرسائل المجدولة.')
    );
  }, [canSendMessages]);

  const cancelScheduledCampaign = async (campaignId: string) => {
    try {
      await updateDoc(doc(db, 'scheduledNotificationCampaigns', campaignId), {
        status: 'cancelled',
        updatedAt: new Date().toISOString(),
      });
      setFeedback('تم إلغاء جدولة الرسالة.');
    } catch {
      setFeedback('تعذر إلغاء الجدولة. تحقق من الصلاحيات أو حالة الاتصال.');
    }
  };

  useEffect(() => {
    if (!canSendMessages) {
      setCampaignsLoading(false);
      return;
    }
    setCampaignsLoading(true);
    return onSnapshot(
      collection(db, 'notificationCampaigns'),
      (snapshot) => {
        const rows = snapshot.docs.map(
          (item) => ({ ...item.data(), id: item.id }) as NotificationCampaign
        );
        rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setCampaigns(rows);
        setCampaignsLoading(false);
      },
      (err) => {
        setCampaignsLoading(false);
        if (!isOfflineOrNetworkError(err)) {
          setFeedback('تعذر تحميل سجل الإشعارات المرسلة.');
        }
      }
    );
  }, [canSendMessages]);

  useEffect(() => {
    if (!expandedCampaignId || !canSendMessages) {
      setDeliveries([]);
      return;
    }
    setDeliveriesLoading(true);
    return onSnapshot(
      collection(db, 'notificationCampaigns', expandedCampaignId, 'deliveries'),
      (snapshot) => {
        const rows = snapshot.docs.map((item) => item.data() as CampaignDelivery);
        rows.sort((a, b) => {
          if (a.isRead !== b.isRead) return a.isRead ? -1 : 1;
          return (a.recipientName || '').localeCompare(b.recipientName || '', 'ar');
        });
        setDeliveries(rows);
        setDeliveriesLoading(false);
      },
      () => {
        setDeliveriesLoading(false);
      }
    );
  }, [expandedCampaignId, canSendMessages]);

  const allRecipients = useMemo(() => {
    const byUid = new Map<string, CustomerRecipient>();
    customers.forEach((customer) => byUid.set(customer.id, customer));
    [...customerBookings].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).forEach((booking) => {
      if (!booking.customerId) return;
      const existing = byUid.get(booking.customerId);
      if (existing) {
        byUid.set(booking.customerId, {
          ...existing,
          displayName: existing.displayName || booking.customerName || 'عميل الوكيل',
          phone: existing.phone || booking.customerPhone || '',
          email: existing.email || booking.customerEmail || '',
        });
      } else {
        byUid.set(booking.customerId, {
          id: booking.customerId,
          displayName: booking.customerName || 'عميل من حجز سابق',
          phone: booking.customerPhone || '',
          email: booking.customerEmail || '',
          source: 'booking',
        });
      }
    });
    return Array.from(byUid.values()).sort((a, b) =>
      (a.displayName || '').localeCompare(b.displayName || '', 'ar')
    );
  }, [customers, customerBookings]);

  const filteredCustomers = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    if (!needle) return allRecipients;
    return allRecipients.filter((customer) =>
      [customer.displayName, customer.phone, customer.email, customer.id].some((value) =>
        String(value || '').toLocaleLowerCase().includes(needle)
      )
    );
  }, [allRecipients, search]);

  const effectiveRecipients = useMemo(() => {
    if (targetScope === 'all_users') return allRecipients;
    const selectedSet = new Set(selectedIds);
    return allRecipients.filter((c) => selectedSet.has(c.id));
  }, [targetScope, allRecipients, selectedIds]);

  const executeSchedule = async () => {
    const validation = validateNotificationDraft({ title, body, recipientIds: effectiveRecipients.map((r) => r.id) });
    const timestamp = new Date(scheduledAt).getTime();
    if (!canSendMessages || !canReadRecipients || !auth.currentUser?.uid || !validation.valid) {
      setFeedback(validation.reason || 'أكمل البيانات المطلوبة وحدد المستلمين.');
      return;
    }
    if (!scheduledAt || !Number.isFinite(timestamp) || timestamp < Date.now() + 60_000) {
      setFeedback('اختر موعدًا مستقبليًا بعد دقيقة واحدة على الأقل.');
      return;
    }
    setScheduling(true);
    setFeedback('');
    try {
      const campaignId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().replace(/-/g, '')
        : `scheduled-${Date.now()}`;
      const now = new Date().toISOString();
      await setDoc(doc(db, 'scheduledNotificationCampaigns', campaignId), {
        id: campaignId,
        title: title.trim().slice(0, 120),
        body: body.trim().slice(0, 2000),
        category,
        type: notificationType,
        targetScope,
        ...(targetRoute !== 'none' ? { targetRoute } : {}),
        senderUid: auth.currentUser.uid,
        senderEmail: auth.currentUser.email || '',
        recipients: effectiveRecipients.map((recipient) => ({
          id: recipient.id,
          displayName: (recipient.displayName || 'عميل الوكيل').slice(0, 120),
        })),
        recipientCount: effectiveRecipients.length,
        deliveredCount: 0,
        failedCount: 0,
        scheduledAt: new Date(timestamp).toISOString(),
        status: 'scheduled',
        createdAt: now,
        updatedAt: now,
      });
      setFeedback(`تم حفظ الحملة وجدولة إرسالها في ${new Date(timestamp).toLocaleString('ar-EG')}.`);
      setScheduledAt('');
      setSelectedIds([]);
      setTitle('');
      setBody('');
      setPreview(false);
    } catch (error) {
      setFeedback(isOfflineOrNetworkError(error) ? 'تعذر حفظ الجدولة بسبب انقطاع الاتصال.' : 'تعذر حفظ الحملة المجدولة. راجع صلاحية جدولة الرسائل.');
    } finally {
      setScheduling(false);
    }
  };

  const handleModeChange = (mode: TargetAudienceMode) => {
    setTargetScope(mode);
    setConfirmOpen(false);
    setActiveCampaignId(null);
    setSucceededIds([]);
    setFailedIds([]);
    if (mode === 'single_user' && selectedIds.length > 1) {
      setSelectedIds(selectedIds.slice(0, 1));
    }
  };

  const handleTypeChange = (nextType: NotificationType) => {
    setNotificationType(nextType);
    if (nextType === 'booking_status' || nextType === 'assignment_confirmed') {
      setCategory('booking');
      setTargetRoute('my-bookings');
    } else if (nextType === 'operational_alert') {
      setCategory('service_update');
    } else {
      setCategory('general');
    }
  };

  const toggleRecipient = (id: string) => {
    setActiveCampaignId(null);
    setSucceededIds([]);
    setFailedIds([]);
    if (targetScope === 'single_user') {
      setSelectedIds([id]);
      return;
    }
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const toggleAllFiltered = () => {
    if (targetScope !== 'group') return;
    const filteredIds = filteredCustomers.map((customer) => customer.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) =>
      allSelected
        ? current.filter((id) => !filteredIds.includes(id))
        : Array.from(new Set([...current, ...filteredIds]))
    );
  };

  const executeDispatch = async (retryOnlyFailed = false) => {
    const recipientIds = effectiveRecipients.map((r) => r.id);
    const validation = validateNotificationDraft({ title, body, recipientIds });
    if (!canSendMessages || !canReadRecipients || !auth.currentUser?.uid || !validation.valid) {
      setFeedback(validation.reason || 'أكمل البيانات المطلوبة وحدد المستلمين.');
      return;
    }

    setSending(true);
    setConfirmOpen(false);
    setFeedback('');

    try {
      const result = await dispatchAdminNotificationCampaign({
        campaignId: retryOnlyFailed ? activeCampaignId || undefined : undefined,
        title,
        body,
        category,
        type: notificationType,
        targetScope,
        targetRoute: targetRoute === 'none' ? undefined : targetRoute,
        recipients: effectiveRecipients,
        senderUid: auth.currentUser.uid,
        senderEmail: auth.currentUser.email || '',
        existingSucceededIds: retryOnlyFailed ? succeededIds : [],
      });

      setActiveCampaignId(result.campaignId);
      setSucceededIds(result.deliveredIds);
      setFailedIds(result.failedIds);
      setExpandedCampaignId(result.campaignId);

      if (result.failedIds.length === 0) {
        setFeedback(
          `تم إرسال الإشعار بنجاح إلى ${result.deliveredIds.length} حساب.${
            result.auditSaved ? ' وتم تسجيل العملية في سجل التدقيق.' : ''
          }`
        );
        setSelectedIds([]);
        setTitle('');
        setBody('');
        setPreview(false);
        setActiveCampaignId(null);
        setSucceededIds([]);
        setFailedIds([]);
      } else {
        setFeedback(
          `تم الإرسال إلى ${result.deliveredIds.length} حساب، وتعذر الوصول إلى ${result.failedIds.length} حساب. يمكنك إعادة المحاولة للفاشل فقط دون تكرار.`
        );
      }
    } catch {
      setFeedback('تعذر إرسال الإشعار حاليًا. تحقق من الاتصال وصلاحيات الحساب.');
    } finally {
      setSending(false);
    }
  };

  if (!canSendMessages) {
    return (
      <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-5 text-sm text-rose-200">
        لا تملك صلاحية إرسال الإشعارات والرسائل.
      </div>
    );
  }

  return (
    <section className="space-y-6" dir="rtl">
      {/* Compose & Target Audience Panel */}
      <div className="rounded-3xl border border-[#C9A96B]/20 bg-[#242424] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#DFC89B]">
            <Bell size={19} />
            <h2 className="font-semibold text-white">مركز الإشعارات والرسائل المرتبط بالحسابات</h2>
          </div>
          <span className="rounded-full border border-[#C9A96B]/30 bg-[#C9A96B]/10 px-3 py-1 text-[11px] text-[#DFC89B]">
            تصل فوريًا داخل الحساب (onSnapshot) دون تسجيل أجهزة
          </span>
        </div>
        <p className="mt-2 text-xs leading-6 text-[#9A9A96]">
          يمكنك توجيه إشعار لحساب محدد أو مجموعة أو لكل العملاء. ويشمل الدليل الحسابات المسجلة وسجلات الحجوزات السابقة حتى لا يغيب عميل لم يُنشئ ملفًا شخصيًا.
        </p>

        {!canReadRecipients ? (
          <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm text-amber-100">
            للبحث عن الحسابات المستهدفة أو اختيار مجموعة مستخدمين، يجب أن يمنحك المدير الأعلى صلاحية قراءة الأعضاء (members.read) بالإضافة إلى messages.send.
          </div>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            {/* Target Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Users size={16} className="text-[#DFC89B]" />
                  <span>تحديد المستهدفين</span>
                </h3>
                <span className="text-xs text-[#DFC89B] font-semibold tabular-nums">
                  {effectiveRecipients.length} حساب مستهدف
                </span>
              </div>

              {/* Scope Modes */}
              <div className="grid grid-cols-3 gap-2">
                {(['single_user', 'group', 'all_users'] as TargetAudienceMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleModeChange(mode)}
                    className={`min-h-10 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                      targetScope === mode
                        ? 'border-[#C9A96B] bg-[#C9A96B] text-[#171717]'
                        : 'border-white/10 bg-[#171717] text-[#B7B7B7] hover:text-white'
                    }`}
                  >
                    {SCOPE_LABELS_AR[mode]}
                  </button>
                ))}
              </div>

              {targetScope === 'all_users' ? (
                <div className="rounded-2xl border border-[#C9A96B]/30 bg-[#171717] p-5 text-center space-y-2">
                  <UserCheck className="mx-auto text-[#C9A96B]" size={26} />
                  <p className="text-sm font-semibold text-white">
                    سيتم الإرسال إلى جميع حسابات العملاء والعملاء السابقين ({allRecipients.length} مستلم)
                  </p>
                  <p className="text-xs text-[#9A9A96]">
                    يصل الإشعار مباشرةً إلى حساب كل عميل مسجل، ويُحدّث عداد القراءة فور فتحه.
                  </p>
                </div>
              ) : (
                <>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو الهاتف أو البريد أو UID"
                    className={inputClass}
                  />
                  {targetScope === 'group' && (
                    <button
                      type="button"
                      onClick={toggleAllFiltered}
                      disabled={!filteredCustomers.length}
                      className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#C9A96B]/25 px-3 text-xs text-[#DFC89B] disabled:opacity-40"
                    >
                      <CheckSquare size={14} /> تحديد / إلغاء نتائج البحث
                    </button>
                  )}
                  <div className="max-h-[340px] space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-[#171717] p-3">
                    {loadingCustomers ? (
                      <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#9A9A96]">
                        <RefreshCw size={15} className="animate-spin" /> جارٍ تحميل دليل العملاء...
                      </div>
                    ) : filteredCustomers.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[#9A9A96]">
                        لا توجد نتائج مطابقة.
                      </p>
                    ) : (
                      filteredCustomers.map((customer) => (
                        <label
                          key={customer.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                            selectedIds.includes(customer.id)
                              ? 'border-[#C9A96B]/45 bg-[#C9A96B]/[.08]'
                              : 'border-white/5 hover:bg-white/[.04]'
                          }`}
                        >
                          <input
                            type={targetScope === 'single_user' ? 'radio' : 'checkbox'}
                            name="recipient-selector"
                            checked={selectedIds.includes(customer.id)}
                            onChange={() => toggleRecipient(customer.id)}
                            className="mt-1 accent-[#C9A96B]"
                          />
                          <span className="min-w-0 flex-1">
                            <b className="block truncate text-sm text-white">
                              {customer.displayName || 'عميل مسجل'}
                            </b>
                            <span className="mt-1 block text-xs text-[#DFC89B]" dir="ltr">
                              {customer.phone || '—'}
                            </span>
                            <span
                              className="mt-1 block truncate text-[10px] text-[#9A9A96]"
                              dir="ltr"
                            >
                              {customer.email || customer.id}
                            </span>
                            {customer.source === 'booking' && (
                              <span className="mt-1 inline-block rounded-full border border-amber-300/20 bg-amber-300/5 px-2 py-0.5 text-[10px] text-amber-100">
                                من سجل الحجوزات السابقة
                              </span>
                            )}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Notification Composer */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-white">صياغة الإشعار</h3>
              <label className="block text-xs text-[#B7B7B7]">
                عنوان الإشعار
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                  placeholder="عنوان واضح ومباشر"
                  className={inputClass + ' mt-2'}
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-[#B7B7B7]">
                  نوع الإشعار
                  <select
                    value={notificationType}
                    onChange={(e) => handleTypeChange(e.target.value as NotificationType)}
                    className={inputClass + ' mt-2'}
                  >
                    <option value="admin_message">رسالة من الإدارة</option>
                    <option value="operational_alert">تنبيه تشغيلي</option>
                    <option value="booking_status">تحديث مرتبط بالحجوزات</option>
                  </select>
                </label>

                <label className="block text-xs text-[#B7B7B7]">
                  التصنيف
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                    className={inputClass + ' mt-2'}
                  >
                    <option value="general">رسالة عامة</option>
                    <option value="booking">تحديث حجز</option>
                    <option value="offer">عرض خاص</option>
                    <option value="service_update">تحديث خدمة</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs text-[#B7B7B7]">
                وجهة الانتقال عند فتح الإشعار
                <select
                  value={targetRoute}
                  onChange={(e) =>
                    setTargetRoute(e.target.value as 'none' | NotificationRouteTarget)
                  }
                  className={inputClass + ' mt-2'}
                >
                  <option value="none">بدون انتقال تلقائي (عرض النص فقط)</option>
                  <option value="my-bookings">الانتقال إلى سجل الحجوزات</option>
                  <option value="profile">الانتقال إلى مساحتي الشخصية</option>
                </select>
              </label>

              <label className="block text-xs text-[#B7B7B7]">
                محتوى الإشعار
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={2000}
                  rows={6}
                  placeholder="اكتب محتوى الإشعار الذي سيصل داخل حساب المستخدم..."
                  className="mt-2 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] p-3 text-sm text-white outline-none focus:border-[#C9A96B]"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreview((value) => !value)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C9A96B]/25 px-4 text-xs text-[#DFC89B]"
                >
                  <Eye size={15} />
                  {preview ? 'إخفاء المعاينة' : 'معاينة الإشعار'}
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs text-[#DFC89B]">موعد الإرسال
                    <input
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="mt-1 block min-h-10 rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-xs text-white"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={scheduling || sending || !effectiveRecipients.length || !title.trim() || !body.trim() || !scheduledAt}
                    onClick={() => void executeSchedule()}
                    className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C9A96B]/45 px-4 text-xs font-bold text-[#DFC89B] disabled:opacity-40"
                  >
                    <Clock size={15} />
                    {scheduling ? 'جارٍ حفظ الجدولة...' : 'جدولة الإرسال'}
                  </button>
                </div>

                {failedIds.length > 0 && activeCampaignId ? (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void executeDispatch(true)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-bold text-[#171717] disabled:opacity-40"
                  >
                    <RefreshCw size={15} />
                    {sending
                      ? 'جارٍ إعادة الإرسال...'
                      : `إعادة الإرسال للفاشل فقط (${failedIds.length})`}
                  </button>
                ) : !confirmOpen ? (
                  <button
                    type="button"
                    disabled={
                      sending || !effectiveRecipients.length || !title.trim() || !body.trim()
                    }
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#C9A96B] px-5 text-xs font-bold text-[#171717] disabled:opacity-40"
                  >
                    <Send size={15} />
                    <span>إرسال الإشعار ({effectiveRecipients.length})</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#C9A96B]/40 bg-[#171717] px-3 py-1.5">
                    <span className="text-xs text-[#DFC89B]">
                      تأكيد الإرسال لـ {effectiveRecipients.length} حساب؟
                    </span>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void executeDispatch(false)}
                      className="rounded-lg bg-[#C9A96B] px-3 py-1.5 text-xs font-bold text-[#171717] disabled:opacity-50"
                    >
                      {sending ? 'جارٍ الإرسال...' : 'تأكيد الآن'}
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => setConfirmOpen(false)}
                      className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#B7B7B7]"
                    >
                      إلغاء
                    </button>
                  </div>
                )}
              </div>

              {preview && (
                <div className="rounded-2xl border border-[#C9A96B]/25 bg-[#171717] p-4">
                  <p className="text-[10px] text-[#C9A96B]">
                    معاينة · {NOTIFICATION_TYPE_LABELS_AR[notificationType]} ·{' '}
                    {effectiveRecipients.length} مستلم
                  </p>
                  <h4 className="mt-2 font-semibold text-white">
                    {title || 'عنوان الإشعار'}
                  </h4>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#D5D2C9]">
                    {body || 'محتوى الإشعار سيظهر هنا.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {feedback && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-[#C9A96B]/20 bg-[#171717] p-3 text-xs text-[#DFC89B]"
          >
            {feedback}
          </p>
        )}
      </div>

      {/* Scheduled campaigns */}
      <div className="rounded-3xl border border-[#C9A96B]/20 bg-[#242424] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#DFC89B]">
            <Clock size={18} />
            <h3 className="font-semibold text-white">الرسائل المجدولة</h3>
          </div>
          <span className="text-xs text-[#9A9A96]">{scheduledCampaigns.filter((item) => item.status === 'scheduled').length} بانتظار الإرسال</span>
        </div>
        {scheduledCampaigns.length === 0 ? (
          <p className="py-7 text-center text-xs text-[#9A9A96]">لا توجد رسائل مجدولة حاليًا.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {scheduledCampaigns.map((item) => (
              <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#171717] p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-[11px] text-[#9A9A96]">
                    {formatNotificationDateTime(item.scheduledAt)} · {item.recipientCount} مستلم
                  </p>
                  <p className="mt-1 text-[10px] text-[#DFC89B]">
                    {item.status === 'scheduled' ? 'بانتظار موعد الإرسال' : item.status === 'sent' ? 'تم الإرسال' : item.status === 'cancelled' ? 'تم الإلغاء' : item.status}
                  </p>
                </div>
                {item.status === 'scheduled' && (
                  <button type="button" onClick={() => void cancelScheduledCampaign(item.id)} className="rounded-lg border border-rose-400/30 px-3 py-2 text-[11px] text-rose-300 hover:bg-rose-400/10">
                    إلغاء الجدولة
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Dispatch & Read-Status Log */}
      <div className="rounded-3xl border border-[#C9A96B]/20 bg-[#242424] p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#DFC89B]">
            <Mail size={18} />
            <h3 className="font-semibold text-white">سجل الإرسال والفتح والقراءة</h3>
          </div>
          <span className="text-xs text-[#9A9A96]">{campaigns.length} حملة مسجلة</span>
        </div>

        {campaignsLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#9A9A96]">
            <RefreshCw size={15} className="animate-spin" /> جارٍ تحميل سجل الإشعارات...
          </div>
        ) : campaigns.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#9A9A96]">
            لا توجد حملات إشعارات مسجلة بعد.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {campaigns.map((campaign) => {
              const isExpanded = expandedCampaignId === campaign.id;
              const readCount = isExpanded ? deliveries.filter((d) => d.status === 'sent' && d.isRead).length : undefined;
              const openedCount = isExpanded ? deliveries.filter((d) => d.status === 'sent' && Boolean(d.openedAt)).length : undefined;

              return (
                <article
                  key={campaign.id}
                  className="rounded-2xl border border-white/10 bg-[#171717] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-[#C9A96B]/25 bg-[#C9A96B]/10 px-2 py-0.5 text-[10px] text-[#DFC89B]">
                          {SCOPE_LABELS_AR[campaign.targetScope] || campaign.targetScope}
                        </span>
                        <span className="text-[10px] text-[#9A9A96]">
                          {NOTIFICATION_TYPE_LABELS_AR[campaign.type] || campaign.type}
                        </span>
                        <span className="text-[10px] text-[#777]">
                          {formatNotificationDateTime(campaign.createdAt)}
                        </span>
                      </div>
                      <h4 className="mt-2 font-semibold text-white">{campaign.title}</h4>
                      <p className="mt-1 line-clamp-2 text-xs text-[#B7B7B7]">{campaign.body}</p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <div className="flex items-center gap-2 text-[11px] tabular-nums">
                        <span className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-emerald-300">
                          حُفظ بالصندوق: {campaign.deliveredCount}/{campaign.recipientCount}
                        </span>
                        {campaign.failedCount > 0 && (
                          <span className="rounded-lg bg-rose-500/10 border border-rose-500/25 px-2.5 py-1 text-rose-300">
                            فشل: {campaign.failedCount}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCampaignId((curr) =>
                            curr === campaign.id ? null : campaign.id
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A96B]/25 px-3 py-1.5 text-[11px] text-[#DFC89B] hover:bg-[#C9A96B]/10"
                      >
                        <span>تفاصيل الاستلام والفتح والقراءة</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 border-t border-white/10 pt-4">
                      {deliveriesLoading ? (
                        <div className="flex items-center justify-center gap-2 py-6 text-xs text-[#9A9A96]">
                          <RefreshCw size={14} className="animate-spin" /> جارٍ تحديث حالة الفتح والقراءة...
                        </div>
                      ) : (
                        <>
                          <div className="mb-3 flex flex-wrap items-center gap-3 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-sky-300">
                              <Eye size={14} />
                              <span>فتحوا الرسالة: {openedCount ?? 0}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-emerald-300">
                              <CheckCircle2 size={14} />
                              <span>تمت القراءة: {readCount ?? 0}</span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 text-[#B7B7B7]">
                              <Clock size={14} />
                              <span>
                                لم يفتحوا: {deliveries.filter((d) => d.status === 'sent' && !d.openedAt).length}
                              </span>
                            </span>
                          </div>
                          {deliveries.length === 0 ? (
                            <p className="text-xs text-[#9A9A96]">لا توجد سجلات تسليم مسجلة.</p>
                          ) : (
                            <div className="max-h-60 overflow-y-auto divide-y divide-white/5 rounded-xl border border-white/10 bg-[#121212] px-3">
                              {deliveries.map((delivery) => (
                                <div
                                  key={delivery.recipientUid}
                                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-medium text-white truncate">
                                      {delivery.recipientName || delivery.recipientUid}
                                    </p>
                                    <p className="text-[10px] text-[#777] font-mono">
                                      {delivery.recipientUid}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {delivery.status === 'sent' ? (
                                      <span className="text-[10px] text-emerald-300">حُفظ بالحساب</span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[10px] text-rose-300">
                                        <XCircle size={12} /> فشل
                                      </span>
                                    )}
                                    {delivery.openedAt && (
                                      <span className="rounded-full bg-sky-400/10 border border-sky-400/20 px-2.5 py-0.5 text-[10px] text-sky-200">
                                        فُتحت · {formatNotificationDateTime(delivery.openedAt)}
                                      </span>
                                    )}
                                    {delivery.isRead ? (
                                      <span className="rounded-full bg-[#C9A96B]/15 border border-[#C9A96B]/30 px-2.5 py-0.5 text-[10px] text-[#DFC89B]">
                                        أكد القراءة · {formatNotificationDateTime(delivery.readAt)}
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-[10px] text-[#9A9A96]">
                                        غير مقروء
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
