// Reusable, context-aware Dynamic Missing Information Priority System.
// Assigns Critical | Important | Optional based on:
//   - Effective project scope & domain (e.g. ecommerce, mobile_app, registration, informational, business, portfolio)
//   - Explicitly requested features & complexity
//   - Information already provided by the client
//   - Execution impact derived semantically from the missing item itself
//
// Zero hardcoded per-request outputs. Works identically for mock-generated items
// and arbitrary LLM-generated missing categories (plus invalid-priority fallback!).

export const ALLOWED_MISSING_PRIORITIES = Object.freeze([
  'Critical',
  'Important',
  'Optional',
]);

export const MISSING_PRIORITY_RANK = Object.freeze({
  Critical: 0,
  Important: 1,
  Optional: 2,
});

export function missingPriorityToQuestionPriority(missingPriority) {
  if (missingPriority === 'Critical') return 'High';
  if (missingPriority === 'Optional') return 'Low';
  return 'Medium';
}

export function normalizeMissingPriorityValue(rawPriority) {
  if (typeof rawPriority !== 'string') return { value: null, mappedFromSynonym: false };
  const cleaned = rawPriority.trim().toLowerCase();
  if (cleaned === 'critical') return { value: 'Critical', mappedFromSynonym: false };
  if (cleaned === 'important') return { value: 'Important', mappedFromSynonym: false };
  if (cleaned === 'optional') return { value: 'Optional', mappedFromSynonym: false };
  if (cleaned === 'high') return { value: 'Critical', mappedFromSynonym: true };
  if (cleaned === 'medium') return { value: 'Important', mappedFromSynonym: true };
  if (cleaned === 'low') return { value: 'Optional', mappedFromSynonym: true };
  return { value: null, mappedFromSynonym: false };
}

// Infers project context dynamically from the original text & validated extracted data
// so resultValidator.js can also score arbitrary AI-returned missing items accurately.
export function inferPriorityContext({
  originalRequest = '',
  scopeType = null,
  confirmedCount = 0,
  featureCount = 0,
  hasEcommerceScope = false,
  hasPayments = false,
  hasBookingOrRegistration = false,
  hasMobileApp = false,
  hasAiMl = false,
  hasAutomation = false,
  hasBudget = false,
  hasDeadline = false,
  hasPagesOrFeatures = false,
  hasPurpose = false,
} = {}) {
  const text = (originalRequest || '').toLowerCase();

  const inferredEcommerce =
    hasEcommerceScope ||
    scopeType === 'ecommerce' ||
    /\b(?:e-?commerce|online\s+store|online\s+shop|online\s+ordering|shopping\s+cart|cart|checkout|buy\s+online|sell\s+(?:[a-z]+\s+){0,3}online|shopify|woocommerce)\b/i.test(
      text
    );

  const inferredPayments =
    hasPayments ||
    inferredEcommerce ||
    /\b(?:online\s+payments?|payment\s+gateway|paid\s+(?:tickets?|registration|plans?|subscriptions?)|stripe|razorpay|paypal|ticket\s+fees?)\b/i.test(
      text
    );

  const inferredMobile =
    hasMobileApp ||
    scopeType === 'mobile_app' ||
    /\b(?:mobile|ios|android|flutter|react\s+native)\s+app(?:lication)?\b/i.test(text);

  const inferredRegistration =
    hasBookingOrRegistration ||
    scopeType === 'registration' ||
    scopeType === 'booking' ||
    /\b(?:event\s+registration|registration\s+(?:website|portal|form|page|system)|register\s+for|sign[- ]?up\s+for\s+(?:the\s+)?event|booking\s+(?:website|system|calendar|platform)|appointment\s+scheduling)\b/i.test(
      text
    );

  const inferredAi =
    hasAiMl ||
    scopeType === 'ai_ml' ||
    /\b(?:ai|llm|rag|machine\s+learning|chatbot|sentiment\s+analysis)\b/i.test(text);

  const inferredAutomation =
    hasAutomation ||
    scopeType === 'automation' ||
    /\b(?:workflow\s+)?automation|\bautomate\b|\b(?:zapier|make\.com|n8n)\b/i.test(text);

  const inferredPortfolio =
    scopeType === 'portfolio' || /\b(?:portfolio|photography)\s+website\b/i.test(text);

  const inferredInformational =
    scopeType === 'informational' ||
    /\b(?:informational|brochure|company\s+profile|documentation|nonprofit|blog)\s+(?:website|site)\b/i.test(
      text
    );

  const inferredGeneric =
    scopeType === 'generic_website' ||
    (!inferredEcommerce &&
      !inferredMobile &&
      !inferredRegistration &&
      !inferredAi &&
      !inferredAutomation &&
      !inferredPortfolio &&
      !inferredInformational &&
      /\bwebsite\b/i.test(text) &&
      text.trim().split(/\s+/).length <= 8);

  const isSimpleSite =
    (inferredPortfolio || inferredInformational || scopeType === 'business') &&
    !inferredEcommerce &&
    !inferredMobile &&
    !inferredAi &&
    !inferredAutomation &&
    featureCount <= 2;

  const isComplexProject =
    inferredEcommerce ||
    inferredMobile ||
    inferredAi ||
    inferredAutomation ||
    featureCount >= 4 ||
    confirmedCount >= 7;

  return {
    scopeType: scopeType || 'general',
    confirmedCount,
    featureCount,
    hasEcommerceScope: inferredEcommerce,
    hasPayments: inferredPayments,
    hasBookingOrRegistration: inferredRegistration,
    hasMobileApp: inferredMobile,
    hasAiMl: inferredAi,
    hasAutomation: inferredAutomation,
    isSimpleSite,
    isComplexProject,
    hasBudget,
    hasDeadline,
    hasPagesOrFeatures,
    hasPurpose,
  };
}

