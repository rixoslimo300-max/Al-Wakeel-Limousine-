import {
  GOVERNORATES,
  PLACE_DIRECTORY_VERSION,
  type DirectoryPlace,
} from '../data/placeDirectory';

export { GOVERNORATES, PLACE_DIRECTORY_VERSION };
export type { DirectoryPlace };

/**
 * Offline search over the versioned place directory.
 *
 * Everything here runs on the device: no network call, no provider quota and no
 * AI request. The provider search in `placeSearch.ts` stays the fallback for
 * exact addresses, landmarks and anything the directory does not carry.
 *
 * The list itself lives in `src/data/placeDirectoryPlaces.ts` and is fetched as
 * its own chunk the first time the booking form shows an address field, so the
 * form bundle does not carry every name. `loadPlaceDirectory()` fetches it
 * once; every call below answers from that cache afterwards.
 */

/** Arabic letter and digit normalisation shared by the directory and its search. */
export function normalizeDirectoryText(value: string): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\u0640/g, '')
    .toLowerCase()
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The key two spellings of one name have to share to be the same place.
 *
 * Customers write a place name more than one way, and none of the differences
 * change which place they mean:
 *
 *   - the definite article is dropped or added: «عجمي» for «العجمي»;
 *   - a foreign v is written with ڤ: «ماونتن ڤيو» for «ماونتن فيو»;
 *   - two words are typed joined: «ابوقير» for «أبو قير».
 *
 * So beside the exact text the search also compares this looser key. It is
 * only ever a second chance for the matcher: it never changes which city the
 * booking prices, and an entry that carries the typed text itself still comes
 * first.
 */
export function looseMatchKey(value: string): string {
  return normalizeDirectoryText(value)
    .replace(/\u06A4/g, '\u0641')
    .replace(/\u067E/g, '\u0628')
    .replace(/\u0686/g, '\u062C')
    .replace(/\u06AF/g, '\u0643')
    .split(' ')
    .map((word) => (word.length > 3 && word.startsWith('\u0627\u0644') ? word.slice(2) : word))
    .join(' ');
}

/**
 * The same key with the spaces taken out, for a name typed as one word.
 *
 * Only whole-name comparisons use it: run as a substring test it would read
 * «مجمع اديان» as «معادي».
 */
export function compactMatchKey(value: string): string {
  return looseMatchKey(value).replace(/\s+/g, '');
}

/**
 * The name as typed, with the spaces taken out and every article kept.
 *
 * «برج العرب» typed as «برجالعرب» keeps the article of its second word, and a
 * joined spelling has no word start left to strip it from. Comparing the
 * unstripped joined form as a whole name covers that without letting the
 * article out of the comparison anywhere else.
 */
export function joinedMatchKey(value: string): string {
  return normalizeDirectoryText(value)
    .replace(/\u06A4/g, '\u0641')
    .replace(/\u067E/g, '\u0628')
    .replace(/\u0686/g, '\u062C')
    .replace(/\u06AF/g, '\u0643')
    .replace(/\s+/g, '');
}

/**
 * Whether two spellings are one typing slip apart: a wrong, missing, extra or
 * swapped letter. Customers type «الاسكندرييه» for «الإسكندرية» and «الماعدي»
 * for «المعادي», and neither is a different place.
 */
function withinOneEdit(left: string, right: string): boolean {
  if (left === right) return true;
  // The length check runs on the strings first: it settles most pairs without
  // splitting either side into characters.
  if (Math.abs(left.length - right.length) > 1) return false;
  const a = [...left];
  const b = [...right];
  if (!a.length || !b.length) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length === b.length) {
      // A swapped pair is one slip, not two.
      if (a[i + 1] === b[j] && a[i] === b[j + 1]) {
        i += 2;
        j += 2;
        continue;
      }
      i++;
      j++;
      continue;
    }
    if (a.length > b.length) i++;
    else j++;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/**
 * One typing slip, and the first letter still where the customer put it.
 *
 * Without the first letter the list fills with other places that share the
 * middle of the word: «نموحه» would answer «سموحة».
 */
