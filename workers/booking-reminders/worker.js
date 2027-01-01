import { calculateServerDailyRentalPricing, calculateServerTransferPricing, decodeFirestoreDocument, normalizeServerLocation, resolvePricingEndpointFromLabels } from "./booking-pricing.js";
import { BOOKING_TIMING_MINUTES, DAILY_RENTAL_FARES } from "../../shared/pricing-fares.js";

const API = "https://firestore.googleapis.com/v1";
const HOUR = 60 * 60 * 1000;
const BOOKING_CONSENT_VERSION = "booking-consent-v1";
// A push that cannot be delivered (dead device token, revoked permission) must
// stop. With the 60-minute backoff cap this is roughly a day of retries; after
// that the item is marked failed so a cron run stops paying for it.
const MAX_PUSH_ATTEMPTS = 24;
// A comfort sedan carries up to three passengers; the booking form and the
// category page both state the same limit.
const COMFORT_SEDAN_CAPACITY = 3;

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
export function safeFirestoreErrorDetail(message) {
  return String(message || "")
    .replace(/projects\/[A-Za-z0-9._-]+\/databases\/[^\s/'"]+\/documents\/[^\s'"]+/g, "<firestore-document>")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "<email>")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "<phone>")
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, "<token>")
    .replace(/(['"])[^'"]{32,}\1/g, "<value>")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

export function safeCustomerDirectoryMigrationDetail(error) {
  const message = String(error?.message || "");
  return message.match(/\bdetail=(.*)$/)?.[1]?.slice(0, 160) || "";
}

async function firestore(env, token, path, options={}) {
  const response = await fetch(API+path,{...options,headers:{authorization:"Bearer "+token,"content-type":"application/json",...(options.headers||{})}});
  if (!response.ok && response.status !== 409 && response.status !== 404) {
    const body = await response.text();
    let backendStatus = "";
    let backendMessage = "";
    let field = "";
    try {
      const payload = JSON.parse(body);
      backendStatus = String(payload?.error?.status || "");
      backendMessage = String(payload?.error?.message || "");
      const violations = (payload?.error?.details || []).flatMap((detail) => detail?.fieldViolations || []);
      field = String(violations[0]?.field || "");
    } catch {}
    if (!backendStatus) backendStatus = body.match(/"status"\s*:\s*"([A-Z][A-Z0-9_]{1,63})"/)?.[1] || "";
    if (!field) field = body.match(/"field"\s*:\s*"([A-Za-z0-9_.\[\]]{1,128})"/)?.[1] || "";
    const safeStatus = /^[A-Z][A-Z0-9_]{1,63}$/.test(backendStatus) ? backendStatus : "unknown";
    const safeField = /^[A-Za-z0-9_.\[\]]{1,128}$/.test(field) ? " field=" + field : "";
    const safeDetail = safeFirestoreErrorDetail(backendMessage);
    throw new Error("Firestore REST " + response.status + ": " + safeStatus + safeField + (safeDetail ? " detail=" + safeDetail : ""));
  }
  return {status:response.status,data:response.status===409?null:await response.json().catch(()=>null)};
}
/**
 * The Firestore database that holds the bookings, the panel's data and the
 * worker's own state.
 *
 * Production runs on a named database, not "(default)". This used to fall back
 * to "(default)" whenever the binding was missing: every booking then went to a
 * database the panel never reads, while the customer still saw "request sent".
 * A missing binding is a hard error now, so the request is refused with a 503
 * and the reason is logged, instead of accepting a booking that cannot be found.
 */
export function firestoreDatabase(env) {
  const databaseId = String(env?.FIRESTORE_DATABASE_ID ?? "").trim();
  if (!databaseId) {
    const error = new Error("firestore_database_id_missing");
    error.code = "firestore_database_id_missing";
    throw error;
  }
  return encodeURIComponent(databaseId);
}
async function listDocuments(env,token,collectionName) {
  const db=firestoreDatabase(env);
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

function cairoLocalMinute(timestamp) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date(timestamp));
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return value.year + "-" + value.month + "-" + value.day + "T" + value.hour + ":" + value.minute;
}

export function buildBookingScanPlan(now = Date.now(), lastSuccessfulScanAt = null) {
  const storedCursor = Date.parse(String(lastSuccessfulScanAt || ""));
  const hasStoredCursor = Number.isFinite(storedCursor);
  const cursor = hasStoredCursor ? storedCursor : now - 24 * HOUR;
  const createdFrom = new Date(Math.max(0, cursor - (hasStoredCursor ? 2 * 60 * 1000 : 0))).toISOString();
  const createdTo = new Date(now).toISOString();
  // Five-minute cron cadence with a bounded overlap for scheduler jitter and one delayed run.
  const dueWindows = [24 * HOUR, 12 * HOUR, 0].map(offset => ({
    from: cairoLocalMinute(now + offset - 7 * 60 * 1000),
    to: cairoLocalMinute(now + offset)
  }));
  return { createdFrom, createdTo, dueWindows };
}

function stringFieldFilter(fieldPath, op, value) {
  return { fieldFilter: { field: { fieldPath }, op, value: { stringValue: value } } };
}

function booleanFieldFilter(fieldPath, op, value) {
  return { fieldFilter: { field: { fieldPath }, op, value: { booleanValue: value } } };
}

function andFilters(...filters) {
  return { compositeFilter: { op: "AND", filters } };
}

async function queryDocumentsByStatuses(env, token, collectionName, statuses, extraFilters = []) {
  // One Firestore IN query replaces one query per status. Besides reducing
  // request overhead, this lowers the minimum billed reads for empty queues.
  if (!Array.isArray(statuses) || statuses.length === 0) return [];
  const statusFilter = {
    fieldFilter: {
      field: { fieldPath: "status" },
      op: "IN",
      value: { arrayValue: { values: statuses.map(status => ({ stringValue: status })) } }
    }
  };
  const where = extraFilters.length ? andFilters(statusFilter, ...extraFilters) : statusFilter;
  return queryDocuments(env, token, collectionName, where);
}

async function queryDocuments(env, token, collectionName, where) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path = "/projects/" + project + "/databases/" + db + "/documents:runQuery";
  const result = await firestore(env, token, path, {
    method: "POST",
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collectionName }], where } })
  });
  return (Array.isArray(result.data) ? result.data : [])
    .map(row => row?.document)
    .filter(document => document?.name);
}

function dateWindowOrFilter(fieldPath, windows) {
  return {
    compositeFilter: {
      op: "OR",
      filters: windows.map(window => ({
        compositeFilter: {
          op: "AND",
          filters: [
            stringFieldFilter(fieldPath, "GREATER_THAN_OR_EQUAL", window.from),
            stringFieldFilter(fieldPath, "LESS_THAN_OR_EQUAL", window.to)
          ]
        }
      }))
    }
  };
}

async function loadBookingScanCursor(env, token, now) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const documentPath = "/projects/" + project + "/databases/" + db + "/documents/workerState/booking-scan-cursor";
  const result = await firestore(env, token, documentPath);
  const value = Date.parse(String(val(result.data, "lastSuccessfulBookingScanAt") || ""));
  return Number.isFinite(value) ? new Date(value).toISOString() : new Date(now - 24 * HOUR).toISOString();
}

/**
 * The last successful cron run, or null when the worker has never recorded one.
 * The admin dashboard and the scheduled health check both read this through
 * /health so a stopped worker is visible instead of silent.
 */
async function readBookingScanCursor(env, token) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const documentPath = "/projects/" + project + "/databases/" + db + "/documents/workerState/booking-scan-cursor";
  const result = await firestore(env, token, documentPath);
  const value = Date.parse(String(val(result.data, "lastSuccessfulBookingScanAt") || ""));
  return Number.isFinite(value) ? new Date(value).toISOString() : null;
}

const CUSTOMER_DIRECTORY_MIGRATION_ID = "customerDirectoryProfilesV1";
const CUSTOMER_DIRECTORY_MIGRATION_PAGE_SIZE = 250;

async function readCustomerDirectoryMigrationStatus(env, token) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path = "/projects/" + project + "/databases/" + db + "/documents/systemMigrations/" + CUSTOMER_DIRECTORY_MIGRATION_ID;
  const result = await firestore(env, token, path);
  if (result.status === 404) return { status: "not_started", pass: 1, scanned: 0, copied: 0 };
  return {
    status: String(val(result.data, "status") || "running"),
    pass: Number(val(result.data, "pass")) || 1,
    scanned: Number(val(result.data, "scanned")) || 0,
    copied: Number(val(result.data, "copied")) || 0,
    updatedAt: val(result.data, "updatedAt") || null,
    completedAt: val(result.data, "completedAt") || null,
    lastError: val(result.data, "lastError") || null,
    lastErrorAt: val(result.data, "lastErrorAt") || null,
    lastErrorDetail: val(result.data, "lastErrorDetail") || null
  };
}

function customerDirectoryMigrationStageError(stage, error) {
  return new Error(stage + ": " + String(error?.message || "unknown"));
}

export function safeCustomerDirectoryMigrationError(error) {
  const message = String(error?.message || "");
  const stage = message.match(/^(customer_directory_(?:list|baseline_create|commit)):/)?.[1] || "customer_directory_backfill";
  const detail = message.replace(/^(customer_directory_(?:list|baseline_create|commit)):\s*/, "");
  const firestoreStatus = detail.match(/^Firestore REST (\d{3})/);
  if (firestoreStatus) {
    const parsed = detail.match(/^Firestore REST \d{3}:\s*([A-Z][A-Z0-9_]{1,63})(?:\s+field=([A-Za-z0-9_.\[\]]{1,128}))?/);
    if (parsed) {
      const fieldCode = parsed[2] ? "_" + parsed[2].replace(/[^A-Za-z0-9]+/g, "_").toLowerCase() : "";
      return stage + "_" + parsed[1].toLowerCase() + fieldCode;
    }
    return stage + "_firestore_rest_" + firestoreStatus[1];
  }
  const oauthStatus = detail.match(/^Google OAuth token exchange failed: (\d{3})/);
  if (oauthStatus) return stage + "_google_oauth_" + oauthStatus[1];
  if (detail.includes("firestore_database_id_missing")) return stage + "_firestore_database_id_missing";
  return stage + "_failed";
}

export async function runCustomerDirectoryBackfill(env, token) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const root = "/projects/" + project + "/databases/" + db + "/documents";
  // REST request URLs begin with '/', but Firestore Write.document.name must
  // be a resource name beginning with 'projects/' (no leading slash).
  const documentNameRoot = root.replace(/^\//, "");
  const markerPath = root + "/systemMigrations/" + CUSTOMER_DIRECTORY_MIGRATION_ID;
  const markerDocumentName = documentNameRoot + "/systemMigrations/" + CUSTOMER_DIRECTORY_MIGRATION_ID;
  const stateResult = await firestore(env, token, markerPath);
  const state = stateResult.status === 404 ? {
    status: "running", pass: 1, nextPageToken: "", scanned: 0, copied: 0
  } : {
    status: String(val(stateResult.data, "status") || "running"),
    pass: Number(val(stateResult.data, "pass")) || 1,
    nextPageToken: String(val(stateResult.data, "nextPageToken") || ""),
    scanned: Number(val(stateResult.data, "scanned")) || 0,
    copied: Number(val(stateResult.data, "copied")) || 0
  };
  if (state.status === "complete") return { ...state, skipped: true };

  const query = new URLSearchParams({ pageSize: String(CUSTOMER_DIRECTORY_MIGRATION_PAGE_SIZE) });
  if (state.nextPageToken) query.set("pageToken", state.nextPageToken);
  let page;
  try {
    page = await firestore(env, token, root + "/customers?" + query.toString());
  } catch (error) {
    throw customerDirectoryMigrationStageError("customer_directory_list", error);
  }
  const documents = page.data?.documents || [];
  const now = new Date().toISOString();
  const writes = [];
  for (const document of documents) {
    const uid = String(document.name || "").split("/").pop();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) continue;
    const source = document.fields || {};
    const displayName = String(source.displayName?.stringValue || "عميل الوكيل").trim().slice(0, 80) || "عميل الوكيل";
    const phone = String(source.phone?.stringValue || "").trim().slice(0, 35);
    const updatedAt = String(source.updatedAt?.stringValue || now).slice(0, 40);
    const fields = {
      displayName: strField(displayName),
      phone: strField(phone),
      updatedAt: strField(updatedAt)
    };
    // Legacy email verification cannot be inferred from a customer profile.
    // Only the live authenticated dual-write may add a verified email address.
    writes.push({
      update: { name: documentNameRoot + "/customerDirectoryProfiles/" + encodeURIComponent(uid), fields },
      updateMask: { fieldPaths: ["displayName", "phone", "updatedAt"] }
    });
  }

  const nextPageToken = String(page.data?.nextPageToken || "");
  let nextPass = state.pass;
  let nextStatus = "running";
  if (!nextPageToken) {
    if (state.pass < 2) nextPass = state.pass + 1;
    else nextStatus = "complete";
  }
  const scanned = state.scanned + documents.length;
  const copied = state.copied + writes.length;
  const markerFields = {
    status: strField(nextStatus),
    pass: { integerValue: String(nextPass) },
    nextPageToken: strField(nextStatus === "complete" || nextPass !== state.pass ? "" : nextPageToken),
    scanned: { integerValue: String(scanned) },
    copied: { integerValue: String(copied) },
    updatedAt: strField(now),
    lastError: strField(""),
    lastErrorAt: strField(""),
    lastErrorDetail: strField("")
  };
  if (nextStatus === "complete") markerFields.completedAt = strField(now);
  writes.push({
    update: { name: markerDocumentName, fields: markerFields },
    updateMask: { fieldPaths: Object.keys(markerFields) }
  });

  if (stateResult.status === 404) {
    // Create only a baseline cursor. The page's directory writes and cursor
    // advancement then commit atomically, so a failed batch is replayed safely.
    const collectionPath = root + "/systemMigrations?documentId=" + CUSTOMER_DIRECTORY_MIGRATION_ID;
    const baseline = {
      status: strField("running"),
      pass: { integerValue: "1" },
      nextPageToken: strField(""),
      scanned: { integerValue: "0" },
      copied: { integerValue: "0" },
      updatedAt: strField(now),
      lastError: strField(""),
      lastErrorAt: strField("")
    };
    let create;
    try {
      create = await firestore(env, token, collectionPath, {
        method: "POST",
        body: JSON.stringify({ fields: baseline })
      });
    } catch (error) {
      throw customerDirectoryMigrationStageError("customer_directory_baseline_create", error);
    }
    if (create.status === 409) {
      console.log("Customer directory backfill cursor was initialized by another scheduled run; retrying next cron.");
      return { status: "running", skipped: true };
    }
  }
  try {
    await firestore(env, token, root + ":commit", {
      method: "POST",
      body: JSON.stringify({ writes })
    });
  } catch (error) {
    throw customerDirectoryMigrationStageError("customer_directory_commit", error);
  }

  const result = { status: nextStatus, pass: nextPass, scanned, copied, pageSize: documents.length };
  console.log("Customer directory backfill progress", result);
  return result;
}
async function workerHealthResponse(env) {
  // The database name is not a secret (it ships in the public client config) and
  // it is the one thing that silently broke bookings, so /health states it.
  const databaseId = String(env?.FIRESTORE_DATABASE_ID ?? "").trim();
  if (!databaseId) {
    console.error("Health check: FIRESTORE_DATABASE_ID is not set; the worker cannot read or write bookings");
    return jsonResponse({ ok: false, service: "al-wakeel-booking-reminders", databaseId: null, error: "firestore_database_id_missing" }, 503);
  }
  let lastSuccessfulBookingScanAt = null;
  let customerDirectoryMigration = { status: "unavailable" };
  try {
    const token = await accessToken(env);
    [lastSuccessfulBookingScanAt, customerDirectoryMigration] = await Promise.all([
      readBookingScanCursor(env, token),
      readCustomerDirectoryMigrationStatus(env, token)
    ]);
  } catch (error) {
    // A successful HTTP response must mean Firestore state was actually read.
    // Otherwise deploy gates can wait indefinitely on a fabricated "healthy" response.
    const message = String(error?.message || "");
    const safeError = message.match(/^(?:Firestore REST \d{3}|Google OAuth token exchange failed: \d{3}|firestore_database_id_missing)/)?.[0]
      || "worker_state_read_failed";
    console.error("Health check could not read Worker state", safeError);
    return jsonResponse({
      ok: false,
      service: "al-wakeel-booking-reminders",
      databaseId,
      lastSuccessfulBookingScanAt: null,
      customerDirectoryMigration: { status: "unavailable" },
      error: safeError
    }, 503);
  }
  return jsonResponse({
    ok: true,
    service: "al-wakeel-booking-reminders",
    databaseId,
    lastSuccessfulBookingScanAt,
    customerDirectoryMigration
  }, 200);
}
async function saveBookingScanCursor(env, token, scannedAt) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const documentPath = "/projects/" + project + "/databases/" + db + "/documents/workerState/booking-scan-cursor";
  const collectionPath = "/projects/" + project + "/databases/" + db + "/documents/workerState?documentId=booking-scan-cursor";
  const fields = { lastSuccessfulBookingScanAt: strField(scannedAt) };
  const existing = await firestore(env, token, documentPath);
  if (existing.status === 404) {
    const created = await firestore(env, token, collectionPath, { method: "POST", body: JSON.stringify({ fields }) });
    if (created.status === 409) await patchDocument(env, token, documentPath, fields);
    else if (![200, 201].includes(created.status)) throw new Error("booking_scan_cursor_create_failed");
    return;
  }
  const currentCursor = Date.parse(String(val(existing.data, "lastSuccessfulBookingScanAt") || ""));
  if (Number.isFinite(currentCursor) && currentCursor >= Date.parse(scannedAt)) return;
  await patchDocument(env, token, documentPath, fields);
}

