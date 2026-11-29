import React from 'react';

interface WrapperProps { children: React.ReactNode; className?: string; delayMs?: number; }

// Static wrappers: no observers, timers, animation frames, or pointer-driven transforms.
export const CinematicSectionIntro: React.FC<WrapperProps> = ({ children, className = '' }) => (
  <div className={className}>{children}</div>
);

export const RevealBlock: React.FC<WrapperProps> = ({ children, className = '' }) => (
  <div className={className}>{children}</div>
);

interface CardProps extends WrapperProps { enableTilt?: boolean; onClick?: () => void; }
export const LuxuryTiltCard: React.FC<CardProps> = ({ children, className = '', onClick }) => (
  <div onClick={onClick} className={className}>{children}</div>
);
