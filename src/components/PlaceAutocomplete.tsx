import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PricingRule } from '../types';
import { isAirportLocation } from '../lib/bookingEngine';
import {
  formatPlaceSelectionLabel,
  inferEgyptianCityLabel,
  PlaceSearchFeature,
  searchPlaces,
} from '../lib/placeSearch';
import {
  findDirectoryPlaceById,
  formatDirectoryPlaceLabel,
  listAreasForCity,
  listCitiesByGovernorate,
  searchPlaceDirectory,
  type DirectoryPlace,
} from '../lib/placeDirectory';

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
  const [pickedCity, setPickedCity] = useState('');
  const [pickedAreaId, setPickedAreaId] = useState('');
  const requestSequence = useRef(0);
  const lastInputValue = useRef(value);
  // The text the picker last wrote. Typing after it is the optional street or
  // landmark, so the city and area must survive that edit.
  const appliedDirectoryLabel = useRef('');

  const cityGroups = useMemo(() => listCitiesByGovernorate(), []);
  const cityAreas = useMemo(() => listAreasForCity(pickedCity), [pickedCity]);
  // Local, offline matches. They answer first, so a known district never waits
  // for a provider round trip and never spends a map request.
  const directoryMatches = useMemo(
    () => searchPlaceDirectory(query, { city: resolvedCity || searchContextCity, limit: 6 }),
    [query, searchContextCity, resolvedCity]
  );

  useEffect(() => {
    if (value !== lastInputValue.current) {
      lastInputValue.current = value;
      const keepsDirectoryPick = Boolean(appliedDirectoryLabel.current) && value.startsWith(appliedDirectoryLabel.current);
      if (!keepsDirectoryPick) appliedDirectoryLabel.current = '';
      setQuery('');
      setFeatures([]);
      setActiveIndex(0);
      setSearchMode('standard');
      setStatus('idle');
      // The text no longer matches what the picker last wrote, so the picker
      // must not keep claiming a city or an area it did not choose.
      if (!keepsDirectoryPick) {
        setPickedCity('');
        setPickedAreaId('');
      }
    }
  }, [value]);

  useEffect(() => {
    const cleanQuery = query.trim();
    if (cleanQuery.length < 2) {
      setFeatures([]);
      setStatus('idle');
      return;
    }
    // A directory hit is the answer. The provider search is the fallback for
    // everything the directory does not know: exact addresses, landmarks and
    // venues.
    if (directoryMatches.length > 0) {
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
  }, [query, excludeAirports, searchContextCity, directoryMatches]);

  const resetSuggestions = () => {
    setQuery('');
    setFeatures([]);
    setClarificationQuestion('');
    setActiveIndex(0);
    setStatus('idle');
    setSearchMode('standard');
  };

  /**
   * Apply a directory choice. It sets the text and the city only: a directory
   * entry carries no coordinates, so an area can never become a pickup point.
   */
  const applyDirectoryChoice = (place: DirectoryPlace) => {
    const label = formatDirectoryPlaceLabel(place);
    lastInputValue.current = label;
    appliedDirectoryLabel.current = label;
    setPickedCity(place.city);
    setPickedAreaId(place.kind === 'area' ? place.id : '');
    setManualConfirmed(false);
    onChange(label);
    onCityChange?.(place.city);
    resetSuggestions();
  };

  const handleCityPick = (city: string) => {
    setPickedCity(city);
    setPickedAreaId('');
    if (!city) return;
    lastInputValue.current = city;
    appliedDirectoryLabel.current = city;
    setManualConfirmed(false);
    onChange(city);
    onCityChange?.(city);
    resetSuggestions();
  };

  const handleAreaPick = (areaId: string) => {
    setPickedAreaId(areaId);
    const place = areaId ? findDirectoryPlaceById(areaId) : undefined;
    if (!place) return;
    applyDirectoryChoice(place);
  };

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
    resetSuggestions();
  };

  const confirmManualValue = () => {
    const manualValue = query.trim();
    if (!manualValue) return;
    if (excludeAirports && isAirportLocation(manualValue)) {
      setAirportBlocked(true);
      return;
    }
    lastInputValue.current = manualValue;
    appliedDirectoryLabel.current = '';
    setPickedCity('');
    setPickedAreaId('');
    onChange(manualValue);
    onCityChange?.('');
    setManualConfirmed(true);
    resetSuggestions();
  };

  const showPanel = query.trim().length >= 2 && (directoryMatches.length > 0 || status !== 'idle');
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
            resetSuggestions();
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
          // Adding a street or a landmark after a directory pick keeps that
          // pick; any other edit drops it and the field is a free address again.
          const keepsDirectoryPick = Boolean(appliedDirectoryLabel.current) && nextValue.startsWith(appliedDirectoryLabel.current);
          if (!keepsDirectoryPick) {
            appliedDirectoryLabel.current = '';
            setPickedCity('');
            setPickedAreaId('');
            onCityChange?.('');
          }
          onChange(nextValue);
          setManualConfirmed(false);
          setActiveIndex(0);
          setSearchMode('standard');
          setQuery(nextValue);
        }}
        className={className}
      />

      {/* Dependent city -> area picker. Native selects keep it usable on a
          phone and let a customer pick a place without typing at all. */}
      <div className="aw-place-directory mt-1.5 flex flex-wrap items-center gap-1.5">
        <select
          id={`${id}-city`}
          aria-label="المدينة"
          value={pickedCity}
          onChange={(event) => handleCityPick(event.target.value)}
          className="aw-place-directory-city min-h-[36px] max-w-[48%] flex-1 rounded-lg border border-[#C9A96B]/25 bg-[#101010] px-2 py-1 text-xs text-[#F6F5F1] focus:border-[#C9A96B] focus:outline-none"
        >
          <option value="">المدينة</option>
          {cityGroups.map((group) => (
            <optgroup key={group.governorate} label={group.governorate}>
              {group.cities.map((city) => (
                <option key={`${group.governorate}:${city}`} value={city}>{city}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <select
          id={`${id}-area`}
          aria-label="المنطقة"
          value={pickedAreaId}
          disabled={!pickedCity || cityAreas.length === 0}
          onChange={(event) => handleAreaPick(event.target.value)}
          className="aw-place-directory-area min-h-[36px] max-w-[48%] flex-1 rounded-lg border border-[#C9A96B]/25 bg-[#101010] px-2 py-1 text-xs text-[#F6F5F1] focus:border-[#C9A96B] focus:outline-none disabled:opacity-50"
        >
          <option value="">{pickedCity ? 'المنطقة' : 'المنطقة (اختر المدينة أولًا)'}</option>
          {cityAreas.map((area) => (
            <option key={area.id} value={area.id}>{area.name}</option>
          ))}
        </select>
      </div>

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
          {directoryMatches.length > 0 && (
            <p className="px-3 pt-2 text-[10px] font-semibold text-[#B9A47D]" role="status">
              من قائمة المدن والمناطق
            </p>
          )}
          {directoryMatches.map((place) => (
            <button
              key={place.id}
              type="button"
              role="option"
              aria-selected={false}
              aria-label={`${formatDirectoryPlaceLabel(place)}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => applyDirectoryChoice(place)}
              className="aw-place-suggestion-option aw-place-suggestion-directory block w-full border-b border-white/5 px-3 py-2.5 text-right transition-colors hover:bg-white/5 focus:bg-white/5 focus:outline-none"
            >
              <span className="block text-sm font-semibold text-white">{place.name}</span>
              <span className="mt-1 block text-[11px] font-medium text-[#D7BD8A]">
                {place.kind === 'city' && place.governorate !== place.city
                  ? `${place.city}، ${place.governorate}`
                  : place.city}
              </span>
            </button>
          ))}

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
              المنطقة مش في القائمة؟ استخدم النص كما كتبته
            </button>
          )}

          {attribution && directoryMatches.length === 0 && (
            <p className="px-3 pb-2 text-[10px] text-[#B7B7B7]/70">{attribution}</p>
          )}
        </div>
      )}
    </div>
  );
};