function isOneSlipApart(candidate: string, query: string): boolean {
  // Four letters is the shortest name a slip can still leave recognisable.
  if (candidate.length < 5 || query.length < 4) return false;
  if (candidate[0] !== query[0]) return false;
  return withinOneEdit(candidate, query);
}

/**
 * Whether the typed words are all in the entry, in any order and with a word
 * in front that the name does not carry.
 *
 * Customers write «شارع سيدي جابر» for «سيدي جابر», and «جابر سيدي» happens too.
 * A word matches when it is the start of one of the entry's words, so «سيد»
 * still reaches «سيدي» without letting a stray letter through.
 */
function hasEveryWord(entry: IndexedPlace, tokens: readonly string[]): boolean {
  return tokens.every((token) => entry.words.some((word) => word.startsWith(token)));
}

/**
 * The name's own words all appear in what was typed, in any order: the customer
 * put a word in front that the name does not carry («شارع سيدي جابر», «مطار برج
 * العرب»). Ranked below hasEveryWord, so a name that carries every typed word
 * still comes first.
 */
function fitsInTypedWords(entry: IndexedPlace, tokens: readonly string[]): boolean {
  // Only the words in the script the customer is typing in: the English name
  // of a listed place can never be part of an Arabic query.
  const arabic = /[\u0600-\u06FF]/.test(tokens[0] ?? '');
  const words = entry.words.filter(
    (word) => word.length >= 2 && /[\u0600-\u06FF]/.test(word) === arabic
  );
  if (!words.length) return false;
  // The name's own word has to be typed in full: «شارع سيدي جابر» carries
  // «سيدي» and «جابر», while «فيو» alone is not «فيكتوريا».
  return words.every((word) => tokens.includes(word));
}

interface IndexedPlace {
  place: DirectoryPlace;
  name: string;
  nameEn: string;
  aliases: string[];
  city: string;
  governorate: string;
  looseName: string;
  looseNameEn: string;
  looseAliases: string[];
  compactName: string;
  compactNameEn: string;
  compactAliases: string[];
  joinedName: string;
  joinedNameEn: string;
  joinedAliases: string[];
  /** Every word the entry answers to, for a query whose words are all there. */
  words: string[];
}

let PLACES: readonly DirectoryPlace[] = [];
let INDEX: IndexedPlace[] = [];
let loadPromise: Promise<void> | null = null;

function indexPlaces(places: readonly DirectoryPlace[]) {
  PLACES = places;
  INDEX = places.map((place) => ({
    place,
    name: normalizeDirectoryText(place.name),
    nameEn: normalizeDirectoryText(place.nameEn ?? ''),
    aliases: (place.aliases ?? []).map(normalizeDirectoryText).filter(Boolean),
    city: normalizeDirectoryText(place.city),
    governorate: normalizeDirectoryText(place.governorate),
    looseName: looseMatchKey(place.name),
    looseNameEn: looseMatchKey(place.nameEn ?? ''),
    looseAliases: (place.aliases ?? []).map(looseMatchKey).filter(Boolean),
    compactName: compactMatchKey(place.name),
    compactNameEn: compactMatchKey(place.nameEn ?? ''),
    compactAliases: (place.aliases ?? []).map(compactMatchKey).filter(Boolean),
    joinedName: joinedMatchKey(place.name),
    joinedNameEn: joinedMatchKey(place.nameEn ?? ''),
    joinedAliases: (place.aliases ?? []).map(joinedMatchKey).filter(Boolean),
    words: [...new Set(
      [place.name, place.nameEn ?? '', ...(place.aliases ?? [])]
        .flatMap((spelling) => looseMatchKey(spelling).split(' '))
        .filter(Boolean)
    )],
  }));
}

/** Whether the place list is already in memory. */
export function isPlaceDirectoryLoaded(): boolean {
  return INDEX.length > 0;
}

