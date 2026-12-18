// A small, verified local gazetteer for places the online geocoders get wrong.
//
// Every record below was read from OpenStreetMap through the public Nominatim
// API on 2026-12-18 and keeps the OSM element it came from, so any entry can be
// re-checked at https://www.openstreetmap.org/<type>/<id>. Data is ODbL.
//
// Why this file exists: Geoapify and Photon return no district record at all for
// سموحة or العلمين, so the search fell back to a mosque, a pedestrian crossing or
// a tower. A handful of verified records answers those queries immediately and
// without a provider round trip.
//
// `precision` decides what a selection may become:
//   exact       - a real point (library, station). Safe to use as a pickup point.
//   approximate - an area centroid (neighbourhood, city). Never used as an exact
//                 pickup: the customer keeps their own text and adds the detail.

export const GAZETTEER_ATTRIBUTION = '© OpenStreetMap contributors';

export const GAZETTEER = [
  {
    id: 'N:11878324669',
    name: 'سموحة',
    nameEn: 'Smouha',
    aliases: ['سموحه', 'Smouha', 'Smoha', 'Smooha'],
    category: 'place.neighbourhood',
    precision: 'approximate',
    city: 'الإسكندرية',
    governorate: 'الإسكندرية',
    latitude: 31.215679,
    longitude: 29.9421807,
  },
  {
    id: 'W:740670394',
    name: 'سيدي جابر',
    nameEn: 'Sidi Gaber',
    aliases: ['سيدى جابر', 'Sidi Gaber', 'Sidi Gabir'],
    category: 'place.neighbourhood',
    precision: 'approximate',
    city: 'الإسكندرية',
    governorate: 'الإسكندرية',
    latitude: 31.2238448,
    longitude: 29.9372404,
  },
  {
    id: 'W:740758063',
    name: 'سان ستيفانو',
    nameEn: 'San Stefano',
    aliases: ['سان استيفانو', 'San Stefano'],
    category: 'place.neighbourhood',
    precision: 'approximate',
    city: 'الإسكندرية',
    governorate: 'الإسكندرية',
    latitude: 31.2457585,
    longitude: 29.9677195,
  },
  {
    id: 'W:747847278',
    name: 'الزهور',
    nameEn: 'Zohour',
    aliases: ['مساكن الزهور', 'الزهور الإسكندرية', 'El Zohour Alexandria', 'Zohour Alexandria'],
    category: 'place.neighbourhood',
    precision: 'approximate',
    city: 'الإسكندرية',
    governorate: 'الإسكندرية',
    latitude: 31.2753157,
    longitude: 30.0207888,
  },
  {
    id: 'W:757848732',
    name: 'الزهور',
    nameEn: 'El Zohour',
    aliases: ['الزهور بورسعيد', 'El Zohour Port Said', 'Zohour Port Said'],
    category: 'place.neighbourhood',
    precision: 'approximate',
    city: 'بورسعيد',
    governorate: 'بورسعيد',
    latitude: 31.2625692,
    longitude: 32.2655501,
  },
  {
    id: 'W:28825451',
    name: 'مكتبة الإسكندرية',
    nameEn: 'Bibliotheca Alexandrina',
    aliases: ['مكتبه الاسكندريه', 'Bibliotheca Alexandrina', 'Alexandria Library', 'Library of Alexandria'],
    category: 'amenity.library',
    precision: 'exact',
    address: 'شارع الأزهر، الشاطبي، الإسكندرية',
    city: 'الإسكندرية',
    governorate: 'الإسكندرية',
    latitude: 31.2086605,
    longitude: 29.9089329,
  },
  {
    id: 'N:1125997846',
    name: 'محطة مصر',
    nameEn: 'Misr Station',
    aliases: ['محطة مصر الإسكندرية', 'محطه مصر', 'Misr Station Alexandria', 'Alexandria Misr Station'],
    category: 'railway.station',
    precision: 'exact',
    address: 'محطة مصر، الإسكندرية',
    city: 'الإسكندرية',
    governorate: 'الإسكندرية',
    latitude: 31.193363,
    longitude: 29.9067595,
  },
  {
    id: 'N:271864421',
    name: 'محطة مصر رمسيس',
    nameEn: 'Ramses Station',
    aliases: ['محطة مصر', 'محطه مصر', 'محطة رمسيس', 'رمسيس', 'Ramses Station', 'Cairo Ramses Station', 'محطة مصر القاهرة'],
    category: 'railway.station',
    precision: 'exact',
    address: 'محطة رمسيس، الأزبكية، القاهرة',
    city: 'القاهرة',
    governorate: 'القاهرة',
    latitude: 30.0629785,
    longitude: 31.2460533,
  },
  {
    id: 'N:768026937',
    name: 'العلمين',
    nameEn: 'El Alamein',
    aliases: ['العلمين', 'El Alamein', 'Al Alamein', 'Alamein'],
    category: 'place.city',
    precision: 'approximate',
    city: 'العلمين',
    governorate: 'مطروح',
    latitude: 30.833944,
    longitude: 28.949268,
  },
  {
    id: 'W:1254608879',
    name: 'العلمين الجديدة',
    nameEn: 'New Alamein',
    aliases: ['العلمين الجديده', 'مدينة العلمين الجديدة', 'New Alamein', 'New Alamein City'],
    category: 'place.city',
    precision: 'approximate',
    city: 'العلمين',
    governorate: 'مطروح',
    latitude: 30.8704633,
    longitude: 28.8989395,
  },
];

export const GAZETTEER_PROVENANCE = {
  source: 'OpenStreetMap via Nominatim, verified per record on 2026-12-18',
  license: 'ODbL-1.0',
  attribution: GAZETTEER_ATTRIBUTION,
  countryCode: 'EG',
};
