import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTORY_PLACES } from '../src/data/placeDirectoryPlaces';
import {
  setPlaceDirectoryForTests,
  areaConfirmsCity,
  districtSurvivesCityChange,
  findListedArea,
  GOVERNORATES,
  PLACE_DIRECTORY_VERSION,
  findDirectoryPlaceById,
  formatDirectoryPlaceLabel,
  listAreasForCity,
  listCitiesByGovernorate,
  normalizeDirectoryText,
  placeConfirmsCity,
  searchPlaceDirectory,
} from '../src/lib/placeDirectory';

// The directory is a lazy chunk in the app; the tests hand it over directly.
setPlaceDirectoryForTests(DIRECTORY_PLACES);

test('the directory is versioned and covers the 27 governorates', () => {
  assert.equal(PLACE_DIRECTORY_VERSION, '2027-01-01.3');
  assert.equal(GOVERNORATES.length, 27);
  assert.equal(new Set(GOVERNORATES).size, 27);
});

test('every entry has a stable unique id, a real governorate and a real city', () => {
  const ids = new Set<string>();
  const cityKeys = new Set(
    DIRECTORY_PLACES.filter((place) => place.kind === 'city')
      .map((place) => `${normalizeDirectoryText(place.governorate)}|${normalizeDirectoryText(place.name)}`)
  );
  for (const place of DIRECTORY_PLACES) {
    assert.ok(place.id.length > 0, 'empty id');
    assert.ok(!ids.has(place.id), `duplicate id ${place.id}`);
    ids.add(place.id);
    assert.ok(place.name.trim().length > 0, `empty name for ${place.id}`);
    assert.ok(GOVERNORATES.includes(place.governorate), `unknown governorate for ${place.id}`);
    if (place.kind === 'city') {
      assert.equal(place.city, place.name, `a city entry must be its own city: ${place.id}`);
    } else {
      const cityKey = `${normalizeDirectoryText(place.governorate)}|${normalizeDirectoryText(place.city)}`;
      assert.ok(cityKeys.has(cityKey), `area without a city entry: ${place.id}`);
    }
  }
});

test('the directory never carries coordinates or prices', () => {
  for (const place of DIRECTORY_PLACES) {
    for (const forbidden of ['latitude', 'longitude', 'lat', 'lon', 'price', 'tariff']) {
      assert.ok(!(forbidden in place), `${forbidden} must not be stored on ${place.id}`);
    }
  }
});

test('typing a district in either spelling finds it', () => {
  const first = searchPlaceDirectory('سموحه')[0];
  assert.equal(first?.name, 'سموحة');
  assert.equal(first?.city, 'الإسكندرية');
  assert.equal(searchPlaceDirectory('سموحة')[0]?.id, first?.id);
  assert.equal(searchPlaceDirectory('Smouha')[0]?.name, 'سموحة');
  assert.equal(searchPlaceDirectory('  سموحة  ')[0]?.name, 'سموحة');
});

test('Arabic-Indic and Latin digits both reach 6 October', () => {
  assert.equal(searchPlaceDirectory('6 اكتوبر')[0]?.name, '6 أكتوبر');
  assert.equal(searchPlaceDirectory('6 أكتوبر')[0]?.name, '6 أكتوبر');
  assert.equal(searchPlaceDirectory('6th of October')[0]?.name, '6 أكتوبر');
});

test('a city outranks its areas and stays priced-endpoint spelling', () => {
  const results = searchPlaceDirectory('الإسكندرية');
  assert.equal(results[0]?.name, 'الإسكندرية');
  assert.equal(results[0]?.kind, 'city');
  assert.equal(formatDirectoryPlaceLabel(results[0]!), 'الإسكندرية');
});

test('areas are labelled with their city so two places with one name stay apart', () => {
  const beitElWatan = searchPlaceDirectory('بيت الوطن', { limit: 10 });
  const cities = new Set(beitElWatan.map((place) => place.city));
  assert.ok(cities.has('6 أكتوبر'), 'بيت الوطن in 6 October is missing');
  assert.ok(cities.has('القاهرة الجديدة'), 'بيت الوطن in New Cairo is missing');
  for (const place of beitElWatan) {
    assert.equal(formatDirectoryPlaceLabel(place), `${place.name}، ${place.city}`);
  }
  const scoped = searchPlaceDirectory('بيت الوطن', { city: 'القاهرة الجديدة', strictCity: true, limit: 10 });
  assert.ok(scoped.length > 0);
  assert.ok(scoped.every((place) => place.city === 'القاهرة الجديدة'));
});

test('the known city context ranks its own areas first', () => {
  const results = searchPlaceDirectory('الحي', { city: '6 أكتوبر', limit: 6 });
  assert.equal(results[0]?.city, '6 أكتوبر');
});

test('the picker can list cities by governorate and areas by city', () => {
  const groups = listCitiesByGovernorate();
  assert.equal(groups.length, 27);
  assert.ok(groups.every((group) => group.cities.length > 0));
  const alexandria = listAreasForCity('الإسكندرية');
  assert.ok(alexandria.length > 40);
  assert.ok(alexandria.some((place) => place.name === 'سموحة'));
  assert.equal(listAreasForCity('').length, 0);
  assert.equal(listAreasForCity('مدينة غير موجودة').length, 0);
});

test('every id resolves back to its entry', () => {
  for (const place of DIRECTORY_PLACES) {
    assert.equal(findDirectoryPlaceById(place.id)?.id, place.id);
  }
  assert.equal(findDirectoryPlaceById('eg:لا:يوجد:شيء'), undefined);
});

test('short queries return nothing instead of the whole list', () => {
  assert.deepEqual(searchPlaceDirectory(''), []);
  assert.deepEqual(searchPlaceDirectory('س'), []);
  assert.deepEqual(searchPlaceDirectory('   '), []);
});

test('the confirmed missing Alexandria districts are listed, and Ibrahimia stays two options', () => {
  const bahari = findListedArea('الإسكندرية', 'الإبراهيمية بحري');
  const qibli = findListedArea('الإسكندرية', 'الإبراهيمية قبلي');
  assert.ok(bahari, 'Ibrahimia Bahari is missing');
  assert.ok(qibli, 'Ibrahimia Qibli is missing');
  assert.notEqual(bahari?.id, qibli?.id);
  assert.equal(bahari?.governorate, 'الإسكندرية');
  assert.equal(qibli?.city, 'الإسكندرية');
  for (const name of ['محطة الرمل', 'المنشية', 'اللبان', 'كوم الدكة', 'أبيس', 'زعربانة', 'أم زغيو']) {
    assert.ok(findListedArea('الإسكندرية', name), `${name} is missing`);
  }
});

