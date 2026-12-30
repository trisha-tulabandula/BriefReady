// Dedicated test suite for the Dynamic Missing Information Priority System.
// Tests all 7 required project scenarios plus invalid-priority handling, sorting order,
// count consistency, and clarification question priority alignment.
//
// Usage (from server/):
//   node tests/testMissingPriorities.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';

const RANK = { Critical: 0, Important: 1, Optional: 2 };
const Q_RANK = { High: 0, Medium: 1, Low: 2 };

function assertPriorityIntegrity(result) {
  const missing = result.missingInformation;
  for (let i = 0; i < missing.length; i += 1) {
    assert.ok(
      ['Critical', 'Important', 'Optional'].includes(missing[i].priority),
      `Invalid priority "${missing[i].priority}" on "${missing[i].category}".`
    );
    assert.equal(missing[i].status, 'Missing');
    assert.equal(missing[i].evidence, null);
    assert.ok(missing[i].priorityReason && missing[i].priorityReason.length > 0);
    if (i > 0) {
      assert.ok(
        RANK[missing[i].priority] >= RANK[missing[i - 1].priority],
        `Missing items not sorted Critical -> Important -> Optional: "${missing[i - 1].category}" (${missing[i - 1].priority}) before "${missing[i].category}" (${missing[i].priority}).`
      );
    }
  }

  // Exact counts match actual validated array
  const c = missing.filter((m) => m.priority === 'Critical').length;
  const imp = missing.filter((m) => m.priority === 'Important').length;
  const opt = missing.filter((m) => m.priority === 'Optional').length;
  assert.deepEqual(result.summary.missingPriorityCounts, {
    critical: c,
    important: imp,
    optional: opt,
  });

  // Questions ordered High -> Medium -> Low with zero duplicates
  for (let i = 1; i < result.clarificationQuestions.length; i += 1) {
    assert.ok(
      Q_RANK[result.clarificationQuestions[i].priority] >=
        Q_RANK[result.clarificationQuestions[i - 1].priority],
      'Clarification questions are not sorted High -> Medium -> Low.'
    );
  }
  const qTexts = result.clarificationQuestions.map((q) => q.question.toLowerCase());
  assert.equal(new Set(qTexts).size, qTexts.length, 'Duplicate clarification questions detected.');
}

