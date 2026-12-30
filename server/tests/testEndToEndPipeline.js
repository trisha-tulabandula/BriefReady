// End-to-end pipeline regression suite for BriefReady.
// Exercises:
//   validateAnalyzeRequest (Express middleware)
//     -> analyzeClientRequest (Controller)
//     -> analyzeWithAI (AI service + mockAnalyzer)
//     -> validateAndNormalizeAnalysis (resultValidator)
//     -> normalizeApiAnalysis (Frontend schema adapter!)
//
// Verifies that valid Confirmed findings are NEVER duplicated under Needs Review,
// semantic duplicates collapse cleanly, offsets & quotes remain intact across
// schema transformation, and genuine contradictions / invalid AI quotes still surface.
//
// Usage (from server/):
//   node tests/testEndToEndPipeline.js

import assert from 'node:assert/strict';
import { validateAnalyzeRequest } from '../validators/requestValidator.js';
import { analyzeClientRequest } from '../controllers/analyzeController.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';

async function runHttpPipeline(rawInput) {
  const req = { body: { clientRequest: rawInput } };
  let middlewareError = null;

  validateAnalyzeRequest(req, {}, (err) => {
    middlewareError = err || null;
  });

  if (middlewareError) throw middlewareError;

  let statusCode = null;
  let jsonBody = null;
  let controllerError = null;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      jsonBody = body;
      return this;
    },
  };

  await analyzeClientRequest(req, res, (err) => {
    controllerError = err || null;
  });

  if (controllerError) throw controllerError;
  assert.equal(statusCode, 200);
  assert.equal(jsonBody.success, true);

  return {
    apiData: jsonBody.data,
    frontendData: normalizeApiAnalysis(jsonBody.data),
  };
}

function assertNoConfirmedInNeedsReview(data, label) {
  const confirmedQuotes = new Set(
    data.confirmedRequirements
      .filter((i) => i.status === 'Confirmed' && i.evidenceVerified === true && !i.needsReview)
      .map((i) => (i.sourceQuote || i.evidence || '').toLowerCase().trim())
      .filter(Boolean)
  );

  for (const nr of data.needsReviewItems || []) {
    if (nr.type === 'contradiction') continue; // Contradictions compare TWO conflicting statements
    const nrQuote = (nr.sourceQuote || nr.evidence || '').toLowerCase().trim();
    assert.equal(
      confirmedQuotes.has(nrQuote),
      false,
      `[${label}] Verified Confirmed quote "${nrQuote}" must NOT appear in Needs Review.`
    );
  }
}

