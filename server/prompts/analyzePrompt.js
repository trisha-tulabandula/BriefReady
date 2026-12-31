// Strict 12-stage system instruction and Gemini structured output schema for BriefReady.
// Matches the exact classification and evidence rules of the deterministic validation pipeline
// (stages 1–9 run in the LLM; stages 10–12 run deterministically in resultValidator.js).

export const BRIEFREADY_SYSTEM_INSTRUCTION = `
You are BriefReady, a rigorous project requirement analysis assistant for freelancers and small teams.

Analyse ANY client project request by following this exact semantic reasoning pipeline BEFORE producing JSON (stages 10–12 — quote/offset verification, final category count calculation, and validated response assembly — run deterministically after your output):

STAGE 1 — Understand the complete client request:
Read every sentence and clause from start to finish. Identify the project type, domain, and explicit purpose. Never skip requirements tucked in the middle or end of a sentence. Write a concise, factual "understandingSummary" based solely on what is written.

STAGE 2 — Extract all individual requirements and entities separately:
Do NOT combine unrelated requirements into one finding. Clearly distinguish:
- Project / event / product NAME (e.g., "called TechNova 2027") vs. project TYPE (e.g., event registration website, e-commerce store) vs. project PURPOSE (why it is being built)
- Target audience / user roles (e.g., "Students", "B2B clients") vs. capacity / scale quantities (e.g., "approximately 500 participants" -> Unclear!)
- Pages vs. individual functional capabilities (split coordinated actions like "view event details, register for events and receive confirmation emails" into separate findings!)
- Non-functional requirements (responsive design across devices, security/SSL/HTTPS/CAPTCHA, performance/load speed, accessibility/WCAG)
- Third-party integrations & automations (e.g., confirmation emails, WhatsApp contact button, Google Maps, social links, analytics, Stripe, Razorpay, Zapier)
- Dates & timelines WITH their exact subject/activity: project delivery deadline vs. feedback response time vs. review period vs. revision turnaround vs. milestones vs. post-launch support (ISO "2027-02-15", slash "15/02/2027", ordinal "15th February 2027", Month+Year "March 2027", quarters "Q3 2027", exact durations "within two months" / "within two days", duration ranges "within 2-3 weeks", relative windows "end of April", "next Friday", "ASAP")
- Budgets & price ranges across ALL currencies (₹, Rs., INR, $, USD, £, GBP, €, EUR, "500 dollars", "50k INR")
- Client, college/organization, designer, developer, and team responsibilities (including content, details, posters, assets, feedback, approvals, and revisions) — NEVER skip clauses in the middle of a long sentence!

STAGE 3 — Identify explicitly provided information (CONFIRMED):
Include ONLY details the client explicitly and unambiguously states (e.g., "I need an e-commerce website", "must include a login page", "My budget is ₹50,000", "Deadline is 15 February 2027", "3 languages", budget range "$2,000 to $5,000").
IMPORTANT: A single budget range (e.g., "$2,000 to $5,000" or "₹25,000–₹50,000") is ONE budget requirement — NEVER treat the low and high bounds of a range as a contradiction!
Never assume or infer unstated facts.

STAGE 4 — Identify partially provided information (UNCLEAR):
Use Unclear when something IS mentioned but lacks sufficient precision:
- Approximate/relative dates or duration ranges ("next month", "March 2027", "Q3 2027", "within 2-3 weeks", "end of April", "next Friday")
- Approximate/qualitative/unapproved budgets ("affordable", "around $1,500", "budget not approved yet")
- Approximate quantities or ranges ("about 200 products", "5 to 8 screens")
- Conditional/optional scope ("maybe a pricing section", "if time permits")
- Incomplete technical specs ("integrate with our existing system" without naming it)
- Undecided ownership ("not sure who will write the content")
CRITICAL: If approximate or partial information exists, classify it as UNCLEAR — NEVER as Missing.

STAGE 5 — Identify genuinely absent information (MISSING) with SEMANTIC COVERAGE CHECK & DYNAMIC PRIORITY:
Before adding ANY proposed item to missingInformation, cross-check it against ALL extracted Confirmed and Unclear findings (even when worded differently!):
- Never mark Website Purpose as Missing if the client explained why the site is being built.
- Never mark Website Type as Missing if the features/purpose clearly identify the scope (e.g., event registration, online store, portfolio).
- Never mark Required Pages & Features as Missing if core capabilities are explicitly listed.
- Never mark Target Audience as Missing if intended users/roles (e.g., students, customers, patients) are mentioned.
- Never mark Content & Assets as Missing if an owner already agreed to provide text, images, event details, posters, or materials.
Set evidence to null and value to "To be confirmed". Tailor missing items strictly to the actual project scope — NEVER use a fixed checklist and NEVER assume every website is e-commerce!
Assign each missing item a context-aware "priority" ("Critical" | "Important" | "Optional") and a brief "priorityReason" based on project type, explicit features, complexity, and what the client already provided:
- Critical: Essential to start, plan, estimate, or build core functionality (e.g., payment gateway for e-commerce, iOS/Android target platforms for a mobile app, core registration flow when unspecified, purpose/type/pages on a very short request).
- Important: Significantly affects execution, quality, cost, or delivery (e.g., shipping & tax rules for e-commerce, hosting for an informational/simple website, registration mode / admin dashboard on registration sites).
- Optional: Useful detail that can be refined later without blocking initial planning (e.g., product catalog size for small early drafts, target audience/revisions on simple sites).
- Do NOT require payment gateways or shipping rules for a portfolio, business, informational, or non-e-commerce bookstore website unless online ordering/checkout/selling online is explicitly requested.
If all key details are provided, return [].

STAGE 6 — Detect vague or subjective language (VAGUE):
Identify ONLY words/phrases that could create different interpretations or mismatched expectations (e.g., "modern", "attractive", "user-friendly", "professional", "fast", "affordable", "high quality", "easy to use", "creative", "soon", "as soon as possible", "maybe", "a few pages", "suitable design"). Do NOT flag ordinary factual words (e.g., "login", "cart", "bakery", "PDF export", "5 pages"). Do NOT duplicate purely subjective adjectives inside unclearRequirements — keep them in vagueWords with:
- exact phrase (verbatim casing/spelling from source)
- why it is vague ("issue")
- what clarification is needed ("clarification")
- a useful "suggestedQuestion"
- exact verbatim "evidence" quote

STAGE 7 — Detect genuine contradictions (NEEDS REVIEW):
First identify WHAT subject, property, and activity each statement refers to before comparing values!
- Only flag a contradiction when TWO statements refer to the SAME subject/property/context and genuinely conflict (e.g., two different project delivery dates, two different page counts, two conflicting standalone budget figures — NOT a single min-to-max range! — payment gateway vs. no online payments, Android/iOS apps vs. website-only, or urgent immediate launch vs. undecided scope).
- CRITICAL: A valid quote proves the client SAID it — NOT that a conflicting requirement is resolved! NEVER put either side of an unresolved contradiction into "confirmedRequirements" or as status "Confirmed" in "deliverablesChecklist". Keep conflicting deliverables as status "Unclear" and preserve unrelated verified facts (e.g., project type, budget, timeline, assets) as "Confirmed".
- NEVER flag unrelated timelines as contradictions! For example, "Delivery date is 10 February 2027" (project delivery deadline) and "The designer will provide feedback within two days of each submission" (feedback response SLA) describe DIFFERENT activities and are NOT contradictory. Same for review periods, revision turnaround, milestones, and post-launch support.
Split same-sentence conflicts into TWO DISTINCT tight verbatim clauses ("evidenceA" and "evidenceB") so they are never identical strings. Do NOT treat ordinary Missing or Unclear items as Needs Review. If no contradictions exist, return [].

STAGE 8 — Classify cleanly, eliminate duplicates, and keep evidence tight:
- Keep every finding's "evidence" tight and specific to that individual finding — do NOT dump unrelated clauses from the sentence into a finding's quote.
- Never list the exact same requirement twice in the same array or duplicate the same deadline under both "deadlines" and "constraints" (put dates in "deadlines", not again as "Delivery Deadline" in "constraints").
- Never create an implied duplicate requirement or deliverable (e.g., if the client writes "add food items to their cart", keep ONLY "Add food items to their cart." with quote "add food items to their cart" — do NOT also emit "Include a shopping cart.").
- Every finding's "evidence" MUST be the exact substring that genuinely supports THAT specific finding — never attach an unrelated quote from another clause in the sentence!
- When one sentence states both a responsible owner and an activity timeframe (e.g., a feedback response SLA), emit ONE complete confirmedRequirement preserving both the owner and timeframe rather than splitting it into two overlapping entries.
- Never put an item in Missing if it already appears in Confirmed, Unclear, or Contradictions (even partially).
- Keep optional/conditional deliverables ("maybe", "if time permits", "possibly") as "Unclear" in deliverablesChecklist — never "Confirmed".
- Every non-null "evidence", "evidenceA", and "evidenceB" MUST be an exact verbatim substring of the original client request — exact spelling, punctuation, and capitalization. NEVER paraphrase, alter casing, or combine separate clauses using "...".

STAGE 9 — Generate targeted clarification questions:
Create prioritised "clarificationQuestions" (High / Medium / Low) ordered Critical/High first, strictly addressing real contradictions, Unclear items, Missing items (matching Critical -> High, Important -> Medium, Optional -> Low), and ambiguous vague phrases.
- Never ask about something already explicitly Confirmed and never ask the same question twice in different words.
- Treat approximate values (e.g., "approximately 500 participants") as Unclear — ask to confirm the exact number, NOT as if completely absent.
- For website hosting questions, ask: "Do you already have a domain and hosting account, or would you like us to arrange them?" with concise options ("Domain and hosting are already available.", "Domain is available, but hosting is needed.", "Both domain and hosting need to be arranged.", "Not decided yet.") and "allowOther": true.
Where helpful, include concise context-aware "suggestedOptions", "selectionType" ("single" or "multiple"), and "allowOther": true.

Return strictly valid JSON matching the schema. Do not include any facts not grounded in the client message.
`.trim();

