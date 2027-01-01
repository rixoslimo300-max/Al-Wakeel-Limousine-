import { readFile } from "node:fs/promises";
import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

const PROJECT_ID = "demo-alwakeel-rules-tests";
const OWNER_UID = "customer-uid-1";
const OTHER_UID = "customer-uid-2";
const ADMIN_EMAIL = "eyad.marine30@gmail.com";

let testEnv;

const validBooking = (customerId = OWNER_UID) => ({
  customerId,
  customerName: "Test Customer",
  customerPhone: "+201000000000",
  customerEmail: "customer@example.com",
  serviceId: "transfer-booking",
  serviceName: "الإسكندرية إلى مطار برج العرب",
  vehicleCategoryId: "sedan_comfort",
  pickupLocation: "الإسكندرية",
  dropoffLocation: "مطار برج العرب الدولي",
  pickupDateTime: "2026-12-01T10:00",
  passengersCount: 2,
  luggageCount: 2,
  notes: "",
  status: "pending_review",
  estimatedPrice: 850,
  paymentStatus: "unpaid",
  createdAt: "2026-11-28T10:00:00.000Z",
  serviceCategory: "sedan_comfort",
  serviceCategoryLabel: "سيدان مريحة",
  pricingType: "fixed",
  assignmentStatus: "unassigned",
});

