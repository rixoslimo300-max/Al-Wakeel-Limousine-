import { useCallback, useEffect, useState } from 'react';
import {
  getInstallPrompt,
  isRunningInstalled,
  runInstallPrompt,
  subscribeToInstallPrompt,
} from '../lib/pwaInstallPrompt';

/**
 * Reads the install prompt captured for the whole page, so a button that mounts
 * late (the menu drawer) still opens the browser's own install dialog instead of
 * the written instructions.
 */
export function usePWAInstall() {
  const [isInstallable, setIsInstallable] = useState(() => getInstallPrompt() !== null);
  const [isInstalled, setIsInstalled] = useState(() => isRunningInstalled());
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsInstallable(getInstallPrompt() !== null);
      setIsInstalled(isRunningInstalled());
    };
    sync();

    const unsubscribe = subscribeToInstallPrompt(sync);

    const userAgent = navigator.userAgent.toLowerCase();
    setIsIOS(
      /iphone|ipad|ipod/.test(userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
    setIsAndroid(/android/.test(userAgent));

    let standaloneQuery: MediaQueryList | null = null;
    try {
      standaloneQuery = window.matchMedia ? window.matchMedia('(display-mode: standalone)') : null;
      standaloneQuery?.addEventListener?.('change', sync);
    } catch {
      standaloneQuery = null;
    }

    return () => {
      unsubscribe();
      try {
        standaloneQuery?.removeEventListener?.('change', sync);
      } catch {
        // Older browsers keep the listener; nothing to undo.
      }
    };
  }, []);

  const install = useCallback(() => runInstallPrompt(), []);

  return {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    install,
  };
}
