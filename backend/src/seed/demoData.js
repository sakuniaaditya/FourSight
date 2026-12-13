/** Fictional demo dataset. Emails use the reserved `.demo` style domain; phones are dummy numbers. */
export const DEMO_PASSWORD = 'HandoverDemo2026';

export const DEMO_PERSONAS = {
  incoming_president: { email: 'riya.kapoor@aurora.demo', name: 'Riya Kapoor' },
  outgoing_president: { email: 'arjun.mehta@aurora.demo', name: 'Arjun Mehta' },
  secretary: { email: 'kabir.sen@aurora.demo', name: 'Kabir Sen' },
  treasurer: { email: 'ananya.iyer@aurora.demo', name: 'Ananya Iyer' },
  member: { email: 'neel.joshi@aurora.demo', name: 'Neel Joshi' },
};

export const AURORA_MEMBERS = [
  { key: 'arjun', name: 'Arjun Mehta', email: 'arjun.mehta@aurora.demo', role: 'president', leadershipStatus: 'outgoing' },
  { key: 'riya', name: 'Riya Kapoor', email: 'riya.kapoor@aurora.demo', role: 'vice_president', leadershipStatus: 'incoming' },
  { key: 'kabir', name: 'Kabir Sen', email: 'kabir.sen@aurora.demo', role: 'secretary', leadershipStatus: 'current' },
  { key: 'ananya', name: 'Ananya Iyer', email: 'ananya.iyer@aurora.demo', role: 'treasurer', leadershipStatus: 'outgoing' },
  { key: 'dev', name: 'Dev Malhotra', email: 'dev.malhotra@aurora.demo', role: 'member', leadershipStatus: 'incoming' },
  { key: 'sara', name: 'Sara Thomas', email: 'sara.thomas@aurora.demo', role: 'event_lead', leadershipStatus: 'current' },
  { key: 'neel', name: 'Neel Joshi', email: 'neel.joshi@aurora.demo', role: 'member', leadershipStatus: 'current' },
  { key: 'meera', name: 'Meera Pillai', email: 'meera.pillai@aurora.demo', role: 'member', leadershipStatus: 'current' },
];

export const ORION_MEMBERS = [
  { key: 'vikram', name: 'Vikram Rao', email: 'vikram.rao@orion.demo', role: 'president', leadershipStatus: 'current' },
];