test('the confirmed missing Cairo and Giza districts are listed under their city', () => {
  for (const name of ['النزهة', 'البساتين', 'طره', 'المعصرة', 'السلام', 'منشأة ناصر', 'الوايلي', 'حدائق القبة', 'الأميرية', 'الأزبكية']) {
    assert.ok(findListedArea('القاهرة', name), `${name} is missing from Cairo`);
  }
  for (const name of ['ميدان لبنان', 'ميت عقبة', 'الكيت كات', 'المنيب', 'ساقية مكي']) {
    assert.ok(findListedArea('الجيزة', name), `${name} is missing from Giza`);
  }
});

test('a newly listed area asks for a price review instead of carrying a fare', () => {
  for (const [city, name] of [['الإسكندرية', 'الإبراهيمية بحري'], ['الإسكندرية', 'محطة الرمل'], ['القاهرة', 'النزهة'], ['الجيزة', 'ميت عقبة']]) {
    const place = findListedArea(city, name);
    assert.ok(place);
    assert.equal(areaConfirmsCity(place!), false, `${name} must not confirm the city for pricing`);
  }
  // The areas that already carried a city's fare keep doing it.
  assert.equal(areaConfirmsCity(findListedArea('الإسكندرية', 'سموحة')!), true);
  assert.equal(areaConfirmsCity(findListedArea('الإسكندرية', 'العامرية')!), true);
});

test('Mountain View October Park accepts common compound and spelling variants', () => {
  for (const query of [
    'ماونتن فيو أكتوبر بارك',
    'كومباوند ماونتن فيو اكتوبر بارك',
    'كومباوند مونتن فيو اكتوبر بارك',
    'مونتن فيو اكتوبر بارك',
    'Mountain View October Park Compound',
  ]) {
    const match = searchPlaceDirectory(query, { city: '6 أكتوبر', strictCity: true, limit: 6 });
    assert.ok(
      match.some((place) => place.name === 'ماونتن فيو أكتوبر بارك'),
      `Mountain View October Park was not found for: ${query}`,
    );
  }
  const place = findListedArea('6 أكتوبر', 'ماونتن فيو أكتوبر بارك');
  assert.ok(place);
  assert.equal(areaConfirmsCity(place!), false, 'new compound must remain price-review only');
});

test('popular names reach their official entry', () => {
  assert.equal(searchPlaceDirectory('هليوبوليس')[0]?.name, 'مصر الجديدة');
  assert.equal(searchPlaceDirectory('اليكس')[0]?.name, 'الإسكندرية');
  assert.equal(searchPlaceDirectory('زايد')[0]?.name, 'الشيخ زايد');
  assert.equal(searchPlaceDirectory('كينج ماريوط')[0]?.name, 'الكينج مريوط');
});

test('a typed alias never becomes a confirmed city name', () => {
  // Typing is only allowed to confirm a listed city by its exact listed name.
  const match = searchPlaceDirectory('اليكس', { limit: 1 }).find((place) => place.kind === 'city');
  assert.equal(match?.name, 'الإسكندرية');
  assert.notEqual(normalizeDirectoryText(match!.name), normalizeDirectoryText('اليكس'));
});

test('a district is dropped when the city changes to one that does not have it', () => {
  assert.equal(districtSurvivesCityChange('الإسكندرية', 'سموحة'), true);
  assert.equal(districtSurvivesCityChange('العامرية', 'العامرية'), false);
  assert.equal(districtSurvivesCityChange('النهضة', 'العامرية'), false);
  assert.equal(districtSurvivesCityChange('الإسكندرية', ''), true);
});

