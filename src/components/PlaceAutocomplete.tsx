import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PricingRule } from '../types';
import { isAirportLocation } from '../lib/bookingEngine';
import {
  formatPlaceSelectionLabel,
  inferEgyptianCityLabel,
  PlaceSearchFeature,
  searchPlaces,
} from '../lib/placeSearch';
import { refineProviderSuggestions } from '../lib/placeSuggestions';
import {
  areaConfirmsCity,
  districtSurvivesCityChange,
  findListedArea,
  isPlaceDirectoryLoaded,
  listAreasForCity,
  loadPlaceDirectory,
  placeConfirmsCity,
  normalizeDirectoryText,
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
  /** Sits inside the field, in the same slot as every other field icon. */
  icon?: React.ReactNode;
  autoComplete?: string;
  autoFocus?: boolean;
  excludeAirports?: boolean;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  /**
   * `single` is the booking form's one box per endpoint: a city, area,
   * compound or landmark that resolves to the city the price depends on.
   * `three` keeps the city / area / street fields.
   */
  variant?: 'single' | 'three';
  /**
   * Set false when the surrounding form already prints the field's label, so the
   * customer never reads two labels stacked over one input.
   */
  showLabel?: boolean;
}

const PROVIDER_ERROR_AR =
  'تعذر البحث في الخرائط الآن. النص اللي كتبته محفوظ، ويمكنك تكملة العنوان يدويًا.';

/** Two sources spell the same area differently: compare them without the noise. */
function normalizeSuggestionName(value: string): string {
  return value
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\s\u00A0·،,.\-–—_/()]+/g, '')
    .trim();
}

interface SuggestionRow {
  key: string;
  title: string;
  subtitle?: string;
  /**
   * Whether Enter may take this row for the customer. Only a row whose name the
   * typed text spells out in full, and that is the only listed place with that
   * name, is safe to take: «دار السلام» is both a Cairo district and a Sohag
   * city, and Enter must not decide between them.
   */
  autoPickable?: boolean;
  onPick: () => void;
}

const SuggestionList: React.FC<{ id: string; rows: SuggestionRow[]; empty?: string }> = ({ id, rows, empty }) => (
  <div
    id={id}
    role="listbox"
    className="aw-place-suggestion-panel absolute z-50 top-full mt-1 w-full max-h-52 overflow-y-auto rounded-xl border border-[#C9A96B]/35 bg-[#171717] shadow-2xl shadow-black/40"
  >
    {rows.length === 0 && empty ? (
      <p className="px-3 py-2.5 text-xs text-[#B7B7B7]" role="status">{empty}</p>
    ) : (
      rows.map((row) => (
        <button
          key={row.key}
          type="button"
          role="option"
          aria-selected={false}
          onMouseDown={(event) => event.preventDefault()}
          onClick={row.onPick}
          className="block w-full border-b border-white/5 px-3 py-2.5 text-right transition-colors hover:bg-white/5 focus:bg-white/5 focus:outline-none" style={{ minHeight: 52 }}
        >
          <span className="block text-sm font-semibold text-white">{row.title}</span>
          {row.subtitle && <span className="mt-0.5 block text-xs font-medium text-[#D7BD8A]">{row.subtitle}</span>}
        </button>
      ))
    )}
  </div>
);

