export interface AirportRouteSpec {
  id: string;
  origin: string;
  destination: string;
  titleAr: string;
}

/**
 * One canonical list for every airport-route entry point.
 * Keep this aligned across the homepage and category detail pages.
 */
export const AIRPORT_TRANSFER_ROUTES: readonly AirportRouteSpec[] = [
  {
    id: 'borg-el-arab-airport',
    origin: 'الإسكندرية',
    destination: 'مطار الإسكندرية الدولي',
    titleAr: 'الإسكندرية ↔ مطار الإسكندرية الدولي',
  },
  {
    id: 'cairo-airport',
    origin: 'الإسكندرية',
    destination: 'مطار القاهرة الدولي',
    titleAr: 'الإسكندرية ↔ مطار القاهرة الدولي',
  },
  {
    id: 'sphinx-airport',
    origin: 'الإسكندرية',
    destination: 'مطار سفنكس الدولي',
    titleAr: 'الإسكندرية ↔ مطار سفنكس الدولي',
  },
  {
    id: 'el-alamein-airport',
    origin: 'الإسكندرية',
    destination: 'مطار العلمين الدولي (DBB)',
    titleAr: 'الإسكندرية ↔ مطار العلمين الدولي (DBB)',
  },
];
