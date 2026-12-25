export function formatCurrency(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateString) {
  if (!dateString) return '';
  const d = parseDateValue(dateString);
  if (isNaN(d.getTime())) return dateString;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateString) {
  if (!dateString) return '';
  const d = parseDateValue(dateString);
  if (isNaN(d.getTime())) return dateString;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-US', sameYear
    ? { month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatRelativeDate(dateString) {
  if (!dateString) return '';
  const d = parseDateValue(dateString);
  if (isNaN(d.getTime())) return dateString;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startOfTarget - startOfToday) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays < -1 && diffDays >= -30) return `${Math.abs(diffDays)}d ago`;
  if (diffDays > 1 && diffDays <= 30) return `In ${diffDays}d`;
  if (diffDays < -30 && diffDays >= -365) return `${Math.round(Math.abs(diffDays) / 30)}mo ago`;
  if (diffDays > 30 && diffDays <= 365) return `In ${Math.round(diffDays / 30)}mo`;
  return formatDate(dateString);
}

export function formatSourceLabel(source, isOutbound) {
  const raw = String(source || '').trim();
  if (!raw) {
    if (isOutbound === true) return 'Outbound';
    if (isOutbound === false) return 'Inbound';
    return '—';
  }
  const lower = raw.toLowerCase();
  if (lower.includes('workbook import') || lower.includes('csv import') || lower === 'excel import') return 'Import';
  return raw;
}

export function getOwnerInitials(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'unassigned') return '—';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const OWNER_AVATAR_TONES = [
  'crm-avatar-tone-0',
  'crm-avatar-tone-1',
  'crm-avatar-tone-2',
  'crm-avatar-tone-3',
  'crm-avatar-tone-4',
  'crm-avatar-tone-5',
];

export function getOwnerAvatarTone(name) {
  const key = String(name || '').trim().toLowerCase();
  if (!key || key === 'unassigned') return 'bg-[var(--surface-muted)] text-[var(--ink-muted)]';
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return OWNER_AVATAR_TONES[hash % OWNER_AVATAR_TONES.length];
}

export function formatWhatsAppPhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits || digits.length < 7) return '';
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppDraft({ lead = {}, stageCode: code = 'NEW_LEAD', currentUser = null }) {
  const rawContact = String(lead.contactName || '').trim();
  const rawCompany = String(lead.companyName || '').trim();
  const rawTitle = String(lead.title || '').trim();

  const hasHumanContact = rawContact &&
    rawContact.toLowerCase() !== 'unassigned' &&
    rawContact.toLowerCase() !== rawCompany.toLowerCase();
  const greetingName = hasHumanContact ? rawContact.split(/\s+/)[0] : 'team';
  const companyRef = rawCompany || (rawTitle && rawTitle.toLowerCase() !== rawContact.toLowerCase() ? rawTitle : '');
  const forCompany = companyRef ? ` for ${companyRef}` : '';
  const repName = String(currentUser?.name || lead.ownerName || '').trim().split(/\s+/)[0];
  const intro = repName ? `this is ${repName}` : 'reaching out';

  switch (code) {
    case 'CONTACTED':
      return `Hi ${greetingName}, ${intro} following up on our recent conversation${forCompany}. Happy to share specs or answer any questions when you're free.`;
    case 'SAMPLE_SENT':
      return `Hi ${greetingName}, checking in to make sure the sample reached${companyRef ? ` ${companyRef}` : ' you'} safely. Please let us know once your team gets a chance to test it.`;
    case 'PROPOSAL_SENT':
      return `Hi ${greetingName}, just following up on the quotation we shared${forCompany}. Would you like to walk through any details or adjust quantities?`;
    case 'NEGOTIATION':
      return `Hi ${greetingName}, touching base on the final pricing and delivery terms${forCompany}. Let me know how we can take this forward.`;
    case 'CLOSED_WON':
      return `Hi ${greetingName}, thank you for the order${forCompany}! We're coordinating everything on our side and will keep you posted on dispatch.`;
    case 'RENEWAL':
      return `Hi ${greetingName}, checking in as your next order cycle${forCompany} is coming up. Would you like us to prepare the repeat quotation?`;
    case 'CLOSED_LOST':
      return `Hi ${greetingName}, hope all is well${forCompany}. Just checking in to see if you have any new requirements we could help with.`;
    case 'NEW_LEAD':
    default:
      return `Hi ${greetingName}, ${intro} reaching out${forCompany}. Do you have a quick minute to discuss your requirements?`;
  }
}

