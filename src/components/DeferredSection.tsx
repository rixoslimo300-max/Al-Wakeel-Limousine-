import React, { useEffect, useRef, useState } from 'react';

interface DeferredSectionProps {
  children: React.ReactNode;
  placeholderMinHeight: number;
}

/** Mount a section shortly before it enters the viewport. */
export function DeferredSection({ children, placeholderMinHeight }: DeferredSectionProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [shouldMount, setShouldMount] = useState(false);

  useEffect(() => {
    if (shouldMount) return;
    const host = hostRef.current;
    if (!host || typeof IntersectionObserver === 'undefined') {
      setShouldMount(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setShouldMount(true);
        observer.disconnect();
      }
    }, { rootMargin: '700px 0px' });

    observer.observe(host);
    return () => observer.disconnect();
  }, [shouldMount]);

  return (
    <div
      ref={hostRef}
      aria-busy={!shouldMount}
      style={shouldMount ? undefined : { minHeight: placeholderMinHeight }}
    >
      {shouldMount ? children : null}
    </div>
  );
}
