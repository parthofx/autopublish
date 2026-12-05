import fs from 'node:fs';
import path from 'node:path';
import type {
  AdPlacement,
  AnalyticsEvent,
  Article,
  AutomationLog,
  Category,
  SiteSettings,
  Tag,
  User,
} from '../src/shared/types';

export interface StoredUser extends User {
  passwordHash: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  categories: Category[];
  tags: Tag[];
  articles: Article[];
  automationLogs: AutomationLog[];
  analytics: AnalyticsEvent[];
  adPlacements: AdPlacement[];
  settings: SiteSettings;
  counters: {
    user: number;
    category: number;
    tag: number;
    article: number;
    log: number;
    analytics: number;
    ad: number;
  };
}

const STORAGE_DIR = path.resolve(process.cwd(), 'storage');
const DB_FILE = path.join(STORAGE_DIR, 'db.json');

function createInitialData(): DatabaseSchema {
  const now = new Date().toISOString();

  return {
    users: [],
    categories: [
      {
        id: 1,
        name: 'Energy & Infrastructure',
        slug: 'energy-infrastructure',
        description: 'Grid modernization, clean energy storage, and power engineering.',
      },
      {
        id: 2,
        name: 'Science & Computing',
        slug: 'science-computing',
        description: 'Oceanography, optical physics, and reproducible systems engineering.',
      },
      {
        id: 3,
        name: 'Architecture & Cities',
        slug: 'architecture-cities',
        description: 'Civic design, mass timber construction, and urban resilience.',
      },
      {
        id: 4,
        name: 'Editorial Workflows',
        slug: 'editorial-workflows',
        description: 'Publishing automation, search standards, and newsroom operations.',
      },
    ],
    tags: [
      { id: 1, name: 'Grid Engineering', slug: 'grid-engineering' },
      { id: 2, name: 'Ocean Telemetry', slug: 'ocean-telemetry' },
      { id: 3, name: 'Mass Timber', slug: 'mass-timber' },
      { id: 4, name: 'Optical Physics', slug: 'optical-physics' },
      { id: 5, name: 'SEO Standards', slug: 'seo-standards' },
    ],
    articles: [
      {
        id: 1,
        authorName: 'Editorial Desk',
        categoryId: 1,
        categoryName: 'Energy & Infrastructure',
        categorySlug: 'energy-infrastructure',
        title: 'How Grid-Forming Inverters Stabilize High-Solar Regional Networks',
        slug: 'grid-forming-inverters-stabilize-solar-networks',
        excerpt:
          'As synchronous fossil generators retire, synthetic inertia from grid-forming power electronics keeps regional transmission voltage steady during millisecond disturbances.',
        content: `Regional electric grids spent a century relying on the physical spinning mass of steam and hydro turbines to absorb sudden drops in frequency. When a transmission line trips, heavy rotors naturally resist speed changes for several critical seconds, buying operators time for governor controls to react.\n\nModern solar photovoltaic plants and battery storage arrays connect through solid-state inverters rather than rotating synchronous machines. Conventional grid-following inverters track the existing grid phase angle via phase-locked loops, which works well when synchronous inertia dominates, but struggles when inverter-based resources supply more than half of local demand.\n\n## The Shift to Grid-Forming Control\n\nGrid-forming inverters reverse that relationship by establishing an internal voltage and frequency reference. Instead of waiting for a stable sinusoidal wave to follow, these converters act as controlled voltage sources equipped with virtual synchronous machine algorithms.\n\nField deployments across islanded microgrids and desert transmission corridors show that grid-forming battery stations can inject corrective current within two milliseconds of a fault—faster than mechanical governors can begin opening steam valves.\n\n## Engineering Trade-offs and Testing\n\nDesigning for fault current remains the central hardware constraint. Unlike copper-wound synchronous generators that tolerate brief five-fold overcurrent surges, semiconductor switches require oversized silicon carbide stages or coordinated current-limiting firmware.\n\nSystem planners increasingly pair hardware-in-the-loop transient testing with standardized interconnection models so utilities can verify ride-through behavior before commissioning new utility-scale storage corridors.`,
        metaTitle: 'Grid-Forming Inverters & High-Solar Stability | AutoPublish',
        metaDescription:
          'How grid-forming power electronics provide synthetic inertia and fast fault ride-through on modern renewable transmission networks.',
        keywords: ['grid-forming inverters', 'synthetic inertia', 'solar transmission', 'battery storage'],
        tags: ['Grid Engineering'],
        canonicalUrl: '/article/grid-forming-inverters-stabilize-solar-networks',
        featuredImage: '/src/assets/images/cover_solar_grid_1796461388874.jpg',
        status: 'published',
        isAiGenerated: false,
        aiModel: null,
        validationNotes: [],
        reviewedBy: 'Senior Editor',
        reviewedAt: now,
        scheduledAt: null,
        publishedAt: now,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        authorName: 'Editorial Desk',
        categoryId: 2,
        categoryName: 'Science & Computing',
        categorySlug: 'science-computing',
        title: 'Autonomous Coastal Buoys Bring Real-Time Acoustics to Shelf Monitoring',
        slug: 'autonomous-coastal-buoys-real-time-acoustics',
        excerpt:
          'Low-power edge DSP processors inside solar-powered oceanographic buoys classify marine currents and vessel noise before transmitting compressed summaries over satellite.',
        content: `Continuous coastal observation has historically meant choosing between expensive research cruises and anchored data loggers that researchers retrieve months later. If a sensor drifted or fouled mid-season, teams discovered the gap only after hauling the mooring aboard.\n\nA new generation of compact coastal buoys pairs multi-panel solar canopies with dual-mode acoustic Doppler profilers and embedded neural signal filters. Rather than streaming gigabytes of raw hydrophone audio over costly maritime satellite links, onboard microcontrollers run spectral classification locally.\n\n## Edge Compression Without Data Loss\n\nEach station stores full-resolution time-series records on redundant solid-state flash while transmitting compact telemetry packets every fifteen minutes. Coastal engineers receive directional wave spectra, subsurface temperature stratification, and battery health metrics directly in shore-side dashboards.\n\n## Open Calibration Protocols\n\nStandardized calibration metadata embedded in each packet allows neighboring university observatories and harbor authorities to cross-validate salinity drift across shared continental shelf arrays.`,
        metaTitle: 'Autonomous Coastal Buoys & Real-Time Ocean Telemetry',
        metaDescription:
          'Solar-powered coastal buoys use edge signal processing to deliver continuous wave, temperature, and acoustic telemetry.',
        keywords: ['oceanographic buoys', 'coastal telemetry', 'edge dsp', 'marine sensors'],
        tags: ['Ocean Telemetry'],
        canonicalUrl: '/article/autonomous-coastal-buoys-real-time-acoustics',
        featuredImage: '/src/assets/images/cover_ocean_sensor_1796461389089.jpg',
        status: 'published',
        isAiGenerated: false,
        aiModel: null,
        validationNotes: [],
        reviewedBy: 'Senior Editor',
        reviewedAt: now,
        scheduledAt: null,
        publishedAt: now,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 3,
        authorName: 'Editorial Desk',
        categoryId: 3,
        categoryName: 'Architecture & Cities',
        categorySlug: 'architecture-cities',
        title: 'Designing Acoustic Calm in Public Mass-Timber Civic Buildings',
        slug: 'designing-acoustic-calm-mass-timber-civic-buildings',
        excerpt:
          'How structural engineers balance exposed cross-laminated timber spans with concealed micro-perforated absorbers in modern public libraries.',
        content: `Exposed cross-laminated timber and glulam columns transform civic interiors into warm, daylight-filled gathering spaces while locking biogenic carbon inside long-lived municipal structures. Yet bare timber panels reflect mid-frequency speech cleanly, creating lively reverberation when not tuned early in schematic design.\n\n## Concealed Absorption in Structural Bays\n\nRecent civic libraries solve this by integrating slotted acoustic soffits between primary spruce ceiling joists. Mineral wool backing hidden behind narrow timber battens dampens footstep impact and reading-room chatter without obscuring structural rhythm.\n\n## Daylight and Thermal Mass Pairing\n\nHigh clerestory glazing delivers uniform north light deep into reading stacks while concrete floor slabs beneath radiant loops provide the thermal inertia timber lacks on its own.`,
        metaTitle: 'Acoustic Engineering in Mass-Timber Civic Buildings',
        metaDescription:
          'Structural and acoustic strategies for quiet, daylight-rich mass-timber public libraries and civic halls.',
        keywords: ['mass timber', 'civic architecture', 'room acoustics', 'cross-laminated timber'],
        tags: ['Mass Timber'],
        canonicalUrl: '/article/designing-acoustic-calm-mass-timber-civic-buildings',
        featuredImage: '/src/assets/images/cover_urban_timber_1796461390498.jpg',
        status: 'published',
        isAiGenerated: false,
        aiModel: null,
        validationNotes: [],
        reviewedBy: 'Senior Editor',
        reviewedAt: now,
        scheduledAt: null,
        publishedAt: now,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 4,
        authorName: 'Editorial Desk',
        categoryId: 2,
        categoryName: 'Science & Computing',
        categorySlug: 'science-computing',
        title: 'Precision Optical Tables and Vibration Isolation in University Photonics Labs',
        slug: 'precision-optical-tables-vibration-isolation-photonics',
        excerpt:
          'Sub-nanometer interferometry experiments depend on honeycomb steel cores, pneumatic isolators, and thermal enclosures to quiet building micro-tremors.',
        content: `Even a quiet third-floor laboratory experiences continuous structural vibration from HVAC blowers, elevator shafts, and street traffic blocks away. For optical interferometers measuring phase shifts at fractions of a wavelength, micron-scale floor motion completely washes out signal coherence.\n\nModern optical tables counteract structural noise through damped honeycomb steel sandwiches supported by self-leveling pneumatic air legs. Tuned mass dampers inside table corners absorb flexural modes before laser beams drift out of alignment across multi-meter beam paths.\n\n## Environmental Enclosures\n\nBeyond mechanical isolation, acrylic laminar-flow curtains stabilize air refractive index fluctuations caused by slow temperature gradients, letting graduate researchers run multi-hour photon-counting scans reliably.`,
        metaTitle: 'Optical Table Vibration Isolation in Photonics Labs',
        metaDescription:
          'How honeycomb damping and pneumatic isolation protect sensitive university interferometry benches from building vibration.',
        keywords: ['optical tables', 'photonics', 'interferometry', 'vibration isolation'],
        tags: ['Optical Physics'],
        canonicalUrl: '/article/precision-optical-tables-vibration-isolation-photonics',
        featuredImage: '/src/assets/images/cover_quantum_optics_1796461390185.jpg',
        status: 'published',
        isAiGenerated: false,
        aiModel: null,
        validationNotes: [],
        reviewedBy: 'Senior Editor',
        reviewedAt: now,
        scheduledAt: null,
        publishedAt: now,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 5,
        authorName: 'AI Draft Pipeline',
        categoryId: 4,
        categoryName: 'Editorial Workflows',
        categorySlug: 'editorial-workflows',
        title: 'Structured Content Validation Checklists for Automated Newsrooms',
        slug: 'structured-content-validation-checklists-automated-newsrooms',
        excerpt:
          'Why every automated drafting pipeline needs deterministic schema checks, canonical slug verification, and mandatory human sign-off before sitemap indexing.',
        content: `Automated content pipelines accelerate topic research and first-draft preparation, yet speed without verification introduces broken metadata, duplicate URLs, and unverified factual claims onto live domains.\n\n## Deterministic Schema Gates\n\nBefore any machine-generated draft enters an editorial review queue, backend validation must confirm minimum word count thresholds, clean URL slug syntax, complete meta descriptions, and the absence of unfinished template markers. Drafts failing any check should remain quarantined in draft status with explicit diagnostic notes.\n\n## Human Editorial Sign-Off\n\nSeparation between generation and publication protects both search reputation and reader trust. When automated webhooks route finished drafts strictly into pending review, human editors verify tone, accuracy, and internal links before a single URL reaches the XML sitemap or public homepage.\n\n## Transparent Audit Trails\n\nLogging every workflow trigger, validation outcome, and reviewer approval timestamp creates an accountable publishing record suitable for long-term technical publications.`,
        metaTitle: 'Structured Validation Checklists for Automated Newsrooms',
        metaDescription:
          'Implementing deterministic validation gates and human editorial approval workflows in automated publishing platforms.',
        keywords: ['editorial workflows', 'human review gate', 'xml sitemap', 'content validation'],
        tags: ['SEO Standards'],
        canonicalUrl: '/article/structured-content-validation-checklists-automated-newsrooms',
        featuredImage: '',
        status: 'pending_review',
        isAiGenerated: true,
        aiModel: 'gemini-4-hydrogen',
        validationNotes: ['Passed automated schema & length validation; awaiting human editor sign-off.'],
        reviewedBy: null,
        reviewedAt: null,
        scheduledAt: null,
        publishedAt: null,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 6,
        authorName: 'Editorial Desk',
        categoryId: 4,
        categoryName: 'Editorial Workflows',
        categorySlug: 'editorial-workflows',
        title: 'Technical SEO Baseline: Canonical Tags, JSON-LD, and Clean Sitemaps',
        slug: 'technical-seo-baseline-canonical-jsonld-sitemaps',
        excerpt:
          'Working notes on structuring Schema.org Article JSON-LD and dynamic XML sitemaps so crawlers index only verified published pages.',
        content: `Search engines reward predictable document structure far more than keyword repetition. Every published article page should emit a single self-referencing canonical link tag, descriptive Open Graph metadata, and valid Schema.org Article JSON-LD matching the visible headline and publication timestamp.\n\nDrafts, internal review previews, and admin endpoints must remain excluded from XML sitemaps and blocked via robots directives so crawl budget stays focused on finished journalism.`,
        metaTitle: 'Technical SEO Baseline for Custom Publishing Systems',
        metaDescription:
          'Structuring canonical URLs, JSON-LD Article schemas, and dynamic XML sitemaps for custom publishing backends.',
        keywords: ['technical seo', 'json-ld', 'xml sitemap'],
        tags: ['SEO Standards'],
        canonicalUrl: '/article/technical-seo-baseline-canonical-jsonld-sitemaps',
        featuredImage: '',
        status: 'draft',
        isAiGenerated: false,
        aiModel: null,
        validationNotes: ['Draft needs expanded section on internal anchor linking before review.'],
        reviewedBy: null,
        reviewedAt: null,
        scheduledAt: null,
        publishedAt: null,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      },
    ],
    automationLogs: [
      {
        id: 1,
        workflowName: 'n8n Editorial Pipeline',
        eventType: 'draft_queued',
        status: 'success',
        articleId: 5,
        message: 'Queued AI draft "Structured Content Validation Checklists for Automated Newsrooms" for human review.',
        createdAt: now,
      },
    ],
    analytics: [],
    adPlacements: [
      {
        id: 1,
        slotKey: 'header_banner',
        label: 'Header Leaderboard (728x90)',
        position: 'header',
        provider: 'Adsterra',
        embedCode: '',
        isEnabled: false,
        impressionsAuthorized: 0,
        updatedAt: now,
      },
      {
        id: 2,
        slotKey: 'sidebar_rect',
        label: 'Sidebar Medium Rectangle (300x250)',
        position: 'sidebar',
        provider: 'Adsterra',
        embedCode: '',
        isEnabled: false,
        impressionsAuthorized: 0,
        updatedAt: now,
      },
      {
        id: 3,
        slotKey: 'in_article_native',
        label: 'In-Article Native Unit',
        position: 'in_article',
        provider: 'Adsterra',
        embedCode: '',
        isEnabled: false,
        impressionsAuthorized: 0,
        updatedAt: now,
      },
      {
        id: 4,
        slotKey: 'footer_banner',
        label: 'Footer Banner (728x90)',
        position: 'footer',
        provider: 'Adsterra',
        embedCode: '',
        isEnabled: false,
        impressionsAuthorized: 0,
        updatedAt: now,
      },
    ],
    settings: {
      siteName: 'AutoPublish',
      siteTagline: 'Independent technical journalism and human-reviewed editorial automation.',
      siteUrl: process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL : 'http://localhost:3000',
      requireHumanApproval: true,
      gaMeasurementId: '',
      gscVerificationCode: '',
      telegramNotificationsEnabled: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      adsterraAccountApproved: false,
    },
    counters: {
      user: 0,
      category: 4,
      tag: 5,
      article: 6,
      log: 1,
      analytics: 0,
      ad: 4,
    },
  };
}

class PersistentStore {
  private data: DatabaseSchema;

  constructor() {
    if (!fs.existsSync(STORAGE_DIR)) {
      fs.mkdirSync(STORAGE_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      try {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        this.data = JSON.parse(raw) as DatabaseSchema;
      } catch {
        this.data = createInitialData();
        this.save();
      }
    } else {
      this.data = createInitialData();
      this.save();
    }
  }

  read(): DatabaseSchema {
    return this.data;
  }

  mutate(fn: (db: DatabaseSchema) => void): void {
    fn(this.data);
    this.save();
  }

  private save(): void {
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  }
}

export const store = new PersistentStore();
