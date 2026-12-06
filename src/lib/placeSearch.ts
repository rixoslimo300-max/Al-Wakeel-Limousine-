import { PricingRule } from '../types';

export interface PlaceSearchFeature {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  category: string;
}

export interface PlaceSearchResult {
  features: PlaceSearchFeature[];
  attribution: string;
  cacheHit?: boolean;
  providerCalls?: number;
}

const PLACE_SEARCH_ENDPOINT =
  import.meta.env?.VITE_PLACE_SEARCH_URL ||
  'https://al-wakeel-place-search.rixos-limo300.workers.dev/places/search';
const CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;
const CLIENT_CACHE_MAX_ENTRIES = 100;
const resultCache = new Map<string, { expiresAt: number; result: PlaceSearchResult }>();

function normalizePlaceText(value: string): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/ـ/g, '')
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function searchPlaces(
  query: string,
  options: { signal?: AbortSignal; lang?: 'ar' | 'en' } = {}
): Promise<PlaceSearchResult> {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 3) {
    return { features: [], attribution: '© OpenStreetMap contributors · Photon' };
  }

  const lang = options.lang === 'en' ? 'en' : 'ar';
  const cacheKey = `${lang}:${normalizePlaceText(cleanQuery)}`;
  const cached = resultCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ...cached.result, cacheHit: true, providerCalls: 0 };
  }
  if (cached) resultCache.delete(cacheKey);

  const response = await fetch(PLACE_SEARCH_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: cleanQuery, lang }),
    signal: options.signal,
  });

  if (!response.ok) {
    const error = new Error(
      response.status === 429
        ? 'تم تجاوز حد البحث المؤقت. انتظر قليلًا ثم حاول مرة أخرى.'
        : 'تعذر البحث عن العنوان حاليًا.'
    );
    Object.assign(error, { status: response.status });
    throw error;
  }

  const payload = (await response.json()) as Partial<PlaceSearchResult>;
  const result: PlaceSearchResult = {
    features: Array.isArray(payload.features) ? payload.features : [],
    attribution:
      typeof payload.attribution === 'string'
        ? payload.attribution
        : '© OpenStreetMap contributors · Photon',
    cacheHit: Boolean(payload.cacheHit),
    providerCalls: typeof payload.providerCalls === 'number' ? payload.providerCalls : undefined,
  };

  resultCache.set(cacheKey, { expiresAt: Date.now() + CLIENT_CACHE_TTL_MS, result });
  while (resultCache.size > CLIENT_CACHE_MAX_ENTRIES) {
    const oldestKey = resultCache.keys().next().value;
    if (!oldestKey) break;
    resultCache.delete(oldestKey);
  }

  return result;
}

const APPROVED_ENDPOINT_ALIASES: Array<{
  endpoint: string;
  aliases: string[];
  localityAliases: string[];
}> = [
  {
    endpoint: 'مطار برج العرب الدولي',
    aliases: [
      'مطار برج العرب الدولي',
      'Borg El Arab International Airport',
      'Borg El Arab Airport',
    ],
    localityAliases: ['برج العرب', 'borg el arab', 'alexandria', 'الاسكندرية'],
  },
  {
    endpoint: 'مطار القاهرة الدولي',
    aliases: [
      'مطار القاهرة الدولي',
      'Cairo International Airport',
      'Cairo Airport',
    ],
    localityAliases: ['القاهرة', 'cairo', 'heliopolis', 'مصر الجديدة'],
  },
  {
    endpoint: 'مطار سفنكس الدولي',
    aliases: [
      'مطار سفنكس الدولي',
      'Sphinx International Airport',
      'Sphinx Airport',
    ],
    localityAliases: ['سفنكس', 'sphinx', 'الجيزة', 'giza'],
  },
  {
    endpoint: 'الإسكندرية',
    aliases: ['الإسكندرية', 'الاسكندرية', 'Alexandria'],
    localityAliases: ['الإسكندرية', 'الاسكندرية', 'alexandria'],
  },
];

function hasLocalityEvidence(feature: PlaceSearchFeature, aliases: string[]): boolean {
  const evidence = normalizePlaceText(
    [feature.city, feature.state, feature.address].filter(Boolean).join(' ')
  );
  return aliases.some((alias) => evidence.includes(normalizePlaceText(alias)));
}

/**
 * Preserve a fixed-price route only when the selected result is an exact,
 * locality-verified alias of an endpoint in the current approved price rules.
 * All other results retain their address detail, so they safely become quote routes.
 */
export function formatPlaceSelectionLabel(
  feature: PlaceSearchFeature,
  pricingRules: PricingRule[]
): string {
  const name = String(feature.name ?? '').trim();
  const address = String(feature.address ?? '').trim();
  const city = String(feature.city ?? '').trim();
  const fallbackDetail = address || city || 'موقع محدد';
  const normalizedName = normalizePlaceText(name);

  const activeEndpoints = new Set(
    pricingRules
      .filter((rule) => rule.isActive !== false)
      .flatMap((rule) => [rule.origin, rule.destination])
      .filter((endpoint): endpoint is string => Boolean(endpoint?.trim()))
      .map((endpoint) => normalizePlaceText(endpoint))
  );

  for (const alias of APPROVED_ENDPOINT_ALIASES) {
    const aliasMatches = alias.aliases.some(
      (candidate) => normalizePlaceText(candidate) === normalizedName
    );
    const endpointConfigured = activeEndpoints.has(normalizePlaceText(alias.endpoint));
    if (aliasMatches && endpointConfigured && hasLocalityEvidence(feature, alias.localityAliases)) {
      const configuredEndpoint = pricingRules
        .filter((rule) => rule.isActive !== false)
        .flatMap((rule) => [rule.origin, rule.destination])
        .find(
          (endpoint) =>
            endpoint && normalizePlaceText(endpoint) === normalizePlaceText(alias.endpoint)
        );
      if (configuredEndpoint) return configuredEndpoint;
    }
  }

  // Never let an unverified POI name accidentally equal a priced route endpoint.
  return `${name} — ${fallbackDetail}`;
}

/** Resolve a Photon result to an Egyptian operational city using geocoder locality/admin-area evidence. */
export function inferEgyptianCityLabel(feature: Pick<PlaceSearchFeature, 'city' | 'state' | 'address'>): string {
  const evidence = normalizePlaceText([feature.city, feature.state, feature.address].filter(Boolean).join(' '));
  const has = (...terms: string[]) => terms.some((term) => evidence.includes(normalizePlaceText(term)));

  // Prefer governorate-level evidence for metropolitan routing: Smouha and other
  // Alexandria districts remain Alexandria even when Photon returns the district as city.
  if (has('Alexandria Governorate', 'محافظة الاسكندرية', 'الاسكندرية', 'alexandria')) return 'الإسكندرية';
  if (has('Cairo Governorate', 'محافظة القاهرة', 'القاهرة', 'cairo')) return 'القاهرة';
  if (has('Giza Governorate', 'محافظة الجيزة', 'الجيزة', 'giza')) return 'الجيزة';
  if (has('Matrouh Governorate', 'محافظة مطروح', 'New Alamein', 'العلمين الجديدة', 'Alamein', 'العلمين')) return 'العلمين';
  if (has('Red Sea Governorate', 'محافظة البحر الاحمر', 'Hurghada', 'الغردقة')) return 'الغردقة';
  if (has('South Sinai', 'جنوب سيناء', 'Sharm El Sheikh', 'شرم الشيخ')) return 'شرم الشيخ';
  return '';
}

export function clearPlaceSearchCacheForTests(): void {
  resultCache.clear();
}
