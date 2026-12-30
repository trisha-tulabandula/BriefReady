import {
  formatDraftAnswerSummary,
  isQuestionAnswered,
} from './suggestedAnswerOptions.js';

// Plain-text formatters used by Copy buttons across the Editable Brief & Client Questions view.

export const QUESTION_GROUPS = ['Critical', 'Important', 'Optional'];

export function formatBriefFieldForCopy(field) {
  const statusTag =
    field.status === 'Confirmed' && !field.isEdited
      ? 'Confirmed'
      : field.isEdited && field.status !== 'Confirmed'
        ? `${field.status} — Edited (Unverified)`
        : field.status;

  return `${field.label} [${statusTag}]: ${field.value}`;
}

export function formatEntireBriefForCopy(briefFields, deliverables, draftAnswersSummary = []) {
  const lines = ['BRIEFREADY — PROJECT BRIEF', ''];

  lines.push('--- STRUCTURED BRIEF ---');
  for (const field of briefFields) {
    lines.push(formatBriefFieldForCopy(field));
  }

  lines.push('');
  lines.push('--- CONFIRMED DELIVERABLES ---');
  const isVerifiedConfirmed = (d) =>
    d.status === 'Confirmed' && d.evidenceVerified !== false && !d.needsReview;
  const confirmedDeliverables = deliverables.filter(isVerifiedConfirmed);
  if (confirmedDeliverables.length === 0) {
    lines.push('- To be confirmed');
  } else {
    for (const del of confirmedDeliverables) {
      lines.push(`[${del.checked ? 'x' : ' '}] ${del.title}`);
    }
  }

  const pendingDeliverables = deliverables.filter((d) => !isVerifiedConfirmed(d));
  if (pendingDeliverables.length > 0) {
    lines.push('');
    lines.push('--- PENDING / TO BE CONFIRMED DELIVERABLES ---');
    for (const del of pendingDeliverables) {
      lines.push(`- ${del.title} [${del.status} — Not yet confirmed]`);
    }
  }

  if (Array.isArray(draftAnswersSummary) && draftAnswersSummary.length > 0) {
    lines.push('');
    lines.push('--- DRAFT ANSWERS (PENDING CLIENT CONFIRMATION) ---');
    for (const entry of draftAnswersSummary) {
      lines.push(`- ${entry.topic}: ${entry.summary} [Not yet client-confirmed]`);
    }
  }

  return lines.join('\n');
}

export function formatQuestionGroupForCopy(groupName, questions, questionAnswers = {}) {
  if (!questions || questions.length === 0) {
    return `${groupName} Questions:\n(No questions in this group)`;
  }

  const lines = [`${groupName} Questions:`];
  questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.relatedTopic}] ${q.question}`);
    const ans = questionAnswers[q.id];
    if (isQuestionAnswered(ans)) {
      lines.push(
        `   Draft answer (pending client confirmation): ${formatDraftAnswerSummary(ans)}`
      );
    }
  });
  return lines.join('\n');
}

export function formatAllClientQuestionsForCopy(questions, questionAnswers = {}) {
  const lines = [
    'Hi,',
    '',
    'Thank you for sharing your project request. To make sure we scope everything accurately before getting started, could you please confirm a few details?',
    '',
  ];

  for (const groupName of QUESTION_GROUPS) {
    const groupItems = questions.filter((q) => q.group === groupName);
    if (groupItems.length === 0) continue;

    lines.push(`${groupName.toUpperCase()} QUESTIONS`);
    groupItems.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
      const ans = questionAnswers[q.id];
      if (isQuestionAnswered(ans)) {
        lines.push(
          `   Suggested / draft answer (please confirm): ${formatDraftAnswerSummary(ans)}`
        );
      }
    });
    lines.push('');
  }

  lines.push('Once these points are confirmed, I can send an accurate timeline and next steps.');
  return lines.join('\n');
}
