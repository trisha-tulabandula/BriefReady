// Comprehensive 22-request multi-domain test suite for the dynamic BriefReady engine.
// Covers: Input A–D from spec, websites, mobile apps, AI/ML, automation, graphic design,
// APIs, dashboards, internal tools, and contradictory inputs.
//
// Usage (from server/):
//   node tests/testDynamicEngine20.js

import assert from 'node:assert/strict';
import { analyzeWithAI } from '../services/aiService.js';

function assertIntegrity(result, source) {
  const quoteItems = [
    ...result.confirmedRequirements,
    ...result.unclearRequirements,
    ...result.vagueWords,
    ...result.deliverablesChecklist.filter((d) => d.evidence),
    ...result.deadlines.filter((d) => d.evidence),
    ...result.constraints.filter((c) => c.evidence),
    ...result.responsibilities.filter((r) => r.evidence),
  ];

  for (const item of quoteItems) {
    assert.equal(
      source.includes(item.evidence),
      true,
      `Quote mismatch: "${item.evidence}" not found verbatim in "${source}"`
    );
    assert.equal(item.evidenceVerified, true);
  }

  for (const m of result.missingInformation) {
    assert.equal(m.status, 'Missing');
    assert.equal(m.evidence, null);
    assert.equal(m.value, 'To be confirmed');
  }

  for (const c of result.contradictions) {
    assert.notEqual(
      c.evidenceA,
      c.evidenceB,
      `Contradiction quotes must be distinct clauses for "${c.topic}".`
    );
    assert.equal(source.includes(c.evidenceA), true);
    assert.equal(source.includes(c.evidenceB), true);
  }

  assert.equal(result.summary.unclear, result.unclearRequirements.length);
  assert.equal(result.summary.missing, result.missingInformation.length);
  assert.equal(result.summary.vagueWords, result.vagueWords.length);
  assert.equal(result.summary.contradictions, result.contradictions.length);
}

