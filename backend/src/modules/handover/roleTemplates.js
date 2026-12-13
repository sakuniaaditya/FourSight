/** Baseline responsibilities per role; AI suggestions build on top of these. */
export const ROLE_TEMPLATES = {
  president: [
    ['Walk through the society constitution and code of conduct with the incoming President', 'knowledge', 'high'],
    ['Transfer admin access to society email, social media and drive accounts (rotate credentials, never share passwords in documents)', 'access', 'high'],
    ['Introduce incoming President to faculty advisor and student affairs office', 'admin', 'high'],
    ['Review annual calendar and confirm dates for flagship events', 'events', 'medium'],
    ['Hand over key sponsor relationships with a joint introduction call', 'vendors', 'high'],
    ['Share last year\'s goals, outcomes and unfinished initiatives', 'knowledge', 'medium'],
  ],
  vice_president: [
    ['Hand over committee coordination tracker and meeting cadence', 'admin', 'medium'],
    ['Review inter-society collaborations and pending MoUs', 'vendors', 'medium'],
    ['Transfer volunteer roster and recruitment pipeline', 'knowledge', 'medium'],
    ['Walk through disciplinary and grievance procedures', 'knowledge', 'high'],
  ],
  secretary: [
    ['Transfer minutes archive and meeting templates', 'documents', 'high'],
    ['Hand over room booking and permissions process with the student affairs office', 'admin', 'high'],
    ['Update member registry and mailing lists', 'access', 'medium'],
    ['Share official letter and circular templates', 'documents', 'medium'],
    ['Explain document visibility rules in Handover Vault', 'knowledge', 'low'],
  ],
  treasurer: [
    ['Reconcile society account balance and hand over ledger', 'finance', 'high'],
    ['Walk through reimbursement policy and pending claims', 'finance', 'high'],
    ['Transfer signatory authority with the college accounts office', 'access', 'high'],
    ['Hand over sponsorship receivables and invoices status', 'finance', 'high'],
    ['Share last year\'s event budgets and actuals', 'finance', 'medium'],
    ['Review vendor payment terms and outstanding dues', 'vendors', 'medium'],
  ],
  event_lead: [
    ['Walk through event execution playbook and run-of-show templates', 'events', 'high'],
    ['Introduce incoming lead to core vendors (sound, catering, decor, printing)', 'vendors', 'high'],
    ['Share venue booking contacts and lead times', 'events', 'high'],
    ['Review post-event reports and lessons learned', 'knowledge', 'medium'],
    ['Transfer equipment inventory and storage access', 'access', 'medium'],
  ],
  member: [
    ['Read the society handbook and code of conduct', 'knowledge', 'medium'],
    ['Join the society communication channels', 'access', 'low'],
  ],
};

/** Retrieval queries used to mine historical documents for each role. */
export const ROLE_QUERIES = {
  president: 'lessons learned mistakes avoid sponsor relationship planning timeline approval',
  vice_president: 'coordination volunteers committee lessons improve',
  secretary: 'permissions booking minutes deadline approval circular',
  treasurer: 'budget reimbursement payment invoice advance overspent sponsor receivable',
  event_lead: 'vendor venue sound logistics lessons went wrong delay avoid',
  member: 'code of conduct volunteer',
};
