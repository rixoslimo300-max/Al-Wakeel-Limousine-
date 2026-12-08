import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createCatalogSliceTracker,
  createInitialCatalogSyncState,
  deriveCatalogSyncFlags,
  evaluateCatalogSnapshotTransition,
} from "../src/lib/catalogSync.ts";
import { resolveCustomerPricingRules, getPricingAuthorityMessage } from "../src/lib/catalogAuthority.ts";
import type { PricingRule } from "../src/types.ts";

describe("catalogSync real-time Firestore state transitions", () => {
  it("starts with initial loading active across services, vehicles, and pricing", () => {
    const initial = createInitialCatalogSyncState();
    assert.equal(initial.isLoading, true);
    assert.equal(initial.isRefreshing, false);
    assert.deepEqual(initial.initialPending, {
      services: true,
      vehicles: true,
      pricing: true,
    });
  });

  it("clears initial loading when first server snapshot arrives without triggering active refresh", () => {
    const tracker = createCatalogSliceTracker();
    const res = evaluateCatalogSnapshotTransition(tracker, "pricing", {
      fromCache: false,
      docChangesCount: 3,
    });

    assert.equal(res.nextInitialPending, false);
    assert.equal(res.shouldTriggerRefresh, false);
  });

  it("keeps loading pending when first snapshot is cached, then settles cleanly if server has no diff", () => {
    const tracker = createCatalogSliceTracker();

    const first = evaluateCatalogSnapshotTransition(tracker, "services", {
      fromCache: true,
      docChangesCount: 2,
    });
    assert.equal(first.nextInitialPending, true);
    assert.equal(first.shouldTriggerRefresh, false);

    const serverConfirm = evaluateCatalogSnapshotTransition(tracker, "services", {
      fromCache: false,
      docChangesCount: 0,
    });
    assert.equal(serverConfirm.nextInitialPending, false);
    assert.equal(serverConfirm.shouldTriggerRefresh, false);
  });

  it("triggers active-session refreshing when a real-time Firestore update arrives after initial load", () => {
    const tracker = createCatalogSliceTracker();

    evaluateCatalogSnapshotTransition(tracker, "vehicles", {
      fromCache: false,
      docChangesCount: 4,
    });

    const liveUpdate = evaluateCatalogSnapshotTransition(tracker, "vehicles", {
      fromCache: false,
      docChangesCount: 1,
    });
    assert.equal(liveUpdate.nextInitialPending, false);
    assert.equal(liveUpdate.shouldTriggerRefresh, true);
  });

  it("triggers active-session refreshing when server snapshot differs from initial local cache", () => {
    const tracker = createCatalogSliceTracker();

    evaluateCatalogSnapshotTransition(tracker, "pricing", {
      fromCache: true,
      docChangesCount: 3,
    });

    const serverDelta = evaluateCatalogSnapshotTransition(tracker, "pricing", {
      fromCache: false,
      docChangesCount: 1,
    });
    assert.equal(serverDelta.nextInitialPending, false);
    assert.equal(serverDelta.shouldTriggerRefresh, true);

    const flags = deriveCatalogSyncFlags(
      { services: false, vehicles: false, pricing: false },
      { services: false, vehicles: false, pricing: true }
    );
    assert.equal(flags.isLoading, false);
    assert.equal(flags.isRefreshing, true);
  });
});


describe("customer pricing authority", () => {
  const fallback = [{ id: "approved-fallback" }] as unknown as PricingRule[];
  const cachedOrUnverified = [{ id: "cached-admin-fare" }] as unknown as PricingRule[];
  const serverRules = [{ id: "server-confirmed-fare" }] as unknown as PricingRule[];

  it("never promotes cached or unverified operator fares to customer-facing prices", () => {
    assert.deepEqual(
      resolveCustomerPricingRules("verifying", cachedOrUnverified, fallback),
      fallback,
    );
    assert.deepEqual(
      resolveCustomerPricingRules("fallback", cachedOrUnverified, fallback),
      fallback,
    );
  });

  it("uses operator pricing only after a server-confirmed snapshot", () => {
    assert.deepEqual(
      resolveCustomerPricingRules("server", serverRules, fallback),
      serverRules,
    );
  });

  it("falls back to the approved code catalog when the confirmed server catalog is empty", () => {
    assert.deepEqual(resolveCustomerPricingRules("server", [], fallback), fallback);
  });

  it("explains verification and fallback states without inventing a cache expiry", () => {
    assert.match(getPricingAuthorityMessage("verifying") || "", /جارٍ التحقق/);
    assert.match(getPricingAuthorityMessage("fallback") || "", /التسعيرة الأساسية المعتمدة/);
    assert.equal(getPricingAuthorityMessage("server"), null);
  });
});