/** Verified compounds and landmarks, filed under the city and area they belong to. */
const VERIFIED_PLACES: Array<[city: string, name: string, english: string]> = [
  ['الإسكندرية', 'أليكس ويست', 'Alex West'],
  ['الإسكندرية', 'صواري', 'Sawary'],
  ['الإسكندرية', 'بالم هيلز الإسكندرية', 'Palm Hills Alexandria'],
  ['الإسكندرية', 'أنطونيادس', 'Antoniadis'],
  ['الإسكندرية', 'الإسكندرية الجديدة', 'New Alexandria'],
  ['الإسكندرية', 'قلعة قايتباي', 'Qaitbay Citadel'],
  ['الإسكندرية', 'قصر المنتزه', 'Montazah Palace'],
  ['الإسكندرية', 'كوبري ستانلي', 'Stanley Bridge'],
  ['الإسكندرية', 'عمود السواري', "Pompey's Pillar"],
  ['الإسكندرية', 'مكتبة الإسكندرية', 'Bibliotheca Alexandrina'],
  ['الإسكندرية', 'المسرح الروماني', 'Roman Amphitheatre'],
  ['الإسكندرية', 'مقابر كوم الشقافة', 'Catacombs of Kom El Shoqafa'],
  ['الإسكندرية', 'المتحف اليوناني الروماني', 'Graeco-Roman Museum'],
  ['الإسكندرية', 'متحف المجوهرات الملكية', 'Royal Jewelry Museum'],
  ['القاهرة الجديدة', 'ميفيدا', 'Mivida'],
  ['القاهرة الجديدة', 'هايد بارك', 'Hyde Park'],
  ['القاهرة الجديدة', 'كايرو فستيفال سيتي', 'Cairo Festival City'],
  ['القاهرة الجديدة', 'إيستاون', 'Eastown'],
  ['القاهرة الجديدة', 'فيليت', 'Villette'],
  ['القاهرة الجديدة', 'ماونتن فيو آي سيتي', 'Mountain View iCity'],
  ['القاهرة الجديدة', '97 هيلز', '97 Hills'],
  ['القاهرة الجديدة', 'قطامية هايتس', 'Katameya Heights'],
  ['6 أكتوبر', 'بادي', 'Badya'],
  ['6 أكتوبر', 'دريم لاند', 'Dream Land'],
  ['6 أكتوبر', 'مينا جاردن سيتي', 'Mena Garden City'],
  ['6 أكتوبر', 'ماونتن فيو أكتوبر بارك', 'Mountain View October Park'],
  ['الشيخ زايد', 'أليجريا', 'Allegria'],
  ['الشيخ زايد', 'ويستاون', 'Westown'],
  ['الشيخ زايد', 'كايرو جيت', 'Cairo Gate'],
  ['الشيخ زايد', 'ذا إستيتس', 'The Estates'],
  ['الجيزة', 'المتحف المصري الكبير', 'Grand Egyptian Museum'],
  ['الجيزة', 'أهرامات الجيزة', 'Giza Pyramids'],
  ['القاهرة', 'برج القاهرة', 'Cairo Tower'],
  ['القاهرة', 'خان الخليلي', 'Khan el-Khalili'],
  ['القاهرة', 'قلعة صلاح الدين', 'Saladin Citadel'],
  ['القاهرة', 'الجامع الأزهر', 'Al-Azhar Mosque'],
  ['القاهرة', 'المتحف المصري', 'Egyptian Museum'],
  ['القاهرة', 'سيتي ستارز', 'City Stars'],
  ['القاهرة', 'ميدان التحرير', 'Tahrir Square'],
  ['القاهرة', 'المتحف القومي للحضارة المصرية', 'National Museum of Egyptian Civilization'],
  ['القاهرة', 'دار الأوبرا المصرية', 'Cairo Opera House'],
  ['القاهرة', 'مسجد محمد علي', 'Muhammad Ali Mosque'],
  ['القاهرة', 'جامع عمرو بن العاص', 'Amr ibn al-As Mosque'],
  ['القاهرة', 'مسجد الحسين', 'Al-Hussein Mosque'],
  ['القاهرة', 'الكنيسة المعلقة', 'Hanging Church'],
  ['القاهرة', 'قصر البارون', 'Baron Empain Palace'],
  ['القاهرة', 'حديقة الأزهر', 'Al-Azhar Park'],
  ['القاهرة', 'محطة رمسيس', 'Ramses Station'],
  ['القاهرة', 'مول سيتي سنتر ألماظة', 'City Centre Almaza'],
  ['الجيزة', 'ميدان الجيزة', 'Giza Square'],
  ['الجيزة', 'حديقة حيوان الجيزة', 'Giza Zoo'],
  ['الجيزة', 'سقارة', 'Saqqara'],
  ['القاهرة الجديدة', 'التجمع الثاني', 'Second Settlement'],
  ['القاهرة الجديدة', 'التجمع الرابع', 'Fourth Settlement'],
  ['6 أكتوبر', 'دريم بارك', 'Dream Park'],
  ['6 أكتوبر', 'القرية الذكية', 'Smart Village'],
  ['6 أكتوبر', 'بالم هيلز أكتوبر', 'Palm Hills October'],
  ['الإسكندرية', 'كورنيش الإسكندرية', 'Alexandria Corniche'],
  ['القاهرة', 'مجمع الأديان', 'Complex of Religions'],
  ['القاهرة', 'حصن بابليون', 'Babylon Fort'],
  ['القاهرة', 'مسجد السلطان حسن', 'Mosque of Sultan Hassan'],
  ['القاهرة', 'جامع الرفاعي', 'Al-Rifai Mosque'],
  ['القاهرة', 'قصر عابدين', 'Abdeen Palace'],
  ['القاهرة', 'ميدان العتبة', 'Attaba Square'],
  ['القاهرة الجديدة', 'زيد إيست', 'ZED East'],
  ['القاهرة الجديدة', 'الجامعة الأمريكية بالقاهرة الجديدة', 'AUC New Cairo'],
  ['6 أكتوبر', 'بالم فالي', 'Palm Valley'],
  ['6 أكتوبر', 'ذا كراون', 'The Crown'],
  ['6 أكتوبر', 'وودفيل', 'WoodVille'],
  ['6 أكتوبر', 'بالم باركس', 'Palm Parks'],
  ['القاهرة', 'متحف الفن الإسلامي', 'Museum of Islamic Art'],
  ['القاهرة', 'وكالة الغوري', 'Wikala of Al-Ghuri'],
  ['القاهرة', 'بيت السحيمي', 'Bayt Al-Suhaymi'],
  ['القاهرة', 'باب زويلة', 'Bab Zuwayla'],
  ['الجيزة', 'دهشور', 'Dahshur'],
];

test('every verified compound and landmark is suggested inside its own city', () => {
  for (const [city, name] of VERIFIED_PLACES) {
    const listed = listAreasForCity(city).map((place) => place.name);
    assert.ok(listed.includes(name), `${name} is missing from ${city}`);
    const found = searchPlaceDirectory(name, { city, strictCity: true, limit: 10 });
    assert.ok(
      found.some((place) => place.name === name && place.city === city),
      `${name} is not suggested inside ${city}`
    );
  }
});

test('a verified place is listed under exactly one city and never duplicated', () => {
  for (const [city, name] of VERIFIED_PLACES) {
    const matches = DIRECTORY_PLACES.filter(
      (place) => normalizeDirectoryText(place.name) === normalizeDirectoryText(name)
    );
    assert.equal(matches.length, 1, `${name} must be listed once, found ${matches.length}`);
    assert.equal(matches[0]?.city, city, `${name} is filed under ${matches[0]?.city}`);
  }
});

test('a place from another city is never suggested in this one', () => {
  assert.deepEqual(searchPlaceDirectory('ميفيدا', { city: 'الإسكندرية', strictCity: true }), []);
  assert.deepEqual(searchPlaceDirectory('أليكس ويست', { city: 'القاهرة الجديدة', strictCity: true }), []);
  assert.deepEqual(searchPlaceDirectory('صواري', { city: '6 أكتوبر', strictCity: true }), []);
  assert.deepEqual(searchPlaceDirectory('بادي', { city: 'الشيخ زايد', strictCity: true }), []);
  const withoutCity = searchPlaceDirectory('ميفيدا', { limit: 10 });
  assert.deepEqual(withoutCity.map((place) => place.city), ['القاهرة الجديدة']);
});

