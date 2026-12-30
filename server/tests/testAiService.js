// Standalone test runner for the BriefReady AI service.
// Tests all 5 required acceptance scenarios plus additional realistic requests.
//
// Usage (from server/):
//   node tests/testAiService.js
//
// Set AI_MODE=live and LLM_API_KEY in server/.env to test live Gemini calls.
// Default AI_MODE=mock runs offline with deterministic, input-aware analysis.

import assert from 'node:assert/strict';
import { env } from '../config/env.js';
import { analyzeWithAI } from '../services/aiService.js';

const TEST_CASES = [
  {
    name: 'Test 1 — Photography website',
    text: 'I need a modern website for my photography business. It should have Home, About, Gallery and Contact pages. I want it completed as soon as possible. I have not decided my budget yet. I will provide the photographs, but I am not sure who will write the website content.',
    verify(result) {
      const joinedConfirmed = result.confirmedRequirements
        .map((r) => r.statement)
        .join(' ')
        .toLowerCase();
      assert.ok(
        !joinedConfirmed.includes('product launch'),
        'Must not contain unrelated product launch requirements.'
      );
      assert.ok(
        joinedConfirmed.includes('home') &&
          joinedConfirmed.includes('about') &&
          joinedConfirmed.includes('gallery') &&
          joinedConfirmed.includes('contact'),
        'Should identify all four requested pages.'
      );
      assert.equal(result.projectBrief.budget, 'To be confirmed');
      const vague = result.vagueWords.map((v) => v.phrase.toLowerCase());
      assert.ok(vague.includes('modern'), 'Should flag "modern" as vague.');
      assert.ok(
        vague.includes('as soon as possible'),
        'Should flag "as soon as possible" as vague.'
      );
      const contentResp = result.responsibilities.find((r) =>
        r.label.toLowerCase().includes('content')
      );
      assert.equal(contentResp?.status, 'Unclear');
    },
  },
  {
    name: 'Test 2 — Minimal request',
    text: 'I need a website.',
    verify(result) {
      assert.ok(result.confirmedRequirements.length >= 1);
      assert.equal(result.projectBrief.budget, 'To be confirmed');
      assert.deepEqual(result.projectBrief.deadlines, ['To be confirmed']);
      assert.ok(result.missingInformation.length >= 3);
    },
  },
  {
    name: 'Test 3 — Clear request',
    text: 'Build a portfolio website with Home, About and Projects pages. Include a contact form. I will provide all text and images. The deadline is 15 February 2027.',
    verify(result) {
      const joined = result.confirmedRequirements
        .map((r) => r.statement)
        .join(' ')
        .toLowerCase();
      assert.ok(joined.includes('home') && joined.includes('about') && joined.includes('projects'));
      assert.ok(joined.includes('contact form'));
      assert.ok(result.deadlines.some((d) => d.status === 'Confirmed' && d.statedDate.includes('15 February 2027')));
      assert.ok(result.responsibilities.some((r) => r.status === 'Confirmed' && r.owner === 'Client'));
      assert.equal(result.projectBrief.budget, 'To be confirmed');
    },
  },
  {
    name: 'Test 4 — Contradictory request',
    text: 'Build a five-page website. Keep the website limited to three pages. The deadline is 20 February 2027.',
    verify(result) {
      assert.ok(
        result.contradictions.length >= 1,
        'Must detect the five-page vs three-page contradiction.'
      );
      assert.equal(result.contradictions[0].preservedForClarification, true);
      assert.equal(result.contradictions[0].evidenceAVerified, true);
      assert.equal(result.contradictions[0].evidenceBVerified, true);
    },
  },
  {
    name: 'Test 5 — E-commerce request',
    text: 'Build an online store with product listings, shopping cart and checkout. Complete it by 10 March 2027.',
    verify(result) {
      const joined = result.confirmedRequirements
        .map((r) => r.statement)
        .join(' ')
        .toLowerCase();
      assert.ok(joined.includes('product listings'));
      assert.ok(joined.includes('shopping cart'));
      assert.ok(joined.includes('checkout'));
      assert.ok(
        result.deadlines.some(
          (d) => d.status === 'Confirmed' && d.statedDate.includes('10 March 2027')
        )
      );
      assert.ok(
        result.missingInformation.some((m) =>
          m.category.toLowerCase().includes('payment')
        ),
        'Missing payment details should be flagged.'
      );
    },
  },
];

function checkRequiredKeys(result) {
  const requiredKeys = [
    'projectBrief',
    'confirmedRequirements',
    'unclearRequirements',
    'missingInformation',
    'vagueWords',
    'deliverablesChecklist',
    'constraints',
    'deadlines',
    'responsibilities',
    'contradictions',
    'clarificationQuestions',
    'validationReport',
  ];

  return requiredKeys.filter((key) => !(key in result));
}

async function runTests() {
  console.log('=== BriefReady AI Service Test Runner ===');
  console.log(`AI_MODE: ${env.aiMode} | Provider: ${env.llmProvider} | Model: ${env.llmModel}`);
  console.log('');

  let hasFailures = false;
  const signatures = new Set();

  for (const sample of TEST_CASES) {
    console.log(`--- ${sample.name} ---`);
    try {
      const result = await analyzeWithAI(sample.text);
      const missingKeys = checkRequiredKeys(result);

      if (missingKeys.length > 0) {
        throw new Error(`Missing keys: ${missingKeys.join(', ')}`);
      }

      if (result.missingInformation.some((item) => item.evidence !== null)) {
        throw new Error('One or more Missing items unexpectedly contained evidence.');
      }

      sample.verify(result);

      const signature = `${result.summary.confirmed}-${result.summary.unclear}-${result.summary.missing}-${result.summary.vagueWords}-${result.summary.contradictions}`;
      signatures.add(signature);

      console.log(
        `  Counts -> Confirmed: ${result.summary.confirmed}, Unclear: ${result.summary.unclear}, Missing: ${result.summary.missing}, Vague: ${result.summary.vagueWords}, Contradictions: ${result.summary.contradictions}, Questions: ${result.summary.clarificationQuestions}, NeedsReview: ${result.summary.flaggedForReview}`
      );
      console.log(
        `  Brief Budget: "${result.projectBrief.budget}" | Deadlines: ${result.projectBrief.deadlines.join(' | ')}`
      );
      console.log('  PASS');
    } catch (error) {
      hasFailures = true;
      console.error(`  FAIL: ${error.code || 'ERROR'} — ${error.message}`);
    }
    console.log('');
  }

  if (signatures.size < 3) {
    hasFailures = true;
    console.error(
      `FAIL: Test cases produced insufficient variation (${signatures.size} unique count signature(s)).`
    );
  }

  if (hasFailures) {
    console.error('One or more AI service tests failed.');
    process.exit(1);
  }

  console.log(`All ${TEST_CASES.length} sample client requests passed with ${signatures.size} distinct result profiles.`);
}

runTests();
