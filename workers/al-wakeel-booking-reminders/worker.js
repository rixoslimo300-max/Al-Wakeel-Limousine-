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
  const claim = b64url(JSON.stringify({iss:account.client_email,sub:account.client_email,aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600,scope:"https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging"}));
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
  if(!response.ok && response.status!==409 && response.status!==404) throw new Error("Firestore REST "+response.status+": "+(await response.text()).slice(0,500));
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
export function buildFcmTokenIndex(documents) {
  const index = new Map();
  for (const document of documents) {
    const uid = document?.fields?.uid?.stringValue;
    const token = document?.fields?.token?.stringValue;
    if (typeof uid !== "string" || !uid || typeof token !== "string" || !token) continue;
    if (!index.has(uid)) index.set(uid, []);
    index.get(uid).push(document);
  }
  return index;
}
function strField(value){return {stringValue:String(value??"")};}

export function isUnregisteredFcmTokenError(payload) {
  if (!payload || typeof payload !== "object") return false;
  const details = Array.isArray(payload.error?.details) ? payload.error.details : [];
  return details.some(detail =>
    detail?.["@type"] === "type.googleapis.com/google.firebase.fcm.v1.FcmError" &&
    detail?.errorCode === "UNREGISTERED"
  );
}

export function getFcmTokenDocumentPath(env, target) {
  const database = env.FIRESTORE_DATABASE_ID || "(default)";
  const prefix = "projects/" + env.FIREBASE_PROJECT_ID + "/databases/" + database + "/documents/fcmTokens/";
  const resourceName = String(target?.name || "");
  if (!resourceName.startsWith(prefix)) return null;
  const documentId = resourceName.slice(prefix.length);
  if (!/^[A-Za-z0-9_-]{1,180}$/.test(documentId)) return null;
  return "/" + resourceName;
}

export async function removeUnregisteredFcmToken(env, accessToken, target, uid) {
  const documentPath = getFcmTokenDocumentPath(env, target);
  if (!documentPath) {
    console.error("Unregistered FCM token has no valid Firestore document path", { uid });
    return false;
  }
  try {
    const result = await firestore(env, accessToken, documentPath, { method: "DELETE" });
    if (result.status === 200 || result.status === 404) {
      console.log("Removed unregistered FCM device token", { uid });
      return true;
    }
  } catch (error) {
    console.error("Could not remove unregistered FCM token", { uid, error: String(error).slice(0, 180) });
  }
  return false;
}

export function isPushDeliveryComplete(result) {
  return Number(result?.targets) > 0 && Number(result?.sent) === Number(result?.targets);
}

async function listFcmTokensForUid(env, token, uid) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const database = encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const response = await firestore(env, token,
    "/projects/" + project + "/databases/" + database + "/documents:runQuery",
    {
      method: "POST",
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "fcmTokens" }],
          where: {
            fieldFilter: {
              field: { fieldPath: "uid" },
              op: "EQUAL",
              value: { stringValue: uid }
            }
          }
        }
      })
    });
  return (Array.isArray(response.data) ? response.data : [])
    .map(row => row.document)
    .filter(Boolean);
}
async function sendPushToUid(env, accessToken, uid, title, body, data = {}) {
  const tokens = await listDocuments(env, accessToken, "fcmTokens");
  const targets = tokens.filter(doc => val(doc, "uid") === uid && val(doc, "token"));
  let sent = 0;
  let removedUnregistered = 0;
  for (const target of targets) {
    const fcmToken = val(target, "token");
    const response = await fetch("https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) + "/messages:send", {
      method: "POST",
      headers: { authorization: "Bearer " + accessToken, "content-type": "application/json" },
      body: JSON.stringify({
        message: {
          token: fcmToken,
          // Use data-only messages so the service worker owns exactly one
          // notification display path in both foreground and background.
          data: Object.fromEntries(Object.entries({
            title: String(title).slice(0, 120),
            body: String(body).slice(0, 2000),
            ...data
          }).map(([key, value]) => [key, String(value ?? "")])),
          webpush: {
            headers: { Urgency: "high" }
          }
        }
      })
    });
    if (response.ok) {
      sent++;
    } else {
      const errorText = await response.text();
      let errorPayload = null;
      try { errorPayload = JSON.parse(errorText); } catch {}
      if (response.status === 404 && isUnregisteredFcmTokenError(errorPayload) &&
          await removeUnregisteredFcmToken(env, accessToken, target, uid)) {
        removedUnregistered++;
      }
      console.error("FCM delivery failed", { uid, status: response.status, error: errorText.slice(0, 300) });
    }
  }
  // A token removed after a definitive UNREGISTERED response is no longer a
  // valid delivery target. Other failures remain outstanding and keep the
  // durable notification pending for retry.
  const validTargets = targets.length - removedUnregistered;
  console.log("FCM delivery result", {
    targetCount: targets.length,
    removedUnregistered,
    validTargetCount: validTargets,
    sentCount: sent
  });
  return { targets: validTargets, sent };
}
async function claimPushQueueItem(env, token, doc, queuePath) {
  const status = val(doc, "status");
  const processingAt = Date.parse(String(val(doc, "processingAt") || ""));
  const staleProcessing = status === "processing" &&
    Number.isFinite(processingAt) &&
    Date.now() - processingAt > 10 * 60 * 1000;
  if (status !== "pending" && !staleProcessing) return false;
  if (!doc.updateTime) {
    console.error("Push queue item has no updateTime; refusing an unsafe claim");
    return false;
  }
  const fields = {
    status: { stringValue: "processing" },
    processingAt: strField(new Date().toISOString())
  };
  const mask = Object.keys(fields)
    .map(key => "updateMask.fieldPaths=" + encodeURIComponent(key))
    .join("&");
  const precondition = "currentDocument.updateTime=" + encodeURIComponent(doc.updateTime);
  const result = await firestore(env, token, queuePath + "?" + mask + "&" + precondition, {
    method: "PATCH",
    body: JSON.stringify({ fields })
  });
  // A 409 means another scheduled invocation claimed this queue item first.
  return result.status === 200;
}

