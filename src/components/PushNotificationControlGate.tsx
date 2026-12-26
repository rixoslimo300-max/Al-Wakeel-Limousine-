import React from 'react';
import { useNotifications } from '../contexts/NotificationContext';

const LazyPushNotificationControl = React.lazy(() =>
  import('./PushNotificationControlUI').then((mod) => ({
    default: mod.PushNotificationControl,
  }))
);

interface PushNotificationControlGateProps {
  suppressOnboarding?: boolean;
}

/**
 * Push onboarding is only relevant to a signed-in, non-anonymous customer.
 * Keep its UI and icon code out of the initial guest bundle, which is the
 * normal entry path for visitors arriving to compare services or book.
 */
export const PushNotificationControlGate: React.FC<PushNotificationControlGateProps> = ({
  suppressOnboarding = false,
}) => {
  const { user } = useNotifications();

  if (!user || user.isAnonymous) return null;

  return (
    <React.Suspense fallback={null}>
      <LazyPushNotificationControl
        onboardingOnly
        suppressOnboarding={suppressOnboarding}
      />
    </React.Suspense>
  );
};