const REQUESTS = [
  {
    name: '1. Input A — Minimal website',
    text: 'I need a website.',
    check(r) {
      assert.equal(r.confirmedRequirements.length, 1);
      assert.equal(r.summary.unclear, 0);
      assert.equal(r.summary.vagueWords, 0);
      assert.equal(r.summary.contradictions, 0);
      const cats = r.missingInformation.map((m) => m.category);
      assert.ok(cats.includes('Website Purpose'));
      assert.ok(cats.includes('Website Type'));
      assert.ok(cats.includes('Required Pages & Features'));
    },
  },
  {
    name: '2. Input B — E-commerce with explicit budget & timeline',
    text: 'I need an e-commerce website with login, product listings, cart and online payment. Complete it within two months. My budget is ₹50,000.',
    check(r) {
      const conf = r.confirmedRequirements.map((x) => x.statement.toLowerCase()).join(' ');
      assert.ok(conf.includes('e-commerce'));
      assert.ok(conf.includes('login'));
      assert.ok(conf.includes('product listings'));
      assert.ok(conf.includes('cart'));
      assert.ok(conf.includes('payment'));
      assert.ok(conf.includes('two months'));
      assert.ok(conf.includes('₹50,000'));
      assert.equal(r.summary.vagueWords, 0);
      assert.equal(r.summary.contradictions, 0);
      assert.ok(!r.missingInformation.some((m) => m.category === 'Budget'));
      assert.ok(!r.missingInformation.some((m) => m.category === 'Timeline / Deadline'));
    },
  },
  {
    name: '3. Input C — Modern & attractive bakery website',
    text: 'I need a modern and attractive website for my bakery.',
    check(r) {
      assert.ok(r.confirmedRequirements.some((x) => x.statement.toLowerCase().includes('bakery')));
      assert.equal(r.summary.unclear, 0);
      const vagues = r.vagueWords.map((v) => v.phrase.toLowerCase());
      assert.ok(vagues.includes('modern') && vagues.includes('attractive'));
      const missingCats = r.missingInformation.map((m) => m.category);
      assert.ok(missingCats.includes('Menu Requirements'));
      assert.ok(missingCats.includes('Online Ordering / Pickup'));
      assert.equal(r.summary.contradictions, 0);
    },
  },
  {
    name: '4. Input D — Same-sentence conflicting deadlines',
    text: 'I need a website completed by January 10, but the final delivery should be January 20.',
    check(r) {
      assert.equal(r.contradictions.length, 1);
      assert.equal(r.contradictions[0].topic, 'Conflicting deadlines');
      assert.equal(r.contradictions[0].evidenceAVerified, true);
      assert.equal(r.contradictions[0].evidenceBVerified, true);
    },
  },
  {
    name: '5. Photography website',
    text: 'I need a modern website for my photography business. It should have Home, About, Gallery and Contact pages. I want it completed as soon as possible. I will provide the photographs, but I am not sure who will write the website content.',
    check(r) {
      assert.ok(r.confirmedRequirements.some((x) => x.category === 'Pages'));
      assert.ok(r.vagueWords.some((v) => v.phrase.toLowerCase() === 'modern'));
      assert.ok(r.vagueWords.some((v) => v.phrase.toLowerCase() === 'as soon as possible'));
    },
  },
  {
    name: '6. Portfolio website (clear deadline & ownership)',
    text: 'Build a portfolio website with Home, About and Projects pages. Include a contact form. I will provide all text and images. The deadline is 15 February 2027.',
    check(r) {
      assert.equal(r.summary.contradictions, 0);
      assert.ok(r.deadlines.some((d) => d.status === 'Confirmed'));
    },
  },
  {
    name: '7. Restaurant website with menu',
    text: 'We want a restaurant website with an online menu and table booking calendar. Budget is $3,000.',
    check(r) {
      assert.ok(r.confirmedRequirements.some((x) => x.statement.toLowerCase().includes('menu')));
      assert.ok(!r.missingInformation.some((m) => m.category === 'Menu Requirements'));
      assert.ok(!r.missingInformation.some((m) => m.category === 'Budget'));
    },
  },
  {
    name: '8. Blog website with approximate timeline',
    text: 'Need a blog website with SEO setup and newsletter signup. Finish by next month.',
    check(r) {
      assert.ok(r.deadlines.some((d) => d.status === 'Unclear'));
      assert.ok(!r.missingInformation.some((m) => m.category === 'Timeline / Deadline'));
    },
  },
  {
    name: '9. Mobile app — fitness tracker',
    text: 'Build an iOS and Android fitness mobile app with workout tracking and calorie logging. Need push notifications.',
    check(r) {
      assert.ok(r.missingInformation.some((m) => m.category === 'Store Publishing Ownership'));
      assert.ok(r.confirmedRequirements.some((x) => x.statement.toLowerCase().includes('workout')));
    },
  },
  {
    name: '10. Mobile app — conflicting budget',
    text: 'Build an Android app with booking calendar. Budget is $2,000. Maximum budget allowed is $5,000.',
    check(r) {
      assert.equal(r.contradictions.length, 1);
      assert.ok(r.contradictions[0].topic.toLowerCase().includes('budget'));
    },
  },
  {
    name: '11. AI project — document RAG chatbot',
    text: 'Build an AI chatbot that can answer questions from uploaded PDF documents using OpenAI.',
    check(r) {
      assert.ok(r.missingInformation.some((m) => m.category === 'Success Criteria / Accuracy'));
      assert.ok(r.confirmedRequirements.some((x) => x.statement.includes('OpenAI')));
    },
  },
  {
    name: '12. AI project — sentiment analysis',
    text: 'Create a sentiment analysis tool trained on our customer reviews using Python and FastAPI.',
    check(r) {
      assert.ok(!r.missingInformation.some((m) => m.category === 'Data Source & Volume'));
      assert.ok(r.confirmedRequirements.some((x) => x.statement.includes('Python')));
    },
  },
  {
    name: '13. Automation — Zapier CRM sync',
    text: 'We need workflow automation using Zapier to sync leads with HubSpot and send follow-up emails automatically.',
    check(r) {
      assert.ok(!r.missingInformation.some((m) => m.category === 'Connected Tools & Apps'));
      assert.ok(r.missingInformation.some((m) => m.category === 'Trigger Rules & Error Handling'));
    },
  },
  {
    name: '14. Automation — generic request',
    text: 'Automate our weekly invoicing workflow and send Slack alerts.',
    check(r) {
      assert.ok(r.confirmedRequirements.length >= 1);
    },
  },
  {
    name: '15. Graphic design — logo & brand identity',
    text: 'Need a logo design and brand identity kit for my coffee shop. Creative and eye-catching style.',
    check(r) {
      assert.ok(r.missingInformation.some((m) => m.category === 'Deliverable Formats & Dimensions'));
      assert.ok(r.vagueWords.some((v) => v.phrase.toLowerCase() === 'creative'));
      assert.ok(r.vagueWords.some((v) => v.phrase.toLowerCase() === 'eye-catching'));
    },
  },
  {
    name: '16. Graphic design — social media templates with formats',
    text: 'Design social media templates in Figma and deliver PNG and SVG files for Instagram. Budget is ₹15,000.',
    check(r) {
      assert.ok(!r.missingInformation.some((m) => m.category === 'Deliverable Formats & Dimensions'));
      assert.ok(!r.missingInformation.some((m) => m.category === 'Budget'));
    },
  },
  {
    name: '17. Backend REST API',
    text: 'Build a REST API using Node.js, Express, and PostgreSQL with JWT authentication and CRUD endpoints.',
    check(r) {
      assert.ok(r.confirmedRequirements.length >= 5);
    },
  },
  {
    name: '18. Incomplete technical integration request',
    text: 'Build a web app that must integrate with our existing system and use a suitable backend.',
    check(r) {
      assert.ok(r.unclearRequirements.filter((u) => u.category === 'Technical Requirement').length >= 2);
    },
  },
  {
    name: '19. Conflicting page counts',
    text: 'Build a five-page website. Keep the website limited to three pages. The deadline is 20 February 2027.',
    check(r) {
      assert.equal(r.contradictions.length, 1);
      assert.ok(r.contradictions[0].topic.toLowerCase().includes('page count'));
    },
  },
  {
    name: '20. Internal operations dashboard',
    text: 'Our operations team needs an internal tool to track vendor invoices and approval statuses with CSV export and role-based login.',
    check(r) {
      assert.ok(r.confirmedRequirements.some((x) => x.statement.toLowerCase().includes('csv')));
    },
  },
  {
    name: '21. Affordable & vague landing page',
    text: 'Build a landing page with a few pages and a suitable design. Make it affordable.',
    check(r) {
      assert.ok(r.unclearRequirements.some((u) => u.category === 'Budget'));
      assert.ok(!r.missingInformation.some((m) => m.category === 'Budget'));
    },
  },
  {
    name: '22. Fully specified portfolio brief',
    text: 'Build a portfolio website for B2B clients with Home, About and Contact pages. Include a contact form using Webflow. Hosting stays on our existing Webflow account. Budget is $4,000. Deadline is 20 June 2027. I will provide all text and images. Two rounds of design revisions are included, and Alex has final sign-off.',
    check(r) {
      assert.equal(r.missingInformation.length, 0);
      assert.equal(r.summary.contradictions, 0);
      assert.equal(r.summary.flaggedForReview, 0);
    },
  },
];

async function run() {
  console.log('=== BriefReady 22-Request Dynamic Engine Test Suite ===\n');
  let passed = 0;
  let failed = 0;
  const missingProfiles = new Set();

  for (const scenario of REQUESTS) {
    try {
      const result = await analyzeWithAI(scenario.text);
      assertIntegrity(result, scenario.text);
      scenario.check(result);

      missingProfiles.add(
        result.missingInformation.map((m) => m.category).sort().join('|')
      );
      passed += 1;
      console.log(
        `PASS: ${scenario.name}  [C:${result.summary.confirmed} U:${result.summary.unclear} M:${result.summary.missing} V:${result.summary.vagueWords} X:${result.summary.contradictions}]`
      );
    } catch (error) {
      failed += 1;
      console.error(`FAIL: ${scenario.name}`);
      console.error(`      ${error.message}`);
    }
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed (total ${REQUESTS.length})`);
  console.log(`Distinct Missing-information profiles: ${missingProfiles.size}`);

  if (failed > 0 || missingProfiles.size < 6) {
    process.exit(1);
  }
}

run();