/**
 * Fetch the place list once and keep it. Safe to call from every field: the
 * chunk is requested a single time and every later call resolves immediately.
 */
export function loadPlaceDirectory(): Promise<void> {
  if (INDEX.length > 0) return Promise.resolve();
  if (!loadPromise) {
    loadPromise = import('../data/placeDirectoryPlaces')
      .then((module) => {
        indexPlaces(module.DIRECTORY_PLACES);
      })
      .catch((error) => {
        // Let the next attempt try again rather than caching a failure.
        loadPromise = null;
        throw error;
      });
  }
  return loadPromise;
}

/** The loaded entries, for callers that need the whole list. */
export function loadedDirectoryPlaces(): readonly DirectoryPlace[] {
  return PLACES;
}

/** Tests inject the list directly so they stay synchronous. */
export function setPlaceDirectoryForTests(places: readonly DirectoryPlace[]): void {
  indexPlaces(places);
}

/**
 * Customers often type «كومباوند» (or «كمبوند», «compound») in front of the name
 * they mean, as in «كومباوند انطونيويادس». The word says nothing about which
 * place it is, so it is dropped before the name is looked up.
 */
const COMPOUND_WORD = /^(?:كومباوند|كمباوند|كومبوند|كمبوند|compound)(?:\s+|$)/;

function stripCompoundWord(query: string): string {
  return query.replace(COMPOUND_WORD, '');
}

/** The office's own governorate first, then the capital, then everywhere else. */
const HOME_GOVERNORATES = ['الإسكندرية', 'القاهرة'];

function homeGovernorateRank(place: DirectoryPlace): number {
  const index = HOME_GOVERNORATES.indexOf(place.governorate);
  return index === -1 ? HOME_GOVERNORATES.length : index;
}

/**
 * How well one entry answers the typed text; -1 means it does not answer at all.
 *
 * The exact spellings are tried first, then the looser key, so an entry that
 * carries the typed text itself always outranks one that only matches once the
 * article, a letter variant or a missing space is ignored.
 */
function scoreOf(
  entry: IndexedPlace,
  query: string,
  looseQuery: string,
  compactQuery: string,
  joinedQuery: string,
  typoQuery: string,
  wordTokens: readonly string[] | null
): number {
  if (entry.name === query) return 0;
  if (entry.nameEn && entry.nameEn === query) return 1;
  if (entry.aliases.includes(query)) return 2;
  if (looseQuery.length >= 2) {
    if (entry.looseName === looseQuery) return 3;
    if (entry.looseNameEn === looseQuery || entry.looseAliases.includes(looseQuery)) return 4;
  }
  if (compactQuery.length >= 2) {
    if (entry.compactName === compactQuery) return 5;
    if (entry.compactNameEn === compactQuery || entry.compactAliases.includes(compactQuery)) return 6;
  }
  if (joinedQuery.length >= 2) {
    if (entry.joinedName === joinedQuery) return 7;
    if (entry.joinedNameEn === joinedQuery || entry.joinedAliases.includes(joinedQuery)) return 8;
  }
  if (entry.name.startsWith(query)) return 9;
  if (entry.nameEn.startsWith(query) || entry.aliases.some((alias) => alias.startsWith(query))) return 10;
  if (entry.name.includes(query)) return 11;
  if (looseQuery.length >= 2) {
    if (entry.looseName.startsWith(looseQuery)) return 12;
    if (entry.looseName.includes(looseQuery)) return 13;
  }
  if (wordTokens) {
    if (hasEveryWord(entry, wordTokens)) return 14;
    if (fitsInTypedWords(entry, wordTokens)) return 15;
  }
  if (looseQuery.length >= 2) {
    if (
      entry.looseNameEn.includes(looseQuery) ||
      entry.looseAliases.some((alias) => alias.includes(looseQuery))
    ) {
      return 16;
    }
  }
  if (entry.nameEn.includes(query) || entry.aliases.some((alias) => alias.includes(query))) return 17;
  if (typoQuery) {
    // Compared without the spaces: a slip lands in the middle of a word, and a
    // two-word name typed joined would otherwise read as two slips.
    if (
      isOneSlipApart(entry.compactName, typoQuery) ||
      isOneSlipApart(entry.joinedName, typoQuery)
    ) {
      return 18;
    }
    if (
      isOneSlipApart(entry.compactNameEn, typoQuery) ||
      isOneSlipApart(entry.joinedNameEn, typoQuery) ||
      entry.compactAliases.some((alias) => isOneSlipApart(alias, typoQuery)) ||
      entry.joinedAliases.some((alias) => isOneSlipApart(alias, typoQuery))
    ) {
      return 19;
    }
  }
  return -1;
}