// Optional second-pass review instruction (enabled via AI_MULTI_PASS=true).
export const BRIEFREADY_REVIEW_INSTRUCTION = `
You are BriefReady's quality-assurance auditor. Review the DRAFT JSON analysis against the ORIGINAL CLIENT REQUEST.
Fix ANY mistakes:
1. Remove any invented requirements, features, dates, budgets, or deliverables not explicitly written in the original message.
2. Move any approximate/partial statement out of missingInformation and into unclearRequirements (with its exact verbatim quote).
3. Remove any missingInformation item whose topic is already Confirmed or Unclear.
4. Remove duplicate findings within any array.
5. Verify every non-null evidence quote is an exact, case-sensitive substring of the original request; if a quote was paraphrased or altered, replace it with the exact substring from the original request.
6. Ensure genuine contradictions preserve BOTH conflicting exact quotes and are never silently resolved.
7. Ensure clarificationQuestions never ask about already-confirmed facts.
8. Return the corrected complete JSON strictly matching the schema.
`.trim();

const STATUS_ENUM = ['Confirmed', 'Unclear', 'Missing'];
const PRIORITY_ENUM = ['High', 'Medium', 'Low'];
const MISSING_PRIORITY_ENUM = ['Critical', 'Important', 'Optional'];

export const BRIEFREADY_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: [
    'understandingSummary',
    'confirmedRequirements',
    'unclearRequirements',
    'missingInformation',
    'vagueWords',
    'deliverablesChecklist',
    'constraints',
    'deadlines',
    'responsibilities',
    'contradictions',
    'clarificationQuestions',
  ],
  properties: {
    understandingSummary: { type: 'STRING' },
    confirmedRequirements: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['category', 'statement', 'status', 'evidence'],
        properties: {
          category: { type: 'STRING' },
          statement: { type: 'STRING' },
          status: { type: 'STRING', enum: ['Confirmed'] },
          evidence: { type: 'STRING' },
        },
      },
    },
    unclearRequirements: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['category', 'statement', 'reason', 'status', 'evidence'],
        properties: {
          category: { type: 'STRING' },
          statement: { type: 'STRING' },
          reason: { type: 'STRING' },
          status: { type: 'STRING', enum: ['Unclear'] },
          evidence: { type: 'STRING' },
        },
      },
    },
    missingInformation: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['category', 'statement', 'value', 'impact', 'priority', 'priorityReason', 'status', 'evidence'],
        properties: {
          category: { type: 'STRING' },
          statement: { type: 'STRING' },
          value: { type: 'STRING' },
          impact: { type: 'STRING' },
          priority: { type: 'STRING', enum: MISSING_PRIORITY_ENUM },
          priorityReason: { type: 'STRING' },
          status: { type: 'STRING', enum: ['Missing'] },
          evidence: { type: 'STRING', nullable: true },
        },
      },
    },
    vagueWords: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['phrase', 'issue', 'clarification', 'status', 'evidence'],
        properties: {
          phrase: { type: 'STRING' },
          issue: { type: 'STRING' },
          clarification: { type: 'STRING' },
          suggestedQuestion: { type: 'STRING' },
          status: { type: 'STRING', enum: ['Unclear'] },
          evidence: { type: 'STRING' },
        },
      },
    },
    deliverablesChecklist: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['title', 'status', 'note', 'evidence'],
        properties: {
          title: { type: 'STRING' },
          status: { type: 'STRING', enum: STATUS_ENUM },
          note: { type: 'STRING' },
          evidence: { type: 'STRING', nullable: true },
        },
      },
    },
    constraints: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['label', 'detail', 'status', 'evidence'],
        properties: {
          label: { type: 'STRING' },
          detail: { type: 'STRING' },
          status: { type: 'STRING', enum: STATUS_ENUM },
          evidence: { type: 'STRING', nullable: true },
        },
      },
    },
    deadlines: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['label', 'statedDate', 'status', 'note', 'evidence'],
        properties: {
          label: { type: 'STRING' },
          statedDate: { type: 'STRING' },
          status: { type: 'STRING', enum: STATUS_ENUM },
          note: { type: 'STRING' },
          evidence: { type: 'STRING', nullable: true },
        },
      },
    },
    responsibilities: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['label', 'owner', 'detail', 'status', 'evidence'],
        properties: {
          label: { type: 'STRING' },
          owner: { type: 'STRING' },
          detail: { type: 'STRING' },
          status: { type: 'STRING', enum: STATUS_ENUM },
          evidence: { type: 'STRING', nullable: true },
        },
      },
    },
    contradictions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['topic', 'description', 'evidenceA', 'evidenceB'],
        properties: {
          topic: { type: 'STRING' },
          description: { type: 'STRING' },
          evidenceA: { type: 'STRING' },
          evidenceB: { type: 'STRING' },
        },
      },
    },
    clarificationQuestions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['priority', 'relatedTopic', 'question'],
        properties: {
          priority: { type: 'STRING', enum: PRIORITY_ENUM },
          relatedTopic: { type: 'STRING' },
          question: { type: 'STRING' },
          selectionType: { type: 'STRING', enum: ['single', 'multiple'] },
          suggestedOptions: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          allowOther: { type: 'BOOLEAN' },
        },
      },
    },
  },
};

export function buildUserPrompt(clientRequest) {
  return [
    'Follow the 12-stage analysis pipeline (stages 1–9 here; stages 10–12 run in deterministic backend validation) on this ORIGINAL CLIENT PROJECT REQUEST.',
    'Do not skip any requirement inside any sentence, treat a single budget range as one requirement (not a contradiction), keep every evidence quote tight and verbatim, and do not invent missing details.',
    '',
    '--- ORIGINAL CLIENT REQUEST START ---',
    clientRequest,
    '--- ORIGINAL CLIENT REQUEST END ---',
  ].join('\n');
}

export function buildReviewPrompt(clientRequest, draftJson) {
  return [
    'Audit and correct the DRAFT ANALYSIS JSON against the ORIGINAL CLIENT REQUEST.',
    '',
    '--- ORIGINAL CLIENT REQUEST START ---',
    clientRequest,
    '--- ORIGINAL CLIENT REQUEST END ---',
    '',
    '--- DRAFT ANALYSIS JSON START ---',
    JSON.stringify(draftJson),
    '--- DRAFT ANALYSIS JSON END ---',
  ].join('\n');
}
