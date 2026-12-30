// Regression suite for Dynamic Structured Project Brief & Clarification Questions.
// Tests 5 diverse project types:
//   1. College event registration website
//   2. E-commerce website
//   3. Portfolio website
//   4. Mobile application
//   5. Business website
// Plus hosting question text/options, Unclear preservation, zero dropped findings,
// and verification rules.
//
// Usage (from server/):
//   node tests/testStructuredBriefAndQuestions.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';
import { getSuggestedAnswersForQuestion } from '../../client/src/utils/suggestedAnswerOptions.js';
import { formatEntireBriefForCopy } from '../../client/src/utils/formatForCopy.js';

const EXPECTED_HOSTING_QUESTION =
  'Do you already have a domain and hosting account, or would you like us to arrange them?';
const EXPECTED_HOSTING_OPTIONS = [
  'Domain and hosting are already available.',
  'Domain is available, but hosting is needed.',
  'Both domain and hosting need to be arranged.',
  'Not decided yet.',
];

function getField(fe, labelOrId) {
  return fe.projectBriefFields.find(
    (f) => f.id === labelOrId || f.label.toLowerCase() === labelOrId.toLowerCase()
  );
}

function assertNoDuplicateQuestions(questions) {
  const seen = new Set();
  for (const q of questions) {
    const key = q.question.toLowerCase().trim();
    assert.equal(seen.has(key), false, `Duplicate question found: "${q.question}"`);
    seen.add(key);
  }
}

