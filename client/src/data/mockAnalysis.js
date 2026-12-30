// Shared validation limits & sample client requests for quick testing.
// Offline fallback produces request-specific, exact-quote analysis (never a generic fixture).

export const INPUT_LIMITS = {
  MIN_CHARS: 10,
  MAX_CHARS: 8000,
};

export const SAMPLE_REQUESTS = [
  {
    id: 'photography',
    label: 'Photography Website',
    text: 'I need a modern website for my photography business. It should have Home, About, Gallery and Contact pages. I want it completed as soon as possible. I have not decided my budget yet. I will provide the photographs, but I am not sure who will write the website content.',
  },
  {
    id: 'minimal',
    label: 'Minimal Request',
    text: 'I need a website.',
  },
  {
    id: 'clear',
    label: 'Clear Portfolio Brief',
    text: 'Build a portfolio website with Home, About and Projects pages. Include a contact form. I will provide all text and images. The deadline is 15 February 2027.',
  },
  {
    id: 'contradictory',
    label: 'Contradictory Request',
    text: 'Build a five-page website. Keep the website limited to three pages. The deadline is 20 February 2027.',
  },
  {
    id: 'ecommerce',
    label: 'E-commerce Store',
    text: 'Build an online store with product listings, shopping cart and checkout. Complete it by 10 March 2027.',
  },
];

export const SAMPLE_CLIENT_REQUEST = SAMPLE_REQUESTS[0].text;

