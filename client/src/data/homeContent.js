// Centralised, realistic product content for the redesigned BriefReady landing page.
// Zero fake testimonials or invented metrics.

export const NAV_LINKS = [
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
  { label: 'Examples', href: '#examples' },
  { label: 'Benefits', href: '#benefits' },
];

export const HERO_BENEFITS_STRIP = [
  {
    id: 'evidence',
    title: 'Evidence-First Analysis',
    description: 'Every confirmed or unclear point stays linked to exact source wording.',
  },
  {
    id: 'hallucinations',
    title: 'No Hallucinations',
    description: 'Deterministic checks flag unverified quotes and protect against invented facts.',
  },
  {
    id: 'actionable',
    title: 'Clear & Actionable Output',
    description: 'Walk away with a structured brief and prioritised client questions.',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Paste raw client messages',
    description:
      'Drop in an email, chat thread, or rough inquiry exactly as received. Original wording stays untouched from the very start.',
  },
  {
    step: '02',
    title: 'BriefReady analyses the information',
    description:
      'Details are separated into Confirmed, Unclear, and Missing—with deterministic quote verification checking every claim against the source.',
  },
  {
    step: '03',
    title: 'Receive a structured, evidence-backed brief',
    description:
      'Review highlighted quotes, refine editable brief fields, keep unresolved items as "To be confirmed", and copy questions ready to send.',
  },
];

export const FEATURES = [
  {
    id: 'confirmed',
    title: 'Confirmed information extraction',
    description:
      'Pulls out only requirements, deliverables, and constraints explicitly stated by the client—never implied assumptions.',
  },
  {
    id: 'unclear',
    title: 'Unclear requirements identification',
    description:
      'Catches vague phrasing, subjective adjectives, and conditional requests before they turn into costly scope creep.',
  },
  {
    id: 'missing',
    title: 'Missing information detection',
    description:
      'Highlights absent deadlines, budgets, asset ownership, and approval steps, marking each honestly as "To be confirmed".',
  },
  {
    id: 'wording',
    title: 'Original client wording preservation',
    description:
      'Keeps verbatim client sentences side by side with your structured breakdown so context never gets lost in translation.',
  },
  {
    id: 'evidence',
    title: 'Evidence-based analysis',
    description:
      'Click any extracted requirement to highlight its exact supporting quote inside the original message, flagging mismatches for review.',
  },
  {
    id: 'questions',
    title: 'Clarification questions',
    description:
      'Organises open questions into Critical, Important, and Optional groups so you can copy and send one thoughtful follow-up.',
  },
];

export const BEFORE_EXAMPLE = {
  channel: 'Original Client Email',
  subject: 'Quick website help needed',
  body: `Hi team, we need a new landing page for our upcoming product launch. It should look modern and work well on phones. We also want a contact form so leads can reach out, and maybe a pricing section depending on what makes sense. We'd love to get this live soon—ideally sometime next month. Let me know what you think and we can take it from there!`,
};

export const AFTER_EXAMPLE = {
  summary: { confirmed: 3, unclear: 3, missing: 3 },
  briefFields: [
    { label: 'Deliverable', value: 'Product launch landing page (mobile-ready)', tone: 'confirmed' },
    { label: 'Timeline', value: 'To be confirmed ("sometime next month")', tone: 'unclear' },
    { label: 'Budget', value: 'To be confirmed', tone: 'missing' },
    { label: 'Content & Assets', value: 'To be confirmed', tone: 'missing' },
  ],
  items: [
    {
      status: 'Confirmed',
      title: 'Mobile-friendly landing page & contact form',
      evidence: '"new landing page for our upcoming product launch"',
    },
    {
      status: 'Unclear',
      title: 'Optional pricing section & "modern" look',
      evidence: '"maybe a pricing section depending on what makes sense"',
    },
    {
      status: 'Missing',
      title: 'Budget, asset ownership & revision rounds',
      evidence: 'Not mentioned in original message — To be confirmed',
    },
  ],
  deliverables: [
    'Responsive product launch landing page',
    'Lead capture contact form',
  ],
  questions: [
    {
      priority: 'Critical',
      text: 'What exact target launch date are you aiming for, and is it fixed?',
    },
    {
      priority: 'Critical',
      text: 'Do you have a defined budget range for this landing page?',
    },
    {
      priority: 'Important',
      text: 'Should the pricing section be included in the initial release?',
    },
  ],
};

export const BENEFITS = [
  {
    eyebrow: 'Clarity First',
    title: 'Avoid silent assumptions before work begins',
    description:
      'Freelancers and small teams often lose days to unstated expectations. BriefReady draws a clear line between what a client actually wrote and what still needs an answer.',
  },
  {
    eyebrow: 'Stronger Scope',
    title: 'Reduce misunderstandings and awkward mid-project pivots',
    description:
      'Every requirement points straight back to original client phrasing, giving you a calm, objective reference during scoping, proposals, and kickoff reviews.',
  },
  {
    eyebrow: 'Faster Alignment',
    title: 'Clarify open details in a single concise reply',
    description:
      'Instead of trading five scattered emails, turn vague inquiries into one structured brief and a prioritised checklist of questions clients can answer effortlessly.',
  },
  {
    eyebrow: 'Built for Real Work',
    title: 'Stay in full control of editing and verification',
    description:
      'Editing a missing field never marks it confirmed automatically—only explicitly verified details become confirmed, and every section is ready to copy straight into your workflow.',
  },
];
