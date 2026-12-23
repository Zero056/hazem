/**
 * Central content source for the portfolio.
 * Personal details, projects and enterprise systems live here — never inline
 * them in components.
 *
 * All personal details, links and project data live here.
 */

export const site = {
  name: 'Hazem Sharaf',
  title: 'Frappe & ERPNext Developer',
  secondaryTitle: 'Python Backend Engineer · Enterprise Application Developer',
  brandStatement:
    "I build ERPNext systems for companies that are tired of spreadsheets and copy-paste. Click any sentence on this page and Zer0 will read it to you.",
  positioning:
    "I work with ERPNext and Frappe every day. Most of what I build is real company work: invoicing, payments, sales commissions, reports, and the custom pieces a business needs when the standard setup doesn't fit.",
  heroHeadline: ["I build", "ERP systems", "that work."],
  heroRoles: [
    'Frappe & ERPNext Developer',
    'Python Backend Engineer',
    'Enterprise Solutions Architect',
  ],
  email: 'hazemsharaf56@gmail.com',
  phones: [
    { label: 'Egypt', value: '+20 100 353 2770', href: 'tel:+201003532770' },
    { label: 'Saudi Arabia', value: '+966 56 708 6187', href: 'tel:+966567086187' },
  ],
  github: 'https://github.com/Zero056',
  githubHandle: 'Zero056',
  linkedin: 'https://www.linkedin.com/in/hazem-sharaf-221b2b210',
  location: 'Remote · Worldwide',
  nav: [
    { id: 'home', label: 'Home' },
    { id: 'story', label: 'Intro' },
    { id: 'about', label: 'About' },
    { id: 'skills', label: 'Skills' },
    { id: 'systems', label: 'Systems' },
    { id: 'projects', label: 'Projects' },
    { id: 'approach', label: 'Approach' },
    { id: 'contact', label: 'Contact' },
  ],
}

export type NavItem = { id: string; label: string }

/* ------------------------------------------------------------------ */
/* About                                                               */
/* ------------------------------------------------------------------ */

export const about = {
  eyebrow: 'About',
  headline: ['Beyond Writing Code.', "I build", 'Solutions.'],
  intro:
    "I build business apps on Frappe and ERPNext. Someone tells me how their company actually runs, and I turn that into software people use every day.",
  philosophy:
    "I start by asking how the work really happens. Who creates the invoice, who approves it, what happens when a payment comes in late. Once I understand that, the code is the easy part.",
  specialties:
    "Most days I'm writing Python on the backend, customising ERPNext forms, connecting it to other systems, or building a report someone has been asking for for months.",
  approach:
    "I treat every project as a business problem first and a coding problem second. It has to be fast, easy to use, and easy for the next developer to pick up.",
  principles: [
    {
      title: 'Business first',
      text: "The way the company works decides the design, not the other way around.",
    },
    {
      title: 'Systems thinking',
      text: "Documents, statuses and what they trigger get planned together, so nobody gets surprised later.",
    },
    {
      title: 'Built to evolve',
      text: "Clear code and clear rules, so whoever comes after me can build on it.",
    },
  ],
  layers: [
    {
      label: 'Business',
      meta: 'Requirements · Workflows · Rules',
      detail: 'What the operation needs to happen, and what must never happen.',
    },
    {
      label: 'Architecture',
      meta: 'DocTypes · Controllers · APIs',
      detail: 'The data model and boundaries that make the workflow reliable.',
    },
    {
      label: 'Automation',
      meta: 'Events · Jobs · Reports',
      detail: "The code that removes manual steps and shows the real numbers.",
    },
  ],
}

/* ------------------------------------------------------------------ */
/* Skills                                                              */
/* ------------------------------------------------------------------ */

export type SkillGroup = {
  id: string
  index: string
  name: string
  icon: 'backend' | 'erp' | 'frontend' | 'database' | 'tools'
  blurb: string
  items: { name: string; description: string }[]
}

