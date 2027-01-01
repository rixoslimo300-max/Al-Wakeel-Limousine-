import React, { useEffect, useRef, useState } from 'react';
import { Booking, Service, Vehicle, PricingRule, BookingStatus, ServiceCategoryKey, Driver, FleetVehicle, BookingOperation, PaymentStatus } from '../types';
import { auth } from '../lib/firebaseAuth';
import {
  db,
  collection,
  doc,
  getDocFromServer,
  runTransaction,
  onSnapshot,
  query,
  where,
  OperationType,
  handleFirestoreError,
  isOfflineOrNetworkError,
} from '../lib/firebaseFirestore';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Wrench, Plus, Trash2, WifiOff, Edit3, Car, ShieldAlert } from 'lucide-react';
import { SafeImage } from './SafeImage';
import { AdminUsersPanel } from './AdminUsersPanel';
import { AdminMessagesPanel } from './AdminMessagesPanel';
import { AdminDriversPanel } from './AdminDriversPanel';
import { AdminFleetVehiclesPanel } from './AdminFleetVehiclesPanel';
import { AdminOperationalNotifications } from './AdminOperationalNotifications';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminAuditLogPanel } from './AdminAuditLogPanel';
import { AdminMembersPanel } from './AdminMembersPanel';
import { AdminPresencePanel } from './AdminPresencePanel';

const AdminContentPanel = React.lazy(() => import('./AdminContentPanel').then((module) => ({ default: module.AdminContentPanel })));
const AdminMediaPanel = React.lazy(() => import('./AdminMediaPanel').then((module) => ({ default: module.AdminMediaPanel })));

import { commitAdminAuditBatch } from '../lib/adminAudit';
import { VERIFIED_FLEET_MODELS } from '../data/verifiedFleet';
import {
  SERVICE_CATEGORIES,
  extractStructuredRouteRules,
} from '../lib/bookingEngine';
import { findMalformedPricingRules } from '../lib/pricingRuleParser';
import {
  buildAssignmentNotificationPayload,
  buildBookingStatusNotificationPayload,
  buildDeterministicOperationalNotificationId,
  buildPushSafeBody,
} from '../lib/notifications';
import { formatEgp } from '../lib/currency';

interface AdminDashboardProps {
  services: Service[];
  vehicles: Vehicle[];
  pricingRules: PricingRule[];
  onPricingRulesUpdated?: (rules: PricingRule[]) => void;
}

function resolveBookingCategoryKey(booking: Booking): ServiceCategoryKey {
  if (booking.serviceCategory && SERVICE_CATEGORIES[booking.serviceCategory]) {
    return booking.serviceCategory;
  }
  if (booking.vehicleCategoryId === 'premium-minivan') {
    return 'mini_van_premium';
  }
  if (booking.vehicleCategoryId === 'hiace-van') return 'van';
  if (booking.vehicleCategoryId === 'family-van') {
    return booking.passengersCount > 3 || booking.luggageCount > 5 ? 'van' : 'mini_van';
  }
  if (booking.vehicleCategoryId === 'vip-suv') {
    return 'suv_premium';
  }
  return 'sedan_comfort';
}