export const VENDORS = [
  {
    key: 'pulsewave', name: 'Pulsewave Productions', type: 'vendor', category: 'sound_lighting',
    contactName: 'Rohan Das', contactEmail: 'rohan@pulsewave.example', contactPhone: '+91 90000 11001', website: 'https://pulsewave.example',
    services: ['Line-array sound', 'Stage lighting', 'LED walls', 'Generators'], pricingNotes: 'Fest package ₹1.7–1.9L for two days incl. generator. 30% advance accepted.',
    rating: 5, status: 'active', tags: ['preferred', 'flagship'], relationshipOwnerRole: 'event_lead',
    notes: 'Handled Spectra 2026 main + open-mic stage. Book by December — fully booked in February. Needs vehicle gate passes 3 days ahead.',
  },
  {
    key: 'soundforge', name: 'SoundForge Events', type: 'vendor', category: 'sound_lighting',
    contactName: 'Manish Kulkarni', contactEmail: 'bookings@soundforge.example', contactPhone: '+91 90000 11002',
    services: ['Sound', 'DJ setup'], pricingNotes: 'Demanded 70% advance in 2025.', rating: 1, status: 'do_not_use', tags: ['avoid'],
    relationshipOwnerRole: 'event_lead', notes: 'Console failed during Spectra 2025 headline set with no backup; refused refund. Do not rebook.',
  },
  {
    key: 'saffron', name: 'Saffron Leaf Caterers', type: 'vendor', category: 'catering',
    contactName: 'Farah Sheikh', contactEmail: 'events@saffronleaf.example', contactPhone: '+91 90000 11003',
    services: ['Buffet', 'Food counters', 'Volunteer meals'], pricingNotes: '₹180/plate standard, ₹240/plate premium. Held 2025 rates for 2026.',
    rating: 4, status: 'active', tags: ['preferred'], relationshipOwnerRole: 'event_lead',
    notes: 'Reliable for 3,500+ guests. Plan for 110% of registrations — ran out at 8 PM on Spectra 2026 day two.',
  },
  {
    key: 'canvas', name: 'Canvas & Co Decor', type: 'vendor', category: 'decor',
    contactName: 'Isha Banerjee', contactEmail: 'hello@canvasco.example', contactPhone: '+91 90000 11004',
    services: ['Stage decor', 'Entrance arch', 'Photo booths'], pricingNotes: 'Quoted ₹80k, billed ₹94.4k in 2026 — get three quotes.',
    rating: 3, status: 'active', tags: [], relationshipOwnerRole: 'event_lead', notes: 'Good work but scope creep on invoices. Insist on itemized quote.',
  },
  {
    key: 'printhive', name: 'PrintHive', type: 'vendor', category: 'printing',
    contactName: 'Aman Gupta', contactEmail: 'orders@printhive.example', contactPhone: '+91 90000 11005',
    services: ['Posters', 'Standees', 'Wristbands', 'Certificates'], pricingNotes: '48h turnaround; rush jobs +20%.',
    rating: 4, status: 'active', tags: ['preferred'], relationshipOwnerRole: 'secretary', notes: 'Society has a running account; invoices monthly.',
  },
  {
    key: 'lenscraft', name: 'Lenscraft Studio', type: 'vendor', category: 'photography',
    contactName: 'Tara Menon', contactEmail: 'tara@lenscraft.example', contactPhone: '',
    services: ['Event photography', 'Aftermovie'], pricingNotes: '₹25k/day with two shooters.', rating: 4, status: 'active', tags: [],
    relationshipOwnerRole: 'event_lead', notes: 'Delivers edited photos within 10 days.',
  },
  {
    key: 'metro', name: 'Metro Wheels Travels', type: 'vendor', category: 'transport',
    contactName: '', contactEmail: '', contactPhone: '', services: ['Bus hire'], pricingNotes: '', rating: null, status: 'inactive', tags: [],
    relationshipOwnerRole: 'secretary', notes: 'Used once for an industrial visit; contact details were lost when the previous secretary graduated.',
  },
  {
    key: 'novabyte', name: 'Novabyte Technologies', type: 'sponsor', category: 'corporate',
    contactName: 'Priya Nair', contactEmail: 'campus@novabyte.example', contactPhone: '+91 90000 22001', website: 'https://novabyte.example',
    services: ['Title sponsorship', 'Mentors', 'Prize pool'], pricingNotes: 'Title 2026: ₹3,00,000. Renewal ask for 2027 under negotiation.',
    rating: 5, status: 'active', tags: ['title sponsor', 'strategic'], relationshipOwnerRole: 'president', contractEnd: '2027-01-31',
    notes: 'Strongest sponsor relationship — three consecutive engagements. Priya prefers a deliverables report within 14 days of each event.',
  },
  {
    key: 'cloudcrate', name: 'CloudCrate', type: 'sponsor', category: 'technology',
    contactName: 'Leo Fernandes', contactEmail: 'devrel@cloudcrate.example', contactPhone: '+91 90000 22002',
    services: ['Cloud credits', 'Hackathon sponsorship'], pricingNotes: '₹50k + credits for HackNova 2026; ₹25k receivable pending.',
    rating: 4, status: 'active', tags: ['hackathon'], relationshipOwnerRole: 'treasurer', contractEnd: '2026-12-31',
    notes: 'Follow up on the pending ₹25,000 receivable before renewal discussions.',
  },
  {
    key: 'brewstone', name: 'Brewstone Cafe', type: 'sponsor', category: 'media',
    contactName: 'Nikhil Arora', contactEmail: 'marketing@brewstone.example', contactPhone: '+91 90000 22003',
    services: ['Beverage partner', 'Sampling'], pricingNotes: '₹40k cash + product.', rating: 3, status: 'active', tags: [],
    relationshipOwnerRole: 'president', notes: 'Logo was missed on the Spectra 2026 backdrop — apologise and offer extra visibility in 2027.',
  },
  {
    key: 'inkwell', name: 'Inkwell Books', type: 'sponsor', category: 'media',
    contactName: 'Ritu Saxena', contactEmail: 'ritu@inkwell.example', contactPhone: '', services: ['Prizes'], pricingNotes: 'In-kind prizes ~₹15k.',
    rating: 4, status: 'inactive', tags: ['literary'], relationshipOwnerRole: 'secretary', notes: '',
  },
];