export const skillGroups: SkillGroup[] = [
  {
    id: 'backend',
    index: '01',
    name: 'Backend Engineering',
    icon: 'backend',
    blurb: 'Server-side logic that holds a business process together.',
    items: [
      {
        name: 'Python',
        description: 'Business logic, controllers, background jobs and automation.',
      },
      {
        name: 'REST APIs',
        description: 'Designing and consuming reliable service interfaces.',
      },
    ],
  },
  {
    id: 'erp',
    index: '02',
    name: 'ERP Development',
    icon: 'erp',
    blurb: "Custom apps built on top of ERPNext.",
    items: [
      {
        name: 'Frappe Framework',
        description: 'Modular applications, DocTypes, hooks and framework customisation.',
      },
      {
        name: 'ERPNext',
        description: 'Sales, accounting and operational workflows extended end to end.',
      },
    ],
  },
  {
    id: 'frontend',
    index: '03',
    name: 'Frontend & Mobile',
    icon: 'frontend',
    blurb: 'Interfaces that make complex forms feel obvious.',
    items: [
      {
        name: 'JavaScript',
        description: 'Client scripts, form behaviour and interactive workflows.',
      },
      {
        name: 'TypeScript & React',
        description: 'Typed web interfaces, like this site.',
      },
      {
        name: 'Flutter & Capacitor',
        description: 'Android apps that work offline.',
      },
    ],
  },
  {
    id: 'database',
    index: '04',
    name: 'Databases',
    icon: 'database',
    blurb: "Tables and queries designed so the reports come out right.",
    items: [
      {
        name: 'MariaDB',
        description: 'Schema design, joins and performance-aware queries.',
      },
      {
        name: 'SQL',
        description: 'Cross-DocType reporting and operational data analysis.',
      },
    ],
  },
  {
    id: 'tools',
    index: '05',
    name: 'Integrations & Tools',
    icon: 'tools',
    blurb: 'The environment around the application.',
    items: [
      { name: 'Git', description: 'Version control and collaborative workflows.' },
      { name: 'Linux', description: 'Server environments and deployment operations.' },
      { name: 'Bench CLI', description: 'Frappe and ERPNext site and app lifecycle.' },
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Enterprise systems                                                  */
/* ------------------------------------------------------------------ */

export type SystemKind = string

export type EnterpriseSystem = {
  id: string
  index: string
  title: string
  shortTitle: string
  kind: SystemKind
  summary: string
  workflow: string[]
  capabilities: string[]
  stack: string[]
  rules?: string[]
  scenarios?: string[]
  reports?: string[]
}

/**
 * ── ADD A NEW ENTERPRISE SYSTEM ──────────────────────────────────────
 * Copy an existing object, give it a unique `id` and the next `index`,
 * then update `workflow` with the real stages. The section, tabs and
 * animated workflow chain are generated automatically from this array.
 */
export const enterpriseSystems: EnterpriseSystem[] = [
  {
    id: 'zatca-einvoicing',
    index: '01',
    title: 'ZATCA E-Invoicing Integration',
    shortTitle: 'ZATCA E-Invoicing',
    kind: 'Integration',
    summary:
      "Connects ERPNext invoices to Saudi Arabia’s ZATCA e-invoicing platform. It builds the UBL XML, signs and stamps each invoice, adds the QR code, and handles the clearance and reporting responses.",
    workflow: [
      'Sales Invoice',
      'UBL 2.1 XML',
      'Cryptographic Stamp & QR',
      'ZATCA API',
      'Status & Archive',
    ],
    capabilities: [
      'ZATCA Phase 2 integration',
      'UBL 2.1 XML generation',
      'Invoice UUID and hash handling',
      'Cryptographic stamping and CSID onboarding',
      'QR code generation',
      'Clearance and reporting API calls',
      'Response validation and status synchronisation',
      'Bilingual Arabic and English invoices',
      'Rejection handling and retry logic',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'REST APIs', 'XML', 'ZATCA APIs'],
    rules: [
      'Standard and simplified invoices follow different submission flows.',
      'Every invoice must be cleared or reported within the ZATCA window.',
      'Platform responses are stored locally for audit and reconciliation.',
    ],
  },
  {
    id: 'e-invoice-platform',
    index: '02',
    title: 'E-Invoice Platform Integration',
    shortTitle: 'E-Invoice Integration',
    kind: 'Integration',
    summary:
      'A connector that prepares, signs and submits ERPNext sales documents to a tax-authority e-invoicing API, then keeps the local invoice state in sync with every response.',
    workflow: [
      'Sales Invoice',
      'Document Validation',
      'Signed Payload',
      'Tax Authority API',
      'Status Synchronisation',
    ],
    capabilities: [
      'Invoice payload mapping',
      'Digital signature and stamping',
      'Tax authority API submission',
      'Submission and response validation',
      'Status synchronisation',
      'Arabic and English document output',
      'Submission audit trail',
      'Rejection and retry handling',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'REST APIs', 'XML / JSON'],
    rules: [
      'Only validated invoices are transmitted.',
      'Every platform response is kept for audit.',
    ],
  },
  {
    id: 'shopify-integration',
    index: '03',
    title: 'Shopify API Integration',
    shortTitle: 'Shopify Integration',
    kind: 'Integration',
    summary:
      "Keeps Shopify and ERPNext in sync in both directions: customers, orders, products and stock. The store and the ERP finally show the same numbers.",
    workflow: [
      'Shopify Store',
      'Webhook / Admin API',
      'Customer & Order Mapping',
      'ERPNext Sales Order',
      'Inventory Sync',
    ],
    capabilities: [
      'Shopify Admin API integration',
      'Webhook handling',
      'Customer synchronisation',
      'Order and line-item mapping',
      'Product and variant mapping',
      'Inventory and stock synchronisation',
      'Sales Order creation in ERPNext',
      'Idempotent retries and reconciliation',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'REST APIs', 'Webhooks', 'Shopify API'],
  },
  {
    id: 'wordpress-integration',
    index: '04',
    title: 'WordPress API Integration',
    shortTitle: 'WordPress Integration',
    kind: 'Integration',
    summary:
      "Connects WordPress sites to ERPNext through the WordPress REST API, so leads, customers and content land in ERPNext without anyone typing them in again.",
    workflow: [
      'WordPress Site',
      'REST API / Webhooks',
      'Lead & Customer Mapping',
      'ERPNext Records',
      'Status Callback',
    ],
    capabilities: [
      'WordPress REST API integration',
      'Authenticated API requests',
      'Lead and form submission sync',
      'Customer record creation',
      'Content and catalogue synchronisation',
      'Webhook event handling',
      'Error logging and retries',
    ],
    stack: ['Python', 'Frappe', 'REST APIs', 'WordPress', 'MariaDB'],
  },
  {
    id: 'sales-commissions',
    index: '05',
    title: 'Sales Performance & Employee Commissions',
    shortTitle: 'Sales & Commissions',
    kind: 'Customisation',
    summary:
      "Tracks sales performance in ERPNext and turns it into employee commissions. Points are only paid out once the money has actually come in.",
    workflow: [
      'Sales Performance Target',
      'Employee Commission Log',
      'Employee Commissions Payment',
      'Journal Entry',
    ],
    capabilities: [
      'Sales performance targets',
      'Employee commission calculation',
      'Commission log tracking',
      'Commission payment processing',
      'Payment Entry validation',
      'Sales Invoice payment status validation',
      'Journal Entry integration',
      'Financial transaction controls',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'JavaScript', 'Accounting APIs'],
    rules: [
      'Commission points are processed according to payment status.',
      'The Payment Entry must be submitted before points are released.',
      'The Sales Invoice must satisfy the required full-payment condition.',
    ],
  },
  {
    id: 'portfolio-handover',
    index: '06',
    title: 'Sales Representative Portfolio Handover',
    shortTitle: 'Portfolio Handover',
    kind: 'Business system',
    summary:
      'A system for transferring customer portfolios between sales representatives without losing ownership, history or operational continuity.',
    workflow: [
      'Sales Representative Portfolio',
      'Handover Event',
      'Customer Reassignment',
      'Operational Continuity',
    ],
    capabilities: [
      'Sales representative portfolio management',
      'Customer reassignment',
      'Handover documentation',
      'Operational continuity',
      'Employee and customer relationship management',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'JavaScript'],
    scenarios: ['Terminal', 'Annual Leave', 'Transfer Customer'],
  },
  {
    id: 'vehicle-device-setup',
    index: '07',
    title: 'Vehicle & Device Setup Management',
    shortTitle: 'Vehicle & Device Setup',
    kind: 'Customisation',
    summary:
      'A customised ERPNext workflow that connects sales orders with the vehicle and device setup information operations depend on.',
    workflow: [
      'Sales Order',
      'Device Setup Lookup',
      'Vehicle Information',
      'License Plate Record',
      'Operational Workflow',
    ],
    capabilities: [
      'Sales Order-based device setup lookup',
      'Vehicle information retrieval',
      'License plate management',
      'Vehicle data integration',
      'Automated information retrieval for operations',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'JavaScript'],
  },
  {
    id: 'payment-reconciliation',
    index: '08',
    title: 'Payment Reconciliation & Cash Collection',
    shortTitle: 'Reconciliation & Cash',
    kind: 'Business system',
    summary:
      'A financial operations customisation for reconciling cash receipts and managing employee-related collection activity inside ERPNext.',
    workflow: [
      'Payment Entry',
      'Employee Collections',
      'Unreconciled Receipts',
      'Reconciliation Workflow',
      'Transaction Validation',
    ],
    capabilities: [
      'Payment Entry customisation',
      'Employee collection tracking',
      'Unreconciled cash receipt identification',
      'Employee reconciliation workflows',
      'Custom server-side methods',
      'Interactive List View actions',
      'Financial transaction validation',
    ],
    stack: ['Python', 'Frappe', 'ERPNext', 'JavaScript', 'MariaDB'],
  },
  {
    id: 'sales-reporting',
    index: '09',
    title: 'Custom Sales & Business Reporting',
    shortTitle: 'Sales & Business Reporting',
    kind: 'Reporting',
    summary:
      "Custom ERPNext reports that follow a transaction from start to finish, so the team stops working from generic views.",
    workflow: [
      'Business Transactions',
      'Cross-DocType Query',
      'Query Report',
      'Operational Analysis',
    ],
    capabilities: [
      'SQL-based reports',
      'Query Reports',
      'Cross-DocType data analysis',
      'Business-specific filtering',
      'Transaction lifecycle tracking',
      'Custom reporting logic',
    ],
    stack: ['Python', 'SQL', 'MariaDB', 'Frappe Query Reports'],
    reports: [
      'Sales Order Customer Item Report',
      'Quotation and Sales Order analysis',
      'Main Installation Order tracking',
      'Payment Entry tracking',
      'Employee-related sales operations',
    ],
  },
  {
    id: 'payment-customer-workflow',
    index: '10',
    title: 'Payment & Customer Workflow Customisation',
    shortTitle: 'Payment & Customer',
    kind: 'Customisation',
    summary:
      'Standard ERPNext transactions extended to support company-specific financial operations, customer ownership and bilingual documents.',
    workflow: [
      'Payment Entry',
      'Customer & Account Manager',
      'Custom Transaction Fields',
      'Validation Layer',
      'Bilingual Print Format',
    ],
    capabilities: [
      'Payment Entry customisation',
      'Customer information retrieval',
      'Employee account manager relationships',
      'Custom transaction fields',
      'Client-side validation',
      'Server-side data access',
      'Custom Print Formats',
      'Bilingual and Arabic RTL documents',
    ],
    stack: ['Python', 'JavaScript', 'Frappe', 'ERPNext', 'Jinja', 'SQL'],
  },
]

/* ------------------------------------------------------------------ */
/* Frappe engineering                                                  */
/* ------------------------------------------------------------------ */

export type FrappePillar = {
  id: string
  title: string
  icon: 'backend' | 'frontend' | 'erp' | 'advanced'
  summary: string
  items: string[]
}

export const frappePillars: FrappePillar[] = [
  {
    id: 'backend',
    title: 'Backend Engineering',
    icon: 'backend',
    summary: 'The Python layer where business rules live.',
    items: [
      'Custom DocTypes',
      'Document Events',
      'Controller development',
      'Python business logic',
      'Whitelisted methods',
      'Server-side validations',
      'Background processing',
      'Database queries',
      'API integrations',
    ],
  },
  {
    id: 'frontend',
    title: 'Frontend Engineering',
    icon: 'frontend',
    summary: 'Form behaviour that guides the operator.',
    items: [
      'Client Scripts',
      'Form Events',
      'List View customisation',
      'Custom buttons and actions',
      'Dynamic fields',
      'JavaScript API calls',
      'Interactive workflows',
    ],
  },
  {
    id: 'erpnext',
    title: 'ERPNext Customisation',
    icon: 'erp',
    summary: 'Standard documents extended, never broken.',
    items: [
      'Sales Invoice',
      'Sales Order',
      'Quotation',
      'Payment Entry',
      'Customer',
      'Purchase Invoice',
      'Employee',
      'Journal Entry',
      'HRMS workflows',
    ],
  },
  {
    id: 'advanced',
    title: 'Advanced Customisation',
    icon: 'advanced',
    summary: 'Documents, permissions and reporting at the edges.',
    items: [
      'Custom Print Formats',
      'Jinja templates',
      'Arabic RTL layouts',
      'Bilingual documents',
      'Query Reports',
      'Workflow automation',
      'Custom permissions and data access',
    ],
  },
]

/* ------------------------------------------------------------------ */
/* Product development                                                 */
/* ------------------------------------------------------------------ */

export type Product = {
  id: string
  index: string
  /** 'erp' = Frappe / ERPNext apps, 'apps' = mobile and web apps beyond ERP. */
  group: 'erp' | 'apps'
  title: string
  kind: string
  status: string
  statusTone: 'active' | 'concept' | 'research'
  description: string
  stack: string[]
  repo: string | null
  /** One of the built-in generated visuals, or omit when using `image`. */
  visual: 'modular' | 'ticket' | 'fleet' | 'ocr' | 'copilot' | 'LogisticsCopilot' | 'radar' | 'ascend'
  /** Optional real screenshot: file placed in `public/`, e.g. 'projects/app.png'. */
  image?: string | null
  /** Optional demo recording in `public/`, e.g. 'projects/video/app.mp4'. */
  video?: string
  /** How the screenshot is framed on an app card. Defaults to 'phone'. */
  frame?: 'phone' | 'browser'
  /** The app's own colour, used to tint its card. */
  accent?: string
  /** Renders the large featured card. Only one project should set this. */
  featured?: boolean
}

/**
 * ── ADD A NEW PROJECT ────────────────────────────────────────────────
 * 1. Copy the template below to the end of the `products` array.
 * 2. Give it a unique `id` and the next `index` ('17', '18', …).
 * 3. `visual` must be one of: modular | ticket | fleet | ocr | copilot | radar | ascend
 * 4. Optional real screenshot: put the file in `public/projects/` and add
 *    `image: 'projects/my-screenshot.webp'` (phone shots: 520 × 780).
 * 5. Add `featured: true` to exactly one project (the large card).
 * 6. `statusTone` must be: active | concept | research
 *
 * Template — copy everything between the markers:
 *
 *   // ── copy ──
 *   {
 *     id: 'my-new-project',
 *     index: '17',
 *     group: 'apps', // or 'erp'
 *     title: 'My New Project',
 *     kind: 'Frappe Application',
 *     status: 'Under development',
 *     statusTone: 'active',
 *     description: 'One or two sentences describing the project honestly.',
 *     stack: ['Frappe', 'Python', 'MariaDB'],
 *     repo: null,
 *     visual: 'modular',
 *   },
 *   // ── end ──
 */
export const products: Product[] = [
  {
    id: 'zero-touch',
    index: '01',
    group: 'erp',
    title: 'Zero Touch',
    kind: 'Frappe / ERPNext app',
    status: 'Under development',
    statusTone: 'active',
    description:
      'Turns uploaded documents (PDFs, scans, images, audio) into ERPNext draft documents. It reads Arabic and English, matches fields and links to your records, and lets a person review everything before anything is created. It never submits on its own.',
    stack: ['Frappe v15', 'Python', 'OCR (Tesseract)', 'faster-whisper', 'MariaDB'],
    repo: 'https://github.com/Zero056/Zero-Touch',
    video: 'projects/video/zero-touch.mp4',
    visual: 'ocr',
    featured: true,
  },
  {
    id: 'support-hub',
    index: '02',
    group: 'erp',
    title: 'Support Hub',
    kind: 'Frappe app',
    status: 'Under development',
    statusTone: 'active',
    description:
      'A customer support platform: tickets, messages, calls, teams and agent skills, hold reasons and an audit trail, with a tenant registry so one hub can serve many customers.',
    stack: ['Frappe v15', 'Python', 'REST APIs', 'MariaDB'],
    repo: 'https://github.com/Zero056/support_hub',
    video: 'projects/video/support-hub.mp4',
    visual: 'ticket',
  },
  {
    id: 'customer-portal',
    index: '03',
    group: 'erp',
    title: 'Customer Portal',
    kind: 'Frappe app',
    status: 'Under development',
    statusTone: 'active',
    description:
      "The customer-facing side of Support Hub. It installs on the customer's own Frappe server as a thin portal and talks to Support Hub through signed HMAC requests, so no support data or vendor logic lives on their server.",
    stack: ['Frappe v15', 'Python', 'JavaScript', 'HMAC-signed API'],
    repo: 'https://github.com/Zero056/customer_portal',
    video: 'projects/video/customer-portal.mp4',
    visual: 'modular',
  },
  {
    id: 'business-radar',
    index: '04',
    group: 'erp',
    title: 'Business Radar',
    kind: 'Frappe / ERPNext app',
    status: 'Phase 1 in progress',
    statusTone: 'active',
    description:
      'Monitors an ERPNext site for operational and financial risks, explains each alert with evidence, and proposes actions for a person to approve. ERPNext stays the source of truth, every query respects permissions, and AI is optional.',
    stack: ['Frappe v15', 'ERPNext v15', 'Python', 'MariaDB'],
    repo: 'https://github.com/Zero056/business_radar',
    video: 'projects/video/business-radar.mp4',
    visual: 'radar',
  },
  /* ---- Apps beyond ERP ---- */
  {
    id: 'ascend',
    index: '05',
    group: 'apps',
    title: 'Ascend',
    kind: "Mobile app + Frappe backend",
    status: "Under development",
    statusTone: 'active',
    description:
      "A personal growth system that connects a five-year vision to today's work. It plans up to three results that fit your free time, tracks what you really did, and works fully offline. An optional Frappe server adds sync and an AI mentor.",
    stack: ['React Native', 'Expo', 'TypeScript', 'SQLite', 'Frappe'],
    repo: null,
    accent: '#E0337F',
    video: 'projects/video/ascend.mp4',
    visual: 'ascend',
  },
  {
    id: 'tirehub',
    index: '06',
    group: 'apps',
    title: 'TireHub',
    kind: "Two mobile apps on ERPNext",
    status: "Version 1.1",
    statusTone: 'active',
    description:
      "A pair of Flutter apps for ordering tires. Customers find their size, order, pay and follow the delivery. Drivers get their tasks, then record photos, a signature and the cash collected. Both run on an ERPNext backend.",
    stack: ['Flutter', 'Riverpod', 'Firebase Messaging', 'ERPNext API'],
    repo: 'https://github.com/Zero056/tirehub_driver',
    accent: '#FFC629',
    video: 'projects/video/tirehub.mp4',
    visual: 'fleet',
  },
  {
    id: 'speakup',
    index: '07',
    group: 'apps',
    title: 'SpeakUp',
    kind: "Language learning app",
    status: "Version 1.1",
    statusTone: 'active',
    description:
      "Speaking practice for Arabic speakers learning English, Spanish, Dutch or Turkish. You say the sentence, and the app shows which words were understood. It has role plays, a four-week course and a spoken final exam.",
    stack: ['JavaScript', 'Capacitor', 'Speech recognition', 'Android'],
    repo: null,
    accent: '#2540DB',
    visual: 'modular',
    image: 'projects/speakup.webp',
    video: 'projects/video/speakup.mp4',
  },
  {
    id: 'pmp-path',
    index: '08',
    group: 'apps',
    title: 'PMP Path',
    kind: "Exam study app",
    status: "Working app",
    statusTone: 'active',
    description:
      "An Arabic-first study app for the PMP exam that switches to English with one tap. It has lessons for all 26 official tasks, 164 original questions, timed mock exams and 17 interactive labs, all offline.",
    stack: ['JavaScript', 'Capacitor', 'Android'],
    repo: null,
    accent: '#FFC933',
    visual: 'modular',
    image: 'projects/pmp-path.webp',
    video: 'projects/video/pmp-path.mp4',
  },
  {
    id: 'carcare',
    index: '09',
    group: 'apps',
    title: 'CarCare',
    kind: "Car maintenance app",
    status: "Version 1.0",
    statusTone: 'active',
    description:
      "Reminds you about oil, tires, insurance and license before they are due. It learns how far you drive each day and estimates the date, and it keeps the full service history and its cost on your phone.",
    stack: ['TypeScript', 'Vite', 'Capacitor', 'Android'],
    repo: null,
    accent: '#7DB8EA',
    visual: 'modular',
    image: 'projects/carcare.webp',
    video: 'projects/video/carcare.mp4',
  },
  {
    id: 'clipforge',
    index: '10',
    group: 'apps',
    title: 'ClipForge',
    kind: "Browser video editor",
    status: "Working app",
    statusTone: 'active',
    description:
      "A video editor that runs in the browser and is served by Frappe. Trim and split on a timeline, add transitions, animated text and music, apply one effect to many photos at once, and export up to 1080p.",
    stack: ['JavaScript', 'Frappe', 'Python', 'Claude API'],
    repo: null,
    accent: '#FF4F5E',
    visual: 'modular',
    image: 'projects/clipforge.webp',
    video: 'projects/video/clipforge.mp4',
    frame: 'browser',
  },
  {
    id: 'freelancepilot',
    index: '11',
    group: 'apps',
    title: 'FreelancePilot',
    kind: "Freelance business app",
    status: "Working app",
    statusTone: 'active',
    description:
      "Clients, projects, time, invoices and expenses for freelancers, without an account or a server. Tracked time turns into invoice lines, with part payments, overdue status and PDF output.",
    stack: ['JavaScript', 'Java', 'Capacitor', 'Android'],
    repo: null,
    accent: '#F0B429',
    visual: 'modular',
    image: 'projects/freelancepilot.webp',
    video: 'projects/video/freelancepilot.mp4',
  },
  {
    id: 'freelance-log',
    index: '12',
    group: 'apps',
    title: 'Freelance Log',
    kind: "Time tracking app",
    status: "Version 1.0",
    statusTone: 'active',
    description:
      "A simple timer for freelance tasks and subtasks. It builds a daily timesheet, shares it as a file for Excel, and prices finished work at the hourly rate. Time that was billed is locked, so it is never billed twice.",
    stack: ['TypeScript', 'Vite', 'Capacitor', 'Android'],
    repo: null,
    accent: '#1B8A66',
    visual: 'modular',
    image: 'projects/freelance-log.webp',
    video: 'projects/video/freelance-log.mp4',
  },
  {
    id: 'my-plan',
    index: '13',
    group: 'apps',
    title: 'MyPlan',
    kind: "Meal and budget planner",
    status: "Version 1.1",
    statusTone: 'active',
    description:
      "Plans the week’s meals, then builds the shopping list and checks it against your budget. It also turns plain Arabic notes, such as a call tomorrow at five, into tasks with reminders.",
    stack: ['JavaScript', 'Capacitor', 'Android'],
    repo: null,
    accent: '#8A4FB0',
    visual: 'modular',
    image: 'projects/my-plan.webp',
    video: 'projects/video/my-plan.mp4',
  },
  {
    id: 'dolaby',
    index: '14',
    group: 'apps',
    title: 'Dolaby',
    kind: "Personal stylist app",
    status: "Version 1.1",
    statusTone: 'active',
    description:
      "Photograph your clothes, and the app reads their colors and suggests outfits that match the occasion and the weather. It also reminds you when everyday items need replacing. Photos never leave the phone.",
    stack: ['Flutter', 'Dart', 'Android'],
    repo: null,
    accent: '#5B8DEF',
    visual: 'modular',
    image: 'projects/dolaby.webp',
    video: 'projects/video/dolaby.mp4',
  },
  {
    id: 'pocket-budget',
    index: '15',
    group: 'apps',
    title: 'Pocket Budget',
    kind: "Budget app",
    status: "Working app",
    statusTone: 'active',
    description:
      "Shows what is left to spend this month and how much that is per day. A share of your income goes to each savings goal automatically, and every category can have its own limit.",
    stack: ['JavaScript', 'Capacitor', 'Android'],
    repo: null,
    accent: '#14B8A6',
    visual: 'modular',
    image: 'projects/pocket-budget.webp',
    video: 'projects/video/pocket-budget.mp4',
  },
  {
    id: 'life-manager',
    index: '16',
    group: 'apps',
    title: 'Life Manager',
    kind: "Single-file web app",
    status: "Working app",
    statusTone: 'active',
    description:
      "Money, tasks, habits and courses in a single HTML file, with nothing to install. It handles accounts in Egyptian pounds, Saudi riyals and US dollars, with transfers between them.",
    stack: ['JavaScript', 'HTML', 'CSS'],
    repo: null,
    accent: '#6D7BFF',
    visual: 'modular',
    image: 'projects/life-manager.webp',
    video: 'projects/video/life-manager.mp4',
  },
]

/* ------------------------------------------------------------------ */
/* Process                                                             */
/* ------------------------------------------------------------------ */

export const processSteps = [
  {
    step: '01',
    title: 'Understand',
    text: "I learn how the business really works, not just what the process document says.",
    detail: 'Requirements · Process mapping · Constraints',
  },
  {
    step: '02',
    title: 'Architect',
    text: "I plan the data model, document statuses, permissions, and where one system ends and the next one begins.",
    detail: 'DocTypes · Data model · Permissions',
  },
  {
    step: '03',
    title: 'Engineer',
    text: "I write the backend logic and the screens, with strict checks wherever a mistake would cost money.",
    detail: 'Python · Client scripts · Validation',
  },
  {
    step: '04',
    title: 'Integrate',
    text: "I connect the systems and APIs so data moves once, correctly, in the right direction.",
    detail: 'APIs · Accounting · Third-party systems',
  },
  {
    step: '05',
    title: 'Deliver',
    text: "I test it, fix what needs fixing, and hand it over with reports and documentation so the team can run it without calling me.",
    detail: 'Testing · Reports · Handover',
  },
]

/* ------------------------------------------------------------------ */
/* Voice tour — the lightning narrator                                 */
/* ------------------------------------------------------------------ */

export type VoiceSegment = {
  /** Section id to scroll to while this line plays. */
  section: string
  /** Short label shown in the caption panel. */
  label: string
  /** Caption, and the script the browser voice reads if no `audio` is set. */
  text: string
  /**
   * Optional recording of your own voice, placed in `public/voice/`,
   * e.g. 'voice/01-home.mp3'. When set, it plays instead of the browser voice.
   */
  audio?: string
}

const lowerFirst = (value: string) => value.charAt(0).toLowerCase() + value.slice(1)
const listOf = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`

/**
 * ── THE VOICE TOUR ───────────────────────────────────────────────────
 * The lightning narrator reads these lines in order, scrolling to each
 * section with live captions. The text is composed from the descriptions
 * above, so editing your content updates what the lightning says.
 * To use your own voice, record each line into `public/voice/` and set `audio`.
 */
export const voiceTour = {
  /** Browser voices to try first (by name fragment), in order. Natural/online voices are preferred automatically. */
  lang: 'en-US',
  preferredVoices: ['Andrew', 'Guy', 'Christopher', 'Brian', 'Google UK English Male', 'Daniel', 'Google US English'],
  rate: 0.98,
  pitch: 0.92,
  segments: [
    {
      section: 'projects',
      label: 'My work',
      text: `Here's what I'm building on Frappe: ${listOf(products.filter((p) => p.group === 'erp').map((p) => p.title))}. ${
        products.find((p) => p.featured)?.title ?? products[0].title
      } is ${lowerFirst((products.find((p) => p.featured) ?? products[0]).description)} Beyond ERP, I also build mobile and web apps: ${listOf(products.filter((p) => p.group === 'apps').map((p) => p.title))}. Click any project and I'll tell you about it.`,
    },
    {
      section: 'systems',
      label: 'Systems',
      text: `Enterprise systems I've built include ${listOf(enterpriseSystems.map((s) => s.shortTitle))}.`,
    },
    {
      section: 'about',
      label: about.eyebrow,
      text: `${about.intro} ${about.philosophy}`,
    },
    {
      section: 'skills',
      label: 'Skills',
      text: skillGroups
        .map((group) => `${group.name}: ${listOf(group.items.map((item) => item.name))}.`)
        .join(' '),
    },
    {
      section: 'approach',
      label: 'Approach',
      text: `My approach: ${listOf(processSteps.slice(0, 5).map((s) => s.title))}. ${about.approach}`,
    },
    {
      section: 'contact',
      label: 'Contact',
      text: "Got something complicated you want built? Send me a message and let's talk it through.",
    },
  ] as VoiceSegment[],
}

