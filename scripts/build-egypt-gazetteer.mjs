import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const EGYPT_BOUNDS = { minLon: 24.5, maxLon: 37.5, minLat: 21.5, maxLat: 31.9 };

export function normalizeGazetteerText(value) {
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

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function aliasesFrom(properties) {
  const values = [
    properties['name:ar'], properties['name:en'], properties.alt_name,
    properties['alt_name:ar'], properties['alt_name:en'], properties.short_name,
    properties['official_name:ar'], properties['official_name:en'],
  ];
  if (Array.isArray(properties.aliases)) values.push(...properties.aliases);
  else if (typeof properties.aliases === 'string') values.push(...properties.aliases.split(';'));
  return [...new Set(values.map(text).filter(Boolean))];
}

export function buildEgyptGazetteer(featureCollection, metadata) {
  if (featureCollection?.type !== 'FeatureCollection' || !Array.isArray(featureCollection.features)) {
    throw new TypeError('Input must be a GeoJSON FeatureCollection');
  }
  for (const field of ['source', 'license', 'attribution', 'retrievedAt']) {
    if (!text(metadata?.[field])) throw new TypeError(`Missing provenance field: ${field}`);
  }
  if (metadata.countryCode !== 'EG' || metadata.extractBoundaryVerified !== true) {
    throw new TypeError('An explicitly verified Egypt-only source extract is required');
  }
  if (!Number.isFinite(Date.parse(metadata.retrievedAt))) {
    throw new TypeError('retrievedAt must be a valid ISO-compatible date');
  }

  const records = new Map();
  const rejected = { missingId: 0, missingName: 0, unverifiedCountry: 0, invalidGeometry: 0, outsideEgypt: 0 };

  for (const feature of featureCollection.features) {
    const p = feature?.properties ?? {};
    const id = text(p.id) || (p.osm_type && p.osm_id ? `${p.osm_type}:${p.osm_id}` : '');
    if (!id) { rejected.missingId++; continue; }

    const name = text(p.name) || text(p['name:ar']) || text(p['name:en']);
    if (!name) { rejected.missingName++; continue; }

    const rawCountry = p.country ?? p['addr:country'] ?? p.country_code;
    if (rawCountry !== undefined && rawCountry !== null && text(rawCountry)) {
      const country = normalizeGazetteerText(rawCountry);
      if (!['egypt', 'masr', 'مصر', 'eg'].includes(country)) {
        rejected.unverifiedCountry++;
        continue;
      }
    } else if (metadata.extractBoundaryVerified !== true || metadata.countryCode !== 'EG') {
      rejected.unverifiedCountry++;
      continue;
    }

    const coordinates = feature?.geometry?.type === 'Point' ? feature.geometry.coordinates : null;
    if (!Array.isArray(coordinates) || coordinates.length < 2 ||
        !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) {
      rejected.invalidGeometry++; continue;
    }
    const [longitude, latitude] = coordinates;
    if (longitude < EGYPT_BOUNDS.minLon || longitude > EGYPT_BOUNDS.maxLon ||
        latitude < EGYPT_BOUNDS.minLat || latitude > EGYPT_BOUNDS.maxLat) {
      rejected.outsideEgypt++; continue;
    }

    const nameAr = text(p['name:ar']);
    const nameEn = text(p['name:en']);
    const aliases = [...new Set([nameAr, nameEn, ...aliasesFrom(p)]
      .filter(Boolean)
      .map((alias) => alias.trim())
      .filter((alias) => normalizeGazetteerText(alias) !== normalizeGazetteerText(name)))];

    records.set(id, {
      id, name,
      ...(nameAr ? { nameAr } : {}),
      ...(nameEn ? { nameEn } : {}),
      aliases,
      category: text(p.category) || text(p.amenity) || text(p.shop) || text(p.tourism) || text(p.place),
      city: text(p.city) || text(p['addr:city']),
      governorate: text(p.state) || text(p.governorate) || text(p['addr:state']),
      latitude, longitude,
      provenance: {
        source: metadata.source,
        license: metadata.license,
        attribution: metadata.attribution,
        retrievedAt: metadata.retrievedAt,
        countryCode: metadata.countryCode,
      },
    });
  }

  const places = [...records.values()].sort((a, b) => a.id.localeCompare(b.id));
  return {
    schemaVersion: 1,
    countryCode: 'EG',
    bounds: EGYPT_BOUNDS,
    generatedAt: new Date(metadata.retrievedAt).toISOString(),
    count: places.length,
    places,
    rejected,
  };
}

async function main() {
  const [, , inputPath, outputPath, source, license, attribution, retrievedAt, boundaryFlag] = process.argv;
  if (![inputPath, outputPath, source, license, attribution, retrievedAt].every(Boolean) ||
      boundaryFlag !== '--verified-egypt-extract') {
    throw new Error('Usage: node scripts/build-egypt-gazetteer.mjs <input.geojson> <output.json> <source> <license> <attribution> <retrievedAt-ISO> --verified-egypt-extract');
  }
  const input = JSON.parse(await readFile(resolve(inputPath), 'utf8'));
  const output = buildEgyptGazetteer(input, {
    source, license, attribution, retrievedAt,
    countryCode: 'EG',
    extractBoundaryVerified: true,
  });
  await writeFile(resolve(outputPath), JSON.stringify(output));
  process.stdout.write(`Built ${output.count} verified Egypt point records; rejected: ${JSON.stringify(output.rejected)}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  main().catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
}
