// End-to-end test suite for the "Build My Brief" workflow.
// Verifies:
//   1. Clicking Build My Brief with 0 questions answered still builds a complete brief.
//   2. Answering 1 question carries it into its mapped field WITHOUT auto-verifying it.
//   3. Answering ALL questions leaves 0 unanswered and loses 0 answers.
//   4. Editing an answer and rebuilding replaces old draft text cleanly (no duplicates).
//   5. Preserves original verification statuses, source evidence, and copy formatting.
//
// Usage (from server/):
//   node tests/testBuildFinalBrief.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';
import { normalizeApiAnalysis } from '../../client/src/utils/normalizeAnalysis.js';
import {
  buildFinalBrief,
  formatFinalBriefForCopy,
} from '../../client/src/utils/buildFinalBrief.js';

const SAMPLE =
  'I want to build a website for our college technical fest called TechNova 2027. Students should be able to view event details, register for events and receive registration confirmation emails. We expect approximately 500 participants. The website should be ready by 20 January 2027. Our college will provide the event details and posters.';

async function loadState() {
  const api = await analyzeWithAI(SAMPLE);
  const fe = normalizeApiAnalysis(api);
  return {
    analysis: fe,
    briefFields: fe.projectBriefFields.map((f) => ({ ...f, isEdited: false })),
    deliverables: fe.deliverablesChecklist.map((d) => ({ ...d, checked: d.status === 'Confirmed' })),
    questions: fe.clarificationQuestions,
  };
}

const tests = [
  {
    name: '1. Build My Brief with 0 questions answered generates full organized brief',
    async run() {
      const state = await loadState();
      const brief = buildFinalBrief({ ...state, questionAnswers: {} });

      assert.ok(brief.sections.length >= 8);
      assert.equal(brief.counts.answered, 0);
      assert.equal(brief.counts.unanswered, state.questions.length);
      assert.ok(brief.sections.some((s) => s.id === 'bf-deadline' && s.status === 'Confirmed'));
      assert.ok(brief.sections.some((s) => s.id === 'bf-scale' && s.status === 'Unclear'));
      assert.ok(brief.sections.some((s) => s.id === 'bf-budget' && s.status === 'Missing' && s.value === 'To be confirmed'));

      const copied = formatFinalBriefForCopy(brief);
      assert.ok(copied.includes('BRIEFREADY — FINAL PROJECT BRIEF'));
      assert.ok(copied.includes('STILL TO BE CONFIRMED (UNANSWERED QUESTIONS)'));
    },
  },
  {
    name: '2. Answering 1 question carries draft into target field WITHOUT auto-confirming status',
    async run() {
      const state = await loadState();
      const budgetQ = state.questions.find((q) => q.relatedTopic === 'Budget');
      assert.ok(budgetQ);

      const brief = buildFinalBrief({
        ...state,
        questionAnswers: {
          [budgetQ.id]: { selectedOptions: ['₹25,000–₹50,000'], customText: '' },
        },
      });

      assert.equal(brief.counts.answered, 1);
      assert.equal(brief.counts.unanswered, state.questions.length - 1);

      const budgetSec = brief.sections.find((s) => s.id === 'bf-budget');
      assert.equal(budgetSec.status, 'Missing'); // Must NOT auto-confirm!
      assert.equal(budgetSec.value, 'To be confirmed'); // Original value preserved!
      assert.equal(budgetSec.draftNotes.length, 1);
      assert.equal(budgetSec.draftNotes[0].summary, '₹25,000–₹50,000');
      assert.ok(budgetSec.draftNotes[0].status.toLowerCase().includes('pending'));
    },
  },
  {
    name: '3. Answering ALL questions leaves 0 unanswered and loses 0 answers',
    async run() {
      const state = await loadState();
      const allAnswers = {};
      state.questions.forEach((q, idx) => {
        allAnswers[q.id] = {
          selectedOptions: [`Draft choice ${idx + 1}`],
          customText: '',
        };
      });

      const brief = buildFinalBrief({ ...state, questionAnswers: allAnswers });
      assert.equal(brief.counts.answered, state.questions.length);
      assert.equal(brief.counts.unanswered, 0);

      const mappedCount = brief.sections.reduce((acc, s) => acc + s.draftNotes.length, 0);
      assert.equal(
        mappedCount + brief.unmatchedDraftAnswers.length,
        state.questions.length
      );
      // Original verified confirmed count unchanged
      const deadlineSec = brief.sections.find((s) => s.id === 'bf-deadline');
      assert.equal(deadlineSec.status, 'Confirmed');
    },
  },
  {
    name: '4. Editing an answer and rebuilding replaces previous draft cleanly (no stale duplicates)',
    async run() {
      const state = await loadState();
      const hostingQ = state.questions.find((q) => q.relatedTopic === 'Hosting');
      assert.ok(hostingQ);

      const first = buildFinalBrief({
        ...state,
        questionAnswers: {
          [hostingQ.id]: {
            selectedOptions: ['Both domain and hosting need to be arranged.'],
            customText: '',
          },
        },
      });
      const second = buildFinalBrief({
        ...state,
        questionAnswers: {
          [hostingQ.id]: {
            selectedOptions: ['Domain is available, but hosting is needed.'],
            customText: 'GoDaddy domain',
          },
        },
      });

      assert.equal(first.counts.answered, 1);
      assert.equal(second.counts.answered, 1);
      const copied = formatFinalBriefForCopy(second);
      assert.ok(copied.includes('Domain is available, but hosting is needed.'));
      assert.ok(copied.includes('GoDaddy domain'));
      assert.ok(!copied.includes('Both domain and hosting need to be arranged.'));
    },
  },
  {
    name: '5. Preserves original source evidence and throws clear error if analysis data missing',
    async run() {
      const state = await loadState();
      const brief = buildFinalBrief({ ...state, questionAnswers: {} });
      const deadlineSec = brief.sections.find((s) => s.id === 'bf-deadline');
      assert.ok(deadlineSec.evidence && deadlineSec.evidence.includes('20 January 2027'));

      assert.throws(() => buildFinalBrief({ analysis: null, briefFields: [] }));
    },
  },
];

let passed = 0;
let failed = 0;

console.log('=== BriefReady Build My Brief Test Suite ===\n');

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