export function buildEmailDraft({ lead = {}, stageCode: code = 'NEW_LEAD', currentUser = null }) {
  const rawContact = String(lead.contactName || '').trim();
  const rawCompany = String(lead.companyName || '').trim();
  const rawTitle = String(lead.title || '').trim();

  const hasHumanContact = rawContact &&
    rawContact.toLowerCase() !== 'unassigned' &&
    rawContact.toLowerCase() !== rawCompany.toLowerCase();
  const greetingName = hasHumanContact ? rawContact.split(/\s+/)[0] : 'Team';
  const companyRef = rawCompany || (rawTitle && rawTitle.toLowerCase() !== rawContact.toLowerCase() ? rawTitle : '');
  const subjectRef = companyRef ? ` — ${companyRef}` : '';
  const forCompany = companyRef ? ` for ${companyRef}` : '';
  const repName = String(currentUser?.name || lead.ownerName || '').trim();
  const signOff = repName ? `\n\nBest regards,\n${repName}` : '\n\nBest regards,';

  switch (code) {
    case 'CONTACTED':
      return {
        subject: `Following up on our discussion${subjectRef}`,
        body: `Hi ${greetingName},\n\nThank you for your time recently${forCompany}. Please let us know if you need any technical specifications, samples, or pricing details to move forward.${signOff}`,
      };
    case 'SAMPLE_SENT':
      return {
        subject: `Sample delivery check-in${subjectRef}`,
        body: `Hi ${greetingName},\n\nChecking in to confirm the sample reached${companyRef ? ` ${companyRef}` : ' you'} safely. Once your team finishes testing, we'd love to hear your feedback and discuss next steps.${signOff}`,
      };
    case 'PROPOSAL_SENT':
      return {
        subject: `Quotation follow-up${subjectRef}`,
        body: `Hi ${greetingName},\n\nFollowing up on the quotation we shared${forCompany}. Please let us know if you have any questions on pricing, volumes, or delivery timelines — happy to schedule a quick call to walk through it.${signOff}`,
      };
    case 'NEGOTIATION':
      return {
        subject: `Finalizing terms & delivery${subjectRef}`,
        body: `Hi ${greetingName},\n\nTouching base on the final pricing and terms${forCompany}. Please let us know what we can finalize to get your order moving.${signOff}`,
      };
    case 'CLOSED_WON':
      return {
        subject: `Order confirmation & next steps${subjectRef}`,
        body: `Hi ${greetingName},\n\nThank you for your order${forCompany}! We're coordinating everything on our side and will keep you updated on dispatch details.${signOff}`,
      };
    case 'RENEWAL':
      return {
        subject: `Upcoming repeat order${subjectRef}`,
        body: `Hi ${greetingName},\n\nChecking in as your next order cycle${forCompany} is coming up. Would you like us to prepare the repeat quotation for review?${signOff}`,
      };
    case 'CLOSED_LOST':
      return {
        subject: `Checking in${subjectRef}`,
        body: `Hi ${greetingName},\n\nHope all is well${forCompany}. Just reaching out to see if you have any upcoming requirements we could support.${signOff}`,
      };
    case 'NEW_LEAD':
    default:
      return {
        subject: `Quick introduction${subjectRef}`,
        body: `Hi ${greetingName},\n\nI'm reaching out${forCompany} to understand your current requirements and see how we can help. Would you be open to a quick call this week?${signOff}`,
      };
  }
}

export function formatDateTime(dateString) {
  if (!dateString) return '';
  const d = parseDateValue(dateString);
  if (isNaN(d.getTime())) return dateString;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function parseDateValue(dateString) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateString))) {
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(dateString);
}