const tests = [
  {
    name: '1. Event registration website builds dynamic sections & preserves Unclear participant count',
    async run() {
      const src =
        'I want to build a website for our college technical fest called TechNova 2027. Students should be able to view event details, register for events and receive registration confirmation emails. We expect approximately 500 participants. The website should be ready by 20 January 2027. Our college will provide the event details and posters.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertNoDuplicateQuestions(fe.clarificationQuestions);

      assert.equal(getField(fe, 'bf-type')?.status, 'Confirmed');
      assert.ok(getField(fe, 'bf-name')?.value.includes('TechNova 2027'));
      assert.ok(getField(fe, 'bf-purpose')?.value.toLowerCase().includes('college technical fest'));
      assert.equal(getField(fe, 'bf-audience')?.status, 'Confirmed');
      assert.ok(getField(fe, 'bf-audience')?.value.toLowerCase().includes('students'));

      const features = getField(fe, 'bf-features');
      assert.equal(features?.status, 'Confirmed');
      assert.ok(features.value.toLowerCase().includes('view event details'));
      assert.ok(features.value.toLowerCase().includes('register for events'));
      assert.ok(features.value.toLowerCase().includes('confirmation emails'));

      // Unclear finding MUST stay visible as Unclear (never dropped or auto-confirmed!)
      const scaleField = getField(fe, 'Expected Participants');
      assert.ok(scaleField, 'Expected "Expected Participants" field in structured brief.');
      assert.equal(scaleField.status, 'Unclear');
      assert.ok(scaleField.value.toLowerCase().includes('500 participants'));

      // Deadline & Responsibilities populated; Budget remains To be confirmed
      assert.equal(getField(fe, 'bf-deadline')?.status, 'Confirmed');
      assert.ok(getField(fe, 'bf-deadline')?.value.includes('20 January 2027'));
      assert.equal(getField(fe, 'bf-responsibilities')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-budget')?.value, 'To be confirmed');
      assert.equal(getField(fe, 'bf-budget')?.status, 'Missing');

      // Hosting question exact wording & options
      const hostingQ = fe.clarificationQuestions.find((q) => q.relatedTopic === 'Hosting');
      assert.ok(hostingQ, 'Expected Hosting clarification question.');
      assert.equal(hostingQ.question, EXPECTED_HOSTING_QUESTION);
      const opts = getSuggestedAnswersForQuestion(hostingQ, src);
      assert.deepEqual(opts.suggestedOptions, EXPECTED_HOSTING_OPTIONS);
      assert.equal(opts.allowOther, true);

      // Copy formatter includes Expected Participants [Unclear]
      const copied = formatEntireBriefForCopy(fe.projectBriefFields, fe.deliverablesChecklist);
      assert.ok(copied.includes('Expected Participants [Unclear]:'));

      // No question should ask about already-confirmed Deadline or Target Audience
      assert.ok(!fe.clarificationQuestions.some((q) => q.relatedTopic === 'Deadline'));
      assert.ok(!fe.clarificationQuestions.some((q) => q.relatedTopic === 'Target Audience'));
      // Approximate participants gets an Unclear refinement question
      assert.ok(fe.clarificationQuestions.some((q) => q.relatedTopic === 'Expected Scale'));
    },
  },
  {
    name: '2. E-commerce website populates functional requirements without irrelevant event fields',
    async run() {
      const src =
        'Build an online store with product listings, shopping cart and checkout. Budget is ₹50,000. Complete it within two months.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertNoDuplicateQuestions(fe.clarificationQuestions);

      assert.equal(getField(fe, 'bf-type')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-features')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-budget')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-deadline')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-name'), undefined);
      assert.equal(getField(fe, 'Expected Participants'), undefined);

      assert.ok(!fe.clarificationQuestions.some((q) => q.relatedTopic === 'Budget'));
      assert.ok(!fe.clarificationQuestions.some((q) => q.relatedTopic === 'Deadline'));
      assert.ok(fe.clarificationQuestions.some((q) => q.relatedTopic === 'Payment Gateway'));
    },
  },
  {
    name: '3. Portfolio website separates NFRs, integrations, revisions, and hosting question',
    async run() {
      const src =
        'Build a portfolio website with Home, About and Projects pages. Include responsive design and a WhatsApp contact button. I will provide all text and images. The deadline is 15 February 2027.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertNoDuplicateQuestions(fe.clarificationQuestions);

      assert.equal(getField(fe, 'bf-type')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-features')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-nonfunctional')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-deadline')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-responsibilities')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-budget')?.value, 'To be confirmed');

      const hostingQ = fe.clarificationQuestions.find((q) => q.relatedTopic === 'Hosting');
      assert.ok(hostingQ);
      assert.equal(hostingQ.question, EXPECTED_HOSTING_QUESTION);
    },
  },
  {
    name: '4. Mobile application extracts name, audience, features & uses backend stack question (not domain)',
    async run() {
      const src =
        'Build a mobile app called FitPulse. Users can track workouts and receive push notifications.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertNoDuplicateQuestions(fe.clarificationQuestions);

      assert.ok(getField(fe, 'bf-name')?.value.includes('FitPulse'));
      assert.equal(getField(fe, 'bf-audience')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-features')?.status, 'Confirmed');
      assert.ok(fe.clarificationQuestions.some((q) => q.relatedTopic === 'Target Platforms'));
      assert.ok(fe.clarificationQuestions.some((q) => q.relatedTopic === 'Backend & API'));
    },
  },
  {
    name: '5. Basic business website gets clean structured brief & exact hosting options',
    async run() {
      const src =
        'I need a business website for our dental clinic with Home, Services and Contact pages.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);
      assertNoDuplicateQuestions(fe.clarificationQuestions);

      assert.equal(getField(fe, 'bf-type')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-features')?.status, 'Confirmed');
      assert.equal(getField(fe, 'bf-budget')?.value, 'To be confirmed');
      assert.equal(getField(fe, 'bf-deadline')?.value, 'To be confirmed');
      assert.ok(!fe.clarificationQuestions.some((q) => q.relatedTopic === 'Payment Gateway'));

      const hostingQ = fe.clarificationQuestions.find((q) => q.relatedTopic === 'Hosting');
      assert.ok(hostingQ);
      assert.equal(hostingQ.question, EXPECTED_HOSTING_QUESTION);
      assert.deepEqual(hostingQ.suggestedOptions, EXPECTED_HOSTING_OPTIONS);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Structured Brief & Questions Test Suite ===\n');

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
