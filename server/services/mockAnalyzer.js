// Clean 12-stage deterministic semantic analysis pipeline for BriefReady mock mode.
// Uses modular natural-language extractors from ./nlpExtractors.js:
//   1. Understand complete request   2. Extract requirements & entities
//   3. Identify explicit facts       4. Identify partially specified facts
//   5. Identify genuinely absent     6. Detect vague language
//   7. Detect contradictions         8. Classify findings with tight verbatim quotes
//   9. Generate targeted questions   (10–12 run in resultValidator.js!)

import {
  extractBudgetsAndRanges,
  extractDatesAndDeadlines,
  extractProjectAndPurpose,
  extractQuantities,
  extractUserCapabilities,
  getClauseContaining,
  KNOWN_PAGE_NAMES,
  matchWithOffset,
  parseCountToken,
} from './nlpExtractors.js';
import {
  assignDynamicMissingPriority,
  missingPriorityToQuestionPriority,
  sortMissingByPriority,
} from './missingPriority.js';

const FEATURE_PATTERNS = [
  { key: 'login', category: 'Authentication', deliverable: 'User login', statement: 'Include user login functionality.', regex: /\b(?:role[- ]based\s+)?login(?:\s+page)?\b|\buser\s+login\b|\bsign[- ]in\b/i },
  { key: 'signup', category: 'Authentication', deliverable: 'User signup / registration', statement: 'Include user registration / signup.', regex: /\bsign[- ]?up\b|\buser\s+registration\b/i },
  { key: 'contact-form', category: 'Lead Capture', deliverable: 'Contact form', statement: 'Include a contact form.', regex: /\bcontact\s+form\b/i },
  { key: 'product-listings', category: 'E-commerce', deliverable: 'Product listings', statement: 'Include product listings.', regex: /\bproduct\s+listings?\b|\bbook\s+catalog\b/i },
  { key: 'cart', category: 'E-commerce', deliverable: 'Shopping cart', statement: 'Include a shopping cart.', regex: /\bshopping\s+cart\b|\bcart\b/i },
  { key: 'online-payment', category: 'Payments', deliverable: 'Online payment integration', statement: 'Support online payments.', regex: /\bonline\s+payments?\b|\bpayment\s+integration\b|\bpayments?\b/i },
  { key: 'checkout', category: 'E-commerce', deliverable: 'Checkout flow', statement: 'Include checkout functionality.', regex: /\bcheckout\b/i },
  { key: 'discount-codes', category: 'E-commerce', deliverable: 'Discount codes', statement: 'Support discount codes.', regex: /\bdiscount\s+codes?\b/i },
  { key: 'order-tracking', category: 'E-commerce', deliverable: 'Order tracking', statement: 'Include order tracking.', regex: /\border\s+tracking\b/i },
  { key: 'inventory', category: 'E-commerce', deliverable: 'Inventory management', statement: 'Include inventory management.', regex: /\binventory\s+management\b/i },
  { key: 'email-signup', category: 'Marketing', deliverable: 'Email signup', statement: 'Include email / newsletter signup.', regex: /\b(?:email|newsletter)\s+signup\b/i },
  { key: 'booking-calendar', category: 'Scheduling', deliverable: 'Booking calendar', statement: 'Include booking / appointment scheduling.', regex: /\bbooking\s+calendar\b|\bappointment\s+scheduling\b/i },
  { key: 'menu-display', category: 'Content', deliverable: 'Menu section', statement: 'Display a menu.', regex: /\bonline\s+menu\b|\bmenu\s+page\b|\bmenu\s+display\b/i },
  { key: 'online-ordering', category: 'Ordering', deliverable: 'Online ordering', statement: 'Support online ordering.', regex: /\bonline\s+ordering\b|\bfood\s+ordering\b/i },
  { key: 'search', category: 'Core Feature', deliverable: 'Search / filters', statement: 'Include search or filtering.', regex: /\bsearch(?:\s+bar|\s+filters?|\s+functionality)?\b/i },
  { key: 'realtime-chat', category: 'Communication', deliverable: 'Real-time chat', statement: 'Include real-time chat.', regex: /\breal[- ]time\s+chat\b/i },
  { key: 'notifications', category: 'Messaging', deliverable: 'Notifications', statement: 'Include notifications.', regex: /\b(?:push|email|SMS)\s+notifications?\b/i },
  { key: 'admin-panel', category: 'Admin', deliverable: 'Admin panel', statement: 'Include an admin panel.', regex: /\badmin\s+(?:panel|dashboard)\b/i },
  { key: 'csv-export', category: 'Data Export', deliverable: 'CSV export', statement: 'Support CSV export.', regex: /\bCSV\s+export\b/i },
  { key: 'pdf-export', category: 'Data Export', deliverable: 'PDF export', statement: 'Support PDF export.', regex: /\bPDF\s+export\b/i },
  { key: 'invoices', category: 'Workflow', deliverable: 'Invoice & approval tracking', statement: 'Track vendor invoices and approval statuses.', regex: /\btrack\s+vendor\s+invoices(?:\s+and\s+approval\s+statuses)?\b/i },
  { key: 'crm-sync', category: 'Automation', deliverable: 'CRM data sync', statement: 'Sync leads or records with CRM.', regex: /\bsync(?:ing)?\s+(?:leads|contacts|data)?\s*(?:to|with)\s+(?:our\s+|the\s+)?CRM\b/i },
  { key: 'email-automation', category: 'Automation', deliverable: 'Automated email follow-ups', statement: 'Automate email sending / follow-ups.', regex: /\bautomated?\s+emails?\b|\bemail\s+follow[- ]?ups?\b|\bsend\s+follow[- ]?up\s+emails\b/i },
  { key: 'document-qa', category: 'AI Feature', deliverable: 'Document Q&A / RAG', statement: 'Answer questions from uploaded documents.', regex: /\banswer\s+questions\s+(?:from|over)\s+[^.,;]+|\bPDF\s+Q&A\b|\bRAG\b/i },
  { key: 'sentiment', category: 'AI Feature', deliverable: 'Sentiment analysis', statement: 'Perform sentiment analysis.', regex: /\bsentiment\s+analysis\b/i },
  { key: 'logo', category: 'Branding', deliverable: 'Logo design', statement: 'Design a logo.', regex: /\blogo(?:\s+design)?\b/i },
  { key: 'brand-identity', category: 'Branding', deliverable: 'Brand identity kit', statement: 'Create brand identity (colors/typography/style).', regex: /\bbrand\s+identity\b|\bbrand\s+guidelines\b/i },
  { key: 'social-graphics', category: 'Design Deliverable', deliverable: 'Social media graphics', statement: 'Create social media graphics / templates.', regex: /\bsocial\s+media\s+(?:graphics|posts?|templates?|banners?)\b/i },
  { key: 'mobile-responsive', category: 'Responsiveness', deliverable: 'Mobile-responsive layout', statement: 'Ensure mobile responsiveness.', regex: /\bwork(?:s)?\s+well\s+on\s+(?:phones|mobile|tablets?)\b|\bmobile[- ]responsive\b|\bresponsive\s+(?:design|layout|across\s+devices?)\b|\bmobile[- ]friendly\b|\ball\s+screen\s+sizes\b/i },
  { key: 'whatsapp', category: 'Integration', deliverable: 'WhatsApp contact button / chat', statement: 'Integrate a WhatsApp contact button or chat link.', regex: /\bwhatsapp\s+(?:contact\s+)?(?:button|chat|link|integration|widget)\b|\bwhatsapp\b/i },
  { key: 'google-maps', category: 'Integration', deliverable: 'Embedded map / Google Maps', statement: 'Integrate Google Maps or location embed.', regex: /\bgoogle\s+maps?\b|\bembedded\s+map\b/i },
  { key: 'social-links', category: 'Integration', deliverable: 'Social media links / integration', statement: 'Include social media links or feed integration.', regex: /\bsocial\s+media\s+(?:links?|icons?|integration|feed)\b|\b(?:instagram|linkedin|youtube|twitter)\s+(?:link|feed|embed|button|integration)\b/i },
  { key: 'security-ssl', category: 'Security', deliverable: 'SSL / HTTPS security', statement: 'Ensure SSL / HTTPS or specified security requirement.', regex: /\bSSL(?:\s+certificate)?\b|\bHTTPS\b|\bGDPR\b|\b(?:two[- ]factor|2FA)\b|\b(?:re)?CAPTCHA\b|\bspam\s+protection\b/i },
  { key: 'performance', category: 'Performance', deliverable: 'Performance optimization', statement: 'Meet specified loading/performance requirement.', regex: /\bload(?:s|ing)?\s+(?:under|within)\s+\d+(?:\.\d+)?\s*(?:s|sec|seconds?)\b|\bfast\s+loading\b|\bpage\s+speed\s+optimization\b|\bcore\s+web\s+vitals\b|\bimage\s+optimization\b|\blighthouse\b/i },
  { key: 'accessibility', category: 'Accessibility', deliverable: 'Accessibility compliance', statement: 'Meet accessibility / WCAG expectations.', regex: /\bWCAG(?:\s+\d\.\d)?\b|\baccessibility\s+compliant\b|\bscreen[- ]reader\s+friendly\b/i },
  { key: 'multilingual', category: 'Localization', deliverable: 'Multilingual support', statement: 'Support multiple languages.', regex: /\bmulti[- ]?lingual\b|\bmultiple\s+languages\b/i },
  { key: 'dark-mode', category: 'UI', deliverable: 'Dark mode', statement: 'Support dark mode.', regex: /\bdark\s+mode\b/i },
  { key: 'seo', category: 'Marketing', deliverable: 'SEO setup', statement: 'Include SEO setup.', regex: /\bSEO(?:\s+setup|\s+optimization)?\b/i },
  { key: 'analytics', category: 'Reporting', deliverable: 'Analytics / reporting', statement: 'Include analytics or reporting.', regex: /\b(?:Google\s+)?analytics\b|\breporting\b/i },
  { key: 'workout-tracking', category: 'App Feature', deliverable: 'Workout / activity tracking', statement: 'Track workouts or fitness activity.', regex: /\bworkout\s+tracking\b|\btrack\s+workouts\b/i },
  { key: 'calorie-tracker', category: 'App Feature', deliverable: 'Meal / calorie tracking', statement: 'Include meal or calorie logging.', regex: /\b(?:calorie|meal)\s+(?:tracking|logging)\b/i },
  { key: 'auth-api', category: 'Security', deliverable: 'API authentication', statement: 'Include authentication for the API.', regex: /\bJWT\s+auth(?:entication)?\b|\bAPI\s+auth(?:entication)?\b/i },
  { key: 'crud-endpoints', category: 'API', deliverable: 'CRUD API endpoints', statement: 'Provide CRUD API endpoints.', regex: /\bCRUD\s+endpoints?\b/i },
];