export function getLocalDateInputValue(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getLocalDateInputValueAfterDays(days, date = new Date()) {
  const value = date instanceof Date ? new Date(date) : new Date(date);
  value.setDate(value.getDate() + days);
  return getLocalDateInputValue(value);
}

export function filterByRole(items, currentUser) {
  if (!items) return [];
  if (currentUser.role === 'Admin' || ['Coordinator', 'Manager'].includes(currentUser.role)) {
    return items;
  }
  return items.filter(item => item.ownerId === currentUser.id);
}

export function escapeCSVCell(value) {
  let text = value == null ? '' : String(value);
  if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportToCSV(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.map(escapeCSVCell).join(','),
    ...rows.map(row =>
      headers.map(header => escapeCSVCell(row[header])).join(',')
    )
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getStageColor(stage = {}) {
  if (typeof stage !== 'object' || !stage) return '#FFFFFF';
  const colors = { NEW_LEAD: '#FFFFFF', CONTACTED: '#A7F3D0', SAMPLE_SENT: '#6EE7B7',
    PROPOSAL_SENT: '#34D399', NEGOTIATION: '#10B981', CLOSED_WON: '#16A34A',
    RENEWAL: '#EAB308', CLOSED_LOST: '#DC2626' };
  return stage.color || colors[stageCode(stage)] ||
    ({ Won: '#16A34A', Lost: '#DC2626', 'Buy Again': '#EAB308' })[stage.category] || '#FFFFFF';
}

export function getStageBadgeStyle(stage = {}, stageColor = '') {
  const hex = (stageColor || getStageColor(stage)).toUpperCase();

  if (hex === '#FFFFFF' || hex === 'WHITE') {
    return {
      bg: 'bg-[var(--surface-muted)]',
      text: 'text-[var(--ink-muted)]',
      border: 'border-transparent',
      badgeClass: 'bg-[var(--surface-muted)] text-[var(--ink-muted)] border-transparent',
      dotBorder: 'border-[var(--border)]'
    };
  }
  if (hex === '#A7F3D0') {
    return {
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#065F46]',
      border: 'border-[#A7F3D0]',
      badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
      dotBorder: 'border-[#6EE7B7]'
    };
  }
  if (hex === '#6EE7B7') {
    return {
      bg: 'bg-[#D1FAE5]',
      text: 'text-[#064E3B]',
      border: 'border-[#6EE7B7]',
      badgeClass: 'bg-[#D1FAE5] text-[#064E3B] border-[#6EE7B7]',
      dotBorder: 'border-[#34D399]'
    };
  }
  if (hex === '#34D399') {
    return {
      bg: 'bg-[#A7F3D0]',
      text: 'text-[#064E3B]',
      border: 'border-[#34D399]',
      badgeClass: 'bg-[#A7F3D0] text-[#064E3B] border-[#34D399]',
      dotBorder: 'border-[#10B981]'
    };
  }
  if (hex === '#10B981') {
    return {
      bg: 'bg-[#10B981]',
      text: 'text-white',
      border: 'border-transparent',
      badgeClass: 'bg-[#10B981] text-white border-transparent',
      dotBorder: 'border-[#059669]'
    };
  }
  if (hex === '#16A34A') {
    return {
      bg: 'bg-[#16A34A]',
      text: 'text-white',
      border: 'border-transparent',
      badgeClass: 'bg-[#16A34A] text-white border-transparent',
      dotBorder: 'border-[#15803D]'
    };
  }
  if (hex === '#EAB308') {
    return {
      bg: 'bg-[var(--warning-bg)]',
      text: 'text-[var(--warning)]',
      border: 'border-transparent',
      badgeClass: 'bg-[var(--warning-bg)] text-[var(--warning)] border-transparent',
      dotBorder: 'border-[#FDE047]'
    };
  }
  if (hex === '#DC2626') {
    return {
      bg: 'bg-[var(--danger-bg)]',
      text: 'text-[var(--danger)]',
      border: 'border-transparent',
      badgeClass: 'bg-[var(--danger-bg)] text-[var(--danger)] border-transparent',
      dotBorder: 'border-[#FCA5A5]'
    };
  }

  return {
    bg: 'bg-[var(--canvas)]',
    text: 'text-[var(--ink)]',
    border: 'border-[var(--border)]',
    badgeClass: 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)]',
    dotBorder: 'border-[var(--border)]'
  };
}

export const stageTransitionKey = (source, target) => `${stageCode(source || {})}->${stageCode(target || {})}`;

export function getRecurringLeadRenewalStatus(lead, today = getLocalDateInputValue(), stages = []) {
  if (!lead) {
    return {
      label: 'Buy Again (Renewal)',
      badgeClass: 'bg-[#FEFCE8] text-[#A16207] border-[#FEF08A]',
      color: '#EAB308'
    };
  }

  // 1. Paused status
  if (lead.recurrencePaused) {
    return {
      label: 'Paused',
      badgeClass: 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]',
      color: '#64748B'
    };
  }

  // 2. Linked Deal stage (if present)
  if (lead.primaryDeal?.stageName) {
    const stageObj = stages.find(s => s.id === lead.primaryDeal.stageId || s.name === lead.primaryDeal.stageName);
    const style = getStageBadgeStyle(stageObj || {}, stageObj?.color || '#EAB308');
    return {
      label: lead.primaryDeal.stageName,
      badgeClass: style.badgeClass,
      color: stageObj?.color || '#EAB308'
    };
  }

  // 3. Recurrence lifecycle states
  const state = lead.recurrenceState;
  if (state === 'confirmed') {
    return {
      label: 'Purchase Confirmed',
      badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
      color: '#10B981'
    };
  }
  if (state === 'attempted') {
    return {
      label: 'Contact Attempted',
      badgeClass: 'bg-[var(--primary-subtle)] text-[var(--primary)] border-[#CBD2D8]',
      color: '#A7F3D0'
    };
  }
  if (state === 'postponed') {
    return {
      label: 'Renewal Postponed',
      badgeClass: 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]',
      color: '#F59E0B'
    };
  }
  if (state === 'purchased') {
    return {
      label: 'Closed Won (Renewed)',
      badgeClass: 'bg-[#16A34A] text-white border-transparent',
      color: '#16A34A'
    };
  }
  if (state === 'not_buying') {
    return {
      label: 'Closed Lost (Cycle)',
      badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      color: '#DC2626'
    };
  }

  // 4. Overdue check: past next recurrence date
  const isOverdue = Boolean(
    lead.nextRecurrenceDate && lead.nextRecurrenceDate < today
  );
  if (isOverdue) {
    return {
      label: 'Renewal Due',
      badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
      color: '#DC2626'
    };
  }

  // 5. Custom status on lead record if valid and not a placeholder
  if (lead.status && lead.status !== 'Unavailable' && lead.status !== 'New') {
    const stageObj = stages.find(s => s.name === lead.status);
    const style = getStageBadgeStyle(stageObj || {}, stageObj?.color || '#EAB308');
    return {
      label: lead.status,
      badgeClass: style.badgeClass,
      color: stageObj?.color || '#EAB308'
    };
  }

  // 6. Default renewal pipeline stage
  const renewalStage = stages.find(s => s.category === 'Buy Again' || s.name === 'Buy Again (Renewal)' || s.id === 'stg-7');
  const renewalStyle = getStageBadgeStyle(renewalStage || {}, '#EAB308');

  return {
    label: renewalStage?.name || 'Buy Again (Renewal)',
    badgeClass: renewalStyle.badgeClass || 'bg-[#FEFCE8] text-[#A16207] border-[#FEF08A]',
    color: '#EAB308'
  };
}

