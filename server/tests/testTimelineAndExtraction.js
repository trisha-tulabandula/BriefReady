// Regression suite for subject-aware timeline conflict detection & rich requirement extraction.
// Tests:
//   1. Multiple dates referring to different activities (milestone, feedback SLA, final launch)
//   2. Project deadline + feedback response time in the same request (NO false contradiction!)
//   3. Explicit responsive design & NFR extraction (responsiveness, SSL/HTTPS, performance)
//   4. Third-party integration requirements (WhatsApp contact button, Google Maps, social links)
//   5. Multiple requirements in one sentence (including mid-sentence details)
//   6. Detailed portfolio brief (budget, deadline, features, NFR, integration, feedback SLA, roles)
//   7. Genuine contradictory deadlines (both project delivery & feedback SLA conflicts)
//   8. Requests with no contradictions (0 contradictions, 0 Needs Review, exact counts & priorities)
//
// Usage (from server/):
//   node tests/testTimelineAndExtraction.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';

function assertExactQuotes(result, source) {
  const items = [
    ...result.confirmedRequirements,
    ...result.unclearRequirements,
    ...result.deadlines.filter((d) => d.evidence),
    ...result.responsibilities.filter((r) => r.evidence),
    ...result.deliverablesChecklist.filter((d) => d.evidence),
  ];

  for (const item of items) {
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
    name: '1. Multiple dates referring to different activities are NOT flagged as contradictions',
    async run() {
      const src =
        'Design files are due 20 January 2027. Client will review drafts within 3 business days. Final launch is 15 February 2027.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.ok(res.deadlines.some((d) => d.label === 'Project Milestone' && d.statedDate.includes('20 January 2027')));
      assert.ok(res.deadlines.some((d) => d.label === 'Review / Approval Period' && d.statedDate.includes('3 business days')));
      assert.ok(res.deadlines.some((d) => d.label === 'Project Deadline' && d.statedDate.includes('15 February 2027')));
    },
  },
  {
    name: '2. Project delivery date + feedback response time are NOT contradictory',
    async run() {
      const src =
        'Build a portfolio website. Delivery date is 10 February 2027. The designer will provide feedback within two days of each submission.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);

      const projectDl = res.deadlines.find((d) => d.label === 'Project Deadline');
      const feedbackSla = res.deadlines.find((d) => d.label === 'Feedback Response Time');
      assert.ok(projectDl && projectDl.status === 'Confirmed');
      assert.ok(projectDl.statedDate.includes('10 February 2027'));
      assert.ok(feedbackSla && feedbackSla.status === 'Confirmed');
      assert.ok(feedbackSla.statedDate.includes('two days'));
      assert.ok(res.responsibilities.some((r) => /designer/i.test(r.owner) && /feedback/i.test(r.label)));
      assert.ok(!res.missingInformation.some((m) => /deadline|timeline/i.test(m.category)));
    },
  },
  {
    name: '3. Explicit responsive design, security, and performance NFRs are extracted',
    async run() {
      const src =
        'Build a business website with responsive design for mobile and desktop, SSL certificate, and fast loading.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      const cats = res.confirmedRequirements.map((r) => r.category);
      assert.ok(cats.includes('Responsiveness'));
      assert.ok(cats.includes('Security'));
      assert.ok(cats.includes('Performance'));
    },
  },
  {
    name: '4. Third-party integrations (WhatsApp contact button, Google Maps, social links) are extracted',
    async run() {
      const src =
        'Build a business website with a WhatsApp contact button, Google Maps embed, and Instagram link.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      const joined = res.confirmedRequirements.map((r) => r.statement.toLowerCase()).join(' ');
      assert.ok(joined.includes('whatsapp'));
      assert.ok(joined.includes('google maps'));
      assert.ok(joined.includes('social media'));
    },
  },
  {
    name: '5. Multiple requirements inside one detailed sentence are all captured',
    async run() {
      const src =
        'Build a portfolio website with Home, About and Projects pages, a contact form, a WhatsApp contact button, responsive design, and SSL, with a budget of $3,000.';
      const res = await analyzeWithAI(src);
      assertExactQuotes(res, src);
      const cats = res.confirmedRequirements.map((r) => r.category);
      assert.ok(cats.includes('Primary Deliverable'));
      assert.ok(cats.includes('Pages'));
      assert.ok(cats.includes('Lead Capture'));
      assert.ok(cats.includes('Integration'));
      assert.ok(cats.includes('Responsiveness'));
      assert.ok(cats.includes('Security'));
      assert.ok(cats.includes('Budget'));
    },
  },
  {
    name: '6. Detailed portfolio request preserves every requirement, deadline, feedback SLA, and responsibility',
    async run() {
      const src =
        'Build a portfolio website with Home, About, Projects and Contact pages. Include responsive design and a WhatsApp contact button. Budget is ₹35,000. Delivery date is 10 February 2027. I will provide all text and images. The designer will provide feedback within two days of each submission.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertExactQuotes(res, src);
      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.equal(fe.summary.flaggedForReview, 0);

      const conf = res.confirmedRequirements.map((r) => r.statement.toLowerCase()).join(' ');
      assert.ok(conf.includes('portfolio website'));
      assert.ok(conf.includes('home') && conf.includes('about') && conf.includes('projects') && conf.includes('contact'));
      assert.ok(conf.includes('mobile responsiveness'));
      assert.ok(conf.includes('whatsapp'));
      assert.ok(conf.includes('₹35,000'));
      assert.ok(conf.includes('10 february 2027'));
      assert.ok(conf.includes('all text and images'));
      assert.ok(conf.includes('feedback'));

      assert.ok(!res.missingInformation.some((m) => /budget|deadline|timeline|content/i.test(m.category)));
      assert.ok(res.missingInformation.every((m) => ['Critical', 'Important', 'Optional'].includes(m.priority)));
    },
  },
  {
    name: '7. Genuine contradictory deadlines (same subject) are still detected',
    async run() {
      const projectConflict = await analyzeWithAI(
        'Delivery date is 10 February 2027. Final delivery should be 25 February 2027.'
      );
      assert.equal(projectConflict.contradictions.length, 1);
      assert.equal(projectConflict.contradictions[0].topic, 'Conflicting deadlines');

      const slaConflict = await analyzeWithAI(
        'The designer will provide feedback within two days. Feedback will be sent within five days.'
      );
      assert.equal(slaConflict.contradictions.length, 1);
      assert.ok(slaConflict.contradictions[0].topic.toLowerCase().includes('feedback'));
    },
  },
  {
    name: '8. Feedback SLA alone does NOT falsely satisfy a missing Project Deadline',
    async run() {
      const res = await analyzeWithAI(
        'Build a portfolio website. The designer will provide feedback within two days of each submission.'
      );
      assert.equal(res.contradictions.length, 0);
      assert.ok(res.deadlines.some((d) => d.label === 'Feedback Response Time'));
      assert.ok(res.missingInformation.some((m) => m.category === 'Timeline / Deadline'));
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Timeline Subject & Detailed Extraction Suite ===\n');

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