/**
 * Three fields instead of one address box: a searchable city, a searchable
 * district scoped to that city, and an optional street or landmark that also
 * carries the provider's exact-place search.
 *
 * The three fields compose the single `pickupLocation`/`dropoffLocation` text
 * the rest of the app already uses, so pricing and validation are unchanged:
 *   city only            -> «الإسكندرية»            (a priced endpoint)
 *   district             -> «سموحة، الإسكندرية»     (an area, priced as a quote)
 *   street               -> «شارع ١٠، سموحة، الإسكندرية»
 *   a known airport      -> «مطار برج العرب الدولي» (a priced endpoint)
 */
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
  icon,
  autoComplete = 'street-address',
  autoFocus = false,
  excludeAirports = false,
  onKeyDown,
  onBlur,
  variant = 'three',
  showLabel = true,
}) => {
  const [cityText, setCityText] = useState('');
  const [districtText, setDistrictText] = useState('');
  const [streetText, setStreetText] = useState('');

  const [singleQuery, setSingleQuery] = useState(value);
  const [singleOpen, setSingleOpen] = useState(false);
  const [openField, setOpenField] = useState<'city' | 'district' | 'street' | null>(null);
  const [cityQuery, setCityQuery] = useState('');
  const [districtQuery, setDistrictQuery] = useState('');
  const [streetQuery, setStreetQuery] = useState('');

  const [streetFeatures, setStreetFeatures] = useState<PlaceSearchFeature[]>([]);
  const [streetStatus, setStreetStatus] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [streetAttribution, setStreetAttribution] = useState('© OpenStreetMap contributors · Photon');
  const [streetError, setStreetError] = useState(PROVIDER_ERROR_AR);
  const [airportBlocked, setAirportBlocked] = useState(false);

  const lastComposed = useRef(value);
  const requestSequence = useRef(0);
  // The place list arrives as its own chunk; until it lands the fields keep
  // whatever the customer typed and no city is confirmed from a name.
  const [directoryReady, setDirectoryReady] = useState(isPlaceDirectoryLoaded());

  const compose = (city: string, district: string, street: string, exact: PlaceSearchFeature | null): string => {
    if (exact) return formatPlaceSelectionLabel(exact, pricingRules);
    const cityValue = city.trim();
    const districtValue = district.trim();
    const streetValue = street.trim();
    if (districtValue) return [streetValue, districtValue, cityValue].filter(Boolean).join('، ');
    if (streetValue && cityValue) {
      // An airport is a priced endpoint on its own; never glue a city onto it.
      return isAirportLocation(streetValue) ? streetValue : `${streetValue}، ${cityValue}`;
    }
    return streetValue || cityValue;
  };

  /**
   * Write the composed text, and only ever confirm a city that was actually
   * chosen or typed in full. A partial «الإسكندر» must not become a confirmed
   * city, because that is what puts the green resolved line on screen and lets
   * the route look priced.
   */
  const emit = (
    city: string,
    district: string,
    street: string,
    exact: PlaceSearchFeature | null,
    confirmedCity?: string
  ) => {
    const next = compose(city, district, street, exact);
    lastComposed.current = next;
    onChange(next);
    onCityChange?.(confirmedCity ?? city);
  };

  /** A typed city counts as chosen only when it names one listed city in full. */
  const exactCityName = (text: string): string => {
    const clean = normalizeDirectoryText(text);
    if (!clean) return '';
    // A name two listed places share («الجمالية» is a Cairo district and a
    // Dakahlia city) cannot confirm either of them from typing alone.
    const exact = searchPlaceDirectory(text, { limit: 8 })
      .filter((place) => normalizeDirectoryText(place.name) === clean);
    if (exact.length !== 1) return '';
    const match = exact[0];
    if (match.kind !== 'city') return '';
    // A newly listed city still has no approved fare, so typing it must not
    // turn the green resolved line on.
    return placeConfirmsCity(match) ? match.name : '';
  };

  /** Split an externally set value back into the three fields. */
  const parse = (raw: string, cityHint: string): { city: string; district: string; street: string } => {
    const text = raw.trim();
    if (!text) return { city: cityHint, district: '', street: '' };
    if (isAirportLocation(text)) return { city: cityHint, district: '', street: text };
    const parts = text.split(/[،,]/).map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0) return { city: cityHint, district: '', street: '' };
    const last = parts[parts.length - 1];
    const cityMatch = searchPlaceDirectory(last, { limit: 1 }).find((place) => place.kind === 'city');
    const city = cityMatch?.name ?? (cityHint || '');
    const rest = cityMatch ? parts.slice(0, -1) : parts;
    if (rest.length === 0) return { city, district: '', street: '' };
    const lastRest = rest[rest.length - 1];
    const area = searchPlaceDirectory(lastRest, { city, strictCity: true, limit: 1 })[0];
    if (area) {
      return { city: area.city, district: area.name, street: rest.slice(0, -1).join('، ') };
    }
    return { city, district: '', street: rest.join('، ') };
  };

  useEffect(() => {
    if (directoryReady) return;
    let alive = true;
    loadPlaceDirectory()
      .then(() => { if (alive) setDirectoryReady(true); })
      .catch(() => { /* the provider search still answers; the list retries next time */ });
    return () => { alive = false; };
  }, [directoryReady]);

  // Once the list lands, a value that was already in the field (a draft, a
  // default, a quick pick) resolves to its city the same way a typed one does.
  useEffect(() => {
    if (!directoryReady) return;
    const parsed = parse(value, resolvedCity);
    setCityText(parsed.city);
    setDistrictText(parsed.district);
    setStreetText(parsed.street);
    if (parsed.city && parsed.city !== resolvedCity) onCityChange?.(parsed.city);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directoryReady]);

  // The booking already holds a value on mount (defaults, draft, quick pick).
  useEffect(() => {
    const parsed = parse(value, resolvedCity);
    setCityText(parsed.city);
    setDistrictText(parsed.district);
    setStreetText(parsed.street);
    setSingleQuery(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // An external change (airport shortcut, draft restore, route swap) rebuilds
  // the three fields. Our own echo is ignored.
  useEffect(() => {
    if (value === lastComposed.current) return;
    lastComposed.current = value;
    const parsed = parse(value, resolvedCity);
    setCityText(parsed.city);
    setDistrictText(parsed.district);
    setStreetText(parsed.street);
    setSingleQuery(value);
    setOpenField(null);
    setStreetStatus('idle');
    setStreetFeatures([]);
  }, [value, resolvedCity]);

  // Exact-place search runs only in the street field, and only when the
  // directory cannot answer.
  useEffect(() => {
    const cleanQuery = streetQuery.trim();
    if (cleanQuery.length < 3) {
      setStreetFeatures([]);
      setStreetStatus('idle');
      return;
    }
    const sequence = ++requestSequence.current;
    const controller = new AbortController();
    setStreetStatus('loading');
    const timeoutId = window.setTimeout(async () => {
      try {
        const result = await searchPlaces(cleanQuery, { signal: controller.signal, city: searchContextCity || cityText });
        if (sequence !== requestSequence.current) return;
        const eligible = result.features.filter((feature) => {
          if (!excludeAirports) return true;
          const label = [feature.name, feature.address, feature.category].filter(Boolean).join(' ');
          return !isAirportLocation(label) && !/airport|aerodrome|airfield/i.test(feature.category || '');
        });
        setStreetFeatures(eligible.slice(0, 4));
        setStreetAttribution(result.attribution);
        setStreetStatus(eligible.length > 0 ? 'ready' : 'empty');
      } catch (error) {
        if (controller.signal.aborted || sequence !== requestSequence.current) return;
        setStreetFeatures([]);
        // Always Arabic, and the typed text stays in the field.
        setStreetError(error instanceof Error && error.message.startsWith('تم تجاوز') ? error.message : PROVIDER_ERROR_AR);
        setStreetStatus('error');
      }
    }, cleanQuery.length < 5 ? 320 : 200);
    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [streetQuery, excludeAirports, searchContextCity, cityText]);

  const cityRows: SuggestionRow[] = useMemo(() => {
    if (openField !== 'city') return [];
    const matches = cityQuery.trim().length >= 2
      ? searchPlaceDirectory(cityQuery, { limit: 8 }).filter((place) => place.kind === 'city')
      : [];
    const pool = matches.length > 0 ? matches : [];
    return pool.map((place) => ({
      key: place.id,
      title: place.name,
      subtitle: `محافظة ${place.governorate}`,
      onPick: () => pickCity(place.name),
    }));
  }, [openField, cityQuery, directoryReady]);

  const districtRows: SuggestionRow[] = useMemo(() => {
    if (openField !== 'district') return [];
    const query = districtQuery.trim();
    if (query.length < 2) {
      const areas = cityText ? listAreasForCity(cityText) : [];
      return areas.slice(0, 8).map((place) => ({
        key: place.id,
        title: place.name,
        subtitle: place.city,
        onPick: () => pickDistrict(place),
      }));
    }
    // Scoped to the chosen city: another city's district is not offered here.
    const pool = searchPlaceDirectory(query, { city: cityText, strictCity: Boolean(cityText), limit: 8 })
      .filter((place) => place.kind === 'area');
    return pool.map((place) => ({
      key: place.id,
      title: place.name,
      subtitle: place.address ?? place.city,
      onPick: () => pickDistrict(place),
    }));
  }, [openField, districtQuery, cityText, directoryReady]);

  const streetRows: SuggestionRow[] = useMemo(() => {
    if (openField !== 'street' || streetStatus !== 'ready') return [];
    return streetFeatures.map((feature) => ({
      key: feature.id,
      title: feature.name,
      subtitle: [feature.city, feature.address].filter(Boolean).join(' · '),
      onPick: () => pickExactPlace(feature),
    }));
  }, [openField, streetStatus, streetFeatures]);

  const pickCity = (city: string) => {
    const nextDistrict = districtText && listAreasForCity(city).some((area) => area.name === districtText) ? districtText : '';
    setCityText(city);
    setDistrictText(nextDistrict);
    setCityQuery('');
    setOpenField(null);
    emit(city, nextDistrict, streetText, null);
  };

  const pickDistrict = (place: DirectoryPlace) => {
    setCityText(place.city);
    setDistrictText(place.name);
    setDistrictQuery('');
    setOpenField(null);
    emit(place.city, place.name, streetText, null, areaConfirmsCity(place) ? place.city : '');
  };

  const pickExactPlace = (feature: PlaceSearchFeature) => {
    const label = formatPlaceSelectionLabel(feature, pricingRules);
    const city = inferEgyptianCityLabel(feature);
    setStreetText(label);
    setStreetQuery('');
    setOpenField(null);
    setStreetStatus('idle');
    lastComposed.current = label;
    onChange(label);
    onCityChange?.(city);
    if (feature.precision !== 'approximate') onPlaceSelected?.(feature);
  };

  // One status line per group, next to the field it is about. The parent's
  // confirmed city is authoritative; when the city field alone names a listed
  // city in full, that is the same confirmation the input already gives the
  // form, so the inline entry no longer warns about its own defaults.
  const trimmedValue = value.trim();
  const cityTyped = cityText.trim();
  const districtTyped = districtText.trim();
  const airportEndpoint = Boolean(trimmedValue) && !districtTyped && isAirportLocation(trimmedValue);
  const confirmedCity = (resolvedCity || (districtTyped ? '' : exactCityName(cityText))).trim();
  const cityStatus = !trimmedValue || airportEndpoint
    ? (airportEndpoint
      ? { kind: 'resolved' as const, text: `المطار المحدد: ${trimmedValue}`, label: 'تم التعرف على المطار' }
      : null)
    : confirmedCity
      ? { kind: 'resolved' as const, text: `المدينة المعتمدة: ${confirmedCity}`, label: 'تم التعرف على المدينة' }
      : (!districtTyped || !cityTyped)
        ? { kind: 'hint' as const, text: 'اختر المدينة من الاقتراحات', label: 'اكتب اسم المدينة واختره من الاقتراحات لتثبيت سعر المسار.' }
        : null;
  const districtNote = districtTyped && cityTyped && !resolvedCity
    ? (findListedArea(cityText, districtTyped)
      ? 'المنطقة مسجلة عندنا، وسعر المسار لسه محتاج مراجعة قبل التثبيت.'
      : 'المنطقة المكتوبة مش في قايمتنا، فالمسار محتاج مراجعة سعرية بدل سعر ثابت.')
    : '';

  const fieldClass = (invalid = false) =>
    `w-full min-h-[44px] bg-[#101010] border rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-[#9A9A96]/60 focus:outline-none ${
      invalid ? 'border-red-400' : 'border-[#C9A96B]/30 focus:border-[#C9A96B]'
    }`;

  /**
   * One box per endpoint. A typed name resolves to the city the price depends
   * on: a listed city resolves to itself, a listed area resolves to its city,
   * and anything else (compound, landmark, street) keeps the typed text until
   * the customer picks a suggestion.
   */
  const resolveTypedPlace = (text: string) => {
    const clean = normalizeDirectoryText(text);
    if (!clean) return { city: '', area: '', street: '', confirms: false };
    const exact = searchPlaceDirectory(text, { limit: 8 })
      .filter((place) => normalizeDirectoryText(place.name) === clean);
    // Two listed places share the name, so the text alone does not say which
    // one the customer means: keep it as typed and let them pick the row.
    if (exact.length > 1) return { city: '', area: '', street: text, confirms: false };
    const match = exact[0];
    if (match) {
      if (match.kind === 'city') return { city: match.name, area: '', street: '', confirms: placeConfirmsCity(match) };
      if (match.kind === 'area') {
        return {
          city: match.city,
          area: match.name,
          street: '',
          confirms: areaConfirmsCity(match),
        };
      }
    }
    return { city: '', area: '', street: text, confirms: false };
  };

  const handleSingleChange = (next: string) => {
    setSingleQuery(next);
    setStreetQuery(next);
    setSingleOpen(true);
    const resolved = resolveTypedPlace(next);
    setCityText(resolved.city);
    setDistrictText(resolved.area);
    setStreetText(resolved.street);
    emit(resolved.city, resolved.area, resolved.street, null, resolved.confirms ? resolved.city : '');
  };

  const singleRows: SuggestionRow[] = useMemo(() => {
    if (!singleOpen) return [];
    const query = singleQuery.trim();
    const directory = query.length >= 2
      ? searchPlaceDirectory(query, { limit: 6 })
      : listAreasForCity(resolvedCity || '').slice(0, 6);
    const cleanQuery = normalizeDirectoryText(query);
    const exactNameCount = directory.filter(
      (place) => normalizeDirectoryText(place.name) === cleanQuery
    ).length;
    const directoryRows: SuggestionRow[] = directory.map((place) => ({
      key: place.id,
      title: place.name,
      // A city row names the governorate it belongs to, an area row the city.
      // A place the owner gave an address for shows that address, so the
      // customer recognises it; the name itself never changes.
      subtitle: place.kind === 'city'
        ? `مدينة · محافظة ${place.governorate}`
        : `منطقة · ${place.city}${place.address ? ` · ${place.address}` : ''}`,
      autoPickable: exactNameCount === 1 && normalizeDirectoryText(place.name) === cleanQuery,
      onPick: () => {
        setSingleOpen(false);
        setSingleQuery(place.kind === 'city' ? place.name : `${place.name}، ${place.city}`);
        setCityText(place.city);
        setDistrictText(place.kind === 'city' ? '' : place.name);
        setStreetText('');
        setStreetQuery('');
        emit(place.city, place.kind === 'city' ? '' : place.name, '', null, placeConfirmsCity(place) ? place.city : '');
      },
    }));
    // One shape for every suggestion: «النوع · المدينة», then the street when it
    // adds something. The directory answers first; the provider only adds what
    // the list does not already carry, from the governorate being discussed.
    const placeRows: SuggestionRow[] = streetStatus === 'ready'
      ? refineProviderSuggestions(directory, streetFeatures).map(({ feature, cityLabel }) => ({
        key: feature.id,
        title: feature.name,
        subtitle: [
          'مكان',
          cityLabel,
          feature.address && feature.address !== cityLabel ? feature.address : '',
        ].filter(Boolean).join(' · '),
        onPick: () => {
          pickExactPlace(feature);
          setSingleQuery(formatPlaceSelectionLabel(feature, pricingRules));
          setSingleOpen(false);
        },
      }))
      : [];
    // The place source can return the same place twice (two records, same name
    // and address). Keep one row per name-and-place, in the order they came.
    const seenRows = new Set<string>();
    const uniqueRows = [...directoryRows, ...placeRows].filter((row) => {
      const key = normalizeSuggestionName(row.title) + '|' + normalizeSuggestionName(row.subtitle || '');
      if (seenRows.has(key)) return false;
      seenRows.add(key);
      return true;
    });
    return uniqueRows.slice(0, 8);
  }, [singleOpen, singleQuery, resolvedCity, streetStatus, streetFeatures, pricingRules, directoryReady]);

  if (variant === 'single') {
    return (
      <div className="aw-place-fields" data-place-group={id}>
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          {showLabel && (
            <label htmlFor={id} className="shrink-0 text-sm font-semibold text-[#DFC89B]">المدينة أو المنطقة *</label>
          )}
          {cityStatus && (
            <p
              id={`${id}-city-status`}
              role="status"
              aria-live="polite"
              title={cityStatus.label}
              className={`text-xs sm:text-sm leading-relaxed ${
                cityStatus.kind === 'resolved' ? 'aw-place-resolved text-[#8FD3A6]' : 'aw-place-unresolved text-[#E8C89A]'
              }`}
            >
              {cityStatus.kind === 'resolved' && <span aria-hidden="true">✓ </span>}
              {cityStatus.text}
            </p>
          )}
        </div>
        <div className="relative">
          {icon}
          <input
            id={id}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={singleOpen && singleRows.length > 0}
            aria-controls={`${id}-suggestions`}
            aria-describedby={cityStatus ? `${id}-city-status` : undefined}
            autoFocus={autoFocus}
            autoComplete="off"
            placeholder={placeholder}
            value={singleQuery}
            onFocus={() => { setSingleOpen(true); setStreetQuery(singleQuery); }}
            onBlur={(event) => { onBlur?.(event); window.setTimeout(() => setSingleOpen(false), 120); }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && singleOpen && singleRows[0] && singleRows[0].autoPickable !== false) {
                event.preventDefault();
                singleRows[0].onPick();
                return;
              }
              onKeyDown?.(event);
            }}
            onChange={(event) => handleSingleChange(event.target.value)}
            className={`${className} ${className.includes('min-h-') ? '' : 'min-h-[44px]'}`}
          />
          {singleOpen && singleRows.length > 0 && (
            <SuggestionList id={`${id}-suggestions`} rows={singleRows} />
          )}
          {singleOpen && streetStatus === 'loading' && (
            <p className="mt-1 text-xs text-[#B7B7B7]" role="status">جاري البحث في الخرائط...</p>
          )}
          {singleOpen && streetStatus === 'error' && (
            <p className="mt-1 text-xs text-amber-200" role="status">{streetError}</p>
          )}
          {singleOpen && streetStatus === 'ready' && singleRows.length === 0 && (
            <p className="mt-1 text-xs text-[#B7B7B7]/70">{streetAttribution}</p>
          )}
        </div>
        {airportBlocked && (
          <p className="mt-1 text-xs text-red-300" role="alert">
            لا يجوز الحجز من مطار إلى مطار؛ اختر مدينة أو عنوانًا غير مطار في الجهة الأخرى.
          </p>
        )}
        {districtNote && (
          <p className="aw-place-unresolved mt-1 text-sm leading-relaxed text-[#E8C89A]" role="status" aria-live="polite">
            {districtNote}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="aw-place-fields space-y-2" data-place-group={id}>
      {/* City */}
      <div className="relative">
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <label htmlFor={id} className="shrink-0 text-sm font-semibold text-[#DFC89B]">المدينة *</label>
          {cityStatus && (
            <p
              id={`${id}-city-status`}
              role="status"
              aria-live="polite"
              title={cityStatus.label}
              className={`text-xs sm:text-sm leading-relaxed ${
                cityStatus.kind === 'resolved' ? 'aw-place-resolved text-[#8FD3A6]' : 'aw-place-unresolved text-[#E8C89A]'
              }`}
            >
              {cityStatus.kind === 'resolved' && <span aria-hidden="true">✓ </span>}
              {cityStatus.text}
            </p>
          )}
        </div>
        <input
          id={id}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={openField === 'city' && cityRows.length > 0}
          aria-controls={`${id}-city-suggestions`}
          aria-describedby={cityStatus ? `${id}-city-status` : undefined}
          autoFocus={autoFocus}
          autoComplete="off"
          placeholder="ابحث عن المدينة"
          value={cityText}
          onFocus={() => { setOpenField('city'); setCityQuery(cityText); }}
          onBlur={(event) => { onBlur?.(event); window.setTimeout(() => setOpenField(null), 120); }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && openField === 'city' && cityRows[0]) {
              event.preventDefault();
              cityRows[0].onPick();
              return;
            }
            onKeyDown?.(event);
          }}
          onChange={(event) => {
            const next = event.target.value;
            setCityText(next);
            setCityQuery(next);
            setOpenField('city');
            // A partial name never confirms a city. A name typed in full does,
            // because the pricing engine already matches that exact text to the
            // priced endpoint (it did before these fields existed), so the
            // confirmed line must not contradict the fare on screen.
            const confirmed = exactCityName(next);
            // A district typed for the previous city would stay glued to the
            // new one, so it is dropped as soon as the city is named in full.
            const nextDistrict = confirmed && !districtSurvivesCityChange(confirmed, districtText)
              ? ''
              : districtText;
            if (nextDistrict !== districtText) setDistrictText(nextDistrict);
            emit(next, nextDistrict, streetText, null, confirmed);
          }}
          className={fieldClass(!cityText.trim())}
        />
        {openField === 'city' && cityRows.length > 0 && (
          <SuggestionList id={`${id}-city-suggestions`} rows={cityRows} />
        )}
      </div>

      {/* District, scoped by the city */}
      <div className="relative">
        <label htmlFor={`${id}-district`} className="mb-1.5 block text-sm font-semibold text-[#DFC89B]">
          المنطقة {cityText ? `· ${cityText}` : '(اختياري)'}
        </label>
        <input
          id={`${id}-district`}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={openField === 'district' && districtRows.length > 0}
          aria-controls={`${id}-district-suggestions`}
          autoComplete="off"
          placeholder={cityText ? `ابحث في مناطق ${cityText} أو اكتب اسمها` : 'اكتب اسم المنطقة'}
          value={districtText}
          onFocus={() => { setOpenField('district'); setDistrictQuery(''); }}
          onBlur={() => window.setTimeout(() => setOpenField(null), 120)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && openField === 'district' && districtRows[0]) {
              event.preventDefault();
              districtRows[0].onPick();
              return;
            }
          }}
          onChange={(event) => {
            const next = event.target.value;
            setDistrictText(next);
            setDistrictQuery(next);
            setOpenField('district');
            // Only a district we actually list carries its city's fare. A name
            // we do not know keeps the text but not a confirmed city, so the
            // route stays a quote exactly as it did before these fields existed.
            const listedDistrict = searchPlaceDirectory(next, { city: cityText, strictCity: Boolean(cityText), limit: 1 })
              .find((place) => place.kind === 'area');
            const districtCarriesFare = Boolean(listedDistrict && areaConfirmsCity(listedDistrict));
            emit(cityText, next, streetText, null, next.trim() && !districtCarriesFare ? '' : exactCityName(cityText));
          }}
          className={fieldClass()}
        />
        {openField === 'district' && districtRows.length > 0 && (
          <SuggestionList id={`${id}-district-suggestions`} rows={districtRows} />
        )}
        {openField === 'district' && districtRows.length === 0 && districtQuery.trim().length >= 2 && cityText && (
          <SuggestionList
            id={`${id}-district-suggestions`}
            rows={[]}
            empty={`الاسم ده مش في قايمة مناطق ${cityText}. اكتبه كما هو، أو غيّر المدينة من الحقل الأول.`}
          />
        )}
      </div>

      {districtNote && (
        <p className="aw-place-unresolved -mt-1 text-sm leading-relaxed text-[#E8C89A]" role="status" aria-live="polite">
          {districtNote}
        </p>
      )}

      {/* Optional street or landmark, plus the provider's exact places */}
      <div className="relative">
        <label htmlFor={`${id}-street`} className="mb-1.5 block text-sm font-semibold text-[#DFC89B]">
          الشارع أو العلامة المميزة (اختياري)
        </label>
        <input
          id={`${id}-street`}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={openField === 'street' && streetRows.length > 0}
          aria-controls={`${id}-street-suggestions`}
          autoComplete={autoComplete.startsWith('section-') ? autoComplete : `section-${id} ${autoComplete}`}
          placeholder={placeholder}
          value={streetText}
          onFocus={() => setOpenField('street')}
          onBlur={() => window.setTimeout(() => setOpenField(null), 120)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && openField === 'street' && streetRows[0]) {
              event.preventDefault();
              streetRows[0].onPick();
              return;
            }
            onKeyDown?.(event);
          }}
          onChange={(event) => {
            const next = event.target.value;
            setStreetText(next);
            setStreetQuery(next);
            setOpenField('street');
                    setAirportBlocked(excludeAirports && isAirportLocation(next));
            emit(cityText, districtText, next, null, exactCityName(cityText));
          }}
          className={`${className} ${className.includes('min-h-') ? '' : 'min-h-[44px]'}`}
        />
        {openField === 'street' && streetStatus === 'loading' && (
          <p className="mt-1 text-xs text-[#B7B7B7]" role="status">جاري البحث في الخرائط...</p>
        )}
        {openField === 'street' && streetStatus === 'error' && (
          <p className="mt-1 text-xs text-amber-200" role="status">{streetError}</p>
        )}
        {openField === 'street' && streetRows.length > 0 && (
          <SuggestionList id={`${id}-street-suggestions`} rows={streetRows} />
        )}
        {openField === 'street' && streetStatus === 'ready' && (
          <p className="mt-1 text-xs text-[#B7B7B7]/70">{streetAttribution}</p>
        )}
      </div>

      {airportBlocked && (
        <p className="text-xs text-red-300" role="alert">
          لا يجوز الحجز من مطار إلى مطار؛ اختر مدينة أو عنوانًا غير مطار في الجهة الأخرى.
        </p>
      )}
    </div>
  );
};
