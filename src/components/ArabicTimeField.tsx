import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { compose24HourTime, formatSpokenTime, splitTimeInto12Hour } from '../lib/whatsappBooking';

interface ArabicTimeFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  label: string;
  hintId?: string;
  autoFocus?: boolean;
  onBlur?: () => void;
  className?: string;
}

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));

/**
 * A 12-hour time control that never shows English AM/PM and never opens a
 * native picker: an hour, a minute and a صباحاً/مساءً choice, with the result
 * written underneath in Arabic. The stored value stays the 24-hour `HH:MM`
 * the pricing and the WhatsApp message already use.
 */
export const ArabicTimeField: React.FC<ArabicTimeFieldProps> = ({
  id,
  value,
  onChange,
  invalid = false,
  label,
  hintId,
  autoFocus = false,
  onBlur,
  className = '',
}) => {
  const parsed = splitTimeInto12Hour(value);
  const [hour, setHour] = useState(parsed.hour);
  const [minute, setMinute] = useState(parsed.minute);
  const [period, setPeriod] = useState<'am' | 'pm'>(parsed.period);

  // The parts live here so picking an hour before a minute does not clear it.
  useEffect(() => {
    const next = splitTimeInto12Hour(value);
    setHour(next.hour);
    setMinute(next.minute);
    setPeriod(next.period);
  }, [value]);
  const selectClass = `min-h-[48px] w-full rounded-xl border bg-[#101010] px-2 text-sm text-white focus:outline-none ${
    invalid ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
  }`;

  const update = (nextHour: string, nextMinute: string, nextPeriod: 'am' | 'pm') => {
    setHour(nextHour);
    setMinute(nextMinute);
    setPeriod(nextPeriod);
    if (!nextHour || !nextMinute) {
      onChange('');
      return;
    }
    onChange(compose24HourTime(nextHour, nextMinute, nextPeriod));
  };

  return (
    <div className={className}>
      <label htmlFor={`${id}-hour`} className="mb-1.5 block font-label text-[#DFC89B]">
        {label}
      </label>
      <div className="relative">
        <Clock className="pointer-events-none absolute right-3.5 top-4 z-10 w-4 h-4 text-[#C9A96B]" aria-hidden="true" />
        <div className="grid grid-cols-3 gap-2 pr-9" dir="rtl">
          <select
            id={`${id}-hour`}
            aria-label="الساعة"
            autoFocus={autoFocus}
            value={hour}
            onChange={(event) => update(event.target.value, minute, period)}
            onBlur={onBlur}
            className={selectClass}
          >
            <option value="">—</option>
            {HOURS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <select
            id={`${id}-minute`}
            aria-label="الدقيقة"
            value={minute}
            onChange={(event) => update(hour, event.target.value, period)}
            onBlur={onBlur}
            className={selectClass}
          >
            <option value="">—</option>
            {MINUTES.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <select
            id={`${id}-period`}
            aria-label="الفترة"
            value={period}
            onChange={(event) => update(hour, minute, event.target.value as 'am' | 'pm')}
            onBlur={onBlur}
            className={selectClass}
          >
            <option value="am">صباحاً</option>
            <option value="pm">مساءً</option>
          </select>
        </div>
      </div>
      <p id={hintId} role="status" aria-live="polite" className="mt-1.5 text-xs leading-relaxed text-[#DFC89B]">
        {formatSpokenTime(value)}
      </p>
      {/* The real value the form submits, kept for anything reading the field by id. */}
      <input id={id} type="hidden" value={value} readOnly />
    </div>
  );
};