async function markBookingReceiptPushAccepted(env,token,bookingId,acceptedAt) {
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path="/projects/"+project+"/databases/"+db+"/documents/bookings/"+encodeURIComponent(bookingId)+"?updateMask.fieldPaths=customerReceiptPushAcceptedAt";
  await firestore(env,token,path,{method:"PATCH",body:JSON.stringify({fields:{customerReceiptPushAcceptedAt:strField(acceptedAt)}})});
}

async function ensureRecentCustomerBookingReceipt(env,token,bookingDoc,now) {
  const bookingId=String(bookingDoc.name?.split("/").pop()||"");
  const customerId=String(val(bookingDoc,"customerId")||"");
  const createdAt=Date.parse(String(val(bookingDoc,"createdAt")||""));
  const acceptedAt=val(bookingDoc,"customerReceiptPushAcceptedAt");
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(bookingId) ||
     !/^[a-zA-Z0-9_-]{1,128}$/.test(customerId) ||
     !Number.isFinite(createdAt) || now-createdAt<0 || now-createdAt>24*HOUR ||
     acceptedAt) return false;

  const notificationId="booking_received_"+bookingId;
  const title="تم استلام طلب الحجز";
  const pickup=String(val(bookingDoc,"pickupLocation")||"");
  const dropoff=String(val(bookingDoc,"dropoffLocation")||"");
  const body=("تم استلام طلب رحلتك من "+pickup+" إلى "+dropoff+
    ". رقم الطلب: "+bookingId.slice(0,8)+". يمكنك متابعة حالته من حسابك.").slice(0,2000);
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const inboxPath="/projects/"+project+"/databases/"+db+"/documents/customers/"+encodeURIComponent(customerId)+"/inbox?documentId="+encodeURIComponent(notificationId);
  const queuePath="/projects/"+project+"/databases/"+db+"/documents/pushQueue?documentId="+encodeURIComponent(notificationId);

  await createDocumentIfMissing(env,token,inboxPath,{
    title:strField(title),body:strField(body),category:strField("booking"),
    type:strField("booking_received"),bookingId:strField(bookingId),
    createdAt:strField(new Date(createdAt).toISOString()),senderUid:strField(customerId),
    isRead:{booleanValue:false},openedAt:{nullValue:null},readAt:{nullValue:null},
    targetScope:strField("booking_event"),targetRoute:strField("my-bookings"),
    dedupeKey:strField("booking-received:"+bookingId)
  });
  await createDocumentIfMissing(env,token,queuePath,{
    targetUid:strField(customerId),bookingId:strField(bookingId),
    title:strField(title),body:strField(body),type:strField("booking_received"),
    targetRoute:strField("my-bookings"),createdAt:strField(new Date(createdAt).toISOString()),
    status:strField("pending"),attempts:{integerValue:"0"}
  });
  return true;
}

