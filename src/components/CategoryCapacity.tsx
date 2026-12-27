import React from 'react';
import type { CategoryCapacityDisplayAr } from '../data/serviceCategoriesContent';
import { LuggageIcon, PassengerIcon } from './icons/SiteIcons';

export const CAPACITY_DISTRIBUTION_NOTE_AR =
  'السعة بتتوزّع بين الركاب والحقائب، قولّنا العددين قبل الحجز.';

export function capacityInlineTextAr(display: CategoryCapacityDisplayAr): string {
  if (display.kind === 'single') return display.lineAr;
  return display.rows.map((row) => `${row.passengersAr} ← ${row.luggageAr}`).join(' · ');
}

interface CategoryCapacityProps {
  display: CategoryCapacityDisplayAr;
  /** card: home-page category card · panel: category page box · rows: table cell · inline: one line */
  variant?: 'card' | 'panel' | 'rows' | 'inline';
  showNote?: boolean;
  className?: string;
}

/**
 * One shape for luggage capacity everywhere a customer compares categories.
 * The numbers come from the approved capacity matrix in bookingEngine.ts, never from this component.
 */
export const CategoryCapacity: React.FC<CategoryCapacityProps> = ({
  display,
  variant = 'card',
  showNote,
  className = '',
}) => {
  if (variant === 'inline') {
    return <span className={`tabular-nums ${className}`}>{capacityInlineTextAr(display)}</span>;
  }

  const isRows = variant === 'rows';
  // The comparison table puts one pair of glyphs in its column heading and
  // leaves the rows as plain numbers; cards and panels carry them per row.
  // #DFC89B on the near-black card body, full gold on the lighter panel.
  const iconTone = variant === 'panel' ? 'text-[#C9A96B]' : 'text-[#DFC89B]';
  const withNote = showNote ?? !isRows;
  const rows = display.kind === 'combinations' ? display.rows : null;

  return (
    <div className={`text-right ${className}`}>
      {!isRows && <p className="font-label text-[#C9A96B]">السعة</p>}

      {rows ? (
        <ul
          className={`${isRows ? '' : 'mt-1.5 border-y '}divide-y divide-[#C9A96B]/15 border-[#C9A96B]/15`}
        >
          {rows.map((row) => (
            <li
              key={`${row.passengersAr}-${row.luggageAr}`}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 py-1.5 font-body tabular-nums"
            >
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[#F6F5F1]">
                {!isRows && <PassengerIcon className={`h-[18px] w-[18px] shrink-0 ${iconTone}`} />}
                <span className="min-w-0">{row.passengersAr}</span>
              </span>
              <span className="text-[#C9A96B]" aria-hidden="true">
                ←
              </span>
              <span className="flex min-w-0 items-center gap-1.5 text-[#DFC89B]">
                {!isRows && <LuggageIcon className={`h-[18px] w-[18px] shrink-0 ${iconTone}`} />}
                <span className="min-w-0">{row.luggageAr}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p
          className={`${isRows ? '' : 'mt-1.5 '}flex items-center gap-1.5 font-body font-semibold text-[#F6F5F1] tabular-nums`}
        >
          {!isRows && <PassengerIcon className={`h-[18px] w-[18px] shrink-0 ${iconTone}`} />}
          {!isRows && <LuggageIcon className={`h-[18px] w-[18px] shrink-0 ${iconTone}`} />}
          {display.kind === 'single' ? display.lineAr : null}
        </p>
      )}

      {rows && withNote && (
        <p className="mt-2 font-label leading-relaxed text-[#9A9A96]">
          {CAPACITY_DISTRIBUTION_NOTE_AR}
        </p>
      )}
    </div>
  );
};
