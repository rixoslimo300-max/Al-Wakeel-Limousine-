import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';

const projectId = 'demo-alwakeel-e2e';
const databaseId = 'ai-studio-b275346b-7a44-492c-932b-7c87a20b5557';
const app = initializeApp({
  apiKey: 'emulator-only-api-key',
  authDomain: projectId + '.firebaseapp.com',
  projectId,
  appId: '1:123456789:web:emulator',
}, 'isolated-e2e');
const auth = getAuth(app);
connectAuthEmulator(auth, `http://127.0.0.1:${process.env.FIREBASE_AUTH_EMULATOR_PORT || 9099}`, { disableWarnings: true });
const db = getFirestore(app, databaseId);
connectFirestoreEmulator(db, '127.0.0.1', Number(process.env.FIRESTORE_EMULATOR_PORT || 8080));

test('isolated Auth + Firestore rules deny direct booking writes but accept customer profile writes', { timeout: 45_000 }, async () => {
  try {
  const credential = await signInAnonymously(auth);
  const uid = credential.user.uid;
  assert.ok(uid);
  const bookingId = 'e2e_' + uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
  const booking = {
    customerId: uid,
    customerName: 'Emulator Test',
    customerPhone: '+201000000000',
    customerEmail: '',
    serviceId: 'transfer-booking',
    serviceName: 'Alexandria to Borg El Arab Airport',
    vehicleCategoryId: 'sedan_comfort',
    pickupLocation: 'Alexandria',
    dropoffLocation: 'Borg El Arab Airport',
    pickupDateTime: '2026-12-06T10:00',
    passengersCount: 2,
    luggageCount: 2,
    notes: '',
    status: 'pending_review',
    estimatedPrice: 850,
    paymentStatus: 'unpaid',
    createdAt: new Date().toISOString(),
    serviceCategory: 'sedan_comfort',
    serviceCategoryLabel: 'Comfort Sedan',
    pricingType: 'fixed',
    assignmentStatus: 'unassigned',
  };
  const bookingRef = doc(db, 'bookings', bookingId);
  await assert.rejects(
    setDoc(bookingRef, booking),
    (error) => error?.code === 'permission-denied',
  );

  const profileRef = doc(db, 'customers', uid);
  await setDoc(profileRef, { displayName: 'Emulator Test', phone: '+201000000000', updatedAt: new Date().toISOString() }, { merge: true });
  const profile = await getDoc(profileRef);
  assert.equal(profile.data()?.displayName, 'Emulator Test');
  } finally {
    await deleteApp(app);
  }
});
