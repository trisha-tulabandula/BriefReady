// Regression test suite for:
//   1. Duplicate deliverable detection (e.g. "Add food items to their cart" vs "Shopping cart")
//   2. Backend & API question suggested answers (no domain/hosting mismatch!)
//   3. Budget formatting (strips trailing commas like "₹80,000," -> "₹80,000")
//   4. Consistency across 4 project types: mobile app, e-commerce, portfolio, event registration
//
// Usage (from server/):
//   node tests/testBriefQualityAndDedup.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';
import { getSuggestedAnswersForQuestion } from '../../client/src/utils/suggestedAnswerOptions.js';
import { buildFinalBrief } from '../../client/src/utils/buildFinalBrief.js';

const EXPECTED_BACKEND_OPTIONS = [
  'I have an existing backend and database.',
  'I need a new backend and database.',
  'I have a preferred technology stack.',
  'I need your recommendation.',
  'Not decided yet.',
];

const EXPECTED_HOSTING_OPTIONS = [
  'Domain and hosting are already available.',
  'Domain is available, but hosting is needed.',
  'Both domain and hosting need to be arranged.',
  'Not decided yet.',
];

const tests = [
  {
    name: '1. Mobile app: no duplicate Shopping cart deliverable, clean ₹80,000 budget, exact Backend & API options',
    async run() {
      const src =
        'Build a mobile app for food delivery. Customers can browse menus, add food items to their cart and place orders. My budget is ₹80,000, and I need it ready by 15 April 2027.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      const built = buildFinalBrief({
        analysis: fe,
        briefFields: fe.projectBriefFields,
        deliverables: fe.deliverablesChecklist,
        questions: fe.clarificationQuestions,
        questionAnswers: {},
      });

      // No duplicate "Shopping cart" alongside "Add food items to their cart"
      const cartDeliverables = fe.deliverablesChecklist.filter((d) =>
        /\bcart\b/i.test(d.title)
      );
      assert.equal(
        cartDeliverables.length,
        1,
        `Expected 1 cart deliverable, got ${cartDeliverables.length}: ${JSON.stringify(cartDeliverables)}`
      );
      assert.ok(/add food items to their cart/i.test(cartDeliverables[0].title));

      // Budget cleanly formatted without trailing comma
      const budgetField = built.sections.find((s) => s.id === 'bf-budget');
      assert.equal(budgetField?.value, '₹80,000');
      assert.equal(budgetField?.status, 'Confirmed');

      // Backend & API question gets backend options (NOT domain & hosting!)
      const backendQ = fe.clarificationQuestions.find(
        (q) => q.relatedTopic === 'Backend & API'
      );
      assert.ok(backendQ, 'Expected Backend & API clarification question.');
      const opts = getSuggestedAnswersForQuestion(backendQ, src);
      assert.deepEqual(opts.suggestedOptions, EXPECTED_BACKEND_OPTIONS);
      assert.equal(opts.allowOther, true);
    },
  },
  {
    name: '2. Validator merges duplicate deliverable "Shopping cart" inside "Add food items to their cart" while keeping Checkout separate',
    run() {
      const src = 'Customers can add food items to their cart and complete checkout.';
      const res = validateAndNormalizeAnalysis(
        {
          deliverablesChecklist: [
            {
              title: 'Add food items to their cart',
              status: 'Confirmed',
              note: 'Explicit capability.',
              evidence: 'add food items to their cart',
            },
            {
              title: 'Shopping cart',
              status: 'Confirmed',
              note: 'Duplicate generic label.',
              evidence: 'cart',
            },
            {
              title: 'Checkout flow',
              status: 'Confirmed',
              note: 'Distinct feature.',
              evidence: 'checkout',
            },
          ],
        },
        src
      );

      assert.equal(res.deliverablesChecklist.length, 2);
      assert.ok(res.deliverablesChecklist.some((d) => /add food items to their cart/i.test(d.title)));
      assert.ok(res.deliverablesChecklist.some((d) => /checkout/i.test(d.title)));
    },
  },
  {
    name: '3. Budget formatting strips trailing commas/punctuation across formats while keeping grouping intact',
    async run() {
      const r1 = await analyzeWithAI('Build a portfolio website. Budget is ₹80,000, deadline is 10 May 2027.');
      const r2 = await analyzeWithAI('Build a portfolio website. Budget is $4,500; deadline is 10 May 2027.');
      const fe1 = normalizeApiAnalysis(r1);
      const fe2 = normalizeApiAnalysis(r2);

      assert.equal(fe1.projectBriefFields.find((f) => f.id === 'bf-budget')?.value, '₹80,000');
      assert.equal(fe2.projectBriefFields.find((f) => f.id === 'bf-budget')?.value, '$4,500');
    },
  },
  {
    name: '4. E-commerce website keeps distinct features separate & no duplicate cart deliverable',
    async run() {
      const src =
        'Build an e-commerce website. Customers can browse product listings, add items to cart and complete checkout. Budget is ₹1,25,000, target launch is 20 May 2027.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);

      assert.equal(
        fe.deliverablesChecklist.filter((d) => /\bcart\b/i.test(d.title)).length,
        1
      );
      assert.equal(
        fe.deliverablesChecklist.filter((d) => /\bcheckout\b/i.test(d.title)).length,
        1
      );
      assert.equal(
        fe.projectBriefFields.find((f) => f.id === 'bf-budget')?.value,
        '₹1,25,000'
      );
    },
  },
  {
    name: '5. Portfolio website still gets Domain & Hosting options on Hosting question',
    async run() {
      const src = 'Build a portfolio website with Home, About and Projects pages.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      const hostingQ = fe.clarificationQuestions.find((q) => q.relatedTopic === 'Hosting');
      assert.ok(hostingQ);
      assert.deepEqual(
        getSuggestedAnswersForQuestion(hostingQ, src).suggestedOptions,
        EXPECTED_HOSTING_OPTIONS
      );
    },
  },
  {
    name: '6. College event registration website builds consistent final brief with zero duplicate deliverables',
    async run() {
      const src =
        'I want to build a website for our college technical fest called TechNova 2027. Students should be able to view event details, register for events and receive registration confirmation emails. We expect approximately 500 participants. The website should be ready by 20 January 2027. Our college will provide the event details and posters.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      const built = buildFinalBrief({
        analysis: fe,
        briefFields: fe.projectBriefFields,
        deliverables: fe.deliverablesChecklist,
        questions: fe.clarificationQuestions,
        questionAnswers: {},
      });

      const titles = built.confirmedDeliverables.map((d) => d.title.toLowerCase());
      assert.equal(new Set(titles).size, titles.length);
      assert.ok(built.sections.some((s) => s.id === 'bf-scale' && s.status === 'Unclear'));
      assert.ok(built.sections.some((s) => s.id === 'bf-deadline' && s.status === 'Confirmed'));
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Brief Quality, Budget Formatting & Deduplication Suite ===\n');

for (const tc of tests) {
  try {
    await tc.run();
    passed += 1;
    console.log(`PASS: ${tc.name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${tc.name}`);
    console.error(`      ${err.message}`);
  }
}

console.log(`\nResults: ${passed} passed, ${failed} failed (total ${tests.length})`);
if (failed > 0) process.exit(1);
