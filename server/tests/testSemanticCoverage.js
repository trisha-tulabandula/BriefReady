// Regression test suite for complete semantic extraction, Missing-information coverage checks,
// structured brief population, dynamic priorities, and zero duplicates across project types.
//
// Usage (from server/):
//   node tests/testSemanticCoverage.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';

function assertQuotesAndCounts(res, source) {
  const quoteItems = [
    ...res.confirmedRequirements,
    ...res.unclearRequirements,
    ...res.deadlines.filter((d) => d.evidence),
    ...res.constraints.filter((c) => c.evidence),
    ...res.responsibilities.filter((r) => r.evidence),
    ...res.deliverablesChecklist.filter((d) => d.evidence),
  ];

  for (const item of quoteItems) {
    assert.equal(item.evidenceVerified, true, `Unverified quote: "${item.evidence}"`);
    assert.equal(
      source.slice(item.startOffset, item.endOffset),
      item.sourceQuote,
      `Offset mismatch for "${item.sourceQuote}"`
    );
  }

  for (const m of res.missingInformation) {
    assert.equal(m.status, 'Missing');
    assert.equal(m.evidence, null);
    assert.ok(['Critical', 'Important', 'Optional'].includes(m.priority));
  }

  assert.equal(res.summary.missing, res.missingInformation.length);
  assert.equal(res.summary.unclear, res.unclearRequirements.length);
  assert.equal(res.summary.flaggedForReview, res.needsReviewItems.length);
}

