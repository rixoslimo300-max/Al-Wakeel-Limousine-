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
  { canonical: 'kafr abdo roushdy alexandria', aliases: ['كفر عبده رشدي', 'كفرعبده رشدي', 'كفر عبده رشدى', 'كفرعبده رشدى', 'kafr abdo roushdy', 'kafr abdo rushdy'] },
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
  { canonical: 'marsa matruh', aliases: ['مرسى مطروح', 'مطروح', 'marsa matruh', 'matrouh'] },
  { canonical: 'el arish', aliases: ['العريش', 'el arish', 'arish'] },
  { canonical: 'dahab', aliases: ['دهب', 'dahab'] },
  { canonical: 'nuweiba', aliases: ['نويبع', 'nuweiba'] },
  { canonical: 'safaga', aliases: ['سفاجا', 'safaga'] },
  { canonical: 'marsa alam', aliases: ['مرسى علم', 'marsa alam'] },
  { canonical: 'ras sudr', aliases: ['رأس سدر', 'راس سدر', 'ras sudr'] },
  { canonical: 'el tor', aliases: ['الطور', 'el tor', 'at tur'] },
  { canonical: 'kharga', aliases: ['الخارجة', 'الخارجه', 'kharga'] },
  { canonical: 'dakhla', aliases: ['الداخلة', 'الداخله', 'dakhla'] },
];


const ARABIC_PREFIXES = ['وال','بال','كال','فال','لل','ال'];
const ARABIC_SUFFIXES = ['ها','هم','هن','كم','كن','نا','ية','يات','ين','ون','ات'];
const LATIN_ARABIC_CONFUSIONS = [
  ['kh','خ'], ['gh','غ'], ['sh','ش'], ['ch','تش'], ['th','ث'], ['dh','ذ'],
  ['ph','ف'], ['ou','و'], ['oo','و'], ['ee','ي'], ['ai','اي'], ['ei','ي'],
  ['aa','ا'], ['f','ف'], ['r','ر'],
];
const ARABIZI_DIGIT_LETTERS = { 7: 'ح', 3: 'ع', 2: 'ء', 5: 'خ' };
export function normalizeForTypoSearch(value) {
  let raw = String(value ?? '').normalize('NFKC').toLowerCase().trim();
  raw = raw.replace(/\bel\s*ma3adi\b/g, 'المعادي').replace(/\bma3adi\b/g, 'معادي');
  let s = normalizeSearchText(raw).replace(/\s+/g, ' ').trim();
  // Common Arabizi digits and phonetic spellings, normalized without changing display text.
  // A digit standing on its own is a number the customer typed, not an Arabizi
  // letter: «الحي 7 6 أكتوبر» keeps its 7 and 6, while «7elwan» still reads as
  // حلوان because that digit sits inside the word.
  s = s.replace(/\d/g, (digit, offset, whole) => {
    const before = offset > 0 ? whole[offset - 1] : ' ';
    const after = offset + 1 < whole.length ? whole[offset + 1] : ' ';
    if (/\s/.test(before) && /\s/.test(after)) return digit;
    return ARABIZI_DIGIT_LETTERS[digit] ?? digit;
  });
  for (const [latin, arabic] of LATIN_ARABIC_CONFUSIONS) s = s.replaceAll(latin, arabic);
  return s.replace(/\s+/g,' ').trim();
}
function stripArabicAffixes(token) {
  let t=token;
  for (const prefix of ARABIC_PREFIXES) if(t.startsWith(prefix)&&t.length-prefix.length>=3){t=t.slice(prefix.length);break;}
  for (const suffix of ARABIC_SUFFIXES) if(t.endsWith(suffix)&&t.length-suffix.length>=3){t=t.slice(0,-suffix.length);break;}
  return t;
}
function levenshteinBounded(a,b,max=2) {
  if(a===b)return 0;if(Math.abs(a.length-b.length)>max)return max+1;
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];let rowMin=i;
    for(let j=1;j<=b.length;j++){cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));rowMin=Math.min(rowMin,cur[j]);}
    if(rowMin>max)return max+1;prev=cur;
  }return prev[b.length];
}
export function typoAwareTokenScore(queryToken, candidateToken) {
  const q=normalizeForTypoSearch(queryToken), c=normalizeForTypoSearch(candidateToken);
  if (!q || !c) return 0;
  if (q === c) return 1;
  const qs=stripArabicAffixes(q), cs=stripArabicAffixes(c);
  if (qs === cs) return .96;
  if (c.startsWith(q) && q.length >= 3) return .88;
  if (q.startsWith(c) && c.length >= 4) return .78;
  const min=Math.min(q.length,c.length);
  if (min < 4) return 0;
  const d = levenshteinBounded(q, c, min >= 8 ? 2 : 1);
  if (d === 1) return .84;
  if (d === 2 && min >= 6) return .68;
  // Adjacent keyboard-key transposition (common fast typing error).
  if (q.length === c.length) {
    for (let i = 0; i < q.length - 1; i++) {
      if (q[i] !== c[i] && q[i] === c[i + 1] && q[i + 1] === c[i] && q.slice(i + 2) === c.slice(i + 2)) return .82;
    }
  }
  return 0;
}
const ALEXANDRIA_SEARCH_ORIGIN = { latitude: 31.2001, longitude: 29.9187 };