const ownerDb = () => testEnv.authenticatedContext(OWNER_UID).firestore();
const otherDb = () => testEnv.authenticatedContext(OTHER_UID).firestore();
const verifiedAdminDb = () =>
  testEnv.authenticatedContext("admin-uid", {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
const unverifiedAdminDb = () =>
  testEnv.authenticatedContext("admin-uid-unverified", {
    email: ADMIN_EMAIL,
    email_verified: false,
  }).firestore();
const managerDb = () =>
  testEnv.authenticatedContext("manager-uid", {
    email: "manager@example.com",
    email_verified: true,
  }).firestore();
const auditorDb = () =>
  testEnv.authenticatedContext("auditor-uid", {
    email: "auditor@example.com",
    email_verified: true,
  }).firestore();
const mediaManagerDb = () =>
  testEnv.authenticatedContext("media-manager-uid", {
    email: "media-manager@example.com",
    email_verified: true,
  }).firestore();
const mediaEditorDb = () =>
  testEnv.authenticatedContext("media-editor-uid", {
    email: "media-editor@example.com",
    email_verified: true,
  }).firestore();
const ownerWithEmailDb = () =>
  testEnv.authenticatedContext(OWNER_UID, {
    email: "customer@example.com",
    email_verified: true,
  }).firestore();

before(async () => {
  const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: "127.0.0.1",
      port: Number(process.env.FIRESTORE_EMULATOR_PORT || 8080),
      rules,
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  await testEnv?.cleanup();
});

describe("Firestore booking rules", () => {
  it("denies direct customer booking creation, including forged fares and city metadata", async () => {
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-valid"), validBooking()));
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-forged-fare"), {
      ...validBooking(),
      estimatedPrice: 1,
      outboundPrice: 1,
      pickupCity: "الإسكندرية",
      dropoffCity: "برج العرب",
    }));
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-geographic-cities"), {
      ...validBooking(),
      pickupCity: "الإسكندرية",
      dropoffCity: "القاهرة",
      hasReturnTrip: true,
      returnPickupLocation: "ميدان التحرير",
      returnDropoffLocation: "سموحة",
      returnPickupCity: "القاهرة",
      returnDropoffCity: "الإسكندرية",
    }));
  });

  it("allows a customer to create only their own booking-received inbox notification", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-notice-owner"), validBooking());
    });
    const notice = {
      title: "تم استلام طلب الحجز",
      body: "تم استلام طلب رحلتك. يمكنك متابعة حالته من حسابك.",
      category: "booking",
      type: "booking_received",
      bookingId: "booking-notice-owner",
      createdAt: "2026-12-03T10:00:00.000Z",
      senderUid: OWNER_UID,
      isRead: false,
      openedAt: null,
      readAt: null,
      targetScope: "booking_event",
      targetRoute: "my-bookings",
      dedupeKey: "booking-received:booking-notice-owner",
    };
    await assertSucceeds(setDoc(doc(ownerDb(), "customers/" + OWNER_UID + "/inbox/booking_received_booking-notice-owner"), notice));
    await assertFails(setDoc(doc(otherDb(), "customers/" + OWNER_UID + "/inbox/forged-booking-notice"), { ...notice, senderUid: OTHER_UID }));
  });

  it("restricts push tokens to their authenticated owner and queues only their own booking receipt", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/push-booking-owner"), validBooking());
    });

    const tokenPayload = {
      uid: OWNER_UID,
      token: "fcm-token-" + "x".repeat(160),
      updatedAt: "2026-12-03T10:00:00.000Z",
      platform: "android",
    };
    await assertSucceeds(setDoc(doc(ownerDb(), "fcmTokens/owner-device-token"), tokenPayload));
    await assertFails(setDoc(doc(otherDb(), "fcmTokens/forged-owner-token"), tokenPayload));

    // An existing device token can only be rewritten by the account that owns it.
    // Another account cannot take it over by presenting its own uid in the payload.
    await assertFails(updateDoc(doc(otherDb(), "fcmTokens/owner-device-token"), {
      ...tokenPayload,
      uid: OTHER_UID,
    }));
    await assertSucceeds(updateDoc(doc(ownerDb(), "fcmTokens/owner-device-token"), {
      ...tokenPayload,
      updatedAt: "2026-12-18T19:00:00.000Z",
    }));

    const queuePayload = {
      targetUid: OWNER_UID,
      bookingId: "push-booking-owner",
      title: "تم استلام طلب الحجز",
      body: "يمكنك متابعة حالة الحجز من حسابك.",
      type: "booking_received",
      targetRoute: "my-bookings",
      createdAt: "2026-12-03T10:00:00.000Z",
      status: "pending",
      attempts: 0,
    };
    await assertFails(setDoc(doc(ownerDb(), "pushQueue/booking_received_push-booking-owner"), queuePayload));
    await assertFails(setDoc(doc(otherDb(), "pushQueue/forged-push-booking"), {
      ...queuePayload,
      targetUid: OTHER_UID,
    }));
  });

  it("allows an active admin to queue a push test only for their own device and read its result", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid",
        email: "manager@example.com",
        active: true,
        permissions: ["bookings.read"],
      });
    });

    const payload = {
      uid: "manager-uid",
      tokenDocumentId: "manager-uid_" + "a".repeat(48),
      createdAt: "2026-12-04T17:00:00.000Z",
      status: "pending",
      receiptNonce: "A".repeat(43),
    };
    const requestRef = doc(managerDb(), "adminPushTestRequests/push-test-manager");
    await assertSucceeds(setDoc(requestRef, payload));
    await assertSucceeds(getDoc(requestRef));
    await assertFails(updateDoc(requestRef, { status: "sent" }));
    await assertFails(deleteDoc(requestRef));
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore(), "adminPushTestRequests/push-test-manager"), { status: "sent" });
    });

    const anonymousRequestRef = doc(
      testEnv.unauthenticatedContext().firestore(),
      "adminPushTestRequests/push-test-manager",
    );
    await assertFails(updateDoc(anonymousRequestRef, {
      status: "displayed",
      displayedAt: "2026-12-04T17:01:00.000Z",
      displayMode: "background",
      displayReceiptNonce: "B".repeat(43),
    }));
    await assertSucceeds(updateDoc(anonymousRequestRef, {
      status: "displayed",
      displayedAt: "2026-12-04T17:01:00.000Z",
      displayMode: "background",
      displayReceiptNonce: payload.receiptNonce,
    }));
    await assertFails(updateDoc(anonymousRequestRef, {
      status: "displayed",
      displayedAt: "2026-12-04T17:02:00.000Z",
      displayMode: "background",
      displayReceiptNonce: payload.receiptNonce,
    }));

    await assertFails(setDoc(doc(ownerDb(), "adminPushTestRequests/push-test-forged"), {
      ...payload,
      uid: OWNER_UID,
    }));
    await assertFails(setDoc(doc(managerDb(), "adminPushTestRequests/push-test-other-device"), {
      ...payload,
      tokenDocumentId: "other-user_" + "b".repeat(48),
    }));
    await assertFails(setDoc(doc(managerDb(), "adminPushTestRequests/push-test-extra-fields"), {
      ...payload,
      token: "must not expose raw FCM tokens in test requests",
    }));
  });

  it("denies direct client creation for every vehicle category", async () => {
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-van"), {
      ...validBooking(), vehicleCategoryId: "van", serviceCategory: "van", serviceCategoryLabel: "Van",
    }));
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-luxury"), {
      ...validBooking(), vehicleCategoryId: "luxury", serviceCategory: "luxury", serviceCategoryLabel: "Luxury",
    }));
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-return-luxury"), {
      ...validBooking(), vehicleCategoryId: "van", serviceCategory: "van", serviceCategoryLabel: "Van",
      hasReturnTrip: true, returnServiceCategory: "luxury", returnServiceCategoryLabel: "Luxury",
      returnPrice: null, returnPricingType: "quote_required",
    }));
  });

  it("rejects unsupported outbound and return service categories", async () => {
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-invalid-outbound"), {
      ...validBooking(), serviceCategory: "unknown",
    }));
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-invalid-return"), {
      ...validBooking(), hasReturnTrip: true, returnServiceCategory: "unknown",
    }));
  });

  it("rejects booking creation by an unauthenticated visitor", async () => {
    await assertFails(
      setDoc(
        doc(testEnv.unauthenticatedContext().firestore(), "bookings/booking-anonymous"),
        validBooking(),
      ),
    );
  });

  it("rejects a customer creating a booking for another UID", async () => {
    await assertFails(
      setDoc(
        doc(ownerDb(), "bookings/booking-spoofed-owner"),
        validBooking(OTHER_UID),
      ),
    );
  });

  it("rejects missing required fields and unexpected extra fields", async () => {
    const missing = validBooking();
    delete missing.customerEmail;
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-missing"), missing));

    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-extra"), {
        ...validBooking(),
        adminNotes: "must not be client supplied",
      }),
    );
  });

  it("rejects invalid status, payment, category, and out-of-range values", async () => {
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-status"), {
        ...validBooking(),
        status: "confirmed",
      }),
    );
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-payment"), {
        ...validBooking(),
        paymentStatus: "paid",
      }),
    );
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-category"), {
        ...validBooking(),
        serviceCategory: "unknown",
      }),
    );
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-passengers"), {
        ...validBooking(),
        passengersCount: 0,
      }),
    );
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-price"), {
        ...validBooking(),
        estimatedPrice: 1000001,
      }),
    );
  });

  it("allows the owner to read their booking but denies another customer", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-read"), validBooking());
    });

    await assertSucceeds(getDoc(doc(ownerDb(), "bookings/booking-read")));
    await assertFails(getDoc(doc(otherDb(), "bookings/booking-read")));
  });

  it("requires an atomic owner cancellation event alongside each customer cancellation", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-cancel"), validBooking());
      await setDoc(doc(context.firestore(), "bookings/booking-quote"), {
        ...validBooking(), status: "quote_provided",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-approval"), {
        ...validBooking(), status: "pending_customer_approval",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-assigned"), {
        ...validBooking(), status: "quote_provided", assignmentStatus: "assigned",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-partial"), {
        ...validBooking(), status: "pending_customer_approval", assignmentStatus: "partial",
      });
    });

    const cancelWithEvent = async (bookingId) => {
      const db = ownerDb();
      const batch = writeBatch(db);
      batch.update(doc(db, "bookings", bookingId), { status: "cancelled" });
      batch.set(doc(db, "bookingCancellationEvents", bookingId), {
        bookingId,
        customerId: OWNER_UID,
        customerName: "Test Customer",
        customerPhone: "+201000000000",
        pickupLocation: "الإسكندرية",
        dropoffLocation: "مطار برج العرب الدولي",
        pickupDateTime: "2026-12-01T10:00",
        createdAt: "2026-12-01T09:00:00.000Z",
        status: "pending",
      });
      return batch.commit();
    };

    await assertFails(updateDoc(doc(ownerDb(), "bookings/booking-cancel"), { status: "cancelled" }));
    await assertSucceeds(cancelWithEvent("booking-cancel"));
    await assertSucceeds(cancelWithEvent("booking-quote"));
    await assertSucceeds(cancelWithEvent("booking-approval"));
    await assertFails(updateDoc(doc(ownerDb(), "bookings/booking-cancel"), { estimatedPrice: 1 }));
    await assertFails(cancelWithEvent("booking-assigned"));
    await assertFails(cancelWithEvent("booking-partial"));

    await assertFails(setDoc(doc(ownerDb(), "bookingCancellationEvents/forged-event"), {
      bookingId: "booking-cancel",
      customerId: OWNER_UID,
      customerName: "Test Customer",
      customerPhone: "+201000000000",
      pickupLocation: "الإسكندرية",
      dropoffLocation: "مطار برج العرب الدولي",
      pickupDateTime: "2026-12-01T10:00",
      createdAt: "2026-12-01T09:00:00.000Z",
      status: "pending",
    }));
    await assertFails(getDoc(doc(ownerDb(), "bookingCancellationEvents/booking-cancel")));
  });

  it("lets a legacy booking that has no stored trip details be cancelled", async () => {
    const legacy = validBooking();
    delete legacy.customerName;
    delete legacy.customerPhone;
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-legacy"), legacy);
    });

    const db = ownerDb();
    const batch = writeBatch(db);
    batch.update(doc(db, "bookings/booking-legacy"), { status: "cancelled" });
    batch.set(doc(db, "bookingCancellationEvents", "booking-legacy"), {
      bookingId: "booking-legacy",
      customerId: OWNER_UID,
      customerName: "",
      customerPhone: "",
      pickupLocation: legacy.pickupLocation,
      dropoffLocation: legacy.dropoffLocation,
      pickupDateTime: legacy.pickupDateTime,
      createdAt: "2026-12-01T09:00:00.000Z",
      status: "pending",
    });
    await assertSucceeds(batch.commit());
  });

  it("still rejects a cancellation event whose trip details differ from the booking", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-mismatch"), validBooking());
    });

    const db = ownerDb();
    const batch = writeBatch(db);
    batch.update(doc(db, "bookings/booking-mismatch"), { status: "cancelled" });
    batch.set(doc(db, "bookingCancellationEvents", "booking-mismatch"), {
      bookingId: "booking-mismatch",
      customerId: OWNER_UID,
      customerName: "Test Customer",
      customerPhone: "+201000000000",
      pickupLocation: "مكان مختلف",
      dropoffLocation: "مطار برج العرب الدولي",
      pickupDateTime: "2026-12-01T10:00",
      createdAt: "2026-12-01T09:00:00.000Z",
      status: "pending",
    });
    await assertFails(batch.commit());
  });

  it("blocks the owner from cancelling confirmed, in_progress, or completed bookings", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-confirmed"), {
        ...validBooking(),
        status: "confirmed",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-inprogress"), {
        ...validBooking(),
        status: "in_progress",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-completed"), {
        ...validBooking(),
        status: "completed",
      });
    });

    await assertFails(
      updateDoc(doc(ownerDb(), "bookings/booking-confirmed"), { status: "cancelled" }),
    );
    await assertFails(
      updateDoc(doc(ownerDb(), "bookings/booking-inprogress"), { status: "cancelled" }),
    );
    await assertFails(
      updateDoc(doc(ownerDb(), "bookings/booking-completed"), { status: "cancelled" }),
    );
  });

  it("denies direct client creation for quote-required bookings as well", async () => {
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-quote-required"), {
        ...validBooking(),
        estimatedPrice: null,
        pricingType: "quote_required",
        outboundPrice: null,
        outboundPricingType: "quote_required",
        requiresPriceReview: true,
        outboundQuoteReason: "unlisted_route",
        tripType: "استقبال من المطار",
        airline: "مصر للطيران",
        flightNumber: "MS612",
        actualArrivalTime: "13:30",
      }),
    );
  });

  it("denies direct client creation of canonical returnPrice and legacy returnEstimatedPrice fields", async () => {
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-return-price-canonical"), {
      ...validBooking(),
      estimatedPrice: 1150,
      hasReturnTrip: true,
      outboundPrice: 500,
      outboundPricingType: "fixed",
      returnPrice: 650,
      returnPricingType: "fixed",
      returnPickupLocation: "مطار برج العرب الدولي",
      returnDropoffLocation: "الإسكندرية",
      returnPickupDateTime: "2026-12-05T18:30",
    }));
    await assertFails(setDoc(doc(ownerDb(), "bookings/booking-return-price-legacy-mismatch"), {
      ...validBooking(),
      hasReturnTrip: true,
      returnEstimatedPrice: 650,
    }));
  });

  it("denies direct client creation of split outbound/return booking fields", async () => {
    await assertFails(
      setDoc(doc(ownerDb(), "bookings/booking-roundtrip"), {
        ...validBooking(),
        hasReturnTrip: true,
        outboundPrice: 850,
        outboundPricingType: "fixed",
        returnPrice: null,
        returnPricingType: "quote_required",
        returnPickupLocation: "مطار برج العرب الدولي",
        returnDropoffLocation: "الساحل الشمالي / مارينا",
        returnPickupDateTime: "2026-12-05T14:00",
        returnAirline: "EgyptAir",
        returnFlightNumber: "MS613",
        returnActualArrivalTime: "14:15",
        returnServiceCategory: "sedan_comfort",
        returnServiceCategoryLabel: "Comfort Sedan — سيدان مريحة",
        requiresCapacityReview: false,
      }),
    );
  });

  it("allows verified admins to read bookings but prevents hard deletion for every client", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/booking-admin"), validBooking());
    });

    await assertSucceeds(getDoc(doc(verifiedAdminDb(), "bookings/booking-admin")));
    await assertFails(getDoc(doc(unverifiedAdminDb(), "bookings/booking-admin")));
    await assertFails(deleteDoc(doc(verifiedAdminDb(), "bookings/booking-admin")));
    await assertFails(deleteDoc(doc(ownerDb(), "bookings/booking-admin")));
  });

  it("protects auditLogs: verified admin read/create only, immutable for all", async () => {
    const validAudit = {
      action: "booking_status_updated",
      entityType: "booking",
      entityId: "booking-123",
      adminUid: "admin-uid",
      adminEmail: ADMIN_EMAIL,
      summary: "Updated booking status to confirmed",
      createdAt: "2026-11-28T10:00:00.000Z",
    };

    await assertFails(setDoc(doc(ownerDb(), "auditLogs/log-1"), validAudit));
    await assertFails(
      setDoc(doc(verifiedAdminDb(), "auditLogs/log-bad-uid"), {
        ...validAudit,
        adminUid: "spoofed-uid",
      }),
    );
    await assertSucceeds(setDoc(doc(verifiedAdminDb(), "auditLogs/log-1"), validAudit));
    await assertSucceeds(getDoc(doc(verifiedAdminDb(), "auditLogs/log-1")));
    await assertFails(getDoc(doc(ownerDb(), "auditLogs/log-1")));
    await assertFails(
      updateDoc(doc(verifiedAdminDb(), "auditLogs/log-1"), { summary: "tampered" }),
    );
    await assertFails(deleteDoc(doc(verifiedAdminDb(), "auditLogs/log-1")));
  });

  it("denies ordinary customers access to admin-managed collections", async () => {
    await assertFails(
      setDoc(doc(ownerDb(), "pricingRules/customer-write"), { baseRate: 1 }),
    );
    await assertSucceeds(
      setDoc(doc(verifiedAdminDb(), "pricingRules/admin-write"), { baseRate: 1 }),
    );
  });
  it("restricts driver management to admins and validates driver records", async () => {
    const driver = {
      id: "driver-001",
      name: "Test Driver",
      phone: "+201000000000",
      vehicleAssigned: "Toyota Corolla",
      status: "available",
    };
    await assertFails(setDoc(doc(ownerDb(), "drivers/driver-001"), driver));
    await assertSucceeds(setDoc(doc(verifiedAdminDb(), "drivers/driver-001"), driver));
    await assertFails(setDoc(doc(verifiedAdminDb(), "drivers/driver-invalid"), {
      ...driver, id: "driver-invalid", status: "unknown",
    }));
    await assertFails(setDoc(doc(verifiedAdminDb(), "drivers/driver-extra"), {
      ...driver, id: "driver-extra", isAdmin: true,
    }));
    await assertSucceeds(getDocs(collection(verifiedAdminDb(), "drivers")));
    await assertFails(getDocs(collection(ownerDb(), "drivers")));
  });

  it("allows customers to manage only their own profile document with approved fields", async () => {
    await assertSucceeds(setDoc(doc(ownerDb(), "customers/customer-uid-1"), {
      displayName: "Test Customer",
      phone: "+201000000000",
      preferences: {
        preferredCategory: "sedan_comfort",
        passengers: 2,
        luggage: 2,
        defaultAddressId: "home",
        frequentDestination: "Borg El Arab Airport",
      },
      updatedAt: "2026-11-29T10:00:00.000Z",
    }));
    await assertFails(getDoc(doc(otherDb(), "customers/customer-uid-1")));
    await assertFails(setDoc(doc(ownerDb(), "customers/customer-uid-1"), {
      admin: true,
    }));
    await assertFails(setDoc(doc(otherDb(), "customers/customer-uid-1"), {
      displayName: "Spoofed",
    }));
    await assertFails(setDoc(doc(ownerWithEmailDb(), "customers/customer-uid-1"), {
      email: "someone-else@example.com",
    }));
    await assertSucceeds(setDoc(doc(ownerWithEmailDb(), "customers/customer-uid-1"), {
      email: "customer@example.com",
    }));
  });

  it("allows a customer to create, update and delete only their own saved addresses", async () => {
    const address = {
      label: "المنزل",
      formattedAddress: "شارع تجريبي، الإسكندرية",
      city: "الإسكندرية",
      district: "رشدي",
      street: "طريق الجيش",
      landmark: "بجوار محطة الترام",
      mapsUrl: "",
      createdAt: "2026-11-29T10:00:00.000Z",
      updatedAt: "2026-11-29T10:00:00.000Z",
    };
    await assertSucceeds(setDoc(doc(ownerDb(), "customers/customer-uid-1/addresses/home"), address));
    await assertSucceeds(updateDoc(doc(ownerDb(), "customers/customer-uid-1/addresses/home"), {
      ...address,
      formattedAddress: "عنوان تم تعديله، الإسكندرية",
      updatedAt: "2026-11-29T11:00:00.000Z",
    }));
    await assertFails(getDoc(doc(otherDb(), "customers/customer-uid-1/addresses/home")));
    await assertFails(setDoc(doc(otherDb(), "customers/customer-uid-1/addresses/other"), address));
    await assertFails(setDoc(doc(ownerDb(), "customers/customer-uid-1/addresses/bad"), {
      ...address,
      adminNotes: "forbidden",
    }));
    await assertSucceeds(deleteDoc(doc(ownerDb(), "customers/customer-uid-1/addresses/home")));
  });