test('the verified places are found in Arabic, in English and in Arabic-Indic digits', () => {
  for (const [, name, english] of VERIFIED_PLACES) {
    assert.equal(searchPlaceDirectory(name, { limit: 1 })[0]?.name, name, `Arabic: ${name}`);
    assert.equal(searchPlaceDirectory(english, { limit: 1 })[0]?.name, name, `English: ${english}`);
  }
  assert.equal(searchPlaceDirectory('97 هيلز')[0]?.name, '97 هيلز');
  assert.equal(searchPlaceDirectory('97 هيلز')[0]?.name, '97 هيلز');
  assert.equal(searchPlaceDirectory('97 Hills')[0]?.name, '97 هيلز');
});

test('the new compounds and landmarks ask for a price review instead of carrying a fare', () => {
  for (const [city, name] of VERIFIED_PLACES) {
    const place = findListedArea(city, name);
    assert.ok(place, `${name} is missing`);
    assert.equal(areaConfirmsCity(place!), false, `${name} must not confirm the city for pricing`);
    assert.equal(place!.pricingReview, true, `${name} must carry the price review label`);
  }
});

test('قمراية رشدي is listed in Alexandria and found by the common misspelling and the English name', () => {
  const place = findListedArea('الإسكندرية', 'قمراية رشدي');
  assert.ok(place, 'قمراية رشدي is missing from Alexandria');
  assert.equal(place!.pricingReview, true);
  assert.equal(areaConfirmsCity(place!), false, 'قمراية رشدي must not confirm the city for pricing');
  for (const typed of ['قمراية رشدي', 'قمرايه رشدي', 'كامريت رشدي', 'Qamaraya Roshdy', 'Kamarayet Roushdy']) {
    assert.equal(searchPlaceDirectory(typed)[0]?.name, 'قمراية رشدي', `typing ${typed}`);
  }
  assert.deepEqual(searchPlaceDirectory('قمراية رشدي', { city: 'القاهرة الجديدة', strictCity: true }), []);
  const nearStanley = searchPlaceDirectory('قمراية', { city: 'الإسكندرية', limit: 5 });
  assert.equal(nearStanley[0]?.name, 'قمراية رشدي');
});

test('City Stars keeps its name and carries the address the owner confirmed', () => {
  const place = findListedArea('القاهرة', 'سيتي ستارز');
  assert.ok(place);
  assert.equal(place!.name, 'سيتي ستارز');
  assert.equal(place!.address, '2 عمر بن الخطاب، مساكن المهندسين، مدينة نصر، محافظة القاهرة');
  assert.equal(formatDirectoryPlaceLabel(place!), 'سيتي ستارز، القاهرة');
  assert.equal(place!.pricingReview, true);
  assert.equal(areaConfirmsCity(place!), false);
  // The address is text only: no coordinates and no fare anywhere on the entry.
  for (const forbidden of ['latitude', 'longitude', 'lat', 'lon', 'price', 'tariff']) {
    assert.ok(!(forbidden in place!), `${forbidden} must not be stored`);
  }
});

test('the two new destinations are listed as cities and never confirm a fare', () => {
  for (const [governorate, name, english] of [
    ['السويس', 'العين السخنة', 'Ain Sokhna'],
    ['مطروح', 'رأس الحكمة', 'Ras El Hekma'],
  ] as Array<[string, string, string]>) {
    const cities = listCitiesByGovernorate().find((group) => group.governorate === governorate)?.cities ?? [];
    assert.ok(cities.includes(name), `${name} is missing from ${governorate}`);
    const found = searchPlaceDirectory(name, { limit: 1 })[0];
    assert.equal(found?.name, name);
    assert.equal(found?.kind, 'city');
    assert.equal(found?.pricingReview, true);
    assert.equal(placeConfirmsCity(found!), false, `${name} must not confirm a fare`);
    assert.equal(searchPlaceDirectory(english, { limit: 1 })[0]?.name, name);
  }
  assert.equal(placeConfirmsCity(searchPlaceDirectory('الإسكندرية', { limit: 1 })[0]!), true);
});

test('the bare developer names now reach the specific October projects', () => {
  const palm = searchPlaceDirectory('بالم هيلز', { city: '6 أكتوبر', strictCity: true, limit: 3 });
  assert.equal(palm[0]?.name, 'بالم هيلز أكتوبر');
  const mountain = searchPlaceDirectory('ماونتن فيو', { city: '6 أكتوبر', strictCity: true, limit: 3 });
  assert.equal(mountain[0]?.name, 'ماونتن فيو أكتوبر بارك');
  // The two old entries are gone, so nothing is listed twice under one name.
  for (const name of ['بالم هيلز', 'ماونتن فيو']) {
    assert.equal(
      DIRECTORY_PLACES.filter((place) => place.name === name).length,
      0,
      `${name} must not stay as its own entry`
    );
  }
});

test('Caesar is listed inside Ras El Hikma and nowhere else', () => {
  const caesar = searchPlaceDirectory('كايزر', { limit: 3 });
  assert.equal(caesar[0]?.name, 'كايزر');
  assert.equal(caesar[0]?.city, 'رأس الحكمة');
  assert.equal(searchPlaceDirectory('Caesar')[0]?.name, 'كايزر');
  assert.deepEqual(searchPlaceDirectory('كايزر', { city: '6 أكتوبر', strictCity: true }), []);
  assert.equal(caesar[0]?.pricingReview, true);
});