const TECH_PLATFORMS = [
  'Webflow', 'WordPress', 'Shopify', 'WooCommerce', 'React', 'Next.js', 'Vue',
  'Node.js', 'Express', 'Python', 'FastAPI', 'Django', 'Flutter', 'React Native',
  'OpenAI', 'Gemini', 'Zapier', 'Make.com', 'n8n', 'HubSpot', 'Salesforce',
  'Slack', 'Google Sheets', 'Stripe', 'Razorpay', 'PayPal', 'Firebase',
  'Supabase', 'PostgreSQL', 'MongoDB', 'Vercel', 'AWS', 'Figma', 'Illustrator',
  'Canva', 'SSO', 'OAuth', 'Calendly', 'Mailchimp', 'Google Analytics',
];

const VAGUE_LEXICON = [
  { regex: /\bas soon as possible\b/i, issue: 'Relative urgency phrase with no exact completion date.', clarification: 'Confirm a specific calendar launch date.', question: 'What exact target completion date are you aiming for?' },
  { regex: /\bASAP\b/, issue: 'Urgency acronym without a concrete deadline.', clarification: 'Confirm the exact target date.', question: 'Which specific date do you need this delivered by?' },
  { regex: /\bmodern\b/i, issue: 'Subjective visual style that varies widely across people.', clarification: 'Request 2–3 reference examples or brand guidelines.', question: 'Could you share 2–3 reference examples that match the modern look you prefer?' },
  { regex: /\battractive\b/i, issue: 'Subjective aesthetic goal without measurable visual direction.', clarification: 'Request style examples, colors, or mood references.', question: 'What visual references or color palette feel attractive to you?' },
  { regex: /\buser[- ]friendly\b/i, issue: 'Broad usability phrase that needs concrete user goals.', clarification: 'Define key user tasks and accessibility expectations.', question: 'Which user tasks must be simplest and quickest to complete?' },
  { regex: /\bprofessional\b/i, issue: 'Open-ended quality term implying different polish levels.', clarification: 'Clarify tone, layout references, and brand standards.', question: 'Do you have brand guidelines or examples that capture the right tone?' },
  { regex: /\bfast\b/i, issue: 'Performance goal without a measurable target.', clarification: 'Define target load times or responsiveness metric.', question: 'Do you have specific speed or performance benchmarks?' },
  { regex: /\bfaster\b/i, issue: 'Relative performance target with no baseline.', clarification: 'Define current vs. desired speed.', question: 'What target load speed would count as successful?' },
  { regex: /\baffordable\b/i, issue: 'Subjective cost expectation with no numeric budget range.', clarification: 'Confirm a concrete budget range.', question: 'What numeric budget range are you targeting?' },
  { regex: /\bhigh[- ]quality\b/i, issue: 'Subjective standard without acceptance criteria.', clarification: 'Define concrete acceptance standards.', question: 'What criteria will determine whether the deliverable meets your quality bar?' },
  { regex: /\beasy to use\b/i, issue: 'General usability phrase without specific workflows.', clarification: 'Confirm who will use it and primary actions.', question: 'Who will use this day to day, and what should feel effortless?' },
  { regex: /\bcreative\b/i, issue: 'Subjective style direction open to wide interpretation.', clarification: 'Ask for visual examples and boundaries.', question: 'How bold or experimental should the creative direction be?' },
  { regex: /\bsuitable design\b/i, issue: 'Design expectations are unspecified.', clarification: 'Ask for brand identity, references, or tone.', question: 'What brand colors, typography, or example styles should guide the design?' },
  { regex: /\ba few pages\b/i, issue: 'Approximate page count leaves scope undefined.', clarification: 'Confirm exact number and names of pages.', question: 'Exactly how many pages do you need, and what are their names?' },
  { regex: /\bseveral pages\b/i, issue: 'Unquantified page count creates scoping uncertainty.', clarification: 'List each required page explicitly.', question: 'Which specific pages should be included in the initial release?' },
  { regex: /\bnext month\b/i, issue: 'Broad timeframe without an exact calendar date.', clarification: 'Agree on a firm delivery date.', question: 'Which exact date next month are you targeting?' },
  { regex: /\bsoon\b/i, issue: 'Approximate timing word with no concrete date.', clarification: 'Confirm a firm deadline or launch window.', question: 'What specific calendar date are you targeting?' },
  { regex: /\bsimple\b/i, issue: 'Subjective scope word that hides functional expectations.', clarification: 'List exact required features and exclusions.', question: 'Which exact features must be included to keep v1 simple?' },
  { regex: /\bflexible\b/i, issue: 'No firm boundary or range is defined.', clarification: 'Confirm an acceptable min/max range.', question: 'What acceptable range works for your budget and schedule?' },
  { regex: /\bmaybe\b/i, issue: 'Leaves inclusion undecided.', clarification: 'Confirm whether the item is in-scope or deferred.', question: 'Should this optional item be included in the first release or deferred?' },
  { regex: /\bpossibly\b/i, issue: 'Conditional requirement without commitment.', clarification: 'Confirm whether to include in scope.', question: 'Is this requirement confirmed for launch or optional?' },
  { regex: /\bprobably\b/i, issue: 'Uncertain qualifier rather than a confirmed decision.', clarification: 'Confirm the final target.', question: 'Can we confirm a firm target instead of a tentative one?' },
  { regex: /\bnot sure\b/i, issue: 'Explicitly leaves ownership, scope, or priority undecided.', clarification: 'Assign an owner or decision before kickoff.', question: 'How would you like to decide this open point before starting?' },
  { regex: /\blater\b/i, issue: 'Unscheduled timing can block dependent tasks.', clarification: 'Agree on a delivery date.', question: 'When can we expect this pending item?' },
  { regex: /\bif possible\b/i, issue: 'Soft preference rather than a hard constraint.', clarification: 'Confirm whether mandatory or optional.', question: 'Is this date a strict deadline or a flexible preference?' },
  { regex: /\bdepending on what makes sense\b/i, issue: 'No decision criteria defined.', clarification: 'Agree on objective criteria.', question: 'What criteria should decide whether this feature is included?' },
  { regex: /\btake it from there\b/i, issue: 'Next step and approval workflow are undefined.', clarification: 'Confirm the next action.', question: 'What next step works best after we align on scope?' },
  { regex: /\bsleek\b/i, issue: 'Subjective visual style.', clarification: 'Request reference links.', question: 'Could you share examples showing the sleek style you want?' },
  { regex: /\beye[- ]catching\b/i, issue: 'Subjective visual impact term.', clarification: 'Ask for brand mood references.', question: 'Could you share examples of designs you find eye-catching?' },
  { regex: /\bscalable\b/i, issue: 'No concrete traffic, user, or data target specified.', clarification: 'Define expected load and growth target.', question: 'Roughly how many users or requests should the system support at launch and in year one?' },
];

const OPTIONAL_QUALIFIERS =
  /\b(maybe|possibly|perhaps|optional|if time permits|might want|nice to have|could also|depending on)\b/i;

function detectPageList(text) {
  const listRegex =
    /([A-Za-z]+(?:\s+[A-Za-z]+)?(?:\s*,\s*[A-Za-z]+(?:\s+[A-Za-z]+)?)*\s+(?:and|&)\s+[A-Za-z]+(?:\s+[A-Za-z]+)?)\s+pages?\b/gi;
  let m;
  while ((m = listRegex.exec(text)) !== null) {
    const rawList = m[1];
    const stripped = rawList.replace(/^(?:with|have|include|including|the|need|want)\s+/i, '');
    const listOffset = m.index + (rawList.length - stripped.length);
    const items = stripped
      .split(/\s*,\s*|\s+(?:and|&)\s+/i)
      .map((s) => s.trim())
      .filter((s) => KNOWN_PAGE_NAMES.includes(s.toLowerCase()));

    if (items.length >= 2) {
      return {
        pages: items,
        quote: text.slice(listOffset, listOffset + stripped.length),
        startOffset: listOffset,
        endOffset: listOffset + stripped.length,
      };
    }
  }
  return null;
}

function detectPageCountStatements(text) {
  const regex =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|\d+)[- ]pages?\b/gi;
  const results = [];
  let m;
  while ((m = regex.exec(text)) !== null) {
    const count = parseCountToken(m[1]);
    if (count !== null) {
      const clause = getClauseContaining(text, m.index, m.index + m[0].length);
      results.push({
        count,
        phrase: m[0],
        phraseStart: m.index,
        phraseEnd: m.index + m[0].length,
        quote: clause.clause,
        startOffset: clause.startOffset,
        endOffset: clause.endOffset,
      });
    }
  }
  return results;
}

