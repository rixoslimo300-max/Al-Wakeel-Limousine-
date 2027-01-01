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
  /**
   * 'approximate' marks an area record (neighbourhood or city centroid) from the
   * verified local gazetteer. It must never become an exact pickup point: the
   * customer keeps their own text and adds the building detail.
   */
  precision?: 'exact' | 'approximate';
  source?: 'gazetteer' | string;
}

export interface PlaceSearchResult {
  features: PlaceSearchFeature[];
  attribution: string;
  cacheHit?: boolean;
  providerCalls?: number;
  searchMode?: 'standard' | 'expanded' | 'gazetteer';
  needsClarification?: boolean;
  clarificationQuestion?: string;
}

const PLACE_SEARCH_ENDPOINT =
  import.meta.env?.VITE_PLACE_SEARCH_URL ||
  (import.meta.env?.DEV
    ? 'https://al-wakeel-place-search.rixos-limo300.workers.dev/places/search'
    : '/api/places/search');
const CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;
const CLIENT_CACHE_MAX_ENTRIES = 100;
/**
 * The generation of stored answers. The database name carries it and every entry
 * carries it too, so an answer saved by an older resolver (an empty provider
 * answer for «مول مصر» or «مول العرب») is never read again. v3 answered the
 * verified Alexandria neighbourhoods; v4 answers the malls and the North Coast
 * compound the providers return nothing for. Bump the version and the database
 * name together whenever the answers themselves change.
 */
export const PLACE_SEARCH_CACHE_VERSION = 12;
export const PERSISTENT_CACHE_DB = `aw-place-search-cache-v${PLACE_SEARCH_CACHE_VERSION}`;
const PERSISTENT_CACHE_STORE = 'results';
const PERSISTENT_CACHE_MAX_ENTRIES = 150;
const PERSISTENT_POSITIVE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PERSISTENT_NEGATIVE_TTL_MS = 10 * 60 * 1000;
const resultCache = new Map<string, { expiresAt: number; result: PlaceSearchResult }>();

type PersistentCacheEntry = {
  key: string;
  version: number;
  storedAt: number;
  expiresAt: number;
  result: PlaceSearchResult;
};
let persistentDbPromise: Promise<IDBDatabase | null> | null = null;

/**
 * A stored answer is reusable only if this cache generation wrote it and it has
 * not expired. Exported so a test can hold the rule: an entry from an older
 * version is dropped instead of answering the search.
 */
export function usablePersistentEntry(
  entry: Partial<PersistentCacheEntry> | null | undefined,
  now = Date.now()
): PersistentCacheEntry | null {
  if (!entry) return null;
  if (entry.version !== PLACE_SEARCH_CACHE_VERSION) return null;
  if (typeof entry.expiresAt !== 'number' || !(entry.expiresAt > now)) return null;
  if (!entry.result || !Array.isArray(entry.result.features)) return null;
  return entry as PersistentCacheEntry;
}

