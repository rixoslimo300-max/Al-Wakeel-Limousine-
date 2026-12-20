import assert from 'node:assert/strict';
import test from 'node:test';
import { DESTINATION_PAGES, DESTINATION_PAGE_SLUGS } from '../src/data/destinationPages';
import { SERVICE_FAQ_ITEMS } from '../src/data/serviceFaqs';
import { ALL_SERVICE_SLUGS, buildFaqPageNode, buildServiceCategorySchemaGraph } from '../src/data/seoCatalog';

const origin = 'https://al-wakeel-limousine.pages.dev';

test('service category FAQPage is built from the same strings the page renders', () => {
  for (const slug of ALL_SERVICE_SLUGS) {
    const visible = SERVICE_FAQ_ITEMS[slug];
    assert.ok(Array.isArray(visible) && visible.length > 0, `${slug} must have visible questions`);
    const graph = buildServiceCategorySchemaGraph(slug, origin, visible.map((item) => ({ question: item.questionAr, answer: item.answerAr })))['@graph'] as Array<Record<string, unknown>>;
    const faq = graph.find((node) => node['@type'] === 'FAQPage') as Record<string, unknown> | undefined;
    assert.ok(faq, `${slug} must publish FAQPage markup`);
    const questions = faq!.mainEntity as Array<Record<string, unknown>>;
    assert.equal(questions.length, visible.length);
    visible.forEach((item, index) => {
      assert.equal(questions[index].name, item.questionAr, 'the question text must match the page exactly');
      assert.deepEqual(questions[index].acceptedAnswer, { '@type': 'Answer', text: item.answerAr });
    });
    const page = graph.find((node) => node['@type'] === 'WebPage') as Record<string, unknown>;
    assert.deepEqual(page.hasPart, { '@id': `${origin}/services/${slug}/#faq` });
  }
});

test('every destination page publishes its own visible questions as FAQPage', () => {
  for (const slug of DESTINATION_PAGE_SLUGS) {
    const pageUrl = `${origin}/destinations/${slug}/`;
    const visible = DESTINATION_PAGES[slug].faqs;
    assert.ok(visible.length > 0, `${slug} must have visible questions`);
    const node = buildFaqPageNode(pageUrl, visible)!;
    assert.equal(node['@type'], 'FAQPage');
    assert.equal(node['@id'], `${pageUrl}#faq`);
    const questions = node.mainEntity as Array<Record<string, unknown>>;
    assert.equal(questions.length, visible.length);
    visible.forEach((item, index) => {
      assert.equal(questions[index].name, item.question);
      assert.deepEqual(questions[index].acceptedAnswer, { '@type': 'Answer', text: item.answer });
    });
  }
});

test('no FAQ markup is invented when a page has no questions', () => {
  assert.equal(buildFaqPageNode(`${origin}/about/`, []), null);
  assert.equal(buildFaqPageNode(`${origin}/about/`, [{ question: '  ', answer: 'x' }]), null);
  const graph = buildServiceCategorySchemaGraph('premium', origin)['@graph'] as Array<Record<string, unknown>>;
  assert.equal(graph.some((node) => node['@type'] === 'FAQPage'), false, 'a page without visible questions must not claim any');
});