const tests = [
  {
    name: 'E2E: Portfolio brief keeps deadline & client text/images Confirmed with 0 Needs Review',
    async run() {
      const src =
        'Build a portfolio website with Home, About and Projects pages. Include a contact form. I will provide all text and images. The deadline is 15 February 2027.';
      const { apiData, frontendData } = await runHttpPipeline(`  ${src}\n  `);

      assertNoConfirmedInNeedsReview(apiData, 'portfolio');
      assert.equal(apiData.summary.flaggedForReview, 0);
      assert.equal(frontendData.summary.flaggedForReview, 0);
      assert.equal(apiData.needsReviewItems.length, 0);

      // Deadline stays Confirmed with exact source slice & valid offsets
      const dl = apiData.deadlines.find((d) => d.statedDate.includes('15 February 2027'));
      assert.ok(dl, 'Expected confirmed deadline.');
      assert.equal(dl.status, 'Confirmed');
      assert.equal(dl.evidenceVerified, true);
      assert.equal(dl.needsReview, false);
      assert.equal(apiData.originalRequest.slice(dl.startOffset, dl.endOffset), dl.sourceQuote);

      // Text and images responsibility stays Confirmed with exact source slice
      const resp = apiData.responsibilities.find((r) =>
        /text|images/i.test(`${r.label} ${r.detail}`)
      );
      assert.ok(resp, 'Expected confirmed content responsibility.');
      assert.equal(resp.status, 'Confirmed');
      assert.equal(resp.evidenceVerified, true);
      assert.equal(resp.needsReview, false);
      assert.equal(
        apiData.originalRequest.slice(resp.startOffset, resp.endOffset),
        resp.sourceQuote
      );

      // Editable brief preserves verified Confirmed deadline & responsibilities
      const briefDeadline = frontendData.projectBriefFields.find((f) => f.id === 'bf-deadline');
      const briefResp = frontendData.projectBriefFields.find((f) => f.id === 'bf-responsibilities');
      assert.equal(briefDeadline.status, 'Confirmed');
      assert.equal(briefResp.status, 'Confirmed');

      // Counts match final validated arrays
      assert.equal(
        frontendData.summary.confirmed,
        frontendData.confirmedRequirements.filter((i) => i.status === 'Confirmed' && i.evidenceVerified && !i.needsReview).length
      );
      assert.equal(frontendData.summary.unclear, frontendData.unclearRequirements.length);
      assert.equal(frontendData.summary.missing, frontendData.missingInformation.length);
      assert.equal(frontendData.summary.vagueWords, frontendData.vagueWords.length);
    },
  },
  {
    name: 'E2E: Multiple confirmed requirements in one sentence retain exact independent quotes & offsets',
    async run() {
      const src =
        'Build an e-commerce website with login, product listings, cart and checkout using Stripe by 10 March 2027.';
      const { apiData } = await runHttpPipeline(src);
      assertNoConfirmedInNeedsReview(apiData, 'multi-in-one');
      assert.equal(apiData.summary.flaggedForReview, 0);

      for (const item of apiData.confirmedRequirements) {
        assert.equal(item.evidenceVerified, true);
        assert.equal(item.needsReview, false);
        assert.equal(
          apiData.originalRequest.slice(item.startOffset, item.endOffset),
          item.sourceQuote
        );
      }
      assert.ok(apiData.confirmedRequirements.length >= 6);
    },
  },
  {
    name: 'Semantic dedupe merges Deadline/Project Deadline, Responsibility/Content Ownership, and Text & Images/Content & Assets',
    run() {
      const src = 'I will provide all text and images. The deadline is 15 February 2027.';
      const validated = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deadline',
              statement: 'The deadline is 15 February 2027.',
              status: 'Confirmed',
              evidence: 'The deadline is 15 February 2027.',
            },
            {
              category: 'Project Deadline',
              statement: 'Complete project by Feb 15, 2027.',
              status: 'Confirmed',
              evidence: 'The deadline is 15 February 2027',
            },
            {
              category: 'Responsibility',
              statement: 'Client will provide all text and images.',
              status: 'Confirmed',
              evidence: 'I will provide all text and images.',
            },
            {
              category: 'Content Ownership',
              statement: 'Client supplies content & assets (text and images).',
              status: 'Confirmed',
              evidence: 'I will provide all text and images.',
            },
          ],
          responsibilities: [
            {
              label: 'Text and Images',
              owner: 'Client',
              detail: 'Client will provide all text and images.',
              status: 'Confirmed',
              evidence: 'I will provide all text and images.',
            },
            {
              label: 'Content & Assets',
              owner: 'Client',
              detail: 'Client supplies text and images.',
              status: 'Confirmed',
              evidence: 'I will provide all text and images.',
            },
          ],
          deadlines: [
            {
              label: 'Deadline',
              statedDate: '15 February 2027',
              status: 'Confirmed',
              note: 'Explicit date.',
              evidence: 'The deadline is 15 February 2027.',
            },
            {
              label: 'Project Deadline',
              statedDate: 'Feb 15, 2027',
              status: 'Confirmed',
              note: 'Same target date.',
              evidence: 'The deadline is 15 February 2027.',
            },
          ],
        },
        src
      );

      assert.equal(validated.confirmedRequirements.length, 2);
      assert.equal(validated.responsibilities.length, 1);
      assert.equal(validated.deadlines.length, 1);
      assert.equal(validated.summary.flaggedForReview, 0);
    },
  },
  {
    name: 'Distinct client responsibilities (photographs vs copywriting) are NEVER merged',
    async run() {
      const src =
        'I need a website for my photography business. I will provide the photographs, but I am not sure who will write the website content.';
      const { apiData } = await runHttpPipeline(src);
      assert.equal(apiData.responsibilities.length, 2);
      assert.ok(apiData.responsibilities.some((r) => r.status === 'Confirmed'));
      assert.ok(apiData.responsibilities.some((r) => r.status === 'Unclear'));
      assertNoConfirmedInNeedsReview(apiData, 'distinct-resp');
    },
  },
  {
    name: 'Case, whitespace, trailing sentence-stop, and wrong offset NEVER demote valid Confirmed to Needs Review',
    run() {
      const src = "I will provide all text and images.\nThe   deadline is 15 February 2027.";
      const validated = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deadline',
              statement: 'The deadline is 15 February 2027.',
              status: 'Confirmed',
              evidence: '  the deadline is 15 february 2027  ',
              startOffset: 0,
              endOffset: 10,
            },
            {
              category: 'Responsibility',
              statement: 'Client provides text and images.',
              status: 'Confirmed',
              evidence: 'I will provide all text and images',
              startOffset: 99,
              endOffset: 150,
            },
          ],
        },
        src
      );

      const frontendData = normalizeApiAnalysis(validated);
      assert.equal(frontendData.summary.confirmed, 2);
      assert.equal(frontendData.summary.flaggedForReview, 0);
      assert.equal(validated.confirmedRequirements[0].offsetRecalculated, true);
      assert.equal(validated.confirmedRequirements[1].offsetRecalculated, true);
      assert.equal(validated.confirmedRequirements[0].evidenceVerified, true);
      assert.equal(validated.confirmedRequirements[1].evidenceVerified, true);
    },
  },
  {
    name: 'Confirmed deadline is NOT duplicated in Needs Review when echoed with a bad quote elsewhere',
    run() {
      const src = 'Build a portfolio website. The deadline is 15 February 2027.';
      const validated = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Deadline',
              statement: 'Deadline is 15 February 2027.',
              status: 'Confirmed',
              evidence: 'The deadline is 15 February 2027.',
            },
          ],
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '15 February 2027',
              status: 'Confirmed',
              note: 'Hallucinated phrasing for same date.',
              evidence: 'must launch on 15 Feb 2027 sharp',
            },
          ],
        },
        src
      );

      assert.equal(validated.summary.confirmed, 1);
      assert.equal(validated.summary.flaggedForReview, 0);
      assert.ok(
        validated.validationReport.technicalIssues.some(
          (i) => i.code === 'DUPLICATE_REVIEW_SUPPRESSED'
        )
      );
    },
  },
  {
    name: 'Schema adapter preserves sourceQuote, matchType, needsReviewItems, and smart question metadata',
    run() {
      const src = 'Build a landing page by 10 March 2027.';
      const validated = validateAndNormalizeAnalysis(
        {
          deadlines: [
            {
              label: 'Project Deadline',
              statedDate: '10 March 2027',
              status: 'Confirmed',
              note: 'Explicit deadline.',
              evidence: 'BY 10 march 2027',
            },
          ],
          clarificationQuestions: [
            {
              priority: 'High',
              relatedTopic: 'Budget',
              question: 'What is your expected budget?',
              selectionType: 'single',
              suggestedOptions: ['Under $1,000', '$1,000–$3,000'],
              allowOther: true,
            },
          ],
        },
        src
      );

      const frontendData = normalizeApiAnalysis(validated);
      assert.equal(frontendData.deadlines[0].sourceQuote, 'by 10 March 2027');
      assert.equal(frontendData.deadlines[0].matchType, 'case-insensitive');
      assert.equal(frontendData.clarificationQuestions[0].selectionType, 'single');
      assert.deepEqual(frontendData.clarificationQuestions[0].suggestedOptions, [
        'Under $1,000',
        '$1,000–$3,000',
      ]);
      assert.equal(frontendData.clarificationQuestions[0].allowOther, true);
    },
  },
  {
    name: 'Genuine contradictions and fabricated AI evidence still surface in Needs Review',
    run() {
      const src = 'Launch by January 10, but final delivery is January 20.';
      const validated = validateAndNormalizeAnalysis(
        {
          contradictions: [
            {
              topic: 'Conflicting deadlines',
              description: 'January 10 vs January 20.',
              evidenceA: 'Launch by January 10',
              evidenceB: 'final delivery is January 20',
            },
          ],
          confirmedRequirements: [
            {
              category: 'Feature',
              statement: 'Include mobile app.',
              status: 'Confirmed',
              evidence: 'build an iOS and Android app',
            },
          ],
        },
        src
      );

      assert.equal(validated.validationReport.projectConflictsCount, 1);
      assert.equal(validated.validationReport.unsupportedFindingsCount, 1);
      assert.equal(validated.summary.flaggedForReview, 2);
      assert.equal(validated.summary.confirmed, 0);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady End-to-End Pipeline Regression Suite ===\n');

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
