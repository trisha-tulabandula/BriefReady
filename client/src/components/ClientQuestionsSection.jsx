import { useState } from 'react';
import CopyButton from './CopyButton.jsx';
import QuestionAnswerInput from './QuestionAnswerInput.jsx';
import {
  formatAllClientQuestionsForCopy,
  formatQuestionGroupForCopy,
  QUESTION_GROUPS,
} from '../utils/formatForCopy.js';
import {
  getSuggestedAnswersForQuestion,
  isQuestionAnswered,
} from '../utils/suggestedAnswerOptions.js';

const GROUP_STYLES = {
  Critical: {
    badge: 'bg-plum-900 text-white',
    description:
      'Essential to confirm before quoting or starting work (deadline, budget, core scope).',
    accentBorder: 'border-l-plum-900',
  },
  Important: {
    badge: 'bg-ws-section text-plum-900 ring-1 ring-inset ring-ws-border',
    description: 'Defines responsibilities, technical handoff, and approval rules.',
    accentBorder: 'border-l-plum-600',
  },
  Optional: {
    badge: 'bg-white text-ws-muted ring-1 ring-inset ring-ws-border',
    description: 'Helpful context that improves polish once core terms are agreed.',
    accentBorder: 'border-l-lavender-300',
  },
};

// Smart Client Clarification Questions with context-aware suggested answer options,
// single/multi-select chips, "Other" custom answers, answered counter, and "Build My Brief" CTA.
export default function ClientQuestionsSection({
  questions,
  originalQuestions,
  originalRequest = '',
  questionAnswers = {},
  showComparison,
  onChangeAnswer,
  onClearAnswer,
  onBuildMyBrief,
  isBuildingBrief = false,
  briefError = '',
  hasGeneratedBrief = false,
  onUpdateQuestion,
  onResetQuestion,
  onAddQuestion,
  onRemoveQuestion,
}) {
  const [editingId, setEditingId] = useState(null);
  const [draftText, setDraftText] = useState('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionGroup, setNewQuestionGroup] = useState('Critical');
  const [answerFilter, setAnswerFilter] = useState('all'); // 'all' | 'unanswered' | 'answered'

  const totalCount = questions.length;
  const answeredCount = questions.filter((q) =>
    isQuestionAnswered(questionAnswers[q.id])
  ).length;
  const unansweredCount = totalCount - answeredCount;
  const progressPercent =
    totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;

  function startEdit(item) {
    setEditingId(item.id);
    setDraftText(item.question);
  }

  function saveEdit(id) {
    const trimmed = draftText.trim();
    if (!trimmed) return;
    onUpdateQuestion(id, trimmed);
    setEditingId(null);
    setDraftText('');
  }

  function handleAdd(event) {
    event.preventDefault();
    const trimmed = newQuestionText.trim();
    if (!trimmed) return;
    onAddQuestion(newQuestionGroup, trimmed);
    setNewQuestionText('');
  }

  const allQuestionsText = formatAllClientQuestionsForCopy(
    questions,
    questionAnswers
  );

  function matchesFilter(q) {
    const answered = isQuestionAnswered(questionAnswers[q.id]);
    if (answerFilter === 'answered') return answered;
    if (answerFilter === 'unanswered') return !answered;
    return true;
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-ws-border bg-ws-surface shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ws-border bg-ws-section/70 px-6 py-4 sm:px-7">
        <div>
          <h2 className="font-display text-lg font-semibold text-plum-900 sm:text-xl">
            Client Clarification Questions
          </h2>
          <p className="mt-0.5 text-xs leading-relaxed text-ws-muted">
            Select suggested draft answers or type custom responses to speed up client
            clarification. Draft selections never auto-confirm original findings.
          </p>
        </div>

        <CopyButton
          text={allQuestionsText}
          label="Copy All Questions"
          copiedLabel="Questions Copied!"
          variant="navy"
        />
      </div>

      <div className="p-5 sm:p-6">
        {/* Progress & answer-status filter bar */}
        <div className="rounded-2xl border border-ws-border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="font-semibold text-plum-900">
              {answeredCount} of {totalCount} question
              {totalCount === 1 ? '' : 's'} answered
            </p>
            <span className="text-[11px] font-medium text-ws-muted">
              {unansweredCount} unanswered
            </span>
          </div>

          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ws-section"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-plum-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${totalCount})` },
              { id: 'unanswered', label: `Unanswered (${unansweredCount})` },
              { id: 'answered', label: `Answered (${answeredCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAnswerFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  answerFilter === tab.id
                    ? 'bg-plum-900 text-white'
                    : 'bg-ws-bg text-plum-900/75 hover:bg-ws-section'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Add custom question */}
        <form
          onSubmit={handleAdd}
          className="mt-4 rounded-2xl border border-ws-border bg-ws-section/55 p-4"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-plum-900">
            Add a custom question
          </p>
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <select
              value={newQuestionGroup}
              onChange={(e) => setNewQuestionGroup(e.target.value)}
              aria-label="Question priority group"
              className="rounded-xl border border-ws-border bg-white px-3 py-2 text-xs font-semibold text-plum-900 focus:border-plum-600 focus:outline-none focus:ring-2 focus:ring-lavender-200"
            >
              {QUESTION_GROUPS.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={newQuestionText}
              onChange={(e) => setNewQuestionText(e.target.value)}
              placeholder="Write a clarification question to ask your client..."
              className="flex-1 rounded-xl border border-ws-border bg-white px-3.5 py-2 text-xs text-ws-ink placeholder:text-ws-muted/65 focus:border-plum-600 focus:outline-none focus:ring-2 focus:ring-lavender-200"
            />

            <button
              type="submit"
              disabled={!newQuestionText.trim()}
              className="rounded-full bg-plum-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-plum-700 disabled:opacity-45"
            >
              Add
            </button>
          </div>
        </form>

        {/* Grouped question lists */}
        <div className="mt-6 space-y-6">
          {QUESTION_GROUPS.map((groupName) => {
            const allGroupItems = questions.filter((q) => q.group === groupName);
            const visibleItems = allGroupItems.filter(matchesFilter);
            const style = GROUP_STYLES[groupName];

            return (
              <div key={groupName}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
                    >
                      {groupName}
                    </span>
                    <span className="text-xs font-medium text-ws-muted">
                      {allGroupItems.length} question
                      {allGroupItems.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <CopyButton
                    text={formatQuestionGroupForCopy(
                      groupName,
                      allGroupItems,
                      questionAnswers
                    )}
                    label={`Copy ${groupName}`}
                    size="xs"
                  />
                </div>

                <p className="mb-3 text-xs text-ws-muted">{style.description}</p>

                {visibleItems.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-3 text-xs italic text-ws-muted">
                    {allGroupItems.length === 0
                      ? `No ${groupName.toLowerCase()} questions.`
                      : `No ${answerFilter} questions in ${groupName}.`}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {visibleItems.map((item) => {
                      const original = originalQuestions.find((o) => o.id === item.id);
                      const isEditing = editingId === item.id;
                      const currentAnswer = questionAnswers[item.id];
                      const answered = isQuestionAnswered(currentAnswer);
                      const suggested = getSuggestedAnswersForQuestion(
                        item,
                        originalRequest
                      );

                      return (
                        <div
                          key={item.id}
                          className={`rounded-r-2xl rounded-l-md border border-l-[3px] p-4 transition-colors ${
                            style.accentBorder
                          } ${
                            answered
                              ? 'border-plum-600/35 bg-white shadow-sm'
                              : 'border-ws-border bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-plum-600">
                                {item.relatedTopic}
                              </span>
                              {answered ? (
                                <span className="rounded-full bg-ws-section px-2 py-0.5 text-[10px] font-semibold text-plum-900">
                                  Answered (Draft)
                                </span>
                              ) : (
                                <span className="rounded-full bg-ivory-100 px-2 py-0.5 text-[10px] font-semibold text-ws-muted">
                                  Unanswered
                                </span>
                              )}
                              {item.isEdited && (
                                <span className="rounded-full bg-ws-section px-2 py-0.5 text-[10px] font-semibold text-plum-900">
                                  Edited
                                </span>
                              )}
                              {item.isCustom && (
                                <span className="rounded-full bg-ws-section px-2 py-0.5 text-[10px] font-semibold text-plum-600 ring-1 ring-ws-border">
                                  Custom
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => startEdit(item)}
                                  className="rounded-full border border-ws-border bg-white px-2.5 py-0.5 text-[11px] font-semibold text-plum-600 hover:bg-ws-section hover:text-plum-900"
                                >
                                  Edit
                                </button>
                              )}
                              {item.isEdited && !isEditing && (
                                <button
                                  type="button"
                                  onClick={() => onResetQuestion(item.id)}
                                  className="rounded-full px-2 py-0.5 text-[11px] font-medium text-ws-muted hover:bg-ws-section hover:text-plum-900"
                                >
                                  Reset
                                </button>
                              )}
                              {item.isCustom && !isEditing && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveQuestion(item.id)}
                                  className="rounded-full px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                                >
                                  Remove
                                </button>
                              )}
                              <CopyButton
                                text={item.question}
                                label="Copy"
                                size="xs"
                                ariaLabel={`Copy question: ${item.question}`}
                              />
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="mt-2.5 space-y-2">
                              <textarea
                                rows={2}
                                value={draftText}
                                onChange={(e) => setDraftText(e.target.value)}
                                className="w-full resize-y rounded-xl border border-plum-600/60 bg-white p-2.5 text-sm text-ws-ink focus:outline-none focus:ring-2 focus:ring-lavender-200"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="rounded-full border border-ws-border bg-white px-3 py-1 text-xs font-semibold text-ws-ink hover:bg-ws-bg"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => saveEdit(item.id)}
                                  className="rounded-full bg-plum-900 px-3 py-1 text-xs font-semibold text-white hover:bg-plum-800"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="mt-1.5 text-sm font-medium leading-relaxed text-ws-ink">
                              {item.question}
                            </p>
                          )}

                          {/* Smart Suggested Answer Options */}
                          <QuestionAnswerInput
                            questionId={item.id}
                            selectionType={suggested.selectionType}
                            suggestedOptions={suggested.suggestedOptions}
                            allowOther={suggested.allowOther}
                            answer={currentAnswer}
                            onChangeAnswer={onChangeAnswer}
                            onClearAnswer={onClearAnswer}
                          />

                          {showComparison && original && (
                            <div className="mt-2.5 rounded-xl border border-ws-border bg-ws-section/65 px-3 py-2 text-xs text-ws-ink/80">
                              <span className="font-semibold text-plum-900">
                                Original Analysis:{' '}
                              </span>
                              {original.question}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Build My Brief CTA */}
        <div className="mt-7 rounded-2xl border border-plum-600/25 bg-ws-section/80 p-5">
          <div className="flex flex-col gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-plum-900">
                {hasGeneratedBrief
                  ? 'Update your generated project brief?'
                  : 'Ready to generate your organized project brief?'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ws-muted">
                {answeredCount > 0
                  ? `Combines all Confirmed, Unclear, and Missing details with ${answeredCount} draft answer${answeredCount === 1 ? '' : 's'} (pending client confirmation).`
                  : 'Generates your brief now with all Confirmed, Unclear, and Missing details. Unanswered questions stay clearly marked To be confirmed.'}
              </p>
            </div>

            {briefError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {briefError}
              </div>
            )}

            <button
              type="button"
              onClick={onBuildMyBrief}
              disabled={isBuildingBrief}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-full bg-plum-600 px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition-all hover:bg-plum-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-plum-600 disabled:cursor-wait disabled:opacity-70"
            >
              {isBuildingBrief ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="3"
                    />
                    <path
                      className="opacity-90"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z"
                    />
                  </svg>
                  <span>Building Your Brief...</span>
                </>
              ) : (
                <>
                  <span>{hasGeneratedBrief ? 'Rebuild My Brief' : 'Build My Brief'}</span>
                  <svg
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6l6 6-6 6" />
                  </svg>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
