/**
 * Airline identity catalog used to recognize the IATA designator at the start
 * of a passenger flight number. ICAO codes are retained for operational
 * reference; passenger flight numbers use IATA codes.
 *
 * Seasonal/charter presence at an airport is not implied by catalog membership.
 */
export interface AirlineRecord {
  nameAr: string;
  nameEn: string;
  iata: string;
  icao: string;
}

export const AIRLINE_CATALOG: readonly AirlineRecord[] = [
  { nameAr: 'إيجين إيرلاينز', nameEn: 'Aegean Airlines', iata: 'A3', icao: 'AEE' },
  { nameAr: 'الأفريقية للطيران', nameEn: 'Afriqiyah Airways', iata: '8U', icao: 'AAW' },
  { nameAr: 'العربية للطيران', nameEn: 'Air Arabia', iata: 'G9', icao: 'ABY' },
  { nameAr: 'العربية للطيران أبوظبي', nameEn: 'Air Arabia Abu Dhabi', iata: '3L', icao: 'ADY' },
  { nameAr: 'العربية للطيران مصر', nameEn: 'Air Arabia Egypt', iata: 'E5', icao: 'RBG' },
  { nameAr: 'إير كايرو', nameEn: 'Air Cairo', iata: 'SM', icao: 'MSC' },
  { nameAr: 'إيه جت', nameEn: 'AJet', iata: 'VF', icao: 'TKJ' },
  { nameAr: 'برنيق للطيران', nameEn: 'Berniq Airways', iata: 'NB', icao: 'BNL' },
  { nameAr: 'بي إتش إير', nameEn: 'BH Air', iata: '8H', icao: 'BGH' },
  { nameAr: 'كوندور', nameEn: 'Condor', iata: 'DE', icao: 'CFG' },
  { nameAr: 'إيدلفايس', nameEn: 'Edelweiss Air', iata: 'WK', icao: 'EDW' },
  { nameAr: 'مصر للطيران', nameEn: 'EgyptAir', iata: 'MS', icao: 'MSR' },
  { nameAr: 'إيزي جيت', nameEn: 'easyJet', iata: 'U2', icao: 'EZY' },
  { nameAr: 'الاتحاد للطيران', nameEn: 'Etihad Airways', iata: 'EY', icao: 'ETD' },
  { nameAr: 'فلاي دبي', nameEn: 'flydubai', iata: 'FZ', icao: 'FDB' },
  { nameAr: 'طيران ناس', nameEn: 'flynas', iata: 'XY', icao: 'KNE' },
  { nameAr: 'طيران الخليج', nameEn: 'Gulf Air', iata: 'GF', icao: 'GFA' },
  { nameAr: 'هيلوجيتس', nameEn: 'HelloJets', iata: 'H3', icao: 'HLO' },
  { nameAr: 'هاي سكاي', nameEn: 'HiSky', iata: 'H7', icao: 'HYS' },
  { nameAr: 'الجزيرة للطيران', nameEn: 'Jazeera Airways', iata: 'J9', icao: 'JZR' },
  { nameAr: 'الخطوط الجوية الكويتية', nameEn: 'Kuwait Airways', iata: 'KU', icao: 'KAC' },
  { nameAr: 'الخطوط الجوية الليبية', nameEn: 'Libyan Airlines', iata: 'LN', icao: 'LAA' },
  { nameAr: 'النرويجية للطيران', nameEn: 'Norwegian Air Shuttle', iata: 'DY', icao: 'NAX' },
  { nameAr: 'بيجاسوس', nameEn: 'Pegasus Airlines', iata: 'PC', icao: 'PGT' },
  { nameAr: 'الخطوط الجوية القطرية', nameEn: 'Qatar Airways', iata: 'QR', icao: 'QTR' },
  { nameAr: 'الملكية الأردنية', nameEn: 'Royal Jordanian', iata: 'RJ', icao: 'RJA' },
  { nameAr: 'السلام للطيران', nameEn: 'SalamAir', iata: 'OV', icao: 'OMS' },
  { nameAr: 'الخطوط السعودية', nameEn: 'Saudia', iata: 'SV', icao: 'SVA' },
  { nameAr: 'سكاي أب', nameEn: 'SkyUp Airlines', iata: 'PQ', icao: 'SQP' },
  { nameAr: 'ساوث ويند', nameEn: 'Southwind Airlines', iata: '2S', icao: 'SWT' },
  { nameAr: 'تاروم', nameEn: 'TAROM', iata: 'RO', icao: 'ROT' },
  { nameAr: 'الخطوط الجوية التركية', nameEn: 'Turkish Airlines', iata: 'TK', icao: 'THY' },
  { nameAr: 'ويز إير', nameEn: 'Wizz Air', iata: 'W6', icao: 'WZZ' },
  { nameAr: 'ويز إير مالطا', nameEn: 'Wizz Air Malta', iata: 'W4', icao: 'WMT' },
  { nameAr: 'ويز إير أبوظبي', nameEn: 'Wizz Air Abu Dhabi', iata: '5W', icao: 'WAZ' },
  { nameAr: 'بلغاريا إير', nameEn: 'Bulgaria Air', iata: 'FB', icao: 'LZB' },
] as const;

const AIRLINES_BY_IATA = new Map(AIRLINE_CATALOG.map((airline) => [airline.iata, airline]));

export type FlightNumberLookup =
  | { status: 'empty'; normalized: ''; airline: null }
  | { status: 'incomplete'; normalized: string; airline: null }
  | { status: 'invalid'; normalized: string; airline: null }
  | { status: 'unknown'; normalized: string; iata: string; airline: null }
  | { status: 'known'; normalized: string; iata: string; flightDigits: string; airline: AirlineRecord };

/** Convert Arabic/Persian digits and normalize case without changing the user's field. */
export function normalizeFlightNumber(raw: string): string {
  const digitMap: Record<string, string> = {
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  };
  return raw
    .replace(/[٠-٩۰-۹]/g, (digit) => digitMap[digit] || digit)
    .toUpperCase()
    .replace(/[\s-]+/g, '');
}

/**
 * Resolve only a two-character IATA designator followed by a flight number.
 * Unknown but syntactically valid codes remain unclassified, never guessed.
 */
export function lookupAirlineByFlightNumber(raw: string): FlightNumberLookup {
  const normalized = normalizeFlightNumber(raw);
  if (!normalized) return { status: 'empty', normalized: '', airline: null };

  const prefix = /^([A-Z][A-Z0-9])/.exec(normalized);
  if (!prefix || !/[A-Z]/.test(prefix[1])) return { status: 'invalid', normalized, airline: null };

  const remainder = normalized.slice(2);
  if (!remainder) return { status: 'incomplete', normalized, airline: null };

  const flightMatch = /^(\d{1,5}[A-Z]?)$/.exec(remainder);
  if (!flightMatch) return { status: 'invalid', normalized, airline: null };

  const airline = AIRLINES_BY_IATA.get(prefix[1]);
  if (!airline) return { status: 'unknown', normalized, iata: prefix[1], airline: null };

  return {
    status: 'known',
    normalized,
    iata: prefix[1],
    flightDigits: flightMatch[1],
    airline,
  };
}
