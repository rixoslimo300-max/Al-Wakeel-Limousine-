import { inferEgyptianCityLabel, type PlaceSearchFeature } from './placeSearch';
import {
  compactMatchKey,
  joinedMatchKey,
  loadedDirectoryPlaces,
  looseMatchKey,
  normalizeDirectoryText,
  type DirectoryPlace,
} from './placeDirectory';

/**
 * One rule set for the two suggestion sources the address field merges.
 *
 * The directory is the list the owner approved, so it is always shown first.
 * The provider adds exact places it knows that the list does not, but it is
 * weaker in two ways this module corrects:
 *
 *   1. Its city label is coarse. Photon reports «القاهرة» for a street in
 *      القاهرة الجديدة and «الجيزة» for a place in الشيخ زايد, while the
 *      directory keeps them apart. When the provider's own address text names
 *      a listed city or area, the listed name wins for display.
 *   2. It answers across governorates. Asking for «الأهرامات» can return a
 *      library in الإسكندرية. When the directory already matched a name, a
 *      provider row from a different governorate is dropped instead of
 *      offered under the right answer.
 *
 * Display only: nothing here changes which city the booking prices, and no
 * provider coordinate ever becomes a pickup point.
 */
export interface ProviderSuggestion {
  feature: PlaceSearchFeature;
  /** The city shown in the row: the listed name when the address proves it. */
  cityLabel: string;
}

const cityEntries = () => loadedDirectoryPlaces().filter((place) => place.kind === 'city');
const areaEntries = () => loadedDirectoryPlaces().filter((place) => place.kind === 'area');

function governorateOfCity(city: string): string {
  const key = normalizeDirectoryText(city);
  if (!key) return '';
  const match = cityEntries().find((place) => normalizeDirectoryText(place.name) === key);
  return match ? normalizeDirectoryText(match.governorate) : '';
}

/**
 * The most specific listed name the provider's own text spells out.
 *
 * `skipCity` drops candidates that resolve to the city the provider already
 * named: «القاهرة» inside «شارع ميفيدا, القاهرة» is longer than «ميفيدا» but it
 * says nothing new, while «ميفيدا» tells us the place is in القاهرة الجديدة.
 */
function listedPlaceInText(text: string, skipCity = ''): DirectoryPlace | undefined {
  const haystack = ` ${normalizeDirectoryText(text)} `;
  const skipKey = normalizeDirectoryText(skipCity);
  let best: DirectoryPlace | undefined;
  let bestLength = 0;
  for (const place of [...cityEntries(), ...areaEntries()]) {
    const needle = normalizeDirectoryText(place.name);
    if (needle.length < 4) continue;
    if (!haystack.includes(` ${needle} `)) continue;
    const resolvedCity = place.kind === 'city' ? place.name : place.city;
    if (skipKey && normalizeDirectoryText(resolvedCity) === skipKey) continue;
    if (needle.length > bestLength) {
      best = place;
      bestLength = needle.length;
    }
  }
  return best;
}

/** The city to show for a provider row, preferring the listed spelling. */
export function providerCityLabel(feature: PlaceSearchFeature): string {
  const inferred = inferEgyptianCityLabel(feature);
  const evidence = [feature.name, feature.address, feature.city].filter(Boolean).join(' ');
  const listed = listedPlaceInText(evidence, inferred);
  if (!listed) return inferred;
  const listedCity = listed.kind === 'city' ? listed.name : listed.city;
  const listedGovernorate = normalizeDirectoryText(listed.governorate);
  if (inferred && governorateOfCity(inferred) && governorateOfCity(inferred) !== listedGovernorate) {
    return inferred;
  }
  return listedCity || inferred;
}

/**
 * Every spelling the listed answers go by: the Arabic name, the English name
 * and the aliases, under the same keys the search itself compares.
 *
 * The provider names places in English, so «Abu Qir» is the place the list
 * already shows as «أبو قير»: offering both rows shows the customer one place
 * twice, in two scripts.
 */
function listedSpellings(places: readonly DirectoryPlace[]): Set<string> {
  const keys = new Set<string>();
  for (const place of places) {
    for (const spelling of [place.name, place.nameEn ?? '', ...(place.aliases ?? [])]) {
      if (!spelling) continue;
      keys.add(normalizeDirectoryText(spelling));
      keys.add(looseMatchKey(spelling));
      keys.add(compactMatchKey(spelling));
      keys.add(joinedMatchKey(spelling));
    }
  }
  return keys;
}

/**
 * Filter and label the provider rows that accompany a directory result.
 *
 * `directory` is what the list already matched for the typed query.
 */
export function refineProviderSuggestions(
  directory: readonly DirectoryPlace[],
  features: readonly PlaceSearchFeature[]
): ProviderSuggestion[] {
  const directoryNames = listedSpellings(directory);
  const allowedGovernorates = new Set(directory.map((place) => normalizeDirectoryText(place.governorate)));
  const rows: ProviderSuggestion[] = [];
  for (const feature of features) {
    const nameKey = normalizeDirectoryText(feature.name);
    if (
      directoryNames.has(nameKey) ||
      directoryNames.has(looseMatchKey(feature.name)) ||
      directoryNames.has(compactMatchKey(feature.name)) ||
      directoryNames.has(joinedMatchKey(feature.name))
    ) {
      continue;
    }
    const cityLabel = providerCityLabel(feature);
    if (allowedGovernorates.size > 0) {
      const featureGovernorate = governorateOfCity(cityLabel);
      if (featureGovernorate && !allowedGovernorates.has(featureGovernorate)) continue;
    }
    rows.push({ feature, cityLabel });
  }
  return rows;
}
