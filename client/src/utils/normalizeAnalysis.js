// Single-source-of-truth adapter mapping POST /api/analyze JSON (or offline mock output)
// into the exact shape consumed by BOTH the Analysis Results Workspace and Editable Brief tab.
// Never promotes missing, unclear, or unverified findings to Confirmed.

const PRIORITY_TO_GROUP = {
  High: 'Critical',
  Medium: 'Important',
  Low: 'Optional',
};

export function isVerifiedConfirmedItem(item) {
  return (
    item?.status === 'Confirmed' &&
    item?.evidenceVerified !== false &&
    item?.needsReview !== true &&
    item?.conflictFlagged !== true &&
    item?.unsupportedClaim !== true
  );
}

function joinOrTbc(items) {
  if (!Array.isArray(items) || items.length === 0) return 'To be confirmed';
  const cleaned = items.filter((item) => typeof item === 'string' && item.trim().length > 0);
  return cleaned.length > 0 ? cleaned.join('; ') : 'To be confirmed';
}

const MISSING_PRIORITY_RANK = {
  Critical: 0,
  Important: 1,
  Optional: 2,
};

function normalizeMissingPriority(raw) {
  if (typeof raw !== 'string') return 'Important';
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'critical' || cleaned === 'high') return 'Critical';
  if (cleaned === 'optional' || cleaned === 'low') return 'Optional';
  return 'Important';
}

function cleanPrefix(text, prefixRegex) {
  if (typeof text !== 'string') return '';
  return text.replace(prefixRegex, '').replace(/\.$/, '').trim();
}

function deriveScaleLabel(unclearOrConfirmedQuantities) {
  if (unclearOrConfirmedQuantities.length === 1) {
    const raw = `${unclearOrConfirmedQuantities[0].statement} ${unclearOrConfirmedQuantities[0].evidence || ''}`.toLowerCase();
    if (/\bparticipants?\b/.test(raw)) return 'Expected Participants';
    if (/\battendees?\b/.test(raw)) return 'Expected Attendees';
    if (/\bregistrations?\b/.test(raw)) return 'Expected Registrations';
    if (/\bproducts?\b/.test(raw)) return 'Product Catalog Size';
    if (/\blanguages?\b/.test(raw)) return 'Languages';
    if (/\busers?\b/.test(raw)) return 'Expected Users';
    if (/\bcustomers?\b/.test(raw)) return 'Expected Customers';
  }
  return 'Scale & Quantities';
}

