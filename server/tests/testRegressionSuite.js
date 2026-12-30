// Regression & edge-case test suite for BriefReady's root-cause analysis engine.
// Tests natural-language extraction (dates, ranges, budgets, currencies, quantities,
// purposes), dynamic domain-specific Missing lists, contradiction detection,
// tight quote verification, and validator cross-category protections.
//
// Usage (from server/):
//   node tests/testRegressionSuite.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';

function assertExactQuotes(result, source) {
  const items = [
    ...result.confirmedRequirements,
    ...result.unclearRequirements,
    ...result.vagueWords,
    ...result.deadlines.filter((d) => d.evidence),
    ...result.constraints.filter((c) => c.evidence),
    ...result.responsibilities.filter((r) => r.evidence),
    ...result.deliverablesChecklist.filter((d) => d.evidence),
  ];

  for (const item of items) {
    assert.equal(
      source.includes(item.evidence),
      true,
      `Quote not verbatim in source: "${item.evidence}"`
    );
    assert.equal(item.evidenceVerified, true);
  }
}

const tests = [
  {
    name: 'Budget range "$2,000 to $5,000" is NOT falsely flagged as a contradiction',
    async run() {
      const src = 'Build a portfolio website with a budget between $2,000 to $5,000.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.equal(res.contradictions.length, 0);
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Budget'));
      assert.ok(!res.missingInformation.some((m) => m.category === 'Budget'));
    },
  },
  {
    name: 'Rupee range "₹25,000–₹50,000" is treated as one Confirmed range',
    async run() {
      const src = 'I need a photography website. Budget is ₹25,000–₹50,000.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.equal(res.contradictions.length, 0);
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Budget'));
    },
  },
  {
    name: 'Word currency "500 dollars" and suffix "50k INR" parse cleanly',
    async run() {
      const r1 = await analyzeWithAI('Need a logo design for my startup. Budget is 500 dollars.');
      const r2 = await analyzeWithAI('Build a blog website. Budget is 50k INR.');
      assert.ok(r1.confirmedRequirements.some((r) => r.category === 'Budget'));
      assert.ok(r2.confirmedRequirements.some((r) => r.category === 'Budget'));
    },
  },
  {
    name: 'Approximate date formats (ISO, ordinal, month+year, quarter, duration range, relative) never go to Missing',
    async run() {
      const inputs = [
        'Build a landing page due 2027-02-15.',
        'Build a landing page due 15th February 2027.',
        'Build a landing page due 15/02/2027.',
        'Build a landing page by March 2027.',
        'Build a landing page by Q3 2027.',
        'Build a landing page within 2-3 weeks.',
        'Build a landing page by the end of April.',
        'Build a landing page by next Friday.',
      ];

      for (const src of inputs) {
        const res = await analyzeWithAI(src);
        assertExactQuotes(res, src);
        assert.ok(
          !res.missingInformation.some((m) => /deadline|timeline/i.test(m.category)),
          `Date falsely classified as Missing in: "${src}"`
        );
      }
    },
  },
  {
    name: 'Quantities & measurements separate exact vs. approximate values',
    async run() {
      const src = 'Build an e-commerce website with about 200 products and 3 languages.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.ok(res.unclearRequirements.some((u) => u.category === 'Quantity / Scale' && u.evidence.includes('200 products')));
      assert.ok(res.confirmedRequirements.some((c) => c.category === 'Quantity / Scale' && c.evidence.includes('3 languages')));
      assert.ok(!res.missingInformation.some((m) => m.category === 'Product Catalog Size'));
    },
  },
  {
    name: 'Project purpose extracted accurately mid-sentence',
    async run() {
      const src = 'I need a website to sell handmade candles online.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.ok(res.confirmedRequirements.some((c) => c.category === 'Purpose'));
      assert.ok(!res.missingInformation.some((m) => m.category === 'Website Purpose'));
    },
  },
  {
    name: 'Different domains receive genuinely different Missing lists',
    async run() {
      const bookstore = await analyzeWithAI('I need a bookstore website.');
      const mobile = await analyzeWithAI('I need a mobile app for habit tracking.');
      const auto = await analyzeWithAI('I need workflow automation for client onboarding.');
      const design = await analyzeWithAI('I need a logo design for my brand.');

      const sig = (r) => r.missingInformation.map((m) => m.category).sort().join('|');
      const unique = new Set([sig(bookstore), sig(mobile), sig(auto), sig(design)]);
      assert.equal(unique.size, 4, 'Each domain must produce a distinct Missing list.');
    },
  },
  {
    name: 'Same-sentence contradicting dates preserve two distinct tight clauses',
    async run() {
      const src = 'I need a website completed by January 10, but the final delivery should be January 20.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.equal(res.contradictions.length, 1);
      assert.notEqual(res.contradictions[0].evidenceA, res.contradictions[0].evidenceB);
      assert.equal(res.contradictions[0].evidenceAVerified, true);
      assert.equal(res.contradictions[0].evidenceBVerified, true);
    },
  },
  {
    name: 'Validator drops duplicate Missing items when topic is already Confirmed or Contradicted',
    run() {
      const src = 'Build a website with Webflow and Stripe. Deadline is Jan 10, but final delivery is Jan 20.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            { category: 'Platform / Technology', statement: 'Use Webflow.', status: 'Confirmed', evidence: 'Webflow' },
            { category: 'Platform / Technology', statement: 'Use Stripe.', status: 'Confirmed', evidence: 'Stripe' },
          ],
          missingInformation: [
            { category: 'Platform & Hosting', statement: 'Missing platform.', status: 'Missing', evidence: null },
            { category: 'Payment Gateway', statement: 'Missing gateway.', status: 'Missing', evidence: null },
            { category: 'Deadline', statement: 'Missing deadline.', status: 'Missing', evidence: null },
          ],
          contradictions: [
            {
              topic: 'Conflicting deadlines',
              description: 'Jan 10 vs Jan 20.',
              evidenceA: 'Deadline is Jan 10',
              evidenceB: 'final delivery is Jan 20',
            },
          ],
        },
        src
      );

      assert.equal(res.missingInformation.length, 0);
      assert.equal(res.contradictions.length, 1);
    },
  },
  {
    name: 'Minimal request produces zero Unclear, Vague, and Contradictions',
    async run() {
      const res = await analyzeWithAI('I need a website.');
      assert.equal(res.summary.confirmed, 1);
      assert.equal(res.summary.unclear, 0);
      assert.equal(res.summary.vagueWords, 0);
      assert.equal(res.summary.contradictions, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
  {
    name: 'Fully detailed request yields 0 Missing items and 0 Needs Review',
    async run() {
      const src =
        'Build a portfolio website for B2B clients with Home, About and Contact pages. Include a contact form using Webflow. Hosting stays on our existing Webflow account. Budget is $4,000. Deadline is 20 June 2027. I will provide all text and images. Two rounds of design revisions are included, and Alex has final sign-off.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.equal(res.missingInformation.length, 0);
      assert.equal(res.summary.contradictions, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
  {
    name: 'Whitespace & smart-quote formatting diffs pass while meaningful punctuation is preserved',
    run() {
      const src = "Build a client’s website.\nThe   deadline is  15 February 2027! Budget is ₹50,000.";
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deadline',
              statement: 'Deadline is 15 February 2027.',
              status: 'Confirmed',
              evidence: "  The deadline is 15 February 2027!  ",
            },
            {
              category: 'Deliverable',
              statement: "Client's website requested.",
              status: 'Confirmed',
              evidence: "client's website.",
            },
            {
              category: 'Budget',
              statement: 'Altered currency should fail.',
              status: 'Confirmed',
              evidence: 'Budget is $50,000.',
            },
          ],
        },
        src
      );
      assert.equal(res.confirmedRequirements[0].evidenceVerified, true);
      assert.equal(res.confirmedRequirements[0].needsReview, false);
      assert.equal(res.confirmedRequirements[0].matchType, 'whitespace-normalized');
      assert.equal(res.confirmedRequirements[1].evidenceVerified, true);
      assert.equal(res.confirmedRequirements[2].evidenceVerified, false);
      assert.equal(res.confirmedRequirements[2].needsReview, true);
    },
  },
  {
    name: 'Case-insensitive fallback preserves displayed quote and verifies source span',
    run() {
      const src = 'Launch the site by 10 March 2027.';
      const res = validateAndNormalizeAnalysis(
        {
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '10 March 2027',
              status: 'Confirmed',
              note: 'Explicit deadline.',
              evidence: 'BY 10 march 2027',
              startOffset: 0,
              endOffset: 5,
            },
          ],
        },
        src
      );
      assert.equal(res.deadlines[0].evidence, 'BY 10 march 2027');
      assert.equal(res.deadlines[0].sourceQuote, 'by 10 March 2027');
      assert.equal(res.deadlines[0].evidenceVerified, true);
      assert.equal(res.deadlines[0].exactMatch, false);
      assert.equal(res.deadlines[0].offsetRecalculated, true);
      assert.equal(res.deadlines[0].needsReview, false);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.equal(res.validationReport.validationWarningsCount >= 2, true);
    },
  },
  {
    name: 'Semantic dedupe merges Delivery Deadline + Project Deadline for same date',
    run() {
      const src = 'Deliver the portfolio website by 15 February 2027.';
      const res = validateAndNormalizeAnalysis(
        {
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '15 February 2027',
              status: 'Confirmed',
              note: 'Explicit launch date.',
              evidence: 'by 15 February 2027',
            },
            {
              label: 'Delivery Deadline',
              statedDate: 'Feb 15, 2027',
              status: 'Confirmed',
              note: 'Same date worded differently.',
              evidence: 'by 15 February 2027',
            },
          ],
          constraints: [
            {
              label: 'Delivery Deadline',
              detail: '15 February 2027',
              status: 'Confirmed',
              evidence: 'by 15 February 2027',
            },
          ],
        },
        src
      );
      assert.equal(res.deadlines.length, 1);
      assert.equal(res.constraints.length, 0);
      assert.ok(
        res.validationReport.technicalIssues.some(
          (i) => i.code === 'SEMANTIC_DUPLICATE_MERGED'
        )
      );
    },
  },
  {
    name: 'Multiple distinct deadlines are preserved separately',
    run() {
      const src = 'Design files are due 10 March 2027. Final website launch is 25 March 2027.';
      const res = validateAndNormalizeAnalysis(
        {
          deadlines: [
            {
              label: 'Design Milestone',
              statedDate: '10 March 2027',
              status: 'Confirmed',
              note: 'Design handoff.',
              evidence: 'due 10 March 2027',
            },
            {
              label: 'Project Launch',
              statedDate: '25 March 2027',
              status: 'Confirmed',
              note: 'Final launch.',
              evidence: 'launch is 25 March 2027',
            },
          ],
        },
        src
      );
      assert.equal(res.deadlines.length, 2);
    },
  },
  {
    name: 'Non-ecommerce bookstore website does NOT force payment gateway or shipping',
    async run() {
      const src = 'I need a bookstore website to show our opening hours, location, and book highlights.';
      const res = await analyzeWithAI(src);
      const missingCats = res.missingInformation.map((m) => m.category);
      assert.ok(!missingCats.includes('Payment Gateway'));
      assert.ok(!missingCats.includes('Shipping & Tax Rules'));
      assert.ok(missingCats.includes('Online Ordering / E-commerce Scope'));
    },
  },
  {
    name: 'E-commerce bookstore website WITH cart & checkout DOES check payment and shipping',
    async run() {
      const src = 'I need a bookstore website with shopping cart, checkout, and online ordering.';
      const res = await analyzeWithAI(src);
      const missingCats = res.missingInformation.map((m) => m.category);
      assert.ok(missingCats.includes('Payment Gateway'));
      assert.ok(missingCats.includes('Shipping & Tax Rules'));
    },
  },
  {
    name: 'General informational website does NOT assume e-commerce requirements',
    async run() {
      const src = 'Build an informational website for our nonprofit with About, Programs, and Contact pages.';
      const res = await analyzeWithAI(src);
      const missingCats = res.missingInformation.map((m) => m.category);
      assert.ok(!missingCats.includes('Payment Gateway'));
      assert.ok(!missingCats.includes('Shipping & Tax Rules'));
      assert.ok(!missingCats.includes('Product Catalog Size'));
    },
  },
  {
    name: 'Needs Review separates genuine contradictions from technical warnings and deduplicates unsupported claims',
    run() {
      const src = 'Build a website with a login page due 15 May 2027.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Feature',
              statement: 'Include live chat.',
              status: 'Confirmed',
              evidence: 'live chat widget',
            },
          ],
          deliverablesChecklist: [
            {
              title: 'Live chat widget',
              status: 'Confirmed',
              note: 'Echoed deliverable.',
              evidence: 'live chat widget',
            },
          ],
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '15 May 2027',
              status: 'Confirmed',
              note: 'Valid deadline quote with casing drift and wrong offset.',
              evidence: 'DUE 15 may 2027',
              startOffset: 0,
              endOffset: 5,
            },
          ],
        },
        src
      );
      // Same hallucinated quote echoed in 2 arrays -> counted ONCE in Needs Review!
      // Valid deadline with casing drift & bad offset -> kept Confirmed, NOT in Needs Review!
      assert.equal(res.deadlines[0].evidenceVerified, true);
      assert.equal(res.deadlines[0].needsReview, false);
      assert.equal(res.deadlines[0].offsetRecalculated, true);
      assert.equal(res.validationReport.unsupportedFindingsCount, 1);
      assert.equal(res.validationReport.projectConflictsCount, 0);
      assert.ok(res.validationReport.validationWarningsCount >= 2);
      assert.equal(res.summary.flaggedForReview, 1);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Regression & Edge-Case Test Suite ===\n');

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
