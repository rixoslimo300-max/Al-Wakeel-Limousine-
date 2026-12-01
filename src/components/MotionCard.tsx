import React, { useEffect, useRef, useState } from 'react';

interface WrapperProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

export const CinematicSectionIntro: React.FC<WrapperProps> = ({
  children,
  className = '',
  delayMs = 0,
}) => (
  <div
    className={`aw-motion-reveal aw-motion-intro ${className}`}
    data-reveal="hidden"
    style={{ ['--reveal-delay' as string]: `${delayMs}ms` }}
  >
    {children}
  </div>
);

export const RevealBlock: React.FC<WrapperProps> = ({
  children,
  className = '',
  delayMs = 0,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(node);
        }
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0.08 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`aw-motion-reveal ${className}`}
      data-reveal={visible ? 'visible' : 'hidden'}
      style={{ ['--reveal-delay' as string]: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
};

interface CardProps extends WrapperProps {
  enableTilt?: boolean;
  onClick?: () => void;
}

export const LuxuryTiltCard: React.FC<CardProps> = ({
  children,
  className = '',
  enableTilt = false,
  onClick,
}) => {
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!enableTilt || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    event.currentTarget.style.setProperty('--tilt-x', `${(x - 0.5) * 5}deg`);
    event.currentTarget.style.setProperty('--tilt-y', `${(0.5 - y) * 5}deg`);
    event.currentTarget.style.setProperty('--mx', `${x * 100}%`);
    event.currentTarget.style.setProperty('--my', `${y * 100}%`);
  };

  const resetPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty('--tilt-x', '0deg');
    event.currentTarget.style.setProperty('--tilt-y', '0deg');
  };

  return (
    <div
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      className={`luxury-card-surface ${enableTilt ? 'luxury-card-tilt' : ''} ${className}`}
    >
      <span className="luxury-card-sheen" aria-hidden="true" />
      {children}
    </div>
  );
};
