// Context-aware suggested answer generator for BriefReady clarification questions.
// Inspects the question topic, phrasing, and original client request to return
// relevant single-select or multi-select options—never generic identical choices.
//
// IMPORTANT: Suggested answers are draft prompts to speed up clarification.
// Selecting one does NOT confirm an original requirement or invent source evidence.

function extractConflictingChoices(topic, originalRequest) {
  const lowerTopic = (topic || '').toLowerCase();
  if (!lowerTopic.includes('page count')) return null;

  const matches = [];
  const regex =
    /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)[- ]pages?\b/gi;
  let m;
  while ((m = regex.exec(originalRequest || '')) !== null) {
    const label = m[0].replace(/-/g, ' ');
    if (!matches.some((existing) => existing.toLowerCase() === label.toLowerCase())) {
      matches.push(label.charAt(0).toUpperCase() + label.slice(1));
    }
  }

  if (matches.length >= 2) {
    return {
      selectionType: 'single',
      suggestedOptions: [...matches, 'Another page count', 'Not decided yet'],
      allowOther: true,
    };
  }
  return null;
}

function getPageOptionsForRequest(originalRequest) {
  const lower = (originalRequest || '').toLowerCase();

  if (lower.includes('photograph')) {
    return ['Home', 'About', 'Gallery', 'Contact', 'Pricing', 'Booking'];
  }
  if (lower.includes('online store') || lower.includes('e-commerce') || lower.includes('shopify')) {
    return ['Home', 'Shop / Products', 'Product Details', 'Cart & Checkout', 'About', 'Contact'];
  }
  if (lower.includes('portfolio')) {
    return ['Home', 'About', 'Projects', 'Case Studies', 'Contact'];
  }
  return ['Home', 'About', 'Services', 'Portfolio', 'Blog', 'Contact'];
}

