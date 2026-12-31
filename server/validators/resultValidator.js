import { AppError } from '../middleware/errorHandler.js';
import {
  ALLOWED_MISSING_PRIORITIES,
  assignDynamicMissingPriority,
  countMissingPriorities,
  normalizeMissingPriorityValue,
  sortMissingByPriority,
} from '../services/missingPriority.js';

// Deterministic backend validation for BriefReady AI outputs.
// Never relies on AI self-reported confidence scores.
// - Tiered quote matching: exact -> whitespace/formatting normalized -> case-insensitive fallback
// - Preserves original displayed quote; never silently alters or fabricates source text
// - Recalculates bad/missing character offsets when the quote is verified in the source
// - Semantic deduplication across categories and additional sections (e.g. repeated deadlines)
// - Separates technical validation warnings from project-level Needs Review items

export const ALLOWED_STATUSES = Object.freeze(['Confirmed', 'Unclear', 'Missing']);
export const ALLOWED_PRIORITIES = Object.freeze(['High', 'Medium', 'Low']);

const STATUS_SET = new Set(ALLOWED_STATUSES);
const PRIORITY_SET = new Set(ALLOWED_PRIORITIES);

// Phrases that strongly signal a requirement's STATUS is missing/unknown rather than confirmed.
// Scoped specifically to status claims so genuine features (e.g. "handle missing form fields")
// are not falsely downgraded to Missing.
const MISSING_CLAIM_PATTERNS = [
  /\bto be confirmed\b/i,
  /\bto be decided\b/i,
  /\btbd\b/i,
  /\bnot mentioned\b/i,
  /\bnot specified\b/i,
  /\bnot stated\b/i,
  /\bnot provided\b/i,
  /\bno (?:budget|deadline|date|timeline|owner|details|target audience|pricing|revision)s? (?:provided|specified|mentioned|stated|given)\b/i,
  /\b(?:budget|deadline|date|timeline|owner|audience|scope|price|cost|pricing|revisions?) (?:is|are|was|were) (?:missing|unknown|unspecified|unclear|tbd|not mentioned|not specified|not provided|not stated)\b/i,
];

const MONTH_MAP = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

const WORD_NUM_MAP = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, ninety: 90,
};

const DEADLINE_LABEL_RE =
  /\b(?:deadline|due\s*date|delivery\s*date|launch\s*date|completion\s*date|target\s*date|target\s*timeline|timeline)\b/i;

const SEMANTIC_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'at', 'by', 'with',
  'is', 'are', 'be', 'will', 'should', 'must', 'need', 'needs', 'needed', 'requested',
  'stated', 'client', 'project', 'delivery', 'target', 'final', 'include', 'including',
  'support', 'supports', 'functionality', 'feature', 'requirement', 'detail',
]);

function ensureArray(value, path, issues) {
  if (Array.isArray(value)) return value;
  if (value !== undefined) {
    issues.push(
      createIssue(
        'INVALID_ARRAY_TYPE',
        'error',
        path,
        `Expected an array at "${path}".`,
        null,
        'review'
      )
    );
  }
  return [];
}

function createIssue(code, severity, path, message, meta = null, kind = 'validation') {
  return {
    code,
    severity, // 'error' | 'warning'
    kind, // 'validation' (technical check/normalization) | 'review' (unsupported/conflict/schema failure)
    path,
    message,
    ...(meta ? { meta } : {}),
  };
}

function cleanString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback;
}

function cleanEvidence(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function looksLikeMissingClaim(text) {
  if (!text) return false;
  return MISSING_CLAIM_PATTERNS.some((pattern) => pattern.test(text));
}

// Normalizes ONLY harmless formatting differences (leading/trailing whitespace,
// repeated spaces/tabs/newlines/NBSP, curly quotes) while preserving ALL punctuation,
// numbers, symbols, and meaningful text. Tracks exact index mapping back to raw text.
function normalizeWithIndexMap(raw) {
  let normalized = '';
  const startMap = [];
  const endMap = [];

  let i = 0;
  // Skip leading whitespace
  while (i < raw.length && /[\s\u00A0]/.test(raw[i])) i += 1;

  while (i < raw.length) {
    const ch = raw[i];
    if (/[\s\u00A0]/.test(ch)) {
      const wsStart = i;
      while (i < raw.length && /[\s\u00A0]/.test(raw[i])) i += 1;
      // Only emit a single space if more non-whitespace characters follow
      if (i < raw.length) {
        normalized += ' ';
        startMap.push(wsStart);
        endMap.push(i);
      }
      continue;
    }

    let mapped = ch;
    if (ch === '\u2018' || ch === '\u2019') mapped = "'";
    else if (ch === '\u201C' || ch === '\u201D') mapped = '"';

    normalized += mapped;
    startMap.push(i);
    endMap.push(i + 1);
    i += 1;
  }

  return { normalized, startMap, endMap };
}

function normalizeQueryFormatting(raw) {
  return raw
    .trim()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\s\u00A0]+/g, ' ');
}

function tryMatchNormalized(normalized, startMap, endMap, queryNorm) {
  if (!queryNorm) return null;

  // Exact case-sensitive normalized match
  const normIdx = normalized.indexOf(queryNorm);
  if (normIdx !== -1) {
    return {
      matchType: 'whitespace-normalized',
      exactMatch: true,
      caseInsensitiveMatch: true,
      rawStart: startMap[normIdx],
      rawEnd: endMap[normIdx + queryNorm.length - 1],
    };
  }

  // Case-insensitive normalized match
  const lowerIdx = normalized.toLowerCase().indexOf(queryNorm.toLowerCase());
  if (lowerIdx !== -1) {
    return {
      matchType: 'case-insensitive',
      exactMatch: false,
      caseInsensitiveMatch: true,
      rawStart: startMap[lowerIdx],
      rawEnd: endMap[lowerIdx + queryNorm.length - 1],
    };
  }

  return null;
}

// Multi-tier deterministic quote verifier:
//   1. exact                  -> verbatim substring match in originalRequest
//   2. whitespace-normalized  -> exact casing, harmless whitespace/smart-quote/trailing-stop diff
//   3. case-insensitive       -> same wording & punctuation, differing only in letter casing
//   4. not-found              -> genuinely absent from originalRequest (NEVER accepted!)
export function verifyExactQuote(originalRequest, evidence) {
  if (!evidence) {
    return {
      exactMatch: false,
      caseInsensitiveMatch: false,
      whitespaceNormalized: false,
      matchType: 'not-found',
      sourceQuote: null,
      computedOffset: null,
    };
  }

  // Tier 1: exact verbatim substring match
  const exactIndex = originalRequest.indexOf(evidence);
  if (exactIndex !== -1) {
    return {
      exactMatch: true,
      caseInsensitiveMatch: true,
      whitespaceNormalized: false,
      matchType: 'exact',
      sourceQuote: originalRequest.slice(exactIndex, exactIndex + evidence.length),
      computedOffset: {
        start: exactIndex,
        end: exactIndex + evidence.length,
      },
    };
  }

  const { normalized, startMap, endMap } = normalizeWithIndexMap(originalRequest);
  const queryNorm = normalizeQueryFormatting(evidence);

  if (queryNorm.length === 0) {
    return {
      exactMatch: false,
      caseInsensitiveMatch: false,
      whitespaceNormalized: false,
      matchType: 'not-found',
      sourceQuote: null,
      computedOffset: null,
    };
  }

  // Tier 2 & 3: whitespace/smart-quote normalized (case-sensitive first, then case-insensitive)
  let hit = tryMatchNormalized(normalized, startMap, endMap, queryNorm);

  // Safe trailing sentence-stop fallback (e.g., AI added/omitted one trailing "." / "," / ";")
  // Never strips "?", "!", "%", currency symbols, decimals, or internal punctuation!
  if (!hit && /[A-Za-z0-9][.,;]$/.test(queryNorm) && queryNorm.length > 3) {
    const withoutTrailingStop = queryNorm.slice(0, -1);
    hit = tryMatchNormalized(normalized, startMap, endMap, withoutTrailingStop);
  }

  if (hit) {
    return {
      exactMatch: hit.exactMatch,
      caseInsensitiveMatch: hit.caseInsensitiveMatch,
      whitespaceNormalized: queryNorm !== evidence || hit.matchType === 'whitespace-normalized',
      matchType: hit.matchType,
      sourceQuote: originalRequest.slice(hit.rawStart, hit.rawEnd),
      computedOffset: { start: hit.rawStart, end: hit.rawEnd },
    };
  }

  // Tier 4: truly not found in the original client request
  return {
    exactMatch: false,
    caseInsensitiveMatch: false,
    whitespaceNormalized: false,
    matchType: 'not-found',
    sourceQuote: null,
    computedOffset: null,
  };
}

// Validates optional character offsets against originalRequest and the matched sourceQuote.
// When the quote IS verified in the source, bad offsets emit technical warnings and
// are recalculated rather than rejecting genuine evidence!
export function verifyCharacterOffsets(
  originalRequest,
  expectedQuote,
  startOffset,
  endOffset,
  path,
  issues,
  { quoteAlreadyVerified = false } = {}
) {
  const hasStart = startOffset !== undefined && startOffset !== null;
  const hasEnd = endOffset !== undefined && endOffset !== null;
  const severity = quoteAlreadyVerified ? 'warning' : 'error';

  if (!hasStart && !hasEnd) {
    return { provided: false, valid: null, reason: null };
  }

  if (!hasStart || !hasEnd) {
    const message = 'Both startOffset and endOffset must be provided together.';
    issues.push(
      createIssue('INCOMPLETE_OFFSETS', severity, path, message, null, 'validation')
    );
    return { provided: true, valid: false, reason: message };
  }

  if (!Number.isInteger(startOffset) || !Number.isInteger(endOffset)) {
    const message = 'Character offsets must be integers.';
    issues.push(
      createIssue(
        'INVALID_OFFSET_TYPE',
        severity,
        path,
        message,
        { startOffset, endOffset },
        'validation'
      )
    );
    return { provided: true, valid: false, reason: message };
  }

  if (
    startOffset < 0 ||
    endOffset > originalRequest.length ||
    startOffset >= endOffset
  ) {
    const message = `Character offsets [${startOffset}, ${endOffset}] are out of bounds for original request length ${originalRequest.length}.`;
    issues.push(
      createIssue(
        'OFFSET_OUT_OF_BOUNDS',
        severity,
        path,
        message,
        { startOffset, endOffset, textLength: originalRequest.length },
        'validation'
      )
    );
    return { provided: true, valid: false, reason: message };
  }

  const sliceAtOffset = originalRequest.slice(startOffset, endOffset);
  if (expectedQuote && sliceAtOffset !== expectedQuote) {
    const message = `Text at offsets [${startOffset}, ${endOffset}] ("${sliceAtOffset}") does not match quoted evidence ("${expectedQuote}").`;
    issues.push(
      createIssue(
        'OFFSET_TEXT_MISMATCH',
        severity,
        path,
        message,
        { startOffset, endOffset, expected: expectedQuote, actual: sliceAtOffset },
        'validation'
      )
    );
    return { provided: true, valid: false, reason: message };
  }

  return { provided: true, valid: true, reason: null };
}