/* ------------------------------------------------------------------ */
/* Intro story — the pinned, scroll-driven introduction                */
/* ------------------------------------------------------------------ */

export type StoryChapter = {
  id: string
  /** Small label above the title and on the progress rail. */
  kicker: string
  /** Huge outlined word drifting behind the chapter. */
  ghost: string
  title: string
  body: string
  /** What the lightning says. Defaults to `title` + `body`. */
  voice?: string
  stats?: { value: number; suffix?: string; label: string }[]
  cta?: boolean
}

/**
 * ── THE INTRO STORY ──────────────────────────────────────────────────
 * One chapter per screen of scrolling. The lightning narrates each chapter
 * as it arrives. Text is drawn from the content above.
 */
export const introStory: StoryChapter[] = [
  {
    id: 'hello',
    kicker: 'Hello',
    ghost: 'HELLO',
    title: `I'm ${site.name}.`,
    body: site.positioning,
    voice: `Hi, I'm ${site.name}. ${site.positioning}`,
  },
  {
    id: 'craft',
    kicker: 'What I do',
    ghost: 'SYSTEMS',
    title: 'I turn workflows into systems.',
    body: `${about.intro} ${about.specialties}`,
  },
  {
    id: 'mindset',
    kicker: 'How I think',
    ghost: 'LOGIC',
    title: 'Business first. Then code.',
    body: about.philosophy,
  },
  {
    id: 'work',
    kicker: 'My work',
    ghost: 'WORK',
    title: "Real systems for real companies.",
    body: `I've shipped ${listOf(enterpriseSystems.slice(0, 4).map((s) => s.shortTitle))}, and more, while building ${listOf(
      products.filter((p) => p.featured).map((p) => p.title),
    )}.`,
    stats: [
      { value: enterpriseSystems.length, label: 'Enterprise systems' },
      { value: products.length, label: 'Apps of my own' },
      { value: skillGroups.reduce((n, g) => n + g.items.length, 0), label: 'Core technologies' },
    ],
  },
  {
    id: 'spark',
    kicker: "Let's build",
    ghost: 'SPARK',
    title: 'Now let me show you my work.',
    body: "Got something complicated you want built? Send me a message and let's talk it through.",
    cta: true,
  },
]

