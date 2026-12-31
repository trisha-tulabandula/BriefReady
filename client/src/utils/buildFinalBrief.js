import {
  formatDraftAnswerSummary,
  isQuestionAnswered,
} from './suggestedAnswerOptions.js';

// Shared mapping from clarification-question topic -> dynamic structured brief field ID.
export function mapTopicToBriefFieldId(topic, briefFields = []) {
  const lower = (topic || '').toLowerCase();
  if (lower.includes('budget')) return briefFields.find((f) => f.id === 'bf-budget') || null;
  if (lower.includes('deadline') || lower.includes('timeline') || lower.includes('sso')) {
    return briefFields.find((f) => f.id === 'bf-deadline') || null;
  }
  if (lower.includes('audience')) return briefFields.find((f) => f.id === 'bf-audience') || null;
  if (lower.includes('purpose')) return briefFields.find((f) => f.id === 'bf-purpose') || null;
  if (lower.includes('type')) return briefFields.find((f) => f.id === 'bf-type') || null;
  if (lower.includes('hosting') || lower.includes('platform') || lower.includes('stack') || lower.includes('backend')) {
    return (
      briefFields.find((f) => f.id === 'bf-platform') ||
      briefFields.find((f) => f.id === 'bf-constraints') ||
      null
    );
  }
  if (lower.includes('approval') || lower.includes('revision')) {
    return (
      briefFields.find((f) => f.id === 'bf-revisions') ||
      briefFields.find((f) => f.id === 'bf-responsibilities') ||
      null
    );
  }
  if (
    lower.includes('capacity') ||
    lower.includes('catalog') ||
    lower.includes('participant') ||
    lower.includes('scale')
  ) {
    return (
      briefFields.find((f) => f.id === 'bf-scale') ||
      briefFields.find((f) => f.id === 'bf-constraints') ||
      null
    );
  }
  if (
    lower.includes('content') ||
    lower.includes('copy') ||
    lower.includes('asset') ||
    lower.includes('migration')
  ) {
    return briefFields.find((f) => f.id === 'bf-responsibilities') || null;
  }
  if (
    lower.includes('scope') ||
    lower.includes('page') ||
    lower.includes('payment') ||
    lower.includes('shipping') ||
    lower.includes('registration') ||
    lower.includes('admin') ||
    lower.includes('feature') ||
    lower.includes('technical') ||
    lower.includes('booking') ||
    lower.includes('integration') ||
    lower.includes('menu')
  ) {
    return (
      briefFields.find((f) => f.id === 'bf-features') ||
      briefFields.find((f) => f.id === 'bf-scope') ||
      null
    );
  }
  return null;
}

function isVerifiedConfirmedDeliverable(item) {
  return (
    item?.status === 'Confirmed' &&
    item?.evidenceVerified !== false &&
    item?.conflictFlagged !== true &&
    !item?.needsReview
  );
}

// Builds an organized, honest final project brief from the current analysis,
// edited brief fields, deliverables, and user-selected/custom draft answers.
//
// CRITICAL RULES:
// - Selecting a suggested answer NEVER changes the original finding's verification status.
// - Unanswered questions stay explicitly unanswered (never invented).
// - Original source evidence and traceability are preserved verbatim.
// - Works cleanly whether 0, 1, or all clarification questions have been answered.
export function buildFinalBrief({
  analysis,
  briefFields = [],
  deliverables = [],
  questions = [],
  questionAnswers = {},
}) {
  if (!analysis || !Array.isArray(briefFields)) {
    throw new Error('Cannot generate a brief because no project analysis data is loaded.');
  }

  const answeredEntries = [];
  const unansweredQuestions = [];

  for (const q of questions) {
    const answer = questionAnswers[q.id];
    if (isQuestionAnswered(answer)) {
      const targetField = mapTopicToBriefFieldId(q.relatedTopic, briefFields);
      answeredEntries.push({
        questionId: q.id,
        group: q.group || 'Important',
        topic: q.relatedTopic || 'General',
        question: q.question,
        answer,
        summary: formatDraftAnswerSummary(answer),
        targetFieldId: targetField?.id || null,
        targetFieldLabel: targetField?.label || null,
        status: 'Draft (Pending client confirmation)',
      });
    } else {
      unansweredQuestions.push({
        id: q.id,
        group: q.group || 'Important',
        topic: q.relatedTopic || 'General',
        question: q.question,
      });
    }
  }

  const draftNotesByField = new Map();
  const unmatchedDraftAnswers = [];

  for (const entry of answeredEntries) {
    if (entry.targetFieldId) {
      if (!draftNotesByField.has(entry.targetFieldId)) {
        draftNotesByField.set(entry.targetFieldId, []);
      }
      draftNotesByField.get(entry.targetFieldId).push(entry);
    } else {
      unmatchedDraftAnswers.push(entry);
    }
  }

  // Carry draft answers alongside their target fields WITHOUT mutating original value or status!
  const sections = briefFields.map((field) => ({
    id: field.id,
    label: field.label,
    value: field.value,
    status: field.status, // Preserves Confirmed | Unclear | Missing exactly
    evidence: field.evidence || null,
    items: Array.isArray(field.items) && field.items.length > 0 ? field.items : null,
    isEdited: Boolean(field.isEdited),
    draftNotes: draftNotesByField.get(field.id) || [],
  }));

  const confirmedDeliverables = deliverables.filter(isVerifiedConfirmedDeliverable);
  const pendingDeliverables = deliverables.filter((d) => !isVerifiedConfirmedDeliverable(d));
  const contradictions = Array.isArray(analysis.contradictions)
    ? analysis.contradictions
    : [];

  const confirmedCount = sections.filter((s) => s.status === 'Confirmed').length;
  const unclearCount = sections.filter((s) => s.status === 'Unclear').length;
  const missingCount = sections.filter((s) => s.status === 'Missing').length;

  return {
    generatedAt: new Date().toISOString(),
    projectSummary: analysis.understandingSummary || '',
    sections,
    contradictions,
    confirmedDeliverables,
    pendingDeliverables,
    draftAnswers: answeredEntries,
    unmatchedDraftAnswers,
    unansweredQuestions,
    counts: {
      confirmed: confirmedCount,
      unclear: unclearCount,
      missing: missingCount,
      contradictions: contradictions.length,
      answered: answeredEntries.length,
      unanswered: unansweredQuestions.length,
      totalQuestions: questions.length,
      confirmedDeliverables: confirmedDeliverables.length,
      pendingDeliverables: pendingDeliverables.length,
    },
  };
}

