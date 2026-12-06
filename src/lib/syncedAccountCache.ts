// Small, storage-free account sync state shared by the notification layer.
// Keeping this separate lets the app clear session state without loading Firestore.
const syncedAccountUids = new Set<string>();

export function hasSyncedAccount(uid: string): boolean {
  return syncedAccountUids.has(uid);
}

export function markAccountSynced(uid: string): void {
  syncedAccountUids.add(uid);
}

export function clearSyncedAccountCache(): void {
  syncedAccountUids.clear();
}