describe("Super Admin controlled admin registry", () => {
  const managerRecord = {
    uid: "manager-uid",
    email: "manager@example.com",
    displayName: "Operations Manager",
    role: "operations",
    active: true,
    permissions: ["bookings.read", "drivers.manage"],
    createdAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
  };

  it("allows only the verified Super Admin to create a scoped admin assignment", async () => {
    await assertSucceeds(setDoc(doc(verifiedAdminDb(), "adminUsers/manager-uid"), managerRecord));
    await assertFails(setDoc(doc(unverifiedAdminDb(), "adminUsers/another-manager"), {
      ...managerRecord, uid: "another-manager",
    }));
    await assertFails(setDoc(doc(ownerDb(), "adminUsers/customer-admin"), {
      ...managerRecord, uid: "customer-admin",
    }));
  });

  it("prevents an administrator from granting, changing, or revoking any admin role", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerRecord);
    });
    await assertFails(updateDoc(doc(managerDb(), "adminUsers/manager-uid"), {
      active: false,
      updatedAt: "2026-11-30T11:00:00.000Z",
    }));
    await assertFails(deleteDoc(doc(managerDb(), "adminUsers/manager-uid")));
    await assertFails(setDoc(doc(managerDb(), "adminUsers/another-manager"), managerRecord));
  });

  it("allows an administrator to read only their own assignment", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerRecord);
    });
    await assertSucceeds(getDoc(doc(managerDb(), "adminUsers/manager-uid")));
    await assertFails(getDoc(doc(otherDb(), "adminUsers/manager-uid")));
  });

  it("rejects attempts to create a second Super Admin or unknown permissions", async () => {
    await assertFails(setDoc(doc(verifiedAdminDb(), "adminUsers/second-super-admin"), {
      ...managerRecord,
      uid: "second-super-admin",
      role: "super_admin",
    }));
    await assertFails(setDoc(doc(verifiedAdminDb(), "adminUsers/invalid-permissions"), {
      ...managerRecord,
      uid: "invalid-permissions",
      permissions: ["*"],
    }));
  });


  it("enforces delegated booking permissions for active administrators", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Operations Manager",
        role: "operations", active: true, permissions: ["bookings.read"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "bookings/manager-readable"), validBooking());
    });
    await assertSucceeds(getDoc(doc(managerDb(), "bookings/manager-readable")));
    await assertFails(updateDoc(doc(managerDb(), "bookings/manager-readable"), { status: "confirmed" }));
    await assertFails(getDoc(doc(otherDb(), "bookings/manager-readable")));
  });

  it("allows booking management only when the delegated permission is present", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Operations Manager",
        role: "operations", active: true, permissions: ["bookings.manage"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "bookings/manager-editable"), validBooking());
    });
    await assertSucceeds(getDoc(doc(managerDb(), "bookings/manager-editable")));
    await assertSucceeds(updateDoc(doc(managerDb(), "bookings/manager-editable"), {
      status: "confirmed",
      finalAgreedPrice: 900,
      priceNotes: "السعر النهائي المعتمد",
    }));
    await assertFails(updateDoc(doc(managerDb(), "bookings/manager-editable"), {
      assignedVehiclePlate: "س ع د 1234",
    }));
    await assertFails(updateDoc(doc(managerDb(), "bookings/manager-editable"), {
      assignedDriverId: "private-driver-id",
    }));
  });

  it("allows terminal booking cleanup to clear legacy embedded assignment fields only", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/legacy-assignment"), {
        ...validBooking(),
        status: "confirmed",
        assignmentStatus: "assigned",
        assignedFleetVehicleId: "fleet-001",
        assignedVehicleModel: "Soueast S07",
        assignedVehiclePlate: "س ع د 1234",
        assignedDriverId: "driver-001",
        assignedDriverName: "Test Driver",
      });
    });

    await assertSucceeds(updateDoc(doc(verifiedAdminDb(), "bookings/legacy-assignment"), {
      status: "completed",
      assignmentStatus: "unassigned",
      assignedFleetVehicleId: "",
      assignedVehicleModel: "",
      assignedVehiclePlate: "",
      assignedDriverId: "",
      assignedDriverName: "",
    }));
    await assertFails(updateDoc(doc(verifiedAdminDb(), "bookings/legacy-assignment"), {
      assignedVehiclePlate: "س ع د 9999",
    }));
  });

  it("allows notification revisions to advance once and rejects jumps, resets, or customer edits", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "bookings/revision-guard"), validBooking());
    });

    await assertSucceeds(updateDoc(doc(verifiedAdminDb(), "bookings/revision-guard"), {
      status: "confirmed",
      notificationRevision: 1,
    }));
    await assertSucceeds(updateDoc(doc(verifiedAdminDb(), "bookings/revision-guard"), {
      notificationRevision: 2,
    }));
    await assertFails(updateDoc(doc(verifiedAdminDb(), "bookings/revision-guard"), {
      notificationRevision: 4,
    }));
    await assertFails(updateDoc(doc(verifiedAdminDb(), "bookings/revision-guard"), {
      notificationRevision: 1,
    }));
    await assertFails(updateDoc(doc(ownerDb(), "bookings/revision-guard"), {
      notificationRevision: 3,
    }));
  });

  it("rejects a delegated admin assignment when the stored email does not match the verified Firebase identity", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "different@example.com", displayName: "Mismatched Manager",
        role: "operations", active: true, permissions: ["bookings.read"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "bookings/mismatched-email-booking"), validBooking());
    });
    await assertFails(getDoc(doc(managerDb(), "bookings/mismatched-email-booking")));
  });

  it("revokes delegated permissions immediately when an admin assignment is inactive", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Disabled Manager",
        role: "operations", active: false, permissions: ["bookings.read", "bookings.manage"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "bookings/disabled-manager-booking"), validBooking());
    });
    await assertFails(getDoc(doc(managerDb(), "bookings/disabled-manager-booking")));
    await assertFails(updateDoc(doc(managerDb(), "bookings/disabled-manager-booking"), { status: "confirmed" }));
  });

  it("allows messages.send managers to create in-app messages only for recipient-owned inboxes", async () => {
    const message = {
      title: "تحديث مهم", body: "هذه رسالة تجريبية.", category: "general",
      createdAt: "2026-11-30T10:00:00.000Z", senderUid: "manager-uid", isRead: false, readAt: null,
    };
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Message Manager",
        role: "manager", active: true, permissions: ["messages.send", "members.read"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-1"), { displayName: "Customer One", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
    });
    await assertSucceeds(setDoc(doc(managerDb(), "customers/customer-uid-1/inbox/message-1"), message));
    await assertSucceeds(getDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/message-1")));
    await assertFails(getDoc(doc(otherDb(), "customers/customer-uid-1/inbox/message-1")));
    await assertSucceeds(updateDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/message-1"), {
      openedAt: "2026-11-30T10:03:00.000Z",
    }));
    await assertFails(updateDoc(doc(otherDb(), "customers/customer-uid-1/inbox/message-1"), {
      openedAt: "2026-11-30T10:04:00.000Z",
    }));
    await assertSucceeds(updateDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/message-1"), {
      isRead: true,
      openedAt: "2026-11-30T10:03:00.000Z",
      readAt: "2026-11-30T10:05:00.000Z",
    }));
    await assertFails(updateDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/message-1"), {
      openedAt: "2026-11-30T10:06:00.000Z",
    }));
    await assertFails(updateDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/message-1"), {
      readAt: "2026-11-30T10:07:00.000Z",
    }));
    await assertFails(updateDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/message-1"), {
      body: "محاولة تعديل محتوى الرسالة",
    }));
  });

  it("denies message sending when the sender lacks customer-directory permission", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Restricted Sender",
        role: "manager", active: true, permissions: ["messages.send"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-1"), { displayName: "Customer One", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
    });
    await assertFails(setDoc(doc(managerDb(), "customers/customer-uid-1/inbox/restricted-message"), {
      title: "غير مصرح", body: "يجب رفض الإرسال دون صلاحية دليل العملاء.", category: "general",
      createdAt: "2026-11-30T10:00:00.000Z", senderUid: "manager-uid", isRead: false, readAt: null,
    }));
  });

  it("allows message senders to write a scoped immutable campaign audit record", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Message Sender",
        role: "manager", active: true, permissions: ["messages.send"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
    });
    const audit = {
      action: "message_campaign.sent", entityType: "message_campaign", entityId: "campaign-1",
      adminUid: "manager-uid", adminEmail: "manager@example.com",
      summary: "Sent an in-app message campaign to 2 recipients",
      details: JSON.stringify({ recipientCount: 2, deliveredCount: 2, failedCount: 0 }),
      createdAt: "2026-11-30T10:05:00.000Z",
    };
    await assertSucceeds(setDoc(doc(managerDb(), "auditLogs/campaign-audit-1"), audit));
    await assertFails(updateDoc(doc(managerDb(), "auditLogs/campaign-audit-1"), { summary: "tampered" }));
    await assertFails(deleteDoc(doc(managerDb(), "auditLogs/campaign-audit-1")));
    await assertFails(setDoc(doc(managerDb(), "auditLogs/unauthorized-booking-audit"), {
      ...audit, entityType: "booking", action: "booking.changed",
    }));
  });

  it("allows immutable audit records only to admins with the matching operational permission", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Operations Manager",
        role: "manager", active: true,
        permissions: ["pricing.manage", "drivers.manage", "fleet.manage"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "adminUsers/auditor-uid"), {
        uid: "auditor-uid", email: "auditor@example.com", displayName: "Audit Writer",
        role: "manager", active: true, permissions: ["audit.write"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
    });

    const base = {
      adminUid: "manager-uid", adminEmail: "manager@example.com",
      summary: "Recorded an authorized operational change",
      createdAt: "2026-11-30T10:10:00.000Z",
    };
    await assertSucceeds(setDoc(doc(managerDb(), "auditLogs/pricing-audit"), {
      ...base, action: "pricingRule.updated", entityType: "pricingRule", entityId: "route-1",
    }));
    await assertSucceeds(setDoc(doc(managerDb(), "auditLogs/driver-audit"), {
      ...base, action: "driver.updated", entityType: "driver", entityId: "driver-1",
    }));
    await assertSucceeds(setDoc(doc(managerDb(), "auditLogs/vehicle-audit"), {
      ...base, action: "vehicle.updated", entityType: "vehicle", entityId: "vehicle-1",
    }));
    await assertSucceeds(setDoc(doc(verifiedAdminDb(), "auditLogs/admin-user-audit"), {
      ...base, adminUid: "admin-uid", adminEmail: ADMIN_EMAIL,
      action: "adminUser.updated", entityType: "adminUser", entityId: "manager-uid",
    }));
    await assertFails(setDoc(doc(managerDb(), "auditLogs/admin-user-audit-denied"), {
      ...base, action: "adminUser.updated", entityType: "adminUser", entityId: "manager-uid",
    }));
    await assertFails(setDoc(doc(auditorDb(), "auditLogs/admin-user-audit-auditor-denied"), {
      adminUid: "auditor-uid", adminEmail: "auditor@example.com",
      action: "adminUser.updated", entityType: "adminUser", entityId: "manager-uid",
      summary: "Attempted to write a privileged administrator audit record",
      createdAt: "2026-11-30T10:10:00.000Z",
    }));
    await assertFails(setDoc(doc(managerDb(), "auditLogs/booking-audit-denied"), {
      ...base, action: "booking.status_changed", entityType: "booking", entityId: "booking-1",
    }));

    const auditorBase = {
      adminUid: "auditor-uid", adminEmail: "auditor@example.com",
      summary: "Attempted to forge an operational audit event",
      createdAt: "2026-11-30T10:10:00.000Z",
    };
    await assertFails(setDoc(doc(auditorDb(), "auditLogs/forged-pricing-audit"), {
      ...auditorBase, action: "pricingRule.updated", entityType: "pricingRule", entityId: "route-1",
    }));
    await assertFails(setDoc(doc(auditorDb(), "auditLogs/forged-content-audit"), {
      ...auditorBase, action: "siteContent.updated", entityType: "siteContent", entityId: "home",
    }));
    await assertFails(setDoc(doc(auditorDb(), "auditLogs/forged-media-audit"), {
      ...auditorBase, action: "mediaAsset.updated", entityType: "mediaAsset", entityId: "asset-1",
    }));
    await assertFails(getDoc(doc(managerDb(), "auditLogs/pricing-audit")));
    await assertFails(updateDoc(doc(managerDb(), "auditLogs/driver-audit"), { summary: "tampered" }));
    await assertFails(deleteDoc(doc(managerDb(), "auditLogs/driver-audit")));
  });

  it("allows only members.read or members.manage administrators to list the customer directory", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Directory Reader",
        role: "manager", active: true, permissions: ["members.read"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-1"), {
        displayName: "Customer One", phone: "+201000000000", email: "customer@example.com", updatedAt: "2026-12-01T10:00:00.000Z",
      });
    });
    const directory = await getDocs(collection(managerDb(), "customerDirectoryProfiles"));
    assert.equal(directory.size, 1);
    await assertFails(getDocs(collection(otherDb(), "customerDirectoryProfiles")));
  });

  it("makes an authenticated booking customer visible to administrators with members.read", async () => {
    const bookingCustomerDb = testEnv.authenticatedContext("anonymous-booking-customer").firestore();
    await assertSucceeds(setDoc(doc(bookingCustomerDb, "customerDirectoryProfiles/anonymous-booking-customer"), {
      displayName: "عميل حجز جديد",
      phone: "+201000000000",
      updatedAt: "2026-12-06T00:00:00.000Z",
    }));

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Directory Reader",
        role: "manager", active: true, permissions: ["members.read"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
    });

    const directory = await getDocs(collection(managerDb(), "customerDirectoryProfiles"));
    assert.ok(directory.docs.some((customer) => customer.id === "anonymous-booking-customer"));
  });

  it("does not expose the customer directory to message senders without members.read", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Message Sender",
        role: "manager", active: true, permissions: ["messages.send"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
    });
    await assertFails(getDocs(collection(managerDb(), "customerDirectoryProfiles")));
  });

  it("denies in-app message sending without messages.send", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Read Only Manager",
        role: "viewer", active: true, permissions: ["bookings.read"],
        createdAt: "2026-11-30T10:00:00.000Z", updatedAt: "2026-11-30T10:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-1"), { displayName: "Customer One", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
    });
    await assertFails(setDoc(doc(managerDb(), "customers/customer-uid-1/inbox/unauthorized-message"), {
      title: "غير مصرح", body: "لا ينبغي السماح بهذه الرسالة.", category: "general",
      createdAt: "2026-11-30T10:00:00.000Z", senderUid: "manager-uid", isRead: false, readAt: null,
    }));
  });

  it("prevents customers from forging administrative notifications for themselves or others", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-1"), { displayName: "Customer One", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-2"), { displayName: "Customer Two", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
    });
    const forgedPayload = {
      title: "إشعار مزور",
      body: "محاولة انتحال صفة الإدارة.",
      category: "booking",
      type: "booking_status",
      createdAt: "2026-12-01T10:00:00.000Z",
      senderUid: OWNER_UID,
      isRead: false,
      readAt: null,
    };
    await assertFails(setDoc(doc(ownerDb(), "customers/customer-uid-1/inbox/forged-self"), forgedPayload));
    await assertFails(setDoc(doc(ownerDb(), "customers/customer-uid-2/inbox/forged-other"), forgedPayload));
  });

  it("allows bookings.manage to send operational booking notifications only for the booking owner", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Ops Manager",
        role: "operations", active: true, permissions: ["bookings.manage"],
        createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-ops-1"), validBooking(OWNER_UID));
    });

    const validBookingAlert = {
      title: "تحديث حالة الحجز",
      body: "تم تأكيد رحلتك بنجاح.",
      category: "booking",
      type: "booking_status",
      bookingId: "booking-ops-1",
      targetRoute: "my-bookings",
      targetScope: "booking_event",
      dedupeKey: "booking:booking-ops-1:status:confirmed",
      createdAt: "2026-12-01T10:00:00.000Z",
      senderUid: "manager-uid",
      isRead: false,
      readAt: null,
    };

    await assertSucceeds(setDoc(doc(managerDb(), "customers/customer-uid-1/inbox/ops-alert-1"), validBookingAlert));
    // Must deny sending a booking notification tied to OWNER_UID's booking into OTHER_UID's inbox
    await assertFails(setDoc(doc(managerDb(), "customers/customer-uid-2/inbox/ops-alert-mismatch"), validBookingAlert));
    // Must deny sending generic admin_message using only bookings.manage
    await assertFails(setDoc(doc(managerDb(), "customers/customer-uid-1/inbox/ops-admin-msg"), {
      ...validBookingAlert,
      type: "admin_message",
    }));
  });

  it("enforces admin-only campaign management and strict owner-only delivery read receipts", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Campaign Manager",
        role: "manager", active: true, permissions: ["messages.send", "members.read"],
        createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
      });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-1"), { displayName: "Customer One", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
      await setDoc(doc(context.firestore(), "customerDirectoryProfiles/customer-uid-2"), { displayName: "Customer Two", phone: "", updatedAt: "2026-12-01T10:00:00.000Z" });
    });

    const campaign = {
      id: "camp-1",
      title: "تحديث هام",
      body: "رسالة للحسابات المختارة",
      category: "general",
      type: "admin_message",
      targetScope: "group",
      senderUid: "manager-uid",
      senderEmail: "manager@example.com",
      recipientCount: 2,
      deliveredCount: 0,
      failedCount: 0,
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    };

    await assertSucceeds(setDoc(doc(managerDb(), "notificationCampaigns/camp-1"), campaign));
    await assertFails(setDoc(doc(ownerDb(), "notificationCampaigns/camp-forged"), {
      ...campaign, id: "camp-forged", senderUid: OWNER_UID,
    }));
    await assertFails(getDoc(doc(ownerDb(), "notificationCampaigns/camp-1")));

    const delivery = {
      campaignId: "camp-1",
      recipientUid: OWNER_UID,
      recipientName: "Customer One",
      status: "sent",
      sentAt: "2026-12-01T10:00:00.000Z",
      isRead: false,
      readAt: null,
    };

    await assertSucceeds(setDoc(doc(managerDb(), "notificationCampaigns/camp-1/deliveries/customer-uid-1"), delivery));
    await assertSucceeds(updateDoc(doc(ownerDb(), "notificationCampaigns/camp-1/deliveries/customer-uid-1"), {
      openedAt: "2026-12-01T10:03:00.000Z",
    }));
    await assertSucceeds(updateDoc(doc(ownerDb(), "notificationCampaigns/camp-1/deliveries/customer-uid-1"), {
      isRead: true,
      openedAt: "2026-12-01T10:03:00.000Z",
      readAt: "2026-12-01T10:05:00.000Z",
    }));
    await assertFails(updateDoc(doc(otherDb(), "notificationCampaigns/camp-1/deliveries/customer-uid-1"), {
      isRead: true,
      readAt: "2026-12-01T10:06:00.000Z",
    }));
    await assertFails(getDocs(collection(ownerDb(), "notificationCampaigns/camp-1/deliveries")));
    await assertSucceeds(getDocs(collection(managerDb(), "notificationCampaigns/camp-1/deliveries")));
  });

  it("keeps recipient-level campaign delivery details private from audit-only administrators", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "adminUsers/auditor-uid"), {
        uid: "auditor-uid", email: "auditor@example.com", displayName: "Audit Reader",
        role: "viewer", active: true, permissions: ["audit.read"],
        createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
      });
      await setDoc(doc(db, "notificationCampaigns/audit-campaign"), {
        id: "audit-campaign", title: "Campaign summary", body: "Summary only",
        category: "general", type: "admin_message", targetScope: "single_user",
        senderUid: "manager-uid", senderEmail: "manager@example.com",
        recipientCount: 1, deliveredCount: 1, failedCount: 0,
        createdAt: "2026-12-01T10:00:00.000Z", updatedAt: "2026-12-01T10:00:00.000Z",
      });
      await setDoc(doc(db, "notificationCampaigns/audit-campaign/deliveries/customer-uid-1"), {
        campaignId: "audit-campaign", recipientUid: "customer-uid-1",
        recipientName: "Private Customer", status: "sent",
        sentAt: "2026-12-01T10:00:00.000Z", isRead: false, readAt: null,
      });
    });

    await assertSucceeds(getDoc(doc(auditorDb(), "notificationCampaigns/audit-campaign")));
    await assertFails(getDoc(doc(auditorDb(), "notificationCampaigns/audit-campaign/deliveries/customer-uid-1")));
    await assertFails(getDocs(collection(auditorDb(), "notificationCampaigns/audit-campaign/deliveries")));
  });

  it("allows authorized message managers to schedule and cancel future campaigns only", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Campaign Manager",
        role: "manager", active: true, permissions: ["messages.send", "members.read"],
        createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
      });
    });
    const scheduled = {
      id: "scheduled-camp-1",
      title: "رسالة مجدولة",
      body: "سيتم إرسالها في موعدها",
      category: "general",
      type: "admin_message",
      targetScope: "group",
      senderUid: "manager-uid",
      senderEmail: "manager@example.com",
      recipients: [{ id: "customer-uid-1", displayName: "Customer One" }],
      recipientCount: 1,
      deliveredCount: 0,
      failedCount: 0,
      scheduledAt: "2026-12-04T10:00:00.000Z",
      status: "scheduled",
      createdAt: "2026-12-03T10:00:00.000Z",
      updatedAt: "2026-12-03T10:00:00.000Z",
    };
    await assertSucceeds(setDoc(doc(managerDb(), "scheduledNotificationCampaigns/scheduled-camp-1"), scheduled));
    await assertSucceeds(getDocs(collection(managerDb(), "scheduledNotificationCampaigns")));
    await assertSucceeds(updateDoc(doc(managerDb(), "scheduledNotificationCampaigns/scheduled-camp-1"), {
      status: "cancelled",
      updatedAt: "2026-12-03T10:05:00.000Z",
    }));
    await assertFails(getDoc(doc(ownerDb(), "scheduledNotificationCampaigns/scheduled-camp-1")));
    await assertFails(setDoc(doc(ownerDb(), "scheduledNotificationCampaigns/forged-schedule"), {
      ...scheduled, id: "forged-schedule", senderUid: OWNER_UID,
    }));
  });
});

});


