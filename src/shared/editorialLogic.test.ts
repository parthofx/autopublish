import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRobotsTxt,
  buildSitemapXml,
  canTransitionStatus,
  computeAnalyticsSummary,
  computeDashboardMetrics,
  ensureUniqueSlug,
  sanitizeUrl,
  slugify,
  validateArticleDraft,
} from './editorialLogic';
import type { AnalyticsEvent, Article } from './types';

function makeSampleArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: 1,
    authorName: 'Editorial Desk',
    categoryId: 1,
    categoryName: 'Energy & Infrastructure',
    categorySlug: 'energy-infrastructure',
    title: 'Grid-Scale Battery Interconnect Standards',
    slug: 'grid-scale-battery-interconnect-standards',
    excerpt: 'An engineering review of interconnection queues and grid inverter standards across regional utilities.',
    content: Array(150).fill('word').join(' '),
    metaTitle: 'Grid-Scale Battery Interconnect Standards',
    metaDescription: 'Engineering review of interconnection queues, inverter telemetry, and stability rules for regional power grids.',
    keywords: ['grid storage', 'inverters', 'energy engineering'],
    tags: ['Grid', 'Storage'],
    canonicalUrl: '/article/grid-scale-battery-interconnect-standards',
    featuredImage: '',
    status: 'published',
    isAiGenerated: false,
    aiModel: null,
    validationNotes: [],
    reviewedBy: 'Editor',
    reviewedAt: '2026-12-01T10:00:00.000Z',
    scheduledAt: null,
    publishedAt: '2026-12-01T10:05:00.000Z',
    viewCount: 42,
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-01T10:05:00.000Z',
    ...overrides,
  };
}

test('slugify and ensureUniqueSlug produce clean unique URL slugs', () => {
  assert.equal(slugify('Hello, AutoPublish 2026!'), 'hello-autopublish-2026');
  assert.equal(
    ensureUniqueSlug('Solar Grid Trends', ['solar-grid-trends', 'solar-grid-trends-2']),
    'solar-grid-trends-3'
  );
});

test('validateArticleDraft rejects short or placeholder AI content', () => {
  const shortDraft = validateArticleDraft({
    title: 'Short',
    excerpt: 'Too brief',
    content: 'Just a few words [insert link here]',
  });
  assert.equal(shortDraft.valid, false);
  assert.ok(shortDraft.errors.length >= 3);

  const validDraft = validateArticleDraft({
    title: 'Practical Thermal Storage for District Heating',
    slug: 'practical-thermal-storage-district-heating',
    excerpt: 'How municipal utilities balance seasonal heat demand using insulated water pits and sand reservoirs.',
    content: Array(160).fill('engineering').join(' '),
    metaDescription: 'How municipal utilities balance seasonal heat demand with insulated thermal reservoirs and district heat pumps.',
    keywords: ['thermal storage', 'district heating'],
  });
  assert.equal(validDraft.valid, true);
  assert.equal(validDraft.errors.length, 0);
});

test('canTransitionStatus enforces human approval before publishing AI drafts', () => {
  const blocked = canTransitionStatus('pending_review', 'published', {
    isAiGenerated: true,
    humanApproved: false,
    validationValid: true,
  });
  assert.equal(blocked.allowed, false);

  const approved = canTransitionStatus('pending_review', 'published', {
    isAiGenerated: true,
    humanApproved: true,
    validationValid: true,
  });
  assert.equal(approved.allowed, true);
});

test('buildSitemapXml only includes published articles and escapes XML', () => {
  const articles = [
    makeSampleArticle({ id: 1, slug: 'published-story', status: 'published' }),
    makeSampleArticle({ id: 2, slug: 'secret-draft', status: 'draft' }),
    makeSampleArticle({ id: 3, slug: 'pending-ai-review', status: 'pending_review' }),
  ];

  const xml = buildSitemapXml(articles, 'https://example.org/');
  assert.match(xml, /https:\/\/example\.org\/article\/published-story/);
  assert.doesNotMatch(xml, /secret-draft/);
  assert.doesNotMatch(xml, /pending-ai-review/);

  const robots = buildRobotsTxt('https://example.org/');
  assert.match(robots, /Disallow: \/admin/);
  assert.match(robots, /Sitemap: https:\/\/example\.org\/sitemap\.xml/);
});

test('computeAnalyticsSummary & computeDashboardMetrics never fabricate revenue or traffic', () => {
  const articles = [
    makeSampleArticle({ id: 1, status: 'published', viewCount: 2 }),
    makeSampleArticle({ id: 2, status: 'pending_review', isAiGenerated: true, viewCount: 0 }),
  ];
  const events: AnalyticsEvent[] = [
    {
      id: 1,
      articleId: 1,
      path: '/article/grid-scale-battery-interconnect-standards',
      visitorHash: 'hash-a',
      referrerHost: 'google.com',
      countryCode: 'US',
      recordedDate: '2026-12-04',
      createdAt: '2026-12-04T12:00:00.000Z',
    },
    {
      id: 2,
      articleId: 1,
      path: '/article/grid-scale-battery-interconnect-standards',
      visitorHash: 'hash-b',
      referrerHost: 'Direct',
      countryCode: 'DE',
      recordedDate: '2026-12-05',
      createdAt: '2026-12-05T12:00:00.000Z',
    },
  ];

  const summary = computeAnalyticsSummary(events, articles);
  assert.equal(summary.totalPageViews, 2);
  assert.equal(summary.monthlyVisitors, 2);

  const stats = computeDashboardMetrics(articles, events, [], []);
  assert.equal(stats.publishedArticles, 1);
  assert.equal(stats.pendingReviews, 1);
  assert.equal(stats.estimatedRevenue, null);
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('https://example.org/post'), 'https://example.org/post');
});
