import EditableBriefSection from './EditableBriefSection.jsx';
import ClientQuestionsSection from './ClientQuestionsSection.jsx';
import GeneratedBriefPanel from './GeneratedBriefPanel.jsx';
import CopyButton from './CopyButton.jsx';
import {
  formatAllClientQuestionsForCopy,
  formatEntireBriefForCopy,
} from '../utils/formatForCopy.js';
import { formatFinalBriefForCopy } from '../utils/buildFinalBrief.js';
import { isQuestionAnswered } from '../utils/suggestedAnswerOptions.js';

// Document-editing workspace styled in Soft Lavender + Purple.
// Integrates collected Smart Question draft answers cleanly without auto-confirming facts.
export default function BriefAndQuestionsView({
  originalRequest = '',
  briefFields,
  originalBriefFields,
  deliverables,
  originalDeliverables,
  questions,
  originalQuestions,
  questionAnswers = {},
  collectedAnswersSummary = [],
  generatedBrief = null,
  isBuildingBrief = false,
  briefError = '',
  summaryConfirmedCount,
  showComparison,
  onToggleComparison,
  onResetAll,
  onChangeAnswer,
  onClearAnswer,
  onBuildMyBrief,
  onDismissGeneratedBrief,
  onUpdateField,
  onVerifyField,
  onResetField,
  onToggleDeliverableChecked,
  onVerifyDeliverable,
  onResetDeliverable,
  onUpdateQuestion,
  onResetQuestion,
  onAddQuestion,
  onRemoveQuestion,
}) {
  const confirmedFieldsCount = briefFields.filter((f) => f.status === 'Confirmed').length;
  const tbcCount = briefFields.filter((f) => f.status !== 'Confirmed').length;
  const editedUnverifiedCount = briefFields.filter(
    (f) => f.isEdited && f.status !== 'Confirmed'
  ).length;
  const answeredQuestionsCount = questions.filter((q) =>
    isQuestionAnswered(questionAnswers[q.id])
  ).length;
  const hasAnyEdits =
    briefFields.some((f) => f.isEdited) ||
    deliverables.some((d) => d.isManuallyVerified) ||
    questions.some((q) => q.isEdited || q.isCustom) ||
    answeredQuestionsCount > 0;

  return (
    <div className="space-y-6">
      {/* Lavender workspace toolbar */}
      <div className="flex flex-col gap-4 rounded-3xl border border-ws-border bg-ws-section/75 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <span className="font-semibold text-plum-900">
            <span className="text-emerald-700">{summaryConfirmedCount}</span> Verified Findings
          </span>
          <span className="font-semibold text-plum-900">
            <span className="text-plum-600">{confirmedFieldsCount}</span> Confirmed Brief Fields
          </span>
          <span className="font-semibold text-plum-900">
            <span className="text-amber-700">{tbcCount}</span> To be confirmed / Unclear
          </span>
          <span className="font-semibold text-plum-900">
            <span className="text-plum-600">{answeredQuestionsCount}</span>/{questions.length} Draft Answers
          </span>
          {editedUnverifiedCount > 0 && (
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-plum-900 ring-1 ring-ws-border">
              {editedUnverifiedCount} Edited (Unverified)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleComparison}
            aria-pressed={showComparison}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              showComparison
                ? 'border-plum-900 bg-plum-900 text-white'
                : 'border-ws-border bg-white text-plum-900 hover:bg-ws-bg'
            }`}
          >
            {showComparison ? 'Hide Original Analysis' : 'Compare with Original'}
          </button>

          {hasAnyEdits && (
            <button
              type="button"
              onClick={onResetAll}
              className="rounded-full border border-ws-border bg-white px-3.5 py-1.5 text-xs font-semibold text-ws-muted hover:bg-ws-bg hover:text-plum-900"
            >
              Reset All Edits
            </button>
          )}

          <CopyButton
            text={
              generatedBrief
                ? formatFinalBriefForCopy(generatedBrief)
                : formatEntireBriefForCopy(
                    briefFields,
                    deliverables,
                    collectedAnswersSummary
                  )
            }
            label="Copy Brief"
            size="sm"
            variant="primary"
          />
          <CopyButton
            text={formatAllClientQuestionsForCopy(questions, questionAnswers)}
            label="Copy All Questions"
            size="sm"
            variant="navy"
          />
        </div>
      </div>

      {/* Verification rule callout */}
      <div className="flex items-start gap-3 rounded-2xl border border-lavender-200 border-l-4 border-l-plum-600 bg-ws-surface px-4 py-3.5 text-xs leading-relaxed text-ws-ink sm:text-[13px]">
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-plum-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.1 12.27A1 1 0 004.06 17.6h15.88a1 1 0 00.87-1.47l-7.1-12.27a1 1 0 00-1.74 0z" />
        </svg>
        <p>
          <strong className="font-semibold text-plum-900">Verification Rule:</strong>{' '}
          Editing a field or selecting a suggested answer does not automatically confirm
          it. Verify only after receiving explicit confirmation from the client.
        </p>
      </div>

      {/* Generated Final Project Brief shown after clicking "Build My Brief" */}
      {generatedBrief && (
        <GeneratedBriefPanel
          finalBrief={generatedBrief}
          onClose={onDismissGeneratedBrief}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7">
          <EditableBriefSection
            briefFields={briefFields}
            originalBriefFields={originalBriefFields}
            deliverables={deliverables}
            originalDeliverables={originalDeliverables}
            showComparison={showComparison}
            onUpdateField={onUpdateField}
            onVerifyField={onVerifyField}
            onResetField={onResetField}
            onToggleDeliverableChecked={onToggleDeliverableChecked}
            onVerifyDeliverable={onVerifyDeliverable}
            onResetDeliverable={onResetDeliverable}
          />
        </div>

        <div className="lg:col-span-5">
          <ClientQuestionsSection
            questions={questions}
            originalQuestions={originalQuestions}
            originalRequest={originalRequest}
            questionAnswers={questionAnswers}
            showComparison={showComparison}
            onChangeAnswer={onChangeAnswer}
            onClearAnswer={onClearAnswer}
            onBuildMyBrief={onBuildMyBrief}
            isBuildingBrief={isBuildingBrief}
            briefError={briefError}
            hasGeneratedBrief={Boolean(generatedBrief)}
            onUpdateQuestion={onUpdateQuestion}
            onResetQuestion={onResetQuestion}
            onAddQuestion={onAddQuestion}
            onRemoveQuestion={onRemoveQuestion}
          />
        </div>
      </div>
    </div>
  );
}
