// Regression suite ensuring unresolved contradictions are NEVER promoted to Confirmed
// inside Structured Project Brief, Deliverables Checklist, or Generated Project Brief —
// even when both sides have valid verbatim source quotes!
//
// Usage (from server/):
//   node tests/testContradictionBriefWorkflow.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';
import {
  buildFinalBrief,
  formatFinalBriefForCopy,
} from '../../client/src/utils/buildFinalBrief.js';

const TEST_INPUT =
  'I need an e-commerce website for selling handmade products. The website should have a payment gateway, but customers should not be allowed to make online payments. I need both Android and iOS applications, but the project should be website-only. The budget is ₹50,000. I will provide product images. The project should be completed within 30 days.';

const tests = [
  {
    name: '1. Exact user input detects both contradictions, holds conflicting deliverables Pending, keeps unrelated facts Confirmed',
    async run() {
      const api = await analyzeWithAI(TEST_INPUT);
      const fe = normalizeApiAnalysis(api);
      const built = buildFinalBrief({
        analysis: fe,
        briefFields: fe.projectBriefFields,
        deliverables: fe.deliverablesChecklist,
        questions: fe.clarificationQuestions,
        questionAnswers: {},
      });

      // Both contradictions detected with exact verbatim quotes
      assert.equal(api.contradictions.length, 2);
      assert.equal(built.contradictions.length, 2);
      for (const c of api.contradictions) {
        assert.equal(c.evidenceAVerified, true);
        assert.equal(c.evidenceBVerified, true);
        assert.notEqual(c.evidenceA, c.evidenceB);
      }

      // Unrelated verified findings remain Confirmed
      assert.equal(fe.projectBriefFields.find((f) => f.id === 'bf-type')?.status, 'Confirmed');
      assert.equal(fe.projectBriefFields.find((f) => f.id === 'bf-budget')?.value, '₹50,000');
      assert.equal(fe.projectBriefFields.find((f) => f.id === 'bf-budget')?.status, 'Confirmed');
      assert.equal(fe.projectBriefFields.find((f) => f.id === 'bf-deadline')?.status, 'Confirmed');
      assert.equal(fe.projectBriefFields.find((f) => f.id === 'bf-responsibilities')?.status, 'Confirmed');

      // Confirmed deliverables include e-commerce website ONLY (NOT payment gateway or mobile apps!)
      const confDeliverableTitles = built.confirmedDeliverables.map((d) => d.title.toLowerCase());
      const pendDeliverableTitles = built.pendingDeliverables.map((d) => d.title.toLowerCase());
      assert.ok(confDeliverableTitles.some((t) => t.includes('e-commerce')));
      assert.ok(!confDeliverableTitles.some((t) => t.includes('payment')));
      assert.ok(!confDeliverableTitles.some((t) => t.includes('android') || t.includes('ios')));
      assert.ok(pendDeliverableTitles.some((t) => t.includes('payment')));
      assert.ok(pendDeliverableTitles.some((t) => t.includes('android') || t.includes('ios')));

      // Both clarification questions preserved
      const qTexts = fe.clarificationQuestions.map((q) => q.question.toLowerCase());
      assert.ok(qTexts.some((q) => q.includes('platform')));
      assert.ok(qTexts.some((q) => q.includes('checkout') && q.includes('payment')));

      // Copy text surfaces Conflicts Requiring Clarification cleanly
      const copied = formatFinalBriefForCopy(built);
      assert.ok(copied.includes('CONFLICTS REQUIRING CLARIFICATION'));
    },
  },
  {
    name: '2. Validator demotes conflicting Confirmed items even when Live Gemini returned valid quotes for both sides',
    run() {
      const api = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Primary Deliverable',
              statement: 'Build an e-commerce website for selling handmade products.',
              status: 'Confirmed',
              evidence: 'e-commerce website for selling handmade products',
            },
            {
              category: 'Payments',
              statement: 'Include a payment gateway.',
              status: 'Confirmed',
              evidence: 'The website should have a payment gateway',
            },
            {
              category: 'Payments',
              statement: 'Customers should not make online payments.',
              status: 'Confirmed',
              evidence: 'customers should not be allowed to make online payments',
            },
            {
              category: 'Platform / Technology',
              statement: 'Build Android and iOS applications.',
              status: 'Confirmed',
              evidence: 'I need both Android and iOS applications',
            },
            {
              category: 'Platform / Technology',
              statement: 'Project should be website-only.',
              status: 'Confirmed',
              evidence: 'the project should be website-only',
            },
            {
              category: 'Budget',
              statement: 'Stated budget: ₹50,000.',
              status: 'Confirmed',
              evidence: '₹50,000',
            },
          ],
          deliverablesChecklist: [
            {
              title: 'E-commerce website',
              status: 'Confirmed',
              note: 'Primary deliverable.',
              evidence: 'e-commerce website',
            },
            {
              title: 'Payment gateway implementation',
              status: 'Confirmed',
              note: 'Mistakenly marked confirmed by AI.',
              evidence: 'payment gateway',
            },
            {
              title: 'Android and iOS applications',
              status: 'Confirmed',
              note: 'Mistakenly marked confirmed by AI.',
              evidence: 'Android and iOS applications',
            },
          ],
          contradictions: [
            {
              topic: 'Conflicting payment requirement',
              description: 'Payment gateway vs no online payments.',
              evidenceA: 'The website should have a payment gateway',
              evidenceB: 'customers should not be allowed to make online payments',
            },
            {
              topic: 'Conflicting platform scope',
              description: 'Android/iOS apps vs website-only.',
              evidenceA: 'I need both Android and iOS applications',
              evidenceB: 'the project should be website-only',
            },
          ],
          clarificationQuestions: [
            { priority: 'High', relatedTopic: 'Payment', question: 'How should checkout and payment work?' },
            { priority: 'High', relatedTopic: 'Platform', question: 'Which platforms should be included?' },
          ],
        },
        TEST_INPUT
      );

      // E-commerce website + Budget stay Confirmed; all 4 conflicting statements demoted!
      const verifiedConf = api.confirmedRequirements.filter(
        (r) => r.status === 'Confirmed' && !r.needsReview && !r.conflictFlagged
      );
      assert.equal(verifiedConf.length, 2);
      assert.equal(api.summary.confirmed, 2);
      assert.equal(api.projectBrief.deliverables.length, 1);
      assert.equal(api.projectBrief.deliverables[0], 'E-commerce website');

      const fe = normalizeApiAnalysis(api);
      const built = buildFinalBrief({
        analysis: fe,
        briefFields: fe.projectBriefFields,
        deliverables: fe.deliverablesChecklist,
        questions: fe.clarificationQuestions,
        questionAnswers: {},
      });

      assert.equal(built.confirmedDeliverables.length, 1);
      assert.equal(built.pendingDeliverables.length, 2);
      assert.equal(built.counts.contradictions, 2);
      assert.equal(built.sections.find((s) => s.id === 'bf-budget')?.status, 'Confirmed');
      assert.equal(built.sections.find((s) => s.id === 'bf-type')?.status, 'Confirmed');
      assert.notEqual(built.sections.find((s) => s.id === 'bf-features')?.status, 'Confirmed');
      assert.notEqual(built.sections.find((s) => s.id === 'bf-platform')?.status, 'Confirmed');
    },
  },
  {
    name: '3. Generic fallback contradiction guard holds non-payment/non-platform conflicts (e.g. SSO login) out of Confirmed',
    run() {
      const src = 'Build an internal tool. Require SSO login. Do not include SSO login in v1.';
      const api = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Primary Deliverable',
              statement: 'Requested project: Internal tool.',
              status: 'Confirmed',
              evidence: 'internal tool',
            },
            {
              category: 'Authentication',
              statement: 'Require SSO login.',
              status: 'Confirmed',
              evidence: 'Require SSO login',
            },
          ],
          contradictions: [
            {
              topic: 'Conflicting SSO login requirement',
              description: 'SSO login is both required and excluded.',
              evidenceA: 'Require SSO login',
              evidenceB: 'Do not include SSO login in v1',
            },
          ],
        },
        src
      );

      assert.equal(api.summary.confirmed, 1);
      assert.equal(api.confirmedRequirements[1].status, 'Unclear');
      assert.equal(api.confirmedRequirements[1].conflictFlagged, true);
      assert.equal(api.confirmedRequirements[1].needsReview, true);
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Contradiction-to-Brief Workflow Suite ===\n');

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
