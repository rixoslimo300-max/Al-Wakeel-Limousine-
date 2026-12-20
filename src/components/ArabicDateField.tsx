import React, { useEffect, useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import { formatArabicLongDate } from '../lib/whatsappBooking';

interface ArabicDateFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  label: string;
  hintId?: string;
  autoFocus?: boolean;
  onBlur?: (event: React.FocusEvent<HTMLSelectElement>) => void;
  className?: string;
  /** What the helper line says before a date is picked. */
  emptyHint?: string;
  /** A date the customer may not pick before, as `YYYY-MM-DD`. */
  min?: string;
}

const MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const pad = (value: number) => String(value).padStart(2, '0');

const splitDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return { day: '', month: '', year: '' };
  return { day: String(Number(match[3])), month: match[2], year: match[1] };
};

const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

/**
 * A date control that never opens a native picker and never prints mm/dd/yyyy:
 * a day, a month in Arabic and a year, with the result written underneath in
 * Arabic. The stored value stays the `YYYY-MM-DD` the booking already uses.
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
  emptyHint,
  min,
}) => {
  const parsed = splitDate(value);
  const [day, setDay] = useState(parsed.day);
  const [month, setMonth] = useState(parsed.month);
  const [year, setYear] = useState(parsed.year);

  useEffect(() => {
    const next = splitDate(value);
    setDay(next.day);
    setMonth(next.month);
    setYear(next.year);
  }, [value]);

  const today = new Date();
  const todayParts = {
    day: today.getDate(),
    month: pad(today.getMonth() + 1),
    year: String(today.getFullYear()),
  };
  const floor = splitDate(min || `${todayParts.year}-${todayParts.month}-${todayParts.day}`);

  const years = useMemo(() => {
    const first = Number(floor.year) || today.getFullYear();
    const list: string[] = [];
    for (let index = 0; index < 3; index += 1) list.push(String(first + index));
    if (year && !list.includes(year)) list.unshift(year);
    return list;
  }, [floor.year, year]);

  const monthOptions = useMemo(() => {
    // A month already behind us in the earliest allowed year cannot be picked.
    if (year && year === floor.year) {
      return MONTHS_AR.map((name, index) => ({ value: pad(index + 1), name })).filter(
        (option) => option.value >= floor.month
      );
    }
    return MONTHS_AR.map((name, index) => ({ value: pad(index + 1), name }));
  }, [year, floor.year, floor.month]);

  const dayCount = useMemo(() => {
    if (!year || !month) return 31;
    const total = daysInMonth(Number(year), Number(month));
    if (year === floor.year && month === floor.month) {
      return Math.max(1, total - (Number(floor.day) - 1));
    }
    return total;
  }, [year, month, floor.year, floor.month, floor.day]);

  const dayOptions = useMemo(() => {
    const firstDay = year === floor.year && month === floor.month ? Number(floor.day) : 1;
    return Array.from({ length: dayCount }, (_, index) => String(firstDay + index));
  }, [dayCount, year, month, floor.year, floor.month, floor.day]);

  const selectClass = `min-h-[48px] w-full rounded-xl border bg-[#101010] px-2 text-sm text-white focus:outline-none ${
    invalid ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
  }`;

  const update = (nextDay: string, nextMonth: string, nextYear: string) => {
    setDay(nextDay);
    setMonth(nextMonth);
    setYear(nextYear);
    if (!nextDay || !nextMonth || !nextYear) {
      onChange('');
      return;
    }
    const total = daysInMonth(Number(nextYear), Number(nextMonth));
    const safeDay = Math.min(Number(nextDay), total);
    setDay(String(safeDay));
    onChange(`${nextYear}-${nextMonth}-${pad(safeDay)}`);
  };

  return (
    <div className={className}>
      <label htmlFor={`${id}-day`} className="mb-1.5 block font-label text-[#DFC89B]">
        {label}
      </label>
      <div className="grid grid-cols-[1fr_1fr_1fr_44px] gap-2" dir="rtl">
        <div className="relative">
          <Calendar
            className="pointer-events-none absolute right-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#C9A96B]"
            aria-hidden="true"
          />
          <select
            id={`${id}-day`}
            aria-label="اليوم"
            autoFocus={autoFocus}
            value={day}
            onChange={(event) => update(event.target.value, month, year)}
            onBlur={(event) => onBlur?.(event)}
            className={`${selectClass} pr-8`}
          >
            <option value="">يوم</option>
            {dayOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
        <select
          id={`${id}-month`}
          aria-label="الشهر"
          value={month}
          onChange={(event) => update(day, event.target.value, year)}
          onBlur={(event) => onBlur?.(event)}
          className={selectClass}
        >
          <option value="">شهر</option>
          {monthOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.name}
            </option>
          ))}
        </select>
        <select
          id={`${id}-year`}
          aria-label="السنة"
          value={year}
          onChange={(event) => update(day, month, event.target.value)}
          onBlur={(event) => onBlur?.(event)}
          className={selectClass}
        >
          <option value="">سنة</option>
          {years.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {/* The picker itself: a real date input laid over the icon, so a tap
            opens the device calendar while the value stays `YYYY-MM-DD`. */}
        <div className="relative">
          <span
            aria-hidden="true"
            className={`flex min-h-[48px] w-full items-center justify-center rounded-xl border bg-[#101010] text-[#C9A96B] ${
              invalid ? 'border-red-400' : 'border-[#C9A96B]/30'
            }`}
          >
            <Calendar className="h-4 w-4" />
          </span>
          <input
            id={`${id}-picker`}
            type="date"
            aria-label="اختر التاريخ من التقويم"
            value={value}
            min={min}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>
      </div>
      <p id={hintId} role="status" aria-live="polite" className="mt-1.5 text-xs leading-relaxed text-[#DFC89B]">
        {value ? formatArabicLongDate(value) : emptyHint || 'اختر اليوم والشهر والسنة'}
      </p>
      {/* The real value the form submits, kept for anything reading the field by id. */}
      <input id={id} type="hidden" value={value} readOnly />
    </div>
  );
};
