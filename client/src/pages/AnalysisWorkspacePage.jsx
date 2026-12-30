import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';
import AnalysisCategorySelector from '../components/AnalysisCategorySelector.jsx';
import SectionCard from '../components/SectionCard.jsx';
import FindingItemCard from '../components/FindingItemCard.jsx';
import VagueWordsSection from '../components/VagueWordsSection.jsx';
import DeliverablesChecklistSection from '../components/DeliverablesChecklistSection.jsx';
import ConstraintsResponsibilitiesSection from '../components/ConstraintsResponsibilitiesSection.jsx';
import OriginalRequestPanel from '../components/OriginalRequestPanel.jsx';
import BriefAndQuestionsView from '../components/BriefAndQuestionsView.jsx';
import { isVerifiedConfirmedItem } from '../utils/normalizeAnalysis.js';
import { buildFinalBrief } from '../utils/buildFinalBrief.js';
import {
  isQuestionAnswered,
} from '../utils/suggestedAnswerOptions.js';

function initBriefFields(analysis) {
  return (analysis?.projectBriefFields || []).map((field) => ({
    ...field,
    isEdited: false,
  }));
}

function initDeliverables(analysis) {
  return (analysis?.deliverablesChecklist || []).map((item) => ({
    ...item,
    checked: isVerifiedConfirmedItem(item),
    isManuallyVerified: false,
  }));
}

function initQuestions(analysis) {
  return (analysis?.clarificationQuestions || []).map((q) => ({
    ...q,
    isEdited: false,
    isCustom: false,
  }));
}

function isFlaggedItem(item) {
  return Boolean(item?.needsReview === true || item?.evidenceVerified === false);
}

// Collects every unique finding flagged for review across all sections (no double counting).
function buildCategoryBuckets(analysis) {
  if (!analysis) {
    return {
      confirmed: [],
      unclear: [],
      missing: [],
      vague: [],
      needsReview: [],
    };
  }

  const confirmed = (analysis.confirmedRequirements || []).filter(
    isVerifiedConfirmedItem
  );
  const unclear = (analysis.unclearRequirements || []).filter(
    (item) => !isFlaggedItem(item)
  );
  const missing = (analysis.missingInformation || []).filter(
    (item) => !isFlaggedItem(item)
  );
  const vague = (analysis.vagueWords || []).filter(
    (item) => !isFlaggedItem(item)
  );

  const reviewCandidates = [
    ...(analysis.confirmedRequirements || []).filter(
      (item) => !isVerifiedConfirmedItem(item)
    ),
    ...(analysis.unclearRequirements || []).filter(isFlaggedItem),
    ...(analysis.missingInformation || []).filter(isFlaggedItem),
    ...(analysis.vagueWords || []).filter(isFlaggedItem),
    ...(analysis.deliverablesChecklist || []).filter(isFlaggedItem),
    ...(analysis.constraints || []).filter(isFlaggedItem),
    ...(analysis.deadlines || []).filter(isFlaggedItem),
    ...(analysis.responsibilities || []).filter(isFlaggedItem),
  ];

  let needsReview;
  if (Array.isArray(analysis.needsReviewItems)) {
    // Backend single source of truth: contradictions + semantically deduplicated unsupported findings
    needsReview = analysis.needsReviewItems.map((item) =>
      item.type === 'contradiction'
        ? {
            ...item,
            category: 'Contradiction',
            status: 'Unclear',
            originalStatus: 'Contradiction',
            needsReview: true,
          }
        : {
            ...item,
            status: item.status || 'Unclear',
            needsReview: true,
          }
    );
  } else {
    const seenKeys = new Set();
    needsReview = reviewCandidates.filter((item) => {
      const q = (item.evidence || '').toLowerCase().trim();
      const stmt = (item.statement || item.title || item.label || item.phrase || '')
        .toLowerCase()
        .trim();
      const key = `${q}::${stmt}`;
      if (seenKeys.has(key)) return false;
      seenKeys.add(key);
      return true;
    });

    (analysis.contradictions || []).forEach((c) => {
      needsReview.push({
        id: c.id,
        category: 'Contradiction',
        status: 'Unclear',
        originalStatus: 'Contradiction',
        statement: `${c.topic}: ${c.description}`,
        evidence: c.evidenceA || c.evidenceB || null,
        evidenceB: c.evidenceB || null,
        sourceQuote: c.sourceQuoteA || null,
        sourceQuoteB: c.sourceQuoteB || null,
        evidenceVerified: Boolean(c.evidenceAVerified && c.evidenceBVerified),
        needsReview: true,
        reviewReason:
          c.reviewReason ||
          'Conflicting client statements require explicit clarification before starting work.',
      });
    });
  }

  return { confirmed, unclear, missing, vague, needsReview };
}

