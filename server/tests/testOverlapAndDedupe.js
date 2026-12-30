// Regression suite for overlapping evidence, semantic containment deduplication,
// and preventing valid overlapping findings from being falsely flagged Needs Review.
//
// Usage (from server/):
//   node tests/testOverlapAndDedupe.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';

const tests = [
  {
    name: '1. One sentence with both responsibility and response time merges into ONE confirmed requirement with 0 Needs Review',
    async run() {
      const src =
        'Build a portfolio website. Delivery date is 10 February 2027. The designer will provide feedback within two days of each submission.';
      const res = await analyzeWithAI(src);
      const fe = normalizeApiAnalysis(res);

      assert.equal(res.contradictions.length, 0);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.equal(fe.summary.flaggedForReview, 0);

      // Inside confirmedRequirements, feedback response time MUST NOT be counted twice!
      const feedbackConf = res.confirmedRequirements.filter((r) =>
        /feedback|two days/i.test(`${r.category} ${r.statement}`)
      );
      assert.equal(
        feedbackConf.length,
        1,
        `Expected 1 merged feedback/responsibility finding in confirmedRequirements, got ${feedbackConf.length}: ${JSON.stringify(feedbackConf)}`
      );
      assert.ok(feedbackConf[0].statement.toLowerCase().includes('designer'));
      assert.ok(feedbackConf[0].statement.toLowerCase().includes('two days'));
      assert.equal(feedbackConf[0].evidenceVerified, true);
      assert.equal(feedbackConf[0].needsReview, false);

      // Structured Deadlines view still tracks the activity SLA separately from Project Deadline
      assert.ok(res.deadlines.some((d) => d.label === 'Project Deadline' && d.status === 'Confirmed'));
      assert.ok(res.deadlines.some((d) => d.label === 'Feedback Response Time' && d.status === 'Confirmed'));
    },
  },
  {
    name: '2. Two genuinely separate requirements supported by the same sentence remain separate and verified',
    run() {
      const src = 'Build a website with SSL encryption and a contact form.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Security',
              statement: 'Include SSL encryption.',
              status: 'Confirmed',
              evidence: 'Build a website with SSL encryption and a contact form.',
            },
            {
              category: 'Lead Capture',
              statement: 'Include a contact form.',
              status: 'Confirmed',
              evidence: 'Build a website with SSL encryption and a contact form.',
            },
          ],
        },
        src
      );

      assert.equal(res.confirmedRequirements.length, 2);
      assert.equal(res.summary.confirmed, 2);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.ok(res.confirmedRequirements.every((r) => r.evidenceVerified === true && !r.needsReview));
    },
  },
  {
    name: '3. Duplicate findings from LLM with different labels (Feedback Response Time + Responsibility) merge cleanly',
    run() {
      const src = 'The designer will provide feedback within two days of each submission.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Feedback Response Time',
              statement: 'Feedback Response Time: within two days.',
              status: 'Confirmed',
              evidence: 'within two days',
            },
            {
              category: 'Responsibility',
              statement: 'The designer will provide feedback within two days of each submission.',
              status: 'Confirmed',
              evidence: 'The designer will provide feedback within two days of each submission.',
            },
          ],
        },
        src
      );

      assert.equal(res.confirmedRequirements.length, 1);
      assert.equal(res.summary.confirmed, 1);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.ok(res.confirmedRequirements[0].statement.toLowerCase().includes('designer'));
      assert.ok(res.confirmedRequirements[0].statement.toLowerCase().includes('two days'));
      assert.ok(
        res.validationReport.technicalIssues.some(
          (i) => i.code === 'SEMANTIC_DUPLICATE_MERGED'
        )
      );
    },
  },
  {
    name: '4. Valid overlapping source excerpts across distinct categories are NOT flagged Needs Review',
    run() {
      const src = 'Delivery date is 10 February 2027 and I will provide all text and images.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deadline',
              statement: 'Delivery date is 10 February 2027.',
              status: 'Confirmed',
              evidence: 'Delivery date is 10 February 2027',
            },
            {
              category: 'Responsibility',
              statement: 'Client provides all text and images.',
              status: 'Confirmed',
              evidence: 'I will provide all text and images',
            },
          ],
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '10 February 2027',
              status: 'Confirmed',
              note: 'Explicit date.',
              evidence: '10 February 2027',
            },
          ],
          responsibilities: [
            {
              label: 'Text and images',
              owner: 'Client',
              detail: 'Confirmed: I will provide all text and images.',
              status: 'Confirmed',
              evidence: 'provide all text and images',
            },
          ],
        },
        src
      );

      assert.equal(res.summary.confirmed, 2);
      assert.equal(res.summary.flaggedForReview, 0);
      assert.equal(res.deadlines[0].evidenceVerified, true);
      assert.equal(res.responsibilities[0].evidenceVerified, true);
    },
  },
  {
    name: '5. Genuine unsupported findings still surface under Needs Review',
    run() {
      const src = 'The designer will provide feedback within two days of each submission.';
      const res = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Responsibility',
              statement: 'The designer will provide feedback within two days of each submission.',
              status: 'Confirmed',
              evidence: 'The designer will provide feedback within two days of each submission.',
            },
            {
              category: 'Feature',
              statement: 'Include AI chatbot support.',
              status: 'Confirmed',
              evidence: 'build an AI chatbot for support',
            },
          ],
        },
        src
      );

      assert.equal(res.summary.confirmed, 1);
      assert.equal(res.summary.flaggedForReview, 1);
      assert.equal(res.validationReport.unsupportedFindingsCount, 1);
      assert.equal(res.needsReviewItems[0].evidence, 'build an AI chatbot for support');
    },
  },
  {
    name: '6. Mixed buckets (constraints, deadlines, responsibilities) preserve Confirmed status and exact quotes',
    run() {
      const src =
        'Budget is ₹35,000. Delivery date is 10 February 2027. The designer will provide feedback within two days of each submission.';
      const res = validateAndNormalizeAnalysis(
        {
          constraints: [
            { label: 'Budget', detail: '₹35,000', status: 'Confirmed', evidence: '₹35,000' },
          ],
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '10 February 2027',
              status: 'Confirmed',
              note: 'Explicit delivery date.',
              evidence: 'Delivery date is 10 February 2027',
            },
            {
              label: 'Feedback Response Time',
              statedDate: 'within two days',
              status: 'Confirmed',
              note: 'Activity SLA.',
              evidence: 'within two days',
            },
          ],
          responsibilities: [
            {
              label: 'Feedback within two days of each submission',
              owner: 'The designer',
              detail: 'Confirmed: The designer will provide feedback within two days of each submission.',
              status: 'Confirmed',
              evidence: 'The designer will provide feedback within two days of each submission',
            },
          ],
          missingInformation: [
            {
              category: 'Target Audience',
              statement: 'Not stated.',
              status: 'Confirmed', // Missing-only bucket MUST still reject Confirmed!
              evidence: 'invented quote',
            },
          ],
        },
        src
      );

      assert.equal(res.constraints[0].status, 'Confirmed');
      assert.equal(res.constraints[0].evidenceVerified, true);
      assert.equal(res.constraints[0].needsReview, false);

      assert.equal(res.deadlines[0].status, 'Confirmed');
      assert.equal(res.deadlines[0].evidenceVerified, true);
      assert.equal(res.deadlines[0].needsReview, false);

      assert.equal(res.deadlines[1].status, 'Confirmed');
      assert.equal(res.deadlines[1].evidenceVerified, true);
      assert.equal(res.deadlines[1].needsReview, false);

      assert.equal(res.responsibilities[0].status, 'Confirmed');
      assert.equal(res.responsibilities[0].evidenceVerified, true);
      assert.equal(res.responsibilities[0].needsReview, false);

      // Only the invalid missingInformation item should be flagged Needs Review
      assert.equal(res.missingInformation[0].status, 'Missing');
      assert.equal(res.missingInformation[0].evidence, null);
      assert.equal(res.missingInformation[0].needsReview, true);
      assert.equal(res.summary.flaggedForReview, 1);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Overlap & Semantic Deduplication Test Suite ===\n');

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
