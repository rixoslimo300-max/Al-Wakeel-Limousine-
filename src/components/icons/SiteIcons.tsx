import React from 'react';

/**
 * Al Wakeel's own icon family — drawn for this site, not taken from a library.
 *
 * Rules every glyph follows:
 *  - 24 × 24 grid, 1.7 stroke on that grid, round caps and joins, no fills
 *    except a single accent dot where a glyph needs one.
 *  - `currentColor`, so a glyph takes the gold it is placed in (`#C9A96B`) or
 *    the lighter gold (`#DFC89B`) without a second component.
 *  - Decorative only: `aria-hidden`, no title, no focus stop. The Arabic text
 *    next to it carries the meaning, so nothing here is announced twice.
 *  - No intrinsic size: callers set it with classes (`h-4 w-4`, `h-[1em] w-[1em]`),
 *    and the `size` prop only supplies a fallback for a bare use.
 */

export interface SiteIconProps extends Omit<React.SVGProps<SVGSVGElement>, 'children'> {
  /** Fallback square size in px when no width/height class is given. */
  size?: number;
}

const Glyph: React.FC<SiteIconProps & { children: React.ReactNode }> = ({
  size = 24,
  strokeWidth = 1.7,
  children,
  ...rest
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

/** A passenger seated in the car: head, shoulders, seat line. */
export const PassengerIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <circle cx="12" cy="7.4" r="2.6" />
    <path d="M6.9 18.4c0-2.9 2.3-5.2 5.1-5.2s5.1 2.3 5.1 5.2" />
    <path d="M6.4 21.4h11.2" />
  </Glyph>
);

/** A travel suitcase with its pull handle and one strap. */
export const LuggageIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <rect x="4.6" y="7.4" width="14.8" height="13.2" rx="2.6" />
    <path d="M9.4 7.4V5.6a1.9 1.9 0 0 1 1.9-1.9h1.4a1.9 1.9 0 0 1 1.9 1.9v1.8" />
    <path d="M4.6 12.8h14.8" />
  </Glyph>
);

/** A map pin standing on the ground line: the trip's pickup and drop-off. */
export const PlacePinIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <path d="M12 2.9c-3.5 0-6.3 2.8-6.3 6.2 0 4.5 6.3 11 6.3 11s6.3-6.5 6.3-11c0-3.4-2.8-6.2-6.3-6.2Z" />
    <circle cx="12" cy="9.1" r="2.2" />
    <path d="M8.7 22.4h6.6" />
  </Glyph>
);

/** The trip date: calendar frame with one marked day. */
export const TripDateIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <rect x="3.6" y="5.6" width="16.8" height="14.8" rx="2.8" />
    <path d="M8.4 3.4v4.2M15.6 3.4v4.2" />
    <path d="M3.6 10.6h16.8" />
    <circle cx="12" cy="15.7" r="1.15" fill="currentColor" stroke="none" />
  </Glyph>
);

/** The trip time: dial with a hand to the quarter hour. */
export const TripTimeIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <circle cx="12" cy="12" r="8.4" />
    <path d="M12 7.2v5.1h3.9" />
    <circle cx="12" cy="12" r="0.95" fill="currentColor" stroke="none" />
  </Glyph>
);

/** Phone: the handset, for the customer's own number. */
export const PhoneIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <path d="M7.6 3.8h2.5l1.4 3.9-1.9 1.3a11.5 11.5 0 0 0 5.4 5.4l1.3-1.9 3.9 1.4v2.5a2 2 0 0 1-2.2 2A16.4 16.4 0 0 1 5.6 6a2 2 0 0 1 2-2.2Z" />
  </Glyph>
);

/** There and back: the return-trip route. */
export const RoundTripIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <path d="M4.8 9.5h13.6l-3.3-3.3" />
    <path d="M19.2 14.5H5.6l3.3 3.3" />
  </Glyph>
);

/** The flight behind an airport pickup. */
export const FlightIcon: React.FC<SiteIconProps> = (props) => (
  <Glyph {...props}>
    <path d="M12 2.7c1.1 0 1.9 1.3 1.9 2.9v4.5l6.4 3.6v1.7l-6.4-1.7v3.5l2.2 1.7v1.2L12 19l-4.1 1.1v-1.2l2.2-1.7v-3.5L3.7 15.4v-1.7l6.4-3.6V5.6c0-1.6.8-2.9 1.9-2.9Z" />
  </Glyph>
);
