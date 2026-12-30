// Comprehensive 12-scenario test suite for the BriefReady AI analysis engine.
// Verifies extraction, classification, exact case-sensitive evidence, character offsets,
// zero duplicates, no invented requirements, accurate counts, and clarification questions.
//
// Usage (from server/):
//   node tests/testAnalysisEngine.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';

function assertAllEvidenceExactAndUnique(result, source) {
  const withEvidence = [
    ...result.confirmedRequirements,
    ...result.unclearRequirements,
    ...result.vagueWords,
    ...result.deliverablesChecklist.filter((d) => d.evidence),
    ...result.constraints.filter((c) => c.evidence),
    ...result.deadlines.filter((d) => d.evidence),
    ...result.responsibilities.filter((r) => r.evidence),
  ];

  for (const item of withEvidence) {
    assert.ok(
      typeof item.evidence === 'string' && item.evidence.length > 0,
      `Missing evidence string on item: ${JSON.stringify(item)}`
    );
    assert.equal(
      source.includes(item.evidence),
      true,
      `Evidence quote not exact verbatim match: "${item.evidence}"`
    );
    assert.equal(
      item.evidenceVerified,
      true,
      `Expected evidenceVerified === true for "${item.evidence}"`
    );
    if (item.computedOffset) {
      assert.equal(
        source.slice(item.computedOffset.start, item.computedOffset.end),
        item.evidence
      );
    }
  }

  for (const missing of result.missingInformation) {
    assert.equal(missing.status, 'Missing');
    assert.equal(missing.evidence, null);
    assert.equal(missing.value, 'To be confirmed');
  }

  // Exact count consistency
  assert.equal(
    result.summary.confirmed,
    result.confirmedRequirements.filter((i) => i.status === 'Confirmed' && i.evidenceVerified && !i.needsReview).length
  );
  assert.equal(result.summary.unclear, result.unclearRequirements.length);
  assert.equal(result.summary.missing, result.missingInformation.length);
  assert.equal(result.summary.vagueWords, result.vagueWords.length);
  assert.equal(result.summary.contradictions, result.contradictions.length);
  assert.equal(result.summary.clarificationQuestions, result.clarificationQuestions.length);

  // Zero duplicate vague phrases
  const vagueKeys = result.vagueWords.map((v) => v.phrase.toLowerCase());
  assert.equal(new Set(vagueKeys).size, vagueKeys.length, 'Duplicate vague phrases found.');

  // Zero duplicate confirmed statements
  const confKeys = result.confirmedRequirements.map(
    (c) => `${c.category.toLowerCase()}::${c.statement.toLowerCase()}`
  );
  assert.equal(new Set(confKeys).size, confKeys.length, 'Duplicate confirmed findings found.');
}