async function processPushQueue(env, accessToken) {
  const docs = await listDocuments(env, accessToken, "pushQueue");
  for (const doc of docs) {
    const uid = val(doc, "targetUid");
    const id = doc.name.split("/").pop();
    const bookingId = String(val(doc,"bookingId")||"");
    const isBookingReceipt = val(doc,"type")==="booking_received";
    if (!uid || !id) continue;
    const queuePath = "/projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) +
      "/databases/" + encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)") +
      "/documents/pushQueue/" + encodeURIComponent(id);
    const status = val(doc, "status");
    const nextAttemptAt = Date.parse(String(val(doc, "nextAttemptAt") || ""));
    if (status === "pending" && Number.isFinite(nextAttemptAt) && nextAttemptAt > Date.now()) continue;
    try {
      if(isBookingReceipt && bookingId) {
        const bookingPath="/projects/"+encodeURIComponent(env.FIREBASE_PROJECT_ID)+
          "/databases/"+encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)")+
          "/documents/bookings/"+encodeURIComponent(bookingId);
        const bookingSnapshot=await firestore(env,accessToken,bookingPath);
        if(val(bookingSnapshot.data,"customerReceiptPushAcceptedAt")) {
          await firestore(env,accessToken,queuePath,{method:"DELETE"});
          continue;
        }
      }
      if (!(await claimPushQueueItem(env, accessToken, doc, queuePath))) continue;
      const attempts = Number(val(doc, "attempts")) || 0;
      const result = await sendPushToUid(
        env,
        accessToken,
        uid,
        val(doc, "title") || "الوكيل لخدمات الليموزين",
        val(doc, "body") || "لديك تحديث جديد",
        {
          type: val(doc, "type") || "booking_received",
          bookingId,
          url: val(doc, "targetRoute") === "my-bookings" ? "/my-bookings" : "/",
          eventId: id
        }
      );
      if (isPushDeliveryComplete(result)) {
        // Record customer booking-receipt acceptance before deleting the queue.
        // If deletion later fails, the durable booking marker prevents a resend.
        if(isBookingReceipt && bookingId) {
          await markBookingReceiptPushAccepted(env,accessToken,bookingId,new Date().toISOString());
        }
        await firestore(env, accessToken, queuePath, { method: "DELETE" });
        continue;
      }
      const retryCount = attempts + 1;
      const delayMinutes = Math.min(60, Math.pow(2, Math.min(retryCount - 1, 6)));
      await patchDocument(env, accessToken, queuePath, {
        status: { stringValue: "pending" },
        attempts: { integerValue: String(retryCount) },
        lastAttemptAt: strField(new Date().toISOString()),
        nextAttemptAt: strField(new Date(Date.now() + delayMinutes * 60 * 1000).toISOString()),
        lastDeliveryCount: { integerValue: "0" }
      });
    } catch (error) {
      console.error("Push queue item processing failed", { id, error: String(error).slice(0, 240) });
      try {
        const retryCount = (Number(val(doc, "attempts")) || 0) + 1;
        const delayMinutes = Math.min(60, Math.pow(2, Math.min(retryCount - 1, 6)));
        await patchDocument(env, accessToken, queuePath, {
          status: { stringValue: "pending" },
          attempts: { integerValue: String(retryCount) },
          lastAttemptAt: strField(new Date().toISOString()),
          nextAttemptAt: strField(new Date(Date.now() + delayMinutes * 60 * 1000).toISOString())
        });
      } catch (retryError) {
        console.error("Could not release failed push queue item", { id, error: String(retryError).slice(0, 240) });
      }
    }
  }
}
async function claimAdminNotificationPush(env, token, doc, documentPath) {
  const status = val(doc, "pushStatus");
  const processingAt = Date.parse(String(val(doc, "pushProcessingAt") || ""));
  const staleProcessing = status === "processing" &&
    Number.isFinite(processingAt) &&
    Date.now() - processingAt > 5 * 60 * 1000;
  if (status === "sent" || (status === "processing" && !staleProcessing)) return false;
  if (!doc.updateTime) {
    console.error("Admin notification has no updateTime; refusing an unsafe push claim");
    return false;
  }
  const fields = {
    pushStatus: strField("processing"),
    pushProcessingAt: strField(new Date().toISOString())
  };
  const mask = Object.keys(fields)
    .map(key => "updateMask.fieldPaths=" + encodeURIComponent(key))
    .join("&");
  const precondition = "currentDocument.updateTime=" + encodeURIComponent(doc.updateTime);
  const claimed = await firestore(env, token, documentPath + "?" + mask + "&" + precondition, {
    method: "PATCH",
    body: JSON.stringify({ fields })
  });
  return claimed.status === 200;
}
async function createAlert(env,token,adminUid,bookingId,eventKey,title,body) {
  const id="alert_"+hash(adminUid+"|"+bookingId+"|"+eventKey);
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const collectionPath="/projects/"+project+"/databases/"+db+"/documents/adminNotifications?documentId="+encodeURIComponent(id);
  const documentPath="/projects/"+project+"/databases/"+db+"/documents/adminNotifications/"+encodeURIComponent(id);
  const fields={adminUid:strField(adminUid),bookingId:strField(bookingId),type:strField(eventKey),title:strField(title),body:strField(body),createdAt:strField(new Date().toISOString()),read:{booleanValue:false},eventKey:strField(eventKey)};
  const result=await firestore(env,token,collectionPath,{method:"POST",body:JSON.stringify({fields})});
  let notificationDoc=result.data;
  if(result.status===409 || !notificationDoc?.fields) {
    const existing=await firestore(env,token,documentPath);
    notificationDoc=existing.data;
  }
  // Claim the push independently from inbox creation. The Firestore updateTime
  // precondition ensures only one overlapping cron invocation sends this alert.
  if(val(notificationDoc,"pushSentAt")) return {created:result.status===200,pushSent:true};
  const pushStatus=val(notificationDoc,"pushStatus");
  const nextPushAttemptAt=Date.parse(String(val(notificationDoc,"pushNextAttemptAt")||""));
  if(pushStatus==="pending" && Number.isFinite(nextPushAttemptAt) && nextPushAttemptAt>Date.now()) {
    return {created:result.status===200,pushSent:false,deferred:true};
  }
  if(!(await claimAdminNotificationPush(env,token,notificationDoc,documentPath))) {
    return {created:result.status===200,pushSent:false};
  }
  try {
    const delivery=await sendPushToUid(env,token,adminUid,title,body,{type:eventKey,bookingId,url:"/admin",eventId:id});
    if(isPushDeliveryComplete(delivery)) {
      const sentAt=new Date().toISOString();
      await patchDocument(env,token,documentPath,{
        pushStatus:strField("sent"),
        pushSentAt:strField(sentAt),
        pushTargetCount:{integerValue:String(delivery.targets)},
        pushSentCount:{integerValue:String(delivery.sent)}
      });
      return {created:result.status===200,pushSent:true};
    }
    const attempts=(Number(val(notificationDoc,"pushAttempts"))||0)+1;
    const delayMinutes=Math.min(60,Math.pow(2,Math.min(attempts-1,6)));
    await patchDocument(env,token,documentPath,{
      pushStatus:strField("pending"),
      pushAttempts:{integerValue:String(attempts)},
      pushLastAttemptAt:strField(new Date().toISOString()),
      pushNextAttemptAt:strField(new Date(Date.now()+delayMinutes*60*1000).toISOString())
    });
    return {created:result.status===200,pushSent:false};
  } catch(error) {
    try {
      const attempts=(Number(val(notificationDoc,"pushAttempts"))||0)+1;
      const delayMinutes=Math.min(60,Math.pow(2,Math.min(attempts-1,6)));
      await patchDocument(env,token,documentPath,{
        pushStatus:strField("pending"),
        pushAttempts:{integerValue:String(attempts)},
        pushLastAttemptAt:strField(new Date().toISOString()),
        pushNextAttemptAt:strField(new Date(Date.now()+delayMinutes*60*1000).toISOString())
      });
    } catch(releaseError) {
      console.error("Could not release admin notification push claim",{id,error:String(releaseError).slice(0,180)});
    }
    throw error;
  }
}
async function markBookingAlertDispatched(env,token,bookingId,dispatchedAt) {
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path="/projects/"+project+"/databases/"+db+"/documents/bookings/"+encodeURIComponent(bookingId)+"?updateMask.fieldPaths=adminAlertDispatchedAt";
  await firestore(env,token,path,{method:"PATCH",body:JSON.stringify({fields:{adminAlertDispatchedAt:strField(dispatchedAt)}})});
}
async function markBookingPushDispatched(env,token,bookingId,dispatchedAt) {
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path="/projects/"+project+"/databases/"+db+"/documents/bookings/"+encodeURIComponent(bookingId)+"?updateMask.fieldPaths=adminPushDispatchedAt";
  await firestore(env,token,path,{method:"PATCH",body:JSON.stringify({fields:{adminPushDispatchedAt:strField(dispatchedAt)}})});
}
function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") return null;
  if ("stringValue" in value) return value.stringValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("booleanValue" in value) return value.booleanValue;
  if ("nullValue" in value) return null;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if ("mapValue" in value) return Object.fromEntries(Object.entries(value.mapValue.fields || {}).map(([k,v]) => [k,decodeFirestoreValue(v)]));
  return null;
}
async function createDocumentIfMissing(env,token,path,fields) {
  const result=await firestore(env,token,path,{method:"POST",body:JSON.stringify({fields})});
  return result.status===200 || result.status===409;
}
async function patchDocument(env,token,path,fields) {
  const mask=Object.keys(fields).map(k=>"updateMask.fieldPaths="+encodeURIComponent(k)).join("&");
  return firestore(env,token,path+"?"+mask,{method:"PATCH",body:JSON.stringify({fields})});
}

