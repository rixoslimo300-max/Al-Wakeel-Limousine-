import React, { useEffect, useRef, useState } from 'react';
import { PricingRule } from '../types';
import { isAirportLocation } from '../lib/bookingEngine';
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
  onPlaceSelected?: (place: PlaceSearchFeature) => void;
  resolvedCity?: string;
  searchContextCity?: string;
  pricingRules: PricingRule[];
  placeholder: string;
  className: string;
  autoComplete?: string;
  autoFocus?: boolean;
  excludeAirports?: boolean;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
}

export const PlaceAutocomplete: React.FC<PlaceAutocompleteProps> = ({
  id,
  value,
  onChange,
  onCityChange,
  onPlaceSelected,
  resolvedCity = '',
  searchContextCity = '',
  pricingRules,
  placeholder,
  className,
  autoComplete = 'street-address',
  autoFocus = false,
  excludeAirports = false,
  onKeyDown,
  onBlur,
}) => {
  const [query, setQuery] = useState('');
  const [features, setFeatures] = useState<PlaceSearchFeature[]>([]);
  const [attribution, setAttribution] = useState('© OpenStreetMap contributors · Photon');
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [activeIndex, setActiveIndex] = useState(0);
  const [searchMode, setSearchMode] = useState<'standard' | 'expanded' | 'gazetteer'>('standard');
  const [manualConfirmed, setManualConfirmed] = useState(false);
  const [airportBlocked, setAirportBlocked] = useState(false);
  const [clarificationQuestion, setClarificationQuestion] = useState('');
  const [errorMessage, setErrorMessage] = useState('تعذر البحث الآن. يمكنك اعتماد النص الذي كتبته يدويًا.');
  const requestSequence = useRef(0);
  const lastInputValue = useRef(value);

  useEffect(() => {
    if (value !== lastInputValue.current) {
      lastInputValue.current = value;
      setQuery('');
      setFeatures([]);
      setActiveIndex(0);
      setSearchMode('standard');
      setStatus('idle');
    }
  }, [value]);

  useEffect(() => {
    const cleanQuery = query.trim();
    if (cleanQuery.length < 2) {
      setFeatures([]);
      setStatus('idle');
      return;
    }

    const sequence = ++requestSequence.current;
    const controller = new AbortController();
    setStatus('loading');
    setActiveIndex(0);

    const timeoutId = window.setTimeout(async () => {
      try {
        const result = await searchPlaces(cleanQuery, { signal: controller.signal, city: searchContextCity });
        if (sequence !== requestSequence.current) return;
        const eligibleFeatures = result.features.filter((feature) => {
          if (!excludeAirports) return true;
          const searchableLabel = [feature.name, feature.address, feature.category].filter(Boolean).join(' ');
          return !isAirportLocation(searchableLabel) && !/airport|aerodrome|airfield/i.test(feature.category || '');
        });
        setFeatures(eligibleFeatures.slice(0, 4));
        setClarificationQuestion(result.needsClarification ? (result.clarificationQuestion || 'ممكن تحدد المدينة أو المنطقة أو اسم الكمبوند/البوابة الأقرب؟') : '');
        setActiveIndex(0);
        setSearchMode(result.searchMode || 'standard');
        setAttribution(result.attribution);
        setStatus(eligibleFeatures.length > 0 ? 'ready' : 'empty');
      } catch (error) {
        if (controller.signal.aborted || sequence !== requestSequence.current) return;
        setFeatures([]);
        setClarificationQuestion('');
        setSearchMode('standard');
        setErrorMessage(
          error instanceof Error ? error.message : 'تعذر البحث الآن. يمكنك اعتماد النص الذي كتبته يدويًا.'
        );
        setStatus('error');
      }
    }, cleanQuery.length < 4 ? 320 : 190);

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [query, excludeAirports, searchContextCity]);

  const chooseFeature = (feature: PlaceSearchFeature) => {
    const label = formatPlaceSelectionLabel(feature, pricingRules);
    lastInputValue.current = label;
    onChange(label);
    onCityChange?.(inferEgyptianCityLabel(feature));
    // A district or city centroid is an area, not a doorstep. Choosing it sets
    // the text and the city only, so no approximate point becomes the pickup
    // coordinates and no quote is calculated from a centroid.
    if (feature.precision !== 'approximate') onPlaceSelected?.(feature);
    setManualConfirmed(false);
    setQuery('');
    setFeatures([]);
    setClarificationQuestion('');
    setActiveIndex(0);
    setStatus('idle');
    setSearchMode('standard');
  };

  const confirmManualValue = () => {
    const manualValue = query.trim();
    if (!manualValue) return;
    if (excludeAirports && isAirportLocation(manualValue)) {
      setAirportBlocked(true);
      return;
    }
    lastInputValue.current = manualValue;
    onChange(manualValue);
    onCityChange?.('');
    setManualConfirmed(true);
    setQuery('');
    setFeatures([]);
    setActiveIndex(0);
    setStatus('idle');
    setSearchMode('standard');
  };

  const showPanel = query.trim().length >= 3 && status !== 'idle';
  const chooseActiveFeature = () => {
    const active = features[activeIndex];
    if (active) chooseFeature(active);
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        name="street-address"
        required
        autoFocus={autoFocus}
        autoComplete={autoComplete.startsWith('section-') ? autoComplete : `section-${id} ${autoComplete}`}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={`${id}-suggestions`}
        aria-activedescendant={showPanel && status === 'ready' && features[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        placeholder={placeholder}
        value={value}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && showPanel) {
            event.preventDefault();
            setQuery('');
            setFeatures([]);
            setStatus('idle');
            setSearchMode('standard');
            return;
          }
          if (showPanel && status === 'ready' && features.length > 0) {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setActiveIndex((current) => (current + 1) % features.length);
              return;
            }
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              setActiveIndex((current) => (current - 1 + features.length) % features.length);
              return;
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              chooseActiveFeature();
              return;
            }
          }
          onKeyDown?.(event);
        }}
        onBlur={onBlur}
        onChange={(event) => {
          const nextValue = event.target.value;
          if (excludeAirports && isAirportLocation(nextValue)) {
            setAirportBlocked(true);
            return;
          }
          setAirportBlocked(false);
          lastInputValue.current = nextValue;
          onChange(nextValue);
          onCityChange?.('');
          setManualConfirmed(false);
          setActiveIndex(0);
          setSearchMode('standard');
          setQuery(nextValue);
        }}
        className={className}
      />

      {airportBlocked && (
        <p className="mt-1 text-xs text-red-300" role="alert">
          لا يجوز الحجز من مطار إلى مطار؛ اختر مدينة أو عنوانًا غير مطار في الجهة الأخرى.
        </p>
      )}
      {value.trim() && resolvedCity && (
        <p className="aw-place-resolved mt-1" aria-live="polite">
          <span aria-hidden="true">✓</span> تم التعرف على المدينة · {resolvedCity}
        </p>
      )}
      {value.trim() && !resolvedCity && manualConfirmed && (
        <p className="aw-place-unresolved mt-1" aria-live="polite">
          لم يتم التحقق جغرافيًا من هذا النص؛ ستظل المدينة غير محددة تلقائيًا.
        </p>
      )}

      {showPanel && (
        <div
          id={`${id}-suggestions`}
          role="listbox"
          aria-label="اقتراحات العناوين"
          className="aw-place-suggestion-panel absolute z-50 top-full mt-1.5 w-full max-h-52 overflow-y-auto rounded-xl border border-[#C9A96B]/35 bg-[#171717] shadow-2xl shadow-black/40"
        >
          {status === 'loading' && (
            <p className="px-3 py-3 text-xs text-[#B7B7B7]" role="status">
              جاري مطابقة العنوان والأسماء الشائعة...
            </p>
          )}

          {status === 'empty' && (
            <p className="px-3 py-3 text-xs text-[#B7B7B7]" role="status">
              {clarificationQuestion || 'لم نعثر على نتيجة مؤكدة. أضف اسم المدينة أو المنطقة أو علامة مميزة لزيادة دقة البحث.'}
            </p>
          )}

          {status === 'error' && (
            <p className="px-3 py-3 text-xs text-amber-200" role="status">
              {errorMessage}
            </p>
          )}

          {status === 'ready' && searchMode === 'expanded' && (
            <p className="px-3 pt-2 text-[10px] text-[#B9A47D]" role="status">
              تم توسيع البحث بالاسم الرسمي والشائع والتهجئات البديلة
            </p>
          )}

          {status === 'ready' &&
            features.map((feature, index) => (
              <button
                id={`${id}-option-${index}`}
                key={feature.id}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseFeature(feature)}
                className={`aw-place-suggestion-option block w-full border-b border-white/5 px-3 py-2.5 text-right transition-colors focus:bg-white/5 focus:outline-none ${index === activeIndex ? 'bg-white/5' : 'hover:bg-white/5'}`}
              >
                <span className="block text-sm font-semibold text-white">{feature.name}</span>
                {[feature.city, feature.state].filter((part, partIndex, all) =>
                  Boolean(part) && (partIndex === 0 || part.trim().toLowerCase() !== all[0]?.trim().toLowerCase())
                ).join('، ') && (
                  <span className="mt-1 block text-[11px] font-medium text-[#D7BD8A]">
                    {[feature.city, feature.state].filter((part, partIndex, all) =>
                      Boolean(part) && (partIndex === 0 || part.trim().toLowerCase() !== all[0]?.trim().toLowerCase())
                    ).join('، ')}
                  </span>
                )}
                {feature.address && (
                  <span className="mt-0.5 block text-[10px] leading-5 text-[#B7B7B7]">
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
              disabled={excludeAirports && isAirportLocation(query)}
              className="w-full px-3 py-2.5 text-right text-xs font-semibold text-[#E6C98E] hover:bg-white/5"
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
