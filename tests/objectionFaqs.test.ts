import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOKING_TIMING_MINUTES } from '../shared/pricing-fares.js';
import { DESTINATION_PAGES, DESTINATION_PAGE_SLUGS } from '../src/data/destinationPages';
import { OBJECTION_FAQ_ITEMS } from '../src/data/objectionFaqs';
import { SERVICE_FAQ_ITEMS } from '../src/data/serviceFaqs';
import { ALL_SERVICE_SLUGS } from '../src/data/seoCatalog';

const text = OBJECTION_FAQ_ITEMS.map((item) => `${item.question} ${item.answer}`).join(' ');

test('every service and destination page answers the three pre-booking questions', () => {
  assert.equal(OBJECTION_FAQ_ITEMS.length, 3);
  for (const slug of ALL_SERVICE_SLUGS) {
    const questions = SERVICE_FAQ_ITEMS[slug].map((item) => item.questionAr);
    for (const objection of OBJECTION_FAQ_ITEMS) {
      assert.ok(questions.includes(objection.question), `${slug} must answer: ${objection.question}`);
    }
  }
  for (const slug of DESTINATION_PAGE_SLUGS) {
    const questions = DESTINATION_PAGES[slug].faqs.map((item) => item.question);
    for (const objection of OBJECTION_FAQ_ITEMS) {
      assert.ok(questions.includes(objection.question), `${slug} must answer: ${objection.question}`);
    }
  }
});

test('the answers quote the enforced notice period and promise nothing extra', () => {
  // The answers spell the notice period in Arabic words; this map is the only
  // place that knows them, so a change to BOOKING_TIMING_MINUTES fails here.
  const SPOKEN: Record<number, string> = { 120: 'ساعتان', 240: 'أربع ساعات' };
  const standard = SPOKEN[BOOKING_TIMING_MINUTES.standardNotice];
  const airport = SPOKEN[BOOKING_TIMING_MINUTES.airportNotice];
  assert.ok(standard, 'the standard notice wording must be updated with the enforced value');
  assert.ok(airport, 'the airport notice wording must be updated with the enforced value');
  assert.ok(text.includes(standard), 'the standard notice must match the enforced value');
  assert.ok(text.includes(airport), 'the airport notice must match the enforced value');
  // No free waiting promised: the only mention must be the explicit denial.
  assert.ok(text.includes('لا توجد مدة انتظار مجانية معلنة'), 'the waiting answer must deny a free period');
  assert.doesNotMatch(text, /مجانًا|مجانا|انتظار مجاني لمدة|ساعة انتظار مجانية/);
  assert.doesNotMatch(text, /كرسي أطفال|كراسي أطفال|مقعد أطفال/);
  assert.doesNotMatch(text, /مطار إلى مطار|من مطار إلى مطار/);
  // The answers point at the published policy pages.
  assert.match(text, /التعديل والإلغاء/);
  assert.match(text, /الانتظار والظروف الطارئة/);
});