const DEFAULT_STAGE_CRITERIA = {
  'NEW_LEAD->CONTACTED': [
    'Reached decision-maker or identified who they are',
    'Confirmed genuine need/use-case',
    'Rough budget range known',
    'Realistic timeline known'
  ],
  'CONTACTED->SAMPLE_SENT': [
    'Exact specs/quantity confirmed',
    'Internal evaluation process/timeline known',
    'Competitor also sampling',
    'Shipping/logistics confirmed'
  ],
  'CONTACTED->PROPOSAL_SENT': [
    'Confirmed physical sample not required for product/service',
    'Decision-maker and budget parameters validated',
    'Scope of proposal and delivery timeline agreed'
  ],
  'SAMPLE_SENT->PROPOSAL_SENT': [
    'Sample passed technical/quality requirements',
    'Decision-maker engaged',
    'Target price point known',
    'Defined next step with date'
  ],
  'PROPOSAL_SENT->NEGOTIATION': [
    'Specific feedback received',
    'Pricing is the main blocker vs other issue',
    'Internal approvers identified',
    'Competing vendor still in play'
  ],
  'NEGOTIATION->CLOSED_WON': [
    'Final pricing/terms agreed',
    'Signed PO or firm signing date',
    'Delivery/renewal terms locked'
  ],
  'RENEWAL->PROPOSAL_SENT': [
    'Repeat order specifications and quantity confirmed',
    'Pricing index or repeat discount agreed',
    'Fulfillment timeline verified'
  ]
};

