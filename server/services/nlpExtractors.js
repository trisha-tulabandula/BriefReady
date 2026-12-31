// Reusable natural-language extractors for BriefReady's deterministic 12-stage pipeline.
// Extracts dates/deadlines, budgets/ranges, quantities/measurements, project types/purposes,
// and tight verbatim evidence quotes with exact startOffset and endOffset.

export const WORD_NUMBERS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  ninety: 90,
};

const MONTH_PATTERN =
  'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';
const WEEKDAY_PATTERN =
  'Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday';

export const KNOWN_PAGE_NAMES = [
  'home',
  'about',
  'about us',
  'gallery',
  'contact',
  'contact us',
  'projects',
  'pricing',
  'features',
  'services',
  'portfolio',
  'blog',
  'faq',
  'team',
  'shop',
  'store',
  'catalog',
  'books',
  'products',
  'checkout',
  'cart',
  'login',
  'signup',
  'sign up',
  'register',
  'dashboard',
  'booking',
  'menu',
  'careers',
  'privacy',
  'terms',
];

export function matchWithOffset(text, regex, startFrom = 0) {
  const slice = text.slice(startFrom);
  const m = slice.match(regex);
  if (!m || m.index === undefined) return null;
  const startOffset = startFrom + m.index;
  const endOffset = startOffset + m[0].length;
  return {
    quote: text.slice(startOffset, endOffset),
    startOffset,
    endOffset,
    match: m,
  };
}

// Finds the tightest clause around a span (splits on sentence ends AND contrast words).
// Ensures same-sentence contradictions produce two DISTINCT verbatim quotes.
export function getClauseContaining(text, matchStart, matchEnd) {
  const leftText = text.slice(0, matchStart);
  const rightText = text.slice(matchEnd);

  let start = 0;
  const leftBoundaries =
    /[.!?\n;]|,\s*(?:but|however|yet|while|although)\s+|\s+(?:but|however|yet|although)\s+/gi;
  let lm;
  while ((lm = leftBoundaries.exec(leftText)) !== null) {
    start = lm.index + lm[0].length;
  }

  let end = text.length;
  const rightBoundary =
    /[.!?\n;]|,\s*(?:but|however|yet|while|although)\s+|\s+(?:but|however|yet|although)\s+/i.exec(
      rightText
    );
  if (rightBoundary && rightBoundary.index !== undefined) {
    end = matchEnd + rightBoundary.index;
  }

  while (start < end && /\s/.test(text[start])) start += 1;
  while (end > start && /[\s,]/.test(text[end - 1])) end -= 1;

  return {
    clause: text.slice(start, end),
    startOffset: start,
    endOffset: end,
  };
}

