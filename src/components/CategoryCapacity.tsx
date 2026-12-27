import React from 'react';
import type { CategoryCapacityDisplayAr } from '../data/serviceCategoriesContent';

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
              <span className="font-semibold text-[#F6F5F1]">{row.passengersAr}</span>
              <span className="text-[#C9A96B]" aria-hidden="true">
                ←
              </span>
              <span className="text-[#DFC89B]">{row.luggageAr}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p
          className={`${isRows ? '' : 'mt-1.5 '}font-body font-semibold text-[#F6F5F1] tabular-nums`}
        >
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
