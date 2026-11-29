export type CatalogSliceKey = 'services' | 'vehicles' | 'pricing';

export interface CatalogSyncState {
  initialPending: Record<CatalogSliceKey, boolean>;
  refreshing: Record<CatalogSliceKey, boolean>;
  isLoading: boolean;
  isRefreshing: boolean;
  lastSyncedAt: number | null;
}

export interface CatalogSliceTracker {
  hasReceivedSnapshot: Record<CatalogSliceKey, boolean>;
  lastFromCache: Record<CatalogSliceKey, boolean>;
}

export interface SnapshotTransitionInput {
  fromCache: boolean;
  docChangesCount: number;
}

export interface SnapshotTransitionResult {
  nextInitialPending: boolean;
  shouldTriggerRefresh: boolean;
}

export const CATALOG_REFRESH_DISPLAY_MS = 1200;
export const CATALOG_INITIAL_SYNC_TIMEOUT_MS = 4500;

export function createInitialCatalogSyncState(): CatalogSyncState {
  return {
    initialPending: {
      services: true,
      vehicles: true,
      pricing: true,
    },
    refreshing: {
      services: false,
      vehicles: false,
      pricing: false,
    },
    isLoading: true,
    isRefreshing: false,
    lastSyncedAt: null,
  };
}

export function createCatalogSliceTracker(): CatalogSliceTracker {
  return {
    hasReceivedSnapshot: {
      services: false,
      vehicles: false,
      pricing: false,
    },
    lastFromCache: {
      services: false,
      vehicles: false,
      pricing: false,
    },
  };
}

export function deriveCatalogSyncFlags(
  initialPending: Record<CatalogSliceKey, boolean>,
  refreshing: Record<CatalogSliceKey, boolean>
): { isLoading: boolean; isRefreshing: boolean } {
  return {
    isLoading: initialPending.services || initialPending.vehicles || initialPending.pricing,
    isRefreshing: refreshing.services || refreshing.vehicles || refreshing.pricing,
  };
}

/**
 * Evaluates a Firestore onSnapshot callback for a catalog collection slice.
 * - First snapshot from server (`fromCache === false`) completes initial loading without triggering an active-session refresh flash.
 * - First snapshot from IndexedDB cache (`fromCache === true`) keeps `initialPending` active while waiting for server confirmation.
 * - Any subsequent snapshot with document changes (or after server confirmation) triggers an active-session `refreshing` state.
 */
export function evaluateCatalogSnapshotTransition(
  tracker: CatalogSliceTracker,
  slice: CatalogSliceKey,
  snapshotMeta: SnapshotTransitionInput
): SnapshotTransitionResult {
  const wasHydrated = tracker.hasReceivedSnapshot[slice];
  const wasFromCache = tracker.lastFromCache[slice];

  tracker.hasReceivedSnapshot[slice] = true;
  tracker.lastFromCache[slice] = snapshotMeta.fromCache;

  if (!wasHydrated) {
    return {
      nextInitialPending: snapshotMeta.fromCache,
      shouldTriggerRefresh: false,
    };
  }

  const isMetadataOnlyCacheSync =
    wasFromCache && !snapshotMeta.fromCache && snapshotMeta.docChangesCount === 0;

  return {
    nextInitialPending: false,
    shouldTriggerRefresh: !isMetadataOnlyCacheSync && snapshotMeta.docChangesCount > 0,
  };
}