const tests = [
  {
    name: '1. College technical fest registration website (TechNova 2027) extracts every fact & covers Missing properly',
    async run() {
      const src =
        'I want to build a website for our college technical fest called TechNova 2027. Students should be able to view event details, register for events and receive registration confirmation emails. We expect approximately 500 participants. The website should be ready by 20 January 2027. Our college will provide the event details and posters.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertQuotesAndCounts(res, src);

      const confText = res.confirmedRequirements
        .map((r) => `${r.category}: ${r.statement}`)
        .join('\n')
        .toLowerCase();

      // Explicit extracted facts
      assert.ok(confText.includes('website'), 'Missing primary deliverable.');
      assert.ok(confText.includes('college technical fest'), 'Missing project purpose.');
      assert.ok(confText.includes('technova 2027'), 'Missing project/event name.');
      assert.ok(confText.includes('view event details'), 'Missing view event details capability.');
      assert.ok(confText.includes('register for events'), 'Missing register for events capability.');
      assert.ok(
        confText.includes('registration confirmation emails'),
        'Missing confirmation email automation.'
      );
      assert.ok(confText.includes('students'), 'Missing target audience (Students).');
      assert.ok(confText.includes('20 january 2027'), 'Missing deadline.');
      assert.ok(
        confText.includes('event details and posters'),
        'Missing client responsibility for event details and posters.'
      );

      // Approximate quantity belongs in Unclear (NOT Missing and NOT fabricated as exact Confirmed)
      assert.ok(
        res.unclearRequirements.some((u) =>
          u.evidence.toLowerCase().includes('500 participants')
        ),
        'Expected "approximately 500 participants" under Unclear.'
      );

      // None of the provided details may be marked Missing!
      const missingCats = res.missingInformation.map((m) => m.category.toLowerCase());
      for (const forbidden of [
        'website purpose',
        'website type',
        'required pages & features',
        'target audience',
        'content & assets',
        'timeline / deadline',
        'deadline',
        'event details & capacity',
      ]) {
        assert.equal(
          missingCats.includes(forbidden),
          false,
          `Already-provided topic "${forbidden}" was wrongly marked Missing!`
        );
      }

      // Structured brief populated properly
      assert.notEqual(res.projectBrief.targetAudience, 'To be confirmed');
      assert.ok(res.projectBrief.deadlines.some((d) => d.includes('20 January 2027')));
      assert.ok(res.projectBrief.responsibilities.some((r) => /our college/i.test(r)));
      assert.equal(res.projectBrief.budget, 'To be confirmed');

      // Editable brief fields reflect verified data
      const audienceField = fe.projectBriefFields.find((f) => f.id === 'bf-audience');
      const deadlineField = fe.projectBriefFields.find((f) => f.id === 'bf-deadline');
      const respField = fe.projectBriefFields.find((f) => f.id === 'bf-responsibilities');
      assert.equal(audienceField.status, 'Confirmed');
      assert.equal(deadlineField.status, 'Confirmed');
      assert.equal(respField.status, 'Confirmed');

      // Genuinely absent details present without false contradictions
      assert.ok(missingCats.includes('budget'));
      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
  {
    name: '2. Simple portfolio website',
    async run() {
      const src =
        'Build a simple portfolio website with Home, About and Projects pages. I will provide all text and images.';
      const res = await analyzeWithAI(src);
      assertQuotesAndCounts(res, src);
      const missingCats = res.missingInformation.map((m) => m.category);
      assert.ok(!missingCats.includes('Payment Gateway'));
      assert.ok(!missingCats.includes('Content & Assets'));
      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
  {
    name: '3. E-commerce clothing website',
    async run() {
      const src =
        'Build an online store for our clothing brand. Customers should be able to browse product listings, add items to cart and complete checkout.';
      const res = await analyzeWithAI(src);
      assertQuotesAndCounts(res, src);
      const conf = res.confirmedRequirements.map((r) => r.statement.toLowerCase()).join(' ');
      assert.ok(conf.includes('customers'), 'Expected Customers target audience.');
      assert.ok(conf.includes('product listings'));
      assert.ok(conf.includes('cart'));
      assert.ok(conf.includes('checkout'));
      assert.ok(res.missingInformation.some((m) => m.category === 'Payment Gateway' && m.priority === 'Critical'));
      assert.ok(!res.missingInformation.some((m) => m.category === 'Target Audience'));
    },
  },
  {
    name: '4. Mobile application',
    async run() {
      const src =
        'Build a mobile app called FitPulse. Users can track workouts and receive push notifications.';
      const res = await analyzeWithAI(src);
      assertQuotesAndCounts(res, src);
      const conf = res.confirmedRequirements.map((r) => r.statement.toLowerCase()).join(' ');
      assert.ok(conf.includes('fitpulse'));
      assert.ok(conf.includes('users'));
      assert.ok(conf.includes('track workouts'));
      assert.ok(conf.includes('push notifications'));
      assert.ok(res.missingInformation.some((m) => m.category === 'Target Platforms' && m.priority === 'Critical'));
    },
  },
  {
    name: '5. Basic business website',
    async run() {
      const src = 'I need a basic business website for our local law firm with Home, Services and Contact pages.';
      const res = await analyzeWithAI(src);
      assertQuotesAndCounts(res, src);
      const missingCats = res.missingInformation.map((m) => m.category);
      assert.ok(!missingCats.includes('Payment Gateway'));
      assert.ok(!missingCats.includes('Shipping & Tax Rules'));
      assert.equal(res.contradictions.length, 0);
    },
  },
  {
    name: '6. Detailed multi-requirement request',
    async run() {
      const src =
        'Build a portfolio website for B2B clients with Home, About and Contact pages. Include a contact form, responsive design, and WhatsApp contact button using Webflow. Hosting stays on our existing Webflow account. Budget is $4,000. Delivery date is 20 June 2027. I will provide all text and images. Two rounds of design revisions are included, and Alex has final sign-off.';
      const res = await analyzeWithAI(src);
      assertQuotesAndCounts(res, src);
      assert.equal(res.missingInformation.length, 0);
      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
  {
    name: '7. Short and incomplete project request',
    async run() {
      const src = 'I need a website.';
      const res = await analyzeWithAI(src);
      assertQuotesAndCounts(res, src);
      const missingCats = res.missingInformation.map((m) => m.category);
      assert.ok(missingCats.includes('Website Purpose'));
      assert.ok(missingCats.includes('Website Type'));
      assert.ok(missingCats.includes('Required Pages & Features'));
      assert.equal(res.missingInformation[0].priority, 'Critical');
      assert.equal(res.summary.contradictions, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Semantic Coverage & Multi-Domain Test Suite ===\n');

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
