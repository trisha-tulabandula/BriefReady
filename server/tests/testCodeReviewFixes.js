// Comprehensive regression suite covering all six code review findings:
//   Fix 1: Page-count regex word-boundary bug (no false matches on "someone", "network", "height", "weight").
//   Fix 2: Conflicted items NEVER disappear from the structured brief regardless of category.
//   Fix 3: formatFinalBriefForCopy preserves Statement A / Statement B from sourceQuote* OR evidence*.
//   Fix 4: Standalone contradictions passed via contradictions[] remain visible without duplicating conflictFlagged items.
//   Fix 5: Generic primary deliverable protection across project types (SaaS, CRM, restaurant system, e-commerce)
//          without blindly matching generic nouns or hiding directly contradictory deliverables.
//   Fix 6: summary.unclear includes contradiction-demoted Confirmed items without double-counting (backend + frontend).
//
// Usage (from server/):
//   node tests/testCodeReviewFixes.js

import assert from 'node:assert/strict';
import { validateAndNormalizeAnalysis } from '../validators/resultValidator.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';
import {
  buildFinalBrief,
  formatFinalBriefForCopy,
} from '../../client/src/utils/buildFinalBrief.js';

const tests = [
  // --- FIX 1: Page-count regex word-boundary bug ---
  {
    name: 'Fix 1a: Matches legitimate page-count formats ("10 pages", "ten pages", "five-page website")',
    run() {
      const src =
        'Build a business site. We want a five-page website. Actually include 10 pages. Final note says ten pages.';
      const api = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              id: 'c1',
              category: 'Scope',
              statement: 'Build a five-page website.',
              status: 'Confirmed',
              evidence: 'five-page website',
            },
            {
              id: 'c2',
              category: 'Scope',
              statement: 'Include 10 pages.',
              status: 'Confirmed',
              evidence: '10 pages',
            },
            {
              id: 'c3',
              category: 'Scope',
              statement: 'Include ten pages.',
              status: 'Confirmed',
              evidence: 'ten pages',
            },
          ],
          contradictions: [
            {
              id: 'con1',
              topic: 'Conflicting page count',
              description: 'Request alternates between 5 and 10 pages.',
              evidenceA: 'five-page website',
              evidenceB: '10 pages',
            },
          ],
        },
        src
      );

      assert.equal(api.confirmedRequirements.length, 3);
      for (const req of api.confirmedRequirements) {
        assert.equal(req.status, 'Unclear', `Expected "${req.statement}" to be demoted`);
        assert.equal(req.conflictFlagged, true);
      }
      assert.equal(api.summary.confirmed, 0);
      assert.equal(api.summary.unclear, 3);
    },
  },
  {
    name: 'Fix 1b: Does NOT match "someone", "network", "height", or "weight" under page-count conflict',
    run() {
      const src =
        'Build a health tracker. Need 5 pages. Need 10 pages. Someone in our network tracks user height and weight.';
      const api = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              id: 'c1',
              category: 'Scope',
              statement: 'Build 5 pages.',
              status: 'Confirmed',
              evidence: 'Need 5 pages',
            },
            {
              id: 'c2',
              category: 'Scope',
              statement: 'Build 10 pages.',
              status: 'Confirmed',
              evidence: 'Need 10 pages',
            },
            {
              id: 'c3',
              category: 'Audience',
              statement: 'Someone in our network tracks user height and weight.',
              status: 'Confirmed',
              evidence: 'Someone in our network tracks user height and weight',
            },
          ],
          contradictions: [
            {
              id: 'con1',
              topic: 'Conflicting page count',
              description: '5 pages vs 10 pages.',
              evidenceA: 'Need 5 pages',
              evidenceB: 'Need 10 pages',
            },
          ],
        },
        src
      );

      const audience = api.confirmedRequirements.find((r) => r.id === 'c3');
      assert.equal(audience.status, 'Confirmed');
      assert.equal(audience.conflictFlagged, undefined);
      assert.equal(api.summary.confirmed, 1);
      assert.equal(api.summary.unclear, 2);
    },
  },

  // --- FIX 2: Conflicted items NEVER disappear from the structured brief ---
  {
    name: 'Fix 2: Conflicted items stay visible regardless of category (Auth/SSO, Payment, Scope, Custom) with zero duplicates',
    run() {
      const fe = normalizeApiAnalysis({
        confirmedRequirements: [
          {
            id: 'c-type',
            category: 'Primary Deliverable',
            statement: 'Requested project: Enterprise portal.',
            status: 'Confirmed',
            evidenceVerified: true,
            needsReview: false,
            unsupportedClaim: false,
            sourceQuote: 'Enterprise portal',
            evidence: 'Enterprise portal',
          },
          {
            id: 'c-auth',
            category: 'Authentication / SSO',
            statement: 'Require SSO login.',
            status: 'Unclear',
            conflictFlagged: true,
            conflictTopic: 'Conflicting SSO login requirement',
            needsReview: true,
            sourceQuote: 'Require SSO login',
            evidence: 'Require SSO login',
          },
          {
            id: 'c-pay',
            category: 'Payment',
            statement: 'Include Stripe gateway.',
            status: 'Unclear',
            conflictFlagged: true,
            conflictTopic: 'Conflicting payment requirement',
            needsReview: true,
            sourceQuote: 'Include Stripe gateway',
            evidence: 'Include Stripe gateway',
          },
          {
            id: 'c-scope',
            category: 'Website vs Mobile App Scope',
            statement: 'Build Android and iOS apps as well as website-only.',
            status: 'Unclear',
            conflictFlagged: true,
            conflictTopic: 'Conflicting platform scope',
            needsReview: true,
            sourceQuote: 'Android and iOS apps',
            evidence: 'Android and iOS apps',
          },
          {
            id: 'c-custom',
            category: 'Regional Governance Policy',
            statement: 'Store data strictly inside EU servers.',
            status: 'Unclear',
            conflictFlagged: true,
            conflictTopic: 'Conflicting data residency',
            needsReview: true,
            sourceQuote: 'Store data strictly inside EU servers',
            evidence: 'Store data strictly inside EU servers',
          },
        ],
        unclearRequirements: [],
        missingInformation: [],
        vagueWords: [],
        deliverablesChecklist: [],
        constraints: [],
        deadlines: [],
        responsibilities: [],
        contradictions: [
          {
            id: 'con-auth',
            topic: 'Conflicting SSO login requirement',
            description: 'SSO required vs excluded.',
            sourceQuoteA: 'Require SSO login',
            sourceQuoteB: 'No SSO in v1',
          },
        ],
      });

      const conflictField = fe.projectBriefFields.find((f) => f.id === 'bf-conflicts');
      assert.ok(conflictField, 'Expected bf-conflicts field in structured brief');
      assert.equal(conflictField.status, 'Unclear');
      assert.equal(conflictField.conflictFlagged, true);
      assert.equal(conflictField.needsReview, true);
      assert.equal(conflictField.items.length, 4, 'All 4 conflicted items must appear once each');

      const allBriefText = fe.projectBriefFields.map((f) => f.value).join('\n');
      for (const phrase of [
        'Require SSO login',
        'Include Stripe gateway',
        'Build Android and iOS apps',
        'Store data strictly inside EU servers',
      ]) {
        const occurrences = allBriefText.split(phrase).length - 1;
        assert.equal(occurrences, 1, `"${phrase}" must appear exactly once, saw ${occurrences}`);
      }

      // None of the conflicted items may appear as Confirmed anywhere
      for (const field of fe.projectBriefFields) {
        if (field.status === 'Confirmed') {
          assert.ok(!field.value.includes('Require SSO login'));
          assert.ok(!field.value.includes('Include Stripe gateway'));
          assert.ok(!field.value.includes('Store data strictly inside EU servers'));
        }
      }
    },
  },

  // --- FIX 3: Copy output uses sourceQuote* || evidence* ---
  {
    name: 'Fix 3: formatFinalBriefForCopy outputs Statement A/B for sourceQuote-only, evidence-only, and mixed contradictions',
    run() {
      const makeBrief = (contradictions) =>
        buildFinalBrief({
          analysis: {
            understandingSummary: 'Test summary',
            contradictions,
          },
          briefFields: [],
          deliverables: [],
          questions: [],
          questionAnswers: {},
        });

      const copiedSourceOnly = formatFinalBriefForCopy(
        makeBrief([
          {
            id: 'c1',
            topic: 'SourceQuote only',
            description: 'Both sides only have sourceQuote fields.',
            sourceQuoteA: 'Launch on 1 March',
            sourceQuoteB: 'Launch on 15 March',
          },
        ])
      );
      assert.ok(copiedSourceOnly.includes('Statement A: "Launch on 1 March"'));
      assert.ok(copiedSourceOnly.includes('Statement B: "Launch on 15 March"'));

      const copiedEvidenceOnly = formatFinalBriefForCopy(
        makeBrief([
          {
            id: 'c2',
            topic: 'Evidence only',
            description: 'Both sides only have evidence fields.',
            evidenceA: 'Budget is ₹20,000',
            evidenceB: 'Budget is ₹40,000',
          },
        ])
      );
      assert.ok(copiedEvidenceOnly.includes('Statement A: "Budget is ₹20,000"'));
      assert.ok(copiedEvidenceOnly.includes('Statement B: "Budget is ₹40,000"'));

      const copiedMixed = formatFinalBriefForCopy(
        makeBrief([
          {
            id: 'c3',
            topic: 'Mixed fields',
            description: 'Side A uses sourceQuoteA; side B uses evidenceB.',
            sourceQuoteA: 'Allow online payments',
            evidenceB: 'Cash on delivery only',
          },
        ])
      );
      assert.ok(copiedMixed.includes('Statement A: "Allow online payments"'));
      assert.ok(copiedMixed.includes('Statement B: "Cash on delivery only"'));
    },
  },

  // --- FIX 4: contradictions[] parameter safely surfaces standalone contradictions ---
  {
    name: 'Fix 4: Standalone contradiction in contradictions[] surfaces in bf-conflicts without duplicating covered conflicts',
    run() {
      const fe = normalizeApiAnalysis({
        confirmedRequirements: [
          {
            id: 'c-auth',
            category: 'Authentication / SSO',
            statement: 'Require SSO login.',
            status: 'Unclear',
            conflictFlagged: true,
            conflictTopic: 'Conflicting SSO login requirement',
            needsReview: true,
            sourceQuote: 'Require SSO login',
            evidence: 'Require SSO login',
          },
        ],
        unclearRequirements: [],
        missingInformation: [],
        vagueWords: [],
        deliverablesChecklist: [],
        constraints: [],
        deadlines: [],
        responsibilities: [],
        contradictions: [
          {
            id: 'con-covered',
            topic: 'Conflicting SSO login requirement',
            description: 'Already represented by c-auth.',
            sourceQuoteA: 'Require SSO login',
            sourceQuoteB: 'Do not include SSO',
          },
          {
            id: 'con-standalone',
            topic: 'Conflicting launch region',
            description: 'EU-only launch vs global launch.',
            sourceQuoteA: 'Launch in EU only',
            sourceQuoteB: 'Global launch on day one',
          },
        ],
      });

      const conflictField = fe.projectBriefFields.find((f) => f.id === 'bf-conflicts');
      assert.ok(conflictField);
      assert.equal(conflictField.items.length, 2, 'Expected 1 conflictFlagged + 1 standalone contradiction');
      assert.ok(conflictField.value.includes('Require SSO login'));
      assert.ok(conflictField.value.includes('Conflicting launch region'));
      assert.ok(conflictField.items[1].evidence.includes('Launch in EU only'));
      assert.ok(conflictField.items[1].evidence.includes('Global launch on day one'));
    },
  },

  // --- FIX 5: Generic primary deliverable protection ---
  {
    name: 'Fix 5a: Protects SaaS dashboard, CRM platform, restaurant management system, and e-commerce website from sub-feature conflicts',
    run() {
      const cases = [
        {
          src: 'Build a SaaS dashboard. Require SSO login. Do not include SSO login.',
          primary: 'SaaS dashboard',
          sub: 'SSO login',
          topic: 'Conflicting SSO login requirement',
          evA: 'Require SSO login',
          evB: 'Do not include SSO login',
        },
        {
          src: 'Build a CRM platform. Require payment gateway. No online payments allowed.',
          primary: 'CRM platform',
          sub: 'Payment gateway',
          topic: 'Conflicting payment requirement',
          evA: 'Require payment gateway',
          evB: 'No online payments allowed',
        },
        {
          src: 'Build a restaurant management system. Enable table booking. No table booking allowed.',
          primary: 'Restaurant management system',
          sub: 'Table booking',
          topic: 'Conflicting table booking requirement',
          evA: 'Enable table booking',
          evB: 'No table booking allowed',
        },
        {
          src: 'Build an e-commerce website. Include payment gateway. No online payments.',
          primary: 'E-commerce website',
          sub: 'Payment gateway',
          topic: 'Conflicting payment requirement',
          evA: 'Include payment gateway',
          evB: 'No online payments',
        },
      ];

      for (const tc of cases) {
        const api = validateAndNormalizeAnalysis(
          {
            confirmedRequirements: [
              {
                category: 'Primary Deliverable',
                statement: `Requested project: ${tc.primary}.`,
                status: 'Confirmed',
                evidence: tc.primary,
              },
              {
                category: 'Feature',
                statement: tc.sub,
                status: 'Confirmed',
                evidence: tc.evA,
              },
            ],
            deliverablesChecklist: [
              {
                title: tc.primary,
                status: 'Confirmed',
                note: 'Explicitly requested.',
                evidence: tc.primary,
              },
              {
                title: tc.sub,
                status: 'Confirmed',
                note: 'Sub-feature.',
                evidence: tc.evA,
              },
            ],
            contradictions: [
              {
                topic: tc.topic,
                description: `${tc.evA} vs ${tc.evB}`,
                evidenceA: tc.evA,
                evidenceB: tc.evB,
              },
            ],
          },
          tc.src
        );

        assert.equal(
          api.deliverablesChecklist[0].status,
          'Confirmed',
          `Primary deliverable "${tc.primary}" must stay Confirmed on sub-feature conflict`
        );
        assert.equal(
          api.deliverablesChecklist[1].status,
          'Unclear',
          `Conflicting sub-feature "${tc.sub}" must be demoted to Unclear`
        );
        assert.equal(api.deliverablesChecklist[1].conflictFlagged, true);
      }
    },
  },
  {
    name: 'Fix 5b: Normal non-conflicting primary deliverable stays Confirmed; directly contradictory deliverable is demoted',
    run() {
      // Non-conflicting
      const clean = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Primary Deliverable',
              statement: 'Requested project: Learning portal.',
              status: 'Confirmed',
              evidence: 'Learning portal',
            },
          ],
          deliverablesChecklist: [
            {
              title: 'Learning portal',
              status: 'Confirmed',
              isPrimary: true,
              role: 'primary-deliverable',
              note: 'Explicitly requested.',
              evidence: 'Learning portal',
            },
          ],
          contradictions: [],
        },
        'Build a Learning portal with courses.'
      );
      assert.equal(clean.deliverablesChecklist[0].status, 'Confirmed');
      assert.equal(clean.deliverablesChecklist[0].isPrimary, true);
      assert.equal(clean.deliverablesChecklist[0].role, 'primary-deliverable');

      // Directly contradictory primary deliverable (desktop app vs web-only portal)
      const conflicted = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              category: 'Primary Deliverable',
              statement: 'Requested project: Desktop application.',
              status: 'Confirmed',
              evidence: 'desktop application',
            },
          ],
          deliverablesChecklist: [
            {
              title: 'Desktop application',
              status: 'Confirmed',
              isPrimary: true,
              role: 'primary-deliverable',
              note: 'Explicitly requested.',
              evidence: 'desktop application',
            },
            {
              title: 'Website analytics module',
              status: 'Confirmed',
              note: 'Sub-feature mentioning website.',
              evidence: 'analytics module',
            },
          ],
          contradictions: [
            {
              topic: 'Conflicting deliverable format',
              description: 'Desktop application vs web-only portal.',
              evidenceA: 'desktop application',
              evidenceB: 'web-only portal',
            },
          ],
        },
        'Build a desktop application, but deliver as a web-only portal with an analytics module.'
      );
      assert.equal(conflicted.deliverablesChecklist[0].status, 'Unclear');
      assert.equal(conflicted.deliverablesChecklist[0].conflictFlagged, true);
      assert.equal(conflicted.deliverablesChecklist[1].status, 'Confirmed');
    },
  },

  // --- FIX 6: summary.unclear count after contradiction demotion ---
  {
    name: 'Fix 6: summary.unclear includes contradiction-demoted items without double-counting (backend + frontend parity)',
    run() {
      const src =
        'Build an online portal. Budget is ₹50,000. Require SSO login. Do not include SSO login. Use a modern look.';

      // Before contradiction (no demotion)
      const before = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              id: 'c1',
              category: 'Primary Deliverable',
              statement: 'Requested project: Online portal.',
              status: 'Confirmed',
              evidence: 'online portal',
            },
            {
              id: 'c2',
              category: 'Budget',
              statement: 'Stated budget: ₹50,000.',
              status: 'Confirmed',
              evidence: '₹50,000',
            },
            {
              id: 'c3',
              category: 'Authentication / SSO',
              statement: 'Require SSO login.',
              status: 'Confirmed',
              evidence: 'Require SSO login',
            },
          ],
          unclearRequirements: [
            {
              id: 'u1',
              category: 'Design Expectations',
              statement: 'Modern look is subjective.',
              status: 'Unclear',
              evidence: 'modern look',
            },
          ],
          contradictions: [],
        },
        src
      );
      assert.equal(before.summary.confirmed, 3);
      assert.equal(before.summary.unclear, 1);

      // After contradiction demotes c3
      const after = validateAndNormalizeAnalysis(
        {
          confirmedRequirements: [
            {
              id: 'c1',
              category: 'Primary Deliverable',
              statement: 'Requested project: Online portal.',
              status: 'Confirmed',
              evidence: 'online portal',
            },
            {
              id: 'c2',
              category: 'Budget',
              statement: 'Stated budget: ₹50,000.',
              status: 'Confirmed',
              evidence: '₹50,000',
            },
            {
              id: 'c3',
              category: 'Authentication / SSO',
              statement: 'Require SSO login.',
              status: 'Confirmed',
              evidence: 'Require SSO login',
            },
          ],
          unclearRequirements: [
            {
              id: 'u1',
              category: 'Design Expectations',
              statement: 'Modern look is subjective.',
              status: 'Unclear',
              evidence: 'modern look',
            },
          ],
          contradictions: [
            {
              id: 'con1',
              topic: 'Conflicting SSO login requirement',
              description: 'SSO required vs excluded.',
              evidenceA: 'Require SSO login',
              evidenceB: 'Do not include SSO login',
            },
          ],
        },
        src
      );
      assert.equal(after.summary.confirmed, 2);
      assert.equal(after.summary.confirmedTotal, 3);
      assert.equal(after.summary.unclear, 2, '1 original unclear + 1 demoted conflict = 2');

      const feAfter = normalizeApiAnalysis(after);
      assert.equal(feAfter.summary.confirmed, 2);
      assert.equal(feAfter.summary.unclear, 2, 'Frontend summary.unclear must match backend');

      // Duplicate ID guard: if an unclear item shares id "c3", do NOT double-count!
      const feDeduped = normalizeApiAnalysis({
        ...after,
        unclearRequirements: [
          ...after.unclearRequirements,
          { id: 'c3', category: 'Authentication / SSO', statement: 'Require SSO login.', status: 'Unclear' },
        ],
      });
      assert.equal(feDeduped.summary.unclear, 2, 'Shared id must never be double-counted');
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Six Code Review Fixes Suite ===\n');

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