export function hasValidBookingConsent(record) {
  return record?.privacyConsentAccepted === true &&
    record?.privacyConsentVersion === BOOKING_CONSENT_VERSION;
}
export function isPushDeliveryComplete(result) {
  return Number(result?.targets) > 0 && Number(result?.sent) === Number(result?.targets);
}

// FCM answers with UNREGISTERED for a token it has dropped and with NOT_FOUND
// for a token that never existed in this project (a token copied from another
// project, or one removed by FCM cleanup). Neither can ever receive a message,
// so both are dead registrations and both get removed.
export const DEAD_FCM_TOKEN_CODES = ["UNREGISTERED", "NOT_FOUND"];

export function isUnregisteredFcmTokenError(payload) {
  if (!payload || typeof payload !== "object") return false;
  const details = Array.isArray(payload.error?.details) ? payload.error.details : [];
  const fromDetails = details.some(detail =>
    detail?.["@type"] === "type.googleapis.com/google.firebase.fcm.v1.FcmError" &&
    DEAD_FCM_TOKEN_CODES.includes(detail?.errorCode)
  );
  if (fromDetails) return true;
  return payload.error?.status === "NOT_FOUND";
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
async function loadFcmTokensForUid(env, accessToken, uid, tokenIndex) {
  if (!uid) return [];
  if (tokenIndex?.has(uid)) return tokenIndex.get(uid);
  try {
    const documents = await queryDocuments(
      env,
      accessToken,
      "fcmTokens",
      stringFieldFilter("uid", "EQUAL", uid)
    );
    const validDocuments = documents.filter(document => val(document, "token"));
    tokenIndex?.set(uid, validDocuments);
    return validDocuments;
  } catch (error) {
    console.error("Could not load FCM device tokens for recipient; push delivery will be deferred", {
      uid,
      error: String(error).slice(0, 220)
    });
    tokenIndex?.set(uid, []);
    return [];
  }
}
export function parseCairoLocal(value) {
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

const STANDARD_BOOKING_NOTICE_MINUTES = BOOKING_TIMING_MINUTES.standardNotice;
const AIRPORT_BOOKING_NOTICE_MINUTES = BOOKING_TIMING_MINUTES.airportNotice;
const RETURN_DEPARTURE_GAP_MINUTES = BOOKING_TIMING_MINUTES.returnGap;

function isValidCairoDateTime(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText), month = Number(monthText), day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// One airport vocabulary for every check: the booking-notice rule and the
// reverse-geocoder identity check must agree on what an airport is.
const AIRPORT_LABEL_PATTERN = /(?:مطار|\bairport\b|\b(?:HBE|CAI|SPX|DBB|HEAL)\b)/i;

export function isAirportBookingLocation(value) {
  const normalized = normalizeServerLocation(value);
  return normalized.endsWith("-airport") ||
    AIRPORT_LABEL_PATTERN.test(String(value ?? ""));
}

export function validateServerBookingSchedule(record, now = Date.now()) {
  const pickupValue = String(record?.pickupDateTime || "");
  if (!isValidCairoDateTime(pickupValue)) return { valid: false, reason: "invalid_pickup_datetime" };
  const pickupAt = parseCairoLocal(pickupValue);
  const pickupIsAirport = isAirportBookingLocation(record?.pickupLocation) || isAirportBookingLocation(record?.dropoffLocation);
  const pickupNotice = (pickupIsAirport ? AIRPORT_BOOKING_NOTICE_MINUTES : STANDARD_BOOKING_NOTICE_MINUTES) * 60_000;
  if (pickupAt - now < pickupNotice) {
    return { valid: false, reason: pickupIsAirport ? "airport_booking_notice_too_short" : "booking_notice_too_short" };
  }

  if (record?.hasReturnTrip === true) {
    const returnValue = String(record.returnPickupDateTime || "");
    if (!String(record.returnPickupLocation || "").trim() ||
        !String(record.returnDropoffLocation || "").trim() ||
        !isValidCairoDateTime(returnValue)) return { valid: false, reason: "invalid_return_datetime" };
    const returnAt = parseCairoLocal(returnValue);
    if (returnAt - pickupAt < RETURN_DEPARTURE_GAP_MINUTES * 60_000) {
      return { valid: false, reason: "return_departure_gap_too_short" };
    }
    const returnIsAirport = isAirportBookingLocation(record.returnPickupLocation) || isAirportBookingLocation(record.returnDropoffLocation);
    const returnNotice = (returnIsAirport ? AIRPORT_BOOKING_NOTICE_MINUTES : STANDARD_BOOKING_NOTICE_MINUTES) * 60_000;
    if (returnAt - now < returnNotice) {
      return { valid: false, reason: returnIsAirport ? "return_airport_booking_notice_too_short" : "return_booking_notice_too_short" };
    }
  }
  return { valid: true, reason: null };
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
async function sendPushToUid(env, accessToken, uid, title, body, data = {}, tokenIndex) {
  const targets = await loadFcmTokensForUid(env, accessToken, uid, tokenIndex);
  let sent = 0;
  // FCM's own message ids are the only proof a push was accepted, as opposed to
  // written to Firestore. They are recorded on the alert document.
  const messageIds = [];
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
      try { const accepted = await response.clone().json(); if (accepted?.name) messageIds.push(String(accepted.name)); } catch {}
    }
    else {
      const errorText = await response.text();
      let errorPayload = null;
      try { errorPayload = JSON.parse(errorText); } catch {}
      // FCM's UNREGISTERED response is definitive: this device token can
      // never receive another message. Remove only that token document;
      // INVALID_ARGUMENT is intentionally retained because it can indicate
      // a malformed message payload rather than a stale registration.
      const tokenDocumentName = String(target?.name || "");
      if (isUnregisteredFcmTokenError(errorPayload) &&
          /^projects\/[^/]+\/databases\/[^/]+\/documents\/fcmTokens\/[^/]+$/.test(tokenDocumentName)) {
        try {
          await firestore(env, accessToken, "/" + tokenDocumentName, { method: "DELETE" });
          console.log("Removed unregistered FCM device token", { uid });
        } catch (cleanupError) {
          console.error("Could not remove unregistered FCM token", { uid, error: String(cleanupError).slice(0, 180) });
        }
      }
      console.error("FCM delivery failed", { uid, status: response.status, error: errorText.slice(0, 300) });
    }
  }
  console.log("FCM delivery result", { targetCount: targets.length, sentCount: sent });
  return { targets: targets.length, sent, messageIds };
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
  const db=firestoreDatabase(env);
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path="/projects/"+project+"/databases/"+db+"/documents/bookings/"+encodeURIComponent(bookingId)+"?updateMask.fieldPaths=customerReceiptPushAcceptedAt";
  await firestore(env,token,path,{method:"PATCH",body:JSON.stringify({fields:{customerReceiptPushAcceptedAt:strField(acceptedAt)}})});
}

// A lock screen is a public surface. Push text carries the booking reference
// and what happened; names, phones, pickup points and destinations stay inside
// the app.
export function bookingReceiptPushBody(bookingId) {
  return ("حجزك رقم #" + String(bookingId).slice(0, 8) + ": تم استلام طلب الحجز. التفاصيل في «حجوزاتي».").slice(0, 180);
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
  // The inbox keeps the full sentence. The device push does not: a lock screen
  // is public, so it carries the booking reference only.
  const pushBody=bookingReceiptPushBody(bookingId);
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const db=firestoreDatabase(env);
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
    title:strField(title),body:strField(pushBody),type:strField("booking_received"),
    targetRoute:strField("my-bookings"),createdAt:strField(new Date(createdAt).toISOString()),
    status:strField("pending"),attempts:{integerValue:"0"}
  });
  return true;
}

async function processPushQueue(env, accessToken, tokenIndex, onlyNotificationId, onlyBookingId) {
  // Read only open queue states; claimPushQueueItem rejects healthy processing leases.
  const docs = await queryDocumentsByStatuses(env, accessToken, "pushQueue", ["pending", "processing"]);
  let sentCount = 0;
  let failedCount = 0;
  for (const doc of docs) {
    const uid = val(doc, "targetUid");
    const id = doc.name.split("/").pop();
    if (onlyNotificationId && id !== onlyNotificationId) continue;
    if (onlyBookingId && String(val(doc, "bookingId") || "") !== onlyBookingId) continue;
    const bookingId = String(val(doc,"bookingId")||"");
    const isBookingReceipt = val(doc,"type")==="booking_received";
    if (!uid || !id) continue;
    const queuePath = "/projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) +
      "/databases/" + firestoreDatabase(env) +
      "/documents/pushQueue/" + encodeURIComponent(id);
    const status = val(doc, "status");
    const nextAttemptAt = Date.parse(String(val(doc, "nextAttemptAt") || ""));
    if (status === "pending" && Number.isFinite(nextAttemptAt) && nextAttemptAt > Date.now()) continue;
    try {
      if(isBookingReceipt && bookingId) {
        const bookingPath="/projects/"+encodeURIComponent(env.FIREBASE_PROJECT_ID)+
          "/databases/"+firestoreDatabase(env)+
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
          url: val(doc, "targetRoute") === "my-bookings" ? "/my-bookings/" : "/",
          eventId: id
        },
        tokenIndex
      );
      if (isPushDeliveryComplete(result)) {
        sentCount += 1;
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
      const exhausted = retryCount >= MAX_PUSH_ATTEMPTS;
      await patchDocument(env, accessToken, queuePath, exhausted ? {
        status: { stringValue: "failed" },
        attempts: { integerValue: String(retryCount) },
        lastAttemptAt: strField(new Date().toISOString()),
        failedAt: strField(new Date().toISOString()),
        failureReason: strField("push_delivery_unavailable"),
        lastDeliveryCount: { integerValue: "0" }
      } : {
        status: { stringValue: "pending" },
        attempts: { integerValue: String(retryCount) },
        lastAttemptAt: strField(new Date().toISOString()),
        nextAttemptAt: strField(new Date(Date.now() + delayMinutes * 60 * 1000).toISOString()),
        lastDeliveryCount: { integerValue: "0" }
      });
      failedCount += 1;
      if (exhausted) console.error("Push queue item gave up after the attempt cap", { id, attempts: retryCount });
    } catch (error) {
      console.error("Push queue item processing failed", { id, error: String(error).slice(0, 240) });
      try {
        const retryCount = (Number(val(doc, "attempts")) || 0) + 1;
        const delayMinutes = Math.min(60, Math.pow(2, Math.min(retryCount - 1, 6)));
        const exhausted = retryCount >= MAX_PUSH_ATTEMPTS;
        await patchDocument(env, accessToken, queuePath, exhausted ? {
          status: { stringValue: "failed" },
          attempts: { integerValue: String(retryCount) },
          lastAttemptAt: strField(new Date().toISOString()),
          failedAt: strField(new Date().toISOString()),
          failureReason: strField("push_delivery_error")
        } : {
          status: { stringValue: "pending" },
          attempts: { integerValue: String(retryCount) },
          lastAttemptAt: strField(new Date().toISOString()),
          nextAttemptAt: strField(new Date(Date.now() + delayMinutes * 60 * 1000).toISOString())
        });
      } catch (retryError) {
        console.error("Could not release failed push queue item", { id, error: String(retryError).slice(0, 240) });
      }
      failedCount += 1;
    }
  }
  return { examined: docs.length, sent: sentCount, failed: failedCount };
}