export function formatFinalBriefForCopy(finalBrief) {
  if (!finalBrief) return '';

  const lines = ['BRIEFREADY — FINAL PROJECT BRIEF', ''];

  if (finalBrief.projectSummary) {
    lines.push(finalBrief.projectSummary);
    lines.push('');
  }

  lines.push('--- PROJECT DETAILS ---');
  for (const sec of finalBrief.sections) {
    const editedTag = sec.isEdited && sec.status !== 'Confirmed' ? ' · Edited (Unverified)' : '';
    lines.push(`${sec.label} [${sec.status}${editedTag}]: ${sec.value}`);
    if (Array.isArray(sec.items) && sec.items.length > 0) {
      for (const it of sec.items) {
        if (it.evidence) {
          lines.push(`  - ${it.text} (Source: "${it.evidence}")`);
        }
      }
    } else if (sec.evidence) {
      lines.push(`  Source quote: "${sec.evidence}"`);
    }
    for (const note of sec.draftNotes) {
      lines.push(
        `  Draft answer (pending client confirmation) [${note.topic}]: ${note.summary}`
      );
    }
  }

  if (finalBrief.unmatchedDraftAnswers.length > 0) {
    lines.push('');
    lines.push('--- ADDITIONAL DRAFT CLARIFICATIONS (PENDING CLIENT CONFIRMATION) ---');
    for (const entry of finalBrief.unmatchedDraftAnswers) {
      lines.push(`- ${entry.topic}: ${entry.summary} (Q: ${entry.question})`);
    }
  }

  if (Array.isArray(finalBrief.contradictions) && finalBrief.contradictions.length > 0) {
    lines.push('');
    lines.push('--- CONFLICTS REQUIRING CLARIFICATION (NEEDS REVIEW) ---');
    for (const c of finalBrief.contradictions) {
      lines.push(`- ${c.topic}: ${c.description}`);
      const quoteA = c.sourceQuoteA || c.evidenceA;
      const quoteB = c.sourceQuoteB || c.evidenceB;
      if (quoteA) lines.push(`  Statement A: "${quoteA}"`);
      if (quoteB) lines.push(`  Statement B: "${quoteB}"`);
    }
  }

  lines.push('');
  lines.push('--- DELIVERABLES ---');
  if (finalBrief.confirmedDeliverables.length === 0) {
    lines.push('- Confirmed: To be confirmed');
  } else {
    for (const del of finalBrief.confirmedDeliverables) {
      lines.push(`[${del.checked ? 'x' : ' '}] ${del.title} [Confirmed]`);
    }
  }
  for (const del of finalBrief.pendingDeliverables) {
    lines.push(`- ${del.title} [${del.status} — To be confirmed]`);
  }

  if (finalBrief.unansweredQuestions.length > 0) {
    lines.push('');
    lines.push('--- STILL TO BE CONFIRMED (UNANSWERED QUESTIONS) ---');
    for (const q of finalBrief.unansweredQuestions) {
      lines.push(`- [${q.group}] ${q.question}`);
    }
  }

  return lines.join('\n');
}
