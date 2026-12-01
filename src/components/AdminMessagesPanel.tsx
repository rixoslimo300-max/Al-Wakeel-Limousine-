import React, { useEffect, useMemo, useState } from 'react';
import { CheckSquare, Eye, Mail, RefreshCw, Send, Users } from 'lucide-react';
import { auth, db, collection, doc, getDocs, setDoc } from '../lib/firebase';

type CustomerRecipient = { id: string; displayName?: string; phone?: string; email?: string };
type MessageCategory = 'general' | 'booking' | 'offer' | 'service_update';

interface AdminMessagesPanelProps {
  canSendMessages: boolean;
  canReadRecipients: boolean;
}

const inputClass = 'min-h-11 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] px-3 text-sm text-white outline-none focus:border-[#C9A96B]';

export const AdminMessagesPanel: React.FC<AdminMessagesPanelProps> = ({ canSendMessages, canReadRecipients }) => {
  const [customers, setCustomers] = useState<CustomerRecipient[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<MessageCategory>('general');
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);

  useEffect(() => {
    if (!canReadRecipients) return;
    let cancelled = false;
    setLoadingCustomers(true);
    getDocs(collection(db, 'customers')).then(snapshot => {
      if (cancelled) return;
      const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as CustomerRecipient));
      rows.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'ar'));
      setCustomers(rows);
      setLoadingCustomers(false);
    }).catch(() => {
      if (!cancelled) {
        setFeedback('تعذر تحميل دليل العملاء. تحقق من منح صلاحية قراءة الأعضاء.');
        setLoadingCustomers(false);
      }
    });
    return () => { cancelled = true; };
  }, [canReadRecipients]);

  const filteredCustomers = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    if (!needle) return customers;
    return customers.filter(customer =>
      [customer.displayName, customer.phone, customer.email, customer.id]
        .some(value => String(value || '').toLocaleLowerCase().includes(needle))
    );
  }, [customers, search]);

  const toggleRecipient = (id: string) => {
    setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  };

  const toggleAllFiltered = () => {
    const filteredIds = filteredCustomers.map(customer => customer.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every(id => selectedIds.includes(id));
    setSelectedIds(current => allSelected
      ? current.filter(id => !filteredIds.includes(id))
      : Array.from(new Set([...current, ...filteredIds])));
  };

  const sendMessages = async () => {
    if (!canSendMessages || !canReadRecipients || !auth.currentUser?.uid || !title.trim() || !body.trim() || selectedIds.length === 0) {
      setFeedback('أكمل عنوان الرسالة ومحتواها وحدد مستلمًا واحدًا على الأقل.');
      return;
    }
    if (!window.confirm('تأكيد إرسال الرسالة إلى ' + selectedIds.length + ' عميل؟')) return;
    setSending(true);
    setFeedback('');
    const campaignId = activeCampaignId || crypto.randomUUID();
    setActiveCampaignId(campaignId);
    const createdAt = new Date().toISOString();
    const senderUid = auth.currentUser.uid;
    try {
      const outcomes = await Promise.allSettled(selectedIds.map(recipientId =>
        setDoc(doc(db, 'customers', recipientId, 'inbox', campaignId), {
          title: title.trim(),
          body: body.trim(),
          category,
          createdAt,
          senderUid,
          isRead: false,
          readAt: null,
          campaignId,
        })
      ));
      const delivered = outcomes.filter(item => item.status === 'fulfilled').length;
      const failed = outcomes.length - delivered;
      let auditSaved = false;
      try {
        await setDoc(doc(db, 'auditLogs', crypto.randomUUID()), {
          action: 'message_campaign.sent',
          entityType: 'message_campaign',
          entityId: campaignId,
          adminUid: senderUid,
          adminEmail: auth.currentUser?.email || '',
          summary: 'Sent an in-app message campaign to ' + selectedIds.length + ' recipients',
          details: JSON.stringify({ recipientCount: selectedIds.length, deliveredCount: delivered, failedCount: failed, category }),
          createdAt: new Date().toISOString(),
        });
        auditSaved = true;
      } catch {
        // Delivery results remain visible; audit failure is explicitly reported below.
      }
      setFeedback(
        (failed === 0
          ? 'تم حفظ الرسالة في صندوق الوارد لـ ' + delivered + ' عميل.'
          : 'تم حفظ الرسالة لـ ' + delivered + ' عميل، وتعذر الحفظ لـ ' + failed + '. راجع النتائج قبل إعادة المحاولة.') +
        (auditSaved ? ' وتم تسجيل العملية في سجل التدقيق.' : ' تنبيه: تعذر تسجيل العملية في سجل التدقيق؛ أبلغ المدير الأعلى.')
      );
      if (failed === 0 && auditSaved) {
        setSelectedIds([]);
        setTitle('');
        setBody('');
        setPreview(false);
        setActiveCampaignId(null);
      }
    } finally {
      setSending(false);
    }
  };

  if (!canSendMessages) {
    return <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-5 text-sm text-rose-200">لا تملك صلاحية إرسال الرسائل.</div>;
  }

  return (
    <section className="space-y-5" dir="rtl">
      <div className="rounded-3xl border border-[#C9A96B]/20 bg-[#242424] p-5 sm:p-7">
        <div className="flex items-center gap-2 text-[#DFC89B]"><Mail size={19} /><h2 className="font-semibold text-white">مركز الرسائل الداخلية</h2></div>
        <p className="mt-2 text-xs leading-6 text-[#9A9A96]">تصل الرسائل إلى صندوق الوارد داخل حساب العميل. هذه المرحلة لا ترسل إشعارات Push إلى الهاتف ولا تدعم الجدولة.</p>
        {!canReadRecipients ? (
          <div className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4 text-sm text-amber-100">للبحث عن العملاء بالاسم أو الهاتف أو البريد، يجب أن يمنحك المدير الأعلى صلاحية قراءة الأعضاء (members.read) بالإضافة إلى messages.send.</div>
        ) : (
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><Users size={16} className="text-[#DFC89B]" /> تحديد المستلمين</h3><span className="text-xs text-[#9A9A96]">{selectedIds.length} محدد</span></div>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث بالاسم أو الهاتف أو البريد أو UID" className={inputClass} />
              <button type="button" onClick={toggleAllFiltered} disabled={!filteredCustomers.length} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#C9A96B]/25 px-3 text-xs text-[#DFC89B] disabled:opacity-40"><CheckSquare size={14} /> تحديد / إلغاء نتائج البحث</button>
              <div className="max-h-[360px] space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-[#171717] p-3">
                {loadingCustomers ? <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#9A9A96]"><RefreshCw size={15} className="animate-spin" /> جارٍ تحميل دليل العملاء...</div> : filteredCustomers.length === 0 ? <p className="py-10 text-center text-xs text-[#9A9A96]">لا توجد نتائج مطابقة.</p> : filteredCustomers.map(customer => <label key={customer.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/5 p-3 hover:bg-white/[.04]"><input type="checkbox" checked={selectedIds.includes(customer.id)} onChange={() => toggleRecipient(customer.id)} className="mt-1 accent-[#C9A96B]" /><span className="min-w-0 flex-1"><b className="block truncate text-sm text-white">{customer.displayName || 'عميل بدون اسم'}</b><span className="mt-1 block text-xs text-[#DFC89B]" dir="ltr">{customer.phone || '—'}</span><span className="mt-1 block truncate text-[10px] text-[#9A9A96]" dir="ltr">{customer.email || customer.id}</span></span></label>)}
              </div>
            </div>
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">صياغة الرسالة</h3>
              <label className="block text-xs text-[#B7B7B7]">عنوان الرسالة<input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="عنوان واضح ومباشر" className={inputClass + ' mt-2'} /></label>
              <label className="block text-xs text-[#B7B7B7]">نوع الرسالة<select value={category} onChange={e => setCategory(e.target.value as MessageCategory)} className={inputClass + ' mt-2'}><option value="general">رسالة عامة</option><option value="booking">تحديث حجز</option><option value="offer">عرض خاص</option><option value="service_update">تحديث خدمة</option></select></label>
              <label className="block text-xs text-[#B7B7B7]">محتوى الرسالة<textarea value={body} onChange={e => setBody(e.target.value)} maxLength={2000} rows={7} placeholder="اكتب الرسالة التي ستظهر داخل حساب العميل..." className="mt-2 w-full rounded-xl border border-[#C9A96B]/25 bg-[#101010] p-3 text-sm text-white outline-none focus:border-[#C9A96B]" /></label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setPreview(value => !value)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C9A96B]/25 px-4 text-xs text-[#DFC89B]"><Eye size={15} />{preview ? 'إخفاء المعاينة' : 'معاينة الرسالة'}</button>
                <button type="button" disabled={sending || !selectedIds.length || !title.trim() || !body.trim()} onClick={sendMessages} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#C9A96B] px-5 text-xs font-bold text-[#171717] disabled:opacity-40"><Send size={15} />{sending ? 'جارٍ الإرسال...' : 'إرسال الحملة'}</button>
              </div>
              {preview && <div className="rounded-2xl border border-[#C9A96B]/25 bg-[#171717] p-4"><p className="text-[10px] text-[#C9A96B]">معاينة الرسالة · {selectedIds.length} مستلم</p><h4 className="mt-2 font-semibold text-white">{title || 'عنوان الرسالة'}</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#D5D2C9]">{body || 'محتوى الرسالة سيظهر هنا.'}</p></div>}
            </div>
          </div>
        )}
        {feedback && <p role="status" className="mt-5 rounded-xl border border-[#C9A96B]/20 bg-[#171717] p-3 text-xs text-[#DFC89B]">{feedback}</p>}
      </div>
    </section>
  );
};
