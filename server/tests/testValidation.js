// Deterministic test suite for invalid & edge-case AI outputs.
// Uses Node's built-in assert module (zero extra packages).
//
// Usage (from server/):
//   node tests/testValidation.js

import assert from 'node:assert/strict';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';

const SOURCE =
  'We need a landing page for our launch and a contact form. Budget is not mentioned yet, and launch is soon.';

function countIssues(report, code) {
  return report.issues.filter((issue) => issue.code === code).length;
}

const tests = [
  {
    name: 'Valid output with exact quotes and matching offsets passes cleanly',
    run() {
      const start = SOURCE.indexOf('landing page for our launch');
      const end = start + 'landing page for our launch'.length;

      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deliverable',
              statement: 'Build a landing page for the launch.',
              status: 'Confirmed',
              evidence: 'landing page for our launch',
              startOffset: start,
              endOffset: end,
            },
          ],
          unclearRequirements: [
            {
              category: 'Timeline',
              statement: 'Launch timing is approximate.',
              reason: '"soon" is not a concrete date.',
              status: 'Unclear',
              evidence: 'launch is soon',
            },
          ],
          missingInformation: [
            {
              category: 'Budget',
              statement: 'Budget amount is absent.',
              value: 'To be confirmed',
              impact: 'Needed for quoting.',
              status: 'Missing',
              evidence: null,
            },
          ],
          vagueWords: [],
          deliverablesChecklist: [],
          constraints: [],
          deadlines: [],
          responsibilities: [],
          contradictions: [],
          clarificationQuestions: [
            { priority: 'High', relatedTopic: 'Budget', question: 'What is the budget?' },
          ],
        },
        SOURCE
      );

      assert.equal(result.validationReport.passed, true);
      assert.equal(result.validationReport.errorCount, 0);
      assert.equal(result.confirmedRequirements[0].evidenceVerified, true);
      assert.equal(result.confirmedRequirements[0].offsetVerified, true);
      assert.equal(result.projectBrief.confirmedScope.length, 1);
      assert.equal(result.projectBrief.budget, 'To be confirmed');
    },
  },
  {
    name: 'Non-missing finding without evidence is flagged and excluded from brief',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Feature',
              statement: 'Include user authentication.',
              status: 'Confirmed',
              evidence: null,
            },
          ],
        },
        SOURCE
      );

      assert.equal(result.validationReport.passed, false);
      assert.equal(countIssues(result.validationReport, 'MISSING_EVIDENCE'), 1);
      assert.equal(result.confirmedRequirements[0].needsReview, true);
      assert.equal(result.confirmedRequirements[0].unsupportedClaim, true);
      assert.deepEqual(result.projectBrief.confirmedScope, ['To be confirmed']);
    },
  },
  {
    name: 'Hallucinated quote not in source is flagged as EVIDENCE_NOT_FOUND',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Budget',
              statement: 'Budget is $10,000.',
              status: 'Confirmed',
              evidence: 'our budget is $10,000',
            },
          ],
        },
        SOURCE
      );

      assert.equal(countIssues(result.validationReport, 'EVIDENCE_NOT_FOUND'), 1);
      assert.equal(result.confirmedRequirements[0].evidenceVerified, false);
      assert.equal(result.confirmedRequirements[0].needsReview, true);
      assert.equal(result.projectBrief.budget, 'To be confirmed');
    },
  },
  {
    name: 'Case-drifted quote uses fallback without changing displayed quote or rejecting valid evidence',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deliverable',
              statement: 'Contact form required.',
              status: 'Confirmed',
              evidence: 'A Contact Form',
            },
          ],
        },
        SOURCE
      );

      assert.equal(countIssues(result.validationReport, 'EVIDENCE_CASE_MISMATCH'), 1);
      assert.equal(result.validationReport.passed, true);
      assert.equal(result.confirmedRequirements[0].evidence, 'A Contact Form');
      assert.equal(result.confirmedRequirements[0].sourceQuote, 'a contact form');
      assert.equal(result.confirmedRequirements[0].exactMatch, false);
      assert.equal(result.confirmedRequirements[0].caseInsensitiveMatch, true);
      assert.equal(result.confirmedRequirements[0].evidenceVerified, true);
      assert.equal(result.confirmedRequirements[0].needsReview, false);
      assert.equal(result.projectBrief.confirmedScope.length, 1);
    },
  },
  {
    name: 'Mismatched and out-of-bounds character offsets are recalculated without rejecting verified quotes',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deliverable',
              statement: 'Landing page requested.',
              status: 'Confirmed',
              evidence: 'landing page',
              startOffset: 0,
              endOffset: 12,
            },
          ],
          unclearRequirements: [
            {
              category: 'Timeline',
              statement: 'Launch is soon.',
              reason: 'Vague.',
              status: 'Unclear',
              evidence: 'soon',
              startOffset: 0,
              endOffset: 9999,
            },
          ],
        },
        SOURCE
      );

      assert.equal(countIssues(result.validationReport, 'OFFSET_TEXT_MISMATCH'), 1);
      assert.equal(countIssues(result.validationReport, 'OFFSET_OUT_OF_BOUNDS'), 1);
      assert.equal(countIssues(result.validationReport, 'OFFSET_RECALCULATED'), 2);
      assert.equal(result.validationReport.passed, true);
      assert.equal(result.confirmedRequirements[0].offsetVerified, false);
      assert.equal(result.confirmedRequirements[0].offsetRecalculated, true);
      assert.equal(
        SOURCE.slice(
          result.confirmedRequirements[0].computedOffset.start,
          result.confirmedRequirements[0].computedOffset.end
        ),
        'landing page'
      );
      assert.equal(result.confirmedRequirements[0].evidenceVerified, true);
      assert.equal(result.confirmedRequirements[0].needsReview, false);
      assert.equal(result.projectBrief.confirmedScope.length, 1);
    },
  },
  {
    name: 'Missing fields cannot be presented as Confirmed',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Budget',
              statement: 'Budget is not mentioned and To be confirmed.',
              status: 'Confirmed',
              evidence: 'Budget is not mentioned yet',
            },
          ],
          missingInformation: [
            {
              category: 'Deadline',
              statement: 'No date provided.',
              status: 'Confirmed',
              evidence: 'invented deadline quote',
            },
          ],
        },
        SOURCE
      );

      assert.equal(countIssues(result.validationReport, 'MISSING_MARKED_AS_CONFIRMED'), 1);
      assert.equal(countIssues(result.validationReport, 'MISSING_ITEM_INVALID_STATUS'), 1);
      assert.equal(countIssues(result.validationReport, 'MISSING_ITEM_HAS_EVIDENCE'), 1);
      assert.equal(result.confirmedRequirements[0].status, 'Missing');
      assert.equal(result.missingInformation[0].status, 'Missing');
      assert.equal(result.missingInformation[0].evidence, null);
      assert.equal(result.projectBrief.budget, 'To be confirmed');
    },
  },
  {
    name: 'Invalid status and priority values are rejected/flagged',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Scope',
              statement: 'Possibly needs SEO.',
              status: 'Assumed',
              evidence: 'landing page',
            },
          ],
          clarificationQuestions: [
            {
              priority: 'Urgent',
              relatedTopic: 'Timeline',
              question: 'When do you need to launch?',
            },
          ],
        },
        SOURCE
      );

      assert.equal(countIssues(result.validationReport, 'INVALID_STATUS_VALUE'), 1);
      assert.equal(countIssues(result.validationReport, 'INVALID_PRIORITY_VALUE'), 1);
      assert.equal(result.confirmedRequirements[0].status, 'Unclear');
      assert.equal(result.clarificationQuestions[0].priority, 'Medium');
      assert.deepEqual(result.projectBrief.confirmedScope, ['To be confirmed']);
    },
  },
  {
    name: 'High AI confidence score does NOT bypass deterministic evidence rules',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Feature',
              statement: 'Include live chat support.',
              status: 'Confirmed',
              evidence: null,
              confidence: 0.99,
            },
          ],
        },
        SOURCE
      );

      assert.equal(result.validationReport.ignoredAiConfidenceCount, 1);
      assert.equal(countIssues(result.validationReport, 'AI_CONFIDENCE_IGNORED'), 1);
      assert.equal(countIssues(result.validationReport, 'MISSING_EVIDENCE'), 1);
      assert.equal(result.confirmedRequirements[0].needsReview, true);
      assert.deepEqual(result.projectBrief.confirmedScope, ['To be confirmed']);
    },
  },
  {
    name: 'Contradictions are ALWAYS preserved even when a quote needs review',
    run() {
      const result = validateAndNormalizeAnalysis(
        {
          contradictions: [
            {
              topic: 'Scope vs. Timing',
              description: 'Claims tight launch while budget is unconfirmed.',
              evidenceA: 'launch is soon',
              evidenceB: 'non-existent conflicting phrase',
            },
          ],
        },
        SOURCE
      );

      assert.equal(result.contradictions.length, 1);
      assert.equal(result.contradictions[0].preservedForClarification, true);
      assert.equal(result.contradictions[0].evidenceAVerified, true);
      assert.equal(result.contradictions[0].evidenceBVerified, false);
      assert.equal(result.contradictions[0].needsReview, true);
    },
  },
  {
    name: 'Strict mode throws AppError(422) on invalid AI output',
    run() {
      assert.throws(
        () =>
          validateAndNormalizeAnalysis(
            {
              confirmedRequirements: [
                {
                  category: 'Deliverable',
                  statement: 'Invented mobile app.',
                  status: 'Confirmed',
                  evidence: 'build an iOS app',
                },
              ],
            },
            SOURCE,
            { strict: true }
          ),
        (err) =>
          err.statusCode === 422 &&
          err.code === 'AI_OUTPUT_VALIDATION_FAILED' &&
          err.details.errorCount >= 1
      );
    },
  },
  {
    name: 'Non-object AI payload fails gracefully with INVALID_AI_PAYLOAD',
    run() {
      const result = validateAndNormalizeAnalysis(null, SOURCE);
      assert.equal(result.validationReport.passed, false);
      assert.equal(countIssues(result.validationReport, 'INVALID_AI_PAYLOAD'), 1);
      assert.deepEqual(result.projectBrief.confirmedScope, ['To be confirmed']);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Deterministic Validation Test Suite ===\n');

for (const testCase of tests) {
  try {
    testCase.run();
    passed += 1;
    console.log(`PASS: ${testCase.name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL: ${testCase.name}`);
    console.error(`      ${error.message}`);
  }
}

console.log(`\nResults: ${passed} passed, ${failed} failed (total ${tests.length})`);

if (failed > 0) {
  process.exit(1);
}