export const ENGAGEMENTS = [
  ['pulsewave', 'spectra2026', 'Spectra 2026', '2026-02-20', 'service', 185000, 'Main + open-mic stage sound & lighting, generator', 'Excellent sound; delayed start due to gate pass issue', 5],
  ['pulsewave', 'hacknova2026', 'HackNova 2026', '2026-09-12', 'service', 22000, 'PA system for opening and closing ceremonies', 'Smooth', 5],
  ['soundforge', 'spectra2025', 'Spectra 2025', '2025-02-21', 'service', 150000, 'Sound & lighting', 'Console failure during headline set, no backup', 1],
  ['saffron', 'spectra2026', 'Spectra 2026', '2026-02-20', 'service', 205000, 'Four food counters, two days', 'Ran out of food at 8 PM day two', 4],
  ['saffron', 'spectra2025', 'Spectra 2025', '2025-02-21', 'service', 176000, 'Food counters', 'No delays', 5],
  ['saffron', 'hacknova2026', 'HackNova 2026', '2026-09-12', 'service', 48000, 'Dinner and midnight snacks', 'Dinner 90 min late (ordered same day)', 3],
  ['canvas', 'spectra2026', 'Spectra 2026', '2026-02-20', 'service', 94400, 'Stage decor & entrance arch', '18% over quote', 3],
  ['printhive', 'spectra2026', 'Spectra 2026', '2026-02-12', 'service', 31200, 'Posters, standees, wristbands', 'On time', 4],
  ['printhive', 'spectra2025', 'Spectra 2025', '2025-02-10', 'service', 28500, 'Posters & certificates', 'On time', 4],
  ['lenscraft', 'spectra2026', 'Spectra 2026', '2026-02-20', 'service', 25000, 'Photography & aftermovie', 'Great aftermovie', 4],
  ['novabyte', 'spectra2025', 'Spectra 2025', '2025-02-21', 'sponsorship', 200000, 'Associate sponsor', 'All deliverables met', 5],
  ['novabyte', 'spectra2026', 'Spectra 2026', '2026-02-20', 'sponsorship', 300000, 'Title sponsor — title branding, backdrop logo, keynote slot', 'Delighted; open to two-year deal', 5],
  ['novabyte', 'hacknova2026', 'HackNova 2026', '2026-09-12', 'sponsorship', 75000, 'Prize pool and mentors', 'Hired two participants as interns', 5],
  ['cloudcrate', 'hacknova2026', 'HackNova 2026', '2026-09-12', 'sponsorship', 50000, 'Cash + cloud credits', '₹25k still receivable', 4],
  ['brewstone', 'spectra2026', 'Spectra 2026', '2026-02-20', 'sponsorship', 40000, 'Beverage partner', 'Logo missed on backdrop', 3],
  ['inkwell', 'spectra2025', 'Spectra 2025', '2025-02-21', 'sponsorship', 15000, 'Prizes for literary events', 'Good', 4],
];

