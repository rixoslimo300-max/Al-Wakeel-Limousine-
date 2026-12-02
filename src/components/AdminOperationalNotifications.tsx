import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Bell, Clock3, X } from 'lucide-react';

type AdminAlert = { id:string; adminUid:string; bookingId:string; type:string; title:string; body:string; createdAt:string; read?:boolean };
export const AdminOperationalNotifications: React.FC<{ adminUid: string }> = ({ adminUid }) => {
  const [items,setItems]=useState<AdminAlert[]>([]);
  const [dismissed,setDismissed]=useState<string[]>([]);
  useEffect(()=>{
    if(!adminUid) { setItems([]); return; }
    return onSnapshot(query(collection(db,'adminNotifications'),where('adminUid','==',adminUid)),snap=>{
      setItems(snap.docs.map(d=>({id:d.id,...d.data()} as AdminAlert)).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,30));
    },()=>setItems([]));
  },[adminUid]);
  const visible=items.filter(x=>!dismissed.includes(x.id)).slice(0,5);
  if(!visible.length) return null;
  return <section dir="rtl" aria-label="التنبيهات التشغيلية" className="space-y-2">
    {visible.map(item=><article key={item.id} className="flex items-start gap-3 rounded-2xl border border-[#C9A96B]/30 bg-[#242424] p-3 shadow-lg">
      <Bell className="mt-0.5 shrink-0 text-[#DFC89B]" size={17}/>
      <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-white">{item.title}</h3><p className="mt-1 whitespace-pre-line text-xs leading-5 text-zinc-300">{item.body}</p><p className="mt-2 flex items-center gap-1 text-[10px] text-zinc-500"><Clock3 size={11}/>{new Date(item.createdAt).toLocaleString('ar-EG')}</p></div>
      <button type="button" onClick={()=>setDismissed(v=>[...v,item.id])} aria-label="إخفاء التنبيه" className="rounded-lg p-1 text-zinc-500 hover:text-white"><X size={15}/></button>
    </article>)}
  </section>;
};