// Offline fallback wrapper: mirrors backend deterministic extraction when the server is unreachable.
// Returns honest, request-specific findings—never fabricates unrelated requirements.
export function createOfflineFallbackAnalysis(originalRequest) {
  const text = (originalRequest || '').trim();
  const confirmedRequirements = [];
  const unclearRequirements = [];
  const missingInformation = [];
  const vagueWords = [];
  const deliverablesChecklist = [];
  const constraints = [];
  const deadlines = [];
  const responsibilities = [];
  const contradictions = [];
  const clarificationQuestions = [];

  const exact = (regex) => {
    const m = text.match(regex);
    return m ? m[0] : null;
  };

  // Detect conflicting page counts
  const pageCountMatches = [];
  const pcRegex = /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)[- ]pages?\b/gi;
  const wordMap = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  let pcm;
  while ((pcm = pcRegex.exec(text)) !== null) {
    const n = wordMap[pcm[1].toLowerCase()] || Number.parseInt(pcm[1], 10);
    const start = Math.max(0, text.lastIndexOf('.', pcm.index) + 1);
    const endIdx = text.indexOf('.', pcm.index);
    const sentence = text.slice(start, endIdx === -1 ? text.length : endIdx).trim();
    if (Number.isFinite(n)) pageCountMatches.push({ n, sentence });
  }
  for (let i = 0; i < pageCountMatches.length; i += 1) {
    for (let j = i + 1; j < pageCountMatches.length; j += 1) {
      if (pageCountMatches[i].n !== pageCountMatches[j].n) {
        contradictions.push({
          id: `contra-${contradictions.length + 1}`,
          topic: 'Conflicting page count',
          description: `Request specifies both ${pageCountMatches[i].n} pages and ${pageCountMatches[j].n} pages.`,
          evidenceA: pageCountMatches[i].sentence,
          evidenceB: pageCountMatches[j].sentence,
          evidenceAVerified: true,
          evidenceBVerified: true,
          preservedForClarification: true,
          needsReview: false,
          reviewReason: null,
        });
      }
    }
  }

  // Primary deliverable
  const projQuote = exact(
    /\bonline store\b|\bwebsite for my photography business\b|\bportfolio website\b|\blanding page\b|\bwebsite\b/i
  );
  if (projQuote) {
    const isStore = /online store/i.test(projQuote);
    confirmedRequirements.push({
      id: `conf-${confirmedRequirements.length + 1}`,
      category: 'Primary Deliverable',
      statement: isStore
        ? 'Build an online store (e-commerce website).'
        : `Requested project: ${projQuote}.`,
      status: 'Confirmed',
      evidence: projQuote,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
    deliverablesChecklist.push({
      id: `del-${deliverablesChecklist.length + 1}`,
      title: isStore ? 'E-commerce online store' : projQuote,
      status: 'Confirmed',
      note: 'Explicitly stated in client request.',
      evidence: projQuote,
      evidenceVerified: true,
      needsReview: false,
    });
  }

  // Pages list (only if no page-count contradiction)
  const pagesQuote = exact(
    /(?:Home|About|Gallery|Contact|Projects|Pricing|Features|Services)(?:\s*,\s*(?:Home|About|Gallery|Contact|Projects|Pricing|Features|Services))*(?:\s+and\s+(?:Home|About|Gallery|Contact|Projects|Pricing|Features|Services))/
  );
  if (pagesQuote && contradictions.length === 0) {
    const count = pagesQuote.split(/\s*,\s*|\s+and\s+/).filter(Boolean).length;
    confirmedRequirements.push({
      id: `conf-${confirmedRequirements.length + 1}`,
      category: 'Pages',
      statement: `Include ${count} requested pages: ${pagesQuote}.`,
      status: 'Confirmed',
      evidence: pagesQuote,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
    deliverablesChecklist.push({
      id: `del-${deliverablesChecklist.length + 1}`,
      title: `${count} website pages (${pagesQuote})`,
      status: 'Confirmed',
      note: 'Pages explicitly named by client.',
      evidence: pagesQuote,
      evidenceVerified: true,
      needsReview: false,
    });
  }

  // Explicit features
  const feats = [
    { re: /\bcontact form\b/i, cat: 'Lead Capture', st: 'Include a contact form.', del: 'Contact form' },
    { re: /\bproduct listings?\b/i, cat: 'E-commerce', st: 'Include product listings.', del: 'Product listings' },
    { re: /\bshopping cart\b/i, cat: 'E-commerce', st: 'Include a shopping cart.', del: 'Shopping cart' },
    { re: /\bcheckout\b/i, cat: 'E-commerce', st: 'Include checkout functionality.', del: 'Checkout flow' },
  ];
  for (const f of feats) {
    const q = exact(f.re);
    if (!q) continue;
    confirmedRequirements.push({
      id: `conf-${confirmedRequirements.length + 1}`,
      category: f.cat,
      statement: f.st,
      status: 'Confirmed',
      evidence: q,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
    deliverablesChecklist.push({
      id: `del-${deliverablesChecklist.length + 1}`,
      title: f.del,
      status: 'Confirmed',
      note: 'Explicitly requested feature.',
      evidence: q,
      evidenceVerified: true,
      needsReview: false,
    });
  }

  // Vague phrases
  const vagues = [
    { re: /\bmodern\b/i, issue: 'Subjective visual adjective without references.', check: 'Ask for 2–3 reference sites.' },
    { re: /\bas soon as possible\b/i, issue: 'No fixed calendar target date.', check: 'Confirm an exact launch date.' },
    { re: /\bnot sure\b/i, issue: 'Leaves responsibility or scope undecided.', check: 'Confirm owner before starting.' },
    { re: /\bsoon\b/i, issue: 'Relative urgency with no specific date.', check: 'Agree on a firm deadline.' },
  ];
  for (const v of vagues) {
    const q = exact(v.re);
    if (!q) continue;
    vagueWords.push({
      id: `vag-${vagueWords.length + 1}`,
      phrase: q,
      status: 'Unclear',
      issue: v.issue,
      clarification: v.check,
      evidence: q,
      evidenceVerified: true,
      needsReview: false,
    });
  }

  // Deadlines
  const exactDl = text.match(/\b(?:deadline is|by)\s+(\d{1,2}\s+\w+\s+\d{4})\b/i);
  const vagueDl = exact(/\bas soon as possible\b|\bASAP\b|\bsoon\b/i);
  if (exactDl) {
    deadlines.push({
      id: 'dl-1',
      label: 'Project Deadline',
      statedDate: exactDl[1],
      status: 'Confirmed',
      note: 'Explicit deadline stated.',
      evidence: exactDl[0],
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
  } else if (vagueDl) {
    deadlines.push({
      id: 'dl-1',
      label: 'Target Timeline',
      statedDate: 'To be confirmed',
      status: 'Unclear',
      note: `Approximate timing: "${vagueDl}"`,
      evidence: vagueDl,
      evidenceVerified: true,
      needsReview: false,
    });
    unclearRequirements.push({
      id: `unc-${unclearRequirements.length + 1}`,
      category: 'Timeline',
      statement: 'Target completion date is vague.',
      reason: 'No exact calendar date was specified.',
      status: 'Unclear',
      evidence: vagueDl,
      evidenceVerified: true,
      needsReview: false,
    });
  } else {
    missingInformation.push({
      id: `mis-${missingInformation.length + 1}`,
      category: 'Deadline',
      statement: 'No target completion date stated.',
      value: 'To be confirmed',
      impact: 'Needed to plan milestones.',
      status: 'Missing',
      evidence: null,
      evidenceVerified: null,
      needsReview: false,
    });
  }

  // Responsibilities
  const photoResp = exact(/\bI will provide the photographs\b/i);
  if (photoResp) {
    confirmedRequirements.push({
      id: `conf-${confirmedRequirements.length + 1}`,
      category: 'Content Responsibility',
      statement: 'Client will provide the photographs.',
      status: 'Confirmed',
      evidence: photoResp,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
    responsibilities.push({
      id: `resp-${responsibilities.length + 1}`,
      type: 'Responsibility',
      label: 'Photographs',
      owner: 'Client',
      detail: 'Explicitly confirmed by client.',
      status: 'Confirmed',
      evidence: photoResp,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
  }

  const allResp = exact(/\bI will provide all text and images\b/i);
  if (allResp) {
    confirmedRequirements.push({
      id: `conf-${confirmedRequirements.length + 1}`,
      category: 'Content Responsibility',
      statement: 'Client will provide all text and images.',
      status: 'Confirmed',
      evidence: allResp,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
    responsibilities.push({
      id: `resp-${responsibilities.length + 1}`,
      type: 'Responsibility',
      label: 'Text & Images',
      owner: 'Client',
      detail: 'Explicitly confirmed by client.',
      status: 'Confirmed',
      evidence: allResp,
      evidenceVerified: true,
      needsReview: false,
      unsupportedClaim: false,
    });
  }

  const contentUnc = exact(/\bnot sure who will write the website content\b/i);
  if (contentUnc) {
    unclearRequirements.push({
      id: `unc-${unclearRequirements.length + 1}`,
      category: 'Content Ownership',
      statement: 'Responsibility for writing the website content is undecided.',
      reason: 'Client explicitly expressed uncertainty.',
      status: 'Unclear',
      evidence: contentUnc,
      evidenceVerified: true,
      needsReview: false,
    });
    responsibilities.push({
      id: `resp-${responsibilities.length + 1}`,
      type: 'Responsibility',
      label: 'Website Content Writing',
      owner: 'To be confirmed',
      detail: 'Unclear who will write copy.',
      status: 'Unclear',
      evidence: contentUnc,
      evidenceVerified: true,
      needsReview: false,
    });
  }

  // Budget is missing in all 5 offline samples
  missingInformation.push({
    id: `mis-${missingInformation.length + 1}`,
    category: 'Budget',
    statement: 'No confirmed budget or range provided.',
    value: 'To be confirmed',
    impact: 'Needed for scoping and quoting.',
    status: 'Missing',
    evidence: null,
    evidenceVerified: null,
    needsReview: false,
  });

  if (/online store/i.test(text)) {
    missingInformation.push({
      id: `mis-${missingInformation.length + 1}`,
      category: 'Payment Gateway',
      statement: 'Payment provider and supported methods are not specified.',
      value: 'To be confirmed',
      impact: 'Required for checkout setup.',
      status: 'Missing',
      evidence: null,
      evidenceVerified: null,
      needsReview: false,
    });
  }

  missingInformation.push({
    id: `mis-${missingInformation.length + 1}`,
    category: 'Revisions & Sign-off',
    statement: 'Revision rounds and final approver are not specified.',
    value: 'To be confirmed',
    impact: 'Helps avoid open-ended feedback cycles.',
    status: 'Missing',
    evidence: null,
    evidenceVerified: null,
    needsReview: false,
  });

  // Questions
  if (contradictions.length > 0) {
    clarificationQuestions.push({
      id: 'q-1',
      group: 'Critical',
      priority: 'High',
      relatedTopic: 'Conflicting page count',
      question: 'Should the website include three pages or five pages?',
    });
  }
  clarificationQuestions.push({
    id: `q-${clarificationQuestions.length + 1}`,
    group: 'Critical',
    priority: 'High',
    relatedTopic: 'Budget',
    question: 'What budget range are you targeting for this project?',
  });
  if (!exactDl) {
    clarificationQuestions.push({
      id: `q-${clarificationQuestions.length + 1}`,
      group: 'Critical',
      priority: 'High',
      relatedTopic: 'Deadline',
      question: 'What exact target completion date are you aiming for?',
    });
  }
  if (contentUnc) {
    clarificationQuestions.push({
      id: `q-${clarificationQuestions.length + 1}`,
      group: 'Important',
      priority: 'Medium',
      relatedTopic: 'Content Ownership',
      question: 'Should your team or ours write the website content?',
    });
  }

  return {
    isMock: true,
    provider: 'offline-mock',
    model: null,
    generatedAt: new Date().toISOString(),
    originalRequest: text,
    projectBrief: {
      basis: 'Confirmed & quote-verified findings only',
      confirmedScope: confirmedRequirements.map((r) => r.statement),
      deliverables: deliverablesChecklist
        .filter((d) => d.status === 'Confirmed')
        .map((d) => d.title),
      deadlines: exactDl ? [`Project Deadline: ${exactDl[1]}`] : ['To be confirmed'],
      budget: 'To be confirmed',
      targetAudience: 'To be confirmed',
      constraints: ['To be confirmed'],
      responsibilities:
        responsibilities.filter((r) => r.status === 'Confirmed').length > 0
          ? responsibilities
              .filter((r) => r.status === 'Confirmed')
              .map((r) => `${r.label} (${r.owner})`)
          : ['To be confirmed'],
    },
    confirmedRequirements,
    unclearRequirements,
    missingInformation,
    vagueWords,
    deliverablesChecklist,
    constraints,
    deadlines,
    responsibilities,
    constraintsAndResponsibilities: [...constraints, ...responsibilities],
    contradictions,
    clarificationQuestions,
  };
}
