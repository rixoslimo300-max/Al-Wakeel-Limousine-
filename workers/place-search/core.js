export function normalizeSearchText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/ـ/g, '')
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function canonicalizePlaceAlias(value) {
  const normalized = normalizeSearchText(value);
  const compact = normalized.replace(/\s/g, '');

  const fourSeasonsAliases = new Set([
    'fourseasons',
    'forseasons',
    'فورسيزون',
    'فورسيزونز',
  ]);

  if (fourSeasonsAliases.has(compact)) {
    return 'four seasons';
  }

  return normalized;
}

export function buildPlaceSearchIdentity({ query, city = '', lang = 'ar', country = 'eg' }) {
  const canonicalQuery = canonicalizePlaceAlias(query);
  const canonicalCity = normalizeSearchText(city);
  const safeLang = lang === 'en' ? 'en' : 'ar';

  return {
    canonicalQuery,
    canonicalCity,
    lang: safeLang,
    country,
    keyMaterial: ['place-search-v1', country, safeLang, canonicalCity, canonicalQuery].join('|'),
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