/**
 * One small document the dashboard reads: how the last queue pass went and how
 * much is still waiting. Counts only — never a message body or a token.
 */
async function savePushQueueStats(env, token, result, pending) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const documentPath = "/projects/" + project + "/databases/" + db + "/documents/workerState/push-stats";
  const collectionPath = "/projects/" + project + "/databases/" + db + "/documents/workerState?documentId=push-stats";
  const fields = {
    updatedAt: strField(new Date().toISOString()),
    lastRunSent: { integerValue: String(result.sent) },
    lastRunFailed: { integerValue: String(result.failed) },
    pending: { integerValue: String(pending) }
  };
  const existing = await firestore(env, token, documentPath);
  if (existing.status === 404) {
    const created = await firestore(env, token, collectionPath, { method: "POST", body: JSON.stringify({ fields }) });
    if (created.status === 409) await patchDocument(env, token, documentPath, fields);
    else if (![200, 201].includes(created.status)) throw new Error("push_stats_create_failed");
    return;
  }
  await patchDocument(env, token, documentPath, fields);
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
/**
 * The order reference the customer sees, built exactly like the app builds it
 * (src/lib/whatsappBooking.ts formatBookingReference): first eight alphanumeric
 * characters of the booking id, upper case. Kept in step by the worker tests.
 */
export function formatBookingReference(bookingId) {
  return String(bookingId ?? "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 8);
}
export async function createAlert(env,token,adminUid,bookingId,eventKey,title,body,tokenIndex) {
  const id="alert_"+hash(adminUid+"|"+bookingId+"|"+eventKey);
  const db=firestoreDatabase(env);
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
  // Defer retryable delivery failures with exponential backoff. The in-app
  // alert remains available immediately; only the device push is deferred.
  if(val(notificationDoc,"pushSentAt")) return {created:result.status===200,pushSent:true};
  const pushStatus=val(notificationDoc,"pushStatus");
  const nextPushAttemptAt=Date.parse(String(val(notificationDoc,"pushNextAttemptAt")||""));
  if(pushStatus==="pending" && Number.isFinite(nextPushAttemptAt) && nextPushAttemptAt>Date.now()) {
    return {created:result.status===200,pushSent:false,deferred:true};
  }
  // Claim the push independently from inbox creation. The Firestore updateTime
  // precondition ensures only one overlapping cron invocation sends this alert.
  if(!(await claimAdminNotificationPush(env,token,notificationDoc,documentPath))) {
    return {created:result.status===200,pushSent:false};
  }
  try {
    const delivery=await sendPushToUid(env,token,adminUid,title,body,{type:eventKey,bookingId,url:"/admin/",eventId:id},tokenIndex);
    if (isPushDeliveryComplete(delivery)) {
      const sentAt=new Date().toISOString();
      const messageIds = Array.isArray(delivery.messageIds) ? delivery.messageIds : [];
      await patchDocument(env,token,documentPath,{
        pushStatus:strField("sent"),
        pushSentAt:strField(sentAt),
        pushTargetCount:{integerValue:String(delivery.targets)},
        pushSentCount:{integerValue:String(delivery.sent)},
        ...(messageIds.length?{
          pushMessageId:strField(messageIds[0]),
          pushMessageIds:{arrayValue:{values:messageIds.map(id=>({stringValue:id}))}}
        }:{})
      });
      return {created:result.status===200,pushSent:true};
    }
    // No registered device is not a retryable failure: nothing will appear on a
    // phone that was never registered, and the alert is already in the panel.
    // Record it as no_device with its reason so the panel can say so plainly
    // instead of the alert looking delivered.
    if (delivery.targets === 0) {
      await patchDocument(env,token,documentPath,{
        pushStatus:strField("no_device"),
        pushFailureReason:strField("no_registered_device"),
        pushAttempts:{integerValue:String((Number(val(notificationDoc,"pushAttempts"))||0)+1)},
        pushLastAttemptAt:strField(new Date().toISOString()),
        pushTargetCount:{integerValue:"0"},
        pushSentCount:{integerValue:"0"}
      });
      console.warn("Admin alert has no registered device",{adminUid,bookingId,eventKey});
      return {created:result.status===200,pushSent:false,noDevice:true};
    }
    const attempts=(Number(val(notificationDoc,"pushAttempts"))||0)+1;
    const delayMinutes=Math.min(60,Math.pow(2,Math.min(attempts-1,6)));
    const exhausted=attempts>=MAX_PUSH_ATTEMPTS;
    await patchDocument(env,token,documentPath,exhausted?{
      pushStatus:strField("failed"),
      pushFailureReason:strField("fcm_rejected"),
      pushAttempts:{integerValue:String(attempts)},
      pushLastAttemptAt:strField(new Date().toISOString()),
      pushFailedAt:strField(new Date().toISOString()),
      pushTargetCount:{integerValue:String(delivery.targets)},
      pushSentCount:{integerValue:String(delivery.sent)}
    }:{
      pushStatus:strField("pending"),
      pushAttempts:{integerValue:String(attempts)},
      pushLastAttemptAt:strField(new Date().toISOString()),
      pushNextAttemptAt:strField(new Date(Date.now()+delayMinutes*60*1000).toISOString()),
      pushTargetCount:{integerValue:String(delivery.targets)},
      pushSentCount:{integerValue:String(delivery.sent)}
    });
    return {created:result.status===200,pushSent:false};
  } catch(error) {
    try {
      const attempts=(Number(val(notificationDoc,"pushAttempts"))||0)+1;
      const delayMinutes=Math.min(60,Math.pow(2,Math.min(attempts-1,6)));
      const exhausted=attempts>=MAX_PUSH_ATTEMPTS;
      await patchDocument(env,token,documentPath,exhausted?{
        pushStatus:strField("failed"),
        pushFailureReason:strField("delivery_error"),
        pushAttempts:{integerValue:String(attempts)},
        pushLastAttemptAt:strField(new Date().toISOString()),
        pushFailedAt:strField(new Date().toISOString())
      }:{
        pushStatus:strField("pending"),
        pushFailureReason:strField("delivery_error"),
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
/**
 * The panel path alerts admins in the same authenticated call that flushes the
 * customer notification. If that call never lands (network, closed tab), the
 * cancellation would stay silent for the admins. This sweep closes that gap.
 *
 * It reads by updatedAt alone, a single-field range the database already
 * indexes, and filters status in code: only an admin status change stamps
 * updatedAt, so a quiet window costs zero reads and the window is bounded to 48
 * hours and 50 documents. A composite (status, updatedAt) index would be
 * cheaper still, but the CI service account is not allowed to create indexes
 * (403 on collectionGroups/-/indexes), so the sweep does not depend on one.
 */
export const ADMIN_CANCELLATION_SWEEP_HOURS = 48;
export const ADMIN_CANCELLATION_SWEEP_LIMIT = 50;

async function queryRecentlyUpdatedBookings(env, token, sinceIso, limit) {
  const db = firestoreDatabase(env);
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path = "/projects/" + project + "/databases/" + db + "/documents:runQuery";
  const result = await firestore(env, token, path, {
    method: "POST",
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "bookings" }],
        where: stringFieldFilter("updatedAt", "GREATER_THAN_OR_EQUAL", sinceIso),
        limit,
      },
    }),
  });
  return (Array.isArray(result.data) ? result.data : [])
    .map((row) => row?.document)
    .filter((document) => document?.name);
}

export async function sweepUnnotifiedAdminCancellations(env, token, tokenIndex, now = Date.now()) {
  const sinceIso = new Date(now - ADMIN_CANCELLATION_SWEEP_HOURS * 60 * 60 * 1000).toISOString();
  let documents = [];
  try {
    documents = await queryRecentlyUpdatedBookings(env, token, sinceIso, ADMIN_CANCELLATION_SWEEP_LIMIT);
  } catch (error) {
    console.error("Cancellation sweep query failed", { error: String(error).slice(0, 240) });
    return { scanned: 0, alerted: 0, failed: 0, skipped: 0 };
  }
  let alerted = 0;
  let failed = 0;
  let skipped = 0;
  for (const document of documents) {
    if (String(val(document, "status") || "") !== "cancelled") { skipped += 1; continue; }
    if (val(document, "adminCancellationAlertedAt")) { skipped += 1; continue; }
    const bookingId = String(document.name || "").split("/").pop();
    if (!bookingId) continue;
    try {
      const result = await alertAdminsAboutCancellation(env, token, bookingId, document);
      if (!result.admins) { failed += 1; continue; }
      const db = firestoreDatabase(env);
      const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
      const path = "/projects/" + project + "/databases/" + db + "/documents/bookings/" + encodeURIComponent(bookingId) + "?updateMask.fieldPaths=adminCancellationAlertedAt";
      await firestore(env, token, path, { method: "PATCH", body: JSON.stringify({ fields: { adminCancellationAlertedAt: strField(new Date(now).toISOString()) } }) });
      alerted += 1;
    } catch (error) {
      failed += 1;
      console.error("Cancellation sweep could not alert admins", { bookingId, error: String(error).slice(0, 220) });
    }
  }
  if (documents.length) {
    console.log("Cancellation sweep", { scanned: documents.length, alerted, failed, skipped, windowHours: ADMIN_CANCELLATION_SWEEP_HOURS });
  }
  return { scanned: documents.length, alerted, failed, skipped };
}

async function markBookingAlertDispatched(env,token,bookingId,dispatchedAt) {
  const db=firestoreDatabase(env);
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const path="/projects/"+project+"/databases/"+db+"/documents/bookings/"+encodeURIComponent(bookingId)+"?updateMask.fieldPaths=adminAlertDispatchedAt";
  await firestore(env,token,path,{method:"PATCH",body:JSON.stringify({fields:{adminAlertDispatchedAt:strField(dispatchedAt)}})});
}
async function markBookingPushDispatched(env,token,bookingId,dispatchedAt) {
  const db=firestoreDatabase(env);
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

async function processAdminPushTestRequests(env, token, tokenIndex) {
  // Terminal sent/failed test requests are excluded from scheduled runs.
  const docs = await queryDocumentsByStatuses(env, token, "adminPushTestRequests", ["pending", "processing"]);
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
      const tokens = await loadFcmTokensForUid(env, token, uid, tokenIndex);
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
              url: "/admin/",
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
        const detail = responseBody?.error?.message || "FCM request failed";
        await fail(detail, response.status);
        console.error("Admin push test rejected by FCM", { uid, status: response.status, detail: String(detail).slice(0, 180) });
        // Same rule as customer delivery: an UNREGISTERED token can never
        // receive another message, so remove that one document instead of
        // leaving a dead registration behind for the next send.
        const tokenDocumentName = String(target?.name || "");
        if (isUnregisteredFcmTokenError(responseBody) &&
            /^projects\/[^/]+\/databases\/[^/]+\/documents\/fcmTokens\/[^/]+$/.test(tokenDocumentName)) {
          try {
            await firestore(env, token, "/" + tokenDocumentName, { method: "DELETE" });
            console.log("Removed unregistered FCM device token after a failed push test", { uid });
          } catch (cleanupError) {
            console.error("Could not remove unregistered FCM token after a push test", { uid, error: String(cleanupError).slice(0, 180) });
          }
        }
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

async function processScheduledNotificationCampaigns(env,token,tokenIndex) {
  const now=Date.now();
  // Only active campaign states are queried; sent/cancelled campaign history is excluded.
  // The existing scheduledAt/nextAttemptAt checks and atomic claim remain authoritative.
  const docs=await queryDocumentsByStatuses(env,token,"scheduledNotificationCampaigns",["scheduled","processing"]);
  let processed=0,delivered=0,failed=0;
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const db=firestoreDatabase(env);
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

    // A scheduled campaign can outlive the administrator who created it.
    // Re-check the sender's active assignment and message/member permissions
    // at dispatch time; Firestore rules only protected the original create.
    const senderUid=String(get("senderUid")||"");
    const senderEmail=String(get("senderEmail")||"");
    let senderAdminDocument=null;
    if(senderUid && senderUid!==String(env.SUPER_ADMIN_UID||"")) {
      const senderPath="/projects/"+project+"/databases/"+db+"/documents/adminUsers/"+encodeURIComponent(senderUid);
      const senderResult=await firestore(env,token,senderPath);
      senderAdminDocument=senderResult.status===200?senderResult.data:null;
    }
    const senderAccess=decideScheduledCampaignSenderAccess({
      senderUid,
      senderEmail,
      superAdminUid:env.SUPER_ADMIN_UID,
      adminDocument:senderAdminDocument
    });
    if(senderAccess!=="allowed") {
      await patchDocument(env,token,campaignPath,{
        status:strField("cancelled"),
        updatedAt:strField(new Date().toISOString()),
        processingAt:{nullValue:null},
        cancellationReason:strField("sender_permission_revoked")
      });
      console.warn("Scheduled campaign cancelled because its sender is no longer authorized",{campaignId,senderUid,reason:senderAccess});
      continue;
    }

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

        if(deliveryExists && existingStatus==="failed") {
          campaignFailed++;
          continue;
        }
        const customerPath="/projects/"+project+"/databases/"+db+"/documents/customerDirectoryProfiles/"+encodeURIComponent(uid);
        const customerResult=await firestore(env,token,customerPath);
        if(!hasScheduledCampaignRecipient(uid,customerResult.data)) {
          if(!deliveryExists) {
            await createDocumentIfMissing(env,token,
              "/projects/"+project+"/databases/"+db+"/documents/notificationCampaigns/"+encodeURIComponent(campaignId)+"/deliveries?documentId="+encodeURIComponent(uid),{
                campaignId:{stringValue:campaignId},
                recipientUid:{stringValue:uid},
                recipientName:{stringValue:recipientName},
                status:{stringValue:"failed"},
                failureReason:{stringValue:"recipient_not_found"},
                sentAt:{stringValue:sentAt},
                pushStatus:{stringValue:"failed"},
                pushAttempts:{integerValue:"0"}
              });
          } else {
            await patchDocument(env,token,deliveryPath,{
              status:{stringValue:"failed"},
              failureReason:{stringValue:"recipient_not_found"},
              pushStatus:{stringValue:"failed"}
            });
          }
          campaignFailed++;
          continue;
        }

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
            url:get("targetRoute")==="my-bookings"?"/my-bookings/":"/",
            eventId:campaignId
          },tokenIndex);
          const previousAttempts=Number(decodeFirestoreValue(existingFields.pushAttempts))||0;
          if (isPushDeliveryComplete(pushResult)) {
            await patchDocument(env,token,deliveryPath,{
              pushStatus:{stringValue:"sent"},
              pushSentAt:{stringValue:new Date().toISOString()},
              pushTargetCount:{integerValue:String(pushResult.targets)},
              pushSentCount:{integerValue:String(pushResult.sent)},
              pushAttempts:{integerValue:String(previousAttempts+1)}
            });
          } else {
            campaignFailed++;
            const campaignAttempts=previousAttempts+1;
            await patchDocument(env,token,deliveryPath,campaignAttempts>=MAX_PUSH_ATTEMPTS?{
              pushStatus:{stringValue:"failed"},
              pushAttempts:{integerValue:String(campaignAttempts)},
              pushLastAttemptAt:{stringValue:new Date().toISOString()}
            }:{
              pushStatus:{stringValue:"pending"},
              pushAttempts:{integerValue:String(campaignAttempts)},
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
async function claimCustomerCancellationEvent(env,token,doc,documentPath) {
  const status=val(doc,"status");
  const processingAt=Date.parse(String(val(doc,"processingAt")||""));
  const staleProcessing=status==="processing" && Number.isFinite(processingAt) && Date.now()-processingAt>10*60*1000;
  if(status!=="pending" && !staleProcessing) return false;
  if(!doc.updateTime) {
    console.error("Customer cancellation event has no updateTime; refusing an unsafe claim");
    return false;
  }
  const fields={status:strField("processing"),processingAt:strField(new Date().toISOString())};
  const mask=Object.keys(fields).map(key=>"updateMask.fieldPaths="+encodeURIComponent(key)).join("&");
  const precondition="currentDocument.updateTime="+encodeURIComponent(doc.updateTime);
  const result=await firestore(env,token,documentPath+"?"+mask+"&"+precondition,{method:"PATCH",body:JSON.stringify({fields})});
  return result.status===200;
}

export async function processCustomerBookingCancellations(env,token,recipients,tokenIndex) {
  // Only pending and recoverable processing states are read; terminal events are excluded.
  const candidates=await queryDocumentsByStatuses(env,token,"bookingCancellationEvents",["pending","processing"]);
  const project=encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const db=firestoreDatabase(env);
  for(const event of candidates) {
    const bookingId=String(val(event,"bookingId")||"");
    const eventId=String(event.name||"").split("/").pop();
    if(!bookingId || !eventId) continue;
    const nextAttemptAt=Date.parse(String(val(event,"nextAttemptAt")||""));
    if(Number.isFinite(nextAttemptAt) && nextAttemptAt>Date.now()) continue;
    const eventPath="/projects/"+project+"/databases/"+db+"/documents/bookingCancellationEvents/"+encodeURIComponent(eventId);
    if(!(await claimCustomerCancellationEvent(env,token,event,eventPath))) continue;
    const customer=String(val(event,"customerName")||"عميل الوكيل");
    const phone=String(val(event,"customerPhone")||"");
    const from=String(val(event,"pickupLocation")||"");
    const to=String(val(event,"dropoffLocation")||"");
    const tripAt=String(val(event,"pickupDateTime")||"");
    const title="إلغاء طلب حجز";
    const body="ألغى العميل "+customer+(phone?" ("+phone+")":"")+" طلب الحجز رقم "+bookingId+"\n"+from+" ← "+to+(tripAt?"\nموعد الرحلة: "+tripAt:"");
    try {
      // One admin whose alert write fails must not stop the others from being
      // told. Only a total failure sends the event back for a retry.
      const failures=[];
      for(const uid of recipients) {
        try { await createAlert(env,token,uid,bookingId,"booking-cancelled",title,body,tokenIndex); }
        catch(alertError) {
          failures.push(uid);
          console.error("Could not alert an admin about a cancellation",{adminUid:uid,bookingId,error:String(alertError).slice(0,200)});
        }
      }
      if (failures.length && failures.length === recipients.length) {
        throw new Error("every admin alert failed");
      }
      await patchDocument(env,token,eventPath,{
        status:strField("processed"),
        processedAt:strField(new Date().toISOString()),
        processingAt:{nullValue:null},
        ...(failures.length?{failedAlertUids:{arrayValue:{values:failures.map(uid=>({stringValue:uid}))}}}:{})
      });
    } catch(error) {
      try {
        await patchDocument(env,token,eventPath,{
          status:strField("pending"),
          nextAttemptAt:strField(new Date(Date.now()+60*1000).toISOString()),
          processingAt:{nullValue:null},
          lastError:strField(String(error).slice(0,240))
        });
      } catch(releaseError) {
        console.error("Could not release customer cancellation event",{eventId,error:String(releaseError).slice(0,180)});
      }
      console.error("Customer cancellation notification failed",{bookingId,error:String(error).slice(0,240)});
    }
  }
}


const BOOKING_CORS_ORIGINS = new Set([
  "https://al-wakeel-limousine.pages.dev",
  "https://alwakeel-limousine.com",
  "https://www.alwakeel-limousine.com",
  "https://ai-development.al-wakeel-limousine.pages.dev",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
]);
export function bookingOriginAllowed(origin) {
  // Requests without Origin are server-to-server or non-browser clients; authentication remains mandatory.
  // Browser callers must present an explicitly trusted production, preview, or local development origin.
  return BOOKING_CORS_ORIGINS.has(origin) || /^https:\/\/[a-z0-9-]+\.al-wakeel-limousine\.pages\.dev$/.test(origin);
}
// A preview hostname is a wildcard subdomain that anyone who can open a pull
// request can occupy, so a preview origin must never reach an admin endpoint or
// a booking write. Those paths accept only the exact origins listed above.
export function strictOriginAllowed(origin) {
  return BOOKING_CORS_ORIGINS.has(origin);
}
function bookingCors(origin) {
  return origin && bookingOriginAllowed(origin) ? {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "86400",
    "vary": "Origin"
  } : {};
}
function jsonResponse(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

export async function checkBookingRateLimit(request, env, customerUid = "") {
  const cors = bookingCors(request.headers.get("Origin") || "");
  const limiter = customerUid ? env.BOOKING_USER_LIMITER : env.BOOKING_IP_LIMITER;
  if (!limiter || typeof limiter.limit !== "function") {
    return { allowed: false, response: jsonResponse({ error: "booking_rate_limit_unavailable" }, 503, cors) };
  }
  const clientIp = request.headers.get("CF-Connecting-IP") || "";
  if (!customerUid && (!clientIp || clientIp.length > 64)) {
    return { allowed: false, response: jsonResponse({ error: "client_identity_unavailable" }, 503, cors) };
  }
  const key = customerUid ? "uid:" + customerUid : "ip:" + clientIp;
  try {
    const result = await limiter.limit({ key });
    if (result?.success === true) return { allowed: true, response: null };
    return { allowed: false, response: jsonResponse({ error: "booking_rate_limited" }, 429, { ...cors, "retry-after": "60" }) };
  } catch (error) {
    console.error("Booking rate limiter unavailable", String(error).slice(0, 180));
    return { allowed: false, response: jsonResponse({ error: "booking_rate_limit_unavailable" }, 503, cors) };
  }
}
// The owner's rule (18 December 2026): a phone number may make five bookings a
// day. The per-IP and per-account burst limits above stay as they are; this is
// the daily cap on the number itself, which an anonymous account cannot reset.
export const PHONE_DAILY_BOOKING_LIMIT = 5;

/** Digits only, with an Egyptian country code folded back to its local form. */
export function normalizeBookingPhone(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("20") && digits.length >= 12 && digits[2] === "1") digits = "0" + digits.slice(2);
  return digits;
}

/** The Cairo calendar day a booking attempt belongs to. */
export function cairoDayKey(timestamp = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date(timestamp));
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return String(value.year) + String(value.month) + String(value.day);
}

function phoneDailyCounterPath(env, phone, now) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const database = firestoreDatabase(env);
  const key = hash(normalizeBookingPhone(phone) + ":" + cairoDayKey(now));
  return "/projects/" + project + "/databases/" + database + "/documents/bookingRateLimits/phone-" + key;
}

/** How many bookings this number already made today in Cairo. Read-only. */
export async function readPhoneDailyBookingCount(env, token, phone, now = Date.now()) {
  const digits = normalizeBookingPhone(phone);
  if (!digits) return 0;
  const document = await firestore(env, token, phoneDailyCounterPath(env, digits, now));
  if (document.status !== 200) return 0;
  const raw = document.data?.fields?.count?.integerValue;
  const count = Number(raw);
  return Number.isFinite(count) && count > 0 ? count : 0;
}

/** Atomically add to today's counter and return the new value.
 * Create the per-phone document with an exists=false precondition first.
 * Concurrent first requests may race to create it; one wins and the others
 * receive 409, after which all requests share the atomic increment below.
 */
export async function adjustPhoneDailyBooking(env, token, phone, delta, now = Date.now()) {
  const digits = normalizeBookingPhone(phone);
  if (!digits) return 0;
  if (!Number.isSafeInteger(delta) || delta === 0) throw new Error("invalid_phone_counter_delta");
  const counterPath = phoneDailyCounterPath(env, digits, now);
  let initialized;
  try {
    initialized = await firestore(env, token, counterPath + "?currentDocument.exists=false", {
      method: "PATCH",
      body: JSON.stringify({ fields: {
        count: { integerValue: "0" },
        updatedAt: { stringValue: new Date(now).toISOString() },
      } }),
    });
  } catch (error) {
    // Firestore reports a failed exists=false precondition as FAILED_PRECONDITION
    // (HTTP 400) when another request has already created the counter.
    const message = String(error);
    if (!message.includes("Firestore REST 400:") || !message.includes("FAILED_PRECONDITION")) throw error;
    initialized = { status: 409, data: null };
  }
  if (![200, 201, 409].includes(initialized.status)) throw new Error("phone_counter_initialization_failed");
  const documentName = counterPath.slice(1);
  const databaseRoot = documentName.slice(0, documentName.indexOf("/documents/"));
  const commitPath = "/" + databaseRoot + "/documents:commit";
  const result = await firestore(env, token, commitPath, {
    method: "POST",
    body: JSON.stringify({ writes: [{ transform: { document: documentName, fieldTransforms: [
      { fieldPath: "count", increment: { integerValue: String(delta) } },
      { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" },
    ] } }] }),
  });
  const count = Number(result.data?.writeResults?.[0]?.transformResults?.[0]?.integerValue);
  if (!Number.isSafeInteger(count) || count < 0) throw new Error("phone_counter_unavailable");
  return count;
}

async function queryByField(env, token, collectionId, field, value) {
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const database = firestoreDatabase(env);
  const result = await firestore(env, token, "/projects/" + project + "/databases/" + database + "/documents:runQuery", {
    method: "POST",
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId }],
      where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { stringValue: value } } } } }),
  });
  if (!Array.isArray(result.data)) throw new Error("account_query_failed");
  return result.data.map((row) => row.document).filter(Boolean);
}