async function claimAdminPushTestRequest(env, token, doc, requestPath) {
  const status = val(doc, "status");
  const processingAt = Date.parse(String(val(doc, "processingAt") || ""));
  const staleProcessing = status === "processing" &&
    Number.isFinite(processingAt) &&
    Date.now() - processingAt > 10 * 60 * 1000;
  if (status !== "pending" && !staleProcessing) return false;
  if (!doc.updateTime) {
    console.error("Admin push test request has no updateTime; refusing an unsafe claim");
    return false;
  }

  const fields = {
    status: { stringValue: "processing" },
    processingAt: strField(new Date().toISOString())
  };
  const mask = Object.keys(fields)
    .map((key) => "updateMask.fieldPaths=" + encodeURIComponent(key))
    .join("&");
  const precondition = "currentDocument.updateTime=" + encodeURIComponent(doc.updateTime);
  const result = await firestore(env, token, requestPath + "?" + mask + "&" + precondition, {
    method: "PATCH",
    body: JSON.stringify({ fields })
  });
  // Firestore returns 409 when another cron invocation claimed this request first.
  return result.status === 200;
}

async function processAdminPushTestRequests(env, token) {
  const docs = await listDocuments(env, token, "adminPushTestRequests");
  for (const doc of docs) {
    const uid = String(val(doc, "uid") || "");
    const tokenId = String(val(doc, "tokenDocumentId") || "");
    const receiptNonce = String(val(doc, "receiptNonce") || "");
    // Firestore REST resource names are relative paths; keep the leading slash
    // when passing them to firestore(), which prefixes the /v1 API base.
    const requestPath = "/" + String(doc.name || "").replace(/^\/+/, "");
    try {
      if (!(await claimAdminPushTestRequest(env, token, doc, requestPath))) continue;

      const fail = async (reason, status = 400) => {
        await patchDocument(env, token, requestPath, {
          status: { stringValue: "failed" },
          processedAt: strField(new Date().toISOString()),
          fcmStatus: { integerValue: String(status) },
          resultMessage: strField(String(reason).slice(0, 180))
        });
      };

      if (!uid || !tokenId.startsWith(uid + "_") || !/^[a-zA-Z0-9_-]{1,128}$/.test(tokenId) || !/^[A-Za-z0-9_-]{43}$/.test(receiptNonce)) {
        await fail("بيانات الجهاز أو إثبات الاستلام غير صالحة");
        continue;
      }
      const tokens = await listDocuments(env, token, "fcmTokens");
      const target = tokens.find(item => item.name.split("/").pop() === tokenId && val(item, "uid") === uid && val(item, "token"));
      if (!target) {
        await fail("لم يتم العثور على تسجيل هذا الجهاز", 404);
        continue;
      }
      const response = await fetch("https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) + "/messages:send", {
        method: "POST",
        headers: { authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({
          message: {
            token: val(target, "token"),
            data: {
              type: "push_test",
              title: "الوكيل | اختبار الإشعارات",
              body: "تم استلام الإشعار التجريبي على هذا الجهاز بنجاح.",
              url: "/admin",
              eventId: doc.name.split("/").pop(),
              receiptRequestId: doc.name.split("/").pop(),
              receiptNonce
            },
            webpush: {
              headers: { Urgency: "high" }
            }
          }
        })
      });
      const responseBody = await response.json().catch(() => ({}));
      if (response.ok) {
        await patchDocument(env, token, requestPath, {
          status: { stringValue: "sent" },
          processedAt: strField(new Date().toISOString()),
          fcmStatus: { integerValue: String(response.status) },
          resultMessage: strField("FCM accepted the message; device display is not independently confirmed"),
          fcmMessageId: strField(String(responseBody.name || "").slice(0, 300))
        });
        console.log("Admin push test accepted by FCM", { uid, status: response.status });
      } else {
        let detail = responseBody?.error?.message || "FCM request failed";
        if (response.status === 404 && isUnregisteredFcmTokenError(responseBody)) {
          const removed = await removeUnregisteredFcmToken(env, token, target, uid);
          detail = removed
            ? "تم إلغاء تسجيل هذا الجهاز لدى Firebase. أعد تفعيل إشعارات الهاتف لتسجيله من جديد."
            : "رمز هذا الجهاز غير مسجل لدى Firebase وتعذر تنظيف تسجيله تلقائيًا.";
        }
        await fail(detail, response.status);
        console.error("Admin push test rejected by FCM", { uid, status: response.status, detail: String(detail).slice(0, 180) });
      }
    } catch (error) {
      try {
        await patchDocument(env, token, requestPath, {
          status: { stringValue: "failed" },
          processedAt: strField(new Date().toISOString()),
          fcmStatus: { integerValue: "500" },
          resultMessage: strField(String(error instanceof Error ? error.message : error).slice(0, 180))
        });
      } catch (writeError) {
        console.error("Could not persist admin push test failure", String(writeError).slice(0, 180));
      }
      console.error("Admin push test processing failed", String(error).slice(0, 240));
    }
  }
}
async function claimScheduledNotificationCampaign(env,token,doc,documentPath) {
  const status=val(doc,"status");
  const processingAt=Date.parse(String(val(doc,"processingAt")||""));
  const staleProcessing=status==="processing" && Number.isFinite(processingAt) && Date.now()-processingAt>10*60*1000;
  if(status!=="scheduled" && !staleProcessing) return false;
  if(!doc.updateTime) {
    console.error("Scheduled notification campaign has no updateTime; refusing an unsafe claim");
    return false;
  }
  const fields={status:strField("processing"),processingAt:strField(new Date().toISOString())};
  const mask=Object.keys(fields).map(key=>"updateMask.fieldPaths="+encodeURIComponent(key)).join("&");
  const precondition="currentDocument.updateTime="+encodeURIComponent(doc.updateTime);
  const result=await firestore(env,token,documentPath+"?"+mask+"&"+precondition,{method:"PATCH",body:JSON.stringify({fields})});
  return result.status===200;
}