const SCENARIOS = [
  {
    name: '1. Clear website request',
    text: 'I need a portfolio website with Home, About and Projects pages. Include a contact form. The deadline is 15 February 2027.',
    check(res) {
      const conf = res.confirmedRequirements.map((r) => r.statement).join(' ').toLowerCase();
      assert.ok(conf.includes('portfolio website'));
      assert.ok(conf.includes('home') && conf.includes('about') && conf.includes('projects'));
      assert.ok(conf.includes('contact form'));
      assert.ok(res.deadlines.some((d) => d.status === 'Confirmed' && d.statedDate.includes('15 February 2027')));
      assert.equal(res.summary.contradictions, 0);
    },
  },
  {
    name: '2. Approximate deadline (Unclear, NOT Missing)',
    text: 'Build a landing page with a signup form. Complete it by next month.',
    check(res) {
      assert.ok(res.deadlines.some((d) => d.status === 'Unclear'));
      assert.ok(res.unclearRequirements.some((u) => u.category === 'Timeline'));
      assert.ok(
        !res.missingInformation.some((m) => m.category === 'Deadline'),
        'Approximate deadline must NOT be classified as Missing.'
      );
    },
  },
  {
    name: '3. No budget information',
    text: 'Please build a booking website with a booking calendar for local customers.',
    check(res) {
      assert.ok(res.missingInformation.some((m) => m.category === 'Budget'));
      assert.equal(res.projectBrief.budget, 'To be confirmed');
      assert.ok(res.clarificationQuestions.some((q) => q.relatedTopic === 'Budget'));
    },
  },
  {
    name: '4. Vague design expectations',
    text: 'Create a modern, attractive, user-friendly website with a suitable design and fast load times.',
    check(res) {
      const phrases = res.vagueWords.map((v) => v.phrase.toLowerCase());
      for (const word of ['modern', 'attractive', 'user-friendly', 'suitable design', 'fast']) {
        assert.ok(phrases.includes(word), `Expected vague phrase "${word}".`);
      }
      assert.ok(res.vagueWords.every((v) => Boolean(v.suggestedQuestion)));
    },
  },
  {
    name: '5. Contradictory deadlines',
    text: 'Build a dashboard with CSV export. Launch deadline is 15 February 2027. Please deliver the final product by 20 January 2027.',
    check(res) {
      assert.ok(res.contradictions.length >= 1, 'Should detect conflicting deadlines.');
      const dlConflict = res.contradictions.find((c) =>
        c.topic.toLowerCase().includes('deadline')
      );
      assert.ok(dlConflict, 'Expected deadline contradiction.');
      assert.equal(dlConflict.evidenceAVerified, true);
      assert.equal(dlConflict.evidenceBVerified, true);
    },
  },
  {
    name: '6. Explicit budget and timeline',
    text: 'I need an e-commerce website with a login page. My budget is ₹50,000. Complete it by 10 March 2027.',
    check(res) {
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Budget' && r.evidence.includes('₹50,000')));
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Authentication'));
      assert.ok(res.deadlines.some((d) => d.status === 'Confirmed' && d.statedDate.includes('10 March 2027')));
      assert.ok(!res.missingInformation.some((m) => m.category === 'Budget'));
      assert.ok(!res.missingInformation.some((m) => m.category === 'Deadline'));
    },
  },
  {
    name: '7. Incomplete technical requirements',
    text: 'Build a web app that can integrate with our existing system and connect to a database. Use a suitable backend.',
    check(res) {
      const techUnclear = res.unclearRequirements.filter(
        (u) => u.category === 'Technical Requirement'
      );
      assert.ok(techUnclear.length >= 2, 'Expected incomplete tech requirements marked Unclear.');
    },
  },
  {
    name: '8. Multiple deliverables',
    text: 'Build an online store with product listings, shopping cart, checkout, an admin panel, CSV export, and email signup.',
    check(res) {
      const titles = res.deliverablesChecklist
        .filter((d) => d.status === 'Confirmed')
        .map((d) => d.title.toLowerCase());
      assert.ok(titles.length >= 5, `Expected >=5 confirmed deliverables, got ${titles.length}`);
    },
  },
  {
    name: '9. Both clear and unclear requirements',
    text: 'Build a website with Home, About and Contact pages. Make it affordable and include a few pages later if possible.',
    check(res) {
      assert.ok(res.confirmedRequirements.some((r) => r.category === 'Pages'));
      assert.ok(res.unclearRequirements.some((u) => u.category === 'Budget'));
      assert.ok(
        !res.missingInformation.some((m) => m.category === 'Budget'),
        'Affordable budget is Unclear, not Missing.'
      );
    },
  },
  {
    name: '10. Very short client request',
    text: 'I need a website.',
    check(res) {
      assert.equal(res.confirmedRequirements.length, 1);
      assert.ok(res.missingInformation.length >= 4);
      assert.equal(res.summary.contradictions, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
  {
    name: '11. Detailed request with mid-sentence requirements',
    text: 'We are launching a SaaS platform for small businesses that needs role-based login, PDF export, dark mode, search filters, and React with Node.js hosted on Vercel, with Stripe payments. Two rounds of design revisions are included, and Priya has final sign-off.',
    check(res) {
      const conf = res.confirmedRequirements.map((r) => r.statement).join(' ').toLowerCase();
      assert.ok(conf.includes('role-based login'));
      assert.ok(conf.includes('pdf export'));
      assert.ok(conf.includes('dark mode'));
      assert.ok(conf.includes('react'));
      assert.ok(conf.includes('node.js'));
      assert.ok(conf.includes('stripe'));
      assert.ok(res.responsibilities.some((r) => r.label === 'Final Sign-off' && r.owner === 'Priya'));
    },
  },
  {
    name: '12. All important details explicitly provided',
    text: 'Build a portfolio website for B2B clients with Home, About and Contact pages. Include a contact form using Webflow. Hosting stays on our existing Webflow account. Budget is $4,000. Deadline is 20 June 2027. I will provide all text and images. Two rounds of design revisions are included, and Alex has final sign-off.',
    check(res) {
      assert.equal(
        res.missingInformation.length,
        0,
        `Expected 0 missing items, got: ${res.missingInformation.map((m) => m.category).join(', ')}`
      );
      assert.equal(res.summary.contradictions, 0);
      assert.equal(res.summary.flaggedForReview, 0);
    },
  },
];

async function run() {
  console.log('=== BriefReady 12-Scenario Analysis Engine Test Suite ===\n');
  let passed = 0;
  let failed = 0;
  const signatures = new Set();

  for (const scenario of SCENARIOS) {
    try {
      const result = await analyzeWithAI(scenario.text);
      assertAllEvidenceExactAndUnique(result, scenario.text);
      scenario.check(result);

      const sig = `${result.summary.confirmed}-${result.summary.unclear}-${result.summary.missing}-${result.summary.vagueWords}-${result.summary.contradictions}`;
      signatures.add(sig);
      passed += 1;
      console.log(
        `PASS: ${scenario.name}  [C:${result.summary.confirmed} U:${result.summary.unclear} M:${result.summary.missing} V:${result.summary.vagueWords} X:${result.summary.contradictions} R:${result.summary.flaggedForReview}]`
      );
    } catch (error) {
      failed += 1;
      console.error(`FAIL: ${scenario.name}`);
      console.error(`      ${error.message}`);
    }
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed (total ${SCENARIOS.length})`);
  console.log(`Unique count profiles: ${signatures.size}/${SCENARIOS.length}`);

  if (failed > 0 || signatures.size < 8) {
    process.exit(1);
  }
}

run();