export async function handleAccountDelete(request, env) {
  const origin = request.headers.get("Origin") || "";
  const cors = bookingCors(origin);
  if (!strictOriginAllowed(origin)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, cors);
  const limit = await checkBookingRateLimit(request, env);
  if (!limit.allowed) return limit.response;
  const header = request.headers.get("Authorization") || "";
  const idToken = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!idToken || idToken.length > 10000) return jsonResponse({ error: "authentication_required" }, 401, cors);
  let uid, authTime, anonymous;
  try {
    uid = (await verifyFirebaseCustomerToken(idToken, env)).uid;
    // The token was just accepted by Firebase, so its claims can be read.
    const encodedClaims = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(encodedClaims.padEnd(Math.ceil(encodedClaims.length / 4) * 4, "=")));
    authTime = Number(claims.auth_time);
    anonymous = claims.firebase?.sign_in_provider === "anonymous";
    if (claims.sub !== uid || !Number.isFinite(authTime)) throw new Error("invalid_customer_claims");
  } catch { return jsonResponse({ error: "authentication_failed" }, 401, cors); }
  const authAgeSeconds = Date.now() / 1000 - authTime;
  if (!anonymous && (!Number.isFinite(authAgeSeconds) || authAgeSeconds < 0 || authAgeSeconds > 300)) {
    return jsonResponse({ error: "recent_login_required" }, 401, cors);
  }

  try {
    const token = await accessToken(env);
    const root = "/projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) + "/databases/" + firestoreDatabase(env) + "/documents/";
    const remove = (name) => firestore(env, token, "/" + name, { method: "DELETE" });
    const admin = await firestore(env, token, root + "adminUsers/" + encodeURIComponent(uid));
    if (admin.status === 200) return jsonResponse({ error: "admin_account" }, 403, cors);
    if (admin.status !== 404) throw new Error("admin_lookup_failed");

    const bookings = await queryByField(env, token, "bookings", "customerId", uid);
    if (bookings.some((doc) => !["completed", "cancelled"].includes(val(doc, "status")))) {
      return jsonResponse({ error: "active_bookings" }, 409, cors);
    }
    // Closed trips stay as company records, without the customer's personal data.
    const personal = ["customerId", "customerName", "customerPhone", "customerEmail", "pickupLocation", "dropoffLocation",
      "returnPickupLocation", "returnDropoffLocation", "notes", "airline", "flightNumber", "returnAirline", "returnFlightNumber"];
    for (const doc of bookings) {
      const mask = personal.map((field) => "updateMask.fieldPaths=" + field).join("&");
      await firestore(env, token, "/" + doc.name + "?" + mask, { method: "PATCH",
        body: JSON.stringify({ fields: Object.fromEntries(personal.map((field) => [field, strField("")])) }) });
    }
    for (const [collection, field] of [["fcmTokens", "uid"], ["pushQueue", "targetUid"], ["bookingCancellationEvents", "customerId"]]) {
      for (const doc of await queryByField(env, token, collection, field, uid)) await remove(doc.name);
    }
    const customer = "customers/" + encodeURIComponent(uid);
    for (const sub of ["addresses", "inbox"]) {
      for (const doc of await listDocuments(env, token, customer + "/" + sub)) await remove(doc.name);
    }
    await firestore(env, token, root + customer, { method: "DELETE" });
    await firestore(env, token, root + "customerDirectoryProfiles/" + encodeURIComponent(uid), { method: "DELETE" });
    await firestore(env, token, root + "userPresence/" + encodeURIComponent(uid), { method: "DELETE" });
    // The sign-in account goes last, so a failed run can simply be repeated.
    const deleted = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:delete?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken }),
    });
    if (!deleted.ok) throw new Error("auth_delete_failed " + deleted.status);
    return jsonResponse({ ok: true }, 200, cors);
  } catch (error) {
    console.error("Account deletion failed", String(error).slice(0, 180));
    return jsonResponse({ error: "account_delete_failed" }, 502, cors);
  }
}