/** The Alexandria places added in the 2026-12-25.2 expansion, each checked against a source. */
const NEW_ALEXANDRIA_PLACES: Array<[name: string, english: string]> = [
  // Neighbourhoods: the governorate's own list of areas (alexandria.gov.eg «المناطق»),
  // its administrative units (ويكيبيديا: قائمة الوحدات الإدارية في محافظة الإسكندرية)
  // and the neighbourhood list on المعرفة.
  ['كامب شيزار', 'Camp Caesar'],
  ['مينا البصل', 'Mina El Basal'],
  ['السرايا', 'El Saraya'],
  ['ثروت', 'Tharwat'],
  ['المسلة', 'El Masalla'],
  ['الإقبال', 'El Ekbal'],
  ['شدس', 'Sheds'],
  ['الصالحية', 'El Salhia'],
  ['المتراس', 'El Metras'],
  ['صفر', 'Safar'],
  ['وادي القمر', 'Wadi El Qamar'],
  ['راغب باشا', 'Ragheb Pasha'],
  ['أمبروز', 'Ambrouz'],
  ['المفروزة', 'El Mafruza'],
  ['العامود', 'El Amoud'],
  ['السيالة', 'El Sayala'],
  ['بحري', 'Bahary'],
  // Streets and roads: طريق الحرية = شارع أبو قير (محافظة الإسكندرية, 2026),
  // ويكيبيديا for شارع فؤاد وشارع النبي دانيال والطريق الدائري ومحور المحمودية،
  // and the tourism administration for شارع السبع بنات.
  ['شارع أبو قير', 'Abu Qir Street'],
  ['شارع سوريا', 'Syria Street'],
  ['شارع النبي دانيال', 'Nabi Daniel Street'],
  ['شارع فؤاد', 'Fouad Street'],
  ['طريق قناة السويس', 'Suez Canal Road'],
  ['الطريق الدائري', 'Alexandria Ring Road'],
  ['محور المحمودية', 'Mahmoudiya Axis'],
  ['شارع السبع بنات', 'Saba Banat Street'],
  ['كوبري مصطفى كامل', 'Mostafa Kamel Bridge'],
  // Landmarks: جامعة الإسكندرية (alexu.edu.eg), سيتي سنتر الإسكندرية (ويكيبيديا,
  // ماجد الفطيم), حدائق الشلالات (الإدارة المركزية للسياحة والمصايف),
  // ستاد الإسكندرية, جامع أبو العباس المرسي (محافظة الإسكندرية), ميدان أحمد عرابي (ويكيبيديا).
  ['جامعة الإسكندرية', 'Alexandria University'],
  ['سيتي سنتر الإسكندرية', 'City Centre Alexandria'],
  ['حدائق الشلالات', 'Shalalat Gardens'],
  ['ستاد الإسكندرية', 'Alexandria Stadium'],
  ['جامع أبو العباس المرسي', 'Abu El Abbas El Mursi Mosque'],
  ['ميدان أحمد عرابي', 'Orabi Square'],
  // Compounds: مروج سموحة (the project's own pages and three broker listings),
  // كريكس (Elsewhere Developments' own site).
  ['مروج سموحة', 'Muruj Smouha'],
  ['كريكس', 'Creeks'],
];

test('the Alexandria expansion stays inside Alexandria and asks for a price review', () => {
  for (const [name] of NEW_ALEXANDRIA_PLACES) {
    const matches = DIRECTORY_PLACES.filter(
      (place) => normalizeDirectoryText(place.name) === normalizeDirectoryText(name)
    );
    assert.equal(matches.length, 1, `${name} must be listed once, found ${matches.length}`);
    assert.equal(matches[0]?.city, 'الإسكندرية', `${name} is filed under ${matches[0]?.city}`);
    assert.equal(matches[0]?.governorate, 'الإسكندرية');
    assert.equal(areaConfirmsCity(matches[0]!), false, `${name} must not confirm a fare on its own`);
  }
  assert.ok(listAreasForCity('الإسكندرية').length >= 130, 'Alexandria lost areas');
});

test('every new Alexandria place is found in Arabic and English and ranked inside Alexandria', () => {
  for (const [name, english] of NEW_ALEXANDRIA_PLACES) {
    assert.equal(searchPlaceDirectory(name, { city: 'الإسكندرية', limit: 1 })[0]?.name, name, `Arabic: ${name}`);
    assert.equal(searchPlaceDirectory(english, { city: 'الإسكندرية', limit: 1 })[0]?.name, name, `English: ${english}`);
    assert.ok(
      searchPlaceDirectory(name, { city: 'الإسكندرية', strictCity: true, limit: 10 }).some(
        (place) => place.name === name
      ),
      `${name} is not suggested inside Alexandria`
    );
  }
});

test('the road names customers use reach the corniche entry', () => {
  for (const typed of ['طريق الجيش', 'طريق 26 يوليو', 'طريق 26 يوليو', 'الكورنيش']) {
    assert.equal(searchPlaceDirectory(typed, { city: 'الإسكندرية', limit: 1 })[0]?.name, 'كورنيش الإسكندرية', typed);
  }
});

/**
 * The compounds added in the 2026-12-25.3 pass, each checked against a source.
 *
 * السيوف: جميلة سيتي (listings on Property Finder, Aqarzy, Dubizzle and Yojad,
 * all in حي أول المنتزة), جاردينيا السيوف (Aqarzy, Beldo, Yojad) and المنتزه
 * هايتس (deeproperties.com, Property Finder, Aqarmix).
 * سموحة: سموحة جرين (greenrealestateeg.com, Property Finder), فالوري سموحة
 * (elghoniemy.com), سموحة رويال بلازا (amyalelkhaleej.com, Property Finder),
 * سكاي لاين العروبة and يو بارك سموحة and جاكراندا and ذا وان سموحة and سموحة
 * جراند فيو and سموحة ايست and سالوجا and ديفا صواري (the project list on
 * smouha.org, each with its area), ميدوز فيلاز سموحة (aqarsky.com, Property
 * Finder), جرين تاورز (lesoll.com, professional-re.com, Property Finder),
 * فراندا سموحة = Veranda Smouha (the developer's own site solikgroup.com),
 * البروج سموحة (Yojad, Property Finder, Beldo, شارع النصر).
 * أنطونيادس: the district itself, now also answering the spelling customers use.
 * الإسكندرية الجديدة: صواري, already listed, and the الإسكندرية الجديدة projects above.
 * فيكتوريا: فيكتوريا الجديدة (amlak-egypt.com, جريدة الراية).
 * شرق الإسكندرية: الكرمة (Property Finder's guide, onedayproperty.net,
 * yallahome.com — near سيدي بشر).
 * برج العرب الجديدة: ملاذ برج العرب (malaazdevelopments.com) and سولي في
 * (solvahomes.com, deeproperties.com).
 */