async function processScheduledNotificationCampaigns(env,token) {
  const docs=await listDocuments(env,token,"scheduledNotificationCampaigns");
  const now=Date.now();
  let processed=0,delivered=0,failed=0;
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const db=encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  for(const doc of docs) {
    const fields=doc.fields || {};
    const get=(key)=>decodeFirestoreValue(fields[key]);
    const scheduledTime=Date.parse(get("scheduledAt")||"");
    if(!Number.isFinite(scheduledTime) || scheduledTime>now) continue;
    const nextAttemptAt=Date.parse(get("nextAttemptAt")||"");
    if(Number.isFinite(nextAttemptAt) && nextAttemptAt>now) continue;
    const campaignId=doc.name.split("/").pop();
    const campaignPath="/projects/"+project+"/databases/"+db+"/documents/scheduledNotificationCampaigns/"+encodeURIComponent(campaignId);
    if(!(await claimScheduledNotificationCampaign(env,token,doc,campaignPath))) continue;

    const recipients=Array.isArray(get("recipients"))?get("recipients"):[];
    const sentAt=new Date(now).toISOString();
    const campaignFields={
      id:{stringValue:campaignId},
      title:{stringValue:String(get("title")||"").slice(0,120)},
      body:{stringValue:String(get("body")||"").slice(0,2000)},
      category:{stringValue:String(get("category")||"general")},
      type:{stringValue:String(get("type")||"admin_message")},
      targetScope:{stringValue:String(get("targetScope")||"group")},
      senderUid:{stringValue:String(get("senderUid")||"")},
      senderEmail:{stringValue:String(get("senderEmail")||"")},
      recipientCount:{integerValue:String(recipients.length)},
      deliveredCount:{integerValue:"0"},
      failedCount:{integerValue:"0"},
      createdAt:{stringValue:sentAt},
      updatedAt:{stringValue:sentAt}
    };
    if(get("targetRoute")) campaignFields.targetRoute={stringValue:String(get("targetRoute"))};
    await createDocumentIfMissing(env,token,"/projects/"+project+"/databases/"+db+"/documents/notificationCampaigns?documentId="+encodeURIComponent(campaignId),campaignFields);

    let campaignDelivered=0,campaignFailed=0;
    for(const recipient of recipients) {
      const uid=String(recipient?.id||"");
      if(!uid || uid.length>128 || !/^[a-zA-Z0-9_-]+$/.test(uid)) { campaignFailed++; continue; }
      const recipientName=String(recipient.displayName||"عميل الوكيل").slice(0,120);
      const deliveryPath="/projects/"+project+"/databases/"+db+"/documents/notificationCampaigns/"+encodeURIComponent(campaignId)+"/deliveries/"+encodeURIComponent(uid);
      const inboxPath="/projects/"+project+"/databases/"+db+"/documents/customers/"+encodeURIComponent(uid)+"/inbox/"+encodeURIComponent(campaignId);
      try {
        const existing=await firestore(env,token,deliveryPath);
        const existingFields=existing.data?.fields || {};
        const deliveryExists=Boolean(existing.data?.name);
        const existingStatus=decodeFirestoreValue(existingFields.status);
        let pushStatus=decodeFirestoreValue(existingFields.pushStatus);

        if(!deliveryExists || existingStatus!=="sent") {
          const inboxFields={
            title:{stringValue:String(get("title")||"").slice(0,120)},
            body:{stringValue:String(get("body")||"").slice(0,2000)},
            category:{stringValue:String(get("category")||"general")},
            type:{stringValue:String(get("type")||"admin_message")},
            createdAt:{stringValue:sentAt},
            senderUid:{stringValue:String(get("senderUid")||"")},
            isRead:{booleanValue:false},
            openedAt:{nullValue:null},
            readAt:{nullValue:null},
            campaignId:{stringValue:campaignId},
            targetScope:{stringValue:String(get("targetScope")||"group")},
            dedupeKey:{stringValue:(`campaign:${campaignId}:${uid}`).slice(0,160)}
          };
          if(get("targetRoute")) inboxFields.targetRoute={stringValue:String(get("targetRoute"))};
          await createDocumentIfMissing(env,token,inboxPath,inboxFields);
          const deliveryFields={
            campaignId:{stringValue:campaignId},
            recipientUid:{stringValue:uid},
            recipientName:{stringValue:recipientName},
            status:{stringValue:"sent"},
            sentAt:{stringValue:sentAt},
            isRead:{booleanValue:false},
            openedAt:{nullValue:null},
            readAt:{nullValue:null},
            pushStatus:{stringValue:"pending"},
            pushAttempts:{integerValue:"0"}
          };
          if(deliveryExists) {
            await patchDocument(env,token,deliveryPath,{
              status:{stringValue:"sent"},
              sentAt:{stringValue:sentAt},
              pushStatus:pushStatus?{stringValue:String(pushStatus)}:{stringValue:"pending"}
            });
            if(!pushStatus) pushStatus="pending";
          } else {
            await createDocumentIfMissing(env,token,
              "/projects/"+project+"/databases/"+db+"/documents/notificationCampaigns/"+encodeURIComponent(campaignId)+"/deliveries?documentId="+encodeURIComponent(uid),
              deliveryFields);
            pushStatus="pending";
          }
        }
        campaignDelivered++;

        // A durable per-recipient receipt prevents cron retries from sending
        // the same push again after the inbox write has already succeeded.
        if(pushStatus!=="sent") {
          const pushResult=await sendPushToUid(env,token,uid,get("title")||"رسالة من الوكيل",get("body")||"لديك تحديث جديد",{
            type:get("type")||"admin_message",
            url:get("targetRoute")==="my-bookings"?"/my-bookings":"/",
            eventId:campaignId
          });
          const previousAttempts=Number(decodeFirestoreValue(existingFields.pushAttempts))||0;
          if(isPushDeliveryComplete(pushResult)) {
            await patchDocument(env,token,deliveryPath,{
              pushStatus:{stringValue:"sent"},
              pushSentAt:{stringValue:new Date().toISOString()},
              pushTargetCount:{integerValue:String(pushResult.targets)},
              pushSentCount:{integerValue:String(pushResult.sent)},
              pushAttempts:{integerValue:String(previousAttempts+1)}
            });
          } else {
            campaignFailed++;
            await patchDocument(env,token,deliveryPath,{
              pushStatus:{stringValue:"pending"},
              pushAttempts:{integerValue:String(previousAttempts+1)},
              pushLastAttemptAt:{stringValue:new Date().toISOString()}
            });
          }
        }
      } catch(error) {
        campaignFailed++;
        console.error("Scheduled notification recipient delivery failed",{campaignId,uid,error:String(error).slice(0,240)});
      }
    }

    const completedAt=new Date().toISOString();
    const attempts=(Number(get("attempts"))||0)+1;
    const retryDelayMinutes=Math.min(60,Math.pow(2,Math.min(attempts-1,6)));
    await patchDocument(env,token,"/projects/"+project+"/databases/"+db+"/documents/notificationCampaigns/"+encodeURIComponent(campaignId),{
      deliveredCount:{integerValue:String(campaignDelivered)},
      failedCount:{integerValue:String(campaignFailed)},
      updatedAt:{stringValue:completedAt}
    });
    await patchDocument(env,token,campaignPath,{
      deliveredCount:{integerValue:String(campaignDelivered)},
      failedCount:{integerValue:String(campaignFailed)},
      updatedAt:{stringValue:completedAt},
      status:{stringValue:campaignFailed===0?"sent":"scheduled"},
      processingAt:{nullValue:null},
      attempts:{integerValue:String(attempts)},
      ...(campaignFailed===0?{sentAt:{stringValue:completedAt}}:{nextAttemptAt:{stringValue:new Date(now+retryDelayMinutes*60*1000).toISOString()}})
    });
    processed++;
    delivered+=campaignDelivered;
    failed+=campaignFailed;
  }
  if(processed) console.log("Scheduled notification campaigns processed",{processed,delivered,failed});
}
async function claimCustomerCancellationEvent(env, token, doc, documentPath) {
  const status = val(doc, "status");
  const processingAt = Date.parse(String(val(doc, "processingAt") || ""));
  const staleProcessing = status === "processing" && Number.isFinite(processingAt) &&
    Date.now() - processingAt > 10 * 60 * 1000;
  if (status !== "pending" && !staleProcessing) return false;
  if (!doc.updateTime) {
    console.error("Customer cancellation event has no updateTime; refusing an unsafe claim");
    return false;
  }
  const fields = {
    status: strField("processing"),
    processingAt: strField(new Date().toISOString())
  };
  const mask = Object.keys(fields).map(key => "updateMask.fieldPaths=" + encodeURIComponent(key)).join("&");
  const precondition = "currentDocument.updateTime=" + encodeURIComponent(doc.updateTime);
  const result = await firestore(env, token, documentPath + "?" + mask + "&" + precondition, {
    method: "PATCH",
    body: JSON.stringify({ fields })
  });
  return result.status === 200;
}