export function generateDeterministicMockAnalysis(originalRequest) {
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

  const mentioned = {
    purpose: false,
    projectTypeSpecific: false,
    pagesOrFeatures: false,
    budget: false,
    deadline: false,
    audience: false,
    content: false,
    hostingTech: false,
    revisions: false,
    paymentGateway: false,
    shipping: false,
    dataSources: false,
    automationApps: false,
    designFormats: false,
    menuDetails: false,
    onlineOrdering: false,
    catalogSize: false,
  };

  // --- Stage 1 & 2: Project type, effective scopeType, project name & explicit purpose ---
  const { project, projectName, purpose, scopeType, hasEcommerceScope, hasRegistrationScope } =
    extractProjectAndPurpose(text);

  if (project) {
    if (!project.isGeneric) {
      mentioned.purpose = true;
      mentioned.projectTypeSpecific = true;
    }
    confirmedRequirements.push({
      category: 'Primary Deliverable',
      statement: `Requested project: ${project.label}.`,
      status: 'Confirmed',
      evidence: project.quote,
      startOffset: project.startOffset,
      endOffset: project.endOffset,
    });
    deliverablesChecklist.push({
      title: project.deliverable,
      status: 'Confirmed',
      note: 'Explicitly requested in the original message.',
      isPrimary: true,
      role: 'primary-deliverable',
      evidence: project.quote,
      startOffset: project.startOffset,
      endOffset: project.endOffset,
    });
  } else {
    missingInformation.push({
      category: 'Primary Deliverable',
      statement: 'No clear project type or primary deliverable was identified.',
      value: 'To be confirmed',
      impact: 'Clarify what specific product, design, or service is needed.',
      status: 'Missing',
      evidence: null,
    });
  }

  if (purpose) {
    mentioned.purpose = true;
    if (project?.isGeneric) mentioned.projectTypeSpecific = true;
    // Avoid duplicating exact same quote as primary deliverable
    if (!project || purpose.quote.toLowerCase() !== project.quote.toLowerCase()) {
      confirmedRequirements.push({
        category: 'Purpose',
        statement: `Project purpose: ${purpose.quote}.`,
        status: 'Confirmed',
        evidence: purpose.quote,
        startOffset: purpose.startOffset,
        endOffset: purpose.endOffset,
      });
    }
  }

  if (projectName) {
    confirmedRequirements.push({
      category: 'Project / Event Name',
      statement: `Project / event name: ${projectName.name}.`,
      status: 'Confirmed',
      evidence: projectName.quote,
      startOffset: projectName.startOffset,
      endOffset: projectName.endOffset,
    });
  }

  if (scopeType === 'registration' && project?.isGeneric) {
    mentioned.projectTypeSpecific = true;
  }

  // Extract explicit user roles (target audience) and coordinated capabilities/features
  // e.g. "Students should be able to view event details, register for events and receive registration confirmation emails."
  const { roles: extractedRoles, capabilities: extractedCapabilities } =
    extractUserCapabilities(text);
  for (const r of extractedRoles) {
    mentioned.audience = true;
    confirmedRequirements.push({
      category: 'Target Audience',
      statement: `Target audience / user role: ${r.role}.`,
      status: 'Confirmed',
      evidence: r.quote,
      startOffset: r.startOffset,
      endOffset: r.endOffset,
    });
  }
  for (const cap of extractedCapabilities) {
    mentioned.pagesOrFeatures = true;
    if (/\b(?:event\s+details|schedule|details)\b/i.test(cap.phrase)) {
      mentioned.eventDetails = true;
    }
    if (/\bconfirmation\s+email|email\s+confirmation\b/i.test(cap.phrase)) {
      mentioned.registrationConfirmation = true;
    }
    const capitalized = cap.phrase.charAt(0).toUpperCase() + cap.phrase.slice(1);
    confirmedRequirements.push({
      category: cap.category,
      statement: `${capitalized}.`,
      status: 'Confirmed',
      evidence: cap.phrase,
      startOffset: cap.startOffset,
      endOffset: cap.endOffset,
    });
    deliverablesChecklist.push({
      title: capitalized,
      status: 'Confirmed',
      note: `Explicitly requested capability for ${cap.role}.`,
      evidence: cap.phrase,
      startOffset: cap.startOffset,
      endOffset: cap.endOffset,
    });
  }

  // --- Stage 2 & 7: Page counts & page lists (check contradictions first!) ---
  const pageCountHits = detectPageCountStatements(text);
  const uniquePageCounts = [];
  for (const hit of pageCountHits) {
    if (!uniquePageCounts.some((u) => u.count === hit.count)) {
      uniquePageCounts.push(hit);
    }
  }
  if (uniquePageCounts.length >= 2) {
    mentioned.pagesOrFeatures = true;
    contradictions.push({
      topic: 'Conflicting page count',
      description: `The request specifies ${uniquePageCounts[0].count} pages in one statement and ${uniquePageCounts[1].count} pages in another.`,
      evidenceA: uniquePageCounts[0].quote,
      evidenceAStartOffset: uniquePageCounts[0].startOffset,
      evidenceAEndOffset: uniquePageCounts[0].endOffset,
      evidenceB: uniquePageCounts[1].quote,
      evidenceBStartOffset: uniquePageCounts[1].startOffset,
      evidenceBEndOffset: uniquePageCounts[1].endOffset,
    });
  } else {
    const pageList = detectPageList(text);
    const vaguePageCount = matchWithOffset(text, /\b(?:a few|several|some)\s+pages?\b/i);
    if (pageList) {
      mentioned.pagesOrFeatures = true;
      confirmedRequirements.push({
        category: 'Pages',
        statement: `Include ${pageList.pages.length} requested pages: ${pageList.pages.join(', ')}.`,
        status: 'Confirmed',
        evidence: pageList.quote,
        startOffset: pageList.startOffset,
        endOffset: pageList.endOffset,
      });
      deliverablesChecklist.push({
        title: `${pageList.pages.length} pages (${pageList.pages.join(', ')})`,
        status: 'Confirmed',
        note: 'Explicitly listed by the client.',
        evidence: pageList.quote,
        startOffset: pageList.startOffset,
        endOffset: pageList.endOffset,
      });
    } else if (uniquePageCounts.length === 1) {
      mentioned.pagesOrFeatures = true;
      const single = uniquePageCounts[0];
      confirmedRequirements.push({
        category: 'Pages',
        statement: `Scope includes ${single.count} page${single.count === 1 ? '' : 's'}.`,
        status: 'Confirmed',
        evidence: single.phrase,
        startOffset: single.phraseStart,
        endOffset: single.phraseEnd,
      });
    } else if (vaguePageCount) {
      mentioned.pagesOrFeatures = true;
      unclearRequirements.push({
        category: 'Pages',
        statement: 'Exact page count is not defined.',
        reason: `"${vaguePageCount.quote}" leaves exact pages and count open.`,
        status: 'Unclear',
        evidence: vaguePageCount.quote,
        startOffset: vaguePageCount.startOffset,
        endOffset: vaguePageCount.endOffset,
      });
    }
  }

  // --- Stage 2–4: Explicit & Optional Features ---
  for (const feat of FEATURE_PATTERNS) {
    const hit = matchWithOffset(text, feat.regex);
    if (!hit) continue;
    if (project && hit.quote.toLowerCase() === project.quote.toLowerCase()) continue;

    mentioned.pagesOrFeatures = true;
    if (feat.key === 'menu-display') mentioned.menuDetails = true;
    if (feat.key === 'online-ordering') mentioned.onlineOrdering = true;

    // Skip pushing a duplicate generic requirement/deliverable when this exact source span
    // is ALREADY captured inside a richer user capability phrase (e.g., "cart" inside
    // "add food items to their cart", or "push notifications" inside "receive push notifications").
    const coveredByCapability = extractedCapabilities.some(
      (cap) => hit.startOffset >= cap.startOffset && hit.endOffset <= cap.endOffset
    );
    if (coveredByCapability) {
      if (feat.key === 'mobile-responsive') {
        constraints.push({
          label: 'Mobile Compatibility',
          detail: 'Must work reliably on mobile devices.',
          status: 'Confirmed',
          evidence: hit.quote,
          startOffset: hit.startOffset,
          endOffset: hit.endOffset,
        });
      }
      continue;
    }

    const clause = getClauseContaining(text, hit.startOffset, hit.endOffset);
    const isOptional = OPTIONAL_QUALIFIERS.test(clause.clause);
    const isRoleBasedLogin = feat.key === 'login' && /role[- ]based/i.test(hit.quote);
    // For bare "cart" inside an explicit action clause (e.g. "add food items to their cart"),
    // NEVER emit an implied "Include a shopping cart." finding — extract only the explicit action!
    let resolvedStatement = isRoleBasedLogin
      ? 'Include role-based login functionality.'
      : feat.statement;
    let resolvedDeliverable = isRoleBasedLogin
      ? 'Role-based login'
      : feat.deliverable;
    let resolvedEvidence = hit.quote;
    let resolvedStart = hit.startOffset;
    let resolvedEnd = hit.endOffset;

    if (feat.key === 'cart' && /^cart$/i.test(hit.quote)) {
      const actionCart = matchWithOffset(
        clause.clause,
        /\b(?:add|put|save|place|manage|update|remove)\s+[^.,;]{1,48}?\bcart\b/i
      );
      if (actionCart) {
        const capText =
          actionCart.quote.charAt(0).toUpperCase() + actionCart.quote.slice(1);
        resolvedStatement = `${capText}.`;
        resolvedDeliverable = capText;
        resolvedEvidence = actionCart.quote;
        resolvedStart = clause.startOffset + actionCart.startOffset;
        resolvedEnd = clause.startOffset + actionCart.endOffset;
      }
    }

    if (isOptional) {
      unclearRequirements.push({
        category: 'Optional Scope',
        statement: `${resolvedDeliverable} is mentioned conditionally and not confirmed.`,
        reason: 'Conditional phrasing leaves inclusion undecided.',
        status: 'Unclear',
        evidence: clause.clause,
        startOffset: clause.startOffset,
        endOffset: clause.endOffset,
      });
      deliverablesChecklist.push({
        title: resolvedDeliverable,
        status: 'Unclear',
        note: 'Conditional — confirm before committing scope.',
        evidence: resolvedEvidence,
        startOffset: resolvedStart,
        endOffset: resolvedEnd,
      });
    } else {
      confirmedRequirements.push({
        category: feat.category,
        statement: resolvedStatement,
        status: 'Confirmed',
        evidence: resolvedEvidence,
        startOffset: resolvedStart,
        endOffset: resolvedEnd,
      });
      deliverablesChecklist.push({
        title: resolvedDeliverable,
        status: 'Confirmed',
        note: 'Explicitly requested in the client message.',
        evidence: resolvedEvidence,
        startOffset: resolvedStart,
        endOffset: resolvedEnd,
      });
      if (feat.key === 'mobile-responsive') {
        constraints.push({
          label: 'Mobile Compatibility',
          detail: 'Must work reliably on mobile devices.',
          status: 'Confirmed',
          evidence: hit.quote,
          startOffset: hit.startOffset,
          endOffset: hit.endOffset,
        });
      }
    }
  }

  const maybePricing = matchWithOffset(
    text,
    /\bmaybe a pricing section(?:\s+depending on what makes sense)?\b/i
  );
  if (maybePricing) {
    mentioned.pagesOrFeatures = true;
    unclearRequirements.push({
      category: 'Optional Scope',
      statement: 'Pricing section inclusion is undecided.',
      reason: 'Conditional phrasing leaves this section optional.',
      status: 'Unclear',
      evidence: maybePricing.quote,
      startOffset: maybePricing.startOffset,
      endOffset: maybePricing.endOffset,
    });
    deliverablesChecklist.push({
      title: 'Pricing section',
      status: 'Unclear',
      note: 'Optional — confirm before adding to scope.',
      evidence: maybePricing.quote,
      startOffset: maybePricing.startOffset,
      endOffset: maybePricing.endOffset,
    });
  }

  // --- Stage 2–3: Quantities & Measurements (exact vs. approximate!) ---
  const quantities = extractQuantities(text);
  for (const qty of quantities) {
    if (qty.unit.startsWith('product')) mentioned.catalogSize = true;
    if (/^(?:participants?|attendees?|registrations?|guests?|users?|students?|members?|capacity)/i.test(qty.unit)) {
      mentioned.capacity = true;
    }
    if (qty.status === 'Confirmed') {
      confirmedRequirements.push({
        category: 'Quantity / Scale',
        statement: `Specified quantity: ${qty.value}.`,
        status: 'Confirmed',
        evidence: qty.quote,
        startOffset: qty.startOffset,
        endOffset: qty.endOffset,
      });
    } else {
      unclearRequirements.push({
        category: 'Quantity / Scale',
        statement: `Approximate quantity: ${qty.value}.`,
        reason: 'Range or approximate qualifier needs exact confirmation.',
        status: 'Unclear',
        evidence: qty.quote,
        startOffset: qty.startOffset,
        endOffset: qty.endOffset,
      });
    }
  }

  // --- Stage 2–4: Technologies, Platforms & Incomplete Technical Specs ---
  for (const tech of TECH_PLATFORMS) {
    const escaped = tech.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hit = matchWithOffset(text, new RegExp(`\\b${escaped}\\b`, 'i'));
    if (!hit) continue;

    mentioned.hostingTech = true;
    if (/Stripe|Razorpay|PayPal/i.test(tech)) mentioned.paymentGateway = true;
    if (/Zapier|Make\.com|n8n|HubSpot|Salesforce|Slack|Google Sheets/i.test(tech)) {
      mentioned.automationApps = true;
    }

    confirmedRequirements.push({
      category: 'Platform / Technology',
      statement: `Use or integrate with ${tech}.`,
      status: 'Confirmed',
      evidence: hit.quote,
      startOffset: hit.startOffset,
      endOffset: hit.endOffset,
    });
    constraints.push({
      label: 'Technology / Integration',
      detail: tech,
      status: 'Confirmed',
      evidence: hit.quote,
      startOffset: hit.startOffset,
      endOffset: hit.endOffset,
    });
  }

  if (/\b(?:PNG|SVG|PDF|AI|PSD|EPS|vector|print[- ]ready|CMYK)\b/i.test(text)) {
    mentioned.designFormats = true;
  }

  if (
    /\b(?:trained on|using|from)\s+(?:our\s+|the\s+)?(?:customer\s+|user\s+|uploaded\s+|internal\s+)?(?:docs|documents|PDFs?|knowledge base|database|tickets|data|reviews)\b/i.test(
      text
    )
  ) {
    mentioned.dataSources = true;
  }

  const incompleteTech = [
    { regex: /\bintegrate with (?:our|my|the) existing (?:system|software|CRM|database|tools?)\b/i, statement: 'Integration with an existing system is requested without specifying which system or API.', reason: 'No system name, API docs, or authentication method provided.' },
    { regex: /\buse a suitable (?:backend|database|tech stack|platform|framework)\b/i, statement: 'Technical stack preference is open-ended.', reason: 'No platform or hosting constraints were specified.' },
    { regex: /\bconnect to a database\b/i, statement: 'Database connection requested without specifying engine or schema.', reason: 'Database technology and data model are undefined.' },
    { regex: /\bsupports? payments?\b/i, statement: 'Payment support mentioned without naming a gateway.', reason: 'Payment provider is not specified.' },
  ];
  for (const vt of incompleteTech) {
    const hit = matchWithOffset(text, vt.regex);
    if (!hit) continue;
    mentioned.hostingTech = true;
    unclearRequirements.push({
      category: 'Technical Requirement',
      statement: vt.statement,
      reason: vt.reason,
      status: 'Unclear',
      evidence: hit.quote,
      startOffset: hit.startOffset,
      endOffset: hit.endOffset,
    });
  }

  const suitableDesign = matchWithOffset(text, /\buse a suitable design\b/i);
  if (suitableDesign) {
    unclearRequirements.push({
      category: 'Design Expectations',
      statement: 'Design expectations are left open ("suitable design").',
      reason: 'No brand guide, palette, or reference sites were provided.',
      status: 'Unclear',
      evidence: suitableDesign.quote,
      startOffset: suitableDesign.startOffset,
      endOffset: suitableDesign.endOffset,
    });
  }

  // --- Stage 3, 4 & 7: Subject-Aware Dates, Timelines & Conflicting Deadlines ---
  // Group extracted timelines by timelineType (project_delivery, feedback_sla, review_period,
  // revision_turnaround, milestone, post_launch_support) BEFORE checking for conflicts!
  // NEVER compare a project delivery date against a feedback response time or milestone.
  const deadlineHits = extractDatesAndDeadlines(text);
  const projectDeadlines = deadlineHits.filter((d) => d.timelineType === 'project_delivery');
  const otherTimelines = deadlineHits.filter((d) => d.timelineType !== 'project_delivery');

  const uniqueProjectDates = [];
  for (const d of projectDeadlines) {
    if (!uniqueProjectDates.some((u) => u.normalizedKey === d.normalizedKey)) {
      uniqueProjectDates.push(d);
    }
  }

  // Only flag conflicting project deadlines when TWO statements refer to project_delivery
  // with compatible value kinds (e.g. calendar date vs calendar date, or duration vs duration).
  const calendarProjectDates = uniqueProjectDates.filter((d) => d.valueKind === 'calendar');
  const durationProjectDates = uniqueProjectDates.filter((d) => d.valueKind === 'duration');
  const conflictingProjectPair =
    calendarProjectDates.length >= 2
      ? calendarProjectDates
      : durationProjectDates.length >= 2
        ? durationProjectDates
        : null;

  if (conflictingProjectPair) {
    mentioned.deadline = true;
    contradictions.push({
      topic: 'Conflicting deadlines',
      description: `Two conflicting project delivery timelines were stated: "${conflictingProjectPair[0].statedDate}" and "${conflictingProjectPair[1].statedDate}".`,
      evidenceA: conflictingProjectPair[0].clauseQuote,
      evidenceAStartOffset: conflictingProjectPair[0].clauseStart,
      evidenceAEndOffset: conflictingProjectPair[0].clauseEnd,
      evidenceB: conflictingProjectPair[1].clauseQuote,
      evidenceBStartOffset: conflictingProjectPair[1].clauseStart,
      evidenceBEndOffset: conflictingProjectPair[1].clauseEnd,
    });
    deadlines.push({
      label: 'Project Deadline (Conflicting)',
      statedDate: 'To be confirmed',
      status: 'Unclear',
      note: 'Multiple conflicting project delivery dates stated — resolve before scheduling.',
      evidence: conflictingProjectPair[0].quote,
      startOffset: conflictingProjectPair[0].startOffset,
      endOffset: conflictingProjectPair[0].endOffset,
    });
  } else if (uniqueProjectDates.length >= 1) {
    mentioned.deadline = true;
    for (const dl of uniqueProjectDates) {
      if (dl.status === 'Confirmed') {
        deadlines.push({
          label: 'Project Deadline',
          statedDate: dl.statedDate,
          status: 'Confirmed',
          note: 'Explicit project delivery deadline stated in the client request.',
          evidence: dl.quote,
          startOffset: dl.startOffset,
          endOffset: dl.endOffset,
        });
        confirmedRequirements.push({
          category: 'Deadline',
          statement: `Target timeline / deadline: ${dl.statedDate}.`,
          status: 'Confirmed',
          evidence: dl.quote,
          startOffset: dl.startOffset,
          endOffset: dl.endOffset,
        });
      } else {
        deadlines.push({
          label: 'Target Timeline',
          statedDate: `To be confirmed (${dl.statedDate})`,
          status: 'Unclear',
          note: `Approximate or tentative deadline provided ("${dl.quote}").`,
          evidence: dl.quote,
          startOffset: dl.startOffset,
          endOffset: dl.endOffset,
        });
        unclearRequirements.push({
          category: 'Timeline',
          statement: 'Approximate timeline mentioned, but exact date is unclear.',
          reason: `"${dl.quote}" does not specify a firm calendar deadline.`,
          status: 'Unclear',
          evidence: dl.quote,
          startOffset: dl.startOffset,
          endOffset: dl.endOffset,
        });
      }
    }
  }

  // Group non-project timelines by subject (feedback_sla, review_period, revision_turnaround, etc.)
  // Only flag a conflict if TWO statements of the SAME activity subject disagree!
  const timelinesByType = new Map();
  for (const t of otherTimelines) {
    if (!timelinesByType.has(t.timelineType)) timelinesByType.set(t.timelineType, []);
    timelinesByType.get(t.timelineType).push(t);
  }

  const deferredTimelineConfirmations = [];
  for (const [tType, group] of timelinesByType.entries()) {
    const distinctInSubject = [];
    for (const item of group) {
      if (!distinctInSubject.some((u) => u.normalizedKey === item.normalizedKey)) {
        distinctInSubject.push(item);
      }
    }

    if (
      distinctInSubject.length >= 2 &&
      (tType === 'feedback_sla' || tType === 'review_period' || tType === 'revision_turnaround') &&
      distinctInSubject.every((x) => x.valueKind === distinctInSubject[0].valueKind)
    ) {
      contradictions.push({
        topic: `Conflicting ${distinctInSubject[0].label.toLowerCase()}`,
        description: `Two different "${distinctInSubject[0].label}" values were stated: "${distinctInSubject[0].statedDate}" and "${distinctInSubject[1].statedDate}".`,
        evidenceA: distinctInSubject[0].clauseQuote,
        evidenceAStartOffset: distinctInSubject[0].clauseStart,
        evidenceAEndOffset: distinctInSubject[0].clauseEnd,
        evidenceB: distinctInSubject[1].clauseQuote,
        evidenceBStartOffset: distinctInSubject[1].clauseStart,
        evidenceBEndOffset: distinctInSubject[1].clauseEnd,
      });
    } else {
      for (const item of distinctInSubject) {
        deadlines.push({
          label: item.label,
          statedDate: item.statedDate,
          status: item.status,
          note: `Activity-specific timeline (${item.label.toLowerCase()}), separate from final project delivery.`,
          evidence: item.quote,
          startOffset: item.startOffset,
          endOffset: item.endOffset,
        });
        if (item.status === 'Confirmed') {
          // Defer pushing to confirmedRequirements until after responsibilities are extracted
          // so we don't duplicate a response time already captured inside its owning responsibility sentence.
          deferredTimelineConfirmations.push({
            category: item.label,
            statement: `${item.label}: ${item.statedDate}.`,
            status: 'Confirmed',
            evidence: item.quote,
            startOffset: item.startOffset,
            endOffset: item.endOffset,
          });
        }
      }
    }
  }

  // --- Stage 3, 4 & 7: Budgets, Ranges & True Conflicting Budgets ---
  const budgetHits = extractBudgetsAndRanges(text);
  const distinctNumericBudgets = budgetHits.filter((b) => b.kind === 'single');
  const uniqueNumeric = [];
  for (const b of distinctNumericBudgets) {
    if (!uniqueNumeric.some((u) => u.numeric === b.numeric)) {
      uniqueNumeric.push(b);
    }
  }

  if (uniqueNumeric.length >= 2) {
    mentioned.budget = true;
    contradictions.push({
      topic: 'Conflicting budget figures',
      description: `Two different budget amounts were stated: "${uniqueNumeric[0].raw}" and "${uniqueNumeric[1].raw}".`,
      evidenceA: uniqueNumeric[0].clauseQuote,
      evidenceAStartOffset: uniqueNumeric[0].clauseStart,
      evidenceAEndOffset: uniqueNumeric[0].clauseEnd,
      evidenceB: uniqueNumeric[1].clauseQuote,
      evidenceBStartOffset: uniqueNumeric[1].clauseStart,
      evidenceBEndOffset: uniqueNumeric[1].clauseEnd,
    });
  } else if (budgetHits.length >= 1) {
    mentioned.budget = true;
    const b = budgetHits[0];
    if (b.status === 'Confirmed') {
      confirmedRequirements.push({
        category: 'Budget',
        statement:
          b.kind === 'range' ? `Stated budget range: ${b.raw}.` : `Stated budget: ${b.raw}.`,
        status: 'Confirmed',
        evidence: b.quote,
        startOffset: b.startOffset,
        endOffset: b.endOffset,
      });
      constraints.push({
        label: 'Budget',
        detail: b.raw,
        status: 'Confirmed',
        evidence: b.quote,
        startOffset: b.startOffset,
        endOffset: b.endOffset,
      });
    } else {
      unclearRequirements.push({
        category: 'Budget',
        statement: `Budget mentioned ("${b.raw}") lacks an exact approved figure.`,
        reason: 'Approximate, qualitative, or unapproved budget needs confirmation.',
        status: 'Unclear',
        evidence: b.quote,
        startOffset: b.startOffset,
        endOffset: b.endOffset,
      });
      constraints.push({
        label: 'Budget',
        detail: `To be confirmed ("${b.raw}")`,
        status: 'Unclear',
        evidence: b.quote,
        startOffset: b.startOffset,
        endOffset: b.endOffset,
      });
    }
  }

  // Scope vs. urgency contradiction
  const urgentBuild = matchWithOffset(
    text,
    /\b(?:start building (?:everything )?(?:right away|immediately)|launch(?:ed)? in \d+ days)\b/i
  );
  const undecidedScope = matchWithOffset(
    text,
    /\b(?:have not decided (?:which|what) (?:user roles|features|scope)[^.,;]*|finalize the plan next month|scope is still undecided)\b/i
  );
  if (urgentBuild && undecidedScope) {
    contradictions.push({
      topic: 'Urgent launch vs. undecided scope',
      description:
        'The message asks to build or launch immediately while key scope decisions remain undecided.',
      evidenceA: urgentBuild.quote,
      evidenceAStartOffset: urgentBuild.startOffset,
      evidenceAEndOffset: urgentBuild.endOffset,
      evidenceB: undecidedScope.quote,
      evidenceBStartOffset: undecidedScope.startOffset,
      evidenceBEndOffset: undecidedScope.endOffset,
    });
  }

  // Payment requirement vs. online-payment restriction contradiction
  const requirePayment = matchWithOffset(
    text,
    /\b(?:payment\s+gateway|accept\s+online\s+payments?|support\s+online\s+payments?|customers?\s+(?:can|should|must)\s+pay\s+online)\b/i
  );
  const forbidPayment = matchWithOffset(
    text,
    /\b(?:should\s+not\s+(?:be\s+allowed\s+to\s+)?(?:make\s+|accept\s+)?online\s+payments?|no\s+online\s+payments?|without\s+online\s+payments?|cannot\s+(?:make\s+)?online\s+payments?|no\s+payment\s+gateway|disable\s+online\s+payments?|cash[- ]only)\b/i
  );
  if (requirePayment && forbidPayment) {
    mentioned.paymentGateway = true;
    const cA = getClauseContaining(text, requirePayment.startOffset, requirePayment.endOffset);
    const cB = getClauseContaining(text, forbidPayment.startOffset, forbidPayment.endOffset);
    contradictions.push({
      topic: 'Conflicting payment requirement',
      description:
        'The request asks for a payment gateway or online payment capability while also restricting online payments.',
      evidenceA: cA.clause,
      evidenceAStartOffset: cA.startOffset,
      evidenceAEndOffset: cA.endOffset,
      evidenceB: cB.clause,
      evidenceBStartOffset: cB.startOffset,
      evidenceBEndOffset: cB.endOffset,
    });
    deliverablesChecklist.push({
      title: 'Payment gateway implementation',
      status: 'Unclear',
      note: 'Conflicting requirement — clarify how checkout and payment should work before confirming.',
      evidence: requirePayment.quote,
      startOffset: requirePayment.startOffset,
      endOffset: requirePayment.endOffset,
    });
  }

  // Mobile app scope vs. website-only restriction contradiction
  const requireMobileApps = matchWithOffset(
    text,
    /\b(?:(?:both\s+)?(?:Android\s+and\s+iOS|iOS\s+and\s+Android)\s+app(?:lication)?s?|(?:Android|iOS|mobile)\s+app(?:lication)?s?)\b/i
  );
  const websiteOnlyRestriction = matchWithOffset(
    text,
    /\b(?:website[- ]only|web[- ]only|only\s+(?:a\s+)?website|no\s+mobile\s+app(?:lication)?s?|browser[- ]only)\b/i
  );
  if (requireMobileApps && websiteOnlyRestriction) {
    const cA = getClauseContaining(text, requireMobileApps.startOffset, requireMobileApps.endOffset);
    const cB = getClauseContaining(text, websiteOnlyRestriction.startOffset, websiteOnlyRestriction.endOffset);
    contradictions.push({
      topic: 'Conflicting platform scope',
      description:
        'The request asks for Android/iOS mobile applications while also restricting the project to website-only scope.',
      evidenceA: cA.clause,
      evidenceAStartOffset: cA.startOffset,
      evidenceAEndOffset: cA.endOffset,
      evidenceB: cB.clause,
      evidenceBStartOffset: cB.startOffset,
      evidenceBEndOffset: cB.endOffset,
    });
    deliverablesChecklist.push({
      title: 'Android and iOS applications',
      status: 'Unclear',
      note: 'Conflicting scope — confirm whether mobile apps are included or website-only.',
      evidence: requireMobileApps.quote,
      startOffset: requireMobileApps.startOffset,
      endOffset: requireMobileApps.endOffset,
    });
  }

  // --- Stage 2: Responsibilities, Revisions & Audience ---
  const ownerRegex =
    /\b(I|We|You|The (?:designer|developer|client|team|freelancer|agency|vendor|marketing team|content team|organization|college|company|committee)|Our\s+[A-Za-z][A-Za-z\s]{0,24}?|[A-Z][a-z]+)\s+(?:will|shall)\s+(provide|supply|write|handle|manage|deliver|create|own|maintain|build|share|send|review|approve)\s+([^.,;\n]+)/g;
  let om;
  while ((om = ownerRegex.exec(text)) !== null) {
    const owner = om[1];
    const action = om[2];
    const obj = om[3].trim();
    const quote = om[0].trim();
    const isLater = /\blater\b|\bdo not know when\b|\bTBD\b/i.test(obj);

    if (/copy|text|content|images?|photos?|photographs?|assets?|branding|logo|details|posters?|schedules?|materials?|documents?|brochures?|listings?/i.test(obj)) {
      mentioned.content = true;
    }
    if (/event\s+details/i.test(obj)) mentioned.eventDetails = true;
    if (/hosting|domain|deployment|DNS|SSO|server/i.test(obj)) {
      mentioned.hostingTech = true;
    }

    if (isLater) {
      unclearRequirements.push({
        category: 'Responsibility Timing',
        statement: `${owner} will ${action} ${obj}, but timing is unspecified.`,
        reason: 'Unscheduled dependency.',
        status: 'Unclear',
        evidence: quote,
        startOffset: om.index,
        endOffset: om.index + quote.length,
      });
      responsibilities.push({
        label: obj.charAt(0).toUpperCase() + obj.slice(1),
        owner,
        detail: 'Owner stated, but timing is To be confirmed.',
        status: 'Unclear',
        evidence: quote,
        startOffset: om.index,
        endOffset: om.index + quote.length,
      });
    } else {
      confirmedRequirements.push({
        category: 'Responsibility',
        statement: `${owner} will ${action} ${obj}.`,
        status: 'Confirmed',
        evidence: quote,
        startOffset: om.index,
        endOffset: om.index + quote.length,
      });
      responsibilities.push({
        label: obj.charAt(0).toUpperCase() + obj.slice(1),
        owner: /^I$/i.test(owner) ? 'Client' : owner,
        detail: `Confirmed: ${quote}.`,
        status: 'Confirmed',
        evidence: quote,
        startOffset: om.index,
        endOffset: om.index + quote.length,
      });
    }
  }

  const uncertainOwnerRegex =
    /\b(?:not sure|haven't decided|have not decided|unclear)\s+who\s+(?:will|should)\s+([^.,;\n]+)/gi;
  let uom;
  while ((uom = uncertainOwnerRegex.exec(text)) !== null) {
    const task = uom[1].trim();
    const quote = uom[0].trim();
    if (/copy|text|content|images?|photos?|assets?/i.test(task)) mentioned.content = true;
    if (/hosting|domain|DNS|migrate|deploy/i.test(task)) mentioned.hostingTech = true;
    unclearRequirements.push({
      category: 'Content / Task Ownership',
      statement: `Owner to ${task} is undecided.`,
      reason: 'Client explicitly expressed uncertainty about ownership.',
      status: 'Unclear',
      evidence: quote,
      startOffset: uom.index,
      endOffset: uom.index + quote.length,
    });
    responsibilities.push({
      label: task.charAt(0).toUpperCase() + task.slice(1),
      owner: 'To be confirmed',
      detail: 'Responsibility not yet decided.',
      status: 'Unclear',
      evidence: quote,
      startOffset: uom.index,
      endOffset: uom.index + quote.length,
    });
  }

  // Push activity-specific timeline confirmations ONLY if their exact source span is NOT already
  // enclosed inside a richer Confirmed responsibility sentence (prevents duplicate counting while
  // preserving full meaning like "The designer will provide feedback within two days...").
  for (const tc of deferredTimelineConfirmations) {
    const coveredByResponsibility = confirmedRequirements.some(
      (cr) =>
        cr.category === 'Responsibility' &&
        cr.status === 'Confirmed' &&
        typeof cr.startOffset === 'number' &&
        typeof cr.endOffset === 'number' &&
        tc.startOffset >= cr.startOffset &&
        tc.endOffset <= cr.endOffset
    );
    if (!coveredByResponsibility) {
      confirmedRequirements.push(tc);
    }
  }

  const revMatch = matchWithOffset(
    text,
    /\b(?:one|two|three|four|\d+)\s+rounds?\s+of\s+(?:design\s+)?revisions?(?:\s+(?:are|is)\s+included)?\b/i
  );
  if (revMatch) {
    mentioned.revisions = true;
    confirmedRequirements.push({
      category: 'Revisions',
      statement: `Revision scope: ${revMatch.quote}.`,
      status: 'Confirmed',
      evidence: revMatch.quote,
      startOffset: revMatch.startOffset,
      endOffset: revMatch.endOffset,
    });
  }

  const signoffMatch = matchWithOffset(
    text,
    /\b([A-Z][a-z]+|Our team|I|We)\s+(?:has|have|will have)\s+final (?:sign[- ]off|approval)\b/
  );
  if (signoffMatch) {
    mentioned.revisions = true;
    responsibilities.push({
      label: 'Final Sign-off',
      owner: signoffMatch.match[1],
      detail: 'Final approver explicitly designated.',
      status: 'Confirmed',
      evidence: signoffMatch.quote,
      startOffset: signoffMatch.startOffset,
      endOffset: signoffMatch.endOffset,
    });
  }

  const audienceHit = matchWithOffset(
    text,
    /\btarget audience (?:is|are)\s+[^.,;\n]+|\bfor\s+(?:small businesses|B2B clients|local customers|students|wedding clients|freelancers|operations team|sales team|retail shoppers|individual consumers)\b/i
  );
  if (audienceHit && !mentioned.audience) {
    mentioned.audience = true;
    confirmedRequirements.push({
      category: 'Target Audience',
      statement: `Target audience: ${audienceHit.quote}.`,
      status: 'Confirmed',
      evidence: audienceHit.quote,
      startOffset: audienceHit.startOffset,
      endOffset: audienceHit.endOffset,
    });
  }

  const hostStayHit = matchWithOffset(
    text,
    /\bhosting (?:stays|will be|is) on [^.,;\n]+|\bdeploy(?:ed)? (?:to|on) [^.,;\n]+/i
  );
  if (hostStayHit) {
    mentioned.hostingTech = true;
    responsibilities.push({
      label: 'Hosting & Deployment',
      owner: 'Confirmed platform',
      detail: hostStayHit.quote,
      status: 'Confirmed',
      evidence: hostStayHit.quote,
      startOffset: hostStayHit.startOffset,
      endOffset: hostStayHit.endOffset,
    });
  }

  // --- Stage 6: Vague Words ---
  const seenVague = new Set();
  for (const entry of VAGUE_LEXICON) {
    const hit = matchWithOffset(text, entry.regex);
    if (!hit) continue;
    const key = hit.quote.toLowerCase();
    if (seenVague.has(key)) continue;
    seenVague.add(key);

    vagueWords.push({
      phrase: hit.quote,
      status: 'Unclear',
      issue: entry.issue,
      clarification: entry.clarification,
      suggestedQuestion: entry.question,
      evidence: hit.quote,
      startOffset: hit.startOffset,
      endOffset: hit.endOffset,
    });
  }

  // --- Stage 5: Context-Driven Dynamic Missing Detection ---
  const addMissing = (category, statement, impact) => {
    missingInformation.push({
      category,
      statement,
      value: 'To be confirmed',
      impact,
      status: 'Missing',
      evidence: null,
    });
  };

  if (scopeType === 'generic_website') {
    if (!mentioned.purpose) addMissing('Website Purpose', 'The goal or business purpose of the website is not stated.', 'Determines structure, messaging, and conversion actions.');
    if (!mentioned.projectTypeSpecific) addMissing('Website Type', 'Type of website (e.g., portfolio, business site, blog, e-commerce) is not specified.', 'Directly determines scope, features, and platform choice.');
    if (!mentioned.pagesOrFeatures) addMissing('Required Pages & Features', 'No specific pages or core features are listed.', 'Required before estimating build effort.');
    if (!mentioned.budget) addMissing('Budget', 'No budget or spending range is provided.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date or timeline is provided.', 'Needed to schedule milestones.');
  } else if (scopeType === 'ai_ml') {
    if (!mentioned.dataSources) addMissing('Data Source & Volume', 'Source data, documents, or training inputs are not specified.', 'Drives architecture, RAG setup, and cost.');
    addMissing('Success Criteria / Accuracy', 'Expected quality, accuracy target, or evaluation criteria are omitted.', 'Required to validate reliability.');
    if (!mentioned.hostingTech) addMissing('Model & Integration Stack', 'Preferred AI model/provider and target channels are not stated.', 'Affects API cost, privacy, and deployment.');
    if (!mentioned.budget) addMissing('Budget', 'Build and ongoing API usage budget are not provided.', 'Needed to choose model tier and scope.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date or timeline is stated.', 'Needed for milestone planning.');
  } else if (scopeType === 'automation') {
    if (!mentioned.automationApps) addMissing('Connected Tools & Apps', 'Specific trigger and destination apps/APIs are not named.', 'Required to verify integration feasibility.');
    addMissing('Trigger Rules & Error Handling', 'Workflow triggers, frequency, and failure alert rules are omitted.', 'Prevents silent automation failures.');
    if (!mentioned.budget) addMissing('Budget', 'No budget or tooling spend limit is specified.', 'Needed to select platforms and scope.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target go-live date is provided.', 'Needed to plan testing and rollout.');
  } else if (scopeType === 'graphic_design') {
    if (!mentioned.designFormats) addMissing('Deliverable Formats & Dimensions', 'Required file formats (SVG, PNG, PDF, print-ready) and sizes are not specified.', 'Ensures files work across intended channels.');
    if (!mentioned.audience) addMissing('Target Audience & Brand Tone', 'Audience profile and visual references are not described.', 'Guides typography, colors, and concept direction.');
    if (!mentioned.revisions) addMissing('Concepts & Revisions', 'Initial concept count and included revision rounds are not specified.', 'Protects design scope and schedule.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed to scope concept depth.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target delivery date is provided.', 'Needed to schedule milestones.');
  } else if (project?.isFoodBusiness && !hasEcommerceScope) {
    if (!mentioned.pagesOrFeatures) addMissing('Required Pages', 'Specific pages (e.g., Home, Menu, About, Contact) are not listed.', 'Needed to structure the site.');
    if (!mentioned.menuDetails) addMissing('Menu Requirements', 'Menu format and update needs are not specified.', 'Determines CMS needs and page layout.');
    if (!mentioned.onlineOrdering) addMissing('Online Ordering / Pickup', 'Not stated whether customers can order or reserve online.', 'Changes scope, payments, and integrations.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is specified.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date is stated.', 'Needed to plan delivery.');
  } else if (hasEcommerceScope) {
    if (!mentioned.paymentGateway) addMissing('Payment Gateway', 'Specific payment provider (e.g., Razorpay, Stripe, PayPal) is not named.', 'Needed to configure checkout.');
    if (!mentioned.shipping && !/\bshipping|delivery|tax|GST\b/i.test(text)) addMissing('Shipping & Tax Rules', 'Shipping regions, rates, and tax requirements are not mentioned.', 'Required for accurate checkout totals.');
    if (!mentioned.audience) addMissing('Target Audience', 'Primary shoppers or customer segment are not described.', 'Shapes product presentation and checkout flow.');
    if (!mentioned.catalogSize) addMissing('Product Catalog Size', 'Approximate number of products and variants is not stated.', 'Affects data setup and performance.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed to scope store features.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date is stated.', 'Needed to schedule milestones.');
  } else if (scopeType === 'booking') {
    if (!mentioned.pagesOrFeatures) addMissing('Booking Flow & Services', 'Specific bookable services, durations, or appointment steps are not specified.', 'Needed to design scheduling rules.');
    addMissing('Availability & Scheduling Rules', 'Calendar hours, buffers, cancellations, and timezone handling are not stated.', 'Prevents double bookings and manual work.');
    if (!mentioned.audience) addMissing('Target Audience', 'Intended customers or users are not described.', 'Guides booking UX and messaging.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date is stated.', 'Needed to schedule milestones.');
  } else if (scopeType === 'registration' || hasRegistrationScope) {
    if (!/\b(?:individual|team|solo|group)\b/i.test(text)) {
      addMissing('Registration Mode (Individual vs. Team)', 'Not stated whether participants register individually, as teams, or both.', 'Affects form fields, validation, and team management workflows.');
    }
    if (!mentioned.registrationConfirmation && !mentioned.eventDetails && !mentioned.pagesOrFeatures) {
      addMissing('Registration Flow & Fields', 'Required attendee form fields and registration steps are not specified.', 'Core workflow needed to build forms, validation, and data storage.');
    }
    if (!mentioned.eventDetails && !mentioned.capacity) {
      addMissing('Event Details & Capacity', 'Event schedule, seat limits, and confirmation rules are not stated.', 'Affects validation, waitlists, and attendee communications.');
    }
    if (!mentioned.paymentGateway && !/\b(?:free|no\s+fee|no\s+charge)\b/i.test(text)) {
      if (/\b(?:paid|fee|ticket\s+price|tickets?\s+cost|charge|₹|\$|£|€)\b/i.test(text)) {
        addMissing('Payment Gateway', 'Paid registration/tickets were mentioned without naming a payment provider.', 'Required to process registration fees.');
      } else {
        addMissing('Registration Fee / Payment Scope', 'Not stated whether registration is free or requires online payment.', 'Determines whether payment integration is needed at all.');
      }
    }
    if (!/\badmin\s+(?:panel|dashboard)|manage\s+registrations|export\s+(?:csv|attendees)\b/i.test(text)) {
      addMissing('Admin Dashboard / Registration Management', 'Not stated whether organizers need an admin dashboard to view or export registrations.', 'Affects backend complexity, authentication, and effort.');
    }
    if (!mentioned.content) addMissing('Content & Assets', 'Owner for event copy, rules, schedule, and visuals is not specified.', 'Prevents launch delays.');
    if (!mentioned.hostingTech) addMissing('Platform & Hosting', 'Preferred platform, database, or hosting account is not stated.', 'Affects deployment and expected registration traffic.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date or event date is provided.', 'Needed to schedule milestones before registration opens.');
  } else if (scopeType === 'mobile_app') {
    if (!/\biOS|Android|cross[- ]platform|Flutter|React Native\b/i.test(text)) addMissing('Target Platforms', 'Not stated whether the app targets iOS, Android, or both.', 'Directly affects architecture and cost.');
    if (!/\bApp Store|Play Store|TestFlight\b/i.test(text)) addMissing('Store Publishing Ownership', 'Developer account and app store submission owner are not specified.', 'Required before launch deployment.');
    if (!mentioned.hostingTech) addMissing('Backend & API Setup', 'Backend, database, and integration details are absent.', 'Needed to plan technical architecture.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target release date is stated.', 'Needed to plan sprints.');
  } else if (project?.id === 'bookstore') {
    // Non-e-commerce bookstore: DO NOT assume payment gateway or shipping!
    // First clarify whether online ordering / e-commerce is part of the requested scope.
    addMissing('Online Ordering / E-commerce Scope', 'Not stated whether this bookstore site is informational (hours, location, catalog preview) or needs online ordering and checkout.', 'Determines whether payment and shipping setup are needed at all.');
    if (!mentioned.pagesOrFeatures) addMissing('Required Pages', 'Specific pages (e.g., Home, Catalog/Books, Events, About, Contact) are not listed.', 'Needed to structure the site.');
    if (!mentioned.content) addMissing('Content & Assets', 'Owner for book list, copy, and images is not specified.', 'Prevents launch delays.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date is stated.', 'Needed to schedule milestones.');
  } else if (scopeType === 'informational') {
    if (!mentioned.pagesOrFeatures) addMissing('Required Pages & Sections', 'Specific pages or content sections are not listed.', 'Needed to structure the informational site.');
    if (!mentioned.audience) addMissing('Target Audience', 'Intended readers or visitors are not described.', 'Guides messaging and navigation.');
    if (!mentioned.content) addMissing('Content & Assets', 'Owner for written copy, images, and branding is not specified.', 'Prevents launch delays.');
    if (!mentioned.hostingTech) addMissing('Platform & Hosting', 'No preferred platform, CMS, or hosting setup is mentioned.', 'Needed before architecture planning.');
    if (!mentioned.budget) addMissing('Budget', 'No budget range is provided.', 'Needed for scoping and quoting.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target launch date is stated.', 'Needed to schedule milestones.');
  } else {
    if (!mentioned.budget) addMissing('Budget', 'No budget range or spending expectation is mentioned.', 'Needed for accurate scoping and pricing.');
    if (!mentioned.deadline) addMissing('Timeline / Deadline', 'No target completion date or launch deadline was stated.', 'Needed to schedule milestones.');
    if (!mentioned.audience) addMissing('Target Audience', 'Intended users or audience are not described.', 'Guides messaging and feature priorities.');
    if (!mentioned.content && project?.isWebsite) addMissing('Content & Assets', 'Owner for written copy, images, and branding is not specified.', 'Prevents launch delays.');
    if (!mentioned.hostingTech) addMissing('Platform & Hosting', 'No preferred platform, tech stack, or hosting setup is mentioned.', 'Needed before architecture planning.');
    if (!mentioned.revisions) addMissing('Revisions & Approvals', 'Revision rounds and final sign-off owner are not specified.', 'Prevents open-ended feedback cycles.');
  }

  // Dynamically score & sort ALL genuine Missing Information items (Critical -> Important -> Optional).
  const featureCount = deliverablesChecklist.filter(
    (d) => d.status === 'Confirmed' && d.title !== project?.deliverable
  ).length;
  const priorityContext = {
    originalRequest: text,
    scopeType,
    confirmedCount: confirmedRequirements.length,
    featureCount,
    hasEcommerceScope,
    hasPayments:
      hasEcommerceScope ||
      /\b(?:online\s+payments?|payment\s+gateway|paid\s+(?:tickets?|registration)|stripe|razorpay|paypal)\b/i.test(
        text
      ),
    hasBookingOrRegistration: scopeType === 'booking' || scopeType === 'registration',
    hasMobileApp: scopeType === 'mobile_app',
    hasAiMl: scopeType === 'ai_ml',
    hasAutomation: scopeType === 'automation',
    hasBudget: mentioned.budget,
    hasDeadline: mentioned.deadline,
    hasPagesOrFeatures: mentioned.pagesOrFeatures,
    hasPurpose: mentioned.purpose,
  };

  const prioritizedMissing = sortMissingByPriority(
    missingInformation.map((item) => {
      const { priority, score, reason } = assignDynamicMissingPriority(
        item,
        priorityContext
      );
      return {
        ...item,
        priority,
        priorityScore: score,
        priorityReason: reason,
      };
    })
  );

  missingInformation.length = 0;
  missingInformation.push(...prioritizedMissing);

  // --- Stage 9: Targeted Clarification Questions (aligned with dynamic Missing priorities) ---
  const askedTopics = new Set();
  const addQuestion = (priority, relatedTopic, question, extras = {}) => {
    const key = relatedTopic.toLowerCase();
    if (askedTopics.has(key)) return;
    askedTopics.add(key);
    clarificationQuestions.push({ priority, relatedTopic, question, ...extras });
  };

  for (const c of contradictions) {
    const tLower = c.topic.toLowerCase();
    if (tLower.includes('payment')) {
      addQuestion('High', c.topic, 'How should checkout and payment work?', {
        selectionType: 'single',
        suggestedOptions: [
          'Include online payments via a payment gateway',
          'No online payments (cash on delivery / offline inquiry)',
          'Support both online and offline options',
          'Not decided yet',
        ],
        allowOther: true,
      });
    } else if (tLower.includes('platform')) {
      addQuestion('High', c.topic, 'Which platforms should be included?', {
        selectionType: 'single',
        suggestedOptions: [
          'Website only',
          'Android and iOS mobile apps only',
          'Both website and mobile apps',
          'Not decided yet',
        ],
        allowOther: true,
      });
    } else {
      addQuestion('High', c.topic, `Your request contains conflicting details regarding "${c.topic}". Which statement should we follow?`);
    }
  }
  for (const mis of missingInformation) {
    const cat = mis.category;
    const qPriority = missingPriorityToQuestionPriority(mis.priority);
    if (cat === 'Website Purpose') addQuestion(qPriority, 'Website Purpose', 'What is the main goal or business purpose of the website?');
    else if (cat === 'Website Type') addQuestion(qPriority, 'Website Type', 'What type of website do you need (e.g., portfolio, business, blog, or e-commerce)?');
    else if (cat === 'Required Pages & Features' || cat === 'Required Pages') addQuestion(qPriority, 'Pages', 'Which specific pages and core features do you need in the first release?');
    else if (cat === 'Budget') addQuestion(qPriority, 'Budget', 'What is your expected budget range for this project?');
    else if (cat === 'Timeline / Deadline') addQuestion(qPriority, 'Deadline', 'By when do you need the project completed?');
    else if (cat === 'Payment Gateway') addQuestion(qPriority, 'Payment Gateway', 'Which payment provider (e.g., Razorpay, Stripe, PayPal) should checkout support?');
    else if (cat === 'Shipping & Tax Rules') addQuestion(qPriority, 'Shipping & Taxes', 'What shipping regions, rates, and tax rules should apply at checkout?');
    else if (cat === 'Product Catalog Size') addQuestion(qPriority, 'Product Catalog', 'Roughly how many products and variants will launch initially?');
    else if (cat === 'Menu Requirements') addQuestion(qPriority, 'Menu', 'How should your menu be presented (page, downloadable PDF, or editable catalog)?');
    else if (cat === 'Online Ordering / Pickup') addQuestion(qPriority, 'Online Ordering', 'Do customers need online ordering, delivery, or table reservations?');
    else if (cat === 'Online Ordering / E-commerce Scope') addQuestion(qPriority, 'Online Ordering Scope', 'Will this website be informational (hours, location, catalog preview) or include online ordering and checkout?');
    else if (cat === 'Registration Mode (Individual vs. Team)') addQuestion(qPriority, 'Registration Mode', 'Will participants register individually, as teams, or both?');
    else if (cat === 'Registration Fee / Payment Scope') addQuestion(qPriority, 'Registration Fees', 'Is registration free, or will participants pay online during signup?');
    else if (cat === 'Admin Dashboard / Registration Management') addQuestion(qPriority, 'Admin Dashboard', 'Do organizers need an admin dashboard to view, manage, or export registrations?');
    else if (cat === 'Registration Flow & Fields') addQuestion(qPriority, 'Registration Flow', 'Which attendee fields and registration steps should the form include?');
    else if (cat === 'Event Details & Capacity') addQuestion(qPriority, 'Event Capacity', 'What event dates, seat limits, and confirmation rules apply?');
    else if (cat === 'Booking Flow & Services') addQuestion(qPriority, 'Booking Flow', 'Which specific services can customers book, and what steps should the booking flow include?');
    else if (cat === 'Availability & Scheduling Rules') addQuestion(qPriority, 'Scheduling Rules', 'What working hours, buffers, cancellations, and timezone rules apply to bookings?');
    else if (cat === 'Required Pages & Sections') addQuestion(qPriority, 'Pages', 'Which specific pages and content sections do you need on the informational site?');
    else if (cat === 'Data Source & Volume') addQuestion(qPriority, 'Data Sources', 'What data sources or documents will the AI system use, and how large are they?');
    else if (cat === 'Success Criteria / Accuracy') addQuestion(qPriority, 'Success Criteria', 'How will you measure accuracy or success for the AI output?');
    else if (cat === 'Connected Tools & Apps') addQuestion(qPriority, 'Integrations', 'Which specific apps, tools, or APIs should the automation connect?');
    else if (cat === 'Trigger Rules & Error Handling') addQuestion(qPriority, 'Automation Rules', 'What should trigger the workflow, and how should errors be reported?');
    else if (cat === 'Deliverable Formats & Dimensions') addQuestion(qPriority, 'Deliverable Formats', 'Which file formats and dimensions do you need (digital, print, vector)?');
    else if (cat === 'Concepts & Revisions' || cat === 'Revisions & Approvals') addQuestion(qPriority, 'Approvals', 'How many revision rounds should be included, and who gives final sign-off?');
    else if (cat === 'Content & Assets') addQuestion(qPriority, 'Content & Assets', 'Will you provide written copy and images, or should we include content creation?');
    else if (cat === 'Platform & Hosting')
      addQuestion(
        qPriority,
        'Hosting',
        'Do you already have a domain and hosting account, or would you like us to arrange them?',
        {
          selectionType: 'single',
          suggestedOptions: [
            'Domain and hosting are already available.',
            'Domain is available, but hosting is needed.',
            'Both domain and hosting need to be arranged.',
            'Not decided yet.',
          ],
          allowOther: true,
        }
      );
    else if (cat === 'Model & Integration Stack')
      addQuestion(qPriority, 'AI Stack', 'Do you have a preferred AI model, API provider, or deployment platform?');
    else if (cat === 'Backend & API Setup')
      addQuestion(
        qPriority,
        'Backend & API',
        'Do you have a preferred backend, database, or cloud hosting setup?',
        {
          selectionType: 'single',
          suggestedOptions: [
            'I have an existing backend and database.',
            'I need a new backend and database.',
            'I have a preferred technology stack.',
            'I need your recommendation.',
            'Not decided yet.',
          ],
          allowOther: true,
        }
      );
    else if (cat === 'Target Platforms') addQuestion(qPriority, 'Target Platforms', 'Should the mobile app launch on iOS, Android, or both?');
    else if (cat === 'Store Publishing Ownership') addQuestion(qPriority, 'Delivery Method', 'Who will manage App Store / Play Store accounts and publishing?');
    else if (cat.includes('Target Audience')) addQuestion(qPriority, 'Target Audience', 'Who is the primary audience this project is built for?');
  }
  for (const unc of unclearRequirements) {
    if (unc.category === 'Timeline') addQuestion('High', 'Timeline', 'What exact calendar date are you targeting instead of an approximate window?');
    else if (unc.category === 'Budget') addQuestion('High', 'Budget', 'What numeric budget range would you like to stay within?');
    else if (unc.category === 'Pages') addQuestion('High', 'Pages', 'Which exact pages do you need in the initial release?');
    else if (unc.category === 'Optional Scope') addQuestion('High', 'Optional Scope', 'Should the conditional feature be included in this release or deferred?');
    else if (unc.category === 'Content / Task Ownership') addQuestion('Medium', 'Content Ownership', 'Who should take responsibility for the undecided content or setup tasks?');
    else if (unc.category === 'Technical Requirement') addQuestion('High', 'Technical Details', 'Which specific system, API, or platform should we integrate with?');
    else if (unc.category === 'Quantity / Scale')
      addQuestion(
        'Medium',
        'Expected Scale',
        `You mentioned "${unc.evidence}" — what exact number or expected upper limit should we plan for?`
      );
    else if (unc.category === 'Design Expectations') addQuestion('Low', 'Design References', 'Could you share 2–3 reference examples that capture your preferred direction?');
  }
  for (const v of vagueWords) {
    if (v.phrase.toLowerCase() === 'modern' || v.phrase.toLowerCase() === 'attractive') {
      addQuestion('Low', 'Design References', v.suggestedQuestion);
    }
  }

  const understandingSummary = project
    ? `Client requested a ${project.label.toLowerCase()}. Extracted ${confirmedRequirements.length} explicit requirement${confirmedRequirements.length === 1 ? '' : 's'}, ${unclearRequirements.length} partially specified / unclear item${unclearRequirements.length === 1 ? '' : 's'}, ${missingInformation.length} missing relevant detail${missingInformation.length === 1 ? '' : 's'}, and ${vagueWords.length} vague expression${vagueWords.length === 1 ? '' : 's'}${contradictions.length > 0 ? ` (${contradictions.length} contradiction flagged for review)` : ''}.`
    : `Client submitted a project inquiry with ${confirmedRequirements.length} confirmed and ${missingInformation.length} missing relevant details.`;

  return {
    understandingSummary,
    confirmedRequirements,
    unclearRequirements,
    missingInformation,
    vagueWords,
    deliverablesChecklist,
    constraints,
    deadlines,
    responsibilities,
    contradictions,
    clarificationQuestions,
  };
}
