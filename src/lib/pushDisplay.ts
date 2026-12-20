/**
 * One rule for showing a system notification, shared by every foreground
 * listener.
 *
 * The app already shows the message in its own inbox and, while it is on
 * screen, in a toast. A system notification on top of that is a duplicate the
 * customer has to dismiss. So a push that arrives while the app is visible is
 * handled in the app only, and the system notification appears when the app is
 * in the background.
 *
 * The admin push test is the exception: its whole purpose is to prove that this
 * device displays a notification, so it is always shown and acknowledged.
 */
export interface PushDisplayState {
  type?: string;
  visibilityState: DocumentVisibilityState;
}

export const PUSH_TEST_TYPE = 'push_test';

export function shouldDisplaySystemNotification(state: PushDisplayState): boolean {
  if (state.type === PUSH_TEST_TYPE) return true;
  return state.visibilityState !== 'visible';
}
