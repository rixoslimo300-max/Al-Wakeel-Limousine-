import React, { useEffect, useRef, useState } from 'react';
import { collection, db, doc, onSnapshot, query, where } from '../lib/firebaseFirestore';
import { PushNotificationControl } from './PushNotificationControlUI';
import { AdminWorkerHealthBanner } from './AdminWorkerHealthBanner';
import { AlertTriangle, Bell, BellRing, CheckCircle2, Clock3, X } from 'lucide-react';
import { requestAdminPushTest } from '../lib/firebaseMessaging';

type AdminAlert = {
  id:string; adminUid:string; bookingId:string; type:string; title:string; body:string; createdAt:string; read?:boolean;
  /** How the device push for this alert ended: sent | pending | failed | no_device. */
  pushStatus?:string; pushFailureReason?:string; pushAttempts?:number;
};

// The alert always reaches this panel; the device push is a bonus. Say plainly
// when it did not land, instead of letting the alert look delivered.
const PUSH_STATE_NOTE: Record<string,string> = {
  no_device: 'لم يصل إشعار الجهاز: لا يوجد جهاز مسجّل لهذا الحساب. التنبيه ظاهر هنا فقط.',
  failed: 'تعذّر إرسال إشعار الجهاز بعد كل المحاولات. التنبيه ظاهر هنا فقط.',
  pending: 'جارٍ إعادة محاولة إشعار الجهاز.',
};
function playAlertTone(audio: AudioContext): void {
  [880, 1174].forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + index * 0.14;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.start(start); oscillator.stop(start + 0.19);
  });
}
export const AdminOperationalNotifications: React.FC<{ adminUid: string }> = ({ adminUid }) => {
  const [items,setItems]=useState<AdminAlert[]>([]);
  const [dismissed,setDismissed]=useState<string[]>([]);
  const [readError,setReadError]=useState('');
  const [pushTestBusy,setPushTestBusy]=useState(false);
  const [pushTestMessage,setPushTestMessage]=useState('');
  const [pushTestSuccess,setPushTestSuccess]=useState(false);
  const audioRef=useRef<AudioContext|null>(null);
  // The entry bundle name changes with every deploy, so it tells us at a glance
  // whether the open tab is running the build we just shipped.
  const [buildStamp,setBuildStamp]=useState('');
  const [permissionState,setPermissionState]=useState<string>('unknown');
  const [queueStats,setQueueStats]=useState<{pending:number;sent:number;failed:number}|null>(null);
  useEffect(()=>{
    const entry=document.querySelector('script[type="module"][src*="/assets/"]') as HTMLScriptElement|null;
    setBuildStamp(entry?.src.split('/').pop()||'');
    setPermissionState(typeof Notification==='undefined'?'unsupported':Notification.permission);
  },[]);
  // The Worker records how the last queue pass went; the dashboard shows the
  // numbers instead of leaving delivery to the Worker log.
  useEffect(()=>{
    const unsubscribe=onSnapshot(doc(db,'workerState','push-stats'),(snapshot)=>{
      const data=snapshot.data();
      if(!data){setQueueStats(null);return;}
      setQueueStats({
        pending:Number(data.pending)||0,
        sent:Number(data.lastRunSent)||0,
        failed:Number(data.lastRunFailed)||0
      });
    },()=>setQueueStats(null));
    return ()=>unsubscribe();
  },[]);
  const knownIds=useRef<Set<string>>(new Set());
  const pendingSound=useRef(false);
  const initialSnapshot=useRef(true);
  useEffect(()=>{
    const unlock=()=>{
      if(!audioRef.current && window.AudioContext) audioRef.current=new window.AudioContext();
      const audio=audioRef.current;
      if(audio?.state==='suspended') void audio.resume().then(()=>{
        if(pendingSound.current && audio.state==='running'){ playAlertTone(audio); pendingSound.current=false; }
      }).catch(()=>undefined);
    };
    window.addEventListener('pointerdown',unlock);
    window.addEventListener('keydown',unlock);
    return ()=>{window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);};
  },[]);
  useEffect(()=>{
    if(!adminUid) { setItems([]); setReadError('لم يتم تحديد حساب الإدارة لقراءة التنبيهات.'); knownIds.current.clear(); initialSnapshot.current=true; return; }
    setReadError('');
    knownIds.current.clear();
    initialSnapshot.current=true;
    return onSnapshot(query(collection(db,'adminNotifications'),where('adminUid','==',adminUid)),snap=>{
      setReadError('');
      const next=snap.docs.map(d=>({id:d.id,...d.data()} as AdminAlert)).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,30);
      const incoming=initialSnapshot.current ? [] : next.filter(item=>!knownIds.current.has(item.id));
      next.forEach(item=>knownIds.current.add(item.id));
      initialSnapshot.current=false;
      if(incoming.length){
        const audio=audioRef.current;
        if(audio?.state==='running') playAlertTone(audio); else pendingSound.current=true;
      }
      setItems(next);
    },error=>{
      const code = typeof error?.code === 'string' ? error.code : 'unknown';
      const message = typeof error?.message === 'string' ? error.message : 'تعذر قراءة إشعارات الإدارة.';
      setReadError(`فشل تحميل إشعارات الإدارة (${code}): ${message}`);
    });
  },[adminUid]);
  const visible=items.filter(x=>!dismissed.includes(x.id)).slice(0,5);
  const runPushTest=async()=>{
    if(pushTestBusy) return;
    setPushTestBusy(true);
    setPushTestMessage('بدء اختبار هذا الجهاز...');
    setPushTestSuccess(false);
    try {
      // Ask the Worker for FCM's answer inside the click. The queued path below
      // stays as the fallback for an older deployment that has no endpoint yet.
      try {
        const { sendAdminPushTestNow } = await import('../lib/firebaseMessaging');
        const report = await sendAdminPushTestNow();
        setPushTestSuccess(report.accepted > 0);
        setPushTestMessage(report.accepted > 0
          ? `قبلت FCM الرسالة الآن: ${report.accepted} من ${report.devices} جهاز.${report.failed > 0 ? ` فشل ${report.failed}.` : ''}`
          : `FCM رفض الرسالة على ${report.devices} جهاز${report.results[0]?.error ? ` (${report.results[0].error})` : ''}.`);
        return;
      } catch (directError) {
        console.warn('[Push] Direct admin test failed; falling back to the queue:', directError);
        setPushTestMessage(directError instanceof Error ? directError.message : 'تعذر إرسال الاختبار مباشرة؛ جارٍ تجربة الطابور.');
      }
      const result=await requestAdminPushTest(setPushTestMessage);
      setPushTestSuccess(true);
      setPushTestMessage(result==='displayed'?'تم إرسال الإشعار التجريبي وعرضه على هذا الجهاز بنجاح.':'قبلت Firebase الإشعار، لكن المتصفح لم يؤكد عرضه خلال المهلة.');
    } catch(error) {
      setPushTestMessage(error instanceof Error?error.message:'تعذر إكمال اختبار الإشعارات.');
    } finally {
      setPushTestBusy(false);
    }
  };
  return <section dir="rtl" aria-label="التنبيهات التشغيلية" className="space-y-2">
    <AdminWorkerHealthBanner />
    <PushNotificationControl compact suppressOnboarding />
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C9A96B]/15 bg-[#202020] px-3 py-2">
      <div className="flex min-w-0 items-center gap-2 text-xs text-zinc-300"><BellRing size={14} className="shrink-0 text-[#DFC89B]"/><span>اختبار وصول الإشعارات لهذا الجهاز</span></div>
      <button type="button" onClick={()=>void runPushTest()} disabled={pushTestBusy} className="rounded-lg bg-[#C9A96B] px-3 py-2 text-[10px] font-bold text-[#171717] disabled:opacity-50">{pushTestBusy?'جارٍ الاختبار...':'اختبار الإشعار'}</button>
      {pushTestMessage&&<p role="status" aria-live="polite" className={`w-full text-[10px] leading-5 ${pushTestSuccess?'text-emerald-300':'text-[#DFC89B]'}`}>{pushTestSuccess&&<CheckCircle2 size={12} className="ml-1 inline"/>}{pushTestMessage}</p>}
      <p className="w-full text-[10px] leading-5 text-zinc-500" dir="ltr">build: {buildStamp||'—'}</p>
      <p className="w-full text-[10px] leading-5 text-zinc-400">
        طابور الإشعارات: {queueStats?`${queueStats.pending} معلّق · آخر دورة أرسلت ${queueStats.sent} وفشلت ${queueStats.failed}`:'لا توجد أرقام بعد'}
      </p>
      <p className={`w-full text-[10px] leading-5 ${permissionState==='granted'?'text-emerald-300':permissionState==='denied'?'text-red-300':'text-[#DFC89B]'}`}>
        إذن الإشعارات في هذا المتصفح: {permissionState==='granted'?'مسموح':permissionState==='denied'?'مرفوض':permissionState==='default'?'لم يُطلب بعد':permissionState==='unsupported'?'المتصفح لا يدعم الإشعارات':'غير معروف'}
        {permissionState==='denied'&&' — افتح إعدادات الموقع من علامة القفل بجوار العنوان، غيّر «الإشعارات» إلى «السماح»، ثم أعد تحميل الصفحة.'}
      </p>
    </div>
    {readError && <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-950/25 p-3 text-xs leading-5 text-red-200"><AlertTriangle size={16} className="mt-0.5 shrink-0"/><span>{readError}</span></div>}
    {visible.map(item=><article key={item.id} className="flex items-start gap-3 rounded-2xl border border-[#C9A96B]/30 bg-[#242424] p-3 shadow-lg">
      <Bell className="mt-0.5 shrink-0 text-[#DFC89B]" size={17}/>
      <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-white">{item.title}</h3><p className="mt-1 whitespace-pre-line text-xs leading-5 text-zinc-300">{item.body}</p>{PUSH_STATE_NOTE[item.pushStatus||'']&&<p className="mt-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2 py-1 text-[10px] leading-4 text-amber-100">{PUSH_STATE_NOTE[item.pushStatus||'']}</p>}<p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-500"><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString('ar-EG')}</p></div>
      <button type="button" onClick={()=>setDismissed(v=>[...v,item.id])} aria-label="إخفاء التنبيه" className="rounded-lg p-1 text-zinc-500 hover:text-white"><X size={15}/></button>
    </article>)}
  </section>;
};