async function processCustomerBookingCancellations(env, token, recipients) {
  const docs = await listDocuments(env, token, "bookingCancellationEvents");
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const db = encodeURIComponent(env.FIRESTORE_DATABASE_ID || "(default)");
  for (const event of docs) {
    const bookingId = String(val(event, "bookingId") || "");
    const eventId = String(event.name || "").split("/").pop();
    if (!bookingId || !eventId) continue;
    const nextAttemptAt = Date.parse(String(val(event, "nextAttemptAt") || ""));
    if (Number.isFinite(nextAttemptAt) && nextAttemptAt > Date.now()) continue;
    const eventPath = "/projects/" + project + "/databases/" + db +
      "/documents/bookingCancellationEvents/" + encodeURIComponent(eventId);
    if (!(await claimCustomerCancellationEvent(env, token, event, eventPath))) continue;

    const customer = String(val(event, "customerName") || "عميل الوكيل");
    const phone = String(val(event, "customerPhone") || "");
    const from = String(val(event, "pickupLocation") || "");
    const to = String(val(event, "dropoffLocation") || "");
    const tripAt = String(val(event, "pickupDateTime") || "");
    const title = "إلغاء طلب حجز";
    const body = "ألغى العميل " + customer + (phone ? " (" + phone + ")" : "") +
      " طلب الحجز رقم " + bookingId + "\\n" + from + " ← " + to +
      (tripAt ? "\\nموعد الرحلة: " + tripAt : "");
    try {
      for (const uid of recipients) {
        await createAlert(env, token, uid, bookingId, "booking-cancelled", title, body);
      }
      await patchDocument(env, token, eventPath, {
        status: strField("processed"),
        processedAt: strField(new Date().toISOString()),
        processingAt: { nullValue: null }
      });
    } catch (error) {
      try {
        await patchDocument(env, token, eventPath, {
          status: strField("pending"),
          nextAttemptAt: strField(new Date(Date.now() + 60 * 1000).toISOString()),
          processingAt: { nullValue: null },
          lastError: strField(String(error).slice(0, 240))
        });
      } catch (releaseError) {
        console.error("Could not release customer cancellation event", {
          eventId, error: String(releaseError).slice(0, 180)
        });
      }
      console.error("Customer cancellation notification failed", {
        bookingId, error: String(error).slice(0, 240)
      });
    }
  }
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
  await processAdminPushTestRequests(env,token);
  await processScheduledNotificationCampaigns(env,token);
  await processCustomerBookingCancellations(env,token,recipients);
  const recoveryNow=Date.now();
  for(const bookingDoc of bookingDocs) {
    try { await ensureRecentCustomerBookingReceipt(env,token,bookingDoc,recoveryNow); }
    catch(error) { console.error('Customer booking receipt recovery failed',{bookingId:bookingDoc.name?.split('/').pop(),error:String(error).slice(0,220)}); }
  }
  await processPushQueue(env,token);
  const now=Date.now();
  console.log("Booking reminders run started", { bookingCount: bookingDocs.length, adminCount: recipients.length });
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
    // Create the in-app alert once. Track FCM delivery separately so a device
    // enabled later, or a temporary delivery failure, does not permanently lose
    // the admin push after the inbox document already exists.
    const alertAlreadyCreated=Boolean(val(doc,"adminAlertDispatchedAt"));
    const pushAlreadyDelivered=Boolean(val(doc,"adminPushDispatchedAt"));
    const shouldCreateAlert=created>=start && !alertAlreadyCreated;
    const shouldRetryAdminPush=alertAlreadyCreated && !pushAlreadyDelivered;
    if(shouldCreateAlert || shouldRetryAdminPush) {
      const lateBookingAlert=now-created>5*60*1000;
      const bookingAlertTitle=lateBookingAlert?"حجز جديد — تنبيه متأخر":"حجز رحلة جديد";
      const bookingAlertBody="تم تسجيل حجز جديد للعميل "+customer+"\\n"+from+" ← "+to+"\\nموعد الرحلة: "+(val(doc,"pickupDateTime")||"—")+(lateBookingAlert?"\\nملاحظة: وصل التنبيه متأخرًا بسبب تأخر المعالجة.":"");
      let allAdminPushesDelivered=recipients.length>0;
      for(const uid of recipients) {
        const delivery=await createAlert(env,token,uid,id,"booking-created",bookingAlertTitle,bookingAlertBody);
        if(!delivery.pushSent) allAdminPushesDelivered=false;
      }
      if(shouldCreateAlert) await markBookingAlertDispatched(env,token,id,new Date().toISOString());
      if(allAdminPushesDelivered) await markBookingPushDispatched(env,token,id,new Date().toISOString());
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
  console.log("Booking reminders run completed", { bookingCount: bookingDocs.length, adminCount: recipients.length, completedAt: new Date().toISOString() });
}
export default {
  async scheduled(controller,env,ctx) { ctx.waitUntil(run(env).catch(error => { console.error('Booking reminder scheduled run failed', String(error).slice(0,500)); })); },
  async fetch() { return new Response("Al Wakeel booking reminders worker"); }
};