const ALEXANDRIA_COMPOUNDS: Array<[name: string, english: string, city: string]> = [
  ['جميلة سيتي', 'Gamila City', 'الإسكندرية'],
  ['جاردينيا السيوف', 'Gardenia El Seyouf', 'الإسكندرية'],
  ['المنتزه هايتس', 'Montazah Heights', 'الإسكندرية'],
  ['سموحة جرين', 'Smouha Green', 'الإسكندرية'],
  ['فالوري سموحة', 'Valore Smouha', 'الإسكندرية'],
  ['سموحة رويال بلازا', 'Smouha Royal Plaza', 'الإسكندرية'],
  ['سكاي لاين العروبة', 'Orouba Skyline', 'الإسكندرية'],
  ['يو بارك سموحة', 'U Park Smouha', 'الإسكندرية'],
  ['جاكراندا', 'Jacaranda', 'الإسكندرية'],
  ['ذا وان سموحة', 'The One Smouha', 'الإسكندرية'],
  ['سموحة جراند فيو', 'Smouha Grand View', 'الإسكندرية'],
  ['سموحة ايست', 'Smouha East', 'الإسكندرية'],
  ['ميدوز فيلاز سموحة', 'Meadows Villas Smouha', 'الإسكندرية'],
  ['جرين تاورز', 'Green Towers', 'الإسكندرية'],
  ['فراندا سموحة', 'Veranda Smouha', 'الإسكندرية'],
  ['البروج سموحة', 'Al Burouj Smouha', 'الإسكندرية'],
  ['ديفا صواري', 'Diva Sawary', 'الإسكندرية'],
  ['سالوجا', 'Saluga', 'الإسكندرية'],
  ['فيكتوريا الجديدة', 'New Victoria', 'الإسكندرية'],
  ['الكرمة', 'El Karma', 'الإسكندرية'],
  ['كليوباترا بلازا', 'Cleopatra Plaza', 'الإسكندرية'],
  ['ملاذ برج العرب', 'Malaaz Borg El Arab', 'برج العرب الجديدة'],
  ['سولي في', 'Soly Vie', 'برج العرب الجديدة'],
];

test('every compound is listed once, in its own city, and asks for a price review', () => {
  for (const [name, , city] of ALEXANDRIA_COMPOUNDS) {
    const matches = DIRECTORY_PLACES.filter(
      (place) => normalizeDirectoryText(place.name) === normalizeDirectoryText(name)
    );
    assert.equal(matches.length, 1, `${name} must be listed once, found ${matches.length}`);
    assert.equal(matches[0]?.city, city, `${name} is filed under ${matches[0]?.city}`);
    assert.equal(matches[0]?.governorate, 'الإسكندرية');
    assert.equal(matches[0]?.kind, 'area');
    assert.equal(areaConfirmsCity(matches[0]!), false, `${name} must not confirm a fare on its own`);
  }
});

test('every compound is found by its Arabic name, its English name and inside its city', () => {
  for (const [name, english, city] of ALEXANDRIA_COMPOUNDS) {
    assert.equal(searchPlaceDirectory(name, { city, limit: 1 })[0]?.name, name, `Arabic: ${name}`);
    assert.equal(searchPlaceDirectory(english, { city, limit: 1 })[0]?.name, name, `English: ${english}`);
    assert.ok(
      searchPlaceDirectory(name, { city, strictCity: true, limit: 10 }).some((place) => place.name === name),
      `${name} is not suggested inside ${city}`
    );
  }
});

test('the spellings customers type reach the right compound', () => {
  const typed: Array<[typed: string, expected: string]> = [
    ['جميلة سيتى', 'جميلة سيتي'],
    ['صوارى', 'صواري'],
    ['بروج', 'البروج سموحة'],
    ['البروج', 'البروج سموحة'],
    ['جرين تاور', 'جرين تاورز'],
    ['فراندا', 'فراندا سموحة'],
    ['فيراندا', 'فراندا سموحة'],
    ['ميدوز', 'ميدوز فيلاز سموحة'],
    ['يو بارك', 'يو بارك سموحة'],
    ['رويال بلازا', 'سموحة رويال بلازا'],
    ['انطونيويادس', 'أنطونيادس'],
    ['سولي ڤي', 'سولي في'],
  ];
  for (const [typing, expected] of typed) {
    assert.equal(
      searchPlaceDirectory(typing, { city: 'الإسكندرية', limit: 1 })[0]?.name,
      expected,
      `typing ${typing}`
    );
  }
  // برج العرب الجديدة keeps its own compound.
  assert.equal(searchPlaceDirectory('ملاذ', { city: 'برج العرب الجديدة', limit: 1 })[0]?.name, 'ملاذ برج العرب');
});

test('typing كومباوند in front of a name still reaches the place', () => {
  for (const typed of ['كومباوند انطونيويادس', 'كمبوند فراندا', 'كومباوند جميلة سيتي', 'compound Veranda']) {
    assert.ok(
      searchPlaceDirectory(typed, { city: 'الإسكندرية', limit: 3 }).some((place) => place.city === 'الإسكندرية'),
      `typing ${typed} returned nothing in Alexandria`
    );
  }
  assert.equal(searchPlaceDirectory('كومباوند انطونيويادس', { limit: 1 })[0]?.name, 'أنطونيادس');
  assert.equal(searchPlaceDirectory('كومباوند', { limit: 5 }).length, 0);
});

/**
 * The hotels, malls, stations, universities and hospitals added in the
 * 2027-01-01.1 pass, each checked against the place's own page:
 * فورسيزونز سان ستيفانو (fourseasons.com/alexandria)، سان جيوفاني
 * (sangiovanni.com)، هلنان فلسطين (helnan.com)، شيراتون المنتزه
 * (marriott.com alysi-sheraton-montazah-hotel)، هيلتون كورنيش الإسكندرية
 * (hilton.com)، سيسيل (hrewards.com steigenberger-cecil-hotel-alexandria)،
 * جرين بلازا مول (greenplazaeg.com)، فورسيزونز نايل بلازا (fourseasons.com/cairo),
 * ماريوت الزمالك (marriott.com caiwi)، كمبينسكي النيل (kempinski.com)،
 * رمسيس هيلتون (hilton.com)، مينا هاوس (marriott.com caimn)،
 * ومول سان ستيفانو ومحطة سيدي جابر وجامعة فاروس والأكاديمية العربية
 * ومستشفى الشاطبي الجامعي وهاسيندا وايت (the operator's or the place's own page).
 */
