const API = "https://firestore.googleapis.com/v1";
const HOUR = 60 * 60 * 1000;

function b64url(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function decodePem(pem) {
  const base64 = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
}
async function accessToken(env) {
  const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const now = Math.floor(Date.now()/1000);
  const header = b64url(JSON.stringify({alg:"RS256",typ:"JWT"}));
  const claim = b64url(JSON.stringify({iss:account.client_email,sub:account.client_email,aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600,scope:"https://www.googleapis.com/auth/datastore"}));
  const unsigned = header+"."+claim;
  const key = await crypto.subtle.importKey("pkcs8",decodePem(account.private_key),{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,new TextEncoder().encode(unsigned));
  const assertion = unsigned+"."+b64url(new Uint8Array(signature));
  const response = await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  if(!response.ok) throw new Error("Google OAuth token exchange failed: "+response.status);
  return (await response.json()).access_token;
}
async function firestore(env, token, path, options={}) {
  const response = await fetch(API+path,{...options,headers:{authorization:"Bearer "+token,"content-type":"application/json",...(options.headers||{})}});
  if(!response.ok && response.status!==409) throw new Error("Firestore REST "+response.status+": "+(await response.text()).slice(0,500));
  return {status:response.status,data:response.status===409?null:await response.json().catch(()=>null)};
}
async function listDocuments(env,token,collectionName) {
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  let path="/projects/"+project+"/databases/"+db+"/documents/"+collectionName+"?pageSize=1000";
  const all=[];
  while(path) {
    const result=await firestore(env,token,path);
    all.push(...(result.data?.documents||[]));
    const next=result.data?.nextPageToken;
    path=next?"/projects/"+project+"/databases/"+db+"/documents/"+collectionName+"?pageSize=1000&pageToken="+encodeURIComponent(next):"";
  }
  return all;
}
const val=(doc,key)=>doc?.fields?.[key]?.stringValue ?? doc?.fields?.[key]?.integerValue ?? doc?.fields?.[key]?.booleanValue ?? null;
function parseCairoLocal(value) {
  if(!value || typeof value!=="string") return null;
  const match=value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if(!match) return null;
  const parts=match.slice(1).map(Number);
  const naive=Date.UTC(parts[0],parts[1]-1,parts[2],parts[3],parts[4]);
  const offsetText=new Intl.DateTimeFormat("en-US",{timeZone:"Africa/Cairo",timeZoneName:"shortOffset"}).formatToParts(new Date(naive)).find(p=>p.type==="timeZoneName")?.value||"GMT+2";
  const off=offsetText.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  const minutes=off?(Number(off[2])*60+Number(off[3]||0))*(off[1]==="-"?-1:1):120;
  return naive-minutes*60000;
}
function hash(value) {
  const seeds=[2166136261,2246822519,3266489917,668265263];
  return seeds.map(seed=>{
    let h=seed;
    for(let i=0;i<value.length;i++){h^=value.charCodeAt(i);h=Math.imul(h,16777619);}
    return (h>>>0).toString(16).padStart(8,"0");
  }).join("");
}
function strField(value){return {stringValue:String(value??"")};}
async function createAlert(env,token,adminUid,bookingId,eventKey,title,body) {
  const id="alert_"+hash(adminUid+"|"+bookingId+"|"+eventKey);
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const fields={adminUid:strField(adminUid),bookingId:strField(bookingId),type:strField(eventKey),title:strField(title),body:strField(body),createdAt:strField(new Date().toISOString()),read:{booleanValue:false},eventKey:strField(eventKey)};
  const result=await firestore(env,token,"/projects/"+project+"/databases/"+db+"/documents/adminNotifications?documentId="+id,{method:"POST",body:JSON.stringify({fields})});
  return result.status===200;
}
async function markBookingAlertDispatched(env,token,bookingId,dispatchedAt) {
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path="/projects/"+project+"/databases/"+db+"/documents/bookings/"+encodeURIComponent(bookingId)+"?updateMask.fieldPaths=adminAlertDispatchedAt";
  await firestore(env,token,path,{method:"PATCH",body:JSON.stringify({fields:{adminAlertDispatchedAt:strField(dispatchedAt)}})});
}
async function run(env) {
  if(!env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.FIREBASE_PROJECT_ID || !env.SUPER_ADMIN_UID) {
    console.log("Booking reminders inactive: configure Firebase service account and super-admin UID secrets.");
    return;
  }
  const token=await accessToken(env);
  const [adminDocs,bookingDocs]=await Promise.all([listDocuments(env,token,"adminUsers"),listDocuments(env,token,"bookings")]);
  const admins=adminDocs.filter(d=>val(d,"active")===true).map(d=>d.name.split("/").pop());
  admins.push(env.SUPER_ADMIN_UID);
  const recipients=[...new Set(admins.filter(Boolean))];
  const now=Date.now();
  // Deterministic alert IDs make a wider catch-up window safe after temporary Worker downtime.
  const configuredStart=env.REMINDER_START_AT?Date.parse(env.REMINDER_START_AT):NaN;
  const start=Number.isFinite(configuredStart)?configuredStart:now-24*HOUR;
  for(const doc of bookingDocs) {
    const id=doc.name.split("/").pop();
    const status=val(doc,"status");
    if(status==="cancelled" || status==="completed") continue;
    const customer=val(doc,"customerName")||"عميل";
    const from=val(doc,"pickupLocation")||"";
    const to=val(doc,"dropoffLocation")||"";
    const legs=[{key:"outbound",time:val(doc,"pickupDateTime"),from:from,to:to}];
    if(val(doc,"hasReturnTrip")===true && val(doc,"returnPickupDateTime")) legs.push({key:"return",time:val(doc,"returnPickupDateTime"),from:val(doc,"returnPickupLocation")||to,to:val(doc,"returnDropoffLocation")||from});
    const created=Date.parse(val(doc,"createdAt")||"")||0;
    // Dispatch a new-booking alert once, then persist a marker on the booking.
    // Deterministic notification IDs still protect against partial retries if a run fails.
    if(created>=start && !val(doc,"adminAlertDispatchedAt")) {
      const lateBookingAlert=now-created>5*60*1000;
      const bookingAlertTitle=lateBookingAlert?"حجز جديد — تنبيه متأخر":"حجز رحلة جديد";
      const bookingAlertBody="تم تسجيل حجز جديد للعميل "+customer+"\n"+from+" ← "+to+"\nموعد الرحلة: "+(val(doc,"pickupDateTime")||"—")+(lateBookingAlert?"\nملاحظة: وصل التنبيه متأخرًا بسبب تأخر المعالجة.":"");
      for(const uid of recipients) await createAlert(env,token,uid,id,"booking-created",bookingAlertTitle,bookingAlertBody);
      await markBookingAlertDispatched(env,token,id,new Date().toISOString());
    }
    // Pre-trip operational reminders are meaningful only after the booking is confirmed.
    if(status==="confirmed") {
      for(const leg of legs) {
      const tripAt=parseCairoLocal(leg.time);
      if(!tripAt) continue;
      for(const [label,delta] of [["24h",24*HOUR],["12h",12*HOUR],["at",0]]) {
        const due=tripAt-delta;
        // Cron runs every minute; allow a small retry window, never six hours of late delivery.
        if(now<due || now-due>5*60*1000) continue;
        const title=label==="24h"?"تذكير: الرحلة بعد 24 ساعة":label==="12h"?"تذكير: الرحلة بعد 12 ساعة":"موعد تنفيذ الرحلة";
        const body="العميل: "+customer+"\n"+leg.from+" ← "+leg.to+"\nموعد الرحلة: "+leg.time+"\n"+(val(doc,"assignmentStatus")==="assigned"?"تم تخصيص سيارة وسائق.":"لم يكتمل تخصيص السيارة والسائق بعد.");
        for(const uid of recipients) await createAlert(env,token,uid,id,leg.key+"-"+label,title,body);
      }
      }
    }
  }
}
export default {
  async scheduled(controller,env,ctx) { ctx.waitUntil(run(env)); },
  async fetch() { return new Response("Al Wakeel booking reminders worker"); }
};