export const STAGE_CRITERIA = DEFAULT_STAGE_CRITERIA;

const DEFAULT_ACTIVITY_STAGE_CRITERIA = {
  'Call': {
    'NEW_LEAD->CONTACTED': [
      'Reached decision-maker or key contact via phone call',
      'Confirmed genuine business requirement over call',
      'Discussed preliminary budget and timeline over call',
      'Agreed on next follow-up action over call'
    ],
    'CONTACTED->SAMPLE_SENT': [
      'Confirmed exact product specs & sample quantity on call',
      'Verified recipient shipping address & logistics contact',
      'Client agreed to evaluate sample upon arrival',
      'Confirmed competitor involvement over call'
    ],
    'SAMPLE_SENT->PROPOSAL_SENT': [
      'Reviewed sample test results with decision-maker over call',
      'Client confirmed sample passed quality requirements',
      'Discussed target price point and volume required over call',
      'Agreed on formal proposal delivery date over call'
    ],
    'PROPOSAL_SENT->NEGOTIATION': [
      'Discussed formal proposal feedback over phone call',
      'Identified specific pricing or commercial blockers',
      'Confirmed internal decision-makers & approvers on call',
      'Agreed on final negotiation schedule over call'
    ],
    'NEGOTIATION->CLOSED_WON': [
      'Final commercial terms & pricing verbally agreed on call',
      'Confirmed PO issue date & contract signing schedule',
      'Delivery, warranty & renewal terms locked over call'
    ]
  },
  'Meeting': {
    'NEW_LEAD->CONTACTED': [
      'Conducted discovery meeting/demo with key stakeholders',
      'Presented company capabilities & mapped client pain points',
      'Identified key decision-makers and approval workflow',
      'Agreed on next steps during meeting'
    ],
    'CONTACTED->SAMPLE_SENT': [
      'Presented product sample specs during meeting/demo',
      'Client requested physical sample testing for verification',
      'Defined testing parameters & sample evaluation criteria',
      'Confirmed sample shipment schedule in meeting'
    ],
    'SAMPLE_SENT->PROPOSAL_SENT': [
      'Held sample review meeting & presented test findings',
      'Technical team approved sample quality & specs',
      'Presented preliminary commercial pricing framework in meeting',
      'Agreed on formal proposal presentation meeting'
    ],
    'PROPOSAL_SENT->NEGOTIATION': [
      'Presented formal proposal to executive stakeholders in meeting',
      'Addressed technical, pricing & delivery questions in meeting',
      'Stakeholders agreed to move to contract negotiation stage',
      'Identified legal & commercial review team'
    ],
    'NEGOTIATION->CLOSED_WON': [
      'Completed final negotiation meeting with executive approvers',
      'All commercial, legal & delivery terms agreed in meeting',
      'PO or contract signed during/after meeting'
    ]
  },
  'Outbound Email': {
    'NEW_LEAD->CONTACTED': [
      'Received email response from decision-maker',
      'Client confirmed active inquiry/interest in writing',
      'Received initial project scope & spec requirements via email',
      'Email conversation established with primary contact'
    ],
    'CONTACTED->SAMPLE_SENT': [
      'Sample request details & specs confirmed via email',
      'Shipping address & recipient phone confirmed in writing',
      'Sample dispatch notice & tracking sent to client via email',
      'Evaluation timeline acknowledged by client via email'
    ],
    'SAMPLE_SENT->PROPOSAL_SENT': [
      'Written email confirmation received that sample passed testing',
      'Client requested formal quotation / proposal document via email',
      'Target order volume & delivery schedule confirmed in writing',
      'Email confirmation of budget approval received'
    ],
    'PROPOSAL_SENT->NEGOTIATION': [
      'Proposal sent and client acknowledged receipt with feedback',
      'Written feedback / counter-proposal received via email',
      'Specific commercial terms & payment schedule requested via email',
      'Key decision-makers copied on email correspondence'
    ],
    'NEGOTIATION->CLOSED_WON': [
      'Written PO or signed agreement received via email',
      'Final payment & delivery terms locked in writing',
      'Formal order execution confirmed via email exchange'
    ]
  },
  'Sample Follow-up': {
    'NEW_LEAD->CONTACTED': [
      'Client expressed interest in physical sample testing',
      'Product application & technical suitability pre-verified',
      'Confirmed sample availability in warehouse'
    ],
    'CONTACTED->SAMPLE_SENT': [
      'Physical sample dispatched with tracking & spec certificate',
      'Client notified of dispatch and tracking details',
      'Verified delivery receipt with client logistics contact'
    ],
    'SAMPLE_SENT->PROPOSAL_SENT': [
      'Client completed physical sample testing / lab evaluation',
      'Sample passed performance, quality & spec tests',
      'Sample approved for production & commercial supply',
      'Client requested bulk supply proposal based on sample'
    ],
    'PROPOSAL_SENT->NEGOTIATION': [
      'Sample performance matched commercial proposal specs',
      'Bulk packaging & batch size confirmed based on sample',
      'Sample quality baseline locked for commercial contract'
    ],
    'NEGOTIATION->CLOSED_WON': [
      'Golden sample / approved reference sample signed off',
      'Batch quality guarantee & delivery specs locked',
      'Ready for initial production dispatch'
    ]
  },
  'Note': {
    'NEW_LEAD->CONTACTED': [
      'Verified lead contact details & company background internally',
      'Confirmed lead matches Ideal Customer Profile (ICP)',
      'Assigned sales owner & logged initial outreach strategy'
    ],
    'CONTACTED->SAMPLE_SENT': [
      'Internal technical review approved sample dispatch',
      'Inventory check confirmed sample stock availability',
      'Shipping costs & logistics plan logged internally'
    ],
    'SAMPLE_SENT->PROPOSAL_SENT': [
      'Internal margin calculation & discount approval completed',
      'Formal proposal draft prepared & approved internally',
      'Commercial risk check passed'
    ],
    'PROPOSAL_SENT->NEGOTIATION': [
      'Commercial terms & credit limit checked by finance',
      'Special pricing / payment terms approved by management',
      'Competitor comparison & strategy note documented'
    ],
    'NEGOTIATION->CLOSED_WON': [
      'Legal, compliance & contract terms approved internally',
      'Credit limit & payment terms signed off by finance',
      'Order booking ready for ERP / fulfillment team'
    ]
  }
};