export interface DirectorySearchOptions {
  /** City the booking already knows about. Matches there rank first. */
  city?: string;
  limit?: number;
  /** Restrict the result to one city instead of only ranking it first. */
  strictCity?: boolean;
}

/**
 * Rank directory entries for a typed query.
 *
 * A city match beats an area match at the same score, so typing «الإسكندرية»
 * offers the priced city first and its neighbourhoods after it.
 */
export function searchPlaceDirectory(query: string, options: DirectorySearchOptions = {}): DirectoryPlace[] {
  const cleanQuery = stripCompoundWord(normalizeDirectoryText(query));
  if (cleanQuery.length < 2) return [];
  const looseQuery = stripCompoundWord(looseMatchKey(query));
  const compactQuery = stripCompoundWord(compactMatchKey(query));
  const joinedQuery = stripCompoundWord(joinedMatchKey(query));
  // The typo key keeps the typed first letter: a query that starts differently
  // is a different name, not a slip.
  const typoQuery = compactQuery.length >= 4 ? compactQuery : '';
  // Two words or more, in the order typed or any other: «شارع سيدي جابر» and
  // «جابر سيدي» both mean the listed «سيدي جابر».
  const wordTokens = looseQuery.includes(' ') ? looseQuery.split(' ').filter((token) => token.length >= 2) : null;
  const limit = options.limit ?? 6;
  const cityKey = normalizeDirectoryText(options.city ?? '');
  const queryLength = cleanQuery.length;

  const scored: Array<{ entry: IndexedPlace; score: number; sameCity: boolean }> = [];
  for (const entry of INDEX) {
    const score = scoreOf(entry, cleanQuery, looseQuery, compactQuery, joinedQuery, typoQuery, wordTokens);
    if (score < 0) continue;
    const sameCity = Boolean(cityKey) && entry.city === cityKey;
    if (options.strictCity && cityKey && !sameCity) continue;
    scored.push({ entry, score, sameCity });
  }

  scored.sort((left, right) => {
    if (left.sameCity !== right.sameCity) return left.sameCity ? -1 : 1;
    if (left.score !== right.score) return left.score - right.score;
    // Among equally good slips, the name closest in length to what was typed
    // is the one the customer most likely meant.
    if (left.score >= 16) {
      const leftGap = Math.abs(left.entry.place.name.length - queryLength);
      const rightGap = Math.abs(right.entry.place.name.length - queryLength);
      if (leftGap !== rightGap) return leftGap - rightGap;
    }
    const leftCity = left.entry.place.kind === 'city' ? 0 : 1;
    const rightCity = right.entry.place.kind === 'city' ? 0 : 1;
    if (leftCity !== rightCity) return leftCity - rightCity;
    // The office works out of Alexandria. With nothing else to separate two
    // places that share a name («فورسيزونز» is a hotel here and two in Cairo),
    // its own governorate comes first, then the capital. It is only a tie-break:
    // a city the form already knows still wins above this.
    const leftHome = homeGovernorateRank(left.entry.place);
    const rightHome = homeGovernorateRank(right.entry.place);
    if (leftHome !== rightHome) return leftHome - rightHome;
    return left.entry.place.name.length - right.entry.place.name.length;
  });

  const results = scored.slice(0, limit).map((item) => item.entry.place);
  // A city the form already knows narrows the list to that city's areas. A
  // whole city is not an area of another one, so when the strict pass answers
  // nothing the typed name is still allowed to reach a city entry: «مطار برج
  // العرب» names برج العرب, which is a city, not a district of الإسكندرية. An
  // area or a hotel from another city stays out, exactly as before.
  if (!results.length && options.strictCity && cityKey) {
    return searchPlaceDirectory(query, { ...options, strictCity: false })
      .filter((place) => place.kind === 'city');
  }
  return results;
}