const NAMED_PLACES: Array<[city: string, governorate: string, name: string, english: string]> = [
  ['الإسكندرية', 'الإسكندرية', 'فورسيزونز سان ستيفانو', 'Four Seasons Hotel Alexandria at San Stefano'],
  ['الإسكندرية', 'الإسكندرية', 'سان جيوفاني', 'San Giovanni Hotel'],
  ['الإسكندرية', 'الإسكندرية', 'هلنان فلسطين', 'Helnan Palestine Hotel'],
  ['الإسكندرية', 'الإسكندرية', 'شيراتون المنتزه', 'Sheraton Montazah Hotel'],
  ['الإسكندرية', 'الإسكندرية', 'هيلتون كورنيش الإسكندرية', 'Hilton Alexandria Corniche'],
  ['الإسكندرية', 'الإسكندرية', 'سيسيل', 'Steigenberger Cecil Hotel'],
  ['الإسكندرية', 'الإسكندرية', 'جرين بلازا مول', 'Green Plaza Mall'],
  ['الإسكندرية', 'الإسكندرية', 'مول سان ستيفانو', 'San Stefano Mall'],
  ['الإسكندرية', 'الإسكندرية', 'محطة سيدي جابر', 'Sidi Gaber Railway Station'],
  ['الإسكندرية', 'الإسكندرية', 'جامعة فاروس', 'Pharos University in Alexandria'],
  ['الإسكندرية', 'الإسكندرية', 'الأكاديمية العربية للعلوم والتكنولوجيا', 'Arab Academy for Science, Technology and Maritime Transport'],
  ['الإسكندرية', 'الإسكندرية', 'مستشفى الشاطبي الجامعي', 'Shatby University Hospital'],
  ['القاهرة', 'القاهرة', 'فورسيزونز نايل بلازا', 'Four Seasons Hotel Cairo at Nile Plaza'],
  ['القاهرة', 'القاهرة', 'ماريوت الزمالك', 'Cairo Marriott Hotel'],
  ['القاهرة', 'القاهرة', 'كمبينسكي النيل', 'Kempinski Nile Hotel'],
  ['القاهرة', 'القاهرة', 'رمسيس هيلتون', 'Ramses Hilton'],
  ['الجيزة', 'الجيزة', 'مينا هاوس', 'Marriott Mena House'],
  ['الساحل الشمالي', 'مطروح', 'هاسيندا وايت', 'Hacienda White'],
];

test('every named hotel or landmark is listed once, in its own city, and asks for a price review', () => {
  for (const [city, governorate, name] of NAMED_PLACES) {
    const matches = DIRECTORY_PLACES.filter(
      (place) => normalizeDirectoryText(place.name) === normalizeDirectoryText(name)
    );
    assert.equal(matches.length, 1, `${name} must be listed once, found ${matches.length}`);
    assert.equal(matches[0]?.city, city, `${name} is filed under ${matches[0]?.city}`);
    assert.equal(matches[0]?.governorate, governorate, name);
    assert.equal(matches[0]?.kind, 'area', name);
    assert.equal(matches[0]?.pricingReview, true, `${name} must carry the price review label`);
    assert.equal(areaConfirmsCity(matches[0]!), false, `${name} must not confirm the city for pricing`);
  }
});

test('every named hotel or landmark is found in Arabic, in English and inside its city', () => {
  for (const [city, , name, english] of NAMED_PLACES) {
    assert.equal(searchPlaceDirectory(name, { city, limit: 1 })[0]?.name, name, `Arabic: ${name}`);
    assert.equal(searchPlaceDirectory(english, { city, limit: 1 })[0]?.name, name, `English: ${english}`);
    assert.ok(
      searchPlaceDirectory(name, { city, strictCity: true, limit: 10 }).some((place) => place.name === name),
      `${name} is not suggested inside ${city}`
    );
  }
});

test('the words customers actually type reach the right hotel', () => {
  const typed: Array<[typed: string, expected: string, city: string]> = [
    ['فورسيزونز', 'فورسيزونز سان ستيفانو', 'الإسكندرية'],
    ['فور سيزون', 'فورسيزونز سان ستيفانو', 'الإسكندرية'],
    ['Four Seasons', 'فورسيزونز سان ستيفانو', 'الإسكندرية'],
    ['سان جوفاني', 'سان جيوفاني', 'الإسكندرية'],
    ['شيراتون', 'شيراتون المنتزه', 'الإسكندرية'],
    ['هيلتون', 'هيلتون كورنيش الإسكندرية', 'الإسكندرية'],
    ['فندق سيسيل', 'سيسيل', 'الإسكندرية'],
    ['جرين بلازا', 'جرين بلازا مول', 'الإسكندرية'],
    ['محطة قطار سيدي جابر', 'محطة سيدي جابر', 'الإسكندرية'],
    ['الاكاديمية العربية', 'الأكاديمية العربية للعلوم والتكنولوجيا', 'الإسكندرية'],
    ['كمبينسكي', 'كمبينسكي النيل', 'القاهرة'],
    ['ماريوت', 'ماريوت الزمالك', 'القاهرة'],
    ['مينا هاوس', 'مينا هاوس', 'الجيزة'],
    ['Hacienda White', 'هاسيندا وايت', 'الساحل الشمالي'],
  ];
  for (const [typing, expected, city] of typed) {
    assert.equal(
      searchPlaceDirectory(typing, { city, limit: 1 })[0]?.name,
      expected,
      `typing ${typing} in ${city}`
    );
  }
});

test('a hotel from another city is never suggested in this one', () => {
  assert.deepEqual(searchPlaceDirectory('كمبينسكي', { city: 'الإسكندرية', strictCity: true }), []);
  assert.deepEqual(searchPlaceDirectory('سان جيوفاني', { city: 'القاهرة', strictCity: true }), []);
  assert.deepEqual(searchPlaceDirectory('هاسيندا وايت', { city: 'الإسكندرية', strictCity: true }), []);
});

test('the office city comes first when two places share a name', () => {
  // «فورسيزونز» is a hotel in Alexandria and two in Cairo.
  const fourSeasons = searchPlaceDirectory('فورسيزونز', { limit: 6 });
  assert.equal(fourSeasons[0]?.name, 'فورسيزونز سان ستيفانو');
  assert.equal(fourSeasons[0]?.city, 'الإسكندرية');
  // «هيلتون» the same: the corniche hotel before the Cairo one.
  assert.equal(searchPlaceDirectory('هيلتون', { limit: 6 })[0]?.name, 'هيلتون كورنيش الإسكندرية');
  // A city the form already knows still wins over the office city.
  assert.equal(
    searchPlaceDirectory('فورسيزونز', { city: 'القاهرة', limit: 6 })[0]?.name,
    'فورسيزونز نايل بلازا'
  );
});