/**
 * Record a booking accepted while the phone counter was unavailable, so the office
 * can review it. Never stores the full phone number: the last four digits only.
 */
export async function flagPhoneLimitFallback(env, token, bookingId, phone, observedCount) {
  const digits = normalizeBookingPhone(phone) || "";
  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const database = firestoreDatabase(env);
  const path = "/projects/" + project + "/databases/" + database + "/documents/bookingLimitFallbacks/" + encodeURIComponent(bookingId);
  try {
    await firestore(env, token, path, {
      method: "PATCH",
      body: JSON.stringify({ fields: {
        bookingId: { stringValue: bookingId },
        phoneLast4: { stringValue: digits.slice(-4) },
        observedCount: { integerValue: String(observedCount === null ? -1 : observedCount) },
        createdAt: { stringValue: new Date().toISOString() },
      } }),
    });
  } catch (error) {
    console.error("Phone limit fallback flag not written", String(error).slice(0, 180));
  }
}

async function verifyFirebaseCustomerToken(idToken, env) {
  if (!env.FIREBASE_WEB_API_KEY) throw new Error("booking_auth_not_configured");
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(env.FIREBASE_WEB_API_KEY), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  if (!response.ok) throw new Error("invalid_customer_token");
  const payload = await response.json();
  const user = Array.isArray(payload.users) ? payload.users[0] : null;
  if (!user?.localId || user.disabled === true) throw new Error("invalid_customer_token");
  return { uid: user.localId, email: user.emailVerified === true ? String(user.email || "") : "" };
}
function toFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toFirestoreValue) } };
  if (typeof value === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, child]) => [key, toFirestoreValue(child)])) } };
  throw new Error("unsupported_booking_field");
}
function toFirestoreFields(record) {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined).map(([key, value]) => [key, toFirestoreValue(value)]));
}
export function normalizeGeocodedCity(properties) {
  const normalize = (value) => String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/[ًٌٍَُِّْٰ]/g, "")
    .replace(/ـ/g, "").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const country = normalize(properties?.country);
  if (!["egypt", "مصر", "egypt arab republic", "جمهورية مصر العربية"].includes(country)) return "";

  const structured = [
    properties?.city, properties?.town, properties?.village, properties?.municipality,
    properties?.locality, properties?.suburb, properties?.district,
    properties?.neighbourhood, properties?.neighborhood
  ].map(value => String(value || "").trim()).filter(Boolean);
  const city = structured[0] || "";
  const adminArea = [properties?.state, properties?.county, properties?.state_district]
    .map(value => String(value || "").trim()).filter(Boolean).join(" ");
  const normalizedAdmin = normalize(adminArea);
  const normalizedCity = normalize(city);

  // Preserve Borg El Arab as a distinct operational area before governorate grouping.
  if (/\bborg el arab\b/.test(normalizedCity) || normalizedCity.includes("برج العرب")) return "برج العرب";

  // Verified governorate/admin-area evidence takes precedence over district-level locality.
  if (/alexandria(?: governorate)?/.test(normalizedAdmin) || normalizedAdmin.includes("محافظه الاسكندريه") || normalizedAdmin.includes("الاسكندريه")) return "الإسكندرية";
  if (/cairo(?: governorate)?/.test(normalizedAdmin) || normalizedAdmin.includes("محافظه القاهره") || normalizedAdmin.includes("القاهره")) return "القاهرة";
  if (/giza(?: governorate)?/.test(normalizedAdmin) || normalizedAdmin.includes("محافظه الجيزه") || normalizedAdmin.includes("الجيزه")) return "الجيزة";

  if (/^alexandria(?: city)?$/.test(normalizedCity) || normalizedCity === "الاسكندريه") return "الإسكندرية";
  if (/^cairo(?: city)?$/.test(normalizedCity) || normalizedCity === "القاهره") return "القاهرة";
  if (/^giza(?: city)?$/.test(normalizedCity) || normalizedCity === "الجيزه") return "الجيزة";
  if (/^(el )?al[- ]?alamein$/.test(normalizedCity) || normalizedCity.includes("العلمين")) return "العلمين";

  // Curated aliases are considered only from structured geocoder locality fields, never free-form customer input.
  const alexandriaDistricts = [
    "shatby", "الشاطبي", "bab sharq", "bab sharaq", "باب شرق", "باب شرقي", "باب شرقى",
    "sporting", "سبورتنج", "smouha", "سموحة", "sidi gaber", "سيدي جابر",
    "san stefano", "سان ستيفانو", "gleem", "جليم", "loran", "لوران",
    "miami", "ميامي", "mandara", "المندرة", "montaza", "المنتزه",
    "maamoura", "المعمورة", "agami", "العجمي", "kafr abdo", "كفر عبده",
    "fleming", "فلمنج", "ras el tin", "راس التين", "wabour el meyah",
    "wabour al meyah", "وابور المياه", "وابور المياة", "وابور المياة"
  ].map(normalize);
  const normalizedLocalities = structured.map(normalize);
  if (alexandriaDistricts.some(alias => normalizedLocalities.includes(alias))) return "الإسكندرية";

  return city || adminArea;
}
const VERIFIED_AIRPORTS = [
  // Airport reference coordinates are a bounded identity check when reverse geocoding
  // returns a nearby locality instead of the airport POI.
  { key: "borg-el-arab-airport", endpoint: "مطار برج العرب الدولي", city: "برج العرب", latitude: 30.91806, longitude: 29.69583, identityRadiusMeters: 3000, names: ["Borg El Arab International Airport", "Borg El Arab Airport", "مطار برج العرب الدولي", "مطار برج العرب"] },
  { key: "cairo-airport", endpoint: "مطار القاهرة الدولي", city: "القاهرة", names: ["Cairo International Airport", "Cairo Airport", "مطار القاهرة الدولي", "مطار القاهرة"] },
  { key: "sphinx-airport", endpoint: "مطار سفنكس الدولي", city: "الجيزة", names: ["Sphinx International Airport", "Sphinx Airport", "مطار سفنكس الدولي", "مطار سفنكس"] },
  { key: "el-alamein-airport", endpoint: "مطار العلمين الدولي", city: "الضبعة", names: ["El Alamein International Airport", "Alamein International Airport", "مطار العلمين الدولي", "مطار العلمين", "DBB", "HEAL"] },
];

function distanceMetersBetweenCoordinates(lat1, lon1, lat2, lon2) {
  const radians = value => value * Math.PI / 180;
  const dLat = radians(lat2 - lat1), dLon = radians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function normalizeLocationEvidence(value) {
  return String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[\u064B-\u065F\u0670]/g, "").replace(/ـ/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}
function verifiedAirportFromReverseFeature(properties) {
  const country = normalizeLocationEvidence(properties?.country);
  if (!["egypt", "مصر", "egypt arab republic", "جمهوريه مصر العربيه"].includes(country)) return null;
  const osmKey = normalizeLocationEvidence(properties?.osm_key);
  const osmValue = normalizeLocationEvidence(properties?.osm_value);
  const category = normalizeLocationEvidence(properties?.category);
  const airportFeature = (osmKey === "aeroway" && ["aerodrome", "airport"].includes(osmValue)) ||
    category === "airport" || category.endsWith(" airport");
  if (!airportFeature) return null;
  const returnedNames = [properties?.name, properties?.["name:en"], properties?.["name:ar"]]
    .map(normalizeLocationEvidence).filter(Boolean);
  return VERIFIED_AIRPORTS.find(airport =>
    airport.names.some(name => returnedNames.includes(normalizeLocationEvidence(name)))
  ) || null;
}
function unresolvedBookingLocation(label, reason = "unresolved") {
  return { label, city: "", placeType: "unresolved", pricingEndpoint: "", pricingLocation: "", resolutionStatus: reason };
}
export async function resolveTrustedBookingLocation(location, coordinates, confirmedCityOrFetch, maybeFetch) {
  // Callers used to pass the fetch implementation third; that still works. The
  // booking path now passes the city the customer's places directory confirmed,
  // so a leg the app could price is never recorded as an unpriced quote.
  const fetchImpl = typeof confirmedCityOrFetch === "function" ? confirmedCityOrFetch : (maybeFetch || fetch);
  const confirmedCity = typeof confirmedCityOrFetch === "string" ? confirmedCityOrFetch : "";
  const clean = String(location || "").trim();
  if (!clean || clean.length > 250) throw new Error("invalid_booking_location");
  // What the app itself offered for this leg: an airport it lists, or a city its
  // places directory confirmed. This is the same resolution the customer's quote
  // used, so the recorded price matches the displayed one.
  const labelResolution = resolvePricingEndpointFromLabels({ label: clean, city: confirmedCity });
  const resolveFromLabels = (status) => labelResolution.endpoint
    ? {
        label: clean,
        city: labelResolution.city,
        placeType: labelResolution.status === "verified_airport_label" ? "airport" : "city",
        pricingEndpoint: labelResolution.endpoint,
        pricingLocation: labelResolution.endpoint,
        resolutionStatus: status || labelResolution.status,
      }
    : unresolvedBookingLocation(clean, "coordinates_required");
  if (!coordinates || coordinates.latitude === undefined || coordinates.longitude === undefined) {
    return resolveFromLabels();
  }
  const latitude = Number(coordinates.latitude), longitude = Number(coordinates.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < 21.5 || latitude > 31.9 || longitude < 24.5 || longitude > 37.5) {
    return unresolvedBookingLocation(clean, "invalid_or_outside_egypt_coordinates");
  }
  const canonical = normalizeServerLocation(clean);
  const expectedAirport = VERIFIED_AIRPORTS.find(airport => airport.key === canonical) || null;
  const labelLooksLikeAirport = AIRPORT_LABEL_PATTERN.test(clean) || Boolean(expectedAirport);
  const url = new URL("https://photon.komoot.io/reverse");
  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lon", String(longitude));
  url.searchParams.set("lang", "en");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetchImpl(url, {
      headers: { accept: "application/geo+json, application/json", "user-agent": "AlWakeelLimousine-BookingPricing/2.0" },
      signal: controller.signal,
    });
    if (!response.ok) return labelResolution.endpoint ? resolveFromLabels() : unresolvedBookingLocation(clean, "reverse_geocoder_unavailable");
    const result = await response.json();
    const feature = Array.isArray(result?.features) ? result.features[0] : null;
    const properties = feature?.properties || {};
    const country = normalizeLocationEvidence(properties.country);
    if (!["egypt", "مصر", "egypt arab republic", "جمهوريه مصر العربيه"].includes(country)) {
      return unresolvedBookingLocation(clean, "country_not_verified_as_egypt");
    }
    const airport = verifiedAirportFromReverseFeature(properties);
    if (labelLooksLikeAirport) {
      if (!expectedAirport) return unresolvedBookingLocation(clean, "airport_identity_not_verified");
      const exactAirportPoi = Boolean(airport && airport.key === expectedAirport.key);
      const conflictingKnownAirport = Boolean(airport && airport.key !== expectedAirport.key);
      const withinTrustedAirportRadius = Number.isFinite(expectedAirport.latitude) &&
        Number.isFinite(expectedAirport.longitude) &&
        Number.isFinite(expectedAirport.identityRadiusMeters) &&
        distanceMetersBetweenCoordinates(latitude, longitude, expectedAirport.latitude, expectedAirport.longitude) <= expectedAirport.identityRadiusMeters;
      // A valid terminal/parking pin can reverse-geocode to a nearby Egyptian locality,
      // not an aeroway POI. Coordinate fallback is permitted only without a conflicting
      // positively identified airport; explicit contradictory POI evidence always wins.
      if (!exactAirportPoi && (conflictingKnownAirport || !withinTrustedAirportRadius)) {
        return unresolvedBookingLocation(clean, "airport_identity_not_verified");
      }
      return { label: clean, city: expectedAirport.city, placeType: "airport", pricingEndpoint: expectedAirport.endpoint,
        pricingLocation: expectedAirport.endpoint, resolutionStatus: exactAirportPoi ? "verified_airport_poi" : "verified_airport_coordinates" };
    }
    if (airport) return unresolvedBookingLocation(clean, "label_coordinate_identity_conflict");
    const city = normalizeGeocodedCity(properties);
    if (!city) return unresolvedBookingLocation(clean, "egyptian_city_not_verified");
    const exactCityLabels = new Map([
      ["alexandria", "الإسكندرية"], ["الاسكندريه", "الإسكندرية"],
      ["cairo", "القاهرة"], ["القاهره", "القاهرة"],
      ["giza", "الجيزة"], ["الجيزه", "الجيزة"],
      ["new alamein", "العلمين"], ["العلمين", "العلمين"],
      ["borg el arab", "برج العرب"], ["برج العرب", "برج العرب"],
    ]);
    const normalizedLabel = ` ${normalizeLocationEvidence(clean)} `;
    const alexandriaLocalityAliases = [
      "alexandria", "الإسكندرية", "sporting", "سبورتنج", "smouha", "سموحة",
      "sidi gaber", "سيدي جابر", "shatby", "الشاطبي", "bab sharq", "باب شرق",
      "san stefano", "سان ستيفانو", "gleem", "جليم", "loran", "لوران",
      "miami", "ميامي", "mandara", "المندرة", "montaza", "المنتزه",
      "agami", "العجمي", "kafr abdo", "كفر عبده", "fleming", "فلمنج",
      "ras el tin", "راس التين"
    ];
    const labelIdentifiesAlexandria = alexandriaLocalityAliases.some(alias =>
      normalizedLabel.includes(` ${normalizeLocationEvidence(alias)} `)
    );
    const expectedCity = exactCityLabels.get(normalizeLocationEvidence(clean)) ||
      (labelIdentifiesAlexandria ? "الإسكندرية" : "");
    if (expectedCity && normalizeLocationEvidence(city) !== normalizeLocationEvidence(expectedCity)) {
      return { ...unresolvedBookingLocation(clean, "label_coordinate_city_conflict"), city };
    }
    return { label: clean, city, placeType: "city", pricingEndpoint: city,
      pricingLocation: city, resolutionStatus: "verified_reverse_geocode" };
  } catch {
    // A geocoder outage must not turn a route the app already resolved into an
    // unpriced booking; identity conflicts above still fail closed.
    return labelResolution.endpoint ? resolveFromLabels() : unresolvedBookingLocation(clean, "reverse_geocoder_failed");
  } finally {
    clearTimeout(timeout);
  }
}
async function fingerprintBookingSubmission(payload, customerUid) {
  const record = payload.record || {};
  const fingerprintInput = {
    customerUid,
    mode: payload.mode,
    privacyConsentAccepted: record.privacyConsentAccepted === true,
    privacyConsentVersion: String(record.privacyConsentVersion || ""),
    packageId: payload.packageId || "",
    customerName: String(record.customerName || "").trim(),
    customerPhone: String(record.customerPhone || "").trim(),
    notes: String(record.notes || "").trim(),
    tripType: String(record.tripType || ""),
    airline: String(record.airline || ""),
    flightNumber: String(record.flightNumber || ""),
    actualArrivalTime: String(record.actualArrivalTime || ""),
    returnAirline: String(record.returnAirline || ""),
    returnFlightNumber: String(record.returnFlightNumber || ""),
    returnActualArrivalTime: String(record.returnActualArrivalTime || ""),
    pickupLocation: String(record.pickupLocation || "").trim(),
    dropoffLocation: String(record.dropoffLocation || "").trim(),
    pickupDateTime: String(record.pickupDateTime || ""),
    passengersCount: Number(record.passengersCount || 0),
    luggageCount: Number(record.luggageCount || 0),
    serviceCategory: String(record.serviceCategory || ""),
    hasReturnTrip: record.hasReturnTrip === true,
    returnPickupLocation: String(record.returnPickupLocation || "").trim(),
    returnDropoffLocation: String(record.returnDropoffLocation || "").trim(),
    returnPickupDateTime: String(record.returnPickupDateTime || ""),
    returnServiceCategory: String(record.returnServiceCategory || ""),
    additionalStops: Array.isArray(payload.additionalStops) ? payload.additionalStops : [],
    places: payload.places && typeof payload.places === "object" ? payload.places : {},
  };
  const bytes = new TextEncoder().encode(JSON.stringify(fingerprintInput));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}
