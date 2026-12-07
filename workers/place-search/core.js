const EGYPT_PLACE_ALIASES = [
  { canonical: 'smouha alexandria', aliases: ['سموحة', 'سموحه', 'smouha', 'smouha alexandria'] },
  { canonical: 'sidi gaber alexandria', aliases: ['سيدي جابر', 'سيدى جابر', 'sidi gaber', 'sidy gaber'] },
  { canonical: 'san stefano alexandria', aliases: ['سان ستيفانو', 'سان استفانو', 'san stefano', 'san stephano'] },
  { canonical: 'gleem alexandria', aliases: ['جليم', 'gleem', 'glim'] },
  { canonical: 'loran alexandria', aliases: ['لوران', 'loran', 'lauran'] },
  { canonical: 'miami alexandria', aliases: ['ميامي', 'miami alexandria', 'miami'] },
  { canonical: 'mandara alexandria', aliases: ['المندرة', 'مندرة', 'el mandara', 'mandara'] },
  { canonical: 'montaza alexandria', aliases: ['المنتزه', 'المنتزة', 'montaza', 'montazah'] },
  { canonical: 'maamoura alexandria', aliases: ['المعمورة', 'المعموره', 'maamoura', 'mamoura'] },
  { canonical: 'agami alexandria', aliases: ['العجمي', 'عجمي', 'agami', 'el agamy'] },
  { canonical: 'kafr abdo alexandria', aliases: ['كفر عبده', 'كفرعبده', 'kafr abdo', 'kafr abdou'] },
  { canonical: 'fleming alexandria', aliases: ['فلمنج', 'فليمنج', 'fleming'] },
  { canonical: 'ras el tin alexandria', aliases: ['راس التين', 'رأس التين', 'ras el tin', 'ras el teen'] },
  { canonical: 'downtown cairo', aliases: ['وسط البلد', 'وسط القاهره', 'downtown cairo', 'cairo downtown'] },
  { canonical: 'tahrir square cairo', aliases: ['ميدان التحرير', 'التحرير', 'tahrir square', 'tahrir cairo'] },
  { canonical: 'nasr city cairo', aliases: ['مدينة نصر', 'مدينه نصر', 'nasr city', 'madinet nasr'] },
  { canonical: 'heliopolis cairo', aliases: ['مصر الجديدة', 'هليوبوليس', 'heliopolis', 'masr el gedida', 'misr el gedida'] },
  { canonical: 'maadi cairo', aliases: ['المعادي', 'معادي', 'maadi', 'el maadi'] },
  { canonical: 'zamalek cairo', aliases: ['الزمالك', 'zamalek', 'zamaleek'] },
  { canonical: 'dokki giza', aliases: ['الدقي', 'دقي', 'dokki', 'el dokki'] },
  { canonical: 'mohandessin giza', aliases: ['المهندسين', 'مهندسين', 'mohandessin', 'mohandeseen'] },
  { canonical: '6th of october city giza', aliases: ['٦ اكتوبر', '6 اكتوبر', 'السادس من اكتوبر', '6th of october', 'sixth of october', 'october city'] },
  { canonical: 'sheikh zayed city giza', aliases: ['الشيخ زايد', 'شيخ زايد', 'sheikh zayed', 'sheikh zayed city'] },
  { canonical: 'new cairo fifth settlement', aliases: ['التجمع الخامس', 'القاهرة الجديدة', 'new cairo', 'fifth settlement', 'tagamoa khames'] },
  { canonical: 'rehab city new cairo', aliases: ['الرحاب', 'مدينة الرحاب', 'rehab', 'el rehab'] },
  { canonical: 'madinaty new cairo', aliases: ['مدينتي', 'مدينتى', 'madinaty', 'madinati'] },
  { canonical: 'ain sokhna', aliases: ['العين السخنة', 'عين السخنه', 'ain sokhna', 'el sokhna'] },
  { canonical: 'new alamein', aliases: ['العلمين الجديدة', 'مدينة العلمين الجديدة', 'new alamein', 'new alamain'] },
  { canonical: 'marina north coast egypt', aliases: ['مارينا الساحل', 'marina north coast', 'marina el sahel'] },
  { canonical: 'marina 5 north coast egypt', aliases: ['مارينا 5', 'مارينا ٥', 'قرية مارينا 5', 'marina 5', 'marina five'] },
  { canonical: 'ras el hekma north coast', aliases: ['راس الحكمة', 'رأس الحكمة', 'ras el hekma', 'ras al hekma'] },
  { canonical: 'marassi north coast egypt', aliases: ['مراسي', 'marassi', 'marassi north coast'] },
  { canonical: 'hacienda bay north coast egypt', aliases: ['هاسيندا باي', 'hacienda bay', 'hacienda bay north coast'] },
  { canonical: 'hacienda white north coast egypt', aliases: ['هاسيندا وايت', 'hacienda white', 'hacienda white north coast'] },
  { canonical: 'amwaj north coast egypt', aliases: ['امواج الساحل', 'أمواج الساحل', 'amwaj', 'amwaj north coast'] },
  { canonical: 'diplo north coast egypt', aliases: ['ديبلو الساحل', 'ديبلو', 'diplo', 'diplo north coast'] },
  { canonical: 'stella north coast egypt', aliases: ['ستيلا الساحل', 'ستيلا', 'stella', 'stella north coast'] },
  { canonical: 'sidi abdel rahman north coast egypt', aliases: ['سيدي عبد الرحمن', 'سيدي عبدالرحمن', 'sidi abdel rahman', 'sidi abd el rahman'] },
  { canonical: 'ghazala bay north coast egypt', aliases: ['غزالة باي', 'غزاله باي', 'ghazala bay', 'ghazala bay north coast'] },
  { canonical: 'seashell north coast egypt', aliases: ['سي شيل', 'سيشل الساحل', 'seashell', 'sea shell north coast'] },
  { canonical: 'fouka bay north coast egypt', aliases: ['فوكا باي', 'fouka bay', 'fouka bay north coast'] },
  { canonical: 'mountain view ras el hekma north coast egypt', aliases: ['ماونتن فيو راس الحكمة', 'ماونتن فيو رأس الحكمة', 'mountain view ras el hekma', 'mountain view north coast'] },
  { canonical: 'el dabaa matrouh egypt', aliases: ['الضبعة', 'الضبعه', 'el dabaa', 'al dabaa', 'dabaa'] },
  { canonical: 'hurghada', aliases: ['الغردقة', 'غردقة', 'hurghada', 'ghardaqa'] },
  { canonical: 'sharm el sheikh', aliases: ['شرم الشيخ', 'شرم', 'sharm el sheikh', 'sharm'] },
  { canonical: 'ibrahimia alexandria', aliases: ['الإبراهيمية', 'ابراهيمية', 'ibrahimia', 'el ibrahimia'] },
  { canonical: 'camp caesar alexandria', aliases: ['كامب شيزار', 'كامب شيزار', 'camp caesar', 'camp cesar'] },
  { canonical: 'roushdy alexandria', aliases: ['رشدي', 'روشدِي', 'roushdy', 'rushdy'] },
  { canonical: 'victoria alexandria', aliases: ['فيكتوريا', 'victoria alexandria', 'victoria'] },
  { canonical: 'abu qir alexandria', aliases: ['ابو قير', 'أبو قير', 'abu qir', 'aboukir'] },
  { canonical: 'bab sharq alexandria', aliases: ['باب شرقي', 'bab sharq', 'bab shark'] },
  { canonical: 'mansheya alexandria', aliases: ['المنشية', 'المنشيه', 'mansheya', 'manshiyya'] },
  { canonical: 'moharam bek alexandria', aliases: ['محرم بك', 'محرم بيك', 'moharam bek', 'moharam bey'] },
  { canonical: 'attarin alexandria', aliases: ['العطارين', 'attarin', 'el attarin'] },
  { canonical: 'asafra alexandria', aliases: ['العصافرة', 'العصافره', 'asafra', 'el asafra'] },
  { canonical: 'dekheila alexandria', aliases: ['الدخيلة', 'الدخيله', 'dekheila', 'el dekheila'] },
  { canonical: 'raml station alexandria', aliases: ['محطة الرمل', 'ميدان محطة الرمل', 'raml station', 'mahatet el raml'] },
  { canonical: 'garden city cairo', aliases: ['جاردن سيتي', 'garden city cairo', 'garden city'] },
  { canonical: 'abdeen cairo', aliases: ['عابدين', 'abdeen', 'abdin'] },
  { canonical: 'shubra cairo', aliases: ['شبرا', 'shubra', 'shoubra'] },
  { canonical: 'ain shams cairo', aliases: ['عين شمس', 'ain shams', 'ein shams'] },
  { canonical: 'abbassia cairo', aliases: ['العباسية', 'العباسيه', 'abbassia', 'abbaseya'] },
  { canonical: 'mokattam cairo', aliases: ['المقطم', 'mokattam', 'el mokattam'] },
  { canonical: 'katameya cairo', aliases: ['القطامية', 'القطاميه', 'katameya', 'katamia'] },
  { canonical: 'sayeda zeinab cairo', aliases: ['السيدة زينب', 'السيده زينب', 'sayeda zeinab', 'sayedda zeinab'] },
  { canonical: 'manial cairo', aliases: ['المنيل', 'manial', 'el manial'] },
  { canonical: 'bulaq cairo', aliases: ['بولاق', 'bulaq', 'boulaq'] },
  { canonical: 'maadi degla cairo', aliases: ['دجلة المعادي', 'معادي دجلة', 'maadi degla', 'degla maadi'] },
  { canonical: 'zahraa nasr city cairo', aliases: ['زهراء مدينة نصر', 'زهراء مدينةنصر', 'zahraa nasr city'] },
  { canonical: 'haram giza', aliases: ['الهرم', 'شارع الهرم', 'haram giza', 'el haram'] },
  { canonical: 'faisal giza', aliases: ['فيصل', 'شارع فيصل', 'faisal giza', 'faisal street'] },
  { canonical: 'agouza giza', aliases: ['العجوزة', 'العجوزه', 'agouza', 'el agouza'] },
  { canonical: 'imbaba giza', aliases: ['امبابة', 'إمبابة', 'imbaba', 'imaba'] },
  { canonical: 'bulaq dakrour giza', aliases: ['بولاق الدكرور', 'bulaq dakrour', 'boulaq el dakrour'] },
  { canonical: 'mansoura', aliases: ['المنصورة', 'المنصوره', 'mansoura', 'el mansoura'] },
  { canonical: 'tanta', aliases: ['طنطا', 'tanta'] },
  { canonical: 'damanhour', aliases: ['دمنهور', 'damanhour', 'damanhur'] },
  { canonical: 'kafr el sheikh', aliases: ['كفر الشيخ', 'kafr el sheikh', 'kafr elsheikh'] },
  { canonical: 'zagazig', aliases: ['الزقازيق', 'zagazig', 'el zagazig'] },
  { canonical: 'ismailia', aliases: ['الإسماعيلية', 'الاسماعيليه', 'ismailia', 'ismailiya'] },
  { canonical: 'port said', aliases: ['بورسعيد', 'port said', 'port-said'] },
  { canonical: 'suez', aliases: ['السويس', 'suez', 'el suez'] },
  { canonical: 'damietta', aliases: ['دمياط', 'damietta', 'domiat'] },
  { canonical: 'beni suef', aliases: ['بني سويف', 'beni suef', 'bani suef'] },
  { canonical: 'minya', aliases: ['المنيا', 'minya', 'el minya'] },
  { canonical: 'assiut', aliases: ['أسيوط', 'اسيوط', 'assiut', 'asyut'] },
  { canonical: 'sohag', aliases: ['سوهاج', 'sohag', 'souhag'] },
  { canonical: 'qena', aliases: ['قنا', 'qena', 'kena'] },
  { canonical: 'luxor', aliases: ['الأقصر', 'الاقصر', 'luxor', 'el luxor'] },
  { canonical: 'aswan', aliases: ['أسوان', 'اسوان', 'aswan', 'asouan'] },
  { canonical: 'faiyum', aliases: ['الفيوم', 'faiyum', 'fayoum'] },
  { canonical: 'marsa matruh', aliases: ['مرسى مطروح', 'مطروح', 'marsa matruh'] },
  { canonical: 'el arish', aliases: ['العريش', 'el arish', 'arish'] },
  { canonical: 'dahab', aliases: ['دهب', 'dahab'] },
  { canonical: 'nuweiba', aliases: ['نويبع', 'nuweiba', 'nweiba'] },
  { canonical: 'safaga', aliases: ['سفاجا', 'safaga'] },
  { canonical: 'marsa alam', aliases: ['مرسى علم', 'marsa alam'] },
  { canonical: 'ras sudr', aliases: ['رأس سدر', 'راس سدر', 'ras sudr'] },
  { canonical: 'el tor', aliases: ['الطور', 'el tor', 'at tur'] },
  { canonical: 'kharga', aliases: ['الخارجه', 'الخارجة', 'kharga'] },
  { canonical: 'dakhla', aliases: ['الداخله', 'الداخلة', 'dakhla'] },
  { canonical: 'kharga', aliases: ['الخارجة', 'kharga', 'el kharga'] },
  { canonical: 'dakhla', aliases: ['الداخلة', 'dakhla', 'el dakhla'] },
  { canonical: 'marsa matruh', aliases: ['مرسى مطروح', 'مطروح', 'marsa matruh', 'marsaa matrouh'] },
  { canonical: 'el arish', aliases: ['العريش', 'el arish', 'arish'] },
  { canonical: 'dahab', aliases: ['دهب', 'dahab'] },
  { canonical: 'nuweiba', aliases: ['نويبع', 'nuweiba', 'nweiba'] },
  { canonical: 'safaga', aliases: ['سفاجا', 'safaga', 'safaja'] },
  { canonical: 'marsa alam', aliases: ['مرسى علم', 'marsa alam', 'marsaalam'] },
  { canonical: 'ras sudr', aliases: ['رأس سدر', 'راس سدر', 'ras sudr'] },
  { canonical: 'el tor', aliases: ['الطور', 'el tor', 'at tur'] },
];