export const ACTIVITY_STAGE_CRITERIA = DEFAULT_ACTIVITY_STAGE_CRITERIA;

export function getActivityConnectionInfo(activityType = 'Call') {
  const type = String(activityType || '').toLowerCase();
  
  if (type.includes('meeting') || type.includes('demo')) {
    return {
      promptText: 'Was the Meeting / Demo Conducted?',
      yesLabel: 'YES (Attended & Held)',
      noLabel: 'NO (Cancelled / No-Show)',
      disconnectedNotice: 'Meeting was cancelled or no-show. Stage will remain unchanged. Status will flip to "Follow up" (Yellow) and schedule a reminder task.',
      failedNotice: 'Meeting feedback incomplete. Stage will remain unchanged. Status will flip to "Follow up" (Yellow).'
    };
  }
  
  if (type.includes('email')) {
    return {
      promptText: 'Was the Email Replied To / Engaged?',
      yesLabel: 'YES (Replied / Engaged)',
      noLabel: 'NO (No Reply Yet)',
      disconnectedNotice: 'Email not replied to yet. Stage will remain unchanged. Status will flip to "Follow up" (Yellow) and schedule a reminder task.',
      failedNotice: 'Email qualification criteria unfulfilled. Stage will remain unchanged. Status will flip to "Follow up" (Yellow).'
    };
  }
  
  if (type.includes('sample')) {
    return {
      promptText: 'Was the Physical Sample Received & Tested?',
      yesLabel: 'YES (Received & Tested)',
      noLabel: 'NO (Pending / Not Received)',
      disconnectedNotice: 'Physical sample testing pending. Stage will remain unchanged. Status will flip to "Follow up" (Yellow) and schedule a reminder task.',
      failedNotice: 'Sample qualification requirements incomplete. Stage will remain unchanged. Status will flip to "Follow up" (Yellow).'
    };
  }
  
  if (type.includes('note')) {
    return {
      promptText: 'Was Internal Qualification Completed?',
      yesLabel: 'YES (Completed)',
      noLabel: 'NO (Incomplete / Needs Review)',
      disconnectedNotice: 'Internal qualification incomplete. Stage will remain unchanged. Status will flip to "Follow up" (Yellow) and schedule a reminder task.',
      failedNotice: 'Internal criteria unfulfilled. Stage will remain unchanged. Status will flip to "Follow up" (Yellow).'
    };
  }

  // Default: Call
  return {
    promptText: 'Was the Phone Call Connected?',
    yesLabel: 'YES (Connected)',
    noLabel: 'NO (Disconnected / Busy)',
    disconnectedNotice: 'Call disconnected. Stage will remain unchanged. Status will flip to "Follow up" (Yellow) and schedule a reminder task.',
    failedNotice: 'Call criteria incomplete. Stage will remain unchanged. Status will flip to "Follow up" (Yellow).'
  };
}