test('the definite article is optional on either side of the name', () => {
  assert.equal(searchPlaceDirectory('عجمي')[0]?.name, 'العجمي');
  assert.equal(searchPlaceDirectory('عجمي')[0]?.city, 'الإسكندرية');
  // The district itself comes before a compound named after it.
  assert.equal(searchPlaceDirectory('منتزه')[0]?.name, 'المنتزه');
  assert.equal(searchPlaceDirectory('معادي')[0]?.name, 'المعادي');
});

test('a foreign v written as ڤ reaches the place', () => {
  assert.deepEqual(
    searchPlaceDirectory('ماونتن ڤيو').map((place) => place.name),
    ['ماونتن فيو أكتوبر بارك', 'ماونتن فيو آي سيتي']
  );
  assert.equal(searchPlaceDirectory('سولي ڤي')[0]?.name, 'سولي في');
});

test('a two-word name typed as one word reaches the place', () => {
  assert.equal(searchPlaceDirectory('ابوقير')[0]?.name, 'أبو قير');
  assert.equal(searchPlaceDirectory('كفرعبده')[0]?.name, 'كفر عبده');
  assert.equal(searchPlaceDirectory('محرمبك')[0]?.name, 'محرم بك');
  assert.equal(searchPlaceDirectory('سيديجابر')[0]?.name, 'سيدي جابر');
});

test('the looser spelling never matches a name that only shares letters', () => {
  // «مجمع اديان» carries the letters of «معادي» once the spaces come out.
  assert.deepEqual(searchPlaceDirectory('معادي').map((place) => place.name), ['المعادي']);
});

test('a joined spelling keeps the article of the second word', () => {
  assert.equal(searchPlaceDirectory('برجالعرب')[0]?.name, 'برج العرب');
  assert.equal(searchPlaceDirectory('كفرالدوار')[0]?.name, 'كفر الدوار');
  assert.equal(searchPlaceDirectory('أبوالمطامير')[0]?.name, 'أبو المطامير');
  assert.equal(searchPlaceDirectory('واديالنطرون')[0]?.name, 'وادي النطرون');
});

test('the joined spelling still never matches a name that only shares letters', () => {
  assert.deepEqual(searchPlaceDirectory('معادي').map((place) => place.name), ['المعادي']);
  assert.deepEqual(searchPlaceDirectory('الاديان').map((place) => place.name), ['مجمع الأديان']);
});

// The street customers name in Cairo, and the district's other spelling.
test('Abbas El Akkad and the Bakos spelling reach their places', () => {
  assert.equal(searchPlaceDirectory('عباس العقاد', { city: 'القاهرة', limit: 1 })[0]?.name, 'عباس العقاد');
  assert.equal(searchPlaceDirectory('شارع عباس العقاد', { limit: 1 })[0]?.name, 'عباس العقاد');
  assert.equal(searchPlaceDirectory('بكوس', { city: 'الإسكندرية', limit: 1 })[0]?.name, 'باكوس');
});

test('one typing slip still reaches the place', () => {
  // An extra letter, a missing one, a swapped pair, a wrong one.
  assert.equal(searchPlaceDirectory('الاسكندرييه')[0]?.name, 'الإسكندرية');
  assert.equal(searchPlaceDirectory('سموحا')[0]?.name, 'سموحة');
  assert.equal(searchPlaceDirectory('الشاطببي')[0]?.name, 'الشاطبي');
  assert.equal(searchPlaceDirectory('الماعدي')[0]?.name, 'المعادي');
  assert.equal(searchPlaceDirectory('كورنييش')[0]?.name, 'كورنيش الإسكندرية');
});

test('a slip never outranks a name that was typed right', () => {
  assert.equal(searchPlaceDirectory('سموحة')[0]?.name, 'سموحة');
  assert.equal(searchPlaceDirectory('المنتزه')[0]?.name, 'المنتزه');
  assert.equal(searchPlaceDirectory('الإسكندرية')[0]?.name, 'الإسكندرية');
});

test('a different first letter is a different name, not a slip', () => {
  assert.deepEqual(searchPlaceDirectory('نموحه'), []);
  // Four letters is the shortest name a slip still leaves recognisable.
  assert.deepEqual(searchPlaceDirectory('مطار'), []);
  assert.deepEqual(searchPlaceDirectory('جليك'), []);
});

test('the typed words can come in any order', () => {
  assert.equal(searchPlaceDirectory('جابر سيدي')[0]?.name, 'سيدي جابر');
  assert.equal(searchPlaceDirectory('العقاد عباس')[0]?.name, 'عباس العقاد');
  assert.equal(searchPlaceDirectory('نصر مدينة')[0]?.name, 'مدينة نصر');
});

test('a word in front that the name does not carry still reaches it', () => {
  assert.equal(searchPlaceDirectory('شارع سيدي جابر')[0]?.name, 'سيدي جابر');
  assert.equal(searchPlaceDirectory('مطار برج العرب')[0]?.name, 'برج العرب');
  assert.equal(searchPlaceDirectory('فندق فورسيزونز سان ستيفانو')[0]?.name, 'فورسيزونز سان ستيفانو');
});

test('the word rule never invents a place', () => {
  assert.deepEqual(searchPlaceDirectory('جابر محمد'), []);
  // «فيو» on its own is not «فيكتوريا».
  assert.equal(searchPlaceDirectory('سولي ڤي')[0]?.name, 'سولي في');
  assert.equal(searchPlaceDirectory('ماونتن ڤيو').length, 2);
});

test('a strict city that answers nothing still reaches a whole city', () => {
  // «برج العرب» is a city entry, not a district inside الإسكندرية, so the
  // strict pass alone drops the name the customer typed.
  const airport = searchPlaceDirectory('مطار برج العرب', { city: 'الإسكندرية', strictCity: true });
  assert.equal(airport[0]?.name, 'برج العرب');
  assert.equal(airport[0]?.kind, 'city');
  // A hotel or a district from another city still stays out of this one.
  assert.deepEqual(searchPlaceDirectory('كمبينسكي', { city: 'الإسكندرية', strictCity: true }), []);
  // A strict search that does answer is not widened.
  assert.ok(
    searchPlaceDirectory('سموحة', { city: 'الإسكندرية', strictCity: true }).every((place) => place.city === 'الإسكندرية')
  );
});