// Evaluates execution impact dynamically for any Missing Information item.
// Returns { priority: 'Critical' | 'Important' | 'Optional', score: number, reason: string }.
export function assignDynamicMissingPriority(item, rawContext = {}) {
  const ctx = inferPriorityContext(rawContext);
  const category = (item?.category || '').toLowerCase();
  const statement = (item?.statement || '').toLowerCase();
  const impact = (item?.impact || '').toLowerCase();
  const combined = `${category} ${statement} ${impact}`;

  let score = 45;
  let reason = 'Helps refine project execution and planning.';

  // 1. Core project definition (cannot estimate or begin without these)
  if (
    /\b(?:primary deliverable|website purpose|project purpose|website type|project type|required pages?\s*&\s*features|core features?)\b/.test(
      combined
    )
  ) {
    score = ctx.confirmedCount <= 2 || !ctx.hasPurpose ? 92 : 76;
    reason =
      'Defines what is being built and is essential before scoping or starting work.';
  }
  // 2. Scope-determining decisions (e.g., whether a bookstore needs online ordering or free vs paid registration)
  else if (
    /\b(?:online ordering\s*\/?\s*e-?commerce scope|online ordering\s*\/?\s*pickup|ticket pricing|registration fee\s*\/?\s*payment scope|free vs\.?\s*paid)\b/.test(
      combined
    )
  ) {
    score = 88;
    reason =
      'Determines whether payments, checkout, and backend workflows are part of scope.';
  }
  // 3. Payment gateway / checkout integration
  else if (/\bpayment gateway|payment provider|payments?\b/.test(combined)) {
    if (ctx.hasPayments || ctx.hasEcommerceScope) {
      score = 90;
      reason =
        'Essential to configure checkout and accept transactions before launch.';
    } else {
      score = 30;
      reason =
        'Only relevant if online payments are later added to scope.';
    }
  }
  // 4. Mobile target platforms (iOS / Android)
  else if (/\btarget platforms?|ios|android|cross[- ]platform\b/.test(combined)) {
    if (ctx.hasMobileApp) {
      score = 94;
      reason =
        'Directly determines mobile architecture, tooling, and build estimate.';
    } else {
      score = 55;
      reason = 'Affects compatibility and testing across target devices.';
    }
  }
  // 5. Registration / Booking core flow & fields
  else if (
    /\b(?:registration flow|registration fields|event details|booking flow|bookable services)\b/.test(
      combined
    )
  ) {
    score = ctx.hasBookingOrRegistration ? 88 : 60;
    reason =
      'Core user workflow required to design forms, validation, and data handling.';
  }
  // 6. Data source / AI inputs or Automation connected apps
  else if (/\b(?:data source|training inputs|connected tools|destination apps)\b/.test(combined)) {
    score = ctx.hasAiMl || ctx.hasAutomation ? 90 : 62;
    reason =
      'Required to confirm technical feasibility, architecture, and integration effort.';
  }
  // 7. Required pages / sections (when not yet listed)
  else if (/\brequired pages?|pages?\s*&\s*sections?\b/.test(combined)) {
    score = ctx.hasPagesOrFeatures ? 52 : 78;
    reason =
      'Needed to define site structure, navigation, and initial build estimate.';
  }
  // 8. Budget
  else if (/\bbudget|spending range|pricing\b/.test(combined)) {
    if (ctx.isComplexProject || ctx.hasPagesOrFeatures || ctx.hasDeadline) {
      score = 84;
      reason =
        'Essential to align scope, feature depth, and quoting before kickoff.';
    } else {
      score = 72;
      reason =
        'Needed to confirm feasible scope and provide an accurate estimate.';
    }
  }
  // 9. Timeline / Deadline
  else if (/\btimeline|deadline|launch date|release date|go-live date\b/.test(combined)) {
    if (ctx.isComplexProject || ctx.hasBudget || ctx.hasPagesOrFeatures) {
      score = 80;
      reason =
        'Needed to plan milestones, capacity, and delivery commitments.';
    } else {
      score = 62;
      reason =
        'Important for scheduling delivery and coordinating client handoffs.';
    }
  }
  // 10. Shipping, tax & fulfillment rules (e-commerce / physical goods)
  else if (/\bshipping|tax|fulfillment|delivery rules?\b/.test(combined)) {
    score = ctx.hasEcommerceScope ? 64 : 32;
    reason =
      'Significantly affects checkout totals, compliance, and fulfillment setup.';
  }
  // 11. Backend / API / Platform / Hosting
  else if (/\b(?:backend|api setup|model\s*&\s*integration|platform\s*&\s*hosting|hosting)\b/.test(combined)) {
    if (ctx.hasMobileApp || ctx.hasAiMl || ctx.hasAutomation) {
      score = 76;
      reason =
        'Critical technical decision affecting architecture, security, and cost.';
    } else if (ctx.isSimpleSite) {
      score = 50;
      reason =
        'Important for deployment and maintenance, though manageable with standard options.';
    } else {
      score = 60;
      reason =
        'Affects implementation stack, deployment workflow, and ongoing cost.';
    }
  }
  // 12. Scheduling rules / event capacity / automation triggers / AI evaluation / store publishing
  else if (
    /\b(?:scheduling rules|capacity|confirmation|trigger rules|error handling|success criteria|accuracy|store publishing|menu requirements)\b/.test(
      combined
    )
  ) {
    score = 62;
    reason =
      'Significantly affects reliability, operations, and post-launch maintenance.';
  }
  // 13. Content & Assets ownership
  else if (/\bcontent\s*&?\s*assets?|copy|images?|written content\b/.test(combined)) {
    score = ctx.hasDeadline ? 68 : 54;
    reason =
      'Affects design turnaround, build schedule, and whether copywriting is in scope.';
  }
  // 14. Deliverable formats & dimensions (graphic design)
  else if (/\bdeliverable formats?|dimensions|file formats?\b/.test(combined)) {
    score = 66;
    reason =
      'Important to produce print-ready or channel-specific files without rework.';
  }
  // 15. Product catalog size (contextual: Optional unless complex/scale-sensitive!)
  else if (/\b(?:product\s+)?catalog size|number of products|variants\b/.test(combined)) {
    score = ctx.featureCount >= 4 || ctx.hasDeadline ? 52 : 34;
    reason =
      ctx.featureCount >= 4 || ctx.hasDeadline
        ? 'Impacts migration effort, filtering performance, and timeline.'
        : 'Useful for data entry planning and can be finalized after initial scoping.';
  }
  // 16. Target audience / brand tone / revisions & approvals (typically Optional on simple sites, Important on design/complex)
  else if (/\b(?:target audience|brand tone|visual references?)\b/.test(combined)) {
    score = ctx.isComplexProject ? 46 : 30;
    reason =
      'Useful context to refine messaging and design direction after initial scoping.';
  } else if (/\b(?:revisions?|approvals?|concepts?|sign[- ]off)\b/.test(combined)) {
    score = ctx.isComplexProject ? 50 : 32;
    reason =
      'Helpful to agree on before design reviews, without blocking initial planning.';
  }

  // Slight completeness nudge: when a client provides almost no context, avoid burying essentials.
  if (ctx.confirmedCount <= 1 && score >= 60) {
    score += 6;
  }

  const priority = score >= 75 ? 'Critical' : score >= 45 ? 'Important' : 'Optional';
  return { priority, score, reason };
}

export function sortMissingByPriority(items) {
  return [...items].sort((a, b) => {
    const rankA = MISSING_PRIORITY_RANK[a.priority] ?? 1;
    const rankB = MISSING_PRIORITY_RANK[b.priority] ?? 1;
    if (rankA !== rankB) return rankA - rankB;
    const scoreA = typeof a.priorityScore === 'number' ? a.priorityScore : 50;
    const scoreB = typeof b.priorityScore === 'number' ? b.priorityScore : 50;
    return scoreB - scoreA;
  });
}

export function countMissingPriorities(items) {
  return (items || []).reduce(
    (acc, item) => {
      if (item.priority === 'Critical') acc.critical += 1;
      else if (item.priority === 'Optional') acc.optional += 1;
      else acc.important += 1;
      return acc;
    },
    { critical: 0, important: 0, optional: 0 }
  );
}