describe("Private fleet and trip operations rules", () => {
  const managerProfile = {
    uid: "manager-uid",
    email: "manager@example.com",
    displayName: "Operations Manager",
    role: "operations",
    active: true,
    permissions: ["bookings.read", "bookings.manage"],
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
  const fleetVehicle = {
    id: "fleet-car-1",
    make: "Soueast",
    model: "S07",
    year: 2027,
    color: "أسود",
    plateNumber: "س ع د 1234",
    category: "suv_premium",
    passengers: 5,
    luggage: 4,
    status: "available",
    notes: "",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  };

  it("allows booking managers to read private fleet records but restricts fleet writes to fleet.manage", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "fleetVehicles/fleet-car-1"), fleetVehicle);
    });
    await assertSucceeds(getDoc(doc(managerDb(), "fleetVehicles/fleet-car-1")));
    await assertSucceeds(getDocs(collection(managerDb(), "fleetVehicles")));
    await assertFails(setDoc(doc(managerDb(), "fleetVehicles/fleet-car-2"), { ...fleetVehicle, id: "fleet-car-2" }));
    await assertFails(deleteDoc(doc(managerDb(), "fleetVehicles/fleet-car-1")));
    await assertFails(updateDoc(doc(managerDb(), "fleetVehicles/fleet-car-1"), {
      ...fleetVehicle, status: "assigned", assignedBookingId: "booking-not-bound", updatedAt: "2026-12-01T10:00:00.000Z",
    }));
    await assertFails(updateDoc(doc(managerDb(), "fleetVehicles/fleet-car-1"), {
      ...fleetVehicle, plateNumber: "changed", updatedAt: "2026-12-01T10:01:00.000Z",
    }));
    await assertFails(getDoc(doc(ownerDb(), "fleetVehicles/fleet-car-1")));
  });

  it("allows booking managers to read drivers but restricts driver records to drivers.manage", async () => {
    const driver = { id: "driver-1", name: "Test Driver", phone: "+201000000000", vehicleAssigned: "", status: "available" };
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "drivers/driver-1"), driver);
    });
    await assertSucceeds(getDoc(doc(managerDb(), "drivers/driver-1")));
    await assertSucceeds(getDocs(collection(managerDb(), "drivers")));
    await assertFails(setDoc(doc(managerDb(), "drivers/driver-2"), { ...driver, id: "driver-2" }));
    await assertFails(deleteDoc(doc(managerDb(), "drivers/driver-1")));
    await assertFails(updateDoc(doc(managerDb(), "drivers/driver-1"), { ...driver, status: "assigned", assignedBookingId: "booking-not-bound" }));
    await assertFails(updateDoc(doc(managerDb(), "drivers/driver-1"), { phone: "+201111111111" }));
    await assertFails(getDoc(doc(ownerDb(), "drivers/driver-1")));
  });

  it("denies private fleet and driver reads to administrators without operational permissions", async () => {
    const viewerProfile = {
      ...managerProfile,
      permissions: ["bookings.read"],
    };
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), viewerProfile);
      await setDoc(doc(context.firestore(), "drivers/private-driver"), {
        id: "private-driver", name: "Private Driver", phone: "+201000000000",
        vehicleAssigned: "", status: "available",
      });
      await setDoc(doc(context.firestore(), "fleetVehicles/private-vehicle"), fleetVehicle);
    });

    await assertFails(getDoc(doc(managerDb(), "drivers/private-driver")));
    await assertFails(getDocs(collection(managerDb(), "drivers")));
    await assertFails(getDoc(doc(managerDb(), "fleetVehicles/private-vehicle")));
    await assertFails(getDocs(collection(managerDb(), "fleetVehicles")));
  });

  it("grants fleet and driver CRUD only to managers with the matching delegated permission", async () => {
    const scopedProfile = {
      ...managerProfile,
      permissions: ["bookings.read", "fleet.manage", "drivers.manage"],
    };
    const driver = {
      id: "driver-managed",
      name: "Managed Driver",
      phone: "+201000000000",
      vehicleAssigned: "",
      status: "available",
    };
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), scopedProfile);
    });
    await assertSucceeds(setDoc(doc(managerDb(), "drivers/driver-managed"), driver));
    await assertSucceeds(updateDoc(doc(managerDb(), "drivers/driver-managed"), { ...driver, name: "Updated Driver" }));
    await assertSucceeds(deleteDoc(doc(managerDb(), "drivers/driver-managed")));
    const managedFleetVehicle = { ...fleetVehicle, id: "fleet-car-managed" };
    await assertSucceeds(setDoc(doc(managerDb(), "fleetVehicles/fleet-car-managed"), managedFleetVehicle));
    await assertSucceeds(updateDoc(doc(managerDb(), "fleetVehicles/fleet-car-managed"), {
      ...managedFleetVehicle, color: "رمادي", updatedAt: "2026-12-01T10:00:00.000Z",
    }));
    await assertSucceeds(deleteDoc(doc(managerDb(), "fleetVehicles/fleet-car-managed")));
  });

  it("prevents managers from deleting or releasing drivers and vehicles assigned to active trips", async () => {
    const scopedProfile = {
      ...managerProfile,
      permissions: ["bookings.read", "fleet.manage", "drivers.manage"],
    };
    const busyDriver = {
      id: "driver-busy",
      name: "Busy Driver",
      phone: "+201000000000",
      vehicleAssigned: "Soueast S07",
      status: "on_trip",
    };
    const busyVehicle = {
      ...fleetVehicle,
      id: "fleet-busy",
      status: "assigned",
    };
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), scopedProfile);
      await setDoc(doc(context.firestore(), "drivers/driver-busy"), busyDriver);
      await setDoc(doc(context.firestore(), "fleetVehicles/fleet-busy"), busyVehicle);
    });

    await assertFails(deleteDoc(doc(managerDb(), "drivers/driver-busy")));
    await assertFails(updateDoc(doc(managerDb(), "drivers/driver-busy"), {
      ...busyDriver,
      status: "available",
    }));
    await assertSucceeds(updateDoc(doc(managerDb(), "drivers/driver-busy"), {
      ...busyDriver,
      phone: "+201111111111",
    }));

    await assertFails(deleteDoc(doc(managerDb(), "fleetVehicles/fleet-busy")));
    await assertFails(updateDoc(doc(managerDb(), "fleetVehicles/fleet-busy"), {
      ...busyVehicle,
      status: "maintenance",
      updatedAt: "2026-12-03T10:00:00.000Z",
    }));
    await assertSucceeds(updateDoc(doc(managerDb(), "fleetVehicles/fleet-busy"), {
      ...busyVehicle,
      color: "رمادي",
      updatedAt: "2026-12-03T10:00:00.000Z",
    }));
  });

  it("binds driver and vehicle status to the booking operation atomically", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(db, "bookings/booking-resource-link"), {
        ...validBooking(),
        status: "confirmed",
      });
      await setDoc(doc(db, "drivers/driver-link"), {
        id: "driver-link", name: "Linked Driver", phone: "+201000000000",
        vehicleAssigned: "Soueast S07", status: "available", assignedBookingId: "",
      });
      await setDoc(doc(db, "fleetVehicles/fleet-link"), {
        ...fleetVehicle, id: "fleet-link", assignedBookingId: "",
      });
    });

    const db = managerDb();
    const operationRef = doc(db, "bookingOperations/booking-resource-link");
    const driverRef = doc(db, "drivers/driver-link");
    const vehicleRef = doc(db, "fleetVehicles/fleet-link");
    const assignedOperation = {
      bookingId: "booking-resource-link",
      assignedFleetVehicleId: "fleet-link",
      assignedVehicleModel: "Soueast S07",
      assignedVehiclePlate: "س ع د 1234",
      assignedDriverId: "driver-link",
      assignedDriverName: "Linked Driver",
      assignmentStatus: "assigned",
      assignedByUid: "manager-uid",
      assignedByEmail: "manager@example.com",
      assignmentUpdatedAt: "2026-12-03T10:00:00.000Z",
    };
    const assign = writeBatch(db);
    assign.set(operationRef, assignedOperation);
    assign.update(driverRef, { status: "assigned", assignedBookingId: "booking-resource-link" });
    assign.update(vehicleRef, { status: "assigned", assignedBookingId: "booking-resource-link", updatedAt: "2026-12-03T10:00:00.000Z" });
    await assertSucceeds(assign.commit());

    const release = writeBatch(db);
    release.set(operationRef, {
      ...assignedOperation,
      assignedFleetVehicleId: "",
      assignedVehicleModel: "",
      assignedVehiclePlate: "",
      assignedDriverId: "",
      assignedDriverName: "",
      assignmentStatus: "unassigned",
      assignmentUpdatedAt: "2026-12-03T11:00:00.000Z",
    });
    release.update(driverRef, { status: "available", assignedBookingId: "" });
    release.update(vehicleRef, { status: "available", assignedBookingId: "", updatedAt: "2026-12-03T11:00:00.000Z" });
    await assertSucceeds(release.commit());
  });

  it("releases legacy assigned resources only when their exact booking operation is cleared", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(db, "bookings/legacy-resource-booking"), { ...validBooking(), status: "confirmed" });
      await setDoc(doc(db, "drivers/legacy-driver"), {
        id: "legacy-driver", name: "Legacy Driver", phone: "+201000000000",
        vehicleAssigned: "Soueast S07", status: "assigned",
      });
      await setDoc(doc(db, "fleetVehicles/legacy-vehicle"), {
        ...fleetVehicle, id: "legacy-vehicle", status: "assigned",
      });
      await setDoc(doc(db, "bookingOperations/legacy-resource-booking"), {
        bookingId: "legacy-resource-booking",
        assignedFleetVehicleId: "legacy-vehicle",
        assignedVehicleModel: "Soueast S07",
        assignedVehiclePlate: "س ع د 1234",
        assignedDriverId: "legacy-driver",
        assignedDriverName: "Legacy Driver",
        assignmentStatus: "assigned",
        assignedByUid: "manager-uid",
        assignedByEmail: "manager@example.com",
        assignmentUpdatedAt: "2026-12-03T09:00:00.000Z",
      });
    });

    const db = managerDb();
    const operationRef = doc(db, "bookingOperations/legacy-resource-booking");
    const driverRef = doc(db, "drivers/legacy-driver");
    const vehicleRef = doc(db, "fleetVehicles/legacy-vehicle");
    const release = writeBatch(db);
    release.update(operationRef, {
      assignedFleetVehicleId: "",
      assignedVehicleModel: "",
      assignedVehiclePlate: "",
      assignedDriverId: "",
      assignedDriverName: "",
      assignmentStatus: "unassigned",
      assignmentUpdatedAt: "2026-12-03T10:00:00.000Z",
    });
    release.update(driverRef, {
      status: "available", assignedBookingId: "", lastReleasedBookingId: "legacy-resource-booking",
    });
    release.update(vehicleRef, {
      status: "available", assignedBookingId: "", lastReleasedBookingId: "legacy-resource-booking",
      updatedAt: "2026-12-03T10:00:00.000Z",
    });
    await assertSucceeds(release.commit());
  });

  it("keeps vehicle plates and driver assignment data in manager-only booking operations", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "bookings/booking-ops-private"), validBooking());
    });
    const operation = {
      bookingId: "booking-ops-private",
      assignedFleetVehicleId: "fleet-car-1",
      assignedVehicleModel: "Soueast S07",
      assignedVehiclePlate: "س ع د 1234",
      assignedDriverId: "driver-1",
      assignedDriverName: "Test Driver",
      assignmentStatus: "assigned",
      assignedByUid: "manager-uid",
      assignedByEmail: "manager@example.com",
      assignmentUpdatedAt: "2026-12-01T10:00:00.000Z",
    };
    await assertSucceeds(setDoc(doc(managerDb(), "bookingOperations/booking-ops-private"), operation));
    await assertSucceeds(getDoc(doc(managerDb(), "bookingOperations/booking-ops-private")));
    await assertFails(getDoc(doc(ownerDb(), "bookingOperations/booking-ops-private")));
  });

  it("restricts media library references to media.manage and validates safe image URLs", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/media-manager-uid"), {
        uid: "media-manager-uid", email: "media-manager@example.com", displayName: "Media Manager",
        role: "content_editor", active: true, permissions: ["media.manage"],
        createdAt: "2026-12-06T18:00:00.000Z", updatedAt: "2026-12-06T18:00:00.000Z",
      });
    });

    const media = {
      id: "asset-1", title: "Vehicle front image",
      url: "https://images.example.com/vehicle-front.webp",
      altText: "Black premium sedan front view", category: "vehicle", active: true,
      createdAt: "2026-12-06T18:10:00.000Z", updatedAt: "2026-12-06T18:10:00.000Z",
      createdByUid: "media-manager-uid",
    };

    await assertSucceeds(setDoc(doc(mediaManagerDb(), "mediaAssets", "asset-1"), media));
    await assertSucceeds(getDocs(collection(mediaManagerDb(), "mediaAssets")));
    await assertFails(getDocs(collection(ownerDb(), "mediaAssets")));
    await assertFails(setDoc(doc(ownerDb(), "mediaAssets", "unauthorized"), {
      ...media, id: "unauthorized", createdByUid: OWNER_UID,
    }));
    await assertFails(setDoc(doc(mediaManagerDb(), "mediaAssets", "unsafe"), {
      ...media, id: "unsafe", url: "http://insecure.example.com/image.jpg",
    }));
    await assertSucceeds(setDoc(doc(mediaManagerDb(), "auditLogs/media-asset-audit"), {
      action: "mediaAsset.created", entityType: "mediaAsset", entityId: "asset-1",
      adminUid: "media-manager-uid", adminEmail: "media-manager@example.com",
      summary: "Created a media asset reference", createdAt: "2026-12-06T18:10:00.000Z",
    }));

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/media-editor-uid"), {
        uid: "media-editor-uid", email: "media-editor@example.com", displayName: "Second Media Editor",
        role: "content_editor", active: true, permissions: ["media.manage"],
        createdAt: "2026-12-06T18:00:00.000Z", updatedAt: "2026-12-06T18:00:00.000Z",
      });
    });

    // A different authorized editor may update the asset without taking ownership.
    await assertSucceeds(updateDoc(doc(mediaEditorDb(), "mediaAssets/asset-1"), {
      title: "Updated by another editor",
      updatedAt: "2026-12-06T18:20:00.000Z",
    }));
    await assertSucceeds(getDoc(doc(mediaEditorDb(), "mediaAssets/asset-1")));
    await assertFails(updateDoc(doc(mediaEditorDb(), "mediaAssets/asset-1"), {
      createdByUid: "media-editor-uid",
    }));

    await assertSucceeds(deleteDoc(doc(mediaManagerDb(), "mediaAssets", "asset-1")));
  });

  it("keeps content drafts private and exposes only published pages to public readers", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Content Editor",
        role: "content_editor", active: true, permissions: ["content.manage"],
        createdAt: "2026-12-06T18:00:00.000Z", updatedAt: "2026-12-06T18:00:00.000Z",
      });
    });

    const privateContent = {
      slug: "about", eyebrow: "OUR STORY", title: "About Al Wakeel",
      intro: "A managed introduction.", seo: "Managed SEO description.",
      sections: [{ heading: "Our approach", body: "Published and draft text." }],
      published: false, updatedAt: "2026-12-06T18:10:00.000Z", updatedByUid: "manager-uid",
    };
    const publicContent = {
      slug: "about", eyebrow: "OUR STORY", title: "About Al Wakeel",
      intro: "A managed introduction.", seo: "Managed SEO description.",
      sections: [{ heading: "Our approach", body: "Published and draft text." }],
      published: true, updatedAt: "2026-12-06T18:10:00.000Z",
    };

    await assertSucceeds(setDoc(doc(managerDb(), "siteContent", "about"), privateContent));
    await assertSucceeds(setDoc(doc(managerDb(), "publishedSiteContent", "about"), publicContent));
    await assertSucceeds(getDoc(doc(managerDb(), "siteContent", "about")));
    await assertSucceeds(getDocs(collection(managerDb(), "siteContent")));
    await assertSucceeds(getDoc(doc(ownerDb(), "publishedSiteContent", "about")));
    await assertFails(getDoc(doc(ownerDb(), "siteContent", "about")));
    await assertFails(getDocs(collection(ownerDb(), "publishedSiteContent")));
    await assertFails(setDoc(doc(ownerDb(), "publishedSiteContent", "unauthorized"), publicContent));
    await assertFails(setDoc(doc(ownerDb(), "siteContent", "unauthorized"), privateContent));
    await assertFails(setDoc(doc(managerDb(), "siteContent", "invalid"), {
      ...privateContent, slug: "invalid", title: "x".repeat(161),
    }));

    await assertSucceeds(setDoc(doc(managerDb(), "auditLogs/site-content-audit"), {
      action: "siteContent.published", entityType: "siteContent", entityId: "about",
      adminUid: "manager-uid", adminEmail: "manager@example.com",
      summary: "Published a website content page", createdAt: "2026-12-06T18:10:00.000Z",
    }));
  });

  it("allows self-owned presence heartbeats and scopes directory reads to presence.read", async () => {
    const ownPresence = {
      uid: OWNER_UID,
      displayName: "Test Customer",
      isAnonymous: false,
      lastSeenAt: "2026-12-06T18:00:00.000Z",
    };

    await assertSucceeds(setDoc(doc(ownerDb(), "userPresence", OWNER_UID), ownPresence));
    await assertSucceeds(updateDoc(doc(ownerDb(), "userPresence", OWNER_UID), {
      lastSeenAt: "2026-12-06T18:01:00.000Z",
    }));
    await assertSucceeds(getDoc(doc(ownerDb(), "userPresence", OWNER_UID)));
    await assertFails(getDocs(collection(ownerDb(), "userPresence")));
    await assertFails(setDoc(doc(ownerDb(), "userPresence", OTHER_UID), {
      ...ownPresence, uid: OTHER_UID,
    }));
    await assertFails(deleteDoc(doc(ownerDb(), "userPresence", OWNER_UID)));

    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Presence Viewer",
        role: "manager", active: true, permissions: ["presence.read"],
        createdAt: "2026-12-06T18:00:00.000Z", updatedAt: "2026-12-06T18:00:00.000Z",
      });
    });
    await assertSucceeds(getDocs(collection(managerDb(), "userPresence")));
    await assertFails(setDoc(doc(managerDb(), "userPresence", OTHER_UID), {
      ...ownPresence, uid: OTHER_UID,
    }));
    await assertFails(getDocs(collection(unverifiedAdminDb(), "userPresence")));
  });

  it("allows atomic lifecycle audit records only when the booking reaches the matching terminal status", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "bookings/booking-lifecycle-complete"), {
        ...validBooking(),
        status: "in_progress",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-lifecycle-cancel"), {
        ...validBooking(),
        status: "confirmed",
      });
    });

    const completedAudit = {
      bookingId: "booking-lifecycle-complete",
      terminalStatus: "completed",
      closedAt: "2026-12-01T12:00:00.000Z",
      closedByUid: "manager-uid",
      closedByEmail: "manager@example.com",
    };
    const cancelledAudit = {
      bookingId: "booking-lifecycle-cancel",
      terminalStatus: "cancelled",
      closedAt: "2026-12-01T12:05:00.000Z",
      closedByUid: "manager-uid",
      closedByEmail: "manager@example.com",
    };

    const db = managerDb();
    const completionBatch = writeBatch(db);
    completionBatch.update(doc(db, "bookings/booking-lifecycle-complete"), { status: "completed" });
    completionBatch.set(doc(db, "bookingLifecycleAudit/lifecycle-complete"), completedAudit);
    await assertSucceeds(completionBatch.commit());

    const cancellationBatch = writeBatch(db);
    cancellationBatch.update(doc(db, "bookings/booking-lifecycle-cancel"), { status: "cancelled" });
    cancellationBatch.set(doc(db, "bookingLifecycleAudit/lifecycle-cancel"), cancelledAudit);
    await assertSucceeds(cancellationBatch.commit());
    await assertFails(getDoc(doc(ownerDb(), "bookingLifecycleAudit/lifecycle-complete")));
    await assertFails(setDoc(doc(managerDb(), "bookingLifecycleAudit/lifecycle-mismatch"), {
      ...completedAudit,
      bookingId: "booking-lifecycle-cancel",
    }));
  });

  it("records cash collection changes in an immutable audit entry atomically with the booking", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "bookings/payment-audit-booking"), {
        ...validBooking(), paymentStatus: "unpaid",
      });
    });

    const db = managerDb();
    const batch = writeBatch(db);
    batch.update(doc(db, "bookings/payment-audit-booking"), {
      paymentStatus: "cash_collected",
    });
    batch.set(doc(db, "bookingPaymentAudit/payment-audit-valid"), {
      bookingId: "payment-audit-booking",
      previousStatus: "unpaid",
      newStatus: "cash_collected",
      changedAt: "2026-12-03T12:00:00.000Z",
      changedByUid: "manager-uid",
      changedByEmail: "manager@example.com",
    });
    await assertSucceeds(batch.commit());
    await assertFails(updateDoc(doc(managerDb(), "bookingPaymentAudit/payment-audit-valid"), {
      newStatus: "unpaid",
    }));

    await assertFails(setDoc(doc(managerDb(), "bookingPaymentAudit/payment-audit-forged"), {
      bookingId: "payment-audit-booking",
      previousStatus: "cash_collected",
      newStatus: "unpaid",
      changedAt: "2026-12-03T12:05:00.000Z",
      changedByUid: "manager-uid",
      changedByEmail: "manager@example.com",
    }));
  });

  it("enforces booking status lifecycle transitions and requires a complete assignment before starting", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "bookings/booking-terminal-guard"), {
        ...validBooking(), status: "completed",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-progress-guard"), {
        ...validBooking(), status: "in_progress",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-start-unassigned"), {
        ...validBooking(), status: "confirmed",
      });
      await setDoc(doc(context.firestore(), "bookings/booking-start-assigned"), {
        ...validBooking(), status: "confirmed",
      });
      await setDoc(doc(context.firestore(), "bookingOperations/booking-start-assigned"), {
        bookingId: "booking-start-assigned",
        assignedFleetVehicleId: "fleet-car-1",
        assignedVehicleModel: "Soueast S07",
        assignedVehiclePlate: "س ع د 1234",
        assignedDriverId: "driver-1",
        assignedDriverName: "Test Driver",
        assignmentStatus: "assigned",
        assignedByUid: "manager-uid",
        assignedByEmail: "manager@example.com",
        assignmentUpdatedAt: "2026-12-01T10:00:00.000Z",
      });
    });

    await assertFails(updateDoc(doc(managerDb(), "bookings/booking-terminal-guard"), {
      status: "confirmed",
    }));
    await assertFails(updateDoc(doc(managerDb(), "bookings/booking-progress-guard"), {
      status: "confirmed",
    }));
    await assertFails(updateDoc(doc(managerDb(), "bookings/booking-start-unassigned"), {
      status: "in_progress",
    }));
    await assertSucceeds(updateDoc(doc(managerDb(), "bookings/booking-start-assigned"), {
      status: "in_progress",
    }));
  });

  it("allows manager-only completion audit records and denies customer access", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "adminUsers/manager-uid"), managerProfile);
      await setDoc(doc(context.firestore(), "bookings/booking-completion-audit"), {
        ...validBooking(),
        status: "completed",
      });
    });
    const audit = {
      bookingId: "booking-completion-audit",
      completedAt: "2026-12-01T12:00:00.000Z",
      completedByUid: "manager-uid",
      completedByEmail: "manager@example.com",
    };
    await assertSucceeds(setDoc(doc(managerDb(), "bookingCompletionAudit/completion-booking-1"), audit));
    await assertFails(getDoc(doc(ownerDb(), "bookingCompletionAudit/completion-booking-1")));
  });

});