// Pricing rules change rarely and every transfer booking reads the whole
// collection. The cache lives for the isolate only: 60 seconds bounds how long a
// pricing change can lag, and a failed refresh falls back to the last copy
// instead of failing the booking.
export const PRICING_RULES_TTL_MS = 60 * 1000;
let pricingRulesCache = { rules: null, expiresAt: 0 };

export function resetPricingRulesCache() {
  pricingRulesCache = { rules: null, expiresAt: 0 };
}

export async function loadPricingRules(env, token, now = Date.now()) {
  if (pricingRulesCache.rules && now < pricingRulesCache.expiresAt) return pricingRulesCache.rules;
  try {
    const pricingDocs = await listDocuments(env, token, "pricingRules");
    const rules = pricingDocs.map(decodeFirestoreDocument);
    pricingRulesCache = { rules, expiresAt: now + PRICING_RULES_TTL_MS };
    return rules;
  } catch (error) {
    if (pricingRulesCache.rules) {
      console.error("Pricing rules refresh failed; using the cached copy", String(error).slice(0, 180));
      return pricingRulesCache.rules;
    }
    throw error;
  }
}

async function submitServerAuthoritativeBooking(request, env) {
  const origin = request.headers.get("Origin") || "";
  const cors = bookingCors(origin);
  if (request.method === "OPTIONS") {
    if (!strictOriginAllowed(origin)) return jsonResponse({ error: "origin_not_allowed" }, 403);
    return new Response(null, { status: 204, headers: cors });
  }
  if (!strictOriginAllowed(origin)) return jsonResponse({ error: "origin_not_allowed" }, 403);
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, cors);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 24000) return jsonResponse({ error: "request_too_large" }, 413, cors);
  const ipLimit = await checkBookingRateLimit(request, env);
  if (!ipLimit.allowed) return ipLimit.response;
  const authHeader = request.headers.get("Authorization") || "";
  const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!idToken || idToken.length > 10000) return jsonResponse({ error: "authentication_required" }, 401, cors);
  let payload;
  try { payload = await request.json(); } catch { return jsonResponse({ error: "invalid_json" }, 400, cors); }
  const bookingId = String(payload?.bookingId || "");
  if (!/^[A-Za-z0-9_-]{16,100}$/.test(bookingId)) return jsonResponse({ error: "invalid_booking_id" }, 400, cors);
  const mode = payload?.mode === "daily_rental" ? "daily_rental" : payload?.mode === "transfer" ? "transfer" : "";
  const record = payload?.record && typeof payload.record === "object" && !Array.isArray(payload.record) ? payload.record : null;
  if (!mode || !record) return jsonResponse({ error: "invalid_booking_payload" }, 400, cors);
  if (!hasValidBookingConsent(record)) return jsonResponse({ error: "booking_consent_required" }, 400, cors);
  const pickupDateTime = String(record.pickupDateTime || "");
  const returnDateTime = String(record.returnPickupDateTime || "");
  const scheduleValidation = validateServerBookingSchedule(record, Date.now());
  const customerPhoneDigits = String(record.customerPhone || "").replace(/\D/g, "").length;
  if (!String(record.customerName || "").trim() || String(record.customerName).trim().length > 120 ||
      !/^\+?[0-9 ()-]{7,35}$/.test(String(record.customerPhone || "")) ||
      customerPhoneDigits < 7 || customerPhoneDigits > 16 ||
      !String(record.pickupLocation || "").trim() || String(record.pickupLocation).length > 250 ||
      !String(record.dropoffLocation || "").trim() || String(record.dropoffLocation).length > 250 ||
      !scheduleValidation.valid ||
      String(record.notes || "").length > 2000) {
    return jsonResponse({ error: "invalid_customer_or_trip_details", scheduleReason: scheduleValidation.reason }, 400, cors);
  }
  if (mode === "transfer" && !["استقبال من المطار", "توصيل إلى المطار", "انتقال داخلي", "رحلة خاصة أو سياحية"].includes(String(record.tripType || ""))) {
    return jsonResponse({ error: "invalid_trip_type" }, 400, cors);
  }
  if (mode === "transfer" && Array.isArray(payload.additionalStops) &&
      (payload.additionalStops.length > 3 || payload.additionalStops.some(stop => typeof stop !== "string" || stop.length > 250))) {
    return jsonResponse({ error: "invalid_additional_stops" }, 400, cors);
  }
  let customer;
  try { customer = await verifyFirebaseCustomerToken(idToken, env); }
  catch { return jsonResponse({ error: "authentication_failed" }, 401, cors); }
  const userLimit = await checkBookingRateLimit(request, env, customer.uid);
  if (!userLimit.allowed) return userLimit.response;
  if (record.customerId && record.customerId !== customer.uid) return jsonResponse({ error: "booking_owner_mismatch" }, 403, cors);
  const submissionFingerprint = await fingerprintBookingSubmission(payload, customer.uid);

  const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
  const database = firestoreDatabase(env);
  const documentPath = "/projects/" + project + "/databases/" + database + "/documents/bookings/" + encodeURIComponent(bookingId);
  const token = await accessToken(env);
  // Idempotent retries return the existing booking only to its authenticated owner.
  const existing = await firestore(env, token, documentPath);
  if (existing.status === 200 && existing.data?.fields) {
    const saved = decodeFirestoreDocument(existing.data);
    if (saved.customerId !== customer.uid || saved.submissionFingerprint !== submissionFingerprint) return jsonResponse({ error: "booking_id_conflict" }, 409, cors);
    return jsonResponse({ ok: true, bookingId, record: saved, idempotent: true }, 200, cors);
  }
  // The daily cap belongs to the phone number, not to the account or the IP:
  // a new anonymous session must not buy another five bookings.
  try {
    const phoneBookingsToday = await readPhoneDailyBookingCount(env, token, record.customerPhone);
    if (phoneBookingsToday >= PHONE_DAILY_BOOKING_LIMIT) {
      return jsonResponse({ error: "booking_rate_limited_phone", limit: PHONE_DAILY_BOOKING_LIMIT }, 429, { ...cors, "retry-after": "3600" });
    }
  } catch (error) {
    // A counter outage must not stop customers from booking. The reservation below
    // records the attempt when it can, and the fallback flag lets the office review
    // any booking that was accepted without a reliable count.
    console.error("Phone booking limit pre-check unavailable; continuing", String(error).slice(0, 180));
  }

  let trustedPricing;
  let trustedLocations = {};
  if (mode === "daily_rental") {
    try { trustedPricing = calculateServerDailyRentalPricing(payload.packageId); }
    catch (error) { return jsonResponse({ error: "invalid_daily_package", message: String(error.message || error) }, 422, cors); }
  } else {
    const places = payload.places && typeof payload.places === "object" ? payload.places : {};
    const [pickup, dropoff, returnPickup, returnDropoff] = await Promise.all([
      resolveTrustedBookingLocation(record.pickupLocation, places.pickup, record.pickupCity || ""),
      resolveTrustedBookingLocation(record.dropoffLocation, places.dropoff, record.dropoffCity || ""),
      record.hasReturnTrip ? resolveTrustedBookingLocation(record.returnPickupLocation, places.returnPickup, record.returnPickupCity || "") : Promise.resolve(null),
      record.hasReturnTrip ? resolveTrustedBookingLocation(record.returnDropoffLocation, places.returnDropoff, record.returnDropoffCity || "") : Promise.resolve(null),
    ]);
    trustedLocations = { pickup, dropoff, returnPickup, returnDropoff };
    try {
      const pricingRules = await loadPricingRules(env, token);
      trustedPricing = calculateServerTransferPricing({
        pickupLocation: record.pickupLocation,
        dropoffLocation: record.dropoffLocation,
        resolvedPickupEndpoint: pickup.pricingEndpoint || "",
        resolvedDropoffEndpoint: dropoff.pricingEndpoint || "",
        requireResolvedEndpoints: true,
        passengersCount: Number(record.passengersCount),
        luggageCount: Number(record.luggageCount),
        serviceCategory: record.serviceCategory || null,
        hasReturnTrip: record.hasReturnTrip === true,
        returnPickupLocation: record.returnPickupLocation,
        returnDropoffLocation: record.returnDropoffLocation,
        resolvedReturnPickupEndpoint: returnPickup?.pricingEndpoint || "",
        resolvedReturnDropoffEndpoint: returnDropoff?.pricingEndpoint || "",
        returnUseDifferentCategory: record.returnServiceCategory && record.returnServiceCategory !== record.serviceCategory,
        returnServiceCategory: record.returnServiceCategory || null,
        additionalStops: Array.isArray(payload.additionalStops) ? payload.additionalStops : [],
      }, pricingRules);
    } catch (error) {
      return jsonResponse({ error: "pricing_validation_failed", message: String(error.message || error) }, 422, cors);
    }
  }

  const categoryMeta = {
    sedan_comfort: { label: "Comfort Sedan — سيدان مريحة", legacy: "sedan-luxury" },
    suv_premium: { label: "Premium — بريميوم", legacy: "vip-suv" },
    mini_van: { label: "MINI VAN — ميني فان", legacy: "family-van" },
    mini_van_premium: { label: "Premium Mini Van — ميني فان فخمة", legacy: "premium-minivan" },
    van: { label: "Van — فان", legacy: "hiace-van" },
  };
  const dailyPackages = DAILY_RENTAL_FARES;
  const customerName = String(record.customerName).trim().slice(0, 120);
  const customerPhone = String(record.customerPhone).trim().slice(0, 35);
  const notes = String(record.notes || "").trim().slice(0, 2000);
  const createdAt = new Date().toISOString();
  // The customer's own count, checked against the category's capacity instead of
  // being replaced by a fixed number.
  const requestedDailyPassengers = Number(record.passengersCount);
  const dailyPassengersCount = Number.isInteger(requestedDailyPassengers) && requestedDailyPassengers > 0
    ? Math.min(requestedDailyPassengers, 99)
    : 1;
  let authoritativeRecord;
  if (mode === "daily_rental") {
    const pkg = dailyPackages[payload.packageId];
    if (!pkg || pkg.price !== trustedPricing.estimatedPrice) {
      return jsonResponse({ error: "daily_package_authority_mismatch" }, 422, cors);
    }
    authoritativeRecord = {
      customerId: customer.uid,
      customerName,
      customerPhone,
      customerEmail: customer.email,
      privacyConsentAccepted: true,
      privacyConsentVersion: BOOKING_CONSENT_VERSION,
      privacyConsentRecordedAt: createdAt,
      serviceId: "daily-rental",
      serviceName: "تأجير يومي - " + pkg.titleAr,
      // Same category id the transfer path records for a comfort sedan.
      vehicleCategoryId: categoryMeta.sedan_comfort.legacy,
      pickupLocation: "الإسكندرية",
      dropoffLocation: pkg.titleAr,
      pickupDateTime,
      passengersCount: dailyPassengersCount,
      luggageCount: 0,
      notes,
      status: "pending_review",
      estimatedPrice: trustedPricing.estimatedPrice,
      paymentStatus: "unpaid",
      createdAt,
      serviceCategory: "sedan_comfort",
      serviceCategoryLabel: pkg.titleAr,
      pricingType: "fixed",
      assignmentStatus: "unassigned",
      ...(dailyPassengersCount > COMFORT_SEDAN_CAPACITY ? { requiresCapacityReview: true } : {}),
    };
  } else {
    const categoryKey = trustedPricing.serviceCategory || "sedan_comfort";
    const category = categoryMeta[categoryKey];
    if (!category) return jsonResponse({ error: "invalid_server_category" }, 422, cors);
    const tripType = String(record.tripType);
    authoritativeRecord = {
      customerId: customer.uid,
      customerName,
      customerPhone,
      customerEmail: customer.email,
      privacyConsentAccepted: true,
      privacyConsentVersion: BOOKING_CONSENT_VERSION,
      privacyConsentRecordedAt: createdAt,
      serviceId: "transfer-booking",
      serviceName: (tripType + ": " + String(record.pickupLocation).trim() + " إلى " + String(record.dropoffLocation).trim()).slice(0, 250),
      vehicleCategoryId: category.legacy,
      pickupLocation: String(record.pickupLocation).trim(),
      dropoffLocation: String(record.dropoffLocation).trim(),
      pickupDateTime,
      passengersCount: Number(record.passengersCount),
      luggageCount: Number(record.luggageCount),
      notes,
      status: "pending_review",
      estimatedPrice: trustedPricing.totalPriceEgp,
      outboundPrice: trustedPricing.outboundPriceEgp,
      outboundPricingType: trustedPricing.outboundPricingType,
      paymentStatus: "unpaid",
      createdAt,
      tripType,
      serviceCategory: categoryKey,
      serviceCategoryLabel: category.label,
      pricingType: trustedPricing.totalPriceEgp !== null ? "fixed" : "quote_required",
      assignmentStatus: "unassigned",
      hasReturnTrip: record.hasReturnTrip === true,
      requiresCapacityReview: trustedPricing.requiresCapacityReview,
      requiresPriceReview: trustedPricing.requiresPriceReview,
      outboundQuoteReason: trustedPricing.outboundQuoteReason,
      ...(record.airline ? { airline: String(record.airline).slice(0, 120) } : {}),
      ...(record.flightNumber ? { flightNumber: String(record.flightNumber).slice(0, 40) } : {}),
      ...(record.actualArrivalTime ? { actualArrivalTime: String(record.actualArrivalTime).slice(0, 10) } : {}),
    };
    if (trustedLocations.pickup?.city) authoritativeRecord.pickupCity = trustedLocations.pickup.city;
    if (trustedLocations.pickup?.placeType) authoritativeRecord.pickupPlaceType = trustedLocations.pickup.placeType;
    if (trustedLocations.pickup?.pricingEndpoint) authoritativeRecord.pickupPricingEndpoint = trustedLocations.pickup.pricingEndpoint;
    if (trustedLocations.dropoff?.city) authoritativeRecord.dropoffCity = trustedLocations.dropoff.city;
    if (trustedLocations.dropoff?.placeType) authoritativeRecord.dropoffPlaceType = trustedLocations.dropoff.placeType;
    if (trustedLocations.dropoff?.pricingEndpoint) authoritativeRecord.dropoffPricingEndpoint = trustedLocations.dropoff.pricingEndpoint;
    if (record.hasReturnTrip === true) {
      const returnCategory = categoryMeta[trustedPricing.returnServiceCategory];
      authoritativeRecord.returnPickupLocation = String(record.returnPickupLocation).trim();
      authoritativeRecord.returnDropoffLocation = String(record.returnDropoffLocation).trim();
      authoritativeRecord.returnPickupDateTime = returnDateTime;
      authoritativeRecord.returnPrice = trustedPricing.returnPriceEgp;
      authoritativeRecord.returnPricingType = trustedPricing.returnPricingType;
      authoritativeRecord.returnQuoteReason = trustedPricing.returnQuoteReason;
      if (returnCategory) {
        authoritativeRecord.returnServiceCategory = trustedPricing.returnServiceCategory;
        authoritativeRecord.returnServiceCategoryLabel = returnCategory.label;
      }
      if (trustedLocations.returnPickup?.city) authoritativeRecord.returnPickupCity = trustedLocations.returnPickup.city;
      if (trustedLocations.returnPickup?.placeType) authoritativeRecord.returnPickupPlaceType = trustedLocations.returnPickup.placeType;
      if (trustedLocations.returnPickup?.pricingEndpoint) authoritativeRecord.returnPickupPricingEndpoint = trustedLocations.returnPickup.pricingEndpoint;
      if (trustedLocations.returnDropoff?.city) authoritativeRecord.returnDropoffCity = trustedLocations.returnDropoff.city;
      if (trustedLocations.returnDropoff?.placeType) authoritativeRecord.returnDropoffPlaceType = trustedLocations.returnDropoff.placeType;
      if (trustedLocations.returnDropoff?.pricingEndpoint) authoritativeRecord.returnDropoffPricingEndpoint = trustedLocations.returnDropoff.pricingEndpoint;
      if (record.returnAirline) authoritativeRecord.returnAirline = String(record.returnAirline).slice(0, 120);
      if (record.returnFlightNumber) authoritativeRecord.returnFlightNumber = String(record.returnFlightNumber).slice(0, 40);
      if (record.returnActualArrivalTime) authoritativeRecord.returnActualArrivalTime = String(record.returnActualArrivalTime).slice(0, 10);
    }
  }
  authoritativeRecord.submissionFingerprint = submissionFingerprint;
  const createPath = "/projects/" + project + "/databases/" + database + "/documents/bookings?documentId=" + encodeURIComponent(bookingId);
  // Reserve a slot atomically before saving, so parallel requests cannot pass the cap.
  // If the counter cannot be updated, fall back to a non-atomic read: the cap still
  // applies whenever the count is readable, and a booking is never refused because
  // the counter itself is down. Those bookings are flagged for the office to review.
  let reserved = null;
  try { reserved = await adjustPhoneDailyBooking(env, token, record.customerPhone, 1); }
  catch (error) {
    console.error("Phone booking limit unavailable; using the non-atomic fallback", String(error).slice(0, 180));
    let observed = null;
    try { observed = await readPhoneDailyBookingCount(env, token, record.customerPhone); }
    catch (readError) {
      console.error("Phone booking limit fallback read failed", String(readError).slice(0, 180));
    }
    if (observed !== null && observed >= PHONE_DAILY_BOOKING_LIMIT) {
      return jsonResponse({ error: "booking_rate_limited_phone", limit: PHONE_DAILY_BOOKING_LIMIT }, 429, { ...cors, "retry-after": "3600" });
    }
    await flagPhoneLimitFallback(env, token, bookingId, record.customerPhone, observed);
  }
  const releaseSlot = () => {
    if (reserved === null) return Promise.resolve();
    return adjustPhoneDailyBooking(env, token, record.customerPhone, -1)
      .catch((error) => console.error("Phone booking slot not released", String(error).slice(0, 180)));
  };
  if (reserved !== null && reserved > PHONE_DAILY_BOOKING_LIMIT) {
    await releaseSlot();
    return jsonResponse({ error: "booking_rate_limited_phone", limit: PHONE_DAILY_BOOKING_LIMIT }, 429, { ...cors, "retry-after": "3600" });
  }
  let created;
  try {
    created = await firestore(env, token, createPath, {
      method: "POST",
      body: JSON.stringify({ fields: toFirestoreFields(authoritativeRecord) })
    });
  } catch (error) {
    // A network/5xx failure can happen after Firestore committed the booking.
    // Verify the document before releasing its reserved slot; otherwise a
    // committed booking could be omitted from the daily phone limit.
    let retry;
    try {
      retry = await firestore(env, token, documentPath);
    } catch (verificationError) {
      console.error("Booking persistence outcome is uncertain; keeping the reserved phone slot", {
        bookingId,
        error: String(verificationError).slice(0, 180)
      });
      return jsonResponse({ error: "booking_persistence_uncertain" }, 503, cors);
    }
    if (retry.status === 200 && retry.data?.fields) {
      const saved = decodeFirestoreDocument(retry.data);
      if (saved.customerId === customer.uid && saved.submissionFingerprint === submissionFingerprint) {
        created = { status: 200, data: retry.data };
      } else {
        await releaseSlot();
        return jsonResponse({ error: "booking_id_conflict" }, 409, cors);
      }
    } else if (retry.status === 404) {
      await releaseSlot();
      throw error;
    } else {
      console.error("Booking persistence outcome is uncertain; keeping the reserved phone slot", { bookingId });
      return jsonResponse({ error: "booking_persistence_uncertain" }, 503, cors);
    }
  }
  if (![200, 201].includes(created.status) || !created.data?.fields) await releaseSlot();
  if (created.status === 409) {
    const retry = await firestore(env, token, documentPath);
    const saved = decodeFirestoreDocument(retry.data);
    if (retry.status === 200 && saved.customerId === customer.uid && saved.submissionFingerprint === submissionFingerprint) {
      return jsonResponse({ ok: true, bookingId, record: saved, idempotent: true }, 200, cors);
    }
    return jsonResponse({ error: "booking_id_conflict" }, 409, cors);
  }
  if (![200, 201].includes(created.status) || !created.data?.fields) return jsonResponse({ error: "booking_persistence_failed" }, 502, cors);
  // The confirmation used to wait for the next scheduled run, which could take
  // up to a minute. Queue it and send it now; the scheduled run stays the retry
  // and recovery path, and the durable receipt markers keep this from sending
  // the same notification twice.
  try {
    const queued = await ensureRecentCustomerBookingReceipt(env, token, created.data, Date.now());
    if (queued) {
      await processPushQueue(env, token, new Map(), "booking_received_" + bookingId);
    }
  } catch (error) {
    console.error("Immediate booking receipt failed; the scheduled run will retry", {
      bookingId,
      error: String(error).slice(0, 220)
    });
  }
  const savedRecord = decodeFirestoreDocument(created.data);
  return jsonResponse({ ok: true, bookingId, record: savedRecord, pricing: trustedPricing }, 201, cors);
}

