import type {
  AdPlacement,
  AnalyticsEvent,
  AnalyticsSummary,
  Article,
  ArticleStatus,
  AutomationLog,
  DashboardStats,
} from './types';

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'untitled-article';
}

export function ensureUniqueSlug(baseSlug: string, existingSlugs: string[]): string {
  const normalized = slugify(baseSlug);
  const existing = new Set(existingSlugs.map((s) => s.toLowerCase()));
  if (!existing.has(normalized)) {
    return normalized;
  }
  let counter = 2;
  while (existing.has(`${normalized}-${counter}`)) {
    counter += 1;
  }
  return `${normalized}-${counter}`;
}

export function estimateReadingTimeMinutes(content: string): number {
  const words = content
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

export function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export interface DraftValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  wordCount: number;
  readingTimeMinutes: number;
}

export function validateArticleDraft(input: {
  title: string;
  slug?: string;
  excerpt: string;
  content: string;
  metaDescription?: string;
  keywords?: string[];
}): DraftValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const title = input.title.trim();
  const excerpt = input.excerpt.trim();
  const content = input.content.trim();
  const metaDescription = (input.metaDescription ?? '').trim();
  const wordCount = content ? content.split(/\s+/).filter(Boolean).length : 0;

  if (title.length < 10) {
    errors.push('Title must be at least 10 characters long.');
  }
  if (excerpt.length < 30) {
    errors.push('Excerpt must be at least 30 characters long.');
  }
  if (wordCount < 120) {
    errors.push('Article body must contain at least 120 words to pass editorial validation.');
  }
  if (/\[insert|lorem ipsum|todo|placeholder/i.test(content) || /\[insert|lorem ipsum|todo/i.test(title)) {
    errors.push('Detected unfinished placeholder text inside article draft.');
  }

  if (metaDescription.length < 50 || metaDescription.length > 165) {
    warnings.push('Meta description should be between 50 and 165 characters for optimal search snippets.');
  }
  if (!input.keywords || input.keywords.length < 2) {
    warnings.push('Add at least 2 target keywords for internal linking and SEO indexing.');
  }
  if (input.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.slug.trim())) {
    errors.push('Slug may only contain lowercase letters, numbers, and single hyphens.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    wordCount,
    readingTimeMinutes: estimateReadingTimeMinutes(content),
  };
}

export function canTransitionStatus(
  from: ArticleStatus,
  to: ArticleStatus,
  options: {
    isAiGenerated: boolean;
    humanApproved?: boolean;
    scheduledAt?: string | null;
    validationValid?: boolean;
  }
): { allowed: boolean; reason?: string } {
  if (to === 'published') {
    if (options.validationValid === false) {
      return { allowed: false, reason: 'Article failed content validation checks and cannot be published.' };
    }
    if (options.isAiGenerated && !options.humanApproved) {
      return {
        allowed: false,
        reason: 'AI-generated articles require explicit human editorial approval before publishing.',
      };
    }
  }

  if (to === 'scheduled') {
    if (options.isAiGenerated && !options.humanApproved) {
      return {
        allowed: false,
        reason: 'AI-generated articles require human approval before scheduling.',
      };
    }
    if (!options.scheduledAt || Number.isNaN(Date.parse(options.scheduledAt))) {
      return { allowed: false, reason: 'A valid future schedule timestamp is required.' };
    }
  }

  if (from === 'archived' && to === 'published' && !options.humanApproved) {
    return { allowed: false, reason: 'Restoring an archived article requires editorial review.' };
  }

  return { allowed: true };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(articles: Article[], baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const published = articles.filter((a) => a.status === 'published');

  const urls = [
    `  <url>\n    <loc>${escapeXml(`${cleanBase}/`)}</loc>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...published.map((article) => {
      const lastmod = (article.updatedAt || article.publishedAt || article.createdAt).slice(0, 10);
      return `  <url>\n    <loc>${escapeXml(`${cleanBase}/article/${article.slug}`)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`;
    }),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/',
    `Sitemap: ${cleanBase}/sitemap.xml`,
    '',
  ].join('\n');
}

export function computeAnalyticsSummary(events: AnalyticsEvent[], articles: Article[]): AnalyticsSummary {
  const byDate = new Map<string, { views: number; visitors: Set<string> }>();
  const sourceCounts = new Map<string, number>();
  const countryCounts = new Map<string, number>();
  const uniqueAll = new Set<string>();

  for (const ev of events) {
    uniqueAll.add(ev.visitorHash);
    const bucket = byDate.get(ev.recordedDate) ?? { views: 0, visitors: new Set<string>() };
    bucket.views += 1;
    bucket.visitors.add(ev.visitorHash);
    byDate.set(ev.recordedDate, bucket);

    const src = ev.referrerHost || 'Direct';
    sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);

    const cc = ev.countryCode || 'Unknown';
    countryCounts.set(cc, (countryCounts.get(cc) ?? 0) + 1);
  }

  const dailyViews = Array.from(byDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, data]) => ({
      date,
      views: data.views,
      visitors: data.visitors.size,
    }));

  const popularArticles = articles
    .filter((a) => a.status === 'published')
    .sort((a, b) => b.viewCount - a.viewCount)
    .slice(0, 6)
    .map((a) => ({
      id: a.id,
      title: a.title,
      slug: a.slug,
      views: a.viewCount,
      categoryName: a.categoryName,
    }));

  const trafficSources = Array.from(sourceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([source, visits]) => ({ source, visits }));

  const countries = Array.from(countryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([countryCode, visits]) => ({ countryCode, visits }));

  return {
    dailyViews,
    monthlyVisitors: uniqueAll.size,
    totalPageViews: events.length,
    popularArticles,
    trafficSources,
    countries,
  };
}

export function computeDashboardMetrics(
  articles: Article[],
  events: AnalyticsEvent[],
  logs: AutomationLog[],
  adPlacements: AdPlacement[]
): DashboardStats {
  const uniqueVisitors = new Set(events.map((e) => e.visitorHash)).size;
  const recentErrors = logs.slice(0, 10).filter((l) => l.status === 'error').length;
  const enabledAdSlots = adPlacements.filter((a) => a.isEnabled && a.embedCode.trim().length > 0).length;

  return {
    totalArticles: articles.length,
    publishedArticles: articles.filter((a) => a.status === 'published').length,
    draftArticles: articles.filter((a) => a.status === 'draft').length,
    pendingReviews: articles.filter((a) => a.status === 'pending_review').length,
    scheduledArticles: articles.filter((a) => a.status === 'scheduled').length,
    aiGeneratedArticles: articles.filter((a) => a.isAiGenerated).length,
    websiteVisitors: uniqueVisitors,
    pageViews: events.length,
    // Never fabricate revenue: null unless authorized ad reporting data is present
    estimatedRevenue: null,
    automationStatus: recentErrors > 0 ? 'Attention' : logs.length > 0 ? 'Healthy' : 'Idle',
    enabledAdSlots,
  };
}