// Analysis Results Workspace with interactive category-selection navigation.
// Tab 1: Analysis Document (5 category boxes -> single dynamic content panel + secondary sections)
// Tab 2: Editable Brief & Questions (Smart Suggested Answers, verification, copy actions)
export default function AnalysisWorkspacePage({
  analysis,
  onEditRequest,
  onNewRequest,
  onLoadSamplePreview,
  onGoHome,
}) {
  const [activeTab, setActiveTab] = useState('evidence');
  const [selectedCategory, setSelectedCategory] = useState('confirmed');
  const [activeSecondary, setActiveSecondary] = useState(null); // null | 'contradictions' | 'deliverables' | 'constraints'
  const [showOriginalOnMobile, setShowOriginalOnMobile] = useState(false);
  const [selectedFinding, setSelectedFinding] = useState(null);
  const [showComparison, setShowComparison] = useState(false);

  const [briefFields, setBriefFields] = useState(() => initBriefFields(analysis));
  const [editableDeliverables, setEditableDeliverables] = useState(() =>
    initDeliverables(analysis)
  );
  const [questions, setQuestions] = useState(() => initQuestions(analysis));
  const [questionAnswers, setQuestionAnswers] = useState({});
  const [collectedAnswersSummary, setCollectedAnswersSummary] = useState([]);
  const [generatedBrief, setGeneratedBrief] = useState(null);
  const [isBuildingBrief, setIsBuildingBrief] = useState(false);
  const [briefError, setBriefError] = useState('');

  useEffect(() => {
    setBriefFields(initBriefFields(analysis));
    setEditableDeliverables(initDeliverables(analysis));
    setQuestions(initQuestions(analysis));
    setQuestionAnswers({});
    setCollectedAnswersSummary([]);
    setGeneratedBrief(null);
    setIsBuildingBrief(false);
    setBriefError('');
    setSelectedCategory('confirmed');
    setActiveSecondary(null);
    setShowOriginalOnMobile(false);
    setSelectedFinding(null);
    setShowComparison(false);
  }, [analysis]);

  function handleSelectFinding(finding) {
    setSelectedFinding((prev) => (prev?.id === finding.id ? null : finding));
  }

  function handleToggleSecondary(sectionKey) {
    setActiveSecondary((prev) => (prev === sectionKey ? null : sectionKey));
  }

  // Editing a Missing/Unclear field NEVER auto-promotes it to Confirmed!
  function handleUpdateField(fieldId, nextValue) {
    setBriefFields((prev) =>
      prev.map((field) => {
        if (field.id !== fieldId) return field;
        return {
          ...field,
          value: nextValue,
          isEdited: true,
          status:
            nextValue.trim().toLowerCase() === 'to be confirmed' &&
            field.status === 'Confirmed'
              ? 'Missing'
              : field.status,
        };
      })
    );
  }

  function handleVerifyField(fieldId) {
    setBriefFields((prev) =>
      prev.map((field) => {
        if (field.id !== fieldId) return field;
        const normalized = field.value.trim().toLowerCase();
        if (!normalized || normalized === 'to be confirmed') return field;
        return {
          ...field,
          status: 'Confirmed',
          isEdited: true,
        };
      })
    );
  }

  function handleResetField(fieldId) {
    const original = (analysis?.projectBriefFields || []).find(
      (field) => field.id === fieldId
    );
    if (!original) return;
    setBriefFields((prev) =>
      prev.map((field) =>
        field.id === fieldId ? { ...original, isEdited: false } : field
      )
    );
  }

  function handleToggleDeliverableChecked(id) {
    setEditableDeliverables((prev) =>
      prev.map((item) =>
        item.id === id && item.status === 'Confirmed' && !item.needsReview
          ? { ...item, checked: !item.checked }
          : item
      )
    );
  }

  function handleVerifyDeliverable(id) {
    setEditableDeliverables((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'Confirmed',
              evidenceVerified: true,
              needsReview: false,
              checked: true,
              isManuallyVerified: true,
            }
          : item
      )
    );
  }

  function handleResetDeliverable(id) {
    const original = (analysis?.deliverablesChecklist || []).find(
      (item) => item.id === id
    );
    if (!original) return;
    setEditableDeliverables((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...original,
              checked: isVerifiedConfirmedItem(original),
              isManuallyVerified: false,
            }
          : item
      )
    );
  }

  function handleUpdateQuestion(id, nextText) {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, question: nextText, isEdited: true } : q))
    );
  }

  function handleResetQuestion(id) {
    const original = (analysis?.clarificationQuestions || []).find(
      (q) => q.id === id
    );
    if (!original) return;
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === id ? { ...original, isEdited: false, isCustom: false } : q
      )
    );
  }

  function handleAddQuestion(group, text) {
    const priorityMap = { Critical: 'High', Important: 'Medium', Optional: 'Low' };
    setQuestions((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        group,
        priority: priorityMap[group] || 'Medium',
        relatedTopic: 'Custom',
        question: text,
        isEdited: false,
        isCustom: true,
      },
    ]);
  }

  function handleRemoveQuestion(id) {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
    setQuestionAnswers((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function handleChangeAnswer(questionId, nextAnswer) {
    setQuestionAnswers((prev) => ({
      ...prev,
      [questionId]: {
        selectedOptions: nextAnswer.selectedOptions || [],
        customText: nextAnswer.customText || '',
        updatedAt: new Date().toISOString(),
      },
    }));
  }

  function handleClearAnswer(questionId) {
    setQuestionAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  }

  function handleBuildMyBrief() {
    if (isBuildingBrief) return;
    setBriefError('');
    setIsBuildingBrief(true);

    window.setTimeout(() => {
      try {
        const built = buildFinalBrief({
          analysis,
          briefFields,
          deliverables: editableDeliverables,
          questions,
          questionAnswers,
        });
        setGeneratedBrief(built);
        setCollectedAnswersSummary(built.draftAnswers);
        setIsBuildingBrief(false);

        window.setTimeout(() => {
          const el = document.getElementById('generated-final-brief');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 60);
      } catch (err) {
        setIsBuildingBrief(false);
        setBriefError(
          err?.message || 'Unable to generate the final brief right now. Please try again.'
        );
      }
    }, 150);
  }

  function handleResetAllEdits() {
    setBriefFields(initBriefFields(analysis));
    setEditableDeliverables(initDeliverables(analysis));
    setQuestions(initQuestions(analysis));
    setQuestionAnswers({});
    setCollectedAnswersSummary([]);
    setGeneratedBrief(null);
    setIsBuildingBrief(false);
    setBriefError('');
  }

  const buckets = buildCategoryBuckets(analysis);

  const categories = [
    {
      id: 'confirmed',
      label: 'Confirmed',
      count: buckets.confirmed.length,
      hint: 'Verified quotes',
    },
    {
      id: 'unclear',
      label: 'Unclear',
      count: buckets.unclear.length,
      hint: 'Needs clarity',
    },
    {
      id: 'missing',
      label: 'Missing',
      count: buckets.missing.length,
      hint: 'To be confirmed',
    },
    {
      id: 'vague',
      label: 'Vague',
      count: buckets.vague.length,
      hint: 'Ambiguous words',
    },
    {
      id: 'needsReview',
      label: 'Needs Review',
      count: buckets.needsReview.length,
      hint: 'Check source',
    },
  ];

  const constraintsAndDeadlinesCount =
    (analysis?.deadlines?.length || 0) +
    (analysis?.constraintsAndResponsibilities?.length || 0);

  function renderSelectedCategoryPanel() {
    if (selectedCategory === 'confirmed') {
      return (
        <SectionCard
          id="category-panel-confirmed"
          title="Confirmed Requirements"
          subtitle="Verified, explicitly stated facts backed by exact quotes from the original request."
          count={buckets.confirmed.length}
          countTone="confirmed"
          accent
        >
          {buckets.confirmed.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-6 text-center text-sm italic text-ws-muted">
              No verified confirmed requirements identified.
            </p>
          ) : (
            <div className="space-y-3">
              {buckets.confirmed.map((item) => (
                <FindingItemCard
                  key={item.id}
                  item={item}
                  label={item.category}
                  title={item.statement}
                  isSelected={selectedFinding?.id === item.id}
                  onSelect={handleSelectFinding}
                />
              ))}
            </div>
          )}
        </SectionCard>
      );
    }

    if (selectedCategory === 'unclear') {
      return (
        <SectionCard
          id="category-panel-unclear"
          title="Unclear Requirements"
          subtitle="Mentioned in the request, but vague, approximate, or undecided."
          count={buckets.unclear.length}
          countTone="unclear"
        >
          {buckets.unclear.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-6 text-center text-sm italic text-ws-muted">
              No unclear requirements identified.
            </p>
          ) : (
            <div className="space-y-3">
              {buckets.unclear.map((item) => (
                <FindingItemCard
                  key={item.id}
                  item={item}
                  label={item.category}
                  title={item.statement}
                  description={item.reason}
                  isSelected={selectedFinding?.id === item.id}
                  onSelect={handleSelectFinding}
                />
              ))}
            </div>
          )}
        </SectionCard>
      );
    }

    if (selectedCategory === 'missing') {
      const priorityRank = { Critical: 0, Important: 1, Optional: 2 };
      const sortedMissing = [...buckets.missing].sort(
        (a, b) =>
          (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1)
      );
      const priorityCounts = sortedMissing.reduce(
        (acc, item) => {
          if (item.priority === 'Critical') acc.critical += 1;
          else if (item.priority === 'Optional') acc.optional += 1;
          else acc.important += 1;
          return acc;
        },
        { critical: 0, important: 0, optional: 0 }
      );

      return (
        <SectionCard
          id="category-panel-missing"
          title="Missing Information"
          subtitle="Not provided in the original message — prioritised dynamically and always marked To be confirmed."
          count={sortedMissing.length}
          countTone="missing"
        >
          {sortedMissing.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-6 text-center text-sm italic text-ws-muted">
              No missing information identified.
            </p>
          ) : (
            <div className="space-y-3">
              <div
                aria-label="Missing information priority summary"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-ws-border bg-ws-bg/70 px-3.5 py-2 text-[11px] font-medium text-ws-muted"
              >
                <span className="font-semibold text-plum-900">Priorities:</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-plum-900 px-2.5 py-0.5 font-semibold text-ivory-50">
                  Critical: {priorityCounts.critical}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-lavender-100 px-2.5 py-0.5 font-semibold text-plum-800">
                  Important: {priorityCounts.important}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-ivory-100 px-2.5 py-0.5 font-semibold text-plum-900 ring-1 ring-inset ring-ws-border">
                  Optional: {priorityCounts.optional}
                </span>
              </div>

              {sortedMissing.map((item) => (
                <FindingItemCard
                  key={item.id}
                  item={item}
                  label={`${item.category} — ${item.value}`}
                  extraBadges={[item.priority || 'Important']}
                  title={item.statement}
                  description={
                    item.priorityReason
                      ? `${item.impact} ${item.priorityReason}`
                      : item.impact
                  }
                  isSelected={selectedFinding?.id === item.id}
                  onSelect={handleSelectFinding}
                />
              ))}
            </div>
          )}
        </SectionCard>
      );
    }

    if (selectedCategory === 'vague') {
      return (
        <VagueWordsSection
          items={buckets.vague}
          selectedId={selectedFinding?.id}
          onSelect={handleSelectFinding}
        />
      );
    }

    return (
      <SectionCard
        id="category-panel-review"
        title="Findings Requiring Review"
        subtitle="Items whose supporting quote could not be verified verbatim, differed in casing, or failed validation. Never counted as Confirmed."
        count={buckets.needsReview.length}
        countTone="review"
      >
        {buckets.needsReview.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-6 text-center text-sm italic text-ws-muted">
            All quotes verified — no findings require review.
          </p>
        ) : (
          <div className="space-y-3">
            {buckets.needsReview.map((item) =>
              item.originalStatus === 'Contradiction' && item.evidenceB ? (
                <div
                  key={item.id}
                  className="rounded-r-2xl rounded-l-md border border-l-[3px] border-rose-200 border-l-rose-500 bg-rose-50/35 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-rose-700">
                      Contradiction
                    </span>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                      Needs Review
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-ws-ink">
                    {item.statement}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectFinding({
                          id: `${item.id}-a`,
                          status: 'Unclear',
                          title: 'Conflicting Statement A',
                          evidence: item.evidence,
                          sourceQuote: item.sourceQuote || item.evidence,
                          needsReview: true,
                        });
                        setShowOriginalOnMobile(true);
                      }}
                      className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-left text-ws-ink hover:border-rose-400"
                    >
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                        Statement A
                      </span>
                      <span className="mt-0.5 block italic">
                        &ldquo;{item.evidence}&rdquo;
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectFinding({
                          id: `${item.id}-b`,
                          status: 'Unclear',
                          title: 'Conflicting Statement B',
                          evidence: item.evidenceB,
                          sourceQuote: item.sourceQuoteB || item.evidenceB,
                          needsReview: true,
                        });
                        setShowOriginalOnMobile(true);
                      }}
                      className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-left text-ws-ink hover:border-rose-400"
                    >
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                        Statement B
                      </span>
                      <span className="mt-0.5 block italic">
                        &ldquo;{item.evidenceB}&rdquo;
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <FindingItemCard
                  key={item.id}
                  item={item}
                  label={item.category || item.type || 'Finding'}
                  title={item.statement || item.title || item.label || item.phrase}
                  description={item.reason || item.detail || item.issue}
                  isSelected={selectedFinding?.id === item.id}
                  onSelect={handleSelectFinding}
                />
              )
            )}
          </div>
        )}
      </SectionCard>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-ws-bg text-ws-ink">
      <AppHeader
        onGoHome={onGoHome}
        onNewRequest={onNewRequest}
        showNewRequest
      />

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-5 py-9 sm:px-6 sm:py-11 lg:px-8">
          {!analysis ? (
            <EmptyState
              title="No project request analysed yet"
              description="Paste a client message on the request input page to open your project analysis."
              actionLabel="Go to Request Input"
              onAction={onNewRequest}
            />
          ) : (
            <div className="space-y-6">
              {/* Document header */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-[1.5px] w-6 rounded-full bg-plum-600" aria-hidden="true" />
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-plum-600">
                      {analysis.isMock
                        ? `Request-Aware Mock · ${analysis.provider}`
                        : `Verified AI Analysis · ${analysis.provider}${
                            analysis.model ? ` (${analysis.model})` : ''
                          }`}
                    </p>
                  </div>
                  <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-plum-900 sm:text-[2.4rem]">
                    Your Project Analysis
                  </h1>
                  <p className="mt-1.5 max-w-2xl text-sm text-ws-muted">
                    Select any category below to inspect its findings alongside the
                    original client request.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onEditRequest}
                    className="rounded-full border border-ws-border bg-white px-4 py-2 text-xs font-semibold text-plum-900 transition-colors hover:bg-ws-section"
                  >
                    Edit Request
                  </button>
                  <button
                    type="button"
                    onClick={onNewRequest}
                    className="rounded-full bg-plum-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-plum-800"
                  >
                    Analyse Another
                  </button>
                </div>
              </div>

              {/* Workspace Tabs */}
              <div
                role="tablist"
                aria-label="Analysis workspace views"
                className="inline-flex w-full rounded-full border border-ws-border bg-ws-section p-1 sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'evidence'}
                  onClick={() => setActiveTab('evidence')}
                  className={`flex-1 rounded-full px-5 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
                    activeTab === 'evidence'
                      ? 'bg-plum-900 text-white shadow-sm'
                      : 'text-plum-900/75 hover:text-plum-900'
                  }`}
                >
                  Analysis Document
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'brief'}
                  onClick={() => setActiveTab('brief')}
                  className={`flex-1 rounded-full px-5 py-2 text-xs font-semibold transition-colors sm:flex-none sm:text-sm ${
                    activeTab === 'brief'
                      ? 'bg-plum-900 text-white shadow-sm'
                      : 'text-plum-900/75 hover:text-plum-900'
                  }`}
                >
                  Editable Brief &amp; Questions
                </button>
              </div>

              {activeTab === 'evidence' ? (
                <div className="space-y-5">
                  {/* 5 Interactive Category Boxes */}
                  <AnalysisCategorySelector
                    categories={categories}
                    selectedCategory={selectedCategory}
                    onSelectCategory={setSelectedCategory}
                  />

                  {/* Main 2-column workspace: Single Dynamic Category Panel + Sticky Original Request */}
                  <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
                    <div className="space-y-5 lg:col-span-7">
                      {/* Dynamic Category Content Panel (swaps in place, no forced scroll!) */}
                      {renderSelectedCategoryPanel()}

                      {/* Separate Secondary Navigation Bar */}
                      <div className="rounded-2xl border border-ws-border bg-ws-section/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-plum-900/75">
                            Additional Sections
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              aria-expanded={activeSecondary === 'contradictions'}
                              onClick={() => handleToggleSecondary('contradictions')}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                activeSecondary === 'contradictions'
                                  ? 'border-rose-500 bg-rose-600 text-white'
                                  : analysis.contradictions?.length > 0
                                    ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                                    : 'border-ws-border bg-white text-plum-900 hover:bg-ws-surface'
                              }`}
                            >
                              <span>Contradictions</span>
                              <span className="tabular-nums opacity-80">
                                ({analysis.contradictions?.length || 0})
                              </span>
                            </button>

                            <button
                              type="button"
                              aria-expanded={activeSecondary === 'deliverables'}
                              onClick={() => handleToggleSecondary('deliverables')}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                activeSecondary === 'deliverables'
                                  ? 'border-plum-900 bg-plum-900 text-white'
                                  : 'border-ws-border bg-white text-plum-900 hover:bg-ws-surface'
                              }`}
                            >
                              <span>Deliverables</span>
                              <span className="tabular-nums opacity-80">
                                ({analysis.deliverablesChecklist?.length || 0})
                              </span>
                            </button>

                            <button
                              type="button"
                              aria-expanded={activeSecondary === 'constraints'}
                              onClick={() => handleToggleSecondary('constraints')}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                activeSecondary === 'constraints'
                                  ? 'border-plum-900 bg-plum-900 text-white'
                                  : 'border-ws-border bg-white text-plum-900 hover:bg-ws-surface'
                              }`}
                            >
                              <span>Constraints &amp; Responsibilities</span>
                              <span className="tabular-nums opacity-80">
                                ({constraintsAndDeadlinesCount})
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setShowOriginalOnMobile((prev) => !prev)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-plum-600/35 bg-white px-3 py-1.5 text-xs font-semibold text-plum-600 hover:bg-ws-surface lg:hidden"
                            >
                              {showOriginalOnMobile
                                ? 'Hide Original Request'
                                : 'View Original Request'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Expandable Secondary Panel */}
                      {activeSecondary === 'contradictions' && (
                        <SectionCard
                          id="section-contradictions"
                          title="Contradictions"
                          subtitle="Conflicting statements preserved verbatim for client clarification."
                          count={analysis.contradictions?.length || 0}
                          countTone="review"
                        >
                          {!analysis.contradictions ||
                          analysis.contradictions.length === 0 ? (
                            <p className="rounded-2xl border border-dashed border-ws-border bg-white px-4 py-6 text-center text-sm italic text-ws-muted">
                              No contradictions detected in this client request.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {analysis.contradictions.map((c) => (
                                <div
                                  key={c.id}
                                  className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="font-display text-base font-semibold text-plum-900">
                                      {c.topic}
                                    </p>
                                    {c.needsReview && (
                                      <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                                        Needs Review
                                      </span>
                                    )}
                                  </div>
                                  <p className="mt-1 leading-relaxed text-ws-ink/80">
                                    {c.description}
                                  </p>
                                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleSelectFinding({
                                          id: `${c.id}-a`,
                                          status: 'Unclear',
                                          title: `${c.topic} (Statement A)`,
                                          evidence: c.evidenceA,
                                          sourceQuote: c.sourceQuoteA || c.evidenceA,
                                          needsReview: c.evidenceAVerified === false,
                                        });
                                        setShowOriginalOnMobile(true);
                                      }}
                                      className="rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-left text-ws-ink hover:border-rose-400"
                                    >
                                      <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                        Statement A
                                      </span>
                                      <span className="mt-0.5 block italic">
                                        &ldquo;{c.evidenceA || 'Missing'}&rdquo;
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleSelectFinding({
                                          id: `${c.id}-b`,
                                          status: 'Unclear',
                                          title: `${c.topic} (Statement B)`,
                                          evidence: c.evidenceB,
                                          sourceQuote: c.sourceQuoteB || c.evidenceB,
                                          needsReview: c.evidenceBVerified === false,
                                        });
                                        setShowOriginalOnMobile(true);
                                      }}
                                      className="rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-left text-ws-ink hover:border-rose-400"
                                    >
                                      <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                        Statement B
                                      </span>
                                      <span className="mt-0.5 block italic">
                                        &ldquo;{c.evidenceB || 'Missing'}&rdquo;
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </SectionCard>
                      )}

                      {activeSecondary === 'deliverables' && (
                        <DeliverablesChecklistSection
                          items={analysis.deliverablesChecklist}
                          selectedId={selectedFinding?.id}
                          onSelect={handleSelectFinding}
                        />
                      )}

                      {activeSecondary === 'constraints' && (
                        <ConstraintsResponsibilitiesSection
                          items={analysis.constraintsAndResponsibilities}
                          deadlines={analysis.deadlines}
                          selectedId={selectedFinding?.id}
                          onSelect={handleSelectFinding}
                        />
                      )}
                    </div>

                    {/* Sticky Original Client Request panel (always visible on desktop, toggleable on mobile) */}
                    <div
                      className={`lg:col-span-5 lg:block ${
                        showOriginalOnMobile ? 'block' : 'hidden'
                      }`}
                    >
                      <OriginalRequestPanel
                        originalRequest={analysis.originalRequest}
                        selectedFinding={selectedFinding}
                        onClearSelection={() => setSelectedFinding(null)}
                        onLoadSamplePreview={onLoadSamplePreview}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <BriefAndQuestionsView
                  originalRequest={analysis.originalRequest}
                  briefFields={briefFields}
                  originalBriefFields={analysis.projectBriefFields || []}
                  deliverables={editableDeliverables}
                  originalDeliverables={analysis.deliverablesChecklist || []}
                  questions={questions}
                  originalQuestions={analysis.clarificationQuestions || []}
                  questionAnswers={questionAnswers}
                  collectedAnswersSummary={collectedAnswersSummary}
                  generatedBrief={generatedBrief}
                  isBuildingBrief={isBuildingBrief}
                  briefError={briefError}
                  summaryConfirmedCount={buckets.confirmed.length}
                  showComparison={showComparison}
                  onToggleComparison={() => setShowComparison((prev) => !prev)}
                  onResetAll={handleResetAllEdits}
                  onChangeAnswer={handleChangeAnswer}
                  onClearAnswer={handleClearAnswer}
                  onBuildMyBrief={handleBuildMyBrief}
                  onDismissGeneratedBrief={() => setGeneratedBrief(null)}
                  onUpdateField={handleUpdateField}
                  onVerifyField={handleVerifyField}
                  onResetField={handleResetField}
                  onToggleDeliverableChecked={handleToggleDeliverableChecked}
                  onVerifyDeliverable={handleVerifyDeliverable}
                  onResetDeliverable={handleResetDeliverable}
                  onUpdateQuestion={handleUpdateQuestion}
                  onResetQuestion={handleResetQuestion}
                  onAddQuestion={handleAddQuestion}
                  onRemoveQuestion={handleRemoveQuestion}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Mobile quick-toggle bar when a finding is selected */}
      {activeTab === 'evidence' && selectedFinding && !showOriginalOnMobile && (
        <div className="sticky bottom-3 z-30 mx-auto w-full max-w-md px-4 lg:hidden">
          <div className="flex items-center justify-between gap-3 rounded-full bg-plum-900 px-4 py-2.5 text-xs text-white shadow-paper">
            <span className="truncate font-medium">
              {selectedFinding.evidence
                ? 'Quote ready to inspect'
                : 'Missing item — check source'}
            </span>
            <button
              type="button"
              onClick={() => setShowOriginalOnMobile(true)}
              className="shrink-0 rounded-full bg-plum-600 px-3 py-1 font-semibold text-white hover:bg-plum-500"
            >
              View Original Request
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