export function getSuggestedAnswersForQuestion(questionItem, originalRequest = '') {
  // Prefer backend-provided options when valid & non-empty.
  if (
    Array.isArray(questionItem?.suggestedOptions) &&
    questionItem.suggestedOptions.length > 0
  ) {
    return {
      selectionType:
        questionItem.selectionType === 'multiple' ? 'multiple' : 'single',
      suggestedOptions: questionItem.suggestedOptions.filter(
        (opt) => typeof opt === 'string' && opt.trim().length > 0
      ),
      allowOther: questionItem.allowOther !== false,
    };
  }

  const topic = (questionItem?.relatedTopic || '').toLowerCase();
  const qText = (questionItem?.question || '').toLowerCase();
  const requestLower = (originalRequest || '').toLowerCase();

  // 1. Conflicting page counts
  const conflictChoices = extractConflictingChoices(topic, originalRequest);
  if (conflictChoices) return conflictChoices;

  // 2. General contradictions
  if (topic.includes('contradict') || qText.includes('conflicting details')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Follow the first statement',
        'Follow the second statement',
        'Need a quick call to align',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 3. Budget
  if (topic.includes('budget') || qText.includes('budget')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Under ₹10,000',
        '₹10,000–₹25,000',
        '₹25,000–₹50,000',
        'Above ₹50,000',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 4. Deadline / Timeline
  if (
    topic.includes('deadline') ||
    topic.includes('timeline') ||
    topic.includes('sso timing') ||
    qText.includes('launch date') ||
    qText.includes('completion') ||
    qText.includes('by when')
  ) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Within 2 weeks',
        'Within a month',
        '1–3 months',
        'Flexible timeline',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 5. Pages (multi-select for specific pages, single-select for page count)
  if (topic.includes('page') || qText.includes('which pages') || qText.includes('how many pages')) {
    if (qText.includes('which pages')) {
      return {
        selectionType: 'multiple',
        suggestedOptions: [
          ...getPageOptionsForRequest(originalRequest),
          'Not sure yet',
        ],
        allowOther: true,
      };
    }

    return {
      selectionType: 'single',
      suggestedOptions: ['Just one page', '3–5 pages', '6–10 pages', 'Not sure yet'],
      allowOther: true,
    };
  }

  // 6. E-commerce: Payment gateway
  if (topic.includes('payment') || qText.includes('payment provider') || qText.includes('payment gateway')) {
    return {
      selectionType: 'multiple',
      suggestedOptions: [
        'Razorpay',
        'Stripe',
        'PayPal',
        'Cash on Delivery',
        'UPI / Bank transfer',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 7. E-commerce: Shipping & Taxes
  if (topic.includes('shipping') || topic.includes('tax') || qText.includes('shipping')) {
    return {
      selectionType: 'multiple',
      suggestedOptions: [
        'Flat-rate shipping',
        'Free shipping above threshold',
        'Local / domestic only',
        'International shipping',
        'GST / tax calculation needed',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 8. E-commerce: Product catalog size
  if (topic.includes('catalog') || qText.includes('how many products')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Under 25 products',
        '25–100 products',
        '100–500 products',
        'Above 500 products',
        'Not sure yet',
      ],
      allowOther: true,
    };
  }

  // 9. Content ownership / copywriting
  if (
    topic.includes('content') ||
    topic.includes('copy') ||
    qText.includes('write the website') ||
    qText.includes('written copy') ||
    qText.includes('supply the final copy')
  ) {
    if (requestLower.includes('photograph')) {
      return {
        selectionType: 'single',
        suggestedOptions: [
          'Client writes all text (and provides photos)',
          'Delivery team writes website copy',
          'Shared effort (client notes, team polishes)',
          'Not decided yet',
        ],
        allowOther: true,
      };
    }

    return {
      selectionType: 'single',
      suggestedOptions: [
        'Client will provide all text & assets',
        'Delivery team will write content',
        'Shared effort (client drafts, team edits)',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 9b. Backend, database & API setup (MUST run before general domain & hosting check!)
  if (
    topic.includes('backend') ||
    topic.includes('api') ||
    topic.includes('database') ||
    qText.includes('backend') ||
    qText.includes('database')
  ) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'I have an existing backend and database.',
        'I need a new backend and database.',
        'I have a preferred technology stack.',
        'I need your recommendation.',
        'Not decided yet.',
      ],
      allowOther: true,
    };
  }

  // 10. Hosting & technical setup
  if (
    topic.includes('hosting') ||
    topic.includes('technical') ||
    topic.includes('migration') ||
    topic.includes('dns') ||
    qText.includes('hosting') ||
    qText.includes('platform')
  ) {
    if (requestLower.includes('online store') || requestLower.includes('shopify')) {
      return {
        selectionType: 'single',
        suggestedOptions: [
          'Shopify',
          'WooCommerce (WordPress)',
          'Custom web app + cloud host',
          'Need recommendation',
          'Not decided yet',
        ],
        allowOther: true,
      };
    }

    if (topic.includes('migration') || topic.includes('dns')) {
      return {
        selectionType: 'single',
        suggestedOptions: [
          'Client team handles migration & DNS',
          'Delivery team handles migration & DNS',
          'Shared coordination',
          'Not decided yet',
        ],
        allowOther: true,
      };
    }

    return {
      selectionType: 'single',
      suggestedOptions: [
        'Domain and hosting are already available.',
        'Domain is available, but hosting is needed.',
        'Both domain and hosting need to be arranged.',
        'Not decided yet.',
      ],
      allowOther: true,
    };
  }

  // 10b. Registration mode / fees / admin dashboard
  if (topic.includes('registration mode') || qText.includes('individually, as teams')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Individual registration only',
        'Team registration only',
        'Both individual and team registration',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  if (topic.includes('registration fee') || qText.includes('registration free')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Free registration (no online payment)',
        'Paid registration via online payment',
        'Mix of free and paid events',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  if (topic.includes('admin dashboard') || qText.includes('admin dashboard')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Yes — full admin dashboard with CSV export',
        'Simple spreadsheet / email export only',
        'No admin dashboard needed',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 11. Revisions & Approvals
  if (
    topic.includes('approval') ||
    topic.includes('revision') ||
    qText.includes('sign-off') ||
    qText.includes('revision')
  ) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        '1–2 rounds · Single approver',
        '2–3 rounds · Small team review',
        'Single approver, rounds flexible',
        'Not decided yet',
      ],
      allowOther: true,
    };
  }

  // 12. Optional scope (e.g. pricing section)
  if (topic.includes('optional scope') || qText.includes('initial release')) {
    return {
      selectionType: 'single',
      suggestedOptions: [
        'Include in first release',
        'Defer to phase 2',
        'Exclude completely',
        'Not sure yet',
      ],
      allowOther: true,
    };
  }

  // 13. Design references / visual direction
  if (
    topic.includes('design') ||
    qText.includes('reference website') ||
    qText.includes('style') ||
    qText.includes('modern')
  ) {
    return {
      selectionType: 'multiple',
      suggestedOptions: [
        'Minimal & clean',
        'Editorial & refined',
        'Bold & high-contrast',
        'Warm & approachable',
        'Will share 2–3 reference links',
        'Not sure yet',
      ],
      allowOther: true,
    };
  }

  // 14. Target audience
  if (topic.includes('audience') || qText.includes('primary audience')) {
    if (requestLower.includes('photograph')) {
      return {
        selectionType: 'multiple',
        suggestedOptions: [
          'Wedding & event clients',
          'Portrait & family clients',
          'Commercial & brand clients',
          'Local clients in my city',
          'Not sure yet',
        ],
        allowOther: true,
      };
    }

    if (requestLower.includes('online store') || requestLower.includes('e-commerce')) {
      return {
        selectionType: 'multiple',
        suggestedOptions: [
          'Individual shoppers (B2C)',
          'Wholesale / business buyers (B2B)',
          'Local / national customers',
          'International customers',
          'Not sure yet',
        ],
        allowOther: true,
      };
    }

    return {
      selectionType: 'multiple',
      suggestedOptions: [
        'Individual consumers (B2C)',
        'Business clients (B2B)',
        'Local / regional customers',
        'Global audience',
        'Not sure yet',
      ],
      allowOther: true,
    };
  }

  // 15. Sensible minimal fallback for custom / unrecognized questions
  const isMulti = /\b(which|select|features|integrations|types|channels)\b/.test(qText);
  return {
    selectionType: isMulti ? 'multiple' : 'single',
    suggestedOptions: isMulti
      ? ['Yes, required', 'Nice to have', 'Not needed', 'Not sure yet']
      : ['Confirmed separately', 'Will discuss on call', 'Not decided yet'],
    allowOther: true,
  };
}

export function isQuestionAnswered(answer) {
  if (!answer) return false;
  const hasSelected =
    Array.isArray(answer.selectedOptions) && answer.selectedOptions.length > 0;
  const hasCustom =
    typeof answer.customText === 'string' && answer.customText.trim().length > 0;
  return hasSelected || hasCustom;
}

export function formatDraftAnswerSummary(answer) {
  if (!isQuestionAnswered(answer)) return '';
  const parts = [];
  if (Array.isArray(answer.selectedOptions) && answer.selectedOptions.length > 0) {
    parts.push(answer.selectedOptions.join(', '));
  }
  if (answer.customText && answer.customText.trim().length > 0) {
    parts.push(`Other: ${answer.customText.trim()}`);
  }
  return parts.join(' | ');
}