export function parseCountToken(token) {
  if (!token) return null;
  const lower = token.toLowerCase().trim();
  if (WORD_NUMBERS[lower] !== undefined) return WORD_NUMBERS[lower];
  const cleaned = lower.replace(/,/g, '').replace(/(?:st|nd|rd|th)$/i, '');
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeKey(raw) {
  return raw.toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ').trim();
}

function overlaps(spanA, spanB) {
  return spanA.startOffset < spanB.endOffset && spanB.startOffset < spanA.endOffset;
}

// Classifies WHAT activity a date or duration refers to BEFORE any contradiction comparison.
// Prevents unrelated timelines (e.g. project delivery date vs. feedback response time)
// from ever being compared as conflicting project deadlines!
export function classifyTimelineSubject(clauseText, quoteText = '') {
  const c = (clauseText || '').toLowerCase();
  const q = (quoteText || '').toLowerCase();

  // 1. Feedback / response SLA ("provide feedback within two days of each submission")
  if (
    /\b(?:feedback|response\s+time|reply|respond|turnaround\s+for\s+feedback|comments?\s+on\s+(?:each\s+)?submission)\b/.test(
      c
    ) &&
    !/\b(?:final\s+delivery|project\s+deadline|launch\s+date|complete\s+the\s+(?:website|project|app))\b/.test(
      q
    )
  ) {
    return {
      kind: 'activity',
      timelineType: 'feedback_sla',
      label: 'Feedback Response Time',
    };
  }

  // 2. Review / approval period ("review drafts within 3 business days")
  if (
    /\b(?:review\s+(?:period|time|window|drafts?|submissions?|designs?)|approve|approval\s+(?:within|window|time)|sign[- ]?off\s+within)\b/.test(
      c
    )
  ) {
    return {
      kind: 'activity',
      timelineType: 'review_period',
      label: 'Review / Approval Period',
    };
  }

  // 3. Revision turnaround ("revisions completed within 2 days")
  if (/\b(?:revision|revisions|edits?|changes?)\b/.test(c) && !/\bfinal\s+delivery|project\s+deadline|launch\b/.test(c)) {
    return {
      kind: 'activity',
      timelineType: 'revision_turnaround',
      label: 'Revision Turnaround',
    };
  }

  // 4. Post-launch support / warranty / maintenance ("30 days of post-launch support")
  if (/\b(?:support|warranty|maintenance|bug\s+fix(?:es)?|after\s+launch|post[- ]launch)\b/.test(c)) {
    return {
      kind: 'activity',
      timelineType: 'post_launch_support',
      label: 'Post-Launch Support Period',
    };
  }

  // 5. Client-supplied asset / content milestone ("assets due by 20 January")
  if (
    /\b(?:assets?|copy|content|images?|photos?|photographs?|logos?|text|materials?|wireframes?|mockups?|prototypes?|first\s+draft|initial\s+draft|design\s+files?)\s+(?:are\s+|will\s+be\s+)?(?:due|provided|supplied|ready|delivered|shared|submitted)\b|\b(?:due|ready|submitted)\b.*\b(?:assets?|copy|content|images?|photos?|wireframes?|mockups?|first\s+draft|initial\s+draft)\b/.test(
      c
    ) &&
    !/\b(?:website|project|launch|final\s+delivery|complete|completed|live|ship)\b/.test(c)
  ) {
    return {
      kind: 'milestone',
      timelineType: 'milestone',
      label: 'Project Milestone',
    };
  }

  // 6. Specific intermediate milestone (e.g. "design milestone due 10 March")
  if (
    /\b(?:milestone|phase\s*\d+|sprint\s*\d+|beta|staging|wireframes?|mockups?|prototype|initial\s+draft|first\s+draft|testing|qa)\b/.test(
      c
    ) &&
    !/\bfinal\s+delivery|final\s+launch|project\s+deadline\b/.test(c)
  ) {
    return {
      kind: 'milestone',
      timelineType: 'milestone',
      label: 'Project Milestone',
    };
  }

  // 7. Overall project delivery / launch deadline
  return {
    kind: 'project',
    timelineType: 'project_delivery',
    label: 'Project Deadline',
  };
}

// --- Robust Natural-Language Date & Deadline Extractor ---
// Handles exact dates (ISO, slash, ordinal, Day Month Year, Month Day), durations,
// ranges ("within 2-3 weeks"), business/working days, month+year, quarters, weekdays,
// and approximate windows. Classifies timelineType BEFORE conflict comparison.
export function extractDatesAndDeadlines(text) {
  const results = [];
  const usedSpans = [];

  const pushHit = (hit) => {
    if (usedSpans.some((s) => overlaps(s, hit))) return;
    usedSpans.push({ startOffset: hit.startOffset, endOffset: hit.endOffset });
    results.push(hit);
  };

  const scanRegex = (regex, mapper) => {
    let m;
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      const quote = text.slice(start, end);
      const clause = getClauseContaining(text, start, end);
      const subject = classifyTimelineSubject(clause.clause, quote);

      const isTentative =
        /\b(?:maybe|probably|roughly|approximately|around|about|if possible|tentative|ideally|try to|hoping|hopefully)\b/i.test(
          clause.clause
        );

      pushHit({
        ...mapper(m, clause, subject, isTentative),
        kind: subject.kind,
        timelineType: subject.timelineType,
        label: subject.label,
        quote,
        startOffset: start,
        endOffset: end,
        clauseQuote: clause.clause,
        clauseStart: clause.startOffset,
        clauseEnd: clause.endOffset,
      });
    }
  };

  // 1. Exact numeric/calendar dates (with optional ordinal suffix + optional lead preposition)
  scanRegex(
    new RegExp(
      `\\b(?:(?:deadline\\s+is|delivery\\s+date\\s+is|completed?\\s+by|final\\s+delivery\\s+(?:should\\s+be|is)|due\\s+(?:on|by)|launch(?:ed)?\\s+(?:on|by)|deliver(?:ed)?\\s+by|by|on|before)\\s+)?(?:the\\s+)?(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTH_PATTERN})(?:,?\\s+\\d{4})?|(?:${MONTH_PATTERN})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s*\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\/\\d{1,2}\\/\\d{2,4})\\b`,
      'gi'
    ),
    (m, _clause, _subject, isTentative) => ({
      valueKind: 'calendar',
      precision: isTentative ? 'approximate' : 'exact',
      statedDate: m[1].trim(),
      normalizedKey: normalizeKey(m[1]),
      status: isTentative ? 'Unclear' : 'Confirmed',
    })
  );

  // 2. Duration ranges ("within 2-3 weeks", "in 4 to 6 months") -> Unclear (partial, NOT Missing!)
  scanRegex(
    /\b(?:within|in|over|around|roughly)\s+(\d+|one|two|three|four|five|six)\s*(?:[-–—]|to)\s*(\d+|two|three|four|five|six|eight|ten|twelve)\s+(?:(?:business|working)\s+)?(days?|weeks?|months?|years?)\b/gi,
    (m) => ({
      valueKind: 'duration',
      precision: 'approximate',
      statedDate: m[0].trim(),
      normalizedKey: normalizeKey(m[0]),
      status: 'Unclear',
    })
  );

  // 3. Exact durations ("within two months", "within two days", "within 3 business days", "in 10 days")
  scanRegex(
    /\b(?:within|in)\s+(a|\d+|one|two|three|four|five|six|ten|twelve|thirty|sixty|ninety)\s+(?:(?:business|working)\s+)?(days?|weeks?|months?)\b/gi,
    (m, _clause, _subject, isTentative) => ({
      valueKind: 'duration',
      precision: isTentative ? 'approximate' : 'exact',
      statedDate: m[0].trim(),
      normalizedKey: normalizeKey(m[0]),
      status: isTentative ? 'Unclear' : 'Confirmed',
    })
  );

  // 4. Month + Year / Quarter + Year ("by March 2027", "Q3 2027") -> approximate window (Unclear)
  scanRegex(
    new RegExp(
      `\\b(?:(?:by|before|in|during|around|late|early|mid[- ]?)\\s+)?(?:Q[1-4]\\s+\\d{4}|(?:${MONTH_PATTERN})\\s+\\d{4})\\b`,
      'gi'
    ),
    (m) => ({
      valueKind: 'period',
      precision: 'approximate',
      statedDate: m[0].trim(),
      normalizedKey: normalizeKey(m[0]),
      status: 'Unclear',
    })
  );

  // 5. Relative / approximate timeframes ("end of April", "next Friday", "next month", "ASAP", "soon")
  scanRegex(
    new RegExp(
      `\\b(?:(?:by|before|around)\\s+)?(?:(?:the\\s+)?(?:end|start|beginning|middle)\\s+of\\s+(?:the\\s+|this\\s+|next\\s+)?(?:week|month|year|${MONTH_PATTERN})|(?:early|late|mid[- ]?)(?:next\\s+month|${MONTH_PATTERN})|(?:this|next)\\s+(?:${WEEKDAY_PATTERN}|week|month|quarter|year)|as soon as possible|ASAP|sometime next month|before the holiday sale|Q[1-4]|soon)\\b`,
      'gi'
    ),
    (m) => ({
      valueKind: 'relative',
      precision: 'approximate',
      statedDate: m[0].trim(),
      normalizedKey: normalizeKey(m[0]),
      status: 'Unclear',
    })
  );

  return results;
}