function resolveEgyptianPlaceAlias(normalized) {
  const compact = normalized.replace(/\s/g, '');
  for (const entry of EGYPT_PLACE_ALIASES) {
    for (const alias of entry.aliases) {
      const normalizedAlias = normalizeSearchText(alias);
      const compactAlias = normalizedAlias.replace(/\s/g, '');
      if (normalized === normalizedAlias || compact === compactAlias) {
        return entry;
      }
    }
  }
  return null;
}

export function expandEgyptianPlaceQuery(value) {
  const normalized = normalizeSearchText(value);
  const exact = resolveEgyptianPlaceAlias(normalized);
  if (exact) return { canonicalQuery: exact.canonical, aliases: exact.aliases, localityHint: exact.canonical.split(' ').slice(-1)[0] };
  for (const entry of EGYPT_PLACE_ALIASES) {
    const normalizedCanonical = normalizeSearchText(entry.canonical);
    if (normalized.includes(normalizedCanonical)) {
      return { canonicalQuery: normalized, aliases: entry.aliases, localityHint: entry.canonical.split(' ').slice(-1)[0] };
    }
    for (const alias of entry.aliases) {
      const normalizedAlias = normalizeSearchText(alias);
      if (normalized.includes(normalizedAlias) && normalizedAlias.length >= 4) {
        return {
          canonicalQuery: normalized.replace(normalizedAlias, entry.canonical).replace(/\s+/g, ' ').trim(),
          aliases: entry.aliases,
          localityHint: entry.canonical.split(' ').slice(-1)[0],
        };
      }
    }
  }
  if (normalized.length >= 4) {
    const prefixMatches = EGYPT_PLACE_ALIASES.filter((entry) =>
      entry.aliases.some((alias) => normalizeSearchText(alias).startsWith(normalized))
    );
    if (prefixMatches.length === 1) {
      const entry = prefixMatches[0];
      return { canonicalQuery: entry.canonical, aliases: entry.aliases, localityHint: entry.canonical.split(' ').slice(-1)[0] };
    }
  }
  return { canonicalQuery: normalized, aliases: [], localityHint: '' };
}