// Section 23: Stage Aging Calculator
export function getStageAgingStatus(daysInStage = 0) {
  const days = Number(daysInStage) || 0;
  if (days >= 15) {
    return {
      days,
      label: `${days}d in stage`,
      level: 'risk',
      bg: 'bg-[#FEF2F2]',
      text: 'text-[#B91C1C]',
      border: 'border-[#FECACA]'
    };
  }
  if (days >= 8) {
    return {
      days,
      label: `${days}d in stage`,
      level: 'attention',
      bg: 'bg-[var(--warning-bg)]',
      text: 'text-[var(--warning)]',
      border: 'border-[var(--warning-border)]'
    };
  }
  return {
    days,
    label: `${days}d in stage`,
    level: 'normal',
    bg: 'bg-[var(--canvas)]',
    text: 'text-[var(--ink-muted)]',
    border: 'border-[var(--border)]'
  };
}

// Section 24: Stale Deal Inactivity Detection (>= 10 days)
export function isDealStale(lastActivityDate) {
  if (!lastActivityDate) return false;
  const last = parseDateValue(lastActivityDate).getTime();
  const now = new Date().getTime();
  const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
  return diffDays >= 10;
}

// Section 25: Expected Close Date Overdue
export function isCloseDateOverdue(expectedCloseDate, status) {
  if (!expectedCloseDate || status === 'Won' || status === 'Lost') return false;
  const target = parseDateValue(expectedCloseDate).getTime();
  const now = new Date().setHours(0, 0, 0, 0);
  return target < now;
}

// Section 8: Proposal Expiration Warning
export function isProposalExpiringSoon(expiryDateString) {
  if (!expiryDateString) return null;
  const target = parseDateValue(expiryDateString).getTime();
  const now = new Date().getTime();
  const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      expired: true,
      expiringSoon: false,
      diffDays,
      label: 'Proposal Expired',
      badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
    };
  }
  if (diffDays <= 3) {
    return {
      expired: false,
      expiringSoon: true,
      diffDays,
      label: diffDays === 0 ? 'Expires today' : `Expires in ${diffDays}d`,
      badgeClass: 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
    };
  }
  return null;
}
import { semanticStageCode as stageCode } from '../../backend/constants/stageConstants.js';