async function run(env) {
  if(!env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.FIREBASE_PROJECT_ID || !env.SUPER_ADMIN_UID) {
    console.log("Booking reminders inactive: configure Firebase service account and super-admin UID secrets.");
    return;
  }
  const token=await accessToken(env);
  try {
    await runCustomerDirectoryBackfill(env, token);
  } catch (error) {
    // Keep the reminder service available, but expose a sanitized reason so the
    // Pages deployment gate never waits on a migration that is failing silently.
    const safeError = safeCustomerDirectoryMigrationError(error);
    console.error("Customer directory backfill deferred; booking reminders will continue", safeError);
    try {
      const db = firestoreDatabase(env);
      const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
      const markerPath = "/projects/" + project + "/databases/" + db + "/documents/systemMigrations/" + CUSTOMER_DIRECTORY_MIGRATION_ID;
      await patchDocument(env, token, markerPath, {
        lastError: strField(safeError),
        lastErrorAt: strField(new Date().toISOString()),
        lastErrorDetail: strField(safeCustomerDirectoryMigrationDetail(error))
      });
    } catch (recordError) {
      console.error("Could not record customer directory backfill error", safeCustomerDirectoryMigrationError(recordError));
    }
  }
  // Resolve device tokens only for recipients that actually need a push this run.
  const tokenIndex = new Map();
  const now=Date.now();
  const [adminDocs,lastSuccessfulScanAt]=await Promise.all([
    queryDocuments(env,token,"adminUsers",booleanFieldFilter("active","EQUAL",true)),
    loadBookingScanCursor(env,token,now)
  ]);
  const scanPlan=buildBookingScanPlan(now,lastSuccessfulScanAt);
  const [newBookingDocs,outboundDueDocs,returnDueDocs]=await Promise.all([
    queryDocuments(env,token,"bookings",{
      compositeFilter:{op:"AND",filters:[
        stringFieldFilter("createdAt","GREATER_THAN_OR_EQUAL",scanPlan.createdFrom),
        stringFieldFilter("createdAt","LESS_THAN_OR_EQUAL",scanPlan.createdTo)
      ]}
    }),
    queryDocuments(env,token,"bookings",dateWindowOrFilter("pickupDateTime",scanPlan.dueWindows)),
    queryDocuments(env,token,"bookings",dateWindowOrFilter("returnPickupDateTime",scanPlan.dueWindows))
  ]);
  const bookingByName=new Map();
  for(const doc of [...newBookingDocs,...outboundDueDocs,...returnDueDocs]) bookingByName.set(doc.name,doc);
  const bookingDocs=[...bookingByName.values()];
  const admins=adminDocs.filter(d=>val(d,"active")===true).map(d=>d.name.split("/").pop());
  admins.push(env.SUPER_ADMIN_UID);
  const recipients=[...new Set(admins.filter(Boolean))];
  await processAdminPushTestRequests(env,token,tokenIndex);
  await processScheduledNotificationCampaigns(env,token,tokenIndex);
  await processCustomerBookingCancellations(env,token,recipients,tokenIndex);
  // Panel cancellations whose immediate fan-out never landed are recovered here.
  await sweepUnnotifiedAdminCancellations(env,token,tokenIndex);
  const recoveryNow=Date.now();
  let receiptRecoveryComplete = true;
  for(const bookingDoc of newBookingDocs) {
    try { await ensureRecentCustomerBookingReceipt(env,token,bookingDoc,recoveryNow); }
    catch(error) {
      receiptRecoveryComplete = false;
      console.error('Customer booking receipt recovery failed',{bookingId:bookingDoc.name?.split('/').pop(),error:String(error).slice(0,220)});
    }
  }
  const queueResult = await processPushQueue(env,token,tokenIndex);
  try {
    const stillPending = await queryDocumentsByStatuses(env, token, "pushQueue", ["pending", "processing"]);
    await savePushQueueStats(env, token, queueResult, stillPending.length);
  } catch (error) {
    console.error("Could not record push queue stats", String(error).slice(0, 180));
  }
  console.log("Booking reminders run started", {
    newBookingCount: newBookingDocs.length,
    dueBookingCount: bookingDocs.length - newBookingDocs.length,
    adminCount: recipients.length
  });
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
      const bookingAlertBody="رقم الطلب: "+formatBookingReference(id)+"\n"+"تم تسجيل حجز جديد للعميل "+customer+"\n"+from+" ← "+to+"\nموعد الرحلة: "+(val(doc,"pickupDateTime")||"—")+(lateBookingAlert?"\nملاحظة: وصل التنبيه متأخرًا بسبب تأخر المعالجة.":"");
      let allAdminPushesDelivered=recipients.length>0;
      for(const uid of recipients) {
        const delivery=await createAlert(env,token,uid,id,"booking-created",bookingAlertTitle,bookingAlertBody,tokenIndex);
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
        // Five-minute cron uses a bounded seven-minute catch-up window; deterministic alert IDs prevent duplicates.
        if(now<due || now-due>7*60*1000) continue;
        const title=label==="24h"?"تذكير: الرحلة بعد 24 ساعة":label==="12h"?"تذكير: الرحلة بعد 12 ساعة":"موعد تنفيذ الرحلة";
        const body="العميل: "+customer+"\n"+leg.from+" ← "+leg.to+"\nموعد الرحلة: "+leg.time+"\n"+(val(doc,"assignmentStatus")==="assigned"?"تم تخصيص سيارة وسائق.":"لم يكتمل تخصيص السيارة والسائق بعد.");
        for(const uid of recipients) await createAlert(env,token,uid,id,leg.key+"-"+label,title,body,tokenIndex);
      }
      }
    }
  }
  if (receiptRecoveryComplete) {
    await saveBookingScanCursor(env,token,new Date(now).toISOString());
  } else {
    console.error("Booking scan cursor held because customer receipt recovery must be retried");
  }
  console.log("Booking reminders run completed", {
    scannedBookingCount: bookingDocs.length,
    newBookingCount: newBookingDocs.length,
    adminCount: recipients.length,
    completedAt: new Date().toISOString()
  });
}