// --- Robust Multi-Currency Budget & Price Range Extractor ---
// Understands ₹, Rs., INR, $, USD, £, GBP, €, EUR, word currencies (rupees/dollars/euros/pounds),
// "k" suffixes, ranges ("$2,000 to $5,000", "₹25,000–₹50,000", "between X and Y"), ceilings ("under ₹20k"),
// approximate ("around $1,500", "affordable"), and TRUE conflicting budgets (two separate budget statements!).
const CURRENCY_SYMBOL = '(?:₹|Rs\\.?\\s?|INR\\s?|\\$|USD\\s?|£|GBP\\s?|€|EUR\\s?)';
const CURRENCY_WORD = '(?:rupees|INR|dollars|USD|pounds|GBP|euros|EUR)';

function parseMoneyNumber(numStr, hasK) {
  const n = Number.parseFloat(String(numStr).replace(/,/g, ''));
  if (!Number.isFinite(n)) return null;
  return hasK ? n * 1000 : n;
}

function isBudgetLocallyApproximate(text, clause, start, end) {
  // Inspect ONLY the local context immediately around the money amount so distant unrelated
  // words in the same sentence (e.g. a page named "About") never falsely mark an exact budget Unclear!
  const beforeStart = Math.max(clause.startOffset, start - 32);
  const afterEnd = Math.min(clause.endOffset, end + 32);
  const localContext = `${text.slice(beforeStart, start)} ${text.slice(end, afterEnd)}`;
  return /\b(?:around|roughly|approximately|about|maybe|flexible|estimate|not\s+approved|not\s+decided|undecided|tbd)\b/i.test(
    localContext
  );
}