const CITY_ALIASES = [
  { canonical: 'alexandria', aliases: ['الاسكندريه', 'اسكندريه', 'alexandria', 'alex'] },
  { canonical: 'cairo', aliases: ['القاهره', 'قاهره', 'cairo'] },
  { canonical: 'giza', aliases: ['الجيزه', 'جيزه', 'giza'] },
  { canonical: 'borg el arab', aliases: ['برج العرب', 'borg el arab'] },
  { canonical: 'sharm el sheikh', aliases: ['شرم الشيخ', 'sharm el sheikh', 'sharm'] },
  { canonical: 'hurghada', aliases: ['الغردقه', 'غردقه', 'hurghada'] },
  { canonical: 'alamein', aliases: ['العلمين', 'alamein', 'new alamein'] },
  { canonical: 'north coast', aliases: ['الساحل الشمالي', 'north coast'] },
  { canonical: 'mansoura', aliases: ['المنصوره', 'المنصورة', 'mansoura', 'el mansoura'] },
  { canonical: 'tanta', aliases: ['طنطا', 'tanta'] },
  { canonical: 'damanhour', aliases: ['دمنهور', 'damanhour', 'damanhur'] },
  { canonical: 'kafr el sheikh', aliases: ['كفر الشيخ', 'kafr el sheikh', 'kafr elsheikh'] },
  { canonical: 'zagazig', aliases: ['الزقازيق', 'zagazig'] },
  { canonical: 'ismailia', aliases: ['الاسماعيليه', 'الإسماعيلية', 'ismailia'] },
  { canonical: 'port said', aliases: ['بورسعيد', 'port said'] },
  { canonical: 'suez', aliases: ['السويس', 'suez'] },
  { canonical: 'damietta', aliases: ['دمياط', 'damietta'] },
  { canonical: 'beni suef', aliases: ['بني سويف', 'beni suef', 'bani suef'] },
  { canonical: 'minya', aliases: ['المنيا', 'minya'] },
  { canonical: 'assiut', aliases: ['اسيوط', 'أسيوط', 'assiut', 'asyut'] },
  { canonical: 'sohag', aliases: ['سوهاج', 'sohag'] },
  { canonical: 'qena', aliases: ['قنا', 'qena'] },
  { canonical: 'luxor', aliases: ['الاقصر', 'الأقصر', 'luxor'] },
  { canonical: 'aswan', aliases: ['اسوان', 'أسوان', 'aswan'] },
  { canonical: 'faiyum', aliases: ['الفيوم', 'faiyum', 'fayoum'] },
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

export function getEgyptianPlaceSearchVariants(value) {
  const normalized = normalizeSearchText(value);
  const expanded = expandEgyptianPlaceQuery(normalized);
  if (!expanded.aliases.length) return [normalized];

  // Keep street, gate, phase and compound details in every language variant.
  // Replacing only the recognized locality avoids the previous behavior where
  // fallback variants collapsed to the district name and discarded user context.
  const matchedEntry = EGYPT_PLACE_ALIASES.find((entry) => entry.aliases === expanded.aliases);
  const canonicalLocality = matchedEntry ? normalizeSearchText(matchedEntry.canonical) : '';
  const canonicalContext = ['north coast egypt', 'matrouh egypt', 'north coast', 'alexandria', 'cairo', 'giza', 'egypt']
    .find((suffix) => canonicalLocality.endsWith(` ${suffix}`)) || '';
  const buildVariant = (alias) => {
    const normalizedAlias = normalizeSearchText(alias);
    const contextToAppend = canonicalContext === 'north coast egypt'
      && normalizedAlias.endsWith('north coast')
      ? 'egypt'
      : canonicalContext;
    const aliasWithContext = contextToAppend && !normalizedAlias.endsWith(canonicalContext)
      ? `${normalizedAlias} ${contextToAppend}`
      : normalizedAlias;
    if (!canonicalLocality || !expanded.canonicalQuery.includes(canonicalLocality)) {
      return expanded.canonicalQuery;
    }
    return expanded.canonicalQuery
      .replace(canonicalLocality, aliasWithContext)
      .replace(/\s+/g, ' ')
      .trim();
  };

  const arabic = expanded.aliases.find((alias) => /[\u0600-\u06FF]/.test(alias));
  const latin = expanded.aliases.find((alias) => /^[a-z]/i.test(alias));
  return [...new Set([
    expanded.canonicalQuery,
    arabic ? buildVariant(arabic) : expanded.canonicalQuery,
    latin ? buildVariant(latin) : expanded.canonicalQuery,
  ])].filter(Boolean).slice(0, 3);
}

export function canonicalizePlaceAlias(value) {
  const normalized = normalizeSearchText(value);
  const compact = normalized.replace(/\s/g, '');

  const fourSeasonsAliases = ['fourseasons', 'forseasons', 'فورسيزون', 'فورسيزونز'];
  if (fourSeasonsAliases.some((alias) => compact.includes(alias))) return 'four seasons';

  const known = resolveEgyptianPlaceAlias(normalized);
  if (known) return known.canonical;
  const expanded = expandEgyptianPlaceQuery(normalized);
  if (expanded.canonicalQuery !== normalized) return expanded.canonicalQuery;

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
  const expandedPlace = expandEgyptianPlaceQuery(normalizedQuery);
  const inferredCityFromAlias = /\balexandria\b/.test(expandedPlace.canonicalQuery) ? 'alexandria'
    : /\bcairo\b/.test(expandedPlace.canonicalQuery) || /\bnew cairo\b/.test(expandedPlace.canonicalQuery) ? 'cairo'
      : /\bgiza\b/.test(expandedPlace.canonicalQuery) ? 'giza'
        : /\bhurghada\b/.test(expandedPlace.canonicalQuery) ? 'hurghada'
          : /\bsharm el sheikh\b/.test(expandedPlace.canonicalQuery) ? 'sharm el sheikh'
            : /\balamein\b/.test(expandedPlace.canonicalQuery) ? 'alamein'
              : /\bnorth coast\b/.test(expandedPlace.canonicalQuery) ? 'north coast' : '';
  const canonicalCity = canonicalizeCity(city) || extracted.city || inferredCityFromAlias;
  const queryWithoutCity = city ? extracted.query : normalizedQuery;
  const canonicalQuery = canonicalizePlaceAlias(queryWithoutCity);
  const safeLang = lang === 'en' ? 'en' : 'ar';

  return {
    canonicalQuery,
    canonicalCity,
    lang: safeLang,
    country,
    keyMaterial: ['place-search-v2', country, canonicalCity, canonicalQuery].join('|'),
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

    // Photon is queried with an Egypt bounding box, but a bounding box alone
    // also contains parts of neighboring countries and offshore locations.
    // Require explicit Egyptian country evidence and plausible national bounds
    // before a result can be selected as an operational pickup/drop-off point.
    const longitude = coordinates[0];
    const latitude = coordinates[1];
    const country = normalizeSearchText(properties.country ?? '');
    const isEgyptianCountry = ['egypt', 'مصر', 'arab republic of egypt'].includes(country);
    const isWithinEgyptBounds =
      longitude >= 24.5 && longitude <= 37.5 &&
      latitude >= 21.5 && latitude <= 31.9;
    if (!isEgyptianCountry || !isWithinEgyptBounds) continue;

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