const tests = [
  {
    name: '1. Simple portfolio website: no payment gateway, hosting is Important (not Critical)',
    async run() {
      const res = await analyzeWithAI(
        'Build a simple portfolio website with Home, About and Projects pages.'
      );
      const fe = normalizeApiAnalysis(res);
      assertPriorityIntegrity(res);
      assertPriorityIntegrity(fe);

      const cats = res.missingInformation.map((m) => m.category);
      assert.ok(!cats.includes('Payment Gateway'));
      assert.ok(!cats.includes('Shipping & Tax Rules'));
      assert.ok(!cats.includes('Required Pages'));

      const hosting = res.missingInformation.find((m) => m.category === 'Platform & Hosting');
      assert.equal(hosting?.priority, 'Important');
    },
  },
  {
    name: '2. E-commerce website: payment gateway Critical, shipping Important, catalog size Optional',
    async run() {
      const res = await analyzeWithAI(
        'Build an e-commerce website with product listings, shopping cart and checkout.'
      );
      assertPriorityIntegrity(res);

      const payment = res.missingInformation.find((m) => m.category === 'Payment Gateway');
      const shipping = res.missingInformation.find((m) => m.category === 'Shipping & Tax Rules');
      const catalog = res.missingInformation.find((m) => m.category === 'Product Catalog Size');

      assert.equal(payment?.priority, 'Critical');
      assert.equal(shipping?.priority, 'Important');
      assert.equal(catalog?.priority, 'Optional');
    },
  },
  {
    name: '3. College event registration website: registration flow Critical, no forced shipping/payment',
    async run() {
      const res = await analyzeWithAI(
        'Build a college event registration website for our annual tech fest.'
      );
      assertPriorityIntegrity(res);

      const cats = res.missingInformation.map((m) => m.category);
      assert.ok(!cats.includes('Payment Gateway'));
      assert.ok(!cats.includes('Shipping & Tax Rules'));

      const regFlow = res.missingInformation.find(
        (m) => m.category === 'Registration Flow & Fields'
      );
      assert.equal(regFlow?.priority, 'Critical');
    },
  },
  {
    name: '4. Mobile application: target platforms (iOS/Android) Critical when unspecified',
    async run() {
      const res = await analyzeWithAI(
        'Build a mobile app with login and push notifications.'
      );
      assertPriorityIntegrity(res);

      const platforms = res.missingInformation.find((m) => m.category === 'Target Platforms');
      assert.equal(platforms?.priority, 'Critical');
      assert.ok(!res.missingInformation.some((m) => m.category === 'Payment Gateway'));
    },
  },
  {
    name: '5. Basic business website: no e-commerce noise, hosting Important',
    async run() {
      const res = await analyzeWithAI(
        'I need a basic business website for our local consulting firm.'
      );
      assertPriorityIntegrity(res);

      const cats = res.missingInformation.map((m) => m.category);
      assert.ok(!cats.includes('Payment Gateway'));
      assert.ok(!cats.includes('Shipping & Tax Rules'));

      const hosting = res.missingInformation.find((m) => m.category === 'Platform & Hosting');
      assert.equal(hosting?.priority, 'Important');
    },
  },
  {
    name: '6. Detailed project request: explicitly provided details never marked Missing',
    async run() {
      const res = await analyzeWithAI(
        'Build a portfolio website for B2B clients with Home, About and Contact pages. Include a contact form using Webflow. Hosting stays on our existing Webflow account. Budget is $4,000. Deadline is 20 June 2027. I will provide all text and images. Two rounds of design revisions are included, and Alex has final sign-off.'
      );
      assertPriorityIntegrity(res);
      assert.equal(res.missingInformation.length, 0);
      assert.deepEqual(res.summary.missingPriorityCounts, {
        critical: 0,
        important: 0,
        optional: 0,
      });
    },
  },
  {
    name: '7. Very short request: core project definition items are Critical and sorted first',
    async run() {
      const res = await analyzeWithAI('I need a website.');
      assertPriorityIntegrity(res);

      const purpose = res.missingInformation.find((m) => m.category === 'Website Purpose');
      const type = res.missingInformation.find((m) => m.category === 'Website Type');
      const pages = res.missingInformation.find((m) => m.category === 'Required Pages & Features');

      assert.equal(purpose?.priority, 'Critical');
      assert.equal(type?.priority, 'Critical');
      assert.equal(pages?.priority, 'Critical');
      assert.equal(res.missingInformation[0].priority, 'Critical');
    },
  },
  {
    name: '8. Validator safely normalizes unexpected/invalid priorities and sorts Critical -> Important -> Optional',
    run() {
      const src = 'Build an online store with checkout and cart.';
      const res = validateAndNormalizeAnalysis(
        {
          missingInformation: [
            {
              category: 'Product Catalog Size',
              statement: 'Catalog count not stated.',
              value: 'To be confirmed',
              impact: 'Helps data entry.',
              priority: 'low', // synonym -> Optional
              status: 'Missing',
              evidence: null,
            },
            {
              category: 'Payment Gateway',
              statement: 'Payment provider absent.',
              value: 'To be confirmed',
              impact: 'Required for checkout.',
              priority: 'Urgent', // invalid -> dynamic fallback Critical!
              status: 'Missing',
              evidence: null,
            },
            {
              category: 'Shipping & Tax Rules',
              statement: 'Shipping details absent.',
              value: 'To be confirmed',
              impact: 'Affects checkout totals.',
              // omitted -> dynamic fallback Important!
              status: 'Missing',
              evidence: null,
            },
          ],
          clarificationQuestions: [
            { priority: 'Low', relatedTopic: 'Catalog', question: 'How many products?' },
            { priority: 'High', relatedTopic: 'Payment Gateway', question: 'Which payment gateway?' },
          ],
        },
        src
      );

      assertPriorityIntegrity(res);
      assert.equal(res.missingInformation[0].category, 'Payment Gateway');
      assert.equal(res.missingInformation[0].priority, 'Critical');
      assert.equal(res.missingInformation[1].category, 'Shipping & Tax Rules');
      assert.equal(res.missingInformation[1].priority, 'Important');
      assert.equal(res.missingInformation[2].category, 'Product Catalog Size');
      assert.equal(res.missingInformation[2].priority, 'Optional');
      assert.equal(res.clarificationQuestions[0].priority, 'High');
      assert.ok(
        res.validationReport.technicalIssues.some(
          (i) => i.code === 'INVALID_MISSING_PRIORITY_VALUE'
        )
      );
      assert.ok(
        res.validationReport.technicalIssues.some(
          (i) => i.code === 'MISSING_PRIORITY_MAPPED'
        )
      );
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Dynamic Missing Information Priority Test Suite ===\n');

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