/* ------------------------------------------------------------------ */
/* Interface text (buttons, labels, headings written in components)    */
/* ------------------------------------------------------------------ */

export const ui = {
  dir: 'ltr' as 'ltr' | 'rtl',
  langName: 'English',
  switchTo: 'العربية',
  hero: {
    badge: "ERPNext & Frappe developer",
    explore: 'Explore my work',
    connect: "Let's connect",
    stats: ['Business systems', 'Financial workflows', 'Automation'],
    scrollCue: 'Scroll to meet me',
    scrollAria: 'Scroll to my introduction',
  },
  about: {
    label: 'About',
    howIWork: 'how i work',
    flow: 'Requirement → structure → automation',
    moreGithub: 'More on GitHub',
    layer: 'layer',
  },
  skills: {
    label: 'Capabilities',
    title: ['A stack built for', 'business systems.'],
    description: "This isn't a list of languages. These are the tools I actually use to build and run ERP systems.",
    toolkit: 'Daily toolkit',
  },
  systems: {
    label: 'Enterprise Systems',
    title: ['Enterprise systems &', 'business solutions.'],
    description:
      "This is most of my work: ERPNext systems built around how companies really operate, from finance and commissions to handovers, reconciliation and reporting.",
    tablist: 'Enterprise systems',
    workflow: 'Workflow',
    capabilities: 'Capabilities',
    rules: 'Business rules',
    scenarios: 'Handover scenarios',
    reports: 'Report examples',
    scope: 'Scope',
    scopeText: "Real ERPNext systems, custom modules and reports. No demo projects.",
  },
  frappe: {
    label: 'Framework Engineering',
    title: ['Inside the', 'framework.'],
    description: "I like Frappe because it gets out of my way. These are the layers I work in every day.",
    layers: [
      ['Client layer', 'Client Scripts · Form Events'],
      ['Application layer', 'DocTypes · Controllers · Hooks'],
      ['Data layer', 'MariaDB · SQL · Query Reports'],
    ],
  },
  projects: {
    label: 'Product Development',
    title: ['Products &', 'apps I build.'],
    description:
      "My own products: Frappe apps for business, and mobile and web apps for everyday life. They are separate from the client systems above.",
    note: "Each project shows its real status. The app screenshots come from the apps themselves, filled with sample data.",
    stack: 'Stack',
    viewRepo: 'View repository',
    watchDemo: 'Watch demo',
    closeDemo: 'Close',
    private: 'Private repository',
    groups: {
      erp: ['Frappe & ERPNext', 'Business apps'],
      apps: ['Beyond ERP', 'Mobile & web apps'],
    },
  },
  process: {
    label: 'Approach',
    title: ["From a messy process to", "a system that works."],
    description: "The steps I follow to get from a messy process to a system a team can trust.",
    principle: 'Principle',
    quote: "“A good system makes the rules obvious and makes them hard to break.”",
  },
  contact: {
    label: 'Contact',
    title: ['Have something', 'complex', 'to build?'],
    body: "Send me a message and let's talk it through.",
    start: 'Start a conversation',
    directLines: 'Direct lines',
    email: 'Email',
    linkedinValue: 'Connect professionally',
  },
  footer: {
    tagline: "ERPNext systems, financial workflows and automation.",
    backToTop: 'Back to top',
    builtWith: 'Built with React · TypeScript · Motion',
  },
  nav: {
    talk: "Let's talk",
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    home: 'Hazem Sharaf — back to top',
  },
  story: {
    scroll: 'Scroll to charge',
    charged: 'Fully charged',
    play: 'Play my intro',
    pause: 'Pause',
    seeWork: 'See my work',
    talk: "Let's talk",
    soundOn: 'Turn on lightning sounds',
    soundOff: 'Mute lightning sounds',
    chapterAria: 'Go to chapter',
  },
  buddy: {
    hi: "Hi, I'm Zer0!",
    invite: "I'm the guide of Hazem's portfolio. He's an ERPNext developer who builds more than ERP. Click me and I'll show you around his work.",
    invite2: "Or click any text and I'll read it out loud.",
    pauseAria: "Pause Zer0",
    playAria: "Let Zer0 introduce Hazem",
    noVoice: "Your browser has no English voice installed, so I'll talk in captions. Try Microsoft Edge or Chrome to hear me.",
  },
  zer0: {
    label: 'Meet Zer0',
    title: ['This is', 'Zer0.'],
    body: [
      "Zer0 is the guide of this portfolio, named after Hazem's nickname, Zero.",
      'It is a lightning-yellow Z and a golden 0 locked together: the Z cuts through the 0, and the top of the 0 is its head.',
      'Its hair is lightning, it wears white gloves and sneakers, and electricity crackles around it all the time. Its mouth moves with every word it says.',
      'It reads the site out loud, shows how it feels, and follows you around. Click it any time.',
    ],
    traits: ['A Z and a 0, locked together', 'Lightning hair', 'Talks and lip-syncs', 'Speaks English and Arabic'],
    cta: 'Let Zer0 show you around',
  },
  gate: {
    question: 'How would you like to meet me?',
    intro: 'Start the intro',
    introSub: "Zer0, the guide of this site, tells you my story with voice and sound.",
    explore: 'Explore on my own',
    exploreSub: "Scroll around. Click any text and Zer0 will read it to you.",
    back: 'Change language',
    great: 'Great choice!',
    enjoy: "Have fun. I'm Zer0, click me whenever you want to hear more.",
  },
}

export type SiteContent = typeof site
export type AboutContent = typeof about
export type UiContent = typeof ui
export type VoiceTourContent = typeof voiceTour