export function extractBudgetsAndRanges(text) {
  const hits = [];
  const usedSpans = [];

  const pushHit = (hit) => {
    if (usedSpans.some((s) => overlaps(s, hit))) return;
    usedSpans.push({ startOffset: hit.startOffset, endOffset: hit.endOffset });
    hits.push(hit);
  };

  // 1. Ranges FIRST so "$2,000 to $5,000" and "₹25,000–₹50,000" are NEVER split into two conflicting budgets!
  // Uses (?<![A-Za-z0-9]) instead of \b because currency symbols ($, ₹, £, €) are non-word characters.
  // Uses \d+(?:,\d{2,3})* (supports both 80,000 and Indian 1,25,000) so trailing commas like "₹80,000," are NEVER captured!
  const MONEY_NUM = '\\d+(?:,\\d{2,3})*(?:\\.\\d{1,2})?';
  const rangeRegex = new RegExp(
    `(?<![A-Za-z0-9])(?:(?:between|from)\\s+)?(${CURRENCY_SYMBOL}?${MONEY_NUM}\\s*[kK]?(?:\\s+${CURRENCY_WORD})?)\\s*(?:[-–—]|to|and)\\s*(${CURRENCY_SYMBOL}?${MONEY_NUM}\\s*[kK]?(?:\\s+${CURRENCY_WORD})?)`,
    'gi'
  );
  let rm;
  while ((rm = rangeRegex.exec(text)) !== null) {
    const full = rm[0].replace(/[,.;:\s]+$/, '');
    const hasCurrency = new RegExp(`${CURRENCY_SYMBOL}|${CURRENCY_WORD}`, 'i').test(full);
    if (!hasCurrency) continue;

    const start = rm.index;
    const end = start + full.length;
    const clause = getClauseContaining(text, start, end);
    const isApprox = isBudgetLocallyApproximate(text, clause, start, end);
    pushHit({
      kind: 'range',
      raw: full.trim(),
      numeric: null,
      status: isApprox ? 'Unclear' : 'Confirmed',
      precision: isApprox ? 'approximate' : 'range',
      quote: text.slice(start, end),
      startOffset: start,
      endOffset: end,
      clauseQuote: clause.clause,
      clauseStart: clause.startOffset,
      clauseEnd: clause.endOffset,
    });
  }

  // 2. Single amounts with prefix symbol or suffix word currency ("₹50,000", "50k INR", "500 dollars", "under ₹20k")
  const singlePrefixRegex = new RegExp(
    `(?:(?:under|below|up to|max(?:imum)?(?:\\s+of)?|at\\s+most|above|over|around|roughly|about|approximately)\\s+)?(${CURRENCY_SYMBOL})(${MONEY_NUM})\\s*([kK])?`,
    'gi'
  );
  let sm;
  while ((sm = singlePrefixRegex.exec(text)) !== null) {
    const cleanMatch = sm[0].replace(/[,.;:\s]+$/, '');
    const start = sm.index;
    const end = start + cleanMatch.length;
    const clause = getClauseContaining(text, start, end);
    const isApprox = isBudgetLocallyApproximate(text, clause, start, end);
    pushHit({
      kind: 'single',
      raw: cleanMatch.trim(),
      numeric: parseMoneyNumber(sm[2], Boolean(sm[3])),
      status: isApprox ? 'Unclear' : 'Confirmed',
      precision: isApprox ? 'approximate' : 'exact',
      quote: text.slice(start, end),
      startOffset: start,
      endOffset: end,
      clauseQuote: clause.clause,
      clauseStart: clause.startOffset,
      clauseEnd: clause.endOffset,
    });
  }

  const singleSuffixRegex = new RegExp(
    `(?:(?:under|below|up to|around|roughly|about|approximately)\\s+)?(${MONEY_NUM})\\s*([kK])?\\s+${CURRENCY_WORD}\\b`,
    'gi'
  );
  while ((sm = singleSuffixRegex.exec(text)) !== null) {
    const start = sm.index;
    const end = start + sm[0].length;
    const clause = getClauseContaining(text, start, end);
    const isApprox = isBudgetLocallyApproximate(text, clause, start, end);
    pushHit({
      kind: 'single',
      raw: sm[0].trim(),
      numeric: parseMoneyNumber(sm[1], Boolean(sm[2])),
      status: isApprox ? 'Unclear' : 'Confirmed',
      precision: isApprox ? 'approximate' : 'exact',
      quote: text.slice(start, end),
      startOffset: start,
      endOffset: end,
      clauseQuote: clause.clause,
      clauseStart: clause.startOffset,
      clauseEnd: clause.endOffset,
    });
  }

  // 3. Qualitative / approximate budget phrases ("affordable", "low-cost", "tight budget")
  if (hits.length === 0) {
    const approx = matchWithOffset(
      text,
      /\b(?:make it affordable|affordable|low[- ]cost|reasonable budget|tight budget|flexible budget|minimal budget|keep costs low|budget[- ]friendly)\b/i
    );
    if (approx) {
      pushHit({
        kind: 'qualitative',
        raw: approx.quote,
        numeric: null,
        status: 'Unclear',
        precision: 'approximate',
        quote: approx.quote,
        startOffset: approx.startOffset,
        endOffset: approx.endOffset,
        clauseQuote: approx.quote,
        clauseStart: approx.startOffset,
        clauseEnd: approx.endOffset,
      });
    }
  }

  return hits;
}