function formatQuantityValue(item) {
  const raw = cleanPrefix(
    item.statement,
    /^(?:approximate\s+quantity|specified\s+quantity)\s*:\s*/i
  );
  if (!raw) return item.evidence || 'To be confirmed';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

// Dynamically organizes ALL extracted verified Confirmed, Unclear, and core Missing findings
// into meaningful project-brief fields — without forcing every project into the same fixed layout
// and without silently dropping any finding!
function buildStructuredBriefFields({
  confirmedRequirements,
  unclearRequirements,
  deadlines,
  constraints,
  responsibilities,
  contradictions = [],
  brief,
}) {
  const verifiedConfirmed = confirmedRequirements.filter(isVerifiedConfirmedItem);
  // Conflicted findings (valid quote, unresolved contradiction!) are NEVER promoted to Confirmed,
  // and must stay visible under Conflicting Requirements (Needs Review) regardless of category.
  const conflictedFromConfirmed = confirmedRequirements.filter(
    (item) => item?.conflictFlagged === true
  );
  const allUnclear = [];
  const seenUnclearKeys = new Set();
  for (const item of [...unclearRequirements, ...conflictedFromConfirmed]) {
    if (!item) continue;
    const idKey = item.id ? `id::${item.id}` : null;
    const contentKey = `txt::${(item.category || '').toLowerCase()}::${(item.statement || '').toLowerCase()}::${(item.sourceQuote || item.evidence || '').toLowerCase()}`;
    if ((idKey && seenUnclearKeys.has(idKey)) || seenUnclearKeys.has(contentKey)) {
      continue;
    }
    if (idKey) seenUnclearKeys.add(idKey);
    seenUnclearKeys.add(contentKey);
    allUnclear.push(item);
  }
  const consumedConfirmedIds = new Set();
  const consumedUnclearIds = new Set();

  const takeConfirmed = (predicate) => {
    const matches = verifiedConfirmed.filter(
      (item) => !consumedConfirmedIds.has(item.id) && predicate(item)
    );
    matches.forEach((m) => consumedConfirmedIds.add(m.id));
    return matches;
  };

  // Non-conflicted unclear items are bucketed by category below;
  // conflictFlagged items are always reserved for the dedicated bf-conflicts section
  // so conflict visibility never depends on a predefined category regex or risks being dropped.
  const takeUnclear = (predicate, { includeConflicted = false } = {}) => {
    const matches = allUnclear.filter(
      (item) =>
        !consumedUnclearIds.has(item.id) &&
        (includeConflicted || item?.conflictFlagged !== true) &&
        predicate(item)
    );
    matches.forEach((m) => consumedUnclearIds.add(m.id));
    return matches;
  };

  const fields = [];

  // 1. Project Type
  const projectTypeItems = takeConfirmed((i) =>
    /^(?:primary deliverable|project type)$/i.test(i.category)
  );
  if (projectTypeItems.length > 0) {
    const value = projectTypeItems
      .map((i) => cleanPrefix(i.statement, /^requested project\s*:\s*/i))
      .join('; ');
    fields.push({
      id: 'bf-type',
      label: 'Project Type',
      value,
      status: 'Confirmed',
      evidence: projectTypeItems[0].sourceQuote || projectTypeItems[0].evidence || null,
    });
  }

  // 2. Project / Event Name (only when present)
  const nameItems = takeConfirmed((i) =>
    /\b(?:project\s*\/?\s*event\s+name|project\s+name|event\s+name|product\s+name)\b/i.test(
      i.category
    )
  );
  if (nameItems.length > 0) {
    fields.push({
      id: 'bf-name',
      label: nameItems[0].category || 'Project / Event Name',
      value: nameItems
        .map((i) => cleanPrefix(i.statement, /^project\s*\/?\s*event\s+name\s*:\s*/i))
        .join('; '),
      status: 'Confirmed',
      evidence: nameItems[0].sourceQuote || nameItems[0].evidence || null,
    });
  }

  // 3. Project Purpose (only when present)
  const purposeItems = takeConfirmed((i) => /\bpurpose|goal|objective\b/i.test(i.category));
  if (purposeItems.length > 0) {
    fields.push({
      id: 'bf-purpose',
      label: 'Project Purpose',
      value: purposeItems
        .map((i) => cleanPrefix(i.statement, /^project purpose\s*:\s*/i))
        .join('; '),
      status: 'Confirmed',
      evidence: purposeItems[0].sourceQuote || purposeItems[0].evidence || null,
    });
  }

  // 4. Target Audience (core field)
  const audienceItems = takeConfirmed((i) => /\baudience\b/i.test(i.category));
  const unclearAudience = takeUnclear((i) => /\baudience\b/i.test(i.category));
  const hasBriefAudience =
    typeof brief.targetAudience === 'string' &&
    brief.targetAudience.trim().length > 0 &&
    brief.targetAudience !== 'To be confirmed';

  fields.push({
    id: 'bf-audience',
    label: 'Target Audience',
    value:
      audienceItems.length > 0
        ? audienceItems
            .map((i) => cleanPrefix(i.statement, /^target audience(?:\s*\/\s*user role)?\s*:\s*/i))
            .join('; ')
        : hasBriefAudience
          ? cleanPrefix(brief.targetAudience, /^target audience(?:\s*\/\s*user role)?\s*:\s*/i)
          : unclearAudience.length > 0
            ? unclearAudience.map((i) => i.statement).join('; ')
            : 'To be confirmed',
    status:
      audienceItems.length > 0 || hasBriefAudience
        ? 'Confirmed'
        : unclearAudience.length > 0
          ? 'Unclear'
          : 'Missing',
    evidence:
      audienceItems[0]?.sourceQuote ||
      audienceItems[0]?.evidence ||
      unclearAudience[0]?.evidence ||
      null,
  });

  // 5. Functional Requirements (core field — per-item quotes preserved so one quote is NEVER misattributed!)
  const functionalConfirmed = takeConfirmed((i) =>
    /\b(?:pages?|functionality|feature|integration|automation|authentication|lead capture|e-?commerce|payments?|marketing|scheduling|content|ordering|communication|messaging|admin|data export|workflow|branding|design deliverable|localization|ui|reporting|api)\b/i.test(
      i.category
    )
  );
  const functionalUnclear = takeUnclear((i) =>
    /\b(?:optional scope|pages?|technical requirement|design expectations|payment|payments|e-?commerce|functionality|feature|platform|integration)\b/i.test(
      i.category
    )
  );
  const functionalItems = [
    ...functionalConfirmed.map((i) => ({
      text: i.statement,
      status: 'Confirmed',
      evidence: i.sourceQuote || i.evidence || null,
    })),
    ...functionalUnclear.map((i) => ({
      text: `${i.statement} (To be confirmed)`,
      status: 'Unclear',
      evidence: i.sourceQuote || i.evidence || null,
    })),
  ];
  const functionalParts = functionalItems.map((it) => it.text);

  fields.push({
    id: 'bf-features',
    label: 'Functional Requirements',
    value: functionalParts.length > 0 ? joinOrTbc(functionalParts) : 'To be confirmed',
    status:
      functionalConfirmed.length > 0
        ? 'Confirmed'
        : functionalUnclear.length > 0
          ? 'Unclear'
          : 'Missing',
    // Avoid attaching the 1st item's quote (e.g. "browse restaurants") to the entire multi-item block!
    evidence: functionalItems.length === 1 ? functionalItems[0].evidence : null,
    items: functionalItems.length > 1 ? functionalItems : undefined,
  });

  // 6. Non-Functional Requirements (only when present)
  const nfrItems = takeConfirmed((i) =>
    /\b(?:responsiveness|security|performance|accessibility)\b/i.test(i.category)
  );
  if (nfrItems.length > 0) {
    const nfrEntries = nfrItems.map((i) => ({
      text: i.statement,
      status: 'Confirmed',
      evidence: i.sourceQuote || i.evidence || null,
    }));
    fields.push({
      id: 'bf-nonfunctional',
      label: 'Non-Functional Requirements',
      value: nfrItems.map((i) => i.statement).join('; '),
      status: 'Confirmed',
      evidence: nfrEntries.length === 1 ? nfrEntries[0].evidence : null,
      items: nfrEntries.length > 1 ? nfrEntries : undefined,
    });
  }

  // 7. Platform & Technology (only when explicitly stated)
  const techItems = takeConfirmed((i) =>
    /\b(?:platform|technology|stack|hosting)\b/i.test(i.category)
  );
  if (techItems.length > 0) {
    const techEntries = techItems.map((i) => ({
      text: i.statement,
      status: 'Confirmed',
      evidence: i.sourceQuote || i.evidence || null,
    }));
    fields.push({
      id: 'bf-platform',
      label: 'Platform & Technology',
      value: techItems.map((i) => i.statement).join('; '),
      status: 'Confirmed',
      evidence: techEntries.length === 1 ? techEntries[0].evidence : null,
      items: techEntries.length > 1 ? techEntries : undefined,
    });
  }

  // 8. Scale / Quantities (preserves Unclear items like "approximately 500 participants" as Unclear / To be confirmed!)
  const qtyConfirmed = takeConfirmed((i) => /\bquantity|scale|capacity\b/i.test(i.category));
  const qtyUnclear = takeUnclear((i) => /\bquantity|scale|capacity\b/i.test(i.category));
  const allQty = [...qtyConfirmed, ...qtyUnclear];
  if (allQty.length > 0) {
    fields.push({
      id: 'bf-scale',
      label: deriveScaleLabel(allQty),
      value: allQty.map(formatQuantityValue).join('; '),
      status: qtyUnclear.length > 0 ? 'Unclear' : 'Confirmed',
      evidence: allQty[0].sourceQuote || allQty[0].evidence || null,
    });
  }

  // 9. Revisions & Approvals (only when explicitly stated)
  const revisionItems = takeConfirmed((i) => /\brevisions?|approvals?\b/i.test(i.category));
  if (revisionItems.length > 0) {
    fields.push({
      id: 'bf-revisions',
      label: 'Revisions & Approvals',
      value: revisionItems.map((i) => i.statement).join('; '),
      status: 'Confirmed',
      evidence: revisionItems[0].sourceQuote || revisionItems[0].evidence || null,
    });
  }

  // Consume deadline/budget/responsibility mirrors from confirmedRequirements so nothing repeats
  takeConfirmed((i) =>
    /\b(?:deadline|timeline|feedback response time|review\s*\/?\s*approval period|revision turnaround|post-launch support|milestone)\b/i.test(
      i.category
    )
  );
  takeConfirmed((i) => /\bbudget\b/i.test(i.category));
  const responsibilityConfirmedMirrors = takeConfirmed((i) =>
    /\bresponsibility|content ownership\b/i.test(i.category)
  );
  const unclearTimelineMirrors = takeUnclear((i) => /\btimeline|deadline\b/i.test(i.category));
  const unclearBudgetMirrors = takeUnclear((i) => /\bbudget\b/i.test(i.category));
  const unclearRespMirrors = takeUnclear((i) =>
    /\bresponsibility|ownership\b/i.test(i.category)
  );

  // 10. Timeline & Deadlines (core field — preserves ALL distinct confirmed & unclear timelines!)
  const verifiedDeadlineItems = deadlines.filter(isVerifiedConfirmedItem);
  const unclearDeadlineItems = deadlines.filter((d) => d.status === 'Unclear');
  const deadlineParts = [
    ...verifiedDeadlineItems.map((d) => `${d.label}: ${d.statedDate}`),
    ...unclearDeadlineItems.map((d) => `${d.label}: ${d.statedDate}`),
  ];
  if (deadlineParts.length === 0 && unclearTimelineMirrors.length > 0) {
    deadlineParts.push(...unclearTimelineMirrors.map((u) => u.statement));
  }

  const deadlineEntries = [
    ...verifiedDeadlineItems.map((d) => ({
      text: `${d.label}: ${d.statedDate}`,
      status: 'Confirmed',
      evidence: d.sourceQuote || d.evidence || null,
    })),
    ...unclearDeadlineItems.map((d) => ({
      text: `${d.label}: ${d.statedDate}`,
      status: 'Unclear',
      evidence: d.sourceQuote || d.evidence || null,
    })),
  ];

  fields.push({
    id: 'bf-deadline',
    label: 'Timeline & Deadlines',
    value: deadlineParts.length > 0 ? joinOrTbc(deadlineParts) : 'To be confirmed',
    status:
      verifiedDeadlineItems.length > 0 && unclearDeadlineItems.length === 0
        ? 'Confirmed'
        : deadlineParts.length > 0
          ? 'Unclear'
          : 'Missing',
    evidence:
      deadlineEntries.length === 1
        ? deadlineEntries[0].evidence
        : deadlineEntries.length === 0
          ? unclearTimelineMirrors[0]?.evidence || null
          : null,
    items: deadlineEntries.length > 1 ? deadlineEntries : undefined,
  });

  // 11. Budget (core field — strip stray trailing commas/punctuation while preserving currency formatting)
  const hasVerifiedBudget =
    typeof brief.budget === 'string' &&
    brief.budget.trim().length > 0 &&
    brief.budget !== 'To be confirmed';
  fields.push({
    id: 'bf-budget',
    label: 'Budget',
    value: hasVerifiedBudget
      ? cleanPrefix(brief.budget, /^stated budget(?:\s+range)?\s*:\s*/i).replace(
          /[,;:\s]+$/,
          ''
        )
      : unclearBudgetMirrors.length > 0
        ? unclearBudgetMirrors.map((u) => u.statement).join('; ')
        : 'To be confirmed',
    status: hasVerifiedBudget
      ? 'Confirmed'
      : unclearBudgetMirrors.length > 0
        ? 'Unclear'
        : 'Missing',
    evidence: unclearBudgetMirrors[0]?.evidence || null,
  });

  // 12. Constraints (core field — non-budget, non-deadline constraints kept cleanly)
  const verifiedConstraintsList = constraints
    .filter(
      (c) =>
        isVerifiedConfirmedItem(c) &&
        !/\bbudget\b/i.test(c.label)
    )
    .map((c) => `${c.label}: ${c.detail}`);
  const unclearConstraintsList = constraints
    .filter((c) => c.status === 'Unclear' && !/\bbudget\b/i.test(c.label))
    .map((c) => `${c.label}: ${c.detail}`);
  const allConstraintParts = [...verifiedConstraintsList, ...unclearConstraintsList];

  fields.push({
    id: 'bf-constraints',
    label: 'Constraints',
    value: allConstraintParts.length > 0 ? joinOrTbc(allConstraintParts) : 'To be confirmed',
    status:
      verifiedConstraintsList.length > 0
        ? 'Confirmed'
        : unclearConstraintsList.length > 0
          ? 'Unclear'
          : 'Missing',
    evidence: null,
  });

  // 13. Responsibilities (core field — preserves both Confirmed & Unclear owners!)
  const verifiedResponsibilitiesList = responsibilities
    .filter(isVerifiedConfirmedItem)
    .map((r) => `${r.label} (${r.owner})`);
  const unclearResponsibilitiesList = responsibilities
    .filter((r) => r.status === 'Unclear')
    .map((r) => `${r.label}: ${r.owner}`);
  const respFallbackConfirmed =
    verifiedResponsibilitiesList.length === 0
      ? responsibilityConfirmedMirrors.map((i) => i.statement)
      : [];
  const respFallbackUnclear =
    unclearResponsibilitiesList.length === 0
      ? unclearRespMirrors.map((i) => i.statement)
      : [];
  const allRespParts = [
    ...verifiedResponsibilitiesList,
    ...respFallbackConfirmed,
    ...unclearResponsibilitiesList.map((t) => `Pending — ${t}`),
    ...respFallbackUnclear.map((t) => `Pending — ${t}`),
  ];

  fields.push({
    id: 'bf-responsibilities',
    label: 'Responsibilities',
    value: allRespParts.length > 0 ? joinOrTbc(allRespParts) : 'To be confirmed',
    status:
      verifiedResponsibilitiesList.length > 0 || respFallbackConfirmed.length > 0
        ? 'Confirmed'
        : allRespParts.length > 0
          ? 'Unclear'
          : 'Missing',
    evidence: null,
  });

  // 14. Conflicting Requirements (Needs Review) — category-independent guarantee!
  //     Surfaces every conflictFlagged item (plus any standalone contradiction not already
  //     represented by a conflictFlagged entry) with original conflict details and evidence.
  const conflictFlaggedItems = takeUnclear(
    (i) => i?.conflictFlagged === true,
    { includeConflicted: true }
  );
  const conflictEntries = conflictFlaggedItems.map((i) => ({
    text: i.conflictTopic
      ? `${i.statement} (Conflict: ${i.conflictTopic})`
      : i.statement,
    status: 'Unclear',
    evidence: i.sourceQuote || i.evidence || null,
    conflictFlagged: true,
    conflictTopic: i.conflictTopic || null,
    needsReview: true,
  }));

  const coveredConflictTopics = new Set(
    conflictFlaggedItems
      .map((i) => String(i.conflictTopic || '').toLowerCase().trim())
      .filter(Boolean)
  );
  const coveredConflictQuotes = new Set(
    conflictFlaggedItems
      .map((i) => String(i.sourceQuote || i.evidence || '').toLowerCase().trim())
      .filter(Boolean)
  );

  for (const c of Array.isArray(contradictions) ? contradictions : []) {
    if (!c) continue;
    const topicKey = String(c.topic || '').toLowerCase().trim();
    const quoteA = c.sourceQuoteA || c.evidenceA || null;
    const quoteB = c.sourceQuoteB || c.evidenceB || null;
    const quoteAKey = String(quoteA || '').toLowerCase().trim();
    const quoteBKey = String(quoteB || '').toLowerCase().trim();

    const alreadyCovered =
      (topicKey && coveredConflictTopics.has(topicKey)) ||
      (quoteAKey && coveredConflictQuotes.has(quoteAKey)) ||
      (quoteBKey && coveredConflictQuotes.has(quoteBKey));
    if (alreadyCovered) continue;

    const evidenceParts = [];
    if (quoteA) evidenceParts.push(`"${quoteA}"`);
    if (quoteB) evidenceParts.push(`"${quoteB}"`);

    conflictEntries.push({
      text: c.description
        ? `${c.topic || 'Contradiction'}: ${c.description}`
        : c.topic || 'Unresolved contradiction',
      status: 'Unclear',
      evidence:
        evidenceParts.length > 0
          ? evidenceParts.join(' vs ')
          : null,
      conflictFlagged: true,
      conflictTopic: c.topic || null,
      needsReview: true,
    });
  }

  if (conflictEntries.length > 0) {
    fields.push({
      id: 'bf-conflicts',
      label: 'Conflicting Requirements (Needs Review)',
      value: conflictEntries.map((e) => e.text).join('; '),
      status: 'Unclear',
      conflictFlagged: true,
      needsReview: true,
      evidence: conflictEntries.length === 1 ? conflictEntries[0].evidence : null,
      items: conflictEntries.length > 1 ? conflictEntries : undefined,
    });
  }

  // 15. Safety net: NEVER silently drop any remaining verified Confirmed or Unclear finding!
  const remainingConfirmed = takeConfirmed(() => true);
  if (remainingConfirmed.length > 0) {
    fields.push({
      id: 'bf-scope',
      label: 'Additional Confirmed Details',
      value: remainingConfirmed.map((i) => i.statement).join('; '),
      status: 'Confirmed',
      evidence: remainingConfirmed[0].sourceQuote || remainingConfirmed[0].evidence || null,
    });
  }

  const remainingUnclear = takeUnclear(() => true);
  if (remainingUnclear.length > 0) {
    const remainingUnclearEntries = remainingUnclear.map((i) => ({
      text: i.statement,
      status: 'Unclear',
      evidence: i.sourceQuote || i.evidence || null,
    }));
    fields.push({
      id: 'bf-unclear',
      label: 'Other Details to Confirm',
      value: remainingUnclear.map((i) => i.statement).join('; '),
      status: 'Unclear',
      evidence:
        remainingUnclearEntries.length === 1
          ? remainingUnclearEntries[0].evidence
          : null,
      items: remainingUnclearEntries.length > 1 ? remainingUnclearEntries : undefined,
    });
  }

  return fields;
}

export function normalizeApiAnalysis(apiData) {
  const confirmedRequirements = apiData.confirmedRequirements || [];
  const unclearRequirements = apiData.unclearRequirements || [];
  const missingInformation = (apiData.missingInformation || [])
    .map((item) => ({
      ...item,
      priority: normalizeMissingPriority(item.priority),
    }))
    .sort(
      (a, b) =>
        (MISSING_PRIORITY_RANK[a.priority] ?? 1) -
        (MISSING_PRIORITY_RANK[b.priority] ?? 1)
    );
  const missingPriorityCounts = missingInformation.reduce(
    (acc, item) => {
      if (item.priority === 'Critical') acc.critical += 1;
      else if (item.priority === 'Optional') acc.optional += 1;
      else acc.important += 1;
      return acc;
    },
    { critical: 0, important: 0, optional: 0 }
  );
  const vagueWords = apiData.vagueWords || [];
  const deliverablesChecklist = apiData.deliverablesChecklist || [];
  const constraints = apiData.constraints || [];
  const deadlines = apiData.deadlines || [];
  const responsibilities = apiData.responsibilities || [];
  const contradictions = apiData.contradictions || [];

  const constraintsAndResponsibilities =
    apiData.constraintsAndResponsibilities || [...constraints, ...responsibilities];

  const brief = apiData.projectBrief || {};
  const projectBriefFields = buildStructuredBriefFields({
    confirmedRequirements,
    unclearRequirements,
    deadlines,
    constraints,
    responsibilities,
    contradictions,
    brief,
  });

  // Ensure every question carries a Critical / Important / Optional group
  // while preserving backend smart-answer metadata (selectionType, suggestedOptions, allowOther).
  const clarificationQuestions = (apiData.clarificationQuestions || []).map(
    (q, idx) => ({
      ...q,
      id: q.id || `q-${idx + 1}`,
      group: q.group || PRIORITY_TO_GROUP[q.priority] || 'Important',
      priority: q.priority || 'Medium',
      relatedTopic: q.relatedTopic || 'General',
      question: q.question || '',
    })
  );

  // Single-source-of-truth counts matching every displayed section AND the Editable Brief!
  const verifiedConfirmedCount = confirmedRequirements.filter(
    isVerifiedConfirmedItem
  ).length;
  // Mirror backend summary.unclear by including contradiction-demoted Confirmed items without double-counting.
  const unclearIds = new Set(
    unclearRequirements.map((item) => item?.id).filter(Boolean)
  );
  const demotedUnclearCount = confirmedRequirements.filter(
    (item) =>
      item?.status === 'Unclear' &&
      item?.conflictFlagged === true &&
      (!item.id || !unclearIds.has(item.id))
  ).length;
  const totalUnclearCount = unclearRequirements.length + demotedUnclearCount;
  const reviewFlaggedCount = Array.isArray(apiData.needsReviewItems)
    ? apiData.needsReviewItems.length
    : [
        ...confirmedRequirements,
        ...unclearRequirements,
        ...missingInformation,
        ...vagueWords,
        ...deliverablesChecklist,
        ...constraints,
        ...deadlines,
        ...responsibilities,
        ...contradictions,
      ].filter((item) => item?.needsReview === true || item?.evidenceVerified === false)
        .length;

  return {
    ...apiData,
    summary: {
      confirmed: verifiedConfirmedCount,
      confirmedTotal: confirmedRequirements.length,
      unclear: totalUnclearCount,
      missing: missingInformation.length,
      missingPriorityCounts,
      vagueWords: vagueWords.length,
      contradictions: contradictions.length,
      clarificationQuestions: clarificationQuestions.length,
      flaggedForReview: reviewFlaggedCount,
    },
    confirmedRequirements,
    unclearRequirements,
    missingInformation,
    vagueWords,
    deliverablesChecklist,
    constraints,
    deadlines,
    responsibilities,
    constraintsAndResponsibilities,
    contradictions,
    projectBriefFields,
    clarificationQuestions,
  };
}