const BookingFlightDetails: React.FC<{ booking: Booking }> = ({ booking }) => {
  const hasOutbound = Boolean(booking.airline || booking.flightNumber);
  const hasReturn = Boolean(booking.hasReturnTrip && (booking.returnAirline || booking.returnFlightNumber));
  if (!hasOutbound && !hasReturn) return null;

  const renderLeg = (title: string, airline?: string, flightNumber?: string) => (
    <div className="space-y-1.5">
      <p className="text-xs font-bold text-white">{title}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        {airline && <p><span className="text-[#9A9A96]">شركة الطيران: </span><span className="text-white">{airline}</span></p>}
        {flightNumber && <p><span className="text-[#9A9A96]">رقم الرحلة: </span><span className="text-white" dir="ltr">{flightNumber}</span></p>}
      </div>
    </div>
  );

  return (
    <section aria-label="بيانات رحلات الطيران" className="bg-[#101010] p-4 rounded-2xl border border-[#C9A96B]/20 space-y-3">
      <h4 className="text-sm font-bold text-[#C9A96B]">بيانات الطيران</h4>
      {hasOutbound && renderLeg('رحلة الذهاب', booking.airline, booking.flightNumber)}
      {hasReturn && <div className="border-t border-white/10 pt-3">{renderLeg('رحلة العودة', booking.returnAirline, booking.returnFlightNumber)}</div>}
    </section>
  );
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  services,
  vehicles,
  pricingRules,
  onPricingRulesUpdated,
}) => {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authChecked, setAuthChecked] = useState(Boolean(auth.currentUser));
  const [adminProfileChecked, setAdminProfileChecked] = useState(false);
  const [adminPermissions, setAdminPermissions] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'bookings' | 'pricing' | 'fleet' | 'admins' | 'messages' | 'drivers' | 'analytics' | 'fleetInternal' | 'audit' | 'members' | 'presence' | 'content' | 'media'>('bookings');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const customerHistoryDialogRef = useRef<HTMLElement>(null);
  const customerHistoryCloseRef = useRef<HTMLButtonElement>(null);
  const [fleetVehicles, setFleetVehicles] = useState<FleetVehicle[]>([]);
  const [bookingOperations, setBookingOperations] = useState<Record<string, BookingOperation>>({});
  const [assignedFleetVehicleIdInput, setAssignedFleetVehicleIdInput] = useState('');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineNotice, setOfflineNotice] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const structuredRules = extractStructuredRouteRules(pricingRules);

  useEffect(() => {
    if (!selectedCustomerId) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => customerHistoryCloseRef.current?.focus());
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setSelectedCustomerId(null); return; }
      if (event.key !== 'Tab') return;
      const dialog = customerHistoryDialogRef.current; if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter((element) => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
      if (focusable.length === 0) { event.preventDefault(); dialog.focus(); return; }
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener('keydown', handleKeyDown); if (previouslyFocused?.isConnected) previouslyFocused.focus(); };
  }, [selectedCustomerId]);


  // Route Pricing Configuration Form State (Add or Edit)
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleRouteName, setRuleRouteName] = useState('');
  const [ruleOrigin, setRuleOrigin] = useState('');
  const [ruleDestination, setRuleDestination] = useState('');
  const [ruleSedanPrice, setRuleSedanPrice] = useState<string>('');
  const [ruleSuvPrice, setRuleSuvPrice] = useState<string>('');
  const [ruleMiniVanPrice, setRuleMiniVanPrice] = useState<string>('');
  const [ruleMiniVanPremiumPrice, setRuleMiniVanPremiumPrice] = useState<string>('');
  const [ruleVanPrice, setRuleVanPrice] = useState<string>('');
  const [ruleIsActive, setRuleIsActive] = useState<boolean>(true);
  const [ruleBidirectional, setRuleBidirectional] = useState<boolean>(false);
  const [ruleNotes, setRuleNotes] = useState<string>('');
  const [confirmDeleteRuleId, setConfirmDeleteRuleId] = useState<string | null>(null);

  // Selected booking for Price + Internal Vehicle Assignment modal
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [finalPriceInput, setFinalPriceInput] = useState<number>(0);
  const [paymentStatusInput, setPaymentStatusInput] = useState<PaymentStatus>('unpaid');
  const [paymentAuditEntries, setPaymentAuditEntries] = useState<Array<{
    id: string;
    previousStatus: string;
    newStatus: string;
    changedAt: string;
    changedByEmail: string;
  }>>([]);
  const [paymentAuditLoadError, setPaymentAuditLoadError] = useState(false);
  const [priceNotesInput, setPriceNotesInput] = useState<string>('');
  const [assignedVehicleInput, setAssignedVehicleInput] = useState<string>('');
  const [assignedDriverInput, setAssignedDriverInput] = useState<string>('');
  const [assignedDriverIdInput, setAssignedDriverIdInput] = useState<string>('');
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [driversLoadError, setDriversLoadError] = useState(false);
  const [assignmentStatusInput, setAssignmentStatusInput] = useState<'unassigned' | 'partial' | 'assigned'>('unassigned');

  useEffect(() => {
    let cancelled = false;
    let authRevision = 0;
    const unsub = onAuthStateChanged(auth, async (current) => {
      const revision = ++authRevision;
      setUser(current);
      setAdminPermissions([]);
      setAuthChecked(false);
      setAdminProfileChecked(false);
      if (!current) {
        setAdminPermissions([]);
        if (!cancelled && revision === authRevision) { setAuthChecked(true); setAdminProfileChecked(true); }
        return;
      }
      const isOwner = current.email?.toLowerCase() === 'eyad.marine30@gmail.com' && current.emailVerified === true;
      if (isOwner) {
        setAdminPermissions(['*']);
        if (!cancelled && revision === authRevision) { setAuthChecked(true); setAdminProfileChecked(true); }
        return;
      }
      try {
        const profileSnapshot = await getDocFromServer(doc(db, 'adminUsers', current.uid));
        const profile = profileSnapshot.exists() ? profileSnapshot.data() : null;
        if (!cancelled && revision === authRevision && profile?.active === true && profile.email?.toLowerCase() === current.email?.toLowerCase() && current.emailVerified === true && Array.isArray(profile.permissions)) {
          setAdminPermissions(profile.permissions.filter((permission: unknown): permission is string => typeof permission === 'string'));
        } else if (!cancelled && revision === authRevision) { setAdminPermissions([]); }
      } catch { if (!cancelled && revision === authRevision) setAdminPermissions([]); }
      if (!cancelled && revision === authRevision) { setAuthChecked(true); setAdminProfileChecked(true); }
    });
    return () => { cancelled = true; unsub(); };
  }, []);

  const isSuperAdmin = user?.email?.toLowerCase() === 'eyad.marine30@gmail.com' && user.emailVerified === true;
  const hasPermission = (permission: string) => isSuperAdmin || adminPermissions.includes('*') || adminPermissions.includes(permission);
  const canReadBookings = hasPermission('bookings.read') || hasPermission('bookings.manage');


  const canManageBookings = hasPermission('bookings.manage');
  const canManagePricing = hasPermission('pricing.manage');

  // The catalogue drops documents it cannot read, so they never reach the list
  // below. The admin sees them here and can remove them.
  const [rawPricingDocuments, setRawPricingDocuments] = useState<Array<{ id: string; data: Record<string, unknown> }>>([]);
  useEffect(() => {
    if (!canManagePricing) {
      setRawPricingDocuments([]);
      return;
    }
    const unsubscribe = onSnapshot(
      collection(db, 'pricingRules'),
      (snapshot) => {
        const documents: Array<{ id: string; data: Record<string, unknown> }> = [];
        snapshot.forEach((document) => documents.push({ id: document.id, data: document.data() as Record<string, unknown> }));
        setRawPricingDocuments(documents);
      },
      () => setRawPricingDocuments([])
    );
    return () => unsubscribe();
  }, [canManagePricing]);

  const malformedRules = findMalformedPricingRules(rawPricingDocuments);
  const canManageFleet = hasPermission('fleet.manage');
  const canManageDrivers = hasPermission('drivers.manage');
  // Booking operators need read-only driver and fleet data to assign vehicles to trips.
  const canReadFleetVehicles = canManageFleet || canManageBookings;
  const canReadDrivers = canManageDrivers || canManageBookings;
  const canReadAnalytics = hasPermission('analytics.read') && canReadBookings;
  const canReadAudit = hasPermission('audit.read');
  const canReadPresence = hasPermission('presence.read');
  const canManageContent = hasPermission('content.manage');
  const canManageMedia = hasPermission('media.manage');
  const canManageAdmins = isSuperAdmin;
  const canSendMessages = hasPermission('messages.send');
  const canReadRecipients = hasPermission('members.read') || hasPermission('members.manage');
  const isAdmin = isSuperAdmin || adminPermissions.length > 0;

  useEffect(() => {
    if (!selectedBooking?.id || !canReadBookings) {
      setPaymentAuditEntries([]);
      setPaymentAuditLoadError(false);
      return;
    }
    const auditQuery = query(
      collection(db, 'bookingPaymentAudit'),
      where('bookingId', '==', selectedBooking.id)
    );
    return onSnapshot(
      auditQuery,
      (snapshot) => {
        const entries = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        } as {
          id: string;
          previousStatus: string;
          newStatus: string;
          changedAt: string;
          changedByEmail: string;
        }));
        entries.sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)));
        setPaymentAuditEntries(entries);
        setPaymentAuditLoadError(false);
      },
      () => {
        setPaymentAuditEntries([]);
        setPaymentAuditLoadError(true);
      }
    );
  }, [selectedBooking?.id, canReadBookings]);


  useEffect(() => {
    if (!canReadDrivers) {
      setDrivers([]);
      return;
    }
    return onSnapshot(
      collection(db, 'drivers'),
      (snapshot) => {
        setDrivers(snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as Driver))
          .sort((a, b) => a.name.localeCompare(b.name, 'ar')));
        setDriversLoadError(false);
      },
      () => setDriversLoadError(true)
    );
  }, [canReadDrivers]);

  useEffect(() => {
    if (!canReadFleetVehicles) { setFleetVehicles([]); return; }
    return onSnapshot(collection(db, 'fleetVehicles'), snapshot => {
      setFleetVehicles(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as FleetVehicle)));
    }, () => setDriversLoadError(true));
  }, [canReadFleetVehicles]);

  useEffect(() => {
    if (!canReadBookings) { setBookingOperations({}); return; }
    return onSnapshot(collection(db, 'bookingOperations'), snapshot => {
      const next: Record<string, BookingOperation> = {};
      snapshot.docs.forEach(item => { next[item.id] = { bookingId: item.id, ...item.data() } as BookingOperation; });
      setBookingOperations(next);
    }, () => showNotice('error', 'تعذر تحميل بيانات التخصيص الداخلية.'));
  }, [canReadBookings]);

  useEffect(() => {
    if (!canReadBookings) {
      setLoading(false);
      return;
    }

    const timer = setTimeout(() => {
      setLoading(false);
    }, 4500);

    const unsubscribe = onSnapshot(
      collection(db, 'bookings'),
      (snapshot) => {
        clearTimeout(timer);
        setOfflineNotice(false);
        const list: Booking[] = [];
        snapshot.forEach((d) => {
          list.push({ id: d.id, ...d.data() } as Booking);
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setBookings(list);
        setLoading(false);
      },
      (error) => {
        clearTimeout(timer);
        if (isOfflineOrNetworkError(error)) {
          setOfflineNotice(true);
          setLoading(false);
          return;
        }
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
  }, [canReadBookings]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  if (!adminProfileChecked) {
    return <div className="min-h-[70vh] flex items-center justify-center bg-[#101010] text-[#C9A96B]">جاري التحقق من صلاحيات الإدارة...</div>;
  }

  if (authChecked && !isAdmin) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-5 py-10 bg-[#101010] text-[#F6F5F1]">
        <div className="bg-[#242424] border border-[#C9A96B]/30 rounded-3xl p-8 max-w-md text-center space-y-4 shadow-2xl">
          <ShieldAlert className="w-12 h-12 text-[#C9A96B] mx-auto" />
          <h2 className="font-section-heading text-white">صلاحية الإدارة مطلوبة</h2>
          <p className="font-body text-[#9A9A96]">
            لوحة الإدارة والتسعير مخصصة لمديري التشغيل المصرح لهم فقط. يرجى تسجيل الدخول بحساب الإدارة المعتمد.
          </p>
        </div>
      </div>
    );
  }

  const handleUpdateStatus = async (bookingId: string, status: BookingStatus) => {
    if (!canManageBookings) return;
    const targetBooking = bookings.find((booking) => booking.id === bookingId);
    if (!targetBooking) {
      showNotice('error', 'لم يتم العثور على الحجز؛ حدّث القائمة وحاول مرة أخرى.');
      return;
    }
    if (targetBooking.status === status) return;

    const bookingRef = doc(db, 'bookings', bookingId);
    const operationRef = doc(db, 'bookingOperations', bookingId);
    const now = new Date().toISOString();
    const lifecycleAuditRef = doc(db, 'bookingLifecycleAudit', bookingId);
    const adminAuditRef = doc(collection(db, 'auditLogs'));
    const actor = auth.currentUser;

    try {
      if (!actor?.uid || !actor.email) {
        throw new Error('تعذر تحديد هوية المسؤول لحفظ سجل التدقيق.');
      }
      const statusUpdated = await runTransaction(db, async (transaction) => {
        const bookingSnapshot = await transaction.get(bookingRef);
        const operationSnapshot = await transaction.get(operationRef);
        if (!bookingSnapshot.exists()) throw new Error('الحجز لم يعد موجودًا.');
        const current = { id: bookingSnapshot.id, ...bookingSnapshot.data() } as Booking;
        if (current.status === status) return false;
        if (current.status === 'completed' || current.status === 'cancelled') {
          throw new Error('الحجز مكتمل أو ملغى بالفعل ولا يمكن تغيير حالته.');
        }
        if (current.status === 'in_progress' && status !== 'completed' && status !== 'cancelled') {
          throw new Error('الرحلة بدأت بالفعل؛ لا يمكن إرجاعها إلى حالة سابقة. يمكن اعتماد الإكمال أو الإلغاء الإداري فقط.');
        }
        const operation = operationSnapshot.exists() ? operationSnapshot.data() : null;
        const vehicleId = operationSnapshot.exists()
          ? String(operation?.assignedFleetVehicleId || '')
          : String(current.assignedFleetVehicleId || '');
        const driverId = operationSnapshot.exists()
          ? String(operation?.assignedDriverId || '')
          : String(current.assignedDriverId || '');
        const assignmentStatus = operationSnapshot.exists()
          ? String(operation?.assignmentStatus || 'unassigned')
          : String(current.assignmentStatus || 'unassigned');
        if (status === 'in_progress' && (assignmentStatus !== 'assigned' || !vehicleId || !driverId)) {
          throw new Error('لا يمكن بدء الرحلة قبل اكتمال تخصيص السيارة والسائق.');
        }
        const vehicleRef = vehicleId ? doc(db, 'fleetVehicles', vehicleId) : null;
        const driverRef = driverId ? doc(db, 'drivers', driverId) : null;
        const [vehicleSnapshot, driverSnapshot] = await Promise.all([
          vehicleRef ? transaction.get(vehicleRef) : Promise.resolve(null),
          driverRef ? transaction.get(driverRef) : Promise.resolve(null),
        ]);

        if (status === 'in_progress') {
          if (driverRef && (!driverSnapshot?.exists() || !['assigned', 'on_trip'].includes(String(driverSnapshot.data().status)))) {
            throw new Error('لا يمكن بدء الرحلة؛ حالة السائق لا تؤكد أنه مخصص لهذا الحجز.');
          }
          if (vehicleRef && (!vehicleSnapshot?.exists() || vehicleSnapshot.data().status !== 'assigned')) {
            throw new Error('لا يمكن بدء الرحلة؛ حالة السيارة لا تؤكد أنها مخصصة لهذا الحجز.');
          }
        }

        const isTerminalStatus = status === 'completed' || status === 'cancelled';
        const customerId = String(current.customerId || '');
        const senderUid = auth.currentUser?.uid || '';
        const notificationRevision = Math.max(0, Math.floor(Number(current.notificationRevision) || 0)) +
          (customerId && senderUid ? 1 : 0);
        transaction.update(bookingRef, {
          status,
          // Stamped so the Worker can sweep recent cancellations that never got
          // their admin alert out. updatedAt is already an allowed admin field.
          updatedAt: now,
          ...(isTerminalStatus ? {
            assignmentStatus: 'unassigned',
            assignedFleetVehicleId: '',
            assignedVehicleModel: '',
            assignedVehiclePlate: '',
            assignedDriverId: '',
            assignedDriverName: '',
          } : {}),
          ...(customerId && senderUid ? { notificationRevision } : {}),
        });
        if (customerId && senderUid) {
          const eventKey = `booking:${bookingId}:status:${notificationRevision}`;
          const notificationId = buildDeterministicOperationalNotificationId(eventKey);
          const notificationRef = doc(db, 'customers', customerId, 'inbox', notificationId);
          const notificationPayload = buildBookingStatusNotificationPayload({
            booking: current,
            nextStatus: status,
            senderUid,
            createdAt: now,
          });
          transaction.set(notificationRef, {
            ...notificationPayload,
            dedupeKey: eventKey,
          });
          // Queue the matching device push in the same transaction as the inbox item.
          const pushQueueRef = doc(db, 'pushQueue', notificationId);
          transaction.set(pushQueueRef, {
            targetUid: customerId,
            bookingId,
            title: notificationPayload.title,
            body: buildPushSafeBody({ bookingId, summary: notificationPayload.title }),
            type: notificationPayload.type || 'booking_status',
            targetRoute: notificationPayload.targetRoute || 'my-bookings',
            createdAt: now,
            status: 'pending',
            attempts: 0,
          });
          // Deliver it now instead of on the next scheduled tick; the queue item
          // stays the retry path if this call does not land.
          void import('../lib/firebaseMessaging')
            .then(({ flushBookingNotification }) => flushBookingNotification(bookingId))
            .catch((error) => { console.warn('[Push] Immediate status push failed; the queue will retry:', error); });
        }

        if (status === 'in_progress' && driverRef && driverSnapshot?.exists()) {
          transaction.update(driverRef, { status: 'on_trip', assignedBookingId: bookingId, lastReleasedBookingId: '' });
        }
        if (
          isTerminalStatus &&
          driverRef &&
          driverSnapshot?.exists() &&
          ['assigned', 'on_trip'].includes(String(driverSnapshot.data().status))
        ) {
          transaction.update(driverRef, { status: 'available', assignedBookingId: '', lastReleasedBookingId: bookingId });
        }
        if (
          isTerminalStatus &&
          vehicleRef &&
          vehicleSnapshot?.exists() &&
          vehicleSnapshot.data().status === 'assigned'
        ) {
          transaction.update(vehicleRef, { status: 'available', assignedBookingId: '', lastReleasedBookingId: bookingId, updatedAt: now });
        }
        if (isTerminalStatus) {
          transaction.set(operationRef, {
            bookingId,
            assignedFleetVehicleId: '',
            assignedVehicleModel: '',
            assignedVehiclePlate: '',
            assignedDriverId: '',
            assignedDriverName: '',
            assignmentStatus: 'unassigned',
            assignedByUid: auth.currentUser?.uid || '',
            assignedByEmail: auth.currentUser?.email || '',
            assignmentUpdatedAt: now,
          });
        }
        if (isTerminalStatus) {
          transaction.set(lifecycleAuditRef, {
            bookingId,
            terminalStatus: status,
            closedAt: now,
            closedByUid: actor.uid,
            closedByEmail: actor.email,
          });
        }
        transaction.set(adminAuditRef, {
          action: 'booking.status_changed',
          entityType: 'booking',
          entityId: bookingId,
          adminUid: actor.uid,
          adminEmail: actor.email,
          summary: 'Changed booking status',
          details: JSON.stringify({
            previousStatus: current.status,
            nextStatus: status,
            terminal: isTerminalStatus,
          }),
          createdAt: now,
        });
        return true;
      });

      if (!statusUpdated) {
        showNotice('success', 'تم تحديث الحالة بالفعل؛ لم يتم إنشاء إشعار مكرر.');
        return;
      }

      const notificationCreated = Boolean(targetBooking.customerId && auth.currentUser?.uid);
      showNotice(
        'success',
        notificationCreated
          ? 'تم تحديث حالة الحجز والموارد المرتبطة وحفظ سجل الإنهاء وإرسال إشعار العميل ضمن العملية الذرية.'
          : 'تم تحديث حالة الحجز والموارد التشغيلية وحفظ سجل الإنهاء.'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر تحديث حالة الحجز.';
      if (isOfflineOrNetworkError(error)) {
        showNotice('error', 'تعذر الاتصال بالخادم. لم يتم تأكيد التحديث؛ أعد المحاولة عند عودة الاتصال.');
      } else {
        showNotice('error', message);
        try {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
        } catch {
          // Logged
        }
      }
    }
  };

  const handleSaveBookingManagement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking || !canManageBookings) return;

    if (assignmentStatusInput === 'assigned' && (!assignedVehicleInput.trim() || !assignedDriverIdInput.trim() || !assignedDriverInput.trim())) {
      showNotice('error', 'التخصيص الكامل يتطلب تحديد السيارة والسائق معًا. يمكنك حفظ أحدهما فقط كتخصيص جزئي.');
      return;
    }
    if (assignmentStatusInput === 'partial' && !assignedVehicleInput.trim() && !assignedDriverIdInput.trim()) {
      showNotice('error', 'التخصيص الجزئي يتطلب تحديد سيارة أو سائق واحد على الأقل.');
      return;
    }
    if (!Number.isFinite(finalPriceInput) || finalPriceInput < 0 || finalPriceInput > 1000000) {
      showNotice('error', 'أدخل سعرًا نهائيًا صحيحًا بين صفر ومليون جنيه.');
      return;
    }

    const bookingId = selectedBooking.id;
    const previousOperation = bookingOperations[bookingId];
    const hasOperationRecord = Object.prototype.hasOwnProperty.call(bookingOperations, bookingId);
    const previousFleetVehicleId = hasOperationRecord
      ? String(previousOperation?.assignedFleetVehicleId || '')
      : String(selectedBooking.assignedFleetVehicleId || '');
    const previousDriverId = hasOperationRecord
      ? String(previousOperation?.assignedDriverId || '')
      : String(selectedBooking.assignedDriverId || '');
    const previousAssignmentStatus = hasOperationRecord
      ? String(previousOperation?.assignmentStatus || 'unassigned')
      : String(selectedBooking.assignmentStatus || 'unassigned');
    const nextFleetVehicleId = assignedFleetVehicleIdInput || '';
    const nextDriverId = assignedDriverIdInput || '';
    const hasVehicle = Boolean(nextFleetVehicleId && assignedVehicleInput.trim());
    const hasDriver = Boolean(nextDriverId && assignedDriverInput.trim());
    const resolvedAssignmentStatus: 'assigned' | 'partial' | 'unassigned' =
      hasVehicle && hasDriver ? 'assigned' : hasVehicle || hasDriver ? 'partial' : 'unassigned';
    const nextStatus: BookingStatus =
      selectedBooking.status === 'pending_review' && finalPriceInput > 0
        ? 'quote_provided'
        : selectedBooking.status;
    const now = new Date().toISOString();

    const bookingRef = doc(db, 'bookings', bookingId);
    const operationRef = doc(db, 'bookingOperations', bookingId);
    const nextVehicleRef = nextFleetVehicleId ? doc(db, 'fleetVehicles', nextFleetVehicleId) : null;
    const nextDriverRef = nextDriverId ? doc(db, 'drivers', nextDriverId) : null;
    const previousVehicleRef =
      previousFleetVehicleId && previousFleetVehicleId !== nextFleetVehicleId
        ? doc(db, 'fleetVehicles', previousFleetVehicleId)
        : null;
    const previousDriverRef =
      previousDriverId && previousDriverId !== nextDriverId
        ? doc(db, 'drivers', previousDriverId)
        : null;
    const adminAuditRef = doc(collection(db, 'auditLogs'));
    const actor = auth.currentUser;

    let notificationCreated = false;
    try {
      if (!actor?.uid || !actor.email) {
        throw new Error('تعذر تحديد هوية المسؤول لحفظ سجل التدقيق.');
      }
      await runTransaction(db, async (transaction) => {
        notificationCreated = false;
        const bookingSnapshot = await transaction.get(bookingRef);
        const operationSnapshot = await transaction.get(operationRef);
        if (!bookingSnapshot.exists()) throw new Error('الحجز لم يعد موجودًا.');
        const currentBooking = { id: bookingSnapshot.id, ...bookingSnapshot.data() } as Booking;
        if (currentBooking.status !== selectedBooking.status) {
          throw new Error('تغيرت حالة الحجز منذ فتح نافذة الإدارة. أغلقها وحدّث البيانات قبل الحفظ لتجنب الكتابة فوق تحديث أحدث.');
        }
        const storedOperation = operationSnapshot.exists() ? operationSnapshot.data() : null;
        const actualPreviousVehicleId = operationSnapshot.exists()
          ? String(storedOperation?.assignedFleetVehicleId || '')
          : String(selectedBooking.assignedFleetVehicleId || '');
        const actualPreviousDriverId = operationSnapshot.exists()
          ? String(storedOperation?.assignedDriverId || '')
          : String(selectedBooking.assignedDriverId || '');
        const actualPreviousAssignmentStatus = operationSnapshot.exists()
          ? String(storedOperation?.assignmentStatus || 'unassigned')
          : String(currentBooking.assignmentStatus || 'unassigned');
        if (
          actualPreviousVehicleId !== previousFleetVehicleId ||
          actualPreviousDriverId !== previousDriverId ||
          actualPreviousAssignmentStatus !== previousAssignmentStatus
        ) {
          throw new Error('تغير التخصيص منذ فتح النافذة. أغلقها وحدّث الحجز قبل المحاولة مرة أخرى.');
        }
        if (currentBooking.status === 'completed' || currentBooking.status === 'cancelled') {
          throw new Error('لا يمكن تخصيص موارد لرحلة مكتملة أو ملغاة.');
        }
        if (
          currentBooking.status === 'in_progress' &&
          (actualPreviousVehicleId !== nextFleetVehicleId || actualPreviousDriverId !== nextDriverId)
        ) {
          throw new Error('الرحلة بدأت بالفعل؛ لا يمكن تغيير السيارة أو السائق بعد بدء التنفيذ.');
        }

        const reads = await Promise.all([
          nextVehicleRef ? transaction.get(nextVehicleRef) : Promise.resolve(null),
          nextDriverRef ? transaction.get(nextDriverRef) : Promise.resolve(null),
          previousVehicleRef ? transaction.get(previousVehicleRef) : Promise.resolve(null),
          previousDriverRef ? transaction.get(previousDriverRef) : Promise.resolve(null),
        ]);
        const [nextVehicleSnapshot, nextDriverSnapshot, previousVehicleSnapshot, previousDriverSnapshot] = reads;

        if (nextVehicleRef) {
          if (!nextVehicleSnapshot?.exists()) throw new Error('السيارة المختارة غير موجودة في سجل الأسطول.');
          const vehicle = nextVehicleSnapshot.data();
          const isAlreadyAssignedHere = nextFleetVehicleId === previousFleetVehicleId;
          if (
            (!isAlreadyAssignedHere && vehicle.status !== 'available') ||
            (isAlreadyAssignedHere && vehicle.status !== 'assigned')
          ) {
            throw new Error('السيارة لم تعد متاحة أو لم تعد مسجلة كمخصصة لهذا الحجز. حدّث القائمة.');
          }
          if (Number(vehicle.passengers) < currentBooking.passengersCount || Number(vehicle.luggage) < currentBooking.luggageCount) {
            throw new Error('سعة السيارة المختارة لا تناسب عدد الركاب والحقائب في هذا الحجز.');
          }
        }

        if (nextDriverRef) {
          if (!nextDriverSnapshot?.exists()) throw new Error('السائق المختار غير موجود في سجل السائقين.');
          const driver = nextDriverSnapshot.data();
          const isAlreadyAssignedHere = nextDriverId === previousDriverId;
          if (
            (!isAlreadyAssignedHere && driver.status !== 'available') ||
            (isAlreadyAssignedHere && !['assigned', 'on_trip'].includes(String(driver.status)))
          ) {
            throw new Error('السائق المختار لم يعد متاحًا أو لم يعد مخصصًا لهذا الحجز. حدّث القائمة.');
          }
        }

        const actualAssignmentStatus = operationSnapshot.exists()
          ? String(storedOperation?.assignmentStatus || 'unassigned')
          : String(currentBooking.assignmentStatus || 'unassigned');
        const actualAssignmentChanged =
          actualPreviousVehicleId !== nextFleetVehicleId ||
          actualPreviousDriverId !== nextDriverId ||
          actualAssignmentStatus !== resolvedAssignmentStatus;
        const actualPriceChanged =
          currentBooking.finalAgreedPrice !== finalPriceInput ||
          (currentBooking.priceNotes || '') !== priceNotesInput;
        const actualStatusChanged = currentBooking.status !== nextStatus;
        const previousPaymentStatus = currentBooking.paymentStatus || 'unpaid';
        const actualPaymentStatusChanged = previousPaymentStatus !== paymentStatusInput;
        if (actualAssignmentChanged || actualPriceChanged || actualStatusChanged || actualPaymentStatusChanged) {
          transaction.set(adminAuditRef, {
            action: 'booking.operations_updated',
            entityType: 'booking',
            entityId: bookingId,
            adminUid: actor.uid,
            adminEmail: actor.email,
            summary: 'Updated booking price, assignment, status or payment state',
            details: JSON.stringify({
              assignmentChanged: actualAssignmentChanged,
              priceChanged: actualPriceChanged,
              statusChanged: actualStatusChanged,
              paymentStatusChanged: actualPaymentStatusChanged,
              previousStatus: currentBooking.status,
              nextStatus,
              previousPaymentStatus,
              nextPaymentStatus: paymentStatusInput,
              nextAssignmentStatus: resolvedAssignmentStatus,
            }),
            createdAt: now,
          });
        }
        const shouldNotifyCustomer = Boolean(
          currentBooking.customerId &&
          auth.currentUser?.uid &&
          (actualAssignmentChanged || actualPriceChanged || actualStatusChanged)
        );
        const nextNotificationRevision = Math.max(
          0,
          Math.floor(Number(currentBooking.notificationRevision) || 0)
        ) + (shouldNotifyCustomer ? 1 : 0);
        transaction.update(bookingRef, {
          finalAgreedPrice: finalPriceInput,
          priceNotes: priceNotesInput,
          status: nextStatus,
          paymentStatus: paymentStatusInput,
          assignmentStatus: resolvedAssignmentStatus,
          ...(shouldNotifyCustomer ? { notificationRevision: nextNotificationRevision } : {}),
        });
        if (actualPaymentStatusChanged) {
          const paymentAuditRef = doc(collection(db, 'bookingPaymentAudit'));
          transaction.set(paymentAuditRef, {
            bookingId,
            previousStatus: previousPaymentStatus,
            newStatus: paymentStatusInput,
            changedAt: now,
            changedByUid: auth.currentUser?.uid || '',
            changedByEmail: auth.currentUser?.email || '',
          });
        }
        if (shouldNotifyCustomer) {
          const senderUid = auth.currentUser!.uid;
          const eventKey = `booking:${bookingId}:operation:${nextNotificationRevision}`;
          const notificationId = buildDeterministicOperationalNotificationId(eventKey);
          const notificationRef = doc(db, 'customers', currentBooking.customerId, 'inbox', notificationId);
          const notificationPayload =
            resolvedAssignmentStatus === 'assigned' && (actualAssignmentChanged || actualPriceChanged)
              ? buildAssignmentNotificationPayload({
                  booking: currentBooking,
                  vehicleModel: assignedVehicleInput.trim(),
                  driverName: assignedDriverInput.trim(),
                  finalPrice: finalPriceInput,
                  priceNotes: priceNotesInput,
                  senderUid,
                  createdAt: now,
                })
              : actualPriceChanged
                ? {
                    title: `تحديث السعر للحجز #${bookingId.slice(0, 8)}`,
                    body: [
                      `تم تحديث السعر المعتمد لحجزك (${currentBooking.pickupLocation} ← ${currentBooking.dropoffLocation}).`,
                      `السعر الحالي: ${formatEgp(finalPriceInput)}.`,
                      priceNotesInput.trim() ? `ملاحظات: ${priceNotesInput.trim()}` : '',
                      actualStatusChanged ? `حالة الحجز: ${nextStatus}` : '',
                    ].filter(Boolean).join('\n').slice(0, 2000),
                    category: 'booking' as const,
                    type: 'booking_status' as const,
                    createdAt: now,
                    senderUid,
                    isRead: false,
                    readAt: null,
                    bookingId,
                    targetRoute: 'my-bookings' as const,
                    targetScope: 'booking_event' as const,
                  }
                : actualStatusChanged
                  ? buildBookingStatusNotificationPayload({
                      booking: { ...currentBooking, finalAgreedPrice: finalPriceInput },
                      nextStatus,
                      senderUid,
                      createdAt: now,
                    })
                  : null;
          if (notificationPayload) {
            transaction.set(notificationRef, { ...notificationPayload, dedupeKey: eventKey });
            // Keep customer inbox and push delivery in one atomic booking update.
            const pushQueueRef = doc(db, 'pushQueue', notificationId);
            transaction.set(pushQueueRef, {
              targetUid: currentBooking.customerId,
              bookingId,
              title: notificationPayload.title,
              body: buildPushSafeBody({ bookingId, summary: notificationPayload.title }),
              type: notificationPayload.type || 'booking_status',
              targetRoute: notificationPayload.targetRoute || 'my-bookings',
              createdAt: now,
              status: 'pending',
              attempts: 0,
            });
            notificationCreated = true;
          }
        }

        transaction.set(operationRef, {
          bookingId,
          assignedFleetVehicleId: nextFleetVehicleId,
          assignedVehicleModel: hasVehicle ? assignedVehicleInput.trim() : '',
          assignedVehiclePlate: hasVehicle ? String(nextVehicleSnapshot?.data()?.plateNumber || '') : '',
          assignedDriverId: nextDriverId,
          assignedDriverName: hasDriver ? assignedDriverInput.trim() : '',
          assignmentStatus: resolvedAssignmentStatus,
          assignedByUid: auth.currentUser?.uid || '',
          assignedByEmail: auth.currentUser?.email || '',
          assignmentUpdatedAt: now,
        });

        if (
          previousDriverRef &&
          previousDriverSnapshot?.exists() &&
          ['assigned', 'on_trip'].includes(String(previousDriverSnapshot.data().status))
        ) {
          transaction.update(previousDriverRef, { status: 'available', assignedBookingId: '', lastReleasedBookingId: bookingId });
        }
        if (nextDriverRef) transaction.update(nextDriverRef, {
          status: currentBooking.status === 'in_progress' ? 'on_trip' : 'assigned',
          assignedBookingId: bookingId,
          lastReleasedBookingId: '',
        });

        if (
          previousVehicleRef &&
          previousVehicleSnapshot?.exists() &&
          previousVehicleSnapshot.data().status === 'assigned'
        ) {
          transaction.update(previousVehicleRef, { status: 'available', assignedBookingId: '', lastReleasedBookingId: bookingId, updatedAt: now });
        }
        if (nextVehicleRef) transaction.update(nextVehicleRef, { status: 'assigned', assignedBookingId: bookingId, lastReleasedBookingId: '', updatedAt: now });
      });

      setSelectedBooking(null);
      showNotice(
        'success',
        notificationCreated
          ? 'تم حفظ السعر والتخصيص وحالة السيارة والسائق وإشعار العميل ضمن معاملة واحدة.'
          : 'تم حفظ السعر والتخصيص وحالة السيارة والسائق في عملية واحدة.'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر حفظ بيانات التخصيص.';
      showNotice('error', message);
      if (!isOfflineOrNetworkError(error)) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, `bookings/${bookingId}`);
        } catch {
          // Logged via handleFirestoreError.
        }
      }
    }
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleRouteName('');
    setRuleOrigin('');
    setRuleDestination('');
    setRuleSedanPrice('');
    setRuleSuvPrice('');
    setRuleMiniVanPrice('');
    setRuleMiniVanPremiumPrice('');
    setRuleVanPrice('');
    setRuleIsActive(true);
    setRuleBidirectional(false);
    setRuleNotes('');
  };

  const startEditRule = (rule: PricingRule) => {
    setEditingRuleId(rule.id);
    setRuleRouteName(rule.routeName);
    setRuleOrigin(rule.origin || '');
    setRuleDestination(rule.destination || '');
    setRuleSedanPrice(rule.sedanPrice != null ? String(rule.sedanPrice) : '');
    setRuleSuvPrice(rule.suvPrice != null ? String(rule.suvPrice) : '');
    setRuleMiniVanPrice(rule.miniVanPrice != null ? String(rule.miniVanPrice) : '');
    setRuleMiniVanPremiumPrice(rule.miniVanPremiumPrice != null ? String(rule.miniVanPremiumPrice) : '');
    setRuleVanPrice(rule.vanPrice != null ? String(rule.vanPrice) : '');
    setRuleIsActive(rule.isActive !== false);
    setRuleBidirectional(rule.bidirectional === true);
    setRuleNotes(rule.notes || '');
  };

  const handleSavePricingRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManagePricing || !ruleOrigin.trim() || !ruleDestination.trim()) return;

    const parsedSedan = ruleSedanPrice.trim() ? Number(ruleSedanPrice) : null;
    const parsedSuv = ruleSuvPrice.trim() ? Number(ruleSuvPrice) : null;
    const parsedMiniVan = ruleMiniVanPrice.trim() ? Number(ruleMiniVanPrice) : null;
    const parsedMiniVanPremium = ruleMiniVanPremiumPrice.trim() ? Number(ruleMiniVanPremiumPrice) : null;
    const parsedVan = ruleVanPrice.trim() ? Number(ruleVanPrice) : null;
    const enteredPrices = [
      ['سيدان', ruleSedanPrice, parsedSedan],
      ['SUV', ruleSuvPrice, parsedSuv],
      ['ميني فان', ruleMiniVanPrice, parsedMiniVan],
      ['ميني فان فاخرة', ruleMiniVanPremiumPrice, parsedMiniVanPremium],
      ['Van', ruleVanPrice, parsedVan],
    ] as const;
    const invalidPrice = enteredPrices.find(([, raw, parsed]) =>
      raw.trim() && (!Number.isFinite(parsed) || Number(parsed) <= 0 || Number(parsed) > 1000000)
    );
    if (invalidPrice) {
      showNotice('error', `سعر ${invalidPrice[0]} غير صحيح. اتركه فارغًا لعرض السعر عند الطلب، أو أدخل قيمة أكبر من صفر وحتى مليون جنيه.`);
      return;
    }
    const targetId = editingRuleId || `route-${Date.now()}`;
    const existingRule = structuredRules.find((r) => r.id === targetId);

    const updatedRule: PricingRule = {
      id: targetId,
      serviceId: existingRule?.serviceId || services[0]?.id || 'custom-route',
      vehicleCategoryId: existingRule?.vehicleCategoryId || 'sedan-luxury',
      routeName: ruleRouteName.trim() || `${ruleOrigin.trim()} ↔ ${ruleDestination.trim()}`,
      origin: ruleOrigin.trim(),
      destination: ruleDestination.trim(),
      sedanPrice: parsedSedan && parsedSedan > 0 ? parsedSedan : null,
      suvPrice: parsedSuv && parsedSuv > 0 ? parsedSuv : null,
      miniVanPrice: parsedMiniVan && parsedMiniVan > 0 ? parsedMiniVan : null,
      miniVanPremiumPrice: parsedMiniVanPremium && parsedMiniVanPremium > 0 ? parsedMiniVanPremium : null,
      vanPrice: parsedVan && parsedVan > 0 ? parsedVan : null,
      baseRate: parsedSedan && parsedSedan > 0 ? parsedSedan : parsedSuv || 0,
      isActive: ruleIsActive,
      bidirectional: ruleBidirectional,
      notes: ruleNotes.trim(),
    };

    try {
      await commitAdminAuditBatch(
        (batch) => batch.set(doc(db, 'pricingRules', targetId), updatedRule, { merge: true }),
        {
          action: editingRuleId ? 'pricingRule.updated' : 'pricingRule.created',
          entityType: 'pricingRule',
          entityId: targetId,
          summary: editingRuleId ? 'Updated a route pricing rule' : 'Created a route pricing rule',
          details: {
            origin: updatedRule.origin,
            destination: updatedRule.destination,
            isActive: updatedRule.isActive,
            bidirectional: updatedRule.bidirectional,
            prices: {
              sedan: updatedRule.sedanPrice,
              suv: updatedRule.suvPrice,
              miniVan: updatedRule.miniVanPrice,
              miniVanPremium: updatedRule.miniVanPremiumPrice,
              van: updatedRule.vanPrice,
            },
          },
        },
      );
      const nextList = editingRuleId
        ? structuredRules.map((r) => (r.id === targetId ? updatedRule : r))
        : [...structuredRules, updatedRule];
      onPricingRulesUpdated?.(nextList);
      resetRuleForm();
      showNotice('success', editingRuleId ? 'تم تحديث قاعدة المسار بنجاح.' : 'تمت إضافة قاعدة المسار بنجاح.');
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        showNotice('error', 'تعذر حفظ القاعدة في وضع عدم الاتصال.');
      } else {
        showNotice('error', 'حدث خطأ أثناء حفظ قاعدة التسعير.');
        try {
          handleFirestoreError(error, OperationType.WRITE, `pricingRules/${targetId}`);
        } catch {
          // Logged
        }
      }
    }
  };

  const handleToggleRuleActive = async (rule: PricingRule) => {
    if (!canManagePricing) return;
    const nextRule: PricingRule = { ...rule, isActive: rule.isActive === false };
    try {
      await commitAdminAuditBatch(
        (batch) => batch.set(doc(db, 'pricingRules', rule.id), nextRule, { merge: true }),
        {
          action: nextRule.isActive ? 'pricingRule.activated' : 'pricingRule.deactivated',
          entityType: 'pricingRule',
          entityId: rule.id,
          summary: nextRule.isActive ? 'Activated a route pricing rule' : 'Deactivated a route pricing rule',
          details: { previousActive: rule.isActive !== false, nextActive: nextRule.isActive },
        },
      );
      onPricingRulesUpdated?.(structuredRules.map((r) => (r.id === rule.id ? nextRule : r)));
      showNotice('success', nextRule.isActive ? 'تم تفعيل تسعير المسار.' : 'تم إيقاف تسعير المسار.');
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        showNotice('error', 'تعذر التحديث في وضع عدم الاتصال.');
      } else {
        showNotice('error', 'تعذر تغيير حالة التفعيل.');
      }
    }
  };

  const handleDeletePricingRule = async (ruleId: string) => {
    if (!canManagePricing) return;
    try {
      const deletedRule = structuredRules.find((rule) => rule.id === ruleId);
      await commitAdminAuditBatch(
        (batch) => batch.delete(doc(db, 'pricingRules', ruleId)),
        {
          action: 'pricingRule.deleted',
          entityType: 'pricingRule',
          entityId: ruleId,
          summary: 'Deleted a route pricing rule',
          details: deletedRule ? { origin: deletedRule.origin, destination: deletedRule.destination } : undefined,
        },
      );
      setConfirmDeleteRuleId(null);
      onPricingRulesUpdated?.(structuredRules.filter((r) => r.id !== ruleId));
      showNotice('success', 'تم حذف قاعدة المسار بنجاح.');
    } catch (error) {
      if (isOfflineOrNetworkError(error)) {
        showNotice('error', 'تعذر الحذف في وضع عدم الاتصال.');
      } else {
        showNotice('error', 'حدث خطأ أثناء حذف القاعدة.');
        try {
          handleFirestoreError(error, OperationType.DELETE, `pricingRules/${ruleId}`);
        } catch {
          // Logged
        }
      }
    }
  };

  const totalRevenue = bookings
    .filter((b) => b.status === 'completed' || b.status === 'confirmed')
    .reduce((acc, b) => acc + (b.finalAgreedPrice ?? b.estimatedPrice ?? 0), 0);

  const selectedBookingCategoryKey = selectedBooking ? resolveBookingCategoryKey(selectedBooking) : 'sedan_comfort';

  return (
    <div className="min-h-screen bg-[#101010] text-[#F6F5F1] py-8 sm:py-12 px-5 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-[#C9A96B]/20 pb-5">
          <div>
            <div className="flex items-center gap-2 text-[#C9A96B] font-label mb-1.5">
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>لوحة التشغيل التنفيذي</span>
            </div>
            <h1 className="font-page-title text-white">إدارة التشغيل والتسعير - الوكيل ليموزين</h1>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-4">
            <div className="bg-[#242424] border border-[#C9A96B]/20 px-4 sm:px-5 py-3 rounded-xl text-center shadow-lg">
              <span className="font-label text-[#9A9A96] block mb-0.5">إجمالي الطلبات</span>
              <span className="text-lg sm:text-xl font-bold text-white tabular-nums">{bookings.length}</span>
            </div>
            <div className="bg-[#242424] border border-[#C9A96B]/20 px-4 sm:px-5 py-3 rounded-xl text-center shadow-lg">
              <span className="font-label text-[#9A9A96] block mb-0.5">العائد المتوقع / المحصل</span>
              <span className="text-lg sm:text-xl font-bold text-[#C9A96B] tabular-nums">{formatEgp(totalRevenue)}</span>
            </div>
          </div>
        </div>

        {isAdmin && <AdminOperationalNotifications adminUid={user?.uid || ''} />}

        {offlineNotice && (
          <div className="bg-[#242424] border border-[#C9A96B]/30 rounded-2xl p-4 flex items-center gap-3 text-sm text-[#C9A96B]">
            <WifiOff className="w-5 h-5 shrink-0" />
            <span className="font-sub">الاتصال بالخادم غير متوفر حالياً. يتم عرض البيانات المتاحة محلياً.</span>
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

        {/* Admin Navigation Tabs */}
        <div className="flex flex-wrap gap-2.5 border-b border-[#C9A96B]/20 pb-4">
          {canReadBookings && <button
            onClick={() => setActiveTab('bookings')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
              activeTab === 'bookings' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'
            }`}
          >
            إدارة الطلبات والتخصيص ({bookings.length})
          </button>}
          {canManagePricing && <button
            onClick={() => setActiveTab('pricing')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
              activeTab === 'pricing' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'
            }`}
          >
            إدارة تسعير المسارات ({structuredRules.length})
          </button>}
          {canSendMessages && <button
            onClick={() => setActiveTab('messages')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
              activeTab === 'messages' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'
            }`}
          >
            مركز الرسائل
          </button>}
          {canReadRecipients && <button
            onClick={() => setActiveTab('members')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'members' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            دليل العملاء
          </button>}
          {canManageAdmins && <button
            onClick={() => setActiveTab('admins')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
              activeTab === 'admins' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'
            }`}
          >
            إدارة المديرين والصلاحيات
          </button>}
          {canManageDrivers && <button
            onClick={() => setActiveTab('drivers')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'drivers' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            إدارة السائقين
          </button>}
          {canManageFleet && <button onClick={() => setActiveTab('fleetInternal')} className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'fleetInternal' ? 'bg-[#C9A96B] text-[#101010]' : 'bg-[#242424] text-[#9A9A96] border border-[#C9A96B]/20'}`}>سجل سيارات التشغيل ({fleetVehicles.length})</button>}
          {canManageMedia && <button
            onClick={() => setActiveTab('media')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'media' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            مكتبة الوسائط
          </button>}
          {canManageContent && <button
            onClick={() => setActiveTab('content')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'content' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            إدارة المحتوى
          </button>}
          {canReadPresence && <button
            onClick={() => setActiveTab('presence')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'presence' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            المستخدمون المتصلون
          </button>}
          {canReadAudit && <button
            onClick={() => setActiveTab('audit')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'audit' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            سجل التدقيق
          </button>}
          {canReadAnalytics && <button
            onClick={() => setActiveTab('analytics')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${activeTab === 'analytics' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'}`}
          >
            التحليلات
          </button>}
          {isAdmin && <button
            onClick={() => setActiveTab('fleet')}
            className={`px-5 py-2.5 rounded-2xl text-sm font-bold transition-all ${
              activeTab === 'fleet' ? 'bg-[#C9A96B] text-[#101010] shadow-xl' : 'bg-[#242424] text-[#9A9A96] hover:text-white border border-[#C9A96B]/20'
            }`}
          >
            الأسطول الداخلي وفئات الخدمة ({vehicles.length})
          </button>}
        </div>

        {/* Tab 1: Bookings Management + Internal Vehicle Assignment */}
        {activeTab === 'bookings' && canReadBookings && (
          <div className="space-y-6">
            {loading ? (
              <div className="text-center py-20 font-body text-[#9A9A96]">جاري تحميل الطلبات...</div>
            ) : bookings.length === 0 ? (
              <div className="bg-[#242424] border border-[#C9A96B]/20 p-14 text-center rounded-3xl font-body text-[#9A9A96] shadow-xl">
                لا توجد طلبات حجز مسجلة حتى الآن.
              </div>
            ) : (
              <div className="space-y-6">
                {bookings.map((booking) => {
                  const categoryKey = resolveBookingCategoryKey(booking);
                  const categoryLabel = booking.serviceCategoryLabel || SERVICE_CATEGORIES[categoryKey].fullLabelAr;
                  return (
                    <div key={booking.id} className="bg-[#242424] border border-[#C9A96B]/20 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 text-right">
                      
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#C9A96B]/20 pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-xs bg-[#101010] px-2.5 py-1 rounded-lg text-[#C9A96B] font-mono border border-[#C9A96B]/20">
                              #{booking.id.slice(0, 8)}
                            </span>
                            <span className="text-xs bg-[#C9A96B]/15 text-[#DFC89B] px-2.5 py-1 rounded-lg border border-[#C9A96B]/30">
                              {categoryLabel}
                            </span>
                            <span className="font-sub text-[#9A9A96]">{new Date(booking.createdAt).toLocaleString()}</span>
                          </div>
                          <h3 className="font-card-heading text-white">
                            {booking.pickupLocation} ← {booking.dropoffLocation} ({booking.customerName})
                          </h3>
                        </div>
                        
                        <div className="flex items-center gap-2 flex-wrap">
                          {canManageBookings ? <select
                            value={booking.status}
                            onChange={(e) => handleUpdateStatus(booking.id, e.target.value as BookingStatus)}
                            className="bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2 text-xs text-[#C9A96B] font-semibold focus:outline-none"
                          >
                            <option value="pending_review">قيد المراجعة</option>
                            <option value="quote_provided">تم تقديم عرض سعر</option>
                            <option value="pending_customer_approval">في انتظار موافقة العميل</option>
                            <option value="confirmed">حجز مؤكد (تنسيق هاتفي)</option>
                            <option value="in_progress">قيد التنفيذ</option>
                            <option value="completed">مكتملة</option>
                            <option value="cancelled">ملغى</option>
                          </select> : <span className="text-xs text-[#DFC89B]">حالة الطلب: {booking.status}</span>}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-4 gap-5 text-sm">
                        <div>
                          <span className="font-label text-[#9A9A96] block mb-1">بيانات العميل:</span>
                          <p className="font-bold text-white">{booking.customerName}</p>
                          <p className="text-[#C9A96B]" dir="ltr">{booking.customerPhone}</p>
                          <button type="button" onClick={() => setSelectedCustomerId(booking.customerId)} className="mt-2 rounded-lg border border-[#C9A96B]/30 px-3 py-1.5 text-xs text-[#DFC89B]">سجل حجوزات العميل</button>
                        </div>

                        <div>
                          <span className="font-label text-[#9A9A96] block mb-1">تفاصيل الرحلة:</span>
                          <p className="text-[#F6F5F1]/90" dir="ltr">{booking.pickupDateTime.replace('T', ' ')}</p>
                          <p className="font-sub text-[#9A9A96]">
                            ركاب: {booking.passengersCount} | حقائب: {booking.luggageCount}
                          </p>
                        </div>

                        <div className="bg-[#101010] p-4 rounded-2xl border border-[#C9A96B]/20 space-y-1">
                          <span className="font-label text-[#9A9A96] block">التخصيص التشغيلي الداخلي:</span>
                          <p className="font-medium text-white">
                            {bookingOperations[booking.id]?.assignedVehicleModel || booking.assignedVehicleModel || 'لم يتم تعيين سيارة بعد'}
                          {bookingOperations[booking.id]?.assignedVehiclePlate && <p className="text-xs text-[#9A9A96]" dir="ltr">{bookingOperations[booking.id].assignedVehiclePlate}</p>}
                          </p>
                          {(bookingOperations[booking.id]?.assignedDriverName || booking.assignedDriverName) && (
                            <p className="font-sub text-[#DFC89B]">السائق: {bookingOperations[booking.id]?.assignedDriverName || booking.assignedDriverName}</p>
                          )}
                          <span className={`inline-block text-[11px] font-medium ${booking.assignmentStatus === 'assigned' ? 'text-emerald-400' : 'text-[#C9A96B]'}`}>
                            {(bookingOperations[booking.id]?.assignmentStatus || booking.assignmentStatus) === 'assigned' ? 'اكتمل التخصيص: سيارة وسائق' : (bookingOperations[booking.id]?.assignmentStatus || booking.assignmentStatus) === 'partial' ? 'تخصيص جزئي — توجد بيانات ناقصة' : 'لم يبدأ التخصيص'}
                          </span>
                        </div>

                        <div className="bg-[#101010] p-4 rounded-2xl border border-[#C9A96B]/20 flex flex-col justify-between">
                          <div>
                            <span className="font-label text-[#9A9A96] block mb-1">التسعير:</span>
                            <span className="font-sub text-[#B7B7B7]">
                              {booking.pricingType === 'quote_required' || booking.estimatedPrice === 0
                                ? 'عرض سعر خاص'
                                : `مبدئي: ${formatEgp(booking.estimatedPrice)}`}
                            </span>
                            {booking.finalAgreedPrice !== undefined && (
                              <span className="text-[#C9A96B] font-bold block mt-1">مؤكد: {formatEgp(booking.finalAgreedPrice)}</span>
                            )}
                          </div>
                          {canManageBookings && <button
                            type="button"
                            onClick={() => {
                              setSelectedBooking(booking);
                              setFinalPriceInput(booking.finalAgreedPrice || booking.estimatedPrice || 0);
                              setPaymentStatusInput(booking.paymentStatus || 'unpaid');
                              setPriceNotesInput(booking.priceNotes || '');
                              setAssignedVehicleInput(bookingOperations[booking.id]?.assignedVehicleModel || booking.assignedVehicleModel || '');
                              setAssignedFleetVehicleIdInput(bookingOperations[booking.id]?.assignedFleetVehicleId || booking.assignedFleetVehicleId || '');
                              setAssignedDriverInput(bookingOperations[booking.id]?.assignedDriverName || booking.assignedDriverName || '');
                              setAssignedDriverIdInput(bookingOperations[booking.id]?.assignedDriverId || booking.assignedDriverId || '');
                              setAssignmentStatusInput(bookingOperations[booking.id]?.assignmentStatus || booking.assignmentStatus || ((bookingOperations[booking.id]?.assignedVehicleModel || booking.assignedVehicleModel) && (bookingOperations[booking.id]?.assignedDriverId || booking.assignedDriverId) ? 'assigned' : (bookingOperations[booking.id]?.assignedVehicleModel || booking.assignedVehicleModel || bookingOperations[booking.id]?.assignedDriverId || booking.assignedDriverId) ? 'partial' : 'unassigned'));
                            }}
                            className="mt-3 bg-[#C9A96B]/10 hover:bg-[#C9A96B]/20 text-[#C9A96B] border border-[#C9A96B]/30 text-xs font-semibold py-2 px-3.5 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5"
                          >
                            <Car className="w-3.5 h-3.5" />
                            <span>التسعير وتخصيص السيارة</span>
                          </button>}
                        </div>
                      </div>

                      {booking.notes && (
                        <div className="bg-[#101010] p-4 rounded-2xl border border-[#C9A96B]/20 font-sub text-[#F6F5F1]/90">
                          <span className="font-bold text-[#C9A96B] block mb-1">ملاحظات العميل: </span>
                          <p>{booking.notes}</p>
                        </div>
                      )}
                      <BookingFlightDetails booking={booking} />

                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'fleetInternal' && canManageFleet && <AdminFleetVehiclesPanel canManage={canManageFleet} />}

        {/* Tab 2: Administrator Route Pricing Configuration */}
        {activeTab === 'pricing' && canManagePricing && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {malformedRules.length > 0 && (
              <div className="lg:col-span-3 bg-[#242424] border border-red-400/30 rounded-3xl p-5 sm:p-6 space-y-3 text-right">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-red-300" aria-hidden="true" />
                  <h3 className="font-card-heading text-white">قواعد ناقصة البيانات</h3>
                  <span className="text-xs text-red-200">{malformedRules.length}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#9A9A96]">
                  مستندات في مجموعة قواعد الأسعار لا يستطيع الموقع قراءتها، فبيتجاهلها في التسعير. راجعها واحذفها لو مالهاش لازمة.
                </p>
                <ul className="space-y-2">
                  {malformedRules.map((rule) => (
                    <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-400/20 bg-[#1A1A1A] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <p className="font-label text-sm text-white" dir="ltr">{rule.id}</p>
                        <p className="text-xs text-red-200">{rule.reason}</p>
                      </div>
                      {confirmDeleteRuleId === rule.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeletePricingRule(rule.id)}
                            className="bg-red-500/20 text-red-300 border border-red-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRuleId(null)}
                            className="bg-[#101010] text-[#9A9A96] px-2 py-1.5 rounded-lg text-xs"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRuleId(rule.id)}
                          className="p-2 rounded-xl bg-[#101010] border border-[#C9A96B]/25 text-[#C9A96B] hover:text-white"
                          title="حذف القاعدة الناقصة"
                          aria-label={`حذف القاعدة الناقصة ${rule.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            
            <div className="bg-[#242424] border border-[#C9A96B]/20 rounded-3xl p-6 sm:p-8 space-y-5 text-right shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-card-heading text-white flex items-center gap-2.5">
                  <Plus className="w-5 h-5 text-[#C9A96B]" />
                  <span>{editingRuleId ? 'تعديل تسعير المسار' : 'إضافة مسار وتسعير جديد'}</span>
                </h3>
                {editingRuleId && (
                  <button
                    type="button"
                    onClick={resetRuleForm}
                    className="text-xs text-[#DFC89B] hover:text-white"
                  >
                    إلغاء التعديل
                  </button>
                )}
              </div>

              <form onSubmit={handleSavePricingRule} className="space-y-4">
                <div>
                  <label className="block font-label text-[#9A9A96] mb-1.5">اسم المسار</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: الإسكندرية ↔ مطار برج العرب الدولي"
                    value={ruleRouteName}
                    onChange={(e) => setRuleRouteName(e.target.value)}
                    className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5">نقطة الانطلاق</label>
                    <input
                      type="text"
                      required
                      placeholder="الإسكندرية"
                      value={ruleOrigin}
                      onChange={(e) => setRuleOrigin(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5">الوجهة</label>
                    <input
                      type="text"
                      required
                      placeholder="مطار برج العرب الدولي"
                      value={ruleDestination}
                      onChange={(e) => setRuleDestination(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5 text-xs">سعر سيدان (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="850"
                      value={ruleSedanPrice}
                      onChange={(e) => setRuleSedanPrice(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3 py-2 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5 text-xs">سعر SUV (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="1200"
                      value={ruleSuvPrice}
                      onChange={(e) => setRuleSuvPrice(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3 py-2 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5 text-xs">سعر ميني فان (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="غير محدد"
                      value={ruleMiniVanPrice}
                      onChange={(e) => setRuleMiniVanPrice(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3 py-2 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5 text-xs">ميني فان فخمة (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="غير محدد"
                      value={ruleMiniVanPremiumPrice}
                      onChange={(e) => setRuleMiniVanPremiumPrice(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3 py-2 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[#9A9A96] mb-1.5 text-xs">Van — Toyota Hiace (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="غير محدد"
                      value={ruleVanPrice}
                      onChange={(e) => setRuleVanPrice(e.target.value)}
                      className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-3 py-2 text-sm text-white focus:border-[#C9A96B]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer font-sub text-[#F6F5F1]">
                  <input
                    type="checkbox"
                    checked={ruleIsActive}
                    onChange={(e) => setRuleIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#C9A96B]"
                  />
                  <span>تفعيل التسعير التلقائي لهذا المسار</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer font-sub text-[#F6F5F1]">
                  <input
                    type="checkbox"
                    checked={ruleBidirectional}
                    onChange={(e) => setRuleBidirectional(e.target.checked)}
                    className="w-4 h-4 accent-[#C9A96B]"
                  />
                  <span>السماح باستخدام سعر هذا المسار في الاتجاه العكسي عند عدم وجود قاعدة مستقلة</span>
                </label>

                <div>
                  <label className="block font-label text-[#9A9A96] mb-1.5">ملاحظات المسار</label>
                  <textarea
                    rows={2}
                    placeholder="ملاحظات تشغيلية..."
                    value={ruleNotes}
                    onChange={(e) => setRuleNotes(e.target.value)}
                    className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl p-3 text-sm text-white focus:border-[#C9A96B]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold py-3 rounded-xl shadow-lg text-sm"
                >
                  {editingRuleId ? 'حفظ التعديلات' : 'حفظ وإضافة المسار'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-card-heading text-white mb-2">جدول تسعير المسارات المعتمد</h3>
              <div className="grid grid-cols-1 gap-4">
                {structuredRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="bg-[#242424] border border-[#C9A96B]/20 rounded-2xl p-5 sm:p-6 flex flex-col gap-4 shadow-xl"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-subheading text-white">{rule.routeName}</h4>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-md border ${
                              rule.isActive !== false
                                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                : 'bg-red-500/10 text-red-300 border-red-500/30'
                            }`}
                          >
                            {rule.isActive !== false ? 'مفعل' : 'معطل'}
                          </span>
                        </div>
                        <p className="font-sub text-[#DFC89B]">
                          {rule.origin} ↔ {rule.destination}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => handleToggleRuleActive(rule)}
                          className="px-3 py-1.5 rounded-lg bg-[#101010] border border-[#C9A96B]/25 text-xs text-[#DFC89B] hover:border-[#C9A96B]"
                        >
                          {rule.isActive !== false ? 'تعطيل' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditRule(rule)}
                          className="p-2 rounded-xl bg-[#101010] border border-[#C9A96B]/25 text-[#C9A96B] hover:text-white"
                          title="تعديل الأسعار"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteRuleId === rule.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeletePricingRule(rule.id)}
                              className="bg-red-500/20 text-red-300 border border-red-500/40 px-2.5 py-1.5 rounded-lg text-xs font-semibold"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRuleId(null)}
                              className="bg-[#101010] text-[#9A9A96] px-2 py-1.5 rounded-lg text-xs"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRuleId(rule.id)}
                            className="p-2 rounded-xl bg-[#101010] border border-[#C9A96B]/20 text-[#9A9A96] hover:text-red-400"
                            title="حذف المسار"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-3 border-t border-[#C9A96B]/15 font-sub tabular-nums">
                      <div className="bg-[#101010] rounded-xl p-3">
                        <span className="text-[#9A9A96] block text-xs">سيدان مريحة</span>
                        <span className="text-[#C9A96B] font-bold">
                          {rule.sedanPrice ? `${formatEgp(rule.sedanPrice)}` : 'غير محدد'}
                        </span>
                      </div>
                      <div className="bg-[#101010] rounded-xl p-3">
                        <span className="text-[#9A9A96] block text-xs">SUV بريميوم</span>
                        <span className="text-[#C9A96B] font-bold">
                          {rule.suvPrice ? `${formatEgp(rule.suvPrice)}` : 'غير محدد'}
                        </span>
                      </div>
                      <div className="bg-[#101010] rounded-xl p-3">
                        <span className="text-[#9A9A96] block text-xs">ميني فان — Mitsubishi Xpander</span>
                        <span className={rule.miniVanPrice ? 'text-[#C9A96B] font-bold' : 'text-[#DFC89B]'}>
                          {rule.miniVanPrice ? `${formatEgp(rule.miniVanPrice)}` : 'يتطلب إعداد'}
                        </span>
                      </div>
                      <div className="bg-[#101010] rounded-xl p-3">
                        <span className="text-[#9A9A96] block text-xs">ميني فان فخمة (Carnival)</span>
                        <span className={rule.miniVanPremiumPrice ? 'text-[#C9A96B] font-bold' : 'text-[#DFC89B]'}>
                          {rule.miniVanPremiumPrice ? `${formatEgp(rule.miniVanPremiumPrice)}` : 'يتطلب إعداد'}
                        </span>
                      </div>
                      <div className="bg-[#101010] rounded-xl p-3">
                        <span className="text-[#9A9A96] block text-xs">Van — Toyota Hiace</span>
                        <span className={rule.vanPrice ? 'text-[#C9A96B] font-bold' : 'text-[#DFC89B]'}>
                          {rule.vanPrice ? `${formatEgp(rule.vanPrice)}` : 'عرض سعر'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {activeTab === 'admins' && canManageAdmins && (
          <AdminUsersPanel />
        )}

        {activeTab === 'messages' && canSendMessages && (
          <AdminMessagesPanel canSendMessages={canSendMessages} canReadRecipients={canReadRecipients} customerBookings={canReadBookings ? bookings : []} />
        )}

        {activeTab === 'drivers' && canManageDrivers && <AdminDriversPanel canManage={canManageDrivers} />}
        {activeTab === 'analytics' && canReadAnalytics && canReadBookings && <AdminAnalyticsPanel bookings={bookings} />}
        {activeTab === 'audit' && canReadAudit && <AdminAuditLogPanel />}
        {activeTab === 'members' && canReadRecipients && <AdminMembersPanel customerBookings={canReadBookings ? bookings : []} canReadBookings={canReadBookings} />}
        {activeTab === 'presence' && canReadPresence && <AdminPresencePanel />}
        {activeTab === 'media' && canManageMedia && (
          <React.Suspense fallback={<p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6 text-center text-sm text-zinc-400">جارٍ تحميل مكتبة الوسائط...</p>}>
            <AdminMediaPanel />
          </React.Suspense>
        )}
        {activeTab === 'content' && canManageContent && (
          <React.Suspense fallback={<p className="rounded-xl border border-white/10 bg-[#1b1b1b] p-6 text-center text-sm text-zinc-400">جارٍ تحميل محرر المحتوى...</p>}>
            <AdminContentPanel />
          </React.Suspense>
        )}

        {/* Tab 3: Internal Fleet Reference */}
        {activeTab === 'fleet' && isAdmin && (
          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="font-section-heading text-white">موديلات الأسطول الداخلي للتخصيص التشغيلي</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {VERIFIED_FLEET_MODELS.map((m) => (
                  <div key={m.id} className="bg-[#242424] border border-[#C9A96B]/20 rounded-2xl overflow-hidden shadow-xl">
                    <div className="aspect-video w-full overflow-hidden bg-[#171717]">
                      <SafeImage
                        src={m.imageUrl}
                        alt={`${m.nameAr} (${m.nameEn})`}
                        unavailableTextAr={m.imageUnavailableReasonAr}
                        variant={
                          m.id === 'toyota-hiace-m55'
                            ? 'hiace'
                            : m.id === 'kia-carnival'
                              ? 'carnival'
                              : m.id === 'kia-sportage'
                                ? 'sportage'
                                : m.group === 'mini-van'
                                  ? 'van'
                                  : m.group === 'suv-family'
                                    ? 'suv'
                                    : 'sedan'
                        }
                        width={1000}
                        height={558}
                        loading="lazy"
                        className="w-full h-full object-cover opacity-90"
                      />
                    </div>
                    <div className="p-4 sm:p-5 space-y-2.5 text-right">
                      <div>
                        <h4 className="font-card-heading text-white">{m.nameAr}</h4>
                        <p className="text-xs text-[#9A9A96]" dir="ltr">{m.nameEn}</p>
                      </div>
                      <div className="flex items-center gap-2 font-label">
                        {m.colorConfirmed && m.colorSwatchHex ? (
                          <>
                            <span
                              className="w-3 h-3 rounded-full border border-[#C9A96B]/60 shrink-0"
                              style={{ backgroundColor: m.colorSwatchHex }}
                              aria-hidden="true"
                            />
                            <span className="text-[#DFC89B] font-medium">اللون المؤكد: {m.colorLabelAr}</span>
                          </>
                        ) : (
                          <span className="text-[#9A9A96]">{m.colorLabelAr}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 pt-2 border-t border-[#C9A96B]/15 font-label text-[#C9A96B] tabular-nums">
                        <span>{m.passengers} ركاب</span>
                        <span className="w-px h-3.5 bg-[#C9A96B]/30" aria-hidden="true" />
                        <span>{m.luggage} حقائب</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      </div>

      {selectedCustomerId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <section ref={customerHistoryDialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="customer-history-title" dir="rtl" className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#C9A96B]/30 bg-[#242424] p-5 text-white shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-3"><div><h2 id="customer-history-title" className="text-lg font-bold">السجل الكامل للعميل</h2><p className="mt-1 text-xs text-zinc-400">{bookings.filter(b=>b.customerId===selectedCustomerId)[0]?.customerName || 'عميل'}</p></div><button ref={customerHistoryCloseRef} type="button" onClick={()=>setSelectedCustomerId(null)} className="rounded-lg border border-white/10 px-3 py-2 text-sm">إغلاق</button></div>
            <div className="mb-4 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-xl bg-[#101010] p-3">إجمالي الرحلات<strong className="mt-1 block text-lg text-[#DFC89B]">{bookings.filter(b=>b.customerId===selectedCustomerId).length}</strong></div><div className="rounded-xl bg-[#101010] p-3">المكتملة<strong className="mt-1 block text-lg text-emerald-300">{bookings.filter(b=>b.customerId===selectedCustomerId&&b.status==='completed').length}</strong></div><div className="rounded-xl bg-[#101010] p-3">الملغاة<strong className="mt-1 block text-lg text-red-300">{bookings.filter(b=>b.customerId===selectedCustomerId&&b.status==='cancelled').length}</strong></div></div>
            <div className="space-y-3">{bookings.filter(b=>b.customerId===selectedCustomerId).sort((x,y)=>Date.parse(y.pickupDateTime)-Date.parse(x.pickupDateTime)).map(b=><article key={b.id} className="rounded-xl border border-white/10 bg-[#171717] p-4"><div className="flex flex-wrap justify-between gap-2"><strong>{b.pickupLocation} ← {b.dropoffLocation}</strong><span className="text-xs text-[#DFC89B]">{b.status}</span></div><p className="mt-2 text-sm text-zinc-300">{b.pickupDateTime.replace('T',' ')} · {b.passengersCount} ركاب · {b.luggageCount} حقائب</p><p className="mt-1 text-xs text-zinc-400">السعر: {b.finalAgreedPrice != null || b.estimatedPrice != null ? formatEgp(b.finalAgreedPrice ?? b.estimatedPrice) : 'عرض سعر'} · السيارة: {bookingOperations[b.id]?.assignedVehicleModel || b.assignedVehicleModel || 'غير مخصصة'} · السائق: {bookingOperations[b.id]?.assignedDriverName || b.assignedDriverName || 'غير محدد'}</p>{b.notes&&<p className="mt-2 text-xs text-zinc-400">ملاحظات: {b.notes}</p>}<BookingFlightDetails booking={b} />{b.hasReturnTrip && <p className="mt-2 text-xs text-[#DFC89B]">رحلة العودة: {b.returnPickupLocation} ← {b.returnDropoffLocation} · {b.returnPickupDateTime?.replace('T',' ')}</p>}</article>)}</div>
          </section>
        </div>
      )}

      {/* Pricing & Internal Vehicle Assignment Modal */}
      {selectedBooking && canManageBookings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171717]/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-[#242424] border border-[#C9A96B]/30 rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-5 text-right shadow-2xl text-[#F6F5F1] my-6">
            <div>
              <h3 className="font-card-heading text-white">التسعير النهائي والتخصيص الداخلي للمركبة</h3>
              <p className="font-sub text-[#DFC89B] mt-1">
                الفئة المطلوبة: {SERVICE_CATEGORIES[selectedBookingCategoryKey].fullLabelAr}
              </p>
            </div>
            
            <form onSubmit={handleSaveBookingManagement} className="space-y-4">
              <div>
                <label className="block font-label text-[#9A9A96] mb-1.5">
                  تعيين المركبة من أسطول التشغيل (داخلي)
                </label>
                <select
                  value={assignedFleetVehicleIdInput}
                  onChange={(e) => {
                    const vehicle = fleetVehicles.find(v => v.id === e.target.value);
                    setAssignedFleetVehicleIdInput(vehicle?.id || '');
                    setAssignedVehicleInput(vehicle ? `${vehicle.make} ${vehicle.model}` : '');
                    setAssignmentStatusInput(vehicle ? (assignedDriverIdInput ? 'assigned' : 'partial') : (assignedDriverIdInput ? 'partial' : 'unassigned'));
                  }}
                  className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                >
                  <option value="">-- اختر سيارة مسجلة ومتاحة --</option>
                  {fleetVehicles.filter(v => (v.status === 'available' || v.id === assignedFleetVehicleIdInput) && v.passengers >= selectedBooking.passengersCount && v.luggage >= selectedBooking.luggageCount).map(v => (
                    <option key={v.id} value={v.id}>{v.make} {v.model} · {v.color} · {v.plateNumber}</option>
                  ))}
                </select>
                {fleetVehicles.length === 0 && <p className="mt-2 text-xs text-amber-300">لم تُسجل سيارات في الأسطول الداخلي بعد. أضف السيارات من تبويب سجل سيارات التشغيل.</p>}
                {assignedFleetVehicleIdInput && <p className="mt-2 text-xs text-[#DFC89B]">رقم اللوحة: {fleetVehicles.find(v=>v.id===assignedFleetVehicleIdInput)?.plateNumber || '—'}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-label text-[#9A9A96] mb-1.5">اسم السائق المعين</label>
                  <select
                    value={assignedDriverIdInput}
                    onChange={(e) => {
                      const selected = drivers.find((driver) => driver.id === e.target.value);
                      setAssignedDriverIdInput(selected?.id || '');
                      setAssignedDriverInput(selected?.name || '');
                      setAssignmentStatusInput(selected ? (assignedVehicleInput.trim() ? 'assigned' : 'partial') : (assignedVehicleInput.trim() ? 'partial' : 'unassigned'));
                    }}
                    className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                  >
                    <option value="">اختر سائقًا مسجلًا</option>
                    {drivers.filter((driver) => driver.status === 'available' || driver.id === assignedDriverIdInput).map((driver) => (
                      <option key={driver.id} value={driver.id}>{driver.name} · {driver.phone} · {driver.status === 'available' ? 'متاح' : 'في رحلة'}</option>
                    ))}
                  </select>
                  {driversLoadError && <p className="mt-1 text-[11px] text-amber-300">تعذر تحميل سجل السائقين؛ لا يمكن تأكيد تخصيص جديد قبل استعادة الاتصال بسجل السائقين.</p>}
                  {drivers.length === 0 && !driversLoadError && <p className="mt-1 text-[11px] text-zinc-500">لا يوجد سائقون مسجلون. أضف السائق أولًا من تبويب إدارة السائقين.</p>}
                </div>
                <div>
                  <label className="block font-label text-[#9A9A96] mb-1.5">حالة التخصيص</label>
                  <select
                    value={assignmentStatusInput}
                    onChange={(e) => setAssignmentStatusInput(e.target.value as 'unassigned' | 'partial' | 'assigned')}
                    className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                  >
                    <option value="unassigned">لم يبدأ التخصيص</option>
                    <option value="partial">تخصيص جزئي</option>
                    <option value="assigned">تخصيص كامل — سيارة وسائق</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-label text-[#9A9A96] mb-1.5">السعر النهائي المعتمد (ج.م)</label>
                <input
                  type="number"
                  required
                  value={finalPriceInput}
                  onChange={(e) => setFinalPriceInput(Number(e.target.value))}
                  className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                />
              </div>

              <div>
                <label className="block font-label text-[#9A9A96] mb-1.5">حالة التحصيل</label>
                <select
                  value={paymentStatusInput}
                  onChange={(e) => setPaymentStatusInput(e.target.value as PaymentStatus)}
                  className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl px-4 py-2.5 text-sm text-white focus:border-[#C9A96B]"
                >
                  <option value="unpaid">غير محصل</option>
                  <option value="cash_collected">تم التحصيل نقدًا</option>
                </select>
                <p className="mt-1 text-[11px] text-zinc-500">يُحدّث هذا الاختيار مؤشرات التحصيل في لوحة التحليلات بشكل مستقل عن حالة الرحلة.</p>
                <div className="mt-3 rounded-xl border border-[#C9A96B]/15 bg-[#0B0B0B] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#C9A96B]">سجل تغييرات التحصيل</span>
                    <span className="text-[10px] text-zinc-500">سجل محفوظ وغير قابل للتعديل</span>
                  </div>
                  {paymentAuditLoadError ? (
                    <p className="text-xs text-rose-300">تعذر تحميل سجل التحصيل. تحقق من صلاحيات القراءة والاتصال.</p>
                  ) : paymentAuditEntries.length === 0 ? (
                    <p className="text-xs text-zinc-500">لا توجد تغييرات سابقة على حالة التحصيل لهذا الحجز.</p>
                  ) : (
                    <div className="space-y-2">
                      {paymentAuditEntries.map((entry) => (
                        <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2 last:border-0 last:pb-0">
                          <div className="text-xs text-zinc-300">
                            <span>{entry.previousStatus === 'cash_collected' ? 'تم التحصيل نقدًا' : 'غير محصل'}</span>
                            <span className="mx-2 text-[#C9A96B]">←</span>
                            <span className="font-semibold text-white">{entry.newStatus === 'cash_collected' ? 'تم التحصيل نقدًا' : 'غير محصل'}</span>
                            <p className="mt-1 text-[10px] text-zinc-500">
                              {entry.changedByEmail || 'حساب إداري'} · {entry.changedAt ? new Date(entry.changedAt).toLocaleString('ar-EG') : 'وقت غير متاح'}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-label text-[#9A9A96] mb-1.5">ملاحظات السعر والخدمة (تظهر للعميل)</label>
                <textarea
                  rows={2}
                  value={priceNotesInput}
                  onChange={(e) => setPriceNotesInput(e.target.value)}
                  placeholder="ملاحظات إضافية للعميل..."
                  className="w-full bg-[#101010] border border-[#C9A96B]/30 rounded-xl p-3 text-sm text-white focus:border-[#C9A96B]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  className="px-5 py-2.5 rounded-xl bg-[#101010] text-[#9A9A96] text-sm border border-[#C9A96B]/20"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-7 py-2.5 rounded-xl bg-[#C9A96B] hover:bg-[#d4b679] text-[#101010] font-bold text-sm"
                >
                  حفظ التغييرات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