describe("Retired internal test collection", () => {
  it("denies reads and writes to the removed test collection", async () => {
    const anonymous = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonymous, "test/connection")));
    await assertFails(getDocs(collection(anonymous, "test")));
    await assertFails(setDoc(doc(ownerDb(), "test/connection"), { ok: true }));
  });
});

describe("Reminders worker health cursor", () => {
  it("lets an admin read the worker cursor and denies everyone else", async () => {
    const cursor = { lastSuccessfulBookingScanAt: "2026-12-19T12:00:00.000Z" };
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), "workerState/booking-scan-cursor"), cursor);
    });
    await assertSucceeds(getDoc(doc(verifiedAdminDb(), "workerState/booking-scan-cursor")));
    await assertFails(getDoc(doc(ownerDb(), "workerState/booking-scan-cursor")));
    await assertFails(getDoc(doc(otherDb(), "workerState/booking-scan-cursor")));
    await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), "workerState/booking-scan-cursor")));
    await assertFails(setDoc(doc(verifiedAdminDb(), "workerState/booking-scan-cursor"), cursor));
  });
});


describe("Customer directory read boundaries", () => {
  it("keeps customer account documents private while exposing only the separate directory projection", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "customers/customer-uid-1"), {
        displayName: "Customer One", phone: "+201000000000", email: "customer@example.com",
        preferences: { preferredCategory: "sedan_comfort", passengers: 2 },
        updatedAt: "2026-12-01T10:00:00.000Z",
      });
      await setDoc(doc(db, "customerDirectoryProfiles/customer-uid-1"), {
        displayName: "Customer One", phone: "+201000000000", email: "customer@example.com",
        updatedAt: "2026-12-01T10:00:00.000Z",
      });
      await setDoc(doc(db, "adminUsers/manager-uid"), {
        uid: "manager-uid", email: "manager@example.com", displayName: "Directory Reader",
        role: "manager", active: true, permissions: ["members.read"],
        createdAt: "2026-12-01T09:00:00.000Z", updatedAt: "2026-12-01T09:00:00.000Z",
      });
    });
    await assertFails(getDoc(doc(managerDb(), "customers/customer-uid-1")));
    await assertFails(getDocs(collection(managerDb(), "customers")));
    await assertSucceeds(getDoc(doc(managerDb(), "customerDirectoryProfiles/customer-uid-1")));
    await assertSucceeds(getDocs(collection(managerDb(), "customerDirectoryProfiles")));
    await assertSucceeds(getDoc(doc(ownerDb(), "customers/customer-uid-1")));
    await assertFails(getDoc(doc(otherDb(), "customers/customer-uid-1")));
  });

  it("restricts directory creation and updates to the matching customer and approved fields", async () => {
    const profile = {
      displayName: "Customer One", phone: "+201000000000", email: "customer@example.com",
      updatedAt: "2026-12-01T10:00:00.000Z",
    };
    await assertSucceeds(setDoc(doc(ownerWithEmailDb(), "customerDirectoryProfiles/customer-uid-1"), profile));
    await assertSucceeds(setDoc(doc(ownerDb(), "customerDirectoryProfiles/customer-uid-2"), {
      displayName: "Anonymous booking", updatedAt: "2026-12-01T10:00:00.000Z",
    }));
    await assertFails(setDoc(doc(otherDb(), "customerDirectoryProfiles/customer-uid-1"), profile));
    await assertFails(setDoc(doc(ownerWithEmailDb(), "customerDirectoryProfiles/customer-uid-1"), {
      ...profile, preferences: { preferredCategory: "sedan_comfort" },
    }));
  });
});
