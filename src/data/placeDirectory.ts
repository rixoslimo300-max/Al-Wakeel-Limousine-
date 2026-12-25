/**
 * A versioned, offline directory of Egyptian places: governorate -> city -> area.
 *
 * Built for the booking form's suggestions. The list is practical, not
 * exhaustive: the governorates and their main cities first, then the areas
 * customers actually type in Alexandria and Greater Cairo.
 *
 * Provenance: compiled on 2026-12-19 from the booking research in this repo and
 * cross-checked against the OpenStreetMap extract that
 * workers/place-search/gazetteer.js is built from (© OpenStreetMap
 * contributors, ODbL). Names OpenStreetMap does not carry as a settlement are
 * kept because customers use them, and are labelled the same way.
 *
 * Two rules this file keeps:
 *   1. No coordinates. An area is not a doorstep, so a directory choice can
 *      never become a pickup point; only the provider search returns points.
 *   2. No prices. Prices stay server-side and keyed by the route endpoints; a
 *      directory id is an identity, never a tariff.
 *
 * Bump PLACE_DIRECTORY_VERSION whenever an entry changes, and keep ids stable
 * once anything outside this file refers to them. A second entry change on the same
 * day keeps the date and adds a suffix (2026-12-20.2).
 */

export const PLACE_DIRECTORY_VERSION = '2026-12-25.3';

export type DirectoryPlaceKind = 'city' | 'area';

export interface DirectoryPlace {
  /** Stable opaque id: `eg:<governorate>:<city>:<name>`. */
  id: string;
  name: string;
  nameEn?: string;
  /** Extra spellings people type. Letter variants are normalised separately. */
  aliases?: string[];
  /**
   * Listed so a customer can write the name, but the fare for it is not
   * approved: picking or typing it must not confirm the city for pricing, so
   * the route keeps asking for a price review exactly as it did before the
   * area was listed. Only an approved fare decision clears this.
   */
  pricingReview?: true;
  /**
   * A short address the owner confirmed, shown under the name in the
   * suggestions so the customer recognises the place. Text only: it is never
   * a coordinate, never a fare and never a pickup point.
   */
  address?: string;
  kind: DirectoryPlaceKind;
  city: string;
  governorate: string;
}

/** The 27 governorates, in the order the picker shows them. */
export const GOVERNORATES: readonly string[] = [
  "الإسكندرية",
  "البحيرة",
  "مطروح",
  "كفر الشيخ",
  "الدقهلية",
  "دمياط",
  "بورسعيد",
  "الغربية",
  "المنوفية",
  "الشرقية",
  "القاهرة",
  "القليوبية",
  "الجيزة",
  "الإسماعيلية",
  "السويس",
  "شمال سيناء",
  "جنوب سيناء",
  "بني سويف",
  "الفيوم",
  "المنيا",
  "أسيوط",
  "سوهاج",
  "قنا",
  "الأقصر",
  "أسوان",
  "البحر الأحمر",
  "الوادي الجديد",
];