function openPersistentCache(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!persistentDbPromise) {
    persistentDbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(PERSISTENT_CACHE_DB, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(PERSISTENT_CACHE_STORE)) {
            const store = db.createObjectStore(PERSISTENT_CACHE_STORE, { keyPath: 'key' });
            store.createIndex('storedAt', 'storedAt');
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = request.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return persistentDbPromise;
}

async function readPersistentCache(key: string): Promise<PersistentCacheEntry | null> {
  const db = await openPersistentCache();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const request = db.transaction(PERSISTENT_CACHE_STORE, 'readonly')
        .objectStore(PERSISTENT_CACHE_STORE).get(key);
      request.onsuccess = () => {
        const entry = request.result as PersistentCacheEntry | undefined;
        resolve(usablePersistentEntry(entry));
      };
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

async function writePersistentCache(key: string, result: PlaceSearchResult): Promise<void> {
  const db = await openPersistentCache();
  if (!db) return;
  const now = Date.now();
  const ttl = result.features.length ? PERSISTENT_POSITIVE_TTL_MS : PERSISTENT_NEGATIVE_TTL_MS;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PERSISTENT_CACHE_STORE, 'readwrite');
      const store = tx.objectStore(PERSISTENT_CACHE_STORE);
      store.put({ key, version: PLACE_SEARCH_CACHE_VERSION, storedAt: now, expiresAt: now + ttl, result } satisfies PersistentCacheEntry);
      const count = store.count();
      count.onsuccess = () => {
        const excess = count.result - PERSISTENT_CACHE_MAX_ENTRIES;
        if (excess <= 0) return;
        const cursor = store.index('storedAt').openCursor();
        let removed = 0;
        cursor.onsuccess = () => {
          const current = cursor.result;
          if (!current || removed >= excess) return;
          current.delete();
          removed += 1;
          current.continue();
        };
      };
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}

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
  options: { signal?: AbortSignal; lang?: 'ar' | 'en'; city?: string } = {}
): Promise<PlaceSearchResult> {
  const cleanQuery = query.trim();
  if (cleanQuery.length < 2) {
    return { features: [], attribution: '© OpenStreetMap contributors · Photon' };
  }

  const lang = options.lang === 'en' ? 'en' : 'ar';
  const city = String(options.city ?? '').trim();
  const normalizedCity = normalizePlaceText(city);
  // Preserve the pre-context cache key for ordinary searches so the rollout
  // continues to reuse existing IndexedDB entries instead of cold-starting them.
  const cacheKey = normalizedCity
    ? `${lang}:${normalizedCity}:${normalizePlaceText(cleanQuery)}`
    : `${lang}:${normalizePlaceText(cleanQuery)}`;
  const cached = resultCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    // Refresh insertion order so the bounded Map behaves as an LRU.
    resultCache.delete(cacheKey);
    resultCache.set(cacheKey, cached);
    return { ...cached.result, cacheHit: true, providerCalls: 0 };
  }
  if (cached) resultCache.delete(cacheKey);

  const persistent = await readPersistentCache(cacheKey);
  if (persistent) {
    const result = { ...persistent.result, cacheHit: true, providerCalls: 0 };
    resultCache.set(cacheKey, { expiresAt: Math.min(persistent.expiresAt, Date.now() + CLIENT_CACHE_TTL_MS), result });
    while (resultCache.size > CLIENT_CACHE_MAX_ENTRIES) {
      const oldestKey = resultCache.keys().next().value;
      if (!oldestKey) break;
      resultCache.delete(oldestKey);
    }
    return result;
  }

  const response = await fetch(PLACE_SEARCH_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: cleanQuery, city, lang }),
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
    searchMode: payload.searchMode === 'expanded'
      ? 'expanded'
      : payload.searchMode === 'gazetteer'
        ? 'gazetteer'
        : 'standard',
    needsClarification: payload.needsClarification === true,
    clarificationQuestion: typeof payload.clarificationQuestion === 'string' ? payload.clarificationQuestion : undefined,
  };

  resultCache.set(cacheKey, { expiresAt: Date.now() + CLIENT_CACHE_TTL_MS, result });
  // IndexedDB survives reloads; failure/quota/private-mode is deliberately non-fatal.
  void writePersistentCache(cacheKey, result);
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
  /** The same endpoint plus a terminal the customer names. The building stays in the label. */
  terminalAliases?: string[];
  localityAliases: string[];
}> = [
  {
    endpoint: 'مطار برج العرب الدولي',
    aliases: [
      'مطار الإسكندرية الدولي',
      'مطار برج العرب الدولي',
      'Alexandria International Airport',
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
    // A terminal is the airport plus the building the customer lands in: the
    // price is the airport's and the office still reads the terminal.
    terminalAliases: [
      'مطار القاهرة الدولي - مبنى 1',
      'مطار القاهرة الدولي - مبنى 2',
      'مطار القاهرة الدولي - مبنى 3',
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
  const normalizedName = normalizePlaceText(name);

  // An area record (district or city centroid) is not an address. Keep the
  // label readable and never let it look like a priced route endpoint.
  if (feature.precision === 'approximate') {
    const areaLabel = city && normalizePlaceText(city) !== normalizedName ? `${name}، ${city}` : name;
    return areaLabel || 'موقع محدد';
  }
  const distinctAddressParts = address
    .split(/[،,|]/)
    .map((part) => part.trim())
    .filter((part) => {
      const normalizedPart = normalizePlaceText(part);
      return normalizedPart && normalizedPart !== normalizedName;
    });
  let fallbackDetail = distinctAddressParts.join(', ');
  if (!fallbackDetail && address && normalizedName) {
    const leadingName = address.slice(0, name.length);
    if (normalizePlaceText(leadingName) === normalizedName) {
      fallbackDetail = address.slice(name.length).replace(/^[\s،,|—–-]+/, '').trim();
    }
  }
  if (!fallbackDetail && city && normalizePlaceText(city) !== normalizedName) {
    fallbackDetail = city;
  }
  fallbackDetail ||= 'موقع محدد';

  const activeEndpoints = new Set(
    pricingRules
      .filter((rule) => rule.isActive !== false)
      .flatMap((rule) => [rule.origin, rule.destination])
      .filter((endpoint): endpoint is string => Boolean(endpoint?.trim()))
      .map((endpoint) => normalizePlaceText(endpoint))
  );

  for (const alias of APPROVED_ENDPOINT_ALIASES) {
    const matchedTerminal = (alias.terminalAliases ?? []).find(
      (candidate) => normalizePlaceText(candidate) === normalizedName
    );
    const aliasMatches = Boolean(matchedTerminal) || alias.aliases.some(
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
      if (configuredEndpoint) return matchedTerminal ?? configuredEndpoint;
    }
  }

  // Never let an unverified POI name accidentally equal a priced route endpoint.
  return `${name} — ${fallbackDetail}`;
}

/** Resolve a Photon result to an Egyptian operational city using geocoder locality/admin-area evidence. */
export function inferEgyptianCityLabel(feature: Pick<PlaceSearchFeature, 'city' | 'state' | 'address'> & { country?: string }): string {
  const locality = normalizePlaceText(feature.city);
  const adminArea = normalizePlaceText(feature.state);
  const address = normalizePlaceText(feature.address);
  const has = (source: string, ...terms: string[]) =>
    terms.some((term) => source.includes(normalizePlaceText(term)));

  // Keep Borg El Arab distinct from Alexandria city while grouping Alexandria
  // districts such as Smouha under the governorate when Photon returns the district.
  if (has(locality, 'Borg El Arab', 'برج العرب')) return 'برج العرب';

  // Structured locality/admin-area fields take precedence over free-form address
  // text, preventing a street name from overriding the actual city.
  if (has(adminArea, 'Alexandria Governorate', 'محافظة الاسكندرية', 'Alexandria')) return 'الإسكندرية';
  if (has(adminArea, 'Cairo Governorate', 'محافظة القاهرة', 'Cairo')) return 'القاهرة';
  if (has(adminArea, 'Giza Governorate', 'محافظة الجيزة', 'Giza')) return 'الجيزة';

  if (has(locality, 'Alexandria', 'الاسكندرية')) return 'الإسكندرية';
  if (has(locality, 'Cairo', 'القاهرة')) return 'القاهرة';
  if (has(locality, 'Giza', 'الجيزة')) return 'الجيزة';
  if (has(locality, 'New Alamein', 'Alamein', 'العلمين')) return 'العلمين';
  if (has(locality, 'Hurghada', 'الغردقة')) return 'الغردقة';
  if (has(locality, 'Sharm El Sheikh', 'شرم الشيخ')) return 'شرم الشيخ';

  const localityCityLabels: Array<[string[], string]> = [
    [['Mansoura', 'المنصورة'], 'المنصورة'],
    [['Tanta', 'طنطا'], 'طنطا'],
    [['Damanhour', 'دمنهور'], 'دمنهور'],
    [['Kafr El Sheikh', 'كفر الشيخ'], 'كفر الشيخ'],
    [['Zagazig', 'الزقازيق'], 'الزقازيق'],
    [['Ismailia', 'الإسماعيلية', 'الاسماعيلية'], 'الإسماعيلية'],
    [['Port Said', 'بورسعيد'], 'بورسعيد'],
    [['Suez', 'السويس'], 'السويس'],
    [['Damietta', 'دمياط'], 'دمياط'],
    [['Beni Suef', 'بني سويف'], 'بني سويف'],
    [['Minya', 'المنيا'], 'المنيا'],
    [['Assiut', 'أسيوط', 'اسيوط'], 'أسيوط'],
    [['Sohag', 'سوهاج'], 'سوهاج'],
    [['Qena', 'قنا'], 'قنا'],
    [['Luxor', 'الأقصر', 'الاقصر'], 'الأقصر'],
    [['Aswan', 'أسوان', 'اسوان'], 'أسوان'],
    [['Faiyum', 'Fayoum', 'الفيوم'], 'الفيوم'],
    [['Marsa Matruh', 'مرسى مطروح', 'مطروح'], 'مرسى مطروح'],
    [['El Arish', 'العريش'], 'العريش'],
    [['Dahab', 'دهب'], 'دهب'],
    [['Nuweiba', 'نويبع'], 'نويبع'],
    [['Safaga', 'سفاجا'], 'سفاجا'],
    [['Marsa Alam', 'مرسى علم'], 'مرسى علم'],
    [['Ras Sudr', 'رأس سدر', 'راس سدر'], 'رأس سدر'],
    [['El Tor', 'At Tur', 'الطور'], 'الطور'],
    [['Kharga', 'الخارجة'], 'الخارجة'],
    [['Dakhla', 'الداخلة'], 'الداخلة'],
  ];
  for (const [aliases, label] of localityCityLabels) {
    if (aliases.some((alias) => has(locality, alias))) return label;
  }

  // Address fallback is used only when structured city/admin-area fields are absent.
  if (!locality && !adminArea) {
    if (has(address, 'Alexandria', 'الاسكندرية')) return 'الإسكندرية';
    if (has(address, 'Cairo', 'القاهرة')) return 'القاهرة';
    if (has(address, 'Giza', 'الجيزة')) return 'الجيزة';
    if (has(address, 'Alamein', 'العلمين')) return 'العلمين';
  }

  // Curated district fallback is used only with explicit Egypt country evidence.
  const country = normalizePlaceText(feature.country ?? '');
  const knownAlexandriaDistricts = [
    'الشاطبي', 'shatby', 'shatbi', 'شاطبي', 'نادي سبورتنج', 'سبورتنج', 'sporting club', 'sporting',
    'باب شرق', 'باب شرقي', 'باب شرقى', 'bab sharq', 'bab sharaq',
    'وابور المياه', 'وابور المياة', 'wabour el meyah', 'wabour al meyah', 'wabour el miyah',
    'سموحة', 'smouha', 'سيدي جابر', 'sidi gaber', 'سان ستيفانو', 'san stefano',
    'جليم', 'gleem', 'لوران', 'loran', 'ميامي', 'miami', 'المندرة', 'mandara',
    'المنتزه', 'montaza', 'المعمورة', 'maamoura', 'العجمي', 'agami', 'كفر عبده', 'kafr abdo',
    'فلمنج', 'fleming', 'راس التين', 'ras el tin',
  ];
  const knownCairoDistricts = [
    'ميدان التحرير', 'tahrir square', 'وسط البلد', 'downtown cairo', 'مدينة نصر', 'nasr city',
    'مصر الجديدة', 'heliopolis', 'المعادي', 'maadi', 'الزمالك', 'zamalek',
    'الدقي', 'dokki', 'المهندسين', 'mohandessin', 'التجمع الخامس', 'fifth settlement',
    'القاهرة الجديدة', 'new cairo', 'الرحاب', 'rehab', 'مدينتي', 'madinaty',
  ];
  const geographicEvidence = normalizePlaceText([feature.city, feature.address].join(' '));
  if (has(country, 'Egypt', 'مصر')) {
    if (knownAlexandriaDistricts.some((district) => geographicEvidence.includes(normalizePlaceText(district)))) return 'الإسكندرية';
    if (knownCairoDistricts.some((district) => geographicEvidence.includes(normalizePlaceText(district)))) return 'القاهرة';
  }
  return '';
}

export function clearPlaceSearchCacheForTests(): void {
  resultCache.clear();
  persistentDbPromise = null;
}
