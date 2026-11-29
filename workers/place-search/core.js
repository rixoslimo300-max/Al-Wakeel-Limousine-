const CITY_ALIASES = [
  { canonical: 'alexandria', aliases: ['الاسكندريه', 'اسكندريه', 'alexandria', 'alex'] },
  { canonical: 'cairo', aliases: ['القاهره', 'قاهره', 'cairo'] },
  { canonical: 'giza', aliases: ['الجيزه', 'جيزه', 'giza'] },
  { canonical: 'borg el arab', aliases: ['برج العرب', 'borg el arab'] },
  { canonical: 'sharm el sheikh', aliases: ['شرم الشيخ', 'sharm el sheikh', 'sharm'] },
  { canonical: 'hurghada', aliases: ['الغردقه', 'غردقه', 'hurghada'] },
  { canonical: 'alamein', aliases: ['العلمين', 'alamein', 'new alamein'] },
  { canonical: 'north coast', aliases: ['الساحل الشمالي', 'north coast'] },
];

export function normalizeSearchText(value) {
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

export function canonicalizePlaceAlias(value) {
  const normalized = normalizeSearchText(value);
  const compact = normalized.replace(/\s/g, '');

  const fourSeasonsAliases = [
    'fourseasons',
    'forseasons',
    'فورسيزون',
    'فورسيزونز',
  ];

  if (fourSeasonsAliases.some((alias) => compact.includes(alias))) {
    return 'four seasons';
  }

  return normalized;
}

function extractCityFromQuery(normalizedQuery) {
  for (const city of CITY_ALIASES) {
    for (const alias of city.aliases) {
      const normalizedAlias = normalizeSearchText(alias);
      if (normalizedQuery.includes(normalizedAlias)) {
        return { city: city.canonical, query: normalizedQuery.replace(normalizedAlias, ' ').replace(/\s+/g, ' ').trim() };
      }
    }
  }
  return { city: '', query: normalizedQuery };
}

export function canonicalizeCity(value) {
  const normalized = normalizeSearchText(value);
  if (!normalized) return '';

  const match = CITY_ALIASES.find((city) =>
    city.aliases.some((alias) => normalizeSearchText(alias) === normalized)
  );

  return match?.canonical ?? normalized;
}

export function buildPlaceSearchIdentity({ query, city = '', lang = 'ar', country = 'eg' }) {
  const normalizedQuery = normalizeSearchText(query);
  const extracted = extractCityFromQuery(normalizedQuery);
  const canonicalCity = canonicalizeCity(city) || extracted.city;
  const queryWithoutCity = city ? normalizedQuery : extracted.query;
  const canonicalQuery = canonicalizePlaceAlias(queryWithoutCity);
  const safeLang = lang === 'en' ? 'en' : 'ar';

  return {
    canonicalQuery,
    canonicalCity,
    lang: safeLang,
    country,
    keyMaterial: ['place-search-v1', country, canonicalCity, canonicalQuery].join('|'),
  };
}

export function sanitizePhotonFeatures(features) {
  if (!Array.isArray(features)) return [];

  const seen = new Set();
  const output = [];

  for (const feature of features) {
    const properties = feature?.properties ?? {};
    const coordinates = feature?.geometry?.coordinates;

    if (
      !Array.isArray(coordinates) ||
      coordinates.length < 2 ||
      !Number.isFinite(coordinates[0]) ||
      !Number.isFinite(coordinates[1])
    ) {
      continue;
    }

    const name = String(properties.name ?? properties.street ?? properties.city ?? '').trim();
    if (!name) continue;

    const addressParts = [
      properties.housenumber,
      properties.street,
      properties.city,
      properties.state,
      properties.country,
    ].filter((part) => typeof part === 'string' && part.trim());

    const id = properties.osm_type && properties.osm_id
      ? `${properties.osm_type}:${properties.osm_id}`
      : `${coordinates[1].toFixed(5)}:${coordinates[0].toFixed(5)}:${name}`;

    if (seen.has(id)) continue;
    seen.add(id);

    output.push({
      id,
      name,
      address: [...new Set(addressParts)].join(', '),
      city: properties.city ?? '',
      state: properties.state ?? '',
      country: properties.country ?? '',
      latitude: coordinates[1],
      longitude: coordinates[0],
      category: properties.osm_value ?? properties.type ?? '',
    });
  }

  return output;
}