export const EVENTS = [
  {
    key: 'spectra2026', name: 'Spectra', edition: '2026', type: 'fest', status: 'completed', startDate: '2026-02-20', endDate: '2026-02-21',
    venue: 'Main Grounds', attendance: 4200, leadRole: 'event_lead', vendorKeys: ['pulsewave', 'saffron', 'canvas', 'printhive', 'lenscraft'],
    summary: 'Flagship two-day annual fest with music, dance, literary and tech tracks.',
    budget: [['Sound & lighting', 170000, 185000], ['Catering', 210000, 205000], ['Decor', 80000, 94400], ['Printing', 35000, 31200], ['Photography', 25000, 25000]],
    procedures: ['Budget approval from faculty advisor', 'Permissions from Dean\'s office (incl. loudspeaker)', 'Collect three quotations per vendor', 'Sign vendor contracts with backup clause', 'Sponsor deliverables tracker sign-off', 'Submit vehicle gate passes', 'Volunteer briefing', 'Sound check 4h before first act', 'Publish post-event report'],
    lessons: [
      ['improve', 'Submit vehicle gate passes at least three days before the event.'],
      ['improve', 'Collect three quotations for any vendor above ₹25,000.'],
      ['improve', 'Track sponsor deliverables and get sign-off before printing.'],
      ['improve', 'Plan catering for 110% of registrations.'],
      ['improve', 'Secure late-night loudspeaker permission two weeks in advance.'],
      ['went_well', 'Online registration cut entry queues by ~40%.'],
    ],
  },
  {
    key: 'spectra2025', name: 'Spectra', edition: '2025', type: 'fest', status: 'completed', startDate: '2025-02-21', endDate: '2025-02-22',
    venue: 'Main Grounds', attendance: 3600, leadRole: 'event_lead', vendorKeys: ['soundforge', 'saffron', 'printhive'],
    summary: 'Annual fest — sound failure during headline act led to vendor change.',
    budget: [['Sound & lighting', 140000, 150000], ['Catering', 180000, 176000], ['Printing', 30000, 28500]],
    procedures: ['Budget approval', 'Vendor booking', 'Event execution'],
    lessons: [
      ['improve', 'Never book a sound vendor without a backup-equipment clause.'],
      ['improve', 'Never pay more than 30% advance.'],
      ['improve', 'Get the budget approved six weeks before.'],
      ['went_well', 'Catering handled 3,600 guests smoothly.'],
    ],
  },
  {
    key: 'hacknova2026', name: 'HackNova', edition: '2026', type: 'hackathon', status: 'completed', startDate: '2026-09-12', endDate: '2026-09-13',
    venue: 'Innovation Block', attendance: 310, leadRole: 'event_lead', vendorKeys: ['pulsewave', 'saffron'],
    summary: '24-hour hackathon with 82 teams, sponsored by Novabyte and CloudCrate.',
    budget: [['Food', 50000, 48000], ['Prizes', 50000, 50000], ['AV', 20000, 22000]],
    procedures: ['Sponsor outreach', 'Problem statements & judging rubric', 'Bandwidth request to IT', 'Mentor roster', 'Food orders 48h ahead'],
    lessons: [
      ['improve', 'Arrange dedicated bandwidth with IT three weeks before.'],
      ['improve', 'Confirm food orders 48 hours in advance.'],
      ['went_well', 'Mentor office hours kept teams unblocked.'],
    ],
  },
  {
    key: 'freshers2026', name: 'Freshers Welcome', edition: '2026', type: 'cultural', status: 'completed', startDate: '2026-08-08',
    venue: 'Auditorium', attendance: 520, leadRole: 'secretary', vendorKeys: ['printhive'], summary: 'Welcome evening for first-year students.',
    budget: [['Printing', 6000, 5400], ['Refreshments', 20000, 21800]], procedures: [], lessons: [],
  },
  {
    key: 'spectra2027', name: 'Spectra', edition: '2027', type: 'fest', status: 'planned', startDate: '2027-02-19', endDate: '2027-02-20',
    venue: 'Main Grounds', attendance: null, leadRole: 'event_lead', vendorKeys: ['pulsewave', 'saffron'],
    summary: 'Upcoming annual fest — incoming committee\'s first flagship event.',
    budget: [['Sound & lighting', 190000, 0], ['Catering', 230000, 0], ['Decor', 85000, 0]], procedures: [], lessons: [],
  },
];

export const TEMPLATES = [
  {
    name: 'Annual Fest Playbook', type: 'fest', leadTimeWeeks: 8,
    description: 'Distilled from Spectra 2025 and 2026. Includes gate-pass, quotation and sponsor-deliverable safeguards.',
    steps: [[8, 'Budget approval and Dean\'s office permissions'], [6, 'Collect three quotations per vendor'], [4, 'Sign contracts (backup clause, ≤30% advance)'], [3, 'Confirm sponsor deliverables tracker'], [2, 'Loudspeaker / late-night permission'], [1, 'Gate passes and volunteer briefing'], [0, 'Sound check 4h before first act']],
    budgetLines: [['Sound & lighting', 185000], ['Catering', 225000], ['Decor', 85000], ['Printing', 32000], ['Photography', 25000]],
  },
  {
    name: 'Hackathon Playbook', type: 'hackathon', leadTimeWeeks: 6,
    description: 'Based on HackNova 2026. Bandwidth and food-order lead times included.',
    steps: [[6, 'Sponsor outreach and prize pool'], [4, 'Problem statements and judging rubric'], [3, 'Dedicated bandwidth request to IT'], [2, 'Mentor roster'], [0, 'Food orders confirmed 48h before']],
    budgetLines: [['Food', 50000], ['Prizes', 50000], ['AV', 22000]],
  },
];