/* ---------------------------------------------------------------------------
 * Admin push test: POST /api/admin/push-test
 *
 * The dashboard needs an answer from FCM inside the click instead of waiting
 * for the next scheduled run. The route is deliberately narrow:
 *   - it verifies a Firebase ID token's RS256 signature against Google's
 *     public keys for this project (no new secret to hold),
 *   - it only ever sends to the caller's own registered devices,
 *   - it refuses anyone who is not the super admin or an active admin,
 *   - it allows five calls a minute per account.
 * ------------------------------------------------------------------------- */

const ADMIN_PUSH_TEST_LIMIT = 5;
const ADMIN_PUSH_TEST_WINDOW_MS = 60 * 1000;
const adminPushTestHits = new Map();

function base64UrlToBytes(value) {
  const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function base64UrlToText(value) {
  return new TextDecoder().decode(base64UrlToBytes(value));
}

export function validateFirebaseIdTokenClaims(payload, projectId, nowSeconds) {
  if (!payload || typeof payload !== "object") return "invalid_token";
  if (payload.aud !== projectId) return "wrong_audience";
  if (payload.iss !== "https://securetoken.google.com/" + projectId) return "wrong_issuer";
  if (typeof payload.sub !== "string" || !payload.sub) return "missing_subject";
  if (!Number.isFinite(payload.exp) || payload.exp <= nowSeconds) return "expired";
  if (Number.isFinite(payload.iat) && payload.iat > nowSeconds + 120) return "issued_in_the_future";
  return "";
}

export function decideScheduledCampaignSenderAccess({ senderUid, senderEmail, superAdminUid, adminDocument }) {
  if (!senderUid) return "not_admin";
  if (superAdminUid && senderUid === superAdminUid) return "allowed";
  const active = adminDocument && val(adminDocument, "active") === true;
  const emailMatches = adminDocument &&
    String(val(adminDocument, "email") || "").toLowerCase() === String(senderEmail || "").toLowerCase();
  if (!active || !emailMatches) return "not_admin";
  const permissions = stringArrayField(adminDocument, "permissions");
  if (!permissions.includes("messages.send")) return "missing_messages_permission";
  if (!permissions.some((permission) => ["members.read", "members.manage"].includes(permission))) {
    return "missing_members_permission";
  }
  return "allowed";
}

export function hasScheduledCampaignRecipient(uid, customerDocument) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(uid || ""))) return false;
  const expectedSuffix = "/documents/customerDirectoryProfiles/" + uid;
  return Boolean(customerDocument?.name && String(customerDocument.name).endsWith(expectedSuffix));
}

export function decideAdminPushTestAccess({ uid, emailVerified, superAdminUid, adminDocument }) {
  if (!uid) return "not_admin";
  if (uid === superAdminUid) return emailVerified ? "allowed" : "email_unverified";
  const active = adminDocument && val(adminDocument, "active") === true;
  const emailMatches = adminDocument &&
    String(val(adminDocument, "email") || "").toLowerCase() === String(emailVerified || "").toLowerCase();
  if (!active || !emailMatches) return "not_admin";
  return "allowed";
}

// val() reads scalar fields only; permissions is a Firestore array field.
function stringArrayField(doc, key) {
  const values = doc?.fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values.map((entry) => String(entry?.stringValue ?? "")).filter(Boolean);
}

// Flushing a booking's queued notification delivers a customer message about a
// booking, so an admin needs booking access for it, not only an active admin
// record. The super admin keeps full access.
export const BOOKING_PUSH_TEST_PERMISSIONS = ["bookings.manage", "bookings.read"];

export function decideBookingPushTestAccess({ uid, emailVerified, superAdminUid, adminDocument, bookingId }) {
  const base = decideAdminPushTestAccess({ uid, emailVerified, superAdminUid, adminDocument });
  if (base !== "allowed") return base;
  if (!bookingId) return "allowed";
  if (uid === superAdminUid) return "allowed";
  const granted = stringArrayField(adminDocument, "permissions");
  return granted.some((permission) => BOOKING_PUSH_TEST_PERMISSIONS.includes(permission))
    ? "allowed"
    : "missing_booking_permission";
}

async function verifyFirebaseIdToken(env, idToken) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) return { error: "invalid_token" };
  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlToText(parts[0]));
    payload = JSON.parse(base64UrlToText(parts[1]));
  } catch {
    return { error: "invalid_token" };
  }
  if (header.alg !== "RS256" || !header.kid) return { error: "invalid_token" };
  const claimError = validateFirebaseIdTokenClaims(payload, env.FIREBASE_PROJECT_ID, Math.floor(Date.now() / 1000));
  if (claimError) return { error: claimError };
  const keyResponse = await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
  if (!keyResponse.ok) return { error: "key_fetch_failed" };
  const keySet = await keyResponse.json();
  const jwk = Array.isArray(keySet.keys) ? keySet.keys.find((key) => key.kid === header.kid) : null;
  if (!jwk) return { error: "unknown_key" };
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    base64UrlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  if (!valid) return { error: "bad_signature" };
  return { payload };
}

function adminPushTestRateLimited(uid) {
  const now = Date.now();
  const hits = (adminPushTestHits.get(uid) || []).filter((at) => now - at < ADMIN_PUSH_TEST_WINDOW_MS);
  if (hits.length >= ADMIN_PUSH_TEST_LIMIT) {
    adminPushTestHits.set(uid, hits);
    return true;
  }
  hits.push(now);
  adminPushTestHits.set(uid, hits);
  return false;
}

/**
 * A cancellation made from the admin panel writes no bookingCancellationEvents
 * document, so the scheduled cancellation pass never sees it and the other
 * admins are never told. The same authenticated call that flushes the customer
 * notification therefore fans the alert out to every active admin, each on all
 * of their registered devices. The alert id is deterministic per admin and
 * booking, so a retry or a second path cannot duplicate it.
 */
export async function alertAdminsAboutCancellation(env, token, bookingId, bookingData) {
  let adminDocs = [];
  try {
    adminDocs = await queryDocuments(env, token, "adminUsers", booleanFieldFilter("active", "EQUAL", true));
  } catch (error) {
    console.error("Could not list admins for a cancellation alert", { bookingId, error: String(error).slice(0, 200) });
  }
  const uids = [...new Set([
    ...adminDocs.filter((document) => val(document, "active") === true)
      .map((document) => String(document.name || "").split("/").pop())
      .filter(Boolean),
    ...(env.SUPER_ADMIN_UID ? [String(env.SUPER_ADMIN_UID)] : []),
  ])];
  if (!uids.length) return { admins: 0, delivered: 0, failed: 0 };
  const reference = formatBookingReference(bookingId);
  const from = String(val(bookingData, "pickupLocation") || "");
  const to = String(val(bookingData, "dropoffLocation") || "");
  const tripAt = String(val(bookingData, "pickupDateTime") || "");
  const title = "تم إلغاء حجز";
  const body = ("أُلغي الحجز رقم " + reference + (from || to ? "\n" + from + " ← " + to : "") +
    (tripAt ? "\nموعد الرحلة: " + tripAt : "") + "\nأُلغي من لوحة الإدارة.").slice(0, 900);
  let delivered = 0;
  let failed = 0;
  for (const adminUid of uids) {
    try {
      const result = await createAlert(env, token, adminUid, bookingId, "booking-cancelled", title, body, undefined);
      if (result.pushSent) delivered += 1;
    } catch (error) {
      failed += 1;
      console.error("Could not alert an admin about a panel cancellation", { adminUid, bookingId, error: String(error).slice(0, 200) });
    }
  }
  console.log("Panel cancellation alerts", { bookingId, admins: uids.length, delivered, failed });
  return { admins: uids.length, delivered, failed };
}

async function handleAdminPushTest(request, env) {
  const origin = request.headers.get("Origin") || "";
  const cors = bookingCors(origin);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, cors);
  if (origin && !strictOriginAllowed(origin)) return jsonResponse({ error: "origin_not_allowed" }, 403, cors);

  let body = null;
  try { body = await request.clone().json(); } catch { body = null; }

  const authorization = request.headers.get("Authorization") || "";
  const idToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!idToken) return jsonResponse({ error: "missing_id_token" }, 401, cors);

  let verification;
  try {
    verification = await verifyFirebaseIdToken(env, idToken);
  } catch (error) {
    console.error("Admin push test could not verify the ID token", String(error).slice(0, 180));
    return jsonResponse({ error: "verification_failed" }, 401, cors);
  }
  if (!verification.payload) return jsonResponse({ error: verification.error || "invalid_token" }, 401, cors);

  const uid = verification.payload.sub;
  const email = String(verification.payload.email || "");
  const emailVerified = verification.payload.email_verified === true;
  const token = await accessToken(env);
  let adminDocument = null;
  try {
    const db = firestoreDatabase(env);
    const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
    const document = await firestore(env, token, "/projects/" + project + "/databases/" + db + "/documents/adminUsers/" + encodeURIComponent(uid));
    adminDocument = document.data || null;
  } catch {
    adminDocument = null;
  }
  // A booking status change already writes its inbox item and push queue item in
  // one transaction. Sending a bookingId here only delivers what Firestore
  // already holds for that booking, to the customer it belongs to: the caller
  // cannot choose a recipient, a title or a body.
  const bookingId = String((body && body.bookingId) || "");
  const access = decideBookingPushTestAccess({
    uid,
    emailVerified: emailVerified ? email : "",
    superAdminUid: env.SUPER_ADMIN_UID,
    adminDocument,
    bookingId
  });
  if (access === "email_unverified") return jsonResponse({ error: "email_unverified" }, 403, cors);
  if (access === "missing_booking_permission") return jsonResponse({ error: "missing_booking_permission" }, 403, cors);
  if (access !== "allowed") return jsonResponse({ error: "not_admin" }, 403, cors);
  if (adminPushTestRateLimited(uid)) return jsonResponse({ error: "rate_limited" }, 429, cors);

  if (bookingId) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(bookingId)) return jsonResponse({ error: "invalid_booking_id" }, 400, cors);
    const db = firestoreDatabase(env);
    const project = encodeURIComponent(env.FIREBASE_PROJECT_ID);
    const booking = await firestore(env, token, "/projects/" + project + "/databases/" + db + "/documents/bookings/" + encodeURIComponent(bookingId));
    if (booking.status !== 200 || !booking.data) return jsonResponse({ error: "booking_not_found" }, 404, cors);
    const customerId = String(val(booking.data, "customerId") || "");
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(customerId)) return jsonResponse({ error: "booking_has_no_customer" }, 409, cors);
    await processPushQueue(env, token, new Map(), null, bookingId);
    // A panel cancellation must reach the admins' devices, not only the panel.
    const cancelled = String(val(booking.data, "status") || "") === "cancelled";
    const adminAlerts = cancelled
      ? await alertAdminsAboutCancellation(env, token, bookingId, booking.data)
      : null;
    return jsonResponse({ ok: true, bookingId, flushed: true, ...(adminAlerts ? { adminAlerts } : {}) }, 200, cors);
  }

  const devices = await loadFcmTokensForUid(env, token, uid, null);
  if (!devices.length) return jsonResponse({ ok: false, error: "no_registered_device", devices: 0 }, 200, cors);

  const results = [];
  for (const device of devices) {
    const response = await fetch("https://fcm.googleapis.com/v1/projects/" + encodeURIComponent(env.FIREBASE_PROJECT_ID) + "/messages:send", {
      method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({
        message: {
          token: val(device, "token"),
          data: {
            type: "push_test",
            title: "الوكيل | اختبار الإشعارات",
            body: "تم استلام الإشعار التجريبي على هذا الجهاز بنجاح.",
            url: "/admin/"
          },
          webpush: { headers: { Urgency: "high" } }
        }
      })
    });
    const body = await response.json().catch(() => ({}));
    results.push({
      accepted: response.ok,
      status: response.status,
      messageId: response.ok ? String(body.name || "") : "",
      error: response.ok ? "" : String(body?.error?.status || body?.error?.message || "").slice(0, 120)
    });
  }
  const accepted = results.filter((result) => result.accepted).length;
  return jsonResponse({
    ok: accepted > 0,
    devices: devices.length,
    accepted,
    failed: devices.length - accepted,
    results
  }, 200, cors);
}

export default {
  async scheduled(controller,env,ctx) {
    // Fail the run instead of scanning nothing: a silent cron that cannot reach
    // the right database looks healthy and stops every reminder and notification.
    if (!String(env?.FIRESTORE_DATABASE_ID ?? "").trim()) {
      console.error("Booking reminder scheduled run refused: FIRESTORE_DATABASE_ID is not set");
      throw new Error("firestore_database_id_missing");
    }
    console.log("Booking reminder scheduled run started", {
      cron: controller.cron,
      scheduledTime: new Date(controller.scheduledTime).toISOString()
    });
    // Let a failed run remain a failed invocation: the cron smoke test and
    // Cloudflare observability must not mistake a swallowed exception for
    // a healthy scheduled execution.
    ctx.waitUntil(run(env).catch(error => {
      console.error("Booking reminder scheduled run failed", String(error).slice(0,500));
      throw error;
    }));
  },
  async fetch(request,env) {
    const url=new URL(request.url);
    try {
      if(url.pathname==="/api/bookings") return await submitServerAuthoritativeBooking(request,env);
      if(url.pathname==="/api/account/delete") return await handleAccountDelete(request,env);
      if(url.pathname==="/health") return workerHealthResponse(env);
      if(url.pathname==="/api/admin/push-test") return handleAdminPushTest(request,env);
      return new Response("Al Wakeel booking reminders worker");
    } catch(error) {
      // A missing database binding must never be answered with a success: the
      // caller gets a readable 503 (with CORS, so the booking form can show it)
      // and the log says what is wrong.
      if(error && error.code==="firestore_database_id_missing") {
        console.error("Booking worker refused a request: FIRESTORE_DATABASE_ID is not set, so the booking would be written to a database the panel does not read");
        return jsonResponse({error:"firestore_database_unavailable",message:"Booking storage is not configured, so the request was not accepted."},503,bookingCors(request.headers.get("Origin") || ""));
      }
      throw error;
    }
  }
};