// Small, bounded preference for the business's own city and then the capital.
// It breaks ties between equally good matches; it never outweighs a matched
// word, so naming a place in another city still returns that place.
const CITY_TIER_BONUS = [1.5, 0.5, 0];

function getCandidateCityPriority(feature) {
  // Prefer structured locality/admin-area evidence. Never infer a city from
  // an arbitrary street-name occurrence in the free-form address.
  const locality = normalizeForTypoSearch(feature.city);
  const adminArea = normalizeForTypoSearch(feature.state);
  // Borg El Arab is operationally distinct from Alexandria city, despite sharing its governorate.
  if (['borg el arab', 'برج العرب'].some((term) => locality.includes(normalizeForTypoSearch(term)))) return 2;
  const alexandria = ['alexandria', 'الاسكندريه', 'محافظه الاسكندريه'];
  const cairo = ['cairo', 'القاهره', 'محافظه القاهره'];
  if ([locality, adminArea].some((value) => alexandria.some((term) => value.includes(normalizeForTypoSearch(term))))) return 0;
  if ([locality, adminArea].some((value) => cairo.some((term) => value.includes(normalizeForTypoSearch(term))))) return 1;
  return 2;
}

function distanceFromAlexandriaKm(feature) {
  const latitude = Number(feature.latitude);
  const longitude = Number(feature.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return Number.POSITIVE_INFINITY;
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(latitude - ALEXANDRIA_SEARCH_ORIGIN.latitude);
  const dLon = radians(longitude - ALEXANDRIA_SEARCH_ORIGIN.longitude);
  const lat1 = radians(ALEXANDRIA_SEARCH_ORIGIN.latitude);
  const lat2 = radians(latitude);
  const haversine = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

// Words that turn a bare place name into a venue or address query. When one is
// present the customer is looking for that specific thing, so administrative
// matches must not be pushed ahead of it.
const VENUE_WORDS = ['شاطئ','شاطى','مطار','فندق','محطه','محطة','شارع','ميدان','كوبرى','كوبري','برج','مول','مستشفى','مستشفي','جامعه','جامعة','مسجد','كنيسه','كنيسة','نادى','نادي','حديقه','حديقة','سوق','مدرسه','مدرسة','مستشفى'];

// A locality, district, suburb or city record outranks a named business or a
// sports venue when the customer typed nothing but a place name.
export function placeTypePriority(category) {
  // Geoapify writes categories as populated_place, sport.pitch, amenity.pitch, so
  // both separators have to become spaces before the tokens mean anything.
  const value = normalizeForTypoSearch(String(category || '').replace(/[_.]/g, ' '));
  if (!value) return 2;
  const tokens = value.split(' ').filter(Boolean);
  const isPlace = tokens.includes('place') && !tokens.includes('house');
  const adminWords = ['city','town','village','hamlet','municipality','county','state','region','district','suburb','neighbourhood','neighborhood','locality','borough','quarter','province','populated','administrative'];
  if (isPlace || tokens.some((token) => adminWords.includes(token))) return 0;
  const streetWords = ['street','road','avenue','residential','pedestrian','footway','path','square','highway','motorway','trunk','primary','secondary','tertiary','house'];
  if (tokens.some((token) => streetWords.includes(token))) return 1;
  return 2;
}

// The provider's administrative pass is only worth an extra request for a single
// place name: two words are usually a venue or a street, and the cost would be
// paid on almost every search.
export function isSinglePlaceNameQuery(query, city = '') {
  const cityTokens = new Set(normalizeForTypoSearch(city || '').split(' ').filter(Boolean));
  const tokens = normalizeForTypoSearch(query || '').split(' ').filter(Boolean).filter((token) => !cityTokens.has(token));
  return tokens.length === 1 && !VENUE_WORDS.some((word) => normalizeForTypoSearch(word) === tokens[0]);
}

// Neighbourhood names are often two words (سيدي جابر، أبو قير، كفر عبده). The
// administrative pass is worth its extra request for those too, but only while
// the query still looks like a name: no venue word, no digits from a street
// number, and never more than three words, which is where addresses and full
// venue names live.
// House numbers, flat numbers and punctuation stop a geocoder from matching a
// street at all: "27 شارع سوريا، المهندسين، القاهرة" fails where
// "شارع سوريا المهندسين القاهرة" returns the street. Retrying once with them
// stripped is the difference between a list of streets and "search unavailable".
export function simplifyAddressQuery(query) {
  const stripped = String(query ?? '')
    .replace(/[\u0660-\u0669\u06F0-\u06F9]/g, ' ')
    .replace(/[0-9]/g, ' ')
    .replace(/[،,.;:/\\\-\u2013\u2014()"'#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length >= 3 ? stripped : '';
}

export function isPlaceNameQuery(query, city = '') {
  const cityTokens = new Set(normalizeForTypoSearch(city || '').split(' ').filter(Boolean));
  const tokens = normalizeForTypoSearch(query || '').split(' ').filter(Boolean).filter((token) => !cityTokens.has(token));
  if (!tokens.length || tokens.length > 3) return false;
  if (tokens.some((token) => /[0-9]/.test(token))) return false;
  return !tokens.some((token) => VENUE_WORDS.some((word) => normalizeForTypoSearch(word) === token));
}

export function isBarePlaceQuery(query) {
  const tokens = normalizeForTypoSearch(query || '').split(' ').filter(Boolean);
  if (!tokens.length || tokens.length > 3) return false;
  return !tokens.some((token) => VENUE_WORDS.some((word) => normalizeForTypoSearch(word) === token));
}

// Rank the provider's candidates against the customer's own words.
//
// The query may be a single string or several spellings of the same search: the
// text the customer typed, and the canonical form the identity builder derived
// from it (which is usually transliterated). Each candidate is scored against
// every spelling and keeps its best result, because a neighbourhood often comes
// back as an Arabic-named place while a venue sharing the name comes back in
// Latin script. Ranking against the canonical form alone is what let a burger
// restaurant outrank سيدي جابر.
export function rankPlaceCandidates(features, query) {
  const queries = (Array.isArray(query) ? query : [query])
    .filter((value) => typeof value === 'string' && value.trim());
  const normalizedQueries = (queries.length ? queries : ['']).map((value) => normalizeForTypoSearch(value));
  const tokenSets = normalizedQueries.map((value) => [...new Set(value.split(' ').filter((token) => token.length > 1))]);
  const barePlaceQuery = queries.some((value) => isBarePlaceQuery(value));
  const queryMentionsParking = normalizedQueries
    .some((value) => ['parking', 'موقف', 'مواقف', 'باركينج', 'انتظار'].some((word) => value.includes(word)));
  const thresholds = tokenSets.map((tokens) => (tokens.length ? Math.min(.5, 1 / tokens.length) : 0));
  const anyQueryHasTokens = tokenSets.some((tokens) => tokens.length > 0);

  return features.map((feature, index) => {
    const name = normalizeForTypoSearch(feature.name);
    const address = normalizeForTypoSearch(feature.address);
    const locality = normalizeForTypoSearch(`${feature.city} ${feature.state}`);
    const fields = [name, address, locality].map((value) => value.split(' ').filter(Boolean));

    let bestScore = 0;
    let bestCoverage = 0;
    normalizedQueries.forEach((normalized, position) => {
      const qTokens = tokenSets[position];
      let weighted = 0;
      let covered = 0;
      for (const token of qTokens) {
        let best = 0;
        fields.forEach((words, fieldIndex) => {
          const score = Math.max(0, ...words.map((word) => typoAwareTokenScore(token, word)));
          const weight = [3.8, 1.5, 1.2][fieldIndex];
          if (score * weight > best) best = score * weight;
        });
        weighted += best;
        if (best > 0) covered += 1;
      }
      const phrase = name === normalized ? 9 : name.startsWith(normalized) ? 6 : name.includes(normalized) ? 3 : 0;
      const coverage = qTokens.length ? covered / qTokens.length : 0;
      const score = phrase + weighted + coverage * 2;
      if (score > bestScore || (score === bestScore && coverage > bestCoverage)) {
        bestScore = score;
        bestCoverage = coverage;
      }
    });

    const typePriority = placeTypePriority(feature.category);
    const typeBonus = barePlaceQuery ? (typePriority === 0 ? 6 : typePriority === 1 ? 2 : 0) : 0;
    // The car park of a mall shares the mall's name and sits closer to the main
    // road, so it answered "مول العرب" before the mall did. It is a part of the
    // venue, not the venue, unless the customer asked for parking.
    const parkingPenalty = !queryMentionsParking
      && String(feature.category || '').toLowerCase().includes('parking') ? 2 : 0;
    return {
      feature,
      index,
      score: bestScore + typeBonus - parkingPenalty,
      placeTypePriority: typePriority,
      coverage: bestCoverage,
      cityPriority: getCandidateCityPriority(feature),
      distanceKm: distanceFromAlexandriaKm(feature),
    };
  }).filter((candidate) => !anyQueryHasTokens
    || tokenSets.some((tokens, position) => tokens.length > 0 && candidate.coverage >= thresholds[position]))
    // The customer's own words decide the order. Alexandria and Cairo keep a
    // small preference on top of that, because this is an Alexandria business
    // and its customers mean their own city first; the bonus is deliberately
    // smaller than one matched word so a specific place named in another city
    // still wins. Distance only separates otherwise equal candidates.
    .sort((a, b) =>
      (b.score + CITY_TIER_BONUS[b.cityPriority]) - (a.score + CITY_TIER_BONUS[a.cityPriority])
      || b.coverage - a.coverage
      || a.cityPriority - b.cityPriority
      || a.distanceKm - b.distanceKm
      || a.index - b.index
    )
    .map((candidate) => candidate.feature);
}

// Business types and street words say what kind of thing the customer wants,
// not which one. Everything else in a short name query is the name itself.
const GENERIC_NAME_TOKENS = new Set([
  ...VENUE_WORDS, 'مطعم', 'كافيه', 'كافيتريا', 'مقهي', 'محل', 'فرع', 'سوبرماركت',
  'صيدليه', 'مخبز', 'حلواني', 'حلوانى', 'مصري', 'egypt',
].map((word) => normalizeForTypoSearch(word)));

const STREET_WORDS = new Set(['شارع', 'طريق', 'ميدان', 'كورنيش', 'محور', 'street', 'road', 'st']
  .map((word) => normalizeForTypoSearch(word)));

const LOCALITY_TOKENS = new Set();
for (const entry of EGYPT_PLACE_ALIASES) {
  for (const word of [...entry.aliases, entry.canonical].flatMap((alias) => normalizeForTypoSearch(alias).split(' '))) {
    if (word.length >= 3) LOCALITY_TOKENS.add(word);
  }
}
for (const entry of CITY_ALIASES) {
  for (const word of [...entry.aliases, entry.canonical].flatMap((alias) => normalizeForTypoSearch(alias).split(' '))) {
    if (word.length >= 3) LOCALITY_TOKENS.add(word);
  }
}

// A short query with no street word and no house number is a place name, and a
// place name has to match the name of the place.
export function isNameLikeQuery(query) {
  const tokens = normalizeForTypoSearch(query).split(' ').filter(Boolean);
  if (!tokens.length || tokens.length > 5) return false;
  if (tokens.some((token) => /[0-9]/.test(token))) return false;
  return !tokens.some((token) => STREET_WORDS.has(token));
}

export function significantNameTokens(query) {
  return normalizeForTypoSearch(query)
    .split(' ')
    .filter(Boolean)
    .filter((token) => token.length >= 3)
    .filter((token) => !GENERIC_NAME_TOKENS.has(token))
    .filter((token) => !LOCALITY_TOKENS.has(token));
}

// The name the customer typed must appear in the name of the venue offered.
// Without this, "حلواني صابر الابراهيميه" is answered with a different pastry
// shop because it shares the word حلواني and sits in the same city. A query
// that matches nothing confidently returns nothing, so the form keeps the
// customer's own text instead of offering an unverified venue.
export function filterToVerifiedVenueMatches(features, query) {
  if (!Array.isArray(features) || !features.length) return features;
  if (!isNameLikeQuery(query)) return features;
  const significant = significantNameTokens(query);
  if (!significant.length) return features;
  return features.filter((feature) => {
    const nameTokens = normalizeForTypoSearch(feature.name).split(' ').filter(Boolean);
    if (!nameTokens.length) return false;
    return significant.every((token) => Math.max(0, ...nameTokens.map((word) => typoAwareTokenScore(token, word))) >= 0.65);
  });
}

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

// Customers describe where a place is instead of naming it: "ورا مول العرب",
// "قريب من محطة مصر", "behind Mall of Arabia". The geocoder only understands
// the place itself, so the describing words are dropped from the text that is
// searched while the customer's own words still feed the ranking stage.
const SPATIAL_FILLER_PHRASES = [
  'قريب من', 'بجوار', 'بجانب', 'امام', 'قدام', 'ورا', 'وراء', 'خلف', 'جنب',
  'جانب', 'جوار', 'حول', 'مقابل', 'عند', 'behind', 'near', 'next to',
  'opposite', 'in front of',
];

export function stripSpatialFiller(value) {
  const normalized = normalizeSearchText(value);
  if (!normalized) return '';
  let stripped = normalized;
  let removed = false;
  for (const phrase of SPATIAL_FILLER_PHRASES) {
    const normalizedPhrase = normalizeSearchText(phrase);
    if (!normalizedPhrase) continue;
    if (stripped.startsWith(`${normalizedPhrase} `)) {
      stripped = stripped.slice(normalizedPhrase.length + 1).trim();
      removed = true;
      break;
    }
    const embedded = stripped.indexOf(` ${normalizedPhrase} `);
    if (embedded > 0) {
      stripped = `${stripped.slice(0, embedded)} ${stripped.slice(embedded + normalizedPhrase.length + 2)}`
        .replace(/\s+/g, ' ')
        .trim();
      removed = true;
      break;
    }
  }
  return removed && stripped.length >= 3 && stripped !== normalized ? stripped : '';
}

export function getEgyptianPlaceSearchVariants(value) {
  const normalized = normalizeSearchText(value);
  const stripped = stripSpatialFiller(normalized);
  // A describing word in front of the name is noise to a geocoder: search the
  // named place first and keep the customer's full wording as a fallback.
  const searched = stripped || normalized;
  const expanded = expandEgyptianPlaceQuery(searched);
  if (!expanded.aliases.length) return [...new Set([searched, normalized])].filter(Boolean);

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
    stripped ? normalized : '',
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
  // An explicitly typed city or a curated locality's canonical city outranks the
  // counterpart-endpoint context supplied by the booking form.
  const canonicalCity = extracted.city || inferredCityFromAlias || canonicalizeCity(city);
  const queryWithoutCity = extracted.city && extracted.query ? extracted.query : normalizedQuery;
  const canonicalQuery = canonicalizePlaceAlias(queryWithoutCity);
  const safeLang = lang === 'en' ? 'en' : 'ar';

  return {
    canonicalQuery,
    canonicalCity,
    lang: safeLang,
    country,
    // v14: a city named in the customer's own words now overrules the city the
    // form resolved (often the governorate), so answers cached for a numbered
    // district while it did not answer must not be served again.
    keyMaterial: ['place-search-v14', country, canonicalCity, canonicalQuery].join('|'),
  };
}

// Local gazetteer matching. The online providers answer most searches well but
// return nothing usable for a handful of well-known districts and landmarks, so a
// verified local record answers those. Matching is exact after normalisation: a
// typo, a house number or an extra word falls through to the providers instead of
// silently becoming a different place.
// The customer may name a city in Arabic or in Latin; both must filter the same
// gazetteer records, whose city field is Arabic.
const GAZETTEER_CITY_KEYS = {
  'الاسكندريه': 'alexandria', 'alexandria': 'alexandria', 'اسكندريه': 'alexandria',
  'القاهره': 'cairo', 'cairo': 'cairo',
  'بورسعيد': 'portsaid', 'port said': 'portsaid',
  'العلمين': 'alamein', 'alamein': 'alamein', 'el alamein': 'alamein',
  'مطروح': 'matruh', 'marsa matruh': 'matruh', 'مرسى مطروح': 'matruh',
  '6 اكتوبر': '6 اكتوبر', '٦ اكتوبر': '6 اكتوبر', '6 october': '6 اكتوبر',
  '6th of october': '6 اكتوبر', 'october 6': '6 اكتوبر',
  'السادس من اكتوبر': '6 اكتوبر',
};
// City comparison must not run through the transliteration table, which turns
// "alamein" into Arabic letters and would never meet the stored Arabic city.
export const normalizeCityText = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[\u064B-\u065F\u0670]/g, '')
  .replace(/\u0640/g, '')
  .toLowerCase()
  .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
  .replace(/\u0649/g, '\u064A')
  .replace(/\u0629/g, '\u0647')
  .replace(/[^\p{L}\p{N}\s]/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();
export const gazetteerCityKey = (value) => {
  const normalized = normalizeCityText(value);
  return GAZETTEER_CITY_KEYS[normalized] ?? normalized;
};
// A city name the customer writes may carry Arabic-Indic digits («٦ أكتوبر»)
// while the stored city carries Latin ones. Compare them as one name.
const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';
const foldCityDigits = (value) => String(value ?? '').replace(/[٠-٩۰-۹]/g, (digit) => String(ARABIC_INDIC_DIGITS.indexOf(digit) % 10));
export const cityNameKey = (value) => foldCityDigits(normalizeCityText(value));

/** Airports and their terminals: a name that means the same place in every city. */
const isAirportEntry = (entry) => String(entry?.category ?? '').startsWith('aeroway.');

const GAZETTEER_CITY_SUFFIXES = [
  'السادس من أكتوبر', '6 أكتوبر', '٦ أكتوبر', '6 اكتوبر', '٦ اكتوبر',
  '6 october', '6th of october',
  'الاسكندرية', 'الاسكندريه', 'alexandria',
  'القاهرة', 'القاهره', 'cairo',
  'مطروح', 'marsa matruh', 'مرسى مطروح',
  'بورسعيد', 'port said',
];

export function findGazetteerMatches(query, city = '', gazetteer = []) {
  if (!Array.isArray(gazetteer) || !gazetteer.length) return [];
  const normalized = normalizeForTypoSearch(query || '');
  if (!normalized) return [];
  let cityHint = String(city || '').trim();

  const matchAll = (candidate) => gazetteer.filter((entry) => {
    const names = [entry.name, entry.nameEn, ...(Array.isArray(entry.aliases) ? entry.aliases : [])]
      .filter(Boolean)
      .map((value) => normalizeForTypoSearch(value));
    return names.includes(candidate);
  });
  // «الحي الأول» names a district in more than one city, so the words alone are
  // not enough: the customer has to name that city in their own text, or the
  // form has to be working in it. Any other city, or none at all, drops a record
  // marked requiresCity from the match set: the providers answer instead, which
  // is better than a district in the wrong city.
  const withCityNamed = (entries) => entries.filter((entry) => {
    if (!entry.requiresCity) return true;
    const entryKey = gazetteerCityKey(entry.city);
    if (!entryKey) return false;
    if (cityHint && gazetteerCityKey(cityHint) === entryKey) return true;
    return cityNameKey(query || '').includes(cityNameKey(entry.city));
  });

  const inCity = (entries) => {
    const key = gazetteerCityKey(cityHint);
    if (!key) return entries;
    // An airport is the airport: the city the form happens to be working in
    // cannot turn «مطار القاهرة» into something in Alexandria.
    // The customer's own words also win: a city named in the query is a
    // constraint the hint must not overrule, and the hint can be the governorate
    // («giza») rather than the city the customer wrote.
    return entries.filter((entry) => isAirportEntry(entry)
      || gazetteerCityKey(entry.city) === key
      || cityNameKey(query || '').includes(cityNameKey(entry.city)));
  };

  // The whole query first: an entry whose own name ends with a city name
  // (مكتبة الإسكندرية) must not be shortened into a different word.
  const direct = inCity(withCityNamed(matchAll(normalized)));
  if (direct.length) return direct;


  // The city the form is working in can only disambiguate a name two places
  // share. A name that belongs to exactly one place is that place, wherever the
  // form happens to be: «فندق ماريوت» while the pickup is in Alexandria is the
  // Cairo hotel, not something else entirely.
  const all = withCityNamed(matchAll(normalized));
  if (all.length === 1) return all;

  // The customer may also name a place in another city than the one the form is
  // working in, spelling that city out («فندق ماريوت القاهرة»). The words win
  // when they carry that place's own city or governorate name.
  const cityWords = normalizeCityText(query || '');
  const named = all.filter((entry) =>
    (entry.city && cityWords.includes(normalizeCityText(entry.city))) ||
    (entry.governorate && cityWords.includes(normalizeCityText(entry.governorate)))
  );
  if (named.length) return named;

  // Otherwise a trailing city name narrows the search instead of becoming part
  // of it: "سموحة الإسكندرية" is the same place as "سموحة".
  let stripped = '';
  for (const suffix of GAZETTEER_CITY_SUFFIXES) {
    const normalizedSuffix = normalizeForTypoSearch(suffix);
    if (normalizedSuffix && normalized.endsWith(' ' + normalizedSuffix)) {
      stripped = normalized.slice(0, -(normalizedSuffix.length + 1)).trim();
      // The city the customer wrote inside the query is a real constraint too.
      if (!cityHint) cityHint = suffix;
      break;
    }
  }
  // The customer may also write the city after the name in their own words
  // («الحي الأول 6 أكتوبر»), so try the query with each known city removed.
  if (!stripped) {
    const cityNames = new Set(gazetteer.map((entry) => normalizeCityText(entry.city)).filter(Boolean));
    for (const cityName of cityNames) {
      if (!normalized.includes(cityName)) continue;
      const withoutCity = normalized.split(cityName).join(' ').replace(/\s+/g, ' ').trim();
      if (!withoutCity) continue;
      // The city the customer wrote is the city the record must belong to.
      const previousHint = cityHint;
      if (!cityHint) cityHint = cityName;
      const remainder = inCity(withCityNamed(matchAll(withoutCity)));
      if (remainder.length) return remainder;
      cityHint = previousHint;
    }
  }
  if (!stripped) return [];
  const remainder = withCityNamed(matchAll(stripped));
  if (!remainder.length) return [];
  // An explicitly stated city that none of the matches belongs to means the
  // customer meant somewhere else: answer nothing rather than the wrong city.
  return inCity(remainder);
}

export function gazetteerEntryToFeature(entry) {
  const approximate = entry.precision === 'approximate';
  const city = String(entry.city ?? '').trim();
  const address = String(entry.address ?? '').trim() || (approximate && city ? 'منطقة ' + city : city);
  return {
    id: entry.id,
    name: entry.name,
    address,
    city,
    state: entry.governorate ?? '',
    country: 'مصر',
    latitude: entry.latitude,
    longitude: entry.longitude,
    category: entry.category ?? 'place.neighbourhood',
    // The client must not turn an area centroid into an exact pickup point.
    precision: approximate ? 'approximate' : 'exact',
    source: 'gazetteer',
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
