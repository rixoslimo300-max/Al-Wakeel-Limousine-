import React from 'react';
import { TripDateIcon } from './icons/SiteIcons';
import { formatArabicLongDate } from '../lib/whatsappBooking';

interface ArabicDateFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  label: string;
  hintId?: string;
  autoFocus?: boolean;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  className?: string;
  /** What the helper line says before a date is picked. */
  emptyHint?: string;
  /** A date the customer may not pick before, as `YYYY-MM-DD`. */
  min?: string;
}

/**
 * One date box, and the calendar is the only way in.
 *
 * The field shows the chosen day in Arabic («الأربعاء 23 ديسمبر 2026») and a
 * real `input type="date"` sits invisibly on top of it, so a tap opens the
 * device calendar. The stored value stays the `YYYY-MM-DD` the booking, the
 * review and the WhatsApp message already use.
 */
export const ArabicDateField: React.FC<ArabicDateFieldProps> = ({
  id,
  value,
  onChange,
  invalid = false,
  label,
  hintId,
  autoFocus = false,
  onBlur,
  className = '',
  emptyHint = 'اختر تاريخ الرحلة من التقويم',
  min,
}) => {
  const readable = value ? formatArabicLongDate(value) : '';
  const empty = !readable;

  return (
    <div className={className}>
      <label htmlFor={`${id}-picker`} className="mb-1.5 block font-label text-[#DFC89B]">
        {label}
      </label>
      <div className="relative">
        <div
          aria-hidden="true"
          className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border bg-[#101010] px-3.5 text-sm ${
            invalid ? 'border-red-400' : 'border-[#C9A96B]/30'
          }`}
        >
          <span className={empty ? 'text-[#9A9A96]' : 'text-white'}>{empty ? 'يوم / شهر / سنة' : readable}</span>
          <TripDateIcon className="h-5 w-5 shrink-0 text-[#C9A96B]" />
        </div>
        <input
          id={`${id}-picker`}
          type="date"
          aria-label={`${label} — افتح التقويم`}
          aria-describedby={hintId}
          autoFocus={autoFocus}
          value={value}
          min={min}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          className="absolute inset-0 h-full w-full cursor-pointer rounded-xl opacity-0"
        />
      </div>
      <p id={hintId} role="status" aria-live="polite" className="mt-1.5 text-xs leading-relaxed text-[#9A9A96]">
        {empty ? emptyHint : ''}
      </p>
      {/* The real value the form submits, kept for anything reading the field by id. */}
      <input id={id} type="hidden" value={value} readOnly />
    </div>
  );
};