// --- Quantities & Measurements Extractor ---
// Captures exact vs. approximate quantities across domains (products, participants, attendees,
// users, registrations, screens, slides, languages, orders, bookings, videos, etc.).
export function extractQuantities(text) {
  const quantities = [];
  const regex =
    /\b(?:(about|around|roughly|approximately|maybe|at least|up to|over|under)\s+)?(\d[\d,]*(?:\s*(?:[-–—]|to)\s*\d[\d,]*)?)\s+(products?|participants?|attendees?|registrations?|students?|members?|guests?|users?|customers?|visitors?|subscribers?|leads?|employees?|applicants?|entries|bookings?|screens?|slides?|languages?|orders?(?:\s*\/\s*month)?|videos?|posts?|banners?|templates?|pages?|seconds?|minutes?|revisions?|concepts?|hours?)\b/gi;
  let m;
  while ((m = regex.exec(text)) !== null) {
    const qualifier = m[1] || '';
    const isRange = /[-–—]|to/i.test(m[2]);
    const isApprox = Boolean(qualifier) || isRange;
    const unit = m[3].toLowerCase();

    // Skip "two/5 pages" here since pages are handled distinctly by the page parser.
    if (unit === 'page' || unit === 'pages') continue;

    quantities.push({
      unit,
      value: m[0].trim(),
      status: isApprox ? 'Unclear' : 'Confirmed',
      precision: isApprox ? 'approximate' : 'exact',
      quote: text.slice(m.index, m.index + m[0].length),
      startOffset: m.index,
      endOffset: m.index + m[0].length,
    });
  }
  return quantities;
}

