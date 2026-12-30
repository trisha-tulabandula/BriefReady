// Regression test suite for cross-category semantic feature deduplication.
// Covers:
//   1. QuickBite mobile application ("add food items to their cart" -> NO duplicate "Include a shopping cart.")
//   2. E-commerce website with explicit shopping cart AND checkout (distinct features stay separate!)
//   3. College event registration website (distinct capabilities stay separate!)
//   4. Portfolio website (distinct pages, contact form, NFRs, integrations stay separate!)
//   5. Live Gemini cross-category subsumption (Functionality vs E-commerce merged; Budget/Deadline preserved!)
//
// Usage (from server/):
//   node tests/testSemanticFeatureDedupe.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';
import { buildFinalBrief } from '../../client/src/utils/buildFinalBrief.js';

function assertExactEvidence(res, source) {
  for (const item of [
    ...res.confirmedRequirements,
    ...res.deliverablesChecklist.filter((d) => d.evidence),
  ]) {
    assert.equal(item.evidenceVerified, true, `Unverified quote: "${item.evidence}"`);
    assert.equal(
      source.slice(item.startOffset, item.endOffset),
      item.sourceQuote,
      `Offset mismatch on "${item.sourceQuote}"`
    );
  }
}

const tests = [
  {
    name: '1. QuickBite mobile app keeps "Add food items to their cart" ONCE (no implied "Include a shopping cart.")',
    async run() {
      const src =
        'I want to build a mobile food delivery app called QuickBite. Customers should be able to browse restaurants, add food items to their cart and place orders. My budget is ₹80,000, and I need it ready by 15 April 2027.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertExactEvidence(res, src);

      const cartConf = res.confirmedRequirements.filter((r) =>
        /\bcart\b/i.test(`${r.statement} ${r.evidence || ''}`)
      );
      const cartDel = res.deliverablesChecklist.filter((d) =>
        /\bcart\b/i.test(`${d.title} ${d.evidence || ''}`)
      );

      assert.equal(
        cartConf.length,
        1,
        `Expected 1 cart confirmedRequirement, got ${cartConf.length}: ${JSON.stringify(cartConf)}`
      );
      assert.equal(
        cartDel.length,
        1,
        `Expected 1 cart deliverable, got ${cartDel.length}: ${JSON.stringify(cartDel)}`
      );
      assert.ok(/add food items to their cart/i.test(cartConf[0].statement));
      assert.ok(!/include a shopping cart/i.test(cartConf[0].statement));

      const built = buildFinalBrief({
        analysis: fe,
        briefFields: fe.projectBriefFields,
        deliverables: fe.deliverablesChecklist,
        questions: fe.clarificationQuestions,
        questionAnswers: {},
      });
      const funcField = built.sections.find((s) => s.id === 'bf-features');
      assert.ok(funcField.value.toLowerCase().includes('add food items to their cart'));
      assert.ok(!funcField.value.toLowerCase().includes('include a shopping cart'));
      // Multi-item brief field must carry per-item evidence (never attach "browse restaurants" to every item!)
      assert.equal(funcField.evidence, null);
      assert.ok(Array.isArray(funcField.items) && funcField.items.length === 3);
      const cartItem = funcField.items.find((it) => /cart/i.test(it.text));
      assert.ok(cartItem && /add food items to their cart/i.test(cartItem.evidence));
      assert.equal(built.sections.find((s) => s.id === 'bf-budget')?.value, '₹80,000');
    },
  },
  {
    name: '2. E-commerce website with explicit shopping cart and checkout keeps BOTH distinct features',
    async run() {
      const src =
        'Build an e-commerce website with product listings, shopping cart and checkout. Budget is ₹50,000.';
      const res = await analyzeWithAI(src);
      assertExactEvidence(res, src);

      const conf = res.confirmedRequirements.map((r) => r.statement.toLowerCase()).join(' ');
      assert.ok(conf.includes('product listings'));
      assert.ok(conf.includes('shopping cart'));
      assert.ok(conf.includes('checkout'));
      assert.equal(res.deliverablesChecklist.filter((d) => /\bcart\b/i.test(d.title)).length, 1);
      assert.equal(res.deliverablesChecklist.filter((d) => /\bcheckout\b/i.test(d.title)).length, 1);
    },
  },
  {
    name: '3. College event registration website preserves all distinct capabilities separately',
    async run() {
      const src =
        'I want to build a website for our college technical fest called TechNova 2027. Students should be able to view event details, register for events and receive registration confirmation emails.';
      const res = await analyzeWithAI(src);
      assertExactEvidence(res, src);

      const conf = res.confirmedRequirements.map((r) => r.statement.toLowerCase()).join('\n');
      assert.ok(conf.includes('view event details'));
      assert.ok(conf.includes('register for events'));
      assert.ok(conf.includes('receive registration confirmation emails'));
    },
  },
  {
    name: '4. Portfolio website preserves distinct pages, contact form, responsive design, and WhatsApp button',
    async run() {
      const src =
        'Build a portfolio website with Home, About and Projects pages. Include a contact form, responsive design, and a WhatsApp contact button.';
      const res = await analyzeWithAI(src);
      assertExactEvidence(res, src);

      const cats = res.confirmedRequirements.map((r) => r.category);
      assert.ok(cats.includes('Pages'));
      assert.ok(cats.includes('Lead Capture'));
      assert.ok(cats.includes('Responsiveness'));
      assert.ok(cats.includes('Integration'));
    },
  },
  {
    name: '5. Validator merges cross-category implied duplicate (E-commerce vs Functionality) while never swallowing Budget or Deadline',
    run() {
      const src =
        'Customers can add food items to their cart. Budget is ₹80,000 and deadline is 15 April 2027.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Functionality',
              statement: 'Add food items to their cart.',
              status: 'Confirmed',
              evidence: 'add food items to their cart',
            },
            {
              category: 'E-commerce',
              statement: 'Include a shopping cart.',
              status: 'Confirmed',
              evidence: 'cart',
            },
            {
              category: 'Budget',
              statement: 'Stated budget: ₹80,000.',
              status: 'Confirmed',
              evidence: '₹80,000',
            },
            {
              category: 'Deadline',
              statement: 'Deadline is 15 April 2027.',
              status: 'Confirmed',
              evidence: '15 April 2027',
            },
          ],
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
              note: 'Implied duplicate.',
              evidence: 'cart',
            },
          ],
        },
        src
      );

      assert.equal(res.confirmedRequirements.length, 3);
      assert.equal(res.deliverablesChecklist.length, 1);
      assert.ok(res.confirmedRequirements.some((r) => /add food items to their cart/i.test(r.statement)));
      assert.ok(!res.confirmedRequirements.some((r) => /include a shopping cart/i.test(r.statement)));
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Budget'));
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Deadline'));
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Cross-Category Semantic Feature Dedupe Suite ===\n');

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