// --- Semantic Canonicalization Helpers ---
function pad2(n) {
  return String(n).padStart(2, '0');
}

export function extractCanonicalDateKey(text) {
  if (!text || typeof text !== 'string') return null;

  // ISO: 2027-02-15
  const iso = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `date:${iso[1]}-${iso[2]}-${iso[3]}`;

  // Slash: 15/02/2027 or 15/02/27
  const slash = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/);
  if (slash) {
    const yr = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    return `date:${yr}-${pad2(Number(slash[2]))}-${pad2(Number(slash[1]))}`;
  }

  const monthRegexStr = Object.keys(MONTH_MAP).join('|');

  // Day Month [Year]: "15 February 2027", "15th Feb 2027", "15 of March"
  const dmy = text.match(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${monthRegexStr})(?:,?\\s*(\\d{4}))?\\b`, 'i')
  );
  if (dmy) {
    const day = pad2(Number(dmy[1]));
    const month = pad2(MONTH_MAP[dmy[2].toLowerCase()]);
    const yr = dmy[3] || 'XXXX';
    return `date:${yr}-${month}-${day}`;
  }

  // Month Day [Year]: "February 15, 2027", "Jan 10"
  const mdy = text.match(
    new RegExp(`\\b(${monthRegexStr})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`, 'i')
  );
  if (mdy) {
    const month = pad2(MONTH_MAP[mdy[1].toLowerCase()]);
    const day = pad2(Number(mdy[2]));
    const yr = mdy[3] || 'XXXX';
    return `date:${yr}-${month}-${day}`;
  }

  // Quarter + Year: "Q3 2027"
  const quarter = text.match(/\b(Q[1-4])\s+(\d{4})\b/i);
  if (quarter) return `quarter:${quarter[2]}-${quarter[1].toUpperCase()}`;

  // Month + Year: "March 2027"
  const my = text.match(new RegExp(`\\b(${monthRegexStr})\\s+(\\d{4})\\b`, 'i'));
  if (my) return `month:${my[2]}-${pad2(MONTH_MAP[my[1].toLowerCase()])}`;

  // Duration ranges: "within 2-3 weeks"
  const durRange = text.match(
    /\b(\d+|one|two|three|four|five|six)\s*(?:[-–—]|to)\s*(\d+|two|three|four|five|six|eight|ten|twelve)\s+(day|week|month|year)s?\b/i
  );
  if (durRange) {
    const a = WORD_NUM_MAP[durRange[1].toLowerCase()] ?? Number(durRange[1]);
    const b = WORD_NUM_MAP[durRange[2].toLowerCase()] ?? Number(durRange[2]);
    return `dur:${a}-${b}:${durRange[3].toLowerCase()}`;
  }

  // Exact duration: "within two months", "in 10 days"
  const dur = text.match(
    /\b(?:within|in)\s+(a|\d+|one|two|three|four|five|six|ten|twelve|thirty|sixty|ninety)\s+(day|week|month|year)s?\b/i
  );
  if (dur) {
    const rawN = dur[1].toLowerCase();
    const n = rawN === 'a' ? 1 : (WORD_NUM_MAP[rawN] ?? Number(rawN));
    return `dur:${n}:${dur[2].toLowerCase()}`;
  }

  // Relative windows: "next month", "end of April", "as soon as possible", "next Friday"
  const rel = text.match(
    /\b(as soon as possible|asap|(?:end|start|beginning|middle)\s+of\s+(?:the\s+|this\s+|next\s+)?[a-z]+|(?:this|next)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month|quarter|year)|soon)\b/i
  );
  if (rel) {
    const token = rel[1].toLowerCase() === 'asap' ? 'as soon as possible' : rel[1].toLowerCase();
    return `rel:${token.replace(/\s+/g, ' ').trim()}`;
  }

  return null;
}

export function extractCanonicalMoneyKey(text) {
  if (!text || typeof text !== 'string') return null;

  const detectCurrency = (chunk) => {
    if (/₹|\bRs\.?\b|\bINR\b|\brupees?\b/i.test(chunk)) return 'INR';
    if (/\$|\bUSD\b|\bdollars?\b/i.test(chunk)) return 'USD';
    if (/£|\bGBP\b|\bpounds?\b/i.test(chunk)) return 'GBP';
    if (/€|\bEUR\b|\beuros?\b/i.test(chunk)) return 'EUR';
    return null;
  };

  const parseNum = (numStr, kFlag) => {
    const val = Number.parseFloat(String(numStr).replace(/,/g, ''));
    if (!Number.isFinite(val)) return null;
    return kFlag ? val * 1000 : val;
  };

  // Range first so "$2,000 to $5,000" produces a distinct range key
  const range = text.match(
    /(?:₹|Rs\.?\s?|INR\s?|\$|USD\s?|£|GBP\s?|€|EUR\s?)?(\d[\d,]*(?:\.\d{1,2})?)\s*([kK])?(?:\s+(?:rupees|INR|dollars|USD|pounds|GBP|euros|EUR))?\s*(?:[-–—]|to|and)\s*(?:₹|Rs\.?\s?|INR\s?|\$|USD\s?|£|GBP\s?|€|EUR\s?)?(\d[\d,]*(?:\.\d{1,2})?)\s*([kK])?(?:\s+(?:rupees|INR|dollars|USD|pounds|GBP|euros|EUR))?/i
  );
  if (range) {
    const curr = detectCurrency(range[0]);
    if (curr) {
      return `range:${curr}:${parseNum(range[1], Boolean(range[2]))}-${parseNum(range[3], Boolean(range[4]))}`;
    }
  }

  const sym = text.match(
    /(₹|Rs\.?\s?|INR\s?|\$|USD\s?|£|GBP\s?|€|EUR\s?)(\d[\d,]*(?:\.\d{1,2})?)\s*([kK])?/i
  );
  if (sym) {
    const curr = detectCurrency(sym[1]);
    return `money:${curr}:${parseNum(sym[2], Boolean(sym[3]))}`;
  }

  const word = text.match(
    /(\d[\d,]*(?:\.\d{1,2})?)\s*([kK])?\s+(rupees|INR|dollars|USD|pounds|GBP|euros|EUR)\b/i
  );
  if (word) {
    const curr = detectCurrency(word[3]);
    return `money:${curr}:${parseNum(word[1], Boolean(word[2]))}`;
  }

  return null;
}

function normalizeSemanticTokens(text) {
  if (!text || typeof text !== 'string') return '';
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9₹$£€%+.-]+/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length > 0 && !SEMANTIC_STOP_WORDS.has(tok));
  return [...new Set(tokens)].sort().join(' ');
}

function getTokenSet(text) {
  const norm = normalizeSemanticTokens(text);
  return norm ? new Set(norm.split(' ')) : new Set();
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

// Classifies common responsibility/content-asset phrases into canonical attribute buckets
// so "Responsibility / Content Ownership" and "Text and Images / Content & Assets"
// referring to the same source quote and owner collapse cleanly — while distinct owners
// or assets (e.g., "photographs" vs "copywriting") remain separate!
function getSemanticConceptKey(item, defaultCategory = '') {
  const cat = (item.category || item.type || item.label || defaultCategory).toLowerCase();
  const body = [item.statement, item.title, item.label, item.detail, item.statedDate]
    .filter((s) => typeof s === 'string')
    .join(' ');
  const quote = (item.sourceQuote || item.evidence || '').toLowerCase().trim();
  const combined = `${cat} ${body} ${quote}`.toLowerCase();

  // Deadlines
  if (DEADLINE_LABEL_RE.test(cat) || DEADLINE_LABEL_RE.test(body)) {
    const dk = extractCanonicalDateKey(`${body} ${quote}`);
    if (dk) return `deadline::${dk}`;
  }

  // Budgets
  if (cat.includes('budget') || /\bbudget\b/i.test(body)) {
    const mk = extractCanonicalMoneyKey(`${body} ${quote}`);
    if (mk) return `budget::${mk}`;
  }

  // Content ownership / text & images / assets responsibility
  const isContentResp =
    /\b(?:responsibility|content\s+ownership|content\s*&?\s*assets|copy|text\s+and\s+images?|photographs?|photos?)\b/i.test(
      `${cat} ${body}`
    ) &&
    /\b(?:provide|supply|write|own|ownership|assets?|content|text|images?|photos?|photographs?)\b/i.test(
      combined
    );

  if (isContentResp) {
    const ownerRaw = (item.owner || '').toLowerCase();
    const ownerBucket =
      /\b(?:tbc|to be confirmed|not sure|undecided|unclear|unknown)\b/i.test(`${ownerRaw} ${combined}`)
        ? 'tbc'
        : /\b(?:client|i will|we will)\b/i.test(`${ownerRaw} ${combined}`)
          ? 'client'
          : ownerRaw || 'unspecified';
    const hasText = /\b(?:text|copy|written|write|content)\b/i.test(`${body} ${quote}`);
    const hasVisual = /\b(?:images?|photos?|photographs?|assets?|visuals?)\b/i.test(`${body} ${quote}`);
    const assetBucket =
      hasText && hasVisual
        ? 'text-and-assets'
        : hasVisual
          ? 'visual-assets'
          : 'text-content';
    return `content-resp::${ownerBucket}::${assetBucket}`;
  }

  return null;
}

function scoreFindingQuality(item) {
  let score = 0;
  if (item.evidenceVerified === true) score += 8;
  if (item.exactMatch === true) score += 4;
  if (item.offsetVerified === true) score += 2;
  if (item.status === 'Confirmed') score += 4;
  else if (item.status === 'Unclear') score += 2;
  if (item.needsReview === false) score += 2;
  const infoLen = [
    item.statement,
    item.title,
    item.label,
    item.detail,
    item.note,
    item.reason,
    item.statedDate,
  ]
    .filter((s) => typeof s === 'string')
    .join(' ').length;
  return score + Math.min(infoLen, 200) / 200;
}

function tokenContainmentRatio(smallerSet, largerSet) {
  if (smallerSet.size === 0 || largerSet.size === 0) return 0;
  let shared = 0;
  for (const tok of smallerSet) {
    if (largerSet.has(tok)) shared += 1;
  }
  return shared / smallerSet.size;
}

const FUNCTIONAL_FAMILY_RE =
  /\b(?:functionality|feature|core\s+feature|e-?commerce|ordering|lead\s+capture|authentication|payments?|scheduling|communication|messaging|integration|automation|app\s+feature|data\s+export|workflow|admin|marketing|localization|ui|reporting|api)\b/i;

// Checks whether a shorter finding's source span AND meaningful tokens are already
// subsumed inside a richer finding (e.g., "Include a shopping cart" quoting "cart"
// inside "Add food items to their cart", or "Feedback Response Time: within two days"
// inside "The designer will provide feedback within two days of each submission").
// Never merges disjoint spans, distinct features, or Budget/Deadline/Audience/Purpose items!
function isSubsumedByRicherFinding(a, b) {
  if (a.status !== b.status) return false;

  const catA = (a.category || a.label || a.type || '').toLowerCase();
  const catB = (b.category || b.label || b.type || '').toLowerCase();
  const isActivityTimeframe =
    /\b(?:feedback|response\s+time|review|revision|support|turnaround|sla)\b/.test(catA);
  const bothFunctionalFamily =
    FUNCTIONAL_FAMILY_RE.test(catA) && FUNCTIONAL_FAMILY_RE.test(catB);
  const bothUncategorized = !catA && !catB;

  if (
    !bothUncategorized &&
    !bothFunctionalFamily &&
    catA &&
    catB &&
    catA !== catB &&
    !isActivityTimeframe
  ) {
    return false;
  }

  const spanA =
    a.computedOffset && Number.isInteger(a.computedOffset.start) && Number.isInteger(a.computedOffset.end)
      ? a.computedOffset
      : null;
  const spanB =
    b.computedOffset && Number.isInteger(b.computedOffset.start) && Number.isInteger(b.computedOffset.end)
      ? b.computedOffset
      : null;
  const quoteA = (a.sourceQuote || a.evidence || '').toLowerCase().trim();
  const quoteB = (b.sourceQuote || b.evidence || '').toLowerCase().trim();

  if (!quoteA || !quoteB || quoteA.length < 4 || quoteB.length < 4) return false;

  const strictSpanContained = Boolean(
    spanA && spanB && spanA.start >= spanB.start && spanA.end <= spanB.end && quoteA.length < quoteB.length
  );
  const aInsideB =
    strictSpanContained ||
    (quoteA.length < quoteB.length && quoteB.includes(quoteA));
  if (!aInsideB) return false;

  // Compare core meaningful tokens from the shorter quote + statement against the longer statement + quote.
  const tokensA = getTokenSet(
    `${a.sourceQuote || a.evidence || ''} ${a.statedDate || a.detail || ''}`
  );
  const tokensB = getTokenSet(
    `${b.statement || b.title || b.label || b.detail || ''} ${b.sourceQuote || b.evidence || ''}`
  );
  // Allow 1-token exact feature nouns (e.g., "cart", "checkout", "login") ONLY under strict
  // character-span containment within the same functional family or uncategorized deliverables.
  const minTokens = strictSpanContained && (bothUncategorized || bothFunctionalFamily) ? 1 : 2;
  if (tokensA.size < minTokens || tokensB.size <= tokensA.size) return false;

  return tokenContainmentRatio(tokensA, tokensB) >= 0.8;
}

function dedupeSemantically(list, keyFn, arrayName, issues) {
  const byKey = new Map();
  const orderedKeys = [];
  const passthrough = [];

  for (const item of list) {
    const key = keyFn(item);
    if (!key) {
      passthrough.push(item);
      continue;
    }

    if (!byKey.has(key)) {
      byKey.set(key, item);
      orderedKeys.push(key);
    } else {
      const existing = byKey.get(key);
      const keepNew = scoreFindingQuality(item) > scoreFindingQuality(existing);
      byKey.set(key, keepNew ? item : existing);
      issues.push(
        createIssue(
          'SEMANTIC_DUPLICATE_MERGED',
          'warning',
          arrayName,
          `Merged duplicate semantic finding "${key}" inside ${arrayName}, keeping the most accurate/informative entry.`,
          { key, kept: keepNew ? 'new' : 'existing' },
          'validation'
        )
      );
    }
  }

  // Second pass: merge items sharing the exact same verified sourceQuote with high
  // token overlap (Jaccard >= 0.6), OR where a narrower finding's span and meaningful
  // tokens are strictly contained inside a richer finding (preserving all details!).
  const stageOne = [...orderedKeys.map((k) => byKey.get(k)), ...passthrough];
  const finalList = [];

  for (const candidate of stageOne) {
    const candQuote = (candidate.sourceQuote || candidate.evidence || '').toLowerCase().trim();
    const candTokens = getTokenSet(
      candidate.statement || candidate.title || candidate.label || candidate.detail || ''
    );
    const matchIdx = finalList.findIndex((existing) => {
      if (existing.status !== candidate.status) return false;
      const exQuote = (existing.sourceQuote || existing.evidence || '').toLowerCase().trim();

      if (candQuote.length >= 6 && exQuote && exQuote === candQuote && candTokens.size >= 2) {
        const exTokens = getTokenSet(
          existing.statement || existing.title || existing.label || existing.detail || ''
        );
        if (jaccardSimilarity(exTokens, candTokens) >= 0.6) return true;
      }

      // Span + token containment merge (e.g. response time nested inside its responsibility sentence)
      return isSubsumedByRicherFinding(candidate, existing) || isSubsumedByRicherFinding(existing, candidate);
    });

    if (matchIdx === -1) {
      finalList.push(candidate);
    } else {
      const existing = finalList[matchIdx];
      // Prefer the richer, more complete finding when one strictly contains the other.
      const keepNew =
        isSubsumedByRicherFinding(existing, candidate) ||
        (!isSubsumedByRicherFinding(candidate, existing) &&
          scoreFindingQuality(candidate) > scoreFindingQuality(existing));
      finalList[matchIdx] = keepNew ? candidate : existing;
      issues.push(
        createIssue(
          'SEMANTIC_DUPLICATE_MERGED',
          'warning',
          arrayName,
          `Merged semantically overlapping findings citing "${candQuote}" inside ${arrayName}, preserving full details.`,
          { quote: candQuote, kept: keepNew ? 'new' : 'existing' },
          'validation'
        )
      );
    }
  }

  return finalList;
}

function validateFinding(
  originalRequest,
  rawItem,
  path,
  options,
  issues,
  ignoredConfidenceCounter
) {
  const {
    allowedBucketStatuses = ALLOWED_STATUSES,
    defaultStatus = 'Unclear',
    isMissingBucket = false,
  } = options;

  // Never trust AI self-reported confidence scores.
  if (
    rawItem &&
    (rawItem.confidence !== undefined || rawItem.confidenceScore !== undefined)
  ) {
    ignoredConfidenceCounter.count += 1;
    issues.push(
      createIssue(
        'AI_CONFIDENCE_IGNORED',
        'warning',
        path,
        'AI self-reported confidence score was ignored; deterministic evidence rules were used instead.',
        null,
        'validation'
      )
    );
  }

  const rawStatus = rawItem?.status;
  let status = defaultStatus;
  let statusInvalid = false;

  if (!STATUS_SET.has(rawStatus)) {
    statusInvalid = true;
    status = defaultStatus === 'Confirmed' ? 'Unclear' : defaultStatus;
    issues.push(
      createIssue(
        'INVALID_STATUS_VALUE',
        'error',
        path,
        `Invalid status "${rawStatus}". Allowed values are: ${ALLOWED_STATUSES.join(', ')}.`,
        { rawStatus, fallbackStatus: status },
        'review'
      )
    );
  } else if (!allowedBucketStatuses.includes(rawStatus)) {
    statusInvalid = true;
    status = rawStatus;
    issues.push(
      createIssue(
        'BUCKET_STATUS_MISMATCH',
        'error',
        path,
        `Status "${rawStatus}" is not allowed in this section (expected: ${allowedBucketStatuses.join(', ')}).`,
        { rawStatus, allowedBucketStatuses },
        'review'
      )
    );
  } else {
    status = rawStatus;
  }

  const rawEvidence = cleanEvidence(rawItem?.evidence);
  const reviewReasons = [];
  let unsupportedClaim = false;

  // Handle Missing-only buckets OR items whose status is actually 'Missing'.
  // IMPORTANT: Mixed buckets (constraints, deadlines, responsibilities) allow
  // Confirmed, Unclear, and Missing — they must NOT be treated as Missing-only just
  // because their fallback defaultStatus is 'Missing'!
  if (isMissingBucket || status === 'Missing') {
    if (isMissingBucket && rawStatus === 'Confirmed') {
      unsupportedClaim = true;
      reviewReasons.push('Missing item was incorrectly labelled as Confirmed.');
      issues.push(
        createIssue(
          'MISSING_ITEM_INVALID_STATUS',
          'error',
          path,
          'A missing information item cannot be presented as Confirmed.',
          null,
          'review'
        )
      );
    }

    if (rawEvidence !== null && isMissingBucket) {
      issues.push(
        createIssue(
          'MISSING_ITEM_HAS_EVIDENCE',
          'warning',
          path,
          'Missing item included an evidence quote and was normalised to evidence: null.',
          { rawEvidence },
          'validation'
        )
      );
    }

    return {
      status: isMissingBucket ? 'Missing' : status,
      originalStatus: rawStatus,
      evidence: null,
      sourceQuote: null,
      matchType: null,
      exactMatch: null,
      caseInsensitiveMatch: null,
      whitespaceNormalized: null,
      evidenceVerified: null,
      offsetVerified: null,
      offsetRecalculated: false,
      startOffset: null,
      endOffset: null,
      computedOffset: null,
      unsupportedClaim,
      needsReview: unsupportedClaim || statusInvalid,
      reviewReason: reviewReasons.length > 0 ? reviewReasons.join(' ') : null,
    };
  }

  // Non-missing items MUST have supporting evidence that genuinely exists in the source.
  const evidence = rawEvidence;
  let sourceQuote = null;
  let matchType = 'not-found';
  let evidenceVerified = false;
  let exactMatch = false;
  let caseInsensitiveMatch = false;
  let whitespaceNormalized = false;
  let computedOffset = null;
  let offsetVerified = null;
  let offsetRecalculated = false;

  if (!evidence) {
    unsupportedClaim = true;
    reviewReasons.push('Non-missing finding is missing required supporting evidence.');
    issues.push(
      createIssue(
        'MISSING_EVIDENCE',
        'error',
        path,
        'Every non-missing finding must include a supporting quote from the original request.',
        null,
        'review'
      )
    );
  } else {
    const quoteCheck = verifyExactQuote(originalRequest, evidence);
    matchType = quoteCheck.matchType;
    exactMatch = quoteCheck.exactMatch;
    caseInsensitiveMatch = quoteCheck.caseInsensitiveMatch;
    whitespaceNormalized = quoteCheck.whitespaceNormalized;
    sourceQuote = quoteCheck.sourceQuote;
    computedOffset = quoteCheck.computedOffset;

    if (quoteCheck.matchType === 'exact') {
      evidenceVerified = true;
    } else if (quoteCheck.matchType === 'whitespace-normalized') {
      evidenceVerified = true;
      issues.push(
        createIssue(
          'EVIDENCE_WHITESPACE_NORMALIZED',
          'warning',
          path,
          `Evidence quote matched after normalizing harmless whitespace/formatting differences; source quote preserved.`,
          { evidence, sourceQuote },
          'validation'
        )
      );
    } else if (quoteCheck.matchType === 'case-insensitive') {
      // Fallback accepted WITHOUT changing displayed quote, logged as a technical warning.
      evidenceVerified = true;
      issues.push(
        createIssue(
          'EVIDENCE_CASE_MISMATCH',
          'warning',
          path,
          `Evidence quote "${evidence}" matched case-insensitively to "${sourceQuote}"; original displayed quote preserved.`,
          { evidence, sourceQuote },
          'validation'
        )
      );
    } else {
      unsupportedClaim = true;
      reviewReasons.push(
        'Quoted evidence was not found in the original client request.'
      );
      issues.push(
        createIssue(
          'EVIDENCE_NOT_FOUND',
          'error',
          path,
          `Evidence quote "${evidence}" was not found in the original client request.`,
          { evidence },
          'review'
        )
      );
    }

    // Validate optional offsets; recalculate when the quote itself IS verified!
    const offsetCheck = verifyCharacterOffsets(
      originalRequest,
      sourceQuote || evidence,
      rawItem?.startOffset,
      rawItem?.endOffset,
      path,
      issues,
      { quoteAlreadyVerified: evidenceVerified }
    );
    offsetVerified = offsetCheck.valid;

    if (evidenceVerified && offsetCheck.valid === false && quoteCheck.computedOffset) {
      offsetRecalculated = true;
      computedOffset = quoteCheck.computedOffset;
      issues.push(
        createIssue(
          'OFFSET_RECALCULATED',
          'warning',
          path,
          `Supplied offsets were inaccurate and were recalculated from the original source as [${computedOffset.start}, ${computedOffset.end}].`,
          {
            supplied: { startOffset: rawItem?.startOffset, endOffset: rawItem?.endOffset },
            recalculated: computedOffset,
          },
          'validation'
        )
      );
    }
  }

  // Prevent missing/unknown claims from masquerading as Confirmed.
  const combinedClaimText = [
    rawItem?.statement,
    rawItem?.title,
    rawItem?.detail,
    rawItem?.value,
    rawItem?.statedDate,
    rawItem?.owner,
  ]
    .filter((part) => typeof part === 'string')
    .join(' ');

  if (status === 'Confirmed' && looksLikeMissingClaim(combinedClaimText)) {
    unsupportedClaim = true;
    reviewReasons.push(
      'Finding describes missing or unconfirmed information and cannot be treated as Confirmed.'
    );
    issues.push(
      createIssue(
        'MISSING_MARKED_AS_CONFIRMED',
        'error',
        path,
        `Finding phrased as missing/unconfirmed cannot be marked Confirmed: "${combinedClaimText.slice(0, 120)}"`,
        null,
        'review'
      )
    );
    status = 'Missing';
  }

  if (statusInvalid) {
    unsupportedClaim = true;
    reviewReasons.push(`Invalid status "${rawStatus}" was flagged for review.`);
  }

  return {
    status,
    originalStatus: rawStatus,
    evidence, // Display quote preserved verbatim as returned
    sourceQuote, // Exact verbatim substring in originalRequest for safe highlighting
    matchType,
    exactMatch,
    caseInsensitiveMatch,
    whitespaceNormalized,
    evidenceVerified,
    offsetVerified,
    offsetRecalculated,
    startOffset: computedOffset ? computedOffset.start : null,
    endOffset: computedOffset ? computedOffset.end : null,
    computedOffset,
    unsupportedClaim,
    // Technical warnings (casing drift, whitespace, offset recalculation) do NOT make an item Needs Review.
    needsReview: unsupportedClaim || statusInvalid,
    reviewReason: reviewReasons.length > 0 ? reviewReasons.join(' ') : null,
  };
}

// Generic conflict tokens ignored when matching a contradiction topic against requirements
// so unrelated primary deliverables (e.g., "e-commerce website") are never demoted by a sub-feature conflict.
const CONFLICT_STOP_WORDS = new Set([
  'conflicting', 'conflict', 'contradiction', 'contradictory', 'requirement', 'requirements',
  'scope', 'project', 'website', 'web', 'site', 'application', 'applications', 'app', 'apps',
  'allow', 'allowed', 'customer', 'customers', 'user', 'users', 'should', 'have', 'only',
  'versus', 'vs', 'with', 'without', 'not', 'no', 'make', 'need', 'both', 'potential',
]);

function isPlatformConflictTopic(conflictText) {
  return /\b(?:platform|android|ios|mobile|website[- ]only|web[- ]only|app[- ]only)\b/i.test(
    conflictText
  );
}

function isPaymentConflictTopic(conflictText) {
  return /\b(?:payment|gateway|checkout|online\s+payments?|cash[- ]only)\b/i.test(conflictText);
}

function isDeadlineConflictTopic(conflictText) {
  return /\b(?:deadline|delivery\s+date|launch\s+date|timeline|due\s+date)\b/i.test(conflictText);
}

function isBudgetConflictTopic(conflictText) {
  return /\b(?:budget|cost|price|pricing)\b/i.test(conflictText);
}

function isPageCountConflictTopic(conflictText) {
  return /\b(?:page\s+count|pages)\b/i.test(conflictText);
}

const PAGE_COUNT_RE =
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[- ]+pages?\b/i;

const PRIMARY_DELIVERABLE_STOP_WORDS = new Set([
  'requested', 'project', 'build', 'create', 'develop', 'make', 'design', 'need', 'needs',
  'want', 'wants', 'new', 'custom', 'modern', 'simple', 'full', 'complete', 'for', 'the',
  'and', 'with', 'that', 'this', 'from', 'will', 'our', 'their', 'your', 'into', 'have',
  'has', 'should', 'module', 'feature', 'implementation', 'functionality', 'integration',
]);

function normalizePrimaryText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/^(?:requested\s+project|build|create|develop)\s*:?\s*(?:an?|the)?\s*/i, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getPrimaryTokens(text) {
  return new Set(
    normalizePrimaryText(text)
      .split(' ')
      .filter((t) => t.length >= 2 && !PRIMARY_DELIVERABLE_STOP_WORDS.has(t))
  );
}

// Collects normalized metadata for the request's actual primary deliverable(s)
// so sub-feature conflicts don't demote ANY project type's main deliverable (SaaS, CRM, etc.).
function buildPrimaryDeliverableMeta(confirmedList = []) {
  const normalizedTitles = new Set();
  const tokenSets = [];

  for (const item of confirmedList) {
    if (!item) continue;
    const cat = String(item.category || '').toLowerCase().trim();
    const role = String(item.role || '').toLowerCase().trim();
    if (
      item.isPrimary !== true &&
      role !== 'primary' &&
      role !== 'primary-deliverable' &&
      cat !== 'primary deliverable' &&
      cat !== 'primary-deliverable'
    ) {
      continue;
    }

    const raw = item.statement || item.title || '';
    const norm = normalizePrimaryText(raw);
    if (norm) normalizedTitles.add(norm);
    const tokens = getPrimaryTokens(raw);
    if (tokens.size > 0) tokenSets.push(tokens);
  }

  return { normalizedTitles, tokenSets };
}

function isPrimaryDeliverableItem(item, primaryMeta) {
  if (!item) return false;
  const itemCat = String(item.category || item.type || item.label || '').toLowerCase().trim();
  const itemRole = String(item.role || '').toLowerCase().trim();

  // 1. Explicit structural role, flag, category, or primary-deliverable note.
  if (
    item.isPrimary === true ||
    itemRole === 'primary' ||
    itemRole === 'primary-deliverable' ||
    itemCat === 'primary deliverable' ||
    itemCat === 'primary-deliverable' ||
    /\b(?:primary|main)\s+(?:project\s+)?deliverable\b/i.test(item.note || '')
  ) {
    return true;
  }

  // 2. Generic structural match against the confirmed Primary Deliverable requirement.
  //    Only matches deliverables whose meaningful tokens are a subset of the primary deliverable
  //    (never blindly matches every item containing "website", "application", "system", or "platform").
  if (item.title && primaryMeta && (primaryMeta.normalizedTitles.size > 0 || primaryMeta.tokenSets.length > 0)) {
    const normTitle = normalizePrimaryText(item.title);
    if (normTitle && primaryMeta.normalizedTitles.has(normTitle)) {
      return true;
    }
    const titleTokens = getPrimaryTokens(item.title);
    if (titleTokens.size > 0) {
      for (const primaryTokens of primaryMeta.tokenSets) {
        let allContained = true;
        for (const t of titleTokens) {
          if (!primaryTokens.has(t)) {
            allContained = false;
            break;
          }
        }
        if (allContained) return true;
      }
    }
  }

  return false;
}

// Determines generically whether a validated finding participates in an unresolved contradiction.
// A valid verbatim quote proves the client SAID it — NOT that the conflicting requirement is resolved!
function findMatchingContradiction(item, contradictions, options = {}) {
  if (!item || contradictions.length === 0) return null;

  const itemCat = (item.category || item.type || item.label || '').toLowerCase();
  const itemText = [item.statement, item.title, item.label, item.detail, item.statedDate]
    .filter((s) => typeof s === 'string')
    .join(' ')
    .toLowerCase();
  const itemQuote = (item.sourceQuote || item.evidence || '').toLowerCase().trim();
  const itemSpan = item.computedOffset || null;

  // Never demote unrelated top-level project deliverables (e.g. SaaS dashboard, CRM platform,
  // e-commerce website) or clearly independent facts on a sub-feature conflict.
  const isPrimaryDeliverable = isPrimaryDeliverableItem(item, options.primaryMeta);

  for (const c of contradictions) {
    const cMeta = `${c.topic || ''} ${c.description || ''}`.toLowerCase();
    const quoteA = (c.sourceQuoteA || c.evidenceA || '').toLowerCase().trim();
    const quoteB = (c.sourceQuoteB || c.evidenceB || '').toLowerCase().trim();

    // 1. Domain-specific conflict matchers (high precision, zero false demotions!)
    if (isPaymentConflictTopic(cMeta)) {
      if (isPrimaryDeliverable) continue;
      if (/\b(?:payment|gateway|online\s+payments?|stripe|razorpay|paypal|cash[- ]only)\b/i.test(`${itemCat} ${itemText} ${itemQuote}`)) {
        return c;
      }
      continue;
    }

    if (isPlatformConflictTopic(cMeta)) {
      if (
        isPrimaryDeliverable &&
        !/\b(?:android|ios|mobile\s+app(?:lication)?|desktop\s+app(?:lication)?|website[- ]only|web[- ]only|app[- ]only)\b/i.test(
          `${itemText} ${itemQuote}`
        )
      ) {
        continue;
      }
      if (/\b(?:android|ios|mobile\s+app(?:lication)?|desktop\s+app(?:lication)?|website[- ]only|web[- ]only|cross[- ]platform|flutter|react\s+native)\b/i.test(`${itemCat} ${itemText} ${itemQuote}`)) {
        return c;
      }
      continue;
    }

    if (isDeadlineConflictTopic(cMeta)) {
      if (DEADLINE_LABEL_RE.test(itemCat) || DEADLINE_LABEL_RE.test(itemText)) {
        const dkItem = extractCanonicalDateKey(`${itemText} ${itemQuote}`);
        const dkA = extractCanonicalDateKey(quoteA);
        const dkB = extractCanonicalDateKey(quoteB);
        if (!dkItem || dkItem === dkA || dkItem === dkB) return c;
      }
      continue;
    }

    if (isBudgetConflictTopic(cMeta)) {
      if (itemCat.includes('budget') || /\bbudget\b/i.test(itemText)) {
        return c;
      }
      continue;
    }

    if (isPageCountConflictTopic(cMeta)) {
      if (itemCat.includes('page') || PAGE_COUNT_RE.test(itemText)) {
        return c;
      }
      continue;
    }

    // 2. General fallback for ANY other contradiction type:
    //    Match if item's quote overlaps side A or side B AND shares at least one meaningful non-stop conflict token.
    //    Primary deliverables are protected from sub-feature conflicts unless the contradiction directly targets
    //    deliverable type/format itself.
    const isDirectDeliverableConflict =
      /\b(?:project\s+type|deliverable|format|desktop|web[- ]only|app[- ]only)\b/i.test(
        cMeta
      );
    if (isPrimaryDeliverable && !isDirectDeliverableConflict) continue;
    const topicTokens = [...getTokenSet(cMeta)].filter((t) => !CONFLICT_STOP_WORDS.has(t));
    const itemTokens = getTokenSet(`${itemCat} ${itemText} ${itemQuote}`);
    const sharesTopicToken = topicTokens.some((t) => itemTokens.has(t));
    if (!sharesTopicToken) continue;

    const quoteOverlapsConflict =
      (itemQuote && quoteA && (quoteA.includes(itemQuote) || itemQuote.includes(quoteA))) ||
      (itemQuote && quoteB && (quoteB.includes(itemQuote) || itemQuote.includes(quoteB)));
    const spanOverlapsConflict = Boolean(
      itemSpan &&
        ((c.offsetAStart !== undefined && itemSpan.start < c.offsetAEnd && c.offsetAStart < itemSpan.end) ||
          (c.offsetBStart !== undefined && itemSpan.start < c.offsetBEnd && c.offsetBStart < itemSpan.end))
    );

    if (quoteOverlapsConflict || spanOverlapsConflict) {
      return c;
    }
  }

  return null;
}

function applyContradictionGuards(list, contradictions, arrayName, issues, options = {}) {
  if (!contradictions || contradictions.length === 0) return list;

  return list.map((item, idx) => {
    if (item.status !== 'Confirmed') return item;
    const conflict = findMatchingContradiction(item, contradictions, options);
    if (!conflict) return item;

    issues.push(
      createIssue(
        'CONTRADICTORY_FINDING_HELD_FOR_REVIEW',
        'warning',
        `${arrayName}[${idx}]`,
        `Held "${item.statement || item.title || item.label || item.category}" as Unclear/Needs Review because it is involved in unresolved contradiction "${conflict.topic}".`,
        { id: item.id, conflictId: conflict.id, conflictTopic: conflict.topic },
        'review'
      )
    );

    return {
      ...item,
      originalStatus: item.originalStatus || item.status,
      status: 'Unclear',
      conflictFlagged: true,
      conflictTopic: conflict.topic,
      needsReview: true,
      reviewReason: `Unresolved contradiction ("${conflict.topic}") — a valid source quote proves this was stated, not that the conflict is resolved.`,
    };
  });
}

// Builds Project Brief strictly from quote-verified, non-flagged, non-conflicting Confirmed items only.
function buildConfirmedOnlyProjectBrief({
  confirmedRequirements,
  deliverablesChecklist,
  deadlines,
  constraints,
  responsibilities,
}) {
  const isVerifiedConfirmed = (item) =>
    item.status === 'Confirmed' &&
    item.evidenceVerified === true &&
    item.needsReview === false &&
    item.unsupportedClaim === false;

  const verifiedConfirmed = confirmedRequirements.filter(isVerifiedConfirmed);
  const verifiedDeliverables = deliverablesChecklist
    .filter(isVerifiedConfirmed)
    .map((item) => item.title);
  const verifiedDeadlines = deadlines
    .filter(isVerifiedConfirmed)
    .map((item) => `${item.label}: ${item.statedDate}`);
  const verifiedConstraints = constraints
    .filter(isVerifiedConfirmed)
    .map((item) => `${item.label}: ${item.detail}`);
  const verifiedResponsibilities = responsibilities
    .filter(isVerifiedConfirmed)
    .map((item) => `${item.label} (${item.owner})`);

  const verifiedBudget = verifiedConfirmed.find((item) =>
    item.category.toLowerCase().includes('budget')
  );
  const verifiedAudience = verifiedConfirmed.find((item) =>
    item.category.toLowerCase().includes('audience')
  );

  const rejectedFromBrief = [
    ...confirmedRequirements,
    ...deliverablesChecklist.filter((item) => item.originalStatus === 'Confirmed'),
    ...deadlines.filter((item) => item.originalStatus === 'Confirmed'),
    ...constraints.filter((item) => item.originalStatus === 'Confirmed'),
    ...responsibilities.filter((item) => item.originalStatus === 'Confirmed'),
  ]
    .filter((item) => !isVerifiedConfirmed(item))
    .map((item) => ({
      id: item.id,
      reason: item.reviewReason || `Status is ${item.status}`,
    }));

  return {
    projectBrief: {
      basis: 'Confirmed & quote-verified findings only',
      confirmedScope:
        verifiedConfirmed.length > 0
          ? verifiedConfirmed.map((item) => item.statement)
          : ['To be confirmed'],
      deliverables:
        verifiedDeliverables.length > 0 ? verifiedDeliverables : ['To be confirmed'],
      deadlines: verifiedDeadlines.length > 0 ? verifiedDeadlines : ['To be confirmed'],
      budget: verifiedBudget ? verifiedBudget.statement : 'To be confirmed',
      targetAudience: verifiedAudience ? verifiedAudience.statement : 'To be confirmed',
      constraints:
        verifiedConstraints.length > 0 ? verifiedConstraints : ['To be confirmed'],
      responsibilities:
        verifiedResponsibilities.length > 0
          ? verifiedResponsibilities
          : ['To be confirmed'],
    },
    rejectedFromBrief,
  };
}

export function validateAndNormalizeAnalysis(rawResult, originalRequest, meta = {}) {
  const issues = [];
  const ignoredConfidenceCounter = { count: 0 };

  if (typeof originalRequest !== 'string' || originalRequest.trim().length === 0) {
    throw new AppError(
      400,
      'INVALID_SOURCE_REQUEST',
      'Original client request must be a non-empty string for output validation.'
    );
  }

  if (!rawResult || typeof rawResult !== 'object' || Array.isArray(rawResult)) {
    issues.push(
      createIssue(
        'INVALID_AI_PAYLOAD',
        'error',
        'root',
        'AI output must be a JSON object.',
        null,
        'review'
      )
    );
  }

  const safeRoot =
    rawResult && typeof rawResult === 'object' && !Array.isArray(rawResult)
      ? rawResult
      : {};

  const confirmedRequirements = ensureArray(
    safeRoot.confirmedRequirements,
    'confirmedRequirements',
    issues
  ).map((item, index) => {
    const path = `confirmedRequirements[${index}]`;
    const check = validateFinding(
      originalRequest,
      item,
      path,
      { allowedBucketStatuses: ['Confirmed'], defaultStatus: 'Confirmed' },
      issues,
      ignoredConfidenceCounter
    );

    return {
      id: cleanString(item?.id, `conf-${index + 1}`),
      category: cleanString(item?.category, 'Requirement'),
      statement: cleanString(item?.statement),
      ...check,
    };
  });

  const unclearRequirements = ensureArray(
    safeRoot.unclearRequirements,
    'unclearRequirements',
    issues
  ).map((item, index) => {
    const path = `unclearRequirements[${index}]`;
    const check = validateFinding(
      originalRequest,
      item,
      path,
      { allowedBucketStatuses: ['Unclear'], defaultStatus: 'Unclear' },
      issues,
      ignoredConfidenceCounter
    );

    return {
      id: cleanString(item?.id, `unc-${index + 1}`),
      category: cleanString(item?.category, 'Unclear Detail'),
      statement: cleanString(item?.statement),
      reason: cleanString(item?.reason, 'Needs clarification with the client.'),
      ...check,
    };
  });

  const missingInformation = ensureArray(
    safeRoot.missingInformation,
    'missingInformation',
    issues
  ).map((item, index) => {
    const path = `missingInformation[${index}]`;
    const check = validateFinding(
      originalRequest,
      item,
      path,
      { allowedBucketStatuses: ['Missing'], defaultStatus: 'Missing', isMissingBucket: true },
      issues,
      ignoredConfidenceCounter
    );

    return {
      id: cleanString(item?.id, `mis-${index + 1}`),
      category: cleanString(item?.category, 'Missing Detail'),
      statement: cleanString(item?.statement),
      value: 'To be confirmed',
      impact: cleanString(item?.impact, 'Clarify before starting work.'),
      rawPriority: item?.priority,
      rawPriorityScore:
        typeof item?.priorityScore === 'number' ? item.priorityScore : null,
      rawPriorityReason: cleanString(item?.priorityReason, ''),
      ...check,
    };
  });

  const vagueWords = ensureArray(safeRoot.vagueWords, 'vagueWords', issues).map(
    (item, index) => {
      const path = `vagueWords[${index}]`;
      const check = validateFinding(
        originalRequest,
        item,
        path,
        { allowedBucketStatuses: ['Unclear'], defaultStatus: 'Unclear' },
        issues,
        ignoredConfidenceCounter
      );

      return {
        id: cleanString(item?.id, `vag-${index + 1}`),
        phrase: cleanString(item?.phrase),
        issue: cleanString(item?.issue),
        clarification: cleanString(item?.clarification),
        ...(cleanString(item?.suggestedQuestion)
          ? { suggestedQuestion: cleanString(item?.suggestedQuestion) }
          : {}),
        ...check,
      };
    }
  );

  const deliverablesChecklist = ensureArray(
    safeRoot.deliverablesChecklist,
    'deliverablesChecklist',
    issues
  ).map((item, index) => {
    const path = `deliverablesChecklist[${index}]`;
    const check = validateFinding(
      originalRequest,
      item,
      path,
      { allowedBucketStatuses: ALLOWED_STATUSES, defaultStatus: 'Unclear' },
      issues,
      ignoredConfidenceCounter
    );

    return {
      id: cleanString(item?.id, `del-${index + 1}`),
      title: cleanString(item?.title),
      note: cleanString(item?.note),
      ...(item?.isPrimary === true ? { isPrimary: true } : {}),
      ...(typeof item?.role === 'string' && item.role.trim()
        ? { role: item.role.trim() }
        : {}),
      ...check,
    };
  });

  const constraints = ensureArray(safeRoot.constraints, 'constraints', issues).map(
    (item, index) => {
      const path = `constraints[${index}]`;
      const check = validateFinding(
        originalRequest,
        item,
        path,
        { allowedBucketStatuses: ALLOWED_STATUSES, defaultStatus: 'Missing', isMissingBucket: false },
        issues,
        ignoredConfidenceCounter
      );

      return {
        id: cleanString(item?.id, `con-${index + 1}`),
        type: 'Constraint',
        label: cleanString(item?.label, 'Constraint'),
        detail: cleanString(item?.detail, 'To be confirmed'),
        ...check,
      };
    }
  );

  const deadlines = ensureArray(safeRoot.deadlines, 'deadlines', issues).map(
    (item, index) => {
      const path = `deadlines[${index}]`;
      const check = validateFinding(
        originalRequest,
        item,
        path,
        { allowedBucketStatuses: ALLOWED_STATUSES, defaultStatus: 'Missing', isMissingBucket: false },
        issues,
        ignoredConfidenceCounter
      );

      return {
        id: cleanString(item?.id, `dl-${index + 1}`),
        label: cleanString(item?.label, 'Timeline'),
        statedDate: cleanString(item?.statedDate, 'To be confirmed'),
        note: cleanString(item?.note),
        ...check,
      };
    }
  );

  const responsibilities = ensureArray(
    safeRoot.responsibilities,
    'responsibilities',
    issues
  ).map((item, index) => {
    const path = `responsibilities[${index}]`;
    const check = validateFinding(
      originalRequest,
      item,
      path,
      { allowedBucketStatuses: ALLOWED_STATUSES, defaultStatus: 'Missing', isMissingBucket: false },
      issues,
      ignoredConfidenceCounter
    );

    return {
      id: cleanString(item?.id, `resp-${index + 1}`),
      type: 'Responsibility',
      label: cleanString(item?.label, 'Responsibility'),
      owner: cleanString(item?.owner, 'To be confirmed'),
      detail: cleanString(item?.detail, 'To be confirmed'),
      ...check,
    };
  });

  // Contradictions are ALWAYS preserved for clarification—even if a quote needs review.
  const contradictions = ensureArray(
    safeRoot.contradictions,
    'contradictions',
    issues
  ).map((item, index) => {
    const path = `contradictions[${index}]`;
    const evidenceA = cleanEvidence(item?.evidenceA);
    const evidenceB = cleanEvidence(item?.evidenceB);
    const reviewReasons = [];

    if (!evidenceA || !evidenceB) {
      reviewReasons.push(
        'Contradiction must preserve two supporting quotes from the original request.'
      );
      issues.push(
        createIssue(
          'CONTRADICTION_MISSING_EVIDENCE',
          'error',
          path,
          'Contradiction is missing one or both evidence quotes; preserved for manual clarification.',
          null,
          'review'
        )
      );
    }

    if (
      evidenceA &&
      evidenceB &&
      evidenceA.toLowerCase() === evidenceB.toLowerCase()
    ) {
      reviewReasons.push('Both contradiction quotes are identical.');
      issues.push(
        createIssue(
          'CONTRADICTION_IDENTICAL_EVIDENCE',
          'warning',
          path,
          'Contradiction cites the exact same phrase twice; preserved for manual review.',
          null,
          'validation'
        )
      );
    }

    const checkA = verifyExactQuote(originalRequest, evidenceA);
    const checkB = verifyExactQuote(originalRequest, evidenceB);
    const verifiedA = checkA.matchType !== 'not-found';
    const verifiedB = checkB.matchType !== 'not-found';

    if (evidenceA && !verifiedA) {
      reviewReasons.push('First contradiction quote was not found in the original request.');
      issues.push(
        createIssue(
          'EVIDENCE_NOT_FOUND',
          'error',
          `${path}.evidenceA`,
          `Contradiction evidenceA "${evidenceA}" was not found in the original request.`,
          null,
          'review'
        )
      );
    } else if (evidenceA && checkA.matchType === 'case-insensitive') {
      issues.push(
        createIssue(
          'EVIDENCE_CASE_MISMATCH',
          'warning',
          `${path}.evidenceA`,
          `Contradiction evidenceA matched case-insensitively to "${checkA.sourceQuote}".`,
          { evidence: evidenceA, sourceQuote: checkA.sourceQuote },
          'validation'
        )
      );
    }

    if (evidenceB && !verifiedB) {
      reviewReasons.push('Second contradiction quote was not found in the original request.');
      issues.push(
        createIssue(
          'EVIDENCE_NOT_FOUND',
          'error',
          `${path}.evidenceB`,
          `Contradiction evidenceB "${evidenceB}" was not found in the original request.`,
          null,
          'review'
        )
      );
    } else if (evidenceB && checkB.matchType === 'case-insensitive') {
      issues.push(
        createIssue(
          'EVIDENCE_CASE_MISMATCH',
          'warning',
          `${path}.evidenceB`,
          `Contradiction evidenceB matched case-insensitively to "${checkB.sourceQuote}".`,
          { evidence: evidenceB, sourceQuote: checkB.sourceQuote },
          'validation'
        )
      );
    }

    const offsetA = verifyCharacterOffsets(
      originalRequest,
      checkA.sourceQuote || evidenceA,
      item?.evidenceAStartOffset,
      item?.evidenceAEndOffset,
      `${path}.evidenceA`,
      issues,
      { quoteAlreadyVerified: verifiedA }
    );
    const offsetB = verifyCharacterOffsets(
      originalRequest,
      checkB.sourceQuote || evidenceB,
      item?.evidenceBStartOffset,
      item?.evidenceBEndOffset,
      `${path}.evidenceB`,
      issues,
      { quoteAlreadyVerified: verifiedB }
    );

    return {
      id: cleanString(item?.id, `contra-${index + 1}`),
      topic: cleanString(item?.topic, 'Potential Contradiction'),
      description: cleanString(item?.description),
      evidenceA,
      evidenceB,
      sourceQuoteA: checkA.sourceQuote,
      sourceQuoteB: checkB.sourceQuote,
      evidenceAVerified: verifiedA,
      evidenceBVerified: verifiedB,
      offsetAVerified: offsetA.valid,
      offsetBVerified: offsetB.valid,
      preservedForClarification: true,
      // Genuine contradictions are always project-level Needs Review items.
      needsReview: true,
      reviewReason:
        reviewReasons.length > 0
          ? reviewReasons.join(' ')
          : 'Conflicting client statements require explicit clarification before starting work.',
    };
  });

  const clarificationQuestions = ensureArray(
    safeRoot.clarificationQuestions,
    'clarificationQuestions',
    issues
  ).map((item, index) => {
    const path = `clarificationQuestions[${index}]`;
    const rawPriority = item?.priority;
    let priority = rawPriority;

    if (!PRIORITY_SET.has(rawPriority)) {
      priority = 'Medium';
      issues.push(
        createIssue(
          'INVALID_PRIORITY_VALUE',
          'warning',
          path,
          `Invalid priority "${rawPriority}". Allowed values are: ${ALLOWED_PRIORITIES.join(', ')}. Defaulted to "Medium".`,
          null,
          'validation'
        )
      );
    }

    const selectionType =
      item?.selectionType === 'multiple'
        ? 'multiple'
        : item?.selectionType === 'single'
          ? 'single'
          : undefined;
    const suggestedOptions = Array.isArray(item?.suggestedOptions)
      ? item.suggestedOptions
          .filter((opt) => typeof opt === 'string' && opt.trim().length > 0)
          .map((opt) => opt.trim())
      : undefined;

    return {
      id: cleanString(item?.id, `q-${index + 1}`),
      priority,
      relatedTopic: cleanString(item?.relatedTopic, 'General'),
      question: cleanString(item?.question),
      ...(selectionType ? { selectionType } : {}),
      ...(suggestedOptions && suggestedOptions.length > 0
        ? { suggestedOptions }
        : {}),
      ...(typeof item?.allowOther === 'boolean'
        ? { allowOther: item.allowOther }
        : {}),
    };
  });

  // --- Semantic Deduplication Within Every Section ---
  const dedupedConfirmed = dedupeSemantically(
    confirmedRequirements,
    (item) => {
      const concept = getSemanticConceptKey(item);
      if (concept) return concept;
      const cat = item.category.toLowerCase();
      return `${cat}::${normalizeSemanticTokens(item.statement)}`;
    },
    'confirmedRequirements',
    issues
  );

  const dedupedUnclear = dedupeSemantically(
    unclearRequirements,
    (item) => {
      const concept = getSemanticConceptKey(item);
      if (concept) return concept;
      const cat = item.category.toLowerCase();
      return `${cat}::${normalizeSemanticTokens(item.statement)}`;
    },
    'unclearRequirements',
    issues
  );

  const dedupedVague = dedupeSemantically(
    vagueWords,
    (item) => item.phrase.toLowerCase(),
    'vagueWords',
    issues
  );

  const dedupedDeliverables = dedupeSemantically(
    deliverablesChecklist,
    (item) => normalizeSemanticTokens(item.title) || item.title.toLowerCase(),
    'deliverablesChecklist',
    issues
  );

function getTimelineSubjectPrefix(item) {
  const txt = `${item.label || ''} ${item.category || ''} ${item.note || ''}`.toLowerCase();
  if (/\bfeedback\b|\bresponse\s+time\b|\bsla\b/.test(txt)) return 'feedback';
  if (/\breview\b|\bapproval\b/.test(txt)) return 'review';
  if (/\brevision\b/.test(txt)) return 'revision';
  if (/\bsupport\b|\bwarranty\b|\bmaintenance\b/.test(txt)) return 'support';
  if (/\bmilestone\b|\basset\b|\bwireframe\b|\bdraft\b/.test(txt)) return 'milestone';
  return 'project';
}

// Repeated deadlines (e.g. "Delivery Deadline" + "Project Deadline" for the same date) collapse cleanly,
// while distinct dates OR distinct activity subjects (e.g. feedback within 2 days vs revision within 2 days)
// are ALWAYS preserved!
  const dedupedDeadlines = dedupeSemantically(
    deadlines,
    (item) => {
      const subj = getTimelineSubjectPrefix(item);
      const dk = extractCanonicalDateKey(`${item.statedDate} ${item.sourceQuote || item.evidence || ''}`);
      if (dk) return `${subj}::${dk}`;
      return `${subj}::${normalizeSemanticTokens(`${item.label} ${item.statedDate}`)}`;
    },
    'deadlines',
    issues
  );

  const dedupedConstraintsRaw = dedupeSemantically(
    constraints,
    (item) => {
      if (DEADLINE_LABEL_RE.test(item.label)) {
        const dk = extractCanonicalDateKey(`${item.detail} ${item.sourceQuote || item.evidence || ''}`);
        if (dk) return `deadline::${dk}`;
      }
      if (item.label.toLowerCase().includes('budget')) {
        const mk = extractCanonicalMoneyKey(`${item.detail} ${item.sourceQuote || item.evidence || ''}`);
        if (mk) return `budget::${mk}`;
      }
      return `${item.label.toLowerCase()}::${normalizeSemanticTokens(item.detail)}`;
    },
    'constraints',
    issues
  );

  // Cross-section semantic dedupe: drop deadline entries from constraints if the exact same
  // subject + canonical date is already represented in deadlines (eliminates Delivery Deadline vs Project Deadline).
  const deadlineKeys = new Set(
    dedupedDeadlines
      .map((d) => {
        const dk = extractCanonicalDateKey(`${d.statedDate} ${d.sourceQuote || d.evidence || ''}`);
        return dk ? `${getTimelineSubjectPrefix(d)}::${dk}` : null;
      })
      .filter(Boolean)
  );
  const deadlineQuotes = new Set(
    dedupedDeadlines
      .map((d) => (d.sourceQuote || d.evidence || '').toLowerCase().trim())
      .filter(Boolean)
  );

  const dedupedConstraints = dedupedConstraintsRaw.filter((c) => {
    if (!DEADLINE_LABEL_RE.test(c.label)) return true;
    const dk = extractCanonicalDateKey(`${c.detail} ${c.sourceQuote || c.evidence || ''}`);
    const subjKey = dk ? `${getTimelineSubjectPrefix(c)}::${dk}` : null;
    const q = (c.sourceQuote || c.evidence || '').toLowerCase().trim();
    const isDuplicate =
      (subjKey && deadlineKeys.has(subjKey)) || (q && deadlineQuotes.has(q));
    if (isDuplicate) {
      issues.push(
        createIssue(
          'SEMANTIC_DUPLICATE_MERGED',
          'warning',
          'constraints',
          `Removed duplicate deadline constraint "${c.label}: ${c.detail}" because the same date is already listed under Deadlines.`,
          { label: c.label, detail: c.detail, dateKey: dk },
          'validation'
        )
      );
      return false;
    }
    return true;
  });

  const dedupedResponsibilities = dedupeSemantically(
    responsibilities,
    (item) => {
      const concept = getSemanticConceptKey(item, 'responsibility');
      if (concept) return concept;
      return normalizeSemanticTokens(`${item.label} ${item.owner}`);
    },
    'responsibilities',
    issues
  );

  const dedupedContradictions = dedupeSemantically(
    contradictions,
    (item) => {
      const a = (item.sourceQuoteA || item.evidenceA || '').toLowerCase().trim();
      const b = (item.sourceQuoteB || item.evidenceB || '').toLowerCase().trim();
      if (a && b) return [a, b].sort().join('||');
      return normalizeSemanticTokens(item.topic);
    },
    'contradictions',
    issues
  );

  const dedupedQuestions = dedupeSemantically(
    clarificationQuestions,
    (item) => normalizeSemanticTokens(item.question) || item.question.toLowerCase(),
    'clarificationQuestions',
    issues
  );

  // --- Enforce Contradiction Guard Across ALL Confirmed Arrays ---
  // A valid source quote proves the client SAID it, NOT that a conflicting requirement is resolved!
  // Hold any finding participating in an unresolved contradiction as Unclear / Needs Review
  // BEFORE computing missing checks, project brief, deliverables, and summary counts.
  const primaryMeta = buildPrimaryDeliverableMeta(dedupedConfirmed);
  const guardedConfirmed = applyContradictionGuards(
    dedupedConfirmed,
    dedupedContradictions,
    'confirmedRequirements',
    issues,
    { primaryMeta }
  );
  const guardedDeliverables = applyContradictionGuards(
    dedupedDeliverables,
    dedupedContradictions,
    'deliverablesChecklist',
    issues,
    { primaryMeta }
  );
  const guardedConstraints = applyContradictionGuards(
    dedupedConstraints,
    dedupedContradictions,
    'constraints',
    issues
  );
  const guardedDeadlines = applyContradictionGuards(
    dedupedDeadlines,
    dedupedContradictions,
    'deadlines',
    issues
  );
  const guardedResponsibilities = applyContradictionGuards(
    dedupedResponsibilities,
    dedupedContradictions,
    'responsibilities',
    issues
  );

  // Prevent classifying a topic as Missing when it is already Confirmed, Unclear, or Contradicted.
  const mentionedTopics = new Set([
    ...guardedConfirmed
      .filter((i) => i.status === 'Confirmed')
      .map((i) => i.category.toLowerCase()),
    ...dedupedUnclear
      .filter((i) => i.status === 'Unclear')
      .map((i) => i.category.toLowerCase()),
    ...guardedDeadlines
      .filter((d) => d.status !== 'Missing' && getTimelineSubjectPrefix(d) === 'project')
      .map(() => 'deadline'),
    ...guardedConstraints
      .filter((c) => c.status !== 'Missing')
      .map((c) => c.label.toLowerCase()),
    ...guardedResponsibilities
      .filter((r) => r.status !== 'Missing')
      .map((r) => r.label.toLowerCase()),
  ]);

  const hasCategoryMatch = (keyword) =>
    [...mentionedTopics].some((t) => t.includes(keyword));
  const contradictionTopics = dedupedContradictions.map((c) => c.topic.toLowerCase());
  const hasContradictionTopic = (keyword) =>
    contradictionTopics.some((t) => t.includes(keyword));

  const hasConfirmedFeature = guardedConfirmed.some(
    (i) =>
      i.status === 'Confirmed' &&
      /\b(?:feature|functionality|integration|automation|pages?|lead\s+capture|e-?commerce|authentication|security|responsiveness)\b/i.test(
        i.category
      )
  );
  const hasExplicitPurpose =
    hasCategoryMatch('purpose') ||
    guardedConfirmed.some(
      (i) =>
        i.status === 'Confirmed' &&
        (i.category.toLowerCase() === 'project / event name' ||
          i.statement.toLowerCase().includes('project purpose'))
    );
  const hasSpecificProjectType =
    hasCategoryMatch('project type') ||
    guardedConfirmed.some(
      (i) =>
        i.status === 'Confirmed' &&
        i.category.toLowerCase() === 'primary deliverable' &&
        !/^requested project:\s*website\.?$/i.test(i.statement)
    ) ||
    (hasExplicitPurpose && hasConfirmedFeature);

  const filteredMissing = dedupeSemantically(
    missingInformation,
    (item) => `${item.category.toLowerCase()}::${normalizeSemanticTokens(item.statement)}`,
    'missingInformation',
    issues
  ).filter((item) => {
    const cat = item.category.toLowerCase();
    const conflictsWithKnown =
      (cat.includes('budget') &&
        (hasCategoryMatch('budget') || hasContradictionTopic('budget'))) ||
      ((cat.includes('deadline') || cat.includes('timeline')) &&
        (hasCategoryMatch('deadline') ||
          hasCategoryMatch('timeline') ||
          hasContradictionTopic('deadline'))) ||
      (cat.includes('purpose') && hasExplicitPurpose) ||
      (cat.includes('website type') && hasSpecificProjectType) ||
      ((cat.includes('required pages & features') || cat.includes('pages & features')) &&
        hasConfirmedFeature) ||
      (cat.includes('audience') && hasCategoryMatch('audience')) ||
      (cat.includes('pages') &&
        (hasCategoryMatch('page') || hasContradictionTopic('page count'))) ||
      (cat.includes('content') &&
        (hasCategoryMatch('content') ||
          hasCategoryMatch('copy') ||
          dedupedResponsibilities.some(
            (r) =>
              r.status !== 'Missing' &&
              /\b(?:details|posters?|materials?|documents?|content|copy|text|images?|photos?|photographs?|assets?)\b/i.test(
                `${r.label} ${r.detail}`
              )
          ))) ||
      ((cat.includes('revision') || cat.includes('approval')) &&
        (hasCategoryMatch('revision') || hasCategoryMatch('sign-off'))) ||
      ((cat.includes('platform') || cat.includes('hosting')) &&
        (hasCategoryMatch('platform') ||
          hasCategoryMatch('hosting') ||
          hasCategoryMatch('technology'))) ||
      (cat.includes('payment gateway') &&
        (hasContradictionTopic('payment') ||
          guardedConfirmed.some(
            (i) =>
              i.status === 'Confirmed' &&
              /\bstripe|razorpay|paypal\b/i.test(`${i.statement} ${i.evidence || ''}`)
          )));

    if (conflictsWithKnown) {
      issues.push(
        createIssue(
          'DUPLICATE_MISSING_DROPPED',
          'warning',
          'missingInformation',
          `Dropped "${item.category}" from missingInformation because it is already Confirmed, Unclear, or Contradicted.`,
          null,
          'validation'
        )
      );
      return false;
    }
    return true;
  });

  // Assign, validate, and sort dynamic priorities (Critical -> Important -> Optional)
  // on ALL genuine Missing Information items using actual validated project context.
  const priorityContext = {
    originalRequest,
    confirmedCount: dedupedConfirmed.filter((i) => i.status === 'Confirmed').length,
    featureCount: dedupedDeliverables.filter((d) => d.status === 'Confirmed').length,
    hasBudget: hasCategoryMatch('budget') || hasContradictionTopic('budget'),
    hasDeadline:
      hasCategoryMatch('deadline') ||
      hasCategoryMatch('timeline') ||
      hasContradictionTopic('deadline'),
    hasPagesOrFeatures:
      hasCategoryMatch('page') ||
      dedupedDeliverables.some((d) => d.status === 'Confirmed'),
    hasPurpose:
      hasCategoryMatch('purpose') ||
      dedupedConfirmed.some(
        (i) => i.status === 'Confirmed' && i.category.toLowerCase() === 'primary deliverable'
      ),
  };

  const prioritizedMissing = sortMissingByPriority(
    filteredMissing.map((item, idx) => {
      const dynamic = assignDynamicMissingPriority(item, priorityContext);
      const { value: parsedPriority, mappedFromSynonym } =
        normalizeMissingPriorityValue(item.rawPriority);

      let priority = dynamic.priority;
      let priorityReason = item.rawPriorityReason || dynamic.reason;
      const priorityScore =
        item.rawPriorityScore !== null ? item.rawPriorityScore : dynamic.score;

      if (parsedPriority) {
        priority = parsedPriority;
        if (mappedFromSynonym) {
          issues.push(
            createIssue(
              'MISSING_PRIORITY_MAPPED',
              'warning',
              `missingInformation[${idx}]`,
              `Mapped missing-item priority "${item.rawPriority}" to "${parsedPriority}". Allowed values are: ${ALLOWED_MISSING_PRIORITIES.join(', ')}.`,
              { rawPriority: item.rawPriority, priority: parsedPriority },
              'validation'
            )
          );
        }
      } else if (item.rawPriority !== undefined && item.rawPriority !== null) {
        issues.push(
          createIssue(
            'INVALID_MISSING_PRIORITY_VALUE',
            'warning',
            `missingInformation[${idx}]`,
            `Invalid missing-item priority "${item.rawPriority}". Assigned dynamic priority "${dynamic.priority}" based on project context.`,
            { rawPriority: item.rawPriority, fallbackPriority: dynamic.priority },
            'validation'
          )
        );
      }

      const { rawPriority, rawPriorityScore, rawPriorityReason, ...rest } = item;
      return {
        ...rest,
        priority,
        priorityScore,
        priorityReason,
      };
    })
  );

  // Order clarification questions Critical/High -> Important/Medium -> Optional/Low
  const qRank = { High: 0, Medium: 1, Low: 2 };
  const sortedQuestions = [...dedupedQuestions].sort(
    (a, b) => (qRank[a.priority] ?? 1) - (qRank[b.priority] ?? 1)
  );

  const missingPriorityCounts = countMissingPriorities(prioritizedMissing);

  const constraintsAndResponsibilities = [
    ...guardedConstraints,
    ...guardedResponsibilities,
  ];

  // --- Project-Level Needs Review (strictly contradictions + genuinely unsupported claims) ---
  // Mutual exclusivity guarantee: a finding that is ALREADY validly Confirmed (same semantic
  // concept) must NEVER also spawn a duplicate "unsupported" entry in Needs Review!
  const isVerifiedConfirmed = (item) =>
    item.status === 'Confirmed' &&
    item.evidenceVerified === true &&
    item.needsReview === false &&
    item.unsupportedClaim === false;

  const verifiedConfirmedConceptKeys = new Set(
    [
      ...guardedConfirmed,
      ...guardedDeadlines,
      ...guardedResponsibilities,
      ...guardedDeliverables,
    ]
      .filter(isVerifiedConfirmed)
      .map((item) => getSemanticConceptKey(item))
      .filter(Boolean)
  );

  // Exclude conflictFlagged sub-items from unsupportedCandidates so each contradiction
  // renders cleanly ONCE in Needs Review (with BOTH Statement A and Statement B verbatim)!
  const unsupportedCandidates = [
    ...guardedConfirmed,
    ...dedupedUnclear,
    ...prioritizedMissing,
    ...dedupedVague,
    ...guardedDeliverables,
    ...guardedConstraints,
    ...guardedDeadlines,
    ...guardedResponsibilities,
  ].filter((item) => {
    if (item.needsReview !== true || item.conflictFlagged === true) return false;
    const concept = getSemanticConceptKey(item);
    if (concept && verifiedConfirmedConceptKeys.has(concept)) {
      issues.push(
        createIssue(
          'DUPLICATE_REVIEW_SUPPRESSED',
          'warning',
          'needsReview',
          `Suppressed duplicate Needs Review entry for "${concept}" because a verified Confirmed finding already covers this requirement.`,
          { concept, id: item.id },
          'validation'
        )
      );
      return false;
    }
    return true;
  });

  const dedupedUnsupported = dedupeSemantically(
    unsupportedCandidates,
    (item) => {
      const q = (item.evidence || '').toLowerCase().trim();
      if (q && item.matchType === 'not-found') {
        return `unverified-quote::${q}`;
      }
      const stmt = normalizeSemanticTokens(
        item.statement || item.title || item.label || item.phrase || ''
      );
      return `${q}::${stmt}`;
    },
    'needsReview',
    [] // Don't pollute technical issues log with internal review dedupe
  );

  const needsReviewItems = [
    ...dedupedContradictions.map((c) => ({
      id: c.id,
      type: 'contradiction',
      category: 'Contradiction',
      topic: c.topic,
      statement: `${c.topic}: ${c.description}`,
      evidence: c.evidenceA || c.evidenceB || null,
      evidenceB: c.evidenceB || null,
      sourceQuote: c.sourceQuoteA || null,
      sourceQuoteB: c.sourceQuoteB || null,
      evidenceVerified: Boolean(c.evidenceAVerified && c.evidenceBVerified),
      reviewReason: c.reviewReason,
    })),
    ...dedupedUnsupported.map((u) => ({
      id: u.id,
      type: 'unsupported',
      category: u.category || u.type || 'Unsupported Finding',
      topic: u.category || u.type || 'Unsupported Finding',
      statement: u.statement || u.title || u.label || u.phrase || '',
      evidence: u.evidence || null,
      sourceQuote: u.sourceQuote || null,
      evidenceVerified: false,
      reviewReason: u.reviewReason || 'Finding could not be verified against the original request.',
    })),
  ];

  const { projectBrief, rejectedFromBrief } = buildConfirmedOnlyProjectBrief({
    confirmedRequirements: guardedConfirmed,
    deliverablesChecklist: guardedDeliverables,
    deadlines: guardedDeadlines,
    constraints: guardedConstraints,
    responsibilities: guardedResponsibilities,
  });

  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
  const technicalIssues = issues.filter((issue) => issue.kind === 'validation');
  const reviewIssues = issues.filter((issue) => issue.kind === 'review');

  const validationReport = {
    passed: errorCount === 0,
    verificationBasis: 'deterministic-rules',
    errorCount,
    warningCount,
    validationWarningsCount: technicalIssues.length,
    unsupportedFindingsCount: dedupedUnsupported.length,
    projectConflictsCount: dedupedContradictions.length,
    ignoredAiConfidenceCount: ignoredConfidenceCounter.count,
    contradictionsPreserved: dedupedContradictions.length,
    rejectedFromBrief,
    technicalIssues,
    reviewIssues,
    issues,
  };

  if (meta.strict && !validationReport.passed) {
    throw new AppError(
      422,
      'AI_OUTPUT_VALIDATION_FAILED',
      `AI output failed deterministic validation with ${errorCount} error(s).`,
      {
        errorCount,
        warningCount,
        issues,
      }
    );
  }

  const isVerifiedConfirmedItem = (item) =>
    item.status === 'Confirmed' &&
    item.evidenceVerified === true &&
    item.needsReview === false &&
    item.unsupportedClaim === false;

  const verifiedConfirmedCount = guardedConfirmed.filter(
    isVerifiedConfirmedItem
  ).length;
  // Include Confirmed items demoted to Unclear by contradiction guards without double-counting.
  const unclearIds = new Set(dedupedUnclear.map((item) => item?.id).filter(Boolean));
  const demotedUnclearCount = guardedConfirmed.filter(
    (item) =>
      item?.status === 'Unclear' &&
      item?.conflictFlagged === true &&
      (!item.id || !unclearIds.has(item.id))
  ).length;
  const totalUnclearCount = dedupedUnclear.length + demotedUnclearCount;

  return {
    isMock: Boolean(meta.isMock),
    provider: meta.provider || 'mock',
    model: meta.model || null,
    understandingSummary: cleanString(safeRoot.understandingSummary, ''),
    generatedAt: new Date().toISOString(),
    originalRequest,
    summary: {
      // Single source of truth: verified Confirmed count matches projectBrief exactly,
      // and unclear includes contradiction-demoted findings without double-counting!
      confirmed: verifiedConfirmedCount,
      confirmedTotal: guardedConfirmed.length,
      unclear: totalUnclearCount,
      missing: prioritizedMissing.length,
      missingPriorityCounts,
      vagueWords: dedupedVague.length,
      contradictions: dedupedContradictions.length,
      clarificationQuestions: sortedQuestions.length,
      flaggedForReview: needsReviewItems.length,
    },
    validationReport,
    projectBrief,
    needsReviewItems,
    confirmedRequirements: guardedConfirmed,
    unclearRequirements: dedupedUnclear,
    missingInformation: prioritizedMissing,
    vagueWords: dedupedVague,
    deliverablesChecklist: guardedDeliverables,
    constraints: guardedConstraints,
    deadlines: guardedDeadlines,
    responsibilities: guardedResponsibilities,
    constraintsAndResponsibilities,
    contradictions: dedupedContradictions,
    clarificationQuestions: sortedQuestions,
  };
}