// --- General Project / Event / Product Name Extractor ---
// Captures explicit names introduced by "called X", "named X", "titled X", "known as X", "branded as X".
export function extractProjectName(text) {
  const hit = matchWithOffset(
    text,
    /\b(?:called|named|titled|known\s+as|branded\s+as)\s+(?:["'“‘]?)([A-Z][A-Za-z0-9]*(?:\s+[A-Z0-9][A-Za-z0-9&'-]*){0,4})(?:["'”’]?)(?=[.,;!?\n]|$|\s+(?:for|with|that|which|where|to|and|in|on|by)\b)/
  );
  if (!hit) return null;
  const name = hit.match[1].trim();
  if (!name || name.length < 2) return null;
  const nameStart = hit.startOffset + hit.quote.indexOf(name);
  return {
    name,
    quote: text.slice(nameStart, nameStart + name.length),
    startOffset: nameStart,
    endOffset: nameStart + name.length,
  };
}

// --- General User-Role & Coordinated Capability Extractor ---
// Handles patterns like:
//   "Students should be able to view event details, register for events and receive registration confirmation emails."
//   "Customers can browse products, save favorites, and track orders."
// Extracts BOTH the explicit user role (target audience) AND each separate capability with exact offsets!
const USER_ROLE_WORDS =
  'students?|customers?|users?|people|diners?|shoppers?|visitors?|attendees?|participants?|members?|clients?|employees?|staff|patients?|doctors?|buyers?|sellers?|vendors?|owners?|parents?|teachers?|faculty|applicants?|guests?|readers?|learners?|residents?|tenants?|admins?|administrators?|teams?|managers?|passengers?|drivers?';

function splitCapabilityClauses(rawList, listStartOffset, fullText) {
  const parts = [];
  const sepRegex = /\s*,\s*(?:and\s+)?|\s+and\s+/gi;
  let lastIndex = 0;
  let sm;

  const pushPart = (from, to) => {
    let start = from;
    let end = to;
    while (start < end && /\s/.test(rawList[start])) start += 1;
    while (end > start && /[\s,;.]/.test(rawList[end - 1])) end -= 1;
    if (end - start < 4) return;
    const absStart = listStartOffset + start;
    const absEnd = listStartOffset + end;
    parts.push({
      phrase: fullText.slice(absStart, absEnd),
      startOffset: absStart,
      endOffset: absEnd,
    });
  };

  while ((sm = sepRegex.exec(rawList)) !== null) {
    pushPart(lastIndex, sm.index);
    lastIndex = sm.index + sm[0].length;
  }
  pushPart(lastIndex, rawList.length);
  return parts;
}

export function extractUserCapabilities(text) {
  const roles = [];
  const capabilities = [];
  const seenRoles = new Set();

  const pattern = new RegExp(
    `(?:\\b(?:allow|allows|let|lets|enable|enables)\\s+)?\\b(${USER_ROLE_WORDS})\\s+(?:(?:should|must|can|will|need\\s+to)\\s+(?:be\\s+able\\s+to\\s+)?|to\\s+)([a-z][^.;!?\\n]{3,260})`,
    'gi'
  );

  let m;
  while ((m = pattern.exec(text)) !== null) {
    const roleRaw = m[1];
    const roleKey = roleRaw.toLowerCase();
    const roleStart = m.index;
    const roleEnd = roleStart + roleRaw.length;

    if (!seenRoles.has(roleKey)) {
      seenRoles.add(roleKey);
      roles.push({
        role: roleRaw,
        quote: text.slice(roleStart, roleEnd),
        startOffset: roleStart,
        endOffset: roleEnd,
      });
    }

    // Filter out non-capability verb phrases ("Students will be charged", "Users should have a budget")
    const actionRaw = m[2];
    if (/^(?:not|never|be\s+informed|be\s+contacted|have\s+to\s+pay)\b/i.test(actionRaw)) {
      continue;
    }

    const actionStart = m.index + m[0].indexOf(actionRaw);
    const items = splitCapabilityClauses(actionRaw, actionStart, text);
    for (const item of items) {
      // Skip tiny/non-actionable fragments
      if (!/^[a-z]+\s+/i.test(item.phrase)) continue;
      // Avoid duplicating exact role+action when the phrase is just "provide/supply..." (handled by ownerRegex)
      if (/^(?:provide|supply)\s+(?:all\s+)?(?:copy|text|content|images?|photos?|photographs?|assets?|posters?)/i.test(item.phrase)) {
        continue;
      }
      const isIntegrationOrAutomation =
        /\b(?:email|emails|sms|notification|notifications|confirmation|alert|alerts|webhook|sync|send|receive|automate|automated|whatsapp|stripe|razorpay|paypal|calendar|map)\b/i.test(
          item.phrase
        );
      capabilities.push({
        role: roleRaw,
        phrase: item.phrase,
        category: isIntegrationOrAutomation ? 'Integration / Automation' : 'Functionality',
        startOffset: item.startOffset,
        endOffset: item.endOffset,
      });
    }
  }

  return { roles, capabilities };
}

// Explicit e-commerce / online-ordering signals.
// We ONLY treat a website as e-commerce when online buying, selling, cart, checkout, or payment is stated!
const ECOMMERCE_SIGNAL_REGEX =
  /\b(?:e-?commerce|online\s+store|online\s+shop|online\s+ordering|online\s+payments?|shopping\s+cart|cart|checkout|add\s+to\s+cart|buy\s+online|order\s+online|sell\s+(?:[a-z]+\s+){0,3}online|shopify|woocommerce|stripe|razorpay|paypal|product\s+listings?)\b/i;

export function hasEcommerceSignals(text) {
  return ECOMMERCE_SIGNAL_REGEX.test(text);
}

const REGISTRATION_SIGNAL_REGEX =
  /\b(?:event\s+registration|register\s+for\s+(?:events?|workshops?|sessions?|webinars?|classes?|courses?|competitions?|the\s+fest|the\s+event)|registration\s+(?:form|portal|page|confirmation|system|flow)|online\s+registration|attendee\s+registration|sign[- ]?up\s+for\s+(?:events?|workshops?|sessions?))\b/i;

// --- Project Type & Purpose Extractor ---
const PROJECT_PROFILES = [
  { id: 'ecommerce', scopeType: 'ecommerce', label: 'E-commerce website', deliverable: 'E-commerce website', regex: /\be-?commerce\s+(?:web)?site\b|\bonline\s+store\b|\bonline\s+shop\b|\bmove our Shopify store[^.,;]*/i, isWebsite: true, isEcommerce: true },
  { id: 'event_registration', scopeType: 'registration', label: 'Event registration website', deliverable: 'Event registration website', regex: /\b(?:event|conference|workshop|webinar|hackathon|fest|seminar|summit)\s+registration\s+(?:web)?site\b|\bregistration\s+(?:web)?site\s+for\s+[^.,;\n]+|\bwebsite\s+for\s+[^.,;\n]*\bregistration\b/i, isWebsite: true, isRegistration: true },
  { id: 'bookstore', scopeType: 'business', label: 'Bookstore website', deliverable: 'Bookstore website', regex: /\bbookstore\s+website\b|\bwebsite\s+for\s+(?:my|our|a)\s+bookstore\b|\bonline\s+bookstore\b/i, isWebsite: true, isBusiness: true },
  { id: 'ai_ml', scopeType: 'ai_ml', label: 'AI / ML project', deliverable: 'AI / ML solution', regex: /\b(?:AI|LLM|RAG|machine learning)\s+(?:chatbot|assistant|agent|tool|app|system|pipeline|platform|model|solution)\b|\b(?:chatbot|sentiment analysis|computer vision|recommendation engine)\b/i },
  { id: 'automation', scopeType: 'automation', label: 'Workflow automation', deliverable: 'Automation workflow', regex: /\b(?:workflow\s+)?automation\b|\bautomate\s+[^.,;]+|\b(?:Zapier|Make\.com|n8n)\s+(?:workflow|automation|integration)\b/i },
  { id: 'graphic_design', scopeType: 'graphic_design', label: 'Graphic design / branding project', deliverable: 'Graphic design deliverables', regex: /\blogo\s+(?:design|and\s+brand\s+identity)?\b|\bbrand\s+identity\b|\bsocial\s+media\s+(?:graphics|posts?|banners?|templates?|pack)\b|\b(?:brochure|flyer|poster|business\s+card|packaging|pitch\s+deck)\s+design\b|\bgraphic\s+design\b/i },
  { id: 'video_content', scopeType: 'video_content', label: 'Video / content production', deliverable: 'Video / content deliverable', regex: /\b(?:promotional|explainer|product|marketing)\s+video\b|\bvideo\s+editing\b/i },
  { id: 'mobile_app', scopeType: 'mobile_app', label: 'Mobile application', deliverable: 'Mobile application', regex: /\b(?:iOS\s+and\s+Android|Android\s+and\s+iOS)\s+(?:[a-z]+\s+){0,3}app(?:lication)?\b|\b(?:mobile|iOS|Android|Flutter|React\s+Native)\s+(?:[a-z]+\s+){0,3}app(?:lication)?\b/i, isMobileApp: true },
  { id: 'bakery_food', scopeType: 'business', label: 'Bakery / food business website', deliverable: 'Bakery / food website', regex: /\bwebsite\s+for\s+(?:my|our|a)\s+(?:bakery|cafe|coffee\s+shop|restaurant|pizzeria|catering)\b|\b(?:bakery|restaurant|cafe)\s+website\b/i, isWebsite: true, isFoodBusiness: true, isBusiness: true },
  { id: 'photography', scopeType: 'portfolio', label: 'Photography website', deliverable: 'Photography website', regex: /\bwebsite\s+for\s+(?:my|our|a)\s+photography(?:\s+business)?\b|\bphotography\s+website\b/i, isWebsite: true },
  { id: 'real_estate', scopeType: 'business', label: 'Real estate website', deliverable: 'Real estate website', regex: /\breal\s+estate\s+website\b|\bwebsite\s+for\s+(?:my|our|a)\s+real\s+estate(?:\s+agency)?\b/i, isWebsite: true, isBusiness: true },
  { id: 'education_lms', scopeType: 'business', label: 'Education / course platform', deliverable: 'Learning / course platform', regex: /\b(?:online\s+course|LMS|learning|tutoring)\s+(?:website|platform|portal)\b/i, isWebsite: true, isBusiness: true },
  { id: 'healthcare', scopeType: 'business', label: 'Clinic / healthcare website', deliverable: 'Healthcare / clinic website', regex: /\b(?:clinic|dental|medical|healthcare)\s+website\b|\bwebsite\s+for\s+(?:my|our|a)\s+(?:clinic|dental\s+practice|hospital)\b/i, isWebsite: true, isBusiness: true },
  { id: 'portfolio', scopeType: 'portfolio', label: 'Portfolio website', deliverable: 'Portfolio website', regex: /\bportfolio\s+website\b/i, isWebsite: true },
  { id: 'booking', scopeType: 'booking', label: 'Booking website / platform', deliverable: 'Booking website / platform', regex: /\bbooking\s+(?:website|system|platform|app)\b/i, isWebsite: true },
  { id: 'business_website', scopeType: 'business', label: 'Business website', deliverable: 'Business website', regex: /\b(?:small\s+)?business\s+website\b|\bcompany\s+website\b|\bcorporate\s+website\b/i, isWebsite: true, isBusiness: true },
  { id: 'landing_page', scopeType: 'informational', label: 'Landing page', deliverable: 'Landing page', regex: /\blanding\s+page\b/i, isWebsite: true },
  { id: 'saas', scopeType: 'saas', label: 'SaaS / web application', deliverable: 'Web / SaaS application', regex: /\bSaaS\s+(?:platform|app|product)\b|\bweb\s+app(?:lication)?\b/i, isWebsite: true },
  { id: 'dashboard', scopeType: 'dashboard', label: 'Analytics / operations dashboard', deliverable: 'Dashboard', regex: /\bdashboard\b/i },
  { id: 'internal_tool', scopeType: 'internal_tool', label: 'Internal software tool', deliverable: 'Internal tool', regex: /\binternal\s+tool\b/i },
  { id: 'api_backend', scopeType: 'api_backend', label: 'Backend API service', deliverable: 'API service', regex: /\b(?:REST|GraphQL)?\s*API(?:\s+backend|\s+service)?\b/i },
  { id: 'informational', scopeType: 'informational', label: 'Informational website', deliverable: 'Informational website', regex: /\b(?:informational|information|brochure|company\s+profile|documentation|nonprofit)\s+(?:website|site)\b/i, isWebsite: true },
  { id: 'blog', scopeType: 'informational', label: 'Blog website', deliverable: 'Blog website', regex: /\bblog(?:ging)?\s+(?:website|site|platform)\b/i, isWebsite: true },
  { id: 'generic_website', scopeType: 'generic_website', label: 'Website', deliverable: 'Website', regex: /\b(?:website|web\s+site)\b/i, isWebsite: true, isGeneric: true },
];

export function extractProjectAndPurpose(text) {
  let project = null;
  for (const p of PROJECT_PROFILES) {
    const m = matchWithOffset(text, p.regex);
    if (m) {
      project = { ...p, ...m };
      break;
    }
  }

  const hasEcommerceScope = hasEcommerceSignals(text);
  const hasBookingScope = /\b(?:booking\s+(?:calendar|website|system|platform)|appointment\s+scheduling|table\s+booking|reservations?)\b/i.test(text);
  const hasRegistrationScope = REGISTRATION_SIGNAL_REGEX.test(text);

  // Determine effective scopeType dynamically based on actual requested functionality,
  // NOT just the business noun (e.g., bookstore != e-commerce unless online ordering/checkout is requested;
  // "website for our college technical fest ... register for events" -> registration!).
  let scopeType = project?.scopeType || 'unknown';
  if (project?.isWebsite) {
    if (hasEcommerceScope) {
      scopeType = 'ecommerce';
    } else if (project.id === 'online_bookstore' || /\bonline\s+bookstore\b/i.test(text)) {
      scopeType = 'ecommerce';
    } else if (hasRegistrationScope && scopeType === 'generic_website') {
      scopeType = 'registration';
    } else if (hasBookingScope && scopeType !== 'booking') {
      scopeType = 'booking';
    }
  }

  // Tight, high-signal purpose patterns (never grabs trailing unrelated clauses!)
  const purposeHit = matchWithOffset(
    text,
    /\b(?:purpose|goal|objective)\s+is\s+to\s+[^.,;\n]+|\b(?:designed|built|meant)\s+to\s+[^.,;\n]+|\bto\s+(?:sell|showcase|promote|accept|automate|track|manage|answer|book|educate|collect|streamline|show|display|share|list|register)\s+[^.,;\n]+|\bso\s+(?:that\s+)?(?:customers|users|visitors|leads|clients|teams?|students?|attendees?)\s+can\s+[^.,;\n]+/i
  );

  // General "for my/our/the/a <noun phrase>" purpose extractor (stops before called/named/with/that/which/where/etc.)
  const forPurposeHit = matchWithOffset(
    text,
    /\bfor\s+(?:my|our|the|a|an)\s+([a-z][a-z0-9\s-]{2,48}?)(?=\s+(?:called|named|titled|known\s+as|branded\s+as|with|that|which|where|so|to|and|in\s+order)\b|[.,;!?\n]|$)/i
  );

  // Skip bare generic audience hits like "for small businesses" if a richer project purpose exists
  const cleanForPurpose =
    forPurposeHit &&
    !/\b(?:small businesses|B2B clients|local customers|students|wedding clients|freelancers|operations team|sales team|retail shoppers|individual consumers)\b/i.test(
      forPurposeHit.quote
    )
      ? forPurposeHit
      : null;

  return {
    project,
    projectName: extractProjectName(text),
    purpose: cleanForPurpose || purposeHit || null,
    scopeType,
    hasEcommerceScope: scopeType === 'ecommerce',
    hasRegistrationScope,
  };
}