export function findDirectoryPlaceById(id: string): DirectoryPlace | undefined {
  return PLACES.find((place) => place.id === id);
}

/** Cities grouped by governorate, for the dependent city picker. */
export function listCitiesByGovernorate(): Array<{ governorate: string; cities: string[] }> {
  return GOVERNORATES.map((governorate) => ({
    governorate,
    cities: PLACES
      .filter((place) => place.kind === 'city' && place.governorate === governorate)
      .map((place) => place.name),
  })).filter((group) => group.cities.length > 0);
}

/** Areas of one city, for the second step of the picker. */
export function listAreasForCity(city: string): DirectoryPlace[] {
  const cityKey = normalizeDirectoryText(city);
  if (!cityKey) return [];
  return PLACES.filter(
    (place) => place.kind === 'area' && normalizeDirectoryText(place.city) === cityKey
  );
}

/**
 * What a directory choice writes into the address field.
 *
 * The city alone is written exactly as the priced route endpoints spell it, so
 * a city choice still matches the server's fixed prices. An area is written as
 * «area، city» so it can never be mistaken for a priced endpoint or a point.
 */
export function formatDirectoryPlaceLabel(place: DirectoryPlace): string {
  const name = place.name.trim();
  const city = place.city.trim();
  if (!city || normalizeDirectoryText(city) === normalizeDirectoryText(name)) return name;
  return `${name}، ${city}`;
}

/** The listed area of a city with exactly this name, when the directory has one. */
export function findListedArea(city: string, district: string): DirectoryPlace | undefined {
  const cityKey = normalizeDirectoryText(city);
  const nameKey = normalizeDirectoryText(district);
  if (!cityKey || !nameKey) return undefined;
  return PLACES.find(
    (place) =>
      place.kind === 'area' &&
      normalizeDirectoryText(place.city) === cityKey &&
      normalizeDirectoryText(place.name) === nameKey
  );
}

/**
 * Whether picking this area may confirm its city for pricing.
 *
 * An area listed with `pricingReview` is there so a customer can write the
 * name, not to carry a fare: the route keeps asking for a price review exactly
 * as it did before the area was listed.
 */
export function areaConfirmsCity(place: DirectoryPlace): boolean {
  return place.kind === 'area' && place.pricingReview !== true;
}

/**
 * Whether choosing this entry may confirm its city for pricing.
 *
 * Anything listed with `pricingReview` is there so a customer can write the
 * name, never to carry a fare: the route keeps asking for a price review
 * exactly as it did before the name was listed. That holds for a whole city
 * too, so a newly listed destination cannot start pricing a route by itself.
 */
export function placeConfirmsCity(place: DirectoryPlace): boolean {
  return place.pricingReview !== true;
}

/**
 * Whether a district still belongs to a city after the city changes.
 *
 * A district written for another city would otherwise stay on screen next to
 * the new city, so the field is cleared instead.
 */
export function districtSurvivesCityChange(city: string, district: string): boolean {
  const name = district.trim();
  if (!name) return true;
  return listAreasForCity(city).some(
    (area) => normalizeDirectoryText(area.name) === normalizeDirectoryText(name)
  );
}

/** Whether a directory entry is a whole city rather than an area inside one. */
export function isWholeCity(place: DirectoryPlace): boolean {
  return place.kind === 'city';
}
