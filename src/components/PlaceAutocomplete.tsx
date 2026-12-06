import React, { useEffect, useRef, useState } from 'react';
import { PricingRule } from '../types';
import {
  formatPlaceSelectionLabel,
  inferEgyptianCityLabel,
  PlaceSearchFeature,
  searchPlaces,
} from '../lib/placeSearch';

export interface PlaceAutocompleteProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onCityChange?: (city: string) => void;
  resolvedCity?: string;
  pricingRules: PricingRule[];
  placeholder: string;
  className: string;
  autoComplete?: string;
  autoFocus?: boolean;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
}

export const PlaceAutocomplete: React.FC<PlaceAutocompleteProps> = ({
  id,
  value,
  onChange,
  onCityChange,
  resolvedCity = '',
  pricingRules,
  placeholder,
  className,
  autoComplete = 'street-address',
  autoFocus = false,
  onKeyDown,
  onBlur,
}) => {
  const [query, setQuery] = useState('');
  const [features, setFeatures] = useState<PlaceSearchFeature[]>([]);
  const [attribution, setAttribution] = useState('© OpenStreetMap contributors · Photon');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('تعذر البحث الآن. يمكنك اعتماد النص الذي كتبته يدويًا.');
  const requestSequence = useRef(0);
  const lastInputValue = useRef(value);

  useEffect(() => {
    if (value !== lastInputValue.current) {
      lastInputValue.current = value;
      setQuery('');
      setFeatures([]);
      setStatus('idle');
    }
  }, [value]);

  useEffect(() => {
    const cleanQuery = query.trim();
    if (cleanQuery.length < 3) {
      setFeatures([]);
      setStatus('idle');
      return;
    }

    const sequence = ++requestSequence.current;
    const controller = new AbortController();
    setStatus('loading');

    const timeoutId = window.setTimeout(async () => {
      try {
        const result = await searchPlaces(cleanQuery, { signal: controller.signal });
        if (sequence !== requestSequence.current) return;
        setFeatures(result.features.slice(0, 6));
        setAttribution(result.attribution);
        setStatus(result.features.length > 0 ? 'ready' : 'empty');
      } catch (error) {
        if (controller.signal.aborted || sequence !== requestSequence.current) return;
        setFeatures([]);
        setErrorMessage(
          error instanceof Error ? error.message : 'تعذر البحث الآن. يمكنك اعتماد النص الذي كتبته يدويًا.'
        );
        setStatus('error');
      }
    }, 450);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [query]);

  const chooseFeature = (feature: PlaceSearchFeature) => {
    const label = formatPlaceSelectionLabel(feature, pricingRules);
    lastInputValue.current = label;
    onChange(label);
    onCityChange?.(inferEgyptianCityLabel(feature));
    setQuery('');
    setFeatures([]);
    setStatus('idle');
  };

  const confirmManualValue = () => {
    const manualValue = query.trim();
    if (!manualValue) return;
    lastInputValue.current = manualValue;
    onChange(manualValue);
    setQuery('');
    setFeatures([]);
    setStatus('idle');
  };

  const showPanel = query.trim().length >= 3 && status !== 'idle';

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        required
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showPanel && (status === 'ready' || status === 'loading' || status === 'empty')}
        aria-controls={`${id}-suggestions`}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          const nextValue = event.target.value;
          lastInputValue.current = nextValue;
          onChange(nextValue);
          onCityChange?.('');
          setQuery(nextValue);
        }}
        className={className}
      />

      {value.trim() && (
        <p className={`mt-1.5 text-[10px] ${resolvedCity ? 'text-emerald-300/90' : 'text-[#B7B7B7]/80'}`}>
          {resolvedCity ? `تم تحديد المدينة تلقائيًا: ${resolvedCity}` : 'اختر العنوان من نتائج البحث لتحديد المدينة بدقة'}
        </p>
      )}

      {showPanel && (
        <div
          id={`${id}-suggestions`}
          role="listbox"
          className="absolute z-50 top-full mt-2 w-full max-h-64 overflow-y-auto rounded-xl border border-[#C9A96B]/35 bg-[#171717] shadow-2xl shadow-black/40"
        >
          {status === 'loading' && (
            <p className="px-3 py-3 text-xs text-[#B7B7B7]" role="status">
              جاري البحث عن العنوان...
            </p>
          )}

          {status === 'empty' && (
            <p className="px-3 py-3 text-xs text-[#B7B7B7]">
              لم نعثر على اقتراح مطابق. يمكنك اعتماد النص الذي كتبته يدويًا.
            </p>
          )}

          {status === 'error' && (
            <p className="px-3 py-3 text-xs text-amber-200">
              {errorMessage}
            </p>
          )}

          {status === 'ready' &&
            features.map((feature) => (
              <button
                key={feature.id}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseFeature(feature)}
                className="block w-full border-b border-white/5 px-3 py-3 text-right transition-colors hover:bg-white/5 focus:bg-white/5 focus:outline-none"
              >
                <span className="block text-sm font-semibold text-white">{feature.name}</span>
                {feature.address && (
                  <span className="mt-1 block text-[11px] leading-5 text-[#B7B7B7]">
                    {feature.address}
                  </span>
                )}
              </button>
            ))}

          {status !== 'loading' && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={confirmManualValue}
              className="w-full px-3 py-3 text-right text-xs font-semibold text-[#E6C98E] hover:bg-white/5"
            >
              استخدام العنوان المكتوب كما هو
            </button>
          )}

          {attribution && (
            <p className="px-3 pb-2 text-[10px] text-[#B7B7B7]/70">{attribution}</p>
          )}
        </div>
      )}
    </div>
  );
};
