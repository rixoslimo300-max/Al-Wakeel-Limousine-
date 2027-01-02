import test from 'node:test';
import assert from 'node:assert/strict';
import { DESTINATION_PAGES, approvedFareForRoute } from '../src/data/destinationPages';
import { buildDestinationSchemaGraph } from '../src/data/destinationSchema';

const slug = 'alexandria-borg-el-arab-airport';
const page = DESTINATION_PAGES[slug];

test('Borg El Arab guide separates editorial review from source verification', () => {
  assert.equal(page.editorialReviewedOn, '2027-01-02');
  assert.equal(page.dateModified, '2027-01-02');
  assert.ok(page.sources.length >= 7);
  assert.ok(page.sources.every((source) => source.checkedOn === '2027-01-02'));
});

test('every cited section source resolves to a real reference', () => {
  assert.ok(page.sections.length >= 9);
  for (const section of page.sections) {
    for (const sourceIndex of section.sourceRefs ?? []) {
      assert.ok(page.sources[sourceIndex], `Missing source reference ${sourceIndex} in ${section.heading}`);
    }
  }
});

test('unsupported neighborhood distance table and unrelated airport topics stay retired', () => {
  const content = [
    page.intro,
    ...page.sections.map((section) => section.heading + ' ' + section.body),
    ...page.faqs.map((faq) => faq.question + ' ' + faq.answer),
  ].join(' ');
  assert.ok(!page.sections.some((section) => section.table?.length));
  assert.doesNotMatch(content, /Ahlan Transfer|Blue Bus|Rome2Rio|صالة Pearl|التأشيرة الإلكترونية|الشبورة|مواصفات المدرج/);
  assert.doesNotMatch(content, /المطار يبعد نحو 40 كيلومترًا شرق مدينة الإسكندرية/);
  assert.match(content, /البطاقة نفسها تصف الاتجاه بأنه «شرق المدينة»/);
  assert.match(content, /لا ننشر اتجاهًا جغرافيًا قبل معالجة التعارض/);
  assert.match(content, /لا ننشر جدول مسافات قبل تثبيت نقطة بداية ونهاية/);
  const geography = page.sections.find((section) => section.heading === 'موقع المطار والمسافة إلى الإسكندرية');
  assert.deepEqual(geography?.sourceRefs, [0, 9, 10]);
  const terminals = page.sections.find((section) => section.heading.startsWith('مبنيا الركاب'));
  assert.deepEqual(terminals?.sourceRefs, [1, 2]);
  assert.match(content, /أربع ساعات قبل موعد التحرك بالسيارة/);
  assert.match(content, /ساحات انتظار السيارات/);
  assert.match(content, /1000 سيارة ملاكي/);
  assert.match(content, /سطر احتساب السعر/);
});

test('airport identity and live approved fares remain consistent', () => {
  assert.equal(page.routeId, 'route-alex-borg');
  const fare = approvedFareForRoute('route-alex-borg');
  assert.equal(fare?.sedanPrice, 850);
  assert.equal(fare?.suvPrice, 1200);
  const graph = buildDestinationSchemaGraph(slug, 'https://alwakeel-limousine.com');
  const nodes = graph['@graph'] as Array<Record<string, unknown>>;
  const airport = nodes.find((node) => node['@type'] === 'Airport');
  assert.equal(airport?.iataCode, 'ALY');
  assert.equal(airport?.icaoCode, 'HEAX');
  assert.ok((airport?.alternateName as string[]).includes('مطار برج العرب'));
  assert.equal(airport?.sameAs, 'https://www.civilaviation.gov.eg/Airport/getAirport/8');
  const webpage = nodes.find((node) => node['@type'] === 'WebPage');
  assert.equal((webpage?.author as Record<string, unknown>)?.['@id'], 'https://alwakeel-limousine.com/#organization');
});

test('airport FAQs are unique and answer the page intent', () => {
  const questions = page.faqs.map((faq) => faq.question);
  assert.equal(new Set(questions).size, questions.length);
  assert.ok(questions.some((question) => question.includes('حجز استقبال')));
  assert.ok(questions.some((question) => question.includes('المسافة')));
  assert.ok(questions.some((question) => question.includes('مهلة')));
  assert.ok(questions.some((question) => question.includes('ساحة انتظار')));
});
