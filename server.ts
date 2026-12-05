import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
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
} from './src/shared/editorialLogic';
import type { Article, ArticleStatus } from './src/shared/types';
import { generateStructuredArticle, generateTopicIdeas } from './server/ai';
import {
  type AuthedRequest,
  checkLoginRateLimit,
  clearLoginFailures,
  constantTimeEqual,
  getSessionFromRequest,
  hashPassword,
  isEnvPasscodeConfigured,
  issueSessionToken,
  needsInitialSetup,
  recordLoginFailure,
  requireAuth,
  revokeSessionToken,
  verifyPassword,
} from './server/auth';
import { store } from './server/store';
import { sendTelegramNotification } from './server/telegram';

const PORT = 3000;

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function getBaseUrl(req: express.Request): string {
  const configured = store.read().settings.siteUrl;
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${host}`;
}

function promoteScheduledArticles(): void {
  const nowMs = Date.now();
  const db = store.read();
  const due = db.articles.filter(
    (a) =>
      a.status === 'scheduled' &&
      a.reviewedBy !== null &&
      a.scheduledAt !== null &&
      !Number.isNaN(Date.parse(a.scheduledAt)) &&
      Date.parse(a.scheduledAt) <= nowMs
  );
  if (due.length === 0) return;

  store.mutate((draftDb) => {
    const nowIso = new Date().toISOString();
    for (const item of due) {
      const target = draftDb.articles.find((a) => a.id === item.id);
      if (target) {
        target.status = 'published';
        target.publishedAt = nowIso;
        target.updatedAt = nowIso;
        draftDb.counters.log += 1;
        draftDb.automationLogs.unshift({
          id: draftDb.counters.log,
          workflowName: 'Scheduler Worker',
          eventType: 'scheduled_publish',
          status: 'success',
          articleId: target.id,
          message: `Published approved scheduled article "${target.title}".`,
          createdAt: nowIso,
        });
      }
    }
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Baseline security headers (avoid X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Periodic scheduled-article publisher
  setInterval(promoteScheduledArticles, 30_000);

  // =========================================================================
  // SEO & Discovery Routes (Public)
  // =========================================================================
  app.get('/sitemap.xml', (req, res) => {
    const xml = buildSitemapXml(store.read().articles, getBaseUrl(req));
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  });

  app.get('/robots.txt', (req, res) => {
    const txt = buildRobotsTxt(getBaseUrl(req));
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(txt);
  });

  // =========================================================================
  // Public Website API Routes
  // =========================================================================
  app.get('/api/public/bootstrap', (_req, res) => {
    const db = store.read();
    const published = db.articles
      .filter((a) => a.status === 'published')
      .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt));

    const enabledAds = db.adPlacements
      .filter((ad) => ad.isEnabled && ad.embedCode.trim().length > 0)
      .map(({ id, slotKey, label, position, provider, embedCode }) => ({
        id,
        slotKey,
        label,
        position,
        provider,
        embedCode,
      }));

    res.json({
      articles: published,
      categories: db.categories,
      tags: db.tags,
      adPlacements: enabledAds,
      settings: db.settings,
    });
  });

  app.get('/api/public/articles/:slug', (req, res) => {
    const db = store.read();
    const article = db.articles.find((a) => a.slug === req.params.slug && a.status === 'published');
    if (!article) {
      res.status(404).json({ error: 'Published article not found.' });
      return;
    }

    const related = db.articles
      .filter((a) => a.status === 'published' && a.id !== article.id)
      .sort((a, b) => Number(b.categoryId === article.categoryId) - Number(a.categoryId === article.categoryId))
      .slice(0, 3);

    res.json({ article, related });
  });

  app.post('/api/public/track', (req, res) => {
    const { articleId, path: pagePath, referrerHost } = req.body ?? {};
    const ip = getClientIp(req);
    const ua = String(req.headers['user-agent'] || '');
    const today = new Date().toISOString().slice(0, 10);

    // Anonymized daily visitor hash (privacy-preserving)
    const visitorHash = crypto
      .createHash('sha256')
      .update(`${ip}|${ua}|${today}`)
      .digest('hex');

    const safePath = typeof pagePath === 'string' ? pagePath.slice(0, 200) : '/';
    const safeRef = typeof referrerHost === 'string' && referrerHost.trim() ? referrerHost.trim().slice(0, 120) : 'Direct';
    const countryHeader = String(req.headers['cf-ipcountry'] || req.headers['x-country-code'] || 'Local').slice(0, 12);

    store.mutate((db) => {
      let validArticleId: number | null = null;
      if (typeof articleId === 'number') {
        const target = db.articles.find((a) => a.id === articleId && a.status === 'published');
        if (target) {
          validArticleId = target.id;
          target.viewCount += 1;
        }
      }

      db.counters.analytics += 1;
      db.analytics.push({
        id: db.counters.analytics,
        articleId: validArticleId,
        path: safePath,
        visitorHash,
        referrerHost: safeRef,
        countryCode: countryHeader,
        recordedDate: today,
        createdAt: new Date().toISOString(),
      });
    });

    res.json({ tracked: true });
  });

  // =========================================================================
  // Authentication & First-Run Setup Routes
  // =========================================================================
  app.get('/api/auth/status', (req, res) => {
    const session = getSessionFromRequest(req);
    res.json({
      authenticated: Boolean(session),
      user: session ? { id: session.userId, name: session.name, email: session.email, role: session.role } : null,
      csrfToken: session ? session.csrfToken : null,
      needsSetup: needsInitialSetup(),
      envPasscodeActive: isEnvPasscodeConfigured(),
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (!needsInitialSetup()) {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }
    const { name, email, password } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Administrator name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Enter a valid administrator email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();
    let createdUserId = 1;

    store.mutate((db) => {
      db.counters.user += 1;
      createdUserId = db.counters.user;
      db.users.push({
        id: createdUserId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        passwordHash,
        role: 'admin',
        isActive: true,
        lastLoginAt: now,
        createdAt: now,
      });
    });

    const session = issueSessionToken({
      id: createdUserId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role: 'admin',
    });

    res.status(201).json({
      token: session.token,
      csrfToken: session.csrfToken,
      user: {
        id: createdUserId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: 'admin',
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkLoginRateLimit(ip);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Too many failed sign-in attempts. Retry in ${limit.retryAfterSeconds} seconds.`,
      });
      return;
    }

    const { email, password } = req.body ?? {};
    if (typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }

    // Optional server-side ADMIN_PASSCODE overrides stored fallback hash when configured
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    if (envPasscode) {
      if (!constantTimeEqual(password, envPasscode)) {
        recordLoginFailure(ip);
        res.status(401).json({ error: 'Invalid credentials.' });
        return;
      }
      clearLoginFailures(ip);
      const session = issueSessionToken({
        id: 1,
        name: 'Primary Administrator',
        email: typeof email === 'string' && email.trim() ? email.trim() : 'admin@autopublish.local',
        role: 'admin',
      });
      res.json({
        token: session.token,
        csrfToken: session.csrfToken,
        user: {
          id: 1,
          name: 'Primary Administrator',
          email: typeof email === 'string' && email.trim() ? email.trim() : 'admin@autopublish.local',
          role: 'admin',
        },
      });
      return;
    }

    const db = store.read();
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail && u.isActive);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(ip);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    clearLoginFailures(ip);
    store.mutate((draft) => {
      const u = draft.users.find((item) => item.id === user.id);
      if (u) u.lastLoginAt = new Date().toISOString();
    });

    const session = issueSessionToken({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    res.json({
      token: session.token,
      csrfToken: session.csrfToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      revokeSessionToken(header.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // Admin Dashboard & Management API Routes (Authenticated + CSRF)
  // =========================================================================
  app.get('/api/admin/overview', requireAuth(['admin', 'editor', 'reviewer']), (_req, res) => {
    const db = store.read();
    const stats = computeDashboardMetrics(db.articles, db.analytics, db.automationLogs, db.adPlacements);
    res.json({
      stats,
      recentLogs: db.automationLogs.slice(0, 20),
      articles: db.articles,
      categories: db.categories,
      tags: db.tags,
      adPlacements: db.adPlacements,
      settings: db.settings,
      analyticsSummary: computeAnalyticsSummary(db.analytics, db.articles),
      telegramConfigured: Boolean((process.env.TELEGRAM_BOT_TOKEN ?? '').trim() && (process.env.TELEGRAM_CHAT_ID ?? '').trim()),
      webhookSecretConfigured: Boolean((process.env.WEBHOOK_SECRET ?? '').trim()),
    });
  });

  app.post('/api/admin/articles', requireAuth(['admin', 'editor']), (req: AuthedRequest, res) => {
    const {
      title,
      slug,
      excerpt,
      content,
      categoryId,
      metaTitle,
      metaDescription,
      keywords,
      tags,
      featuredImage,
      status,
      scheduledAt,
      isAiGenerated,
      aiModel,
    } = req.body ?? {};

    if (typeof title !== 'string' || typeof excerpt !== 'string' || typeof content !== 'string') {
      res.status(400).json({ error: 'Title, excerpt, and content are required.' });
      return;
    }

    const db = store.read();
    const category = db.categories.find((c) => c.id === Number(categoryId)) ?? db.categories[0];
    const requestedStatus: ArticleStatus = status || 'draft';
    const aiFlag = Boolean(isAiGenerated);
    const parsedKeywords = Array.isArray(keywords)
      ? keywords.map((k) => String(k).trim()).filter(Boolean)
      : typeof keywords === 'string'
        ? keywords.split(',').map((k) => k.trim()).filter(Boolean)
        : [];
    const parsedTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim()).filter(Boolean)
      : typeof tags === 'string'
        ? tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [];

    const validation = validateArticleDraft({
      title,
      slug: typeof slug === 'string' && slug.trim() ? slugify(slug) : undefined,
      excerpt,
      content,
      metaDescription: typeof metaDescription === 'string' ? metaDescription : '',
      keywords: parsedKeywords,
    });

    const gate = canTransitionStatus('draft', requestedStatus, {
      isAiGenerated: aiFlag,
      humanApproved: requestedStatus === 'published' && !aiFlag,
      scheduledAt: typeof scheduledAt === 'string' ? scheduledAt : null,
      validationValid: validation.valid,
    });

    if (!gate.allowed) {
      res.status(422).json({ error: gate.reason, validation });
      return;
    }

    const existingSlugs = db.articles.map((a) => a.slug);
    const finalSlug = ensureUniqueSlug(typeof slug === 'string' && slug.trim() ? slug : title, existingSlugs);
    const now = new Date().toISOString();
    let createdArticle!: Article;

    store.mutate((draftDb) => {
      draftDb.counters.article += 1;
      createdArticle = {
        id: draftDb.counters.article,
        authorName: req.session?.name || 'Editorial Desk',
        categoryId: category.id,
        categoryName: category.name,
        categorySlug: category.slug,
        title: title.trim(),
        slug: finalSlug,
        excerpt: excerpt.trim(),
        content: content.trim(),
        metaTitle: (typeof metaTitle === 'string' && metaTitle.trim()) || title.trim(),
        metaDescription: (typeof metaDescription === 'string' && metaDescription.trim()) || excerpt.trim().slice(0, 160),
        keywords: parsedKeywords,
        tags: parsedTags,
        canonicalUrl: `/article/${finalSlug}`,
        featuredImage: typeof featuredImage === 'string' ? sanitizeUrl(featuredImage) : '',
        status: requestedStatus,
        isAiGenerated: aiFlag,
        aiModel: aiFlag ? String(aiModel || 'gemini-4-hydrogen') : null,
        validationNotes: [...validation.errors, ...validation.warnings],
        reviewedBy: requestedStatus === 'published' ? req.session?.name || 'Admin' : null,
        reviewedAt: requestedStatus === 'published' ? now : null,
        scheduledAt: requestedStatus === 'scheduled' ? String(scheduledAt) : null,
        publishedAt: requestedStatus === 'published' ? now : null,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      draftDb.articles.unshift(createdArticle);
    });

    res.status(201).json({ article: createdArticle, validation });
  });

  app.put('/api/admin/articles/:id', requireAuth(['admin', 'editor', 'reviewer']), (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const db = store.read();
    const existing = db.articles.find((a) => a.id === id);
    if (!existing) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }

    const body = req.body ?? {};
    const nextTitle = typeof body.title === 'string' ? body.title.trim() : existing.title;
    const nextExcerpt = typeof body.excerpt === 'string' ? body.excerpt.trim() : existing.excerpt;
    const nextContent = typeof body.content === 'string' ? body.content.trim() : existing.content;
    const nextStatus: ArticleStatus = body.status ?? existing.status;
    const nextMetaDesc = typeof body.metaDescription === 'string' ? body.metaDescription.trim() : existing.metaDescription;
    const nextKeywords = Array.isArray(body.keywords)
      ? body.keywords.map((k: unknown) => String(k).trim()).filter(Boolean)
      : existing.keywords;
    const nextTags = Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
      : existing.tags;

    const validation = validateArticleDraft({
      title: nextTitle,
      excerpt: nextExcerpt,
      content: nextContent,
      metaDescription: nextMetaDesc,
      keywords: nextKeywords,
    });

    const gate = canTransitionStatus(existing.status, nextStatus, {
      isAiGenerated: existing.isAiGenerated,
      humanApproved: Boolean(body.humanApproved) || existing.reviewedBy !== null,
      scheduledAt: typeof body.scheduledAt === 'string' ? body.scheduledAt : existing.scheduledAt,
      validationValid: validation.valid,
    });

    if (!gate.allowed) {
      res.status(422).json({ error: gate.reason, validation });
      return;
    }

    const otherSlugs = db.articles.filter((a) => a.id !== id).map((a) => a.slug);
    const nextSlug =
      typeof body.slug === 'string' && body.slug.trim() && body.slug.trim() !== existing.slug
        ? ensureUniqueSlug(body.slug.trim(), otherSlugs)
        : existing.slug;
    const nextCat = db.categories.find((c) => c.id === Number(body.categoryId ?? existing.categoryId)) ?? db.categories[0];

    const now = new Date().toISOString();
    let updated!: Article;

    store.mutate((draftDb) => {
      const target = draftDb.articles.find((a) => a.id === id)!;
      target.title = nextTitle;
      target.slug = nextSlug;
      target.canonicalUrl = `/article/${nextSlug}`;
      target.excerpt = nextExcerpt;
      target.content = nextContent;
      target.categoryId = nextCat.id;
      target.categoryName = nextCat.name;
      target.categorySlug = nextCat.slug;
      target.metaTitle = typeof body.metaTitle === 'string' && body.metaTitle.trim() ? body.metaTitle.trim() : nextTitle;
      target.metaDescription = nextMetaDesc;
      target.keywords = nextKeywords;
      target.tags = nextTags;
      if (typeof body.featuredImage === 'string') {
        target.featuredImage = sanitizeUrl(body.featuredImage);
      }
      target.validationNotes = [...validation.errors, ...validation.warnings];
      target.status = nextStatus;
      if (body.humanApproved && !target.reviewedBy) {
        target.reviewedBy = req.session?.name || 'Reviewer';
        target.reviewedAt = now;
      }
      if (nextStatus === 'published' && !target.publishedAt) {
        target.publishedAt = now;
      }
      if (nextStatus === 'scheduled' && typeof body.scheduledAt === 'string') {
        target.scheduledAt = body.scheduledAt;
      }
      target.updatedAt = now;
      updated = target;
    });

    res.json({ article: updated, validation });
  });

  app.post('/api/admin/articles/:id/approve', requireAuth(['admin', 'reviewer']), async (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { action = 'publish', scheduledAt } = req.body ?? {};
    const db = store.read();
    const article = db.articles.find((a) => a.id === id);
    if (!article) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }

    const validation = validateArticleDraft({
      title: article.title,
      excerpt: article.excerpt,
      content: article.content,
      metaDescription: article.metaDescription,
      keywords: article.keywords,
    });

    const targetStatus: ArticleStatus = action === 'schedule' ? 'scheduled' : 'published';
    const gate = canTransitionStatus(article.status, targetStatus, {
      isAiGenerated: article.isAiGenerated,
      humanApproved: true,
      scheduledAt: typeof scheduledAt === 'string' ? scheduledAt : null,
      validationValid: validation.valid,
    });

    if (!gate.allowed) {
      res.status(422).json({ error: gate.reason, validation });
      return;
    }

    const now = new Date().toISOString();
    let updated!: Article;

    store.mutate((draftDb) => {
      const target = draftDb.articles.find((a) => a.id === id)!;
      target.status = targetStatus;
      target.reviewedBy = req.session?.name || 'Admin';
      target.reviewedAt = now;
      target.updatedAt = now;
      if (targetStatus === 'published') {
        target.publishedAt = now;
        target.scheduledAt = null;
      } else {
        target.scheduledAt = String(scheduledAt);
      }

      draftDb.counters.log += 1;
      draftDb.automationLogs.unshift({
        id: draftDb.counters.log,
        workflowName: 'Editorial Review Gate',
        eventType: targetStatus === 'published' ? 'article_published' : 'article_scheduled',
        status: 'success',
        articleId: target.id,
        message: `${req.session?.name || 'Admin'} approved "${target.title}" (${targetStatus}). Sitemap updated.`,
        createdAt: now,
      });
      updated = target;
    });

    if (db.settings.telegramNotificationsEnabled) {
      await sendTelegramNotification(`AutoPublish: "${updated.title}" was approved and marked ${targetStatus}.`);
    }

    res.json({ article: updated });
  });

  app.delete('/api/admin/articles/:id', requireAuth(['admin', 'editor']), (req, res) => {
    const id = Number(req.params.id);
    const db = store.read();
    const exists = db.articles.some((a) => a.id === id);
    if (!exists) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    store.mutate((draftDb) => {
      draftDb.articles = draftDb.articles.filter((a) => a.id !== id);
    });
    res.json({ deleted: true });
  });

  // Categories & Tags CRUD
  app.post('/api/admin/categories', requireAuth(['admin', 'editor']), (req, res) => {
    const { name, description } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Category name must be at least 2 characters.' });
      return;
    }
    const db = store.read();
    const slug = ensureUniqueSlug(name, db.categories.map((c) => c.slug));
    let createdId = 0;
    store.mutate((draftDb) => {
      draftDb.counters.category += 1;
      createdId = draftDb.counters.category;
      draftDb.categories.push({
        id: createdId,
        name: name.trim(),
        slug,
        description: typeof description === 'string' ? description.trim() : '',
      });
    });
    res.status(201).json({ category: store.read().categories.find((c) => c.id === createdId) });
  });

  app.delete('/api/admin/categories/:id', requireAuth(['admin']), (req, res) => {
    const id = Number(req.params.id);
    const db = store.read();
    if (db.categories.length <= 1) {
      res.status(400).json({ error: 'At least one category must remain active.' });
      return;
    }
    store.mutate((draftDb) => {
      draftDb.categories = draftDb.categories.filter((c) => c.id !== id);
    });
    res.json({ deleted: true });
  });

  app.post('/api/admin/tags', requireAuth(['admin', 'editor']), (req, res) => {
    const { name } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Tag name must be at least 2 characters.' });
      return;
    }
    const db = store.read();
    const slug = ensureUniqueSlug(name, db.tags.map((t) => t.slug));
    let createdId = 0;
    store.mutate((draftDb) => {
      draftDb.counters.tag += 1;
      createdId = draftDb.counters.tag;
      draftDb.tags.push({ id: createdId, name: name.trim(), slug });
    });
    res.status(201).json({ tag: store.read().tags.find((t) => t.id === createdId) });
  });

  app.delete('/api/admin/tags/:id', requireAuth(['admin', 'editor']), (req, res) => {
    const id = Number(req.params.id);
    store.mutate((draftDb) => {
      draftDb.tags = draftDb.tags.filter((t) => t.id !== id);
    });
    res.json({ deleted: true });
  });

  // =========================================================================
  // AI Content Generator Routes (Server-Side Gemini API)
  // =========================================================================
  app.post('/api/ai/ideas', requireAuth(['admin', 'editor']), async (req, res) => {
    const { categoryId, focusNote } = req.body ?? {};
    const db = store.read();
    const cat = db.categories.find((c) => c.id === Number(categoryId)) ?? db.categories[0];

    try {
      const ideas = await generateTopicIdeas(cat.name, typeof focusNote === 'string' ? focusNote.trim() : '');
      res.json({ ideas });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate topic ideas.';
      res.status(503).json({ error: msg });
    }
  });

  app.post('/api/ai/generate', requireAuth(['admin', 'editor']), async (req: AuthedRequest, res) => {
    const { topic, categoryId, tone, targetKeywords, saveAs = 'pending_review' } = req.body ?? {};
    if (typeof topic !== 'string' || topic.trim().length < 5) {
      res.status(400).json({ error: 'Enter a topic at least 5 characters long.' });
      return;
    }

    const db = store.read();
    const cat = db.categories.find((c) => c.id === Number(categoryId)) ?? db.categories[0];

    try {
      const generated = await generateStructuredArticle({
        topic: topic.trim(),
        categoryName: cat.name,
        tone: typeof tone === 'string' ? tone.trim() : undefined,
        targetKeywords: Array.isArray(targetKeywords) ? targetKeywords.map(String) : undefined,
      });

      const validation = validateArticleDraft({
        title: generated.title || '',
        excerpt: generated.excerpt || '',
        content: generated.content || '',
        metaDescription: generated.metaDescription || '',
        keywords: generated.keywords || [],
      });

      // Enforce human-in-the-loop: AI drafts NEVER auto-publish
      const targetStatus: ArticleStatus =
        !validation.valid ? 'draft' : saveAs === 'draft' ? 'draft' : 'pending_review';

      const finalSlug = ensureUniqueSlug(generated.title || topic, db.articles.map((a) => a.slug));
      const now = new Date().toISOString();
      let savedArticle!: Article;

      store.mutate((draftDb) => {
        draftDb.counters.article += 1;
        savedArticle = {
          id: draftDb.counters.article,
          authorName: `${req.session?.name || 'Editor'} (AI Assisted)`,
          categoryId: cat.id,
          categoryName: cat.name,
          categorySlug: cat.slug,
          title: generated.title.trim(),
          slug: finalSlug,
          excerpt: generated.excerpt.trim(),
          content: generated.content.trim(),
          metaTitle: (generated.metaTitle || generated.title).trim(),
          metaDescription: generated.metaDescription.trim(),
          keywords: generated.keywords || [],
          tags: generated.tags || [],
          canonicalUrl: `/article/${finalSlug}`,
          featuredImage: '',
          status: targetStatus,
          isAiGenerated: true,
          aiModel: 'gemini-4-hydrogen',
          validationNotes:
            validation.errors.length > 0
              ? validation.errors
              : validation.warnings.length > 0
                ? validation.warnings
                : ['Passed automated validation; awaiting human approval.'],
          reviewedBy: null,
          reviewedAt: null,
          scheduledAt: null,
          publishedAt: null,
          viewCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        draftDb.articles.unshift(savedArticle);

        draftDb.counters.log += 1;
        draftDb.automationLogs.unshift({
          id: draftDb.counters.log,
          workflowName: 'AI Content Generator',
          eventType: validation.valid ? 'ai_draft_queued' : 'ai_draft_quarantined',
          status: validation.valid ? 'success' : 'warning',
          articleId: savedArticle.id,
          message: validation.valid
            ? `Generated "${savedArticle.title}" and saved as ${targetStatus}.`
            : `Generated "${savedArticle.title}" with validation warnings; quarantined as draft.`,
          createdAt: now,
        });
      });

      if (db.settings.telegramNotificationsEnabled && targetStatus === 'pending_review') {
        await sendTelegramNotification(`AutoPublish Review Needed: "${savedArticle.title}" is awaiting editorial approval.`);
      }

      res.status(201).json({ article: savedArticle, validation });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI generation failed.';
      store.mutate((draftDb) => {
        draftDb.counters.log += 1;
        draftDb.automationLogs.unshift({
          id: draftDb.counters.log,
          workflowName: 'AI Content Generator',
          eventType: 'generation_error',
          status: 'error',
          articleId: null,
          message: msg.slice(0, 180),
          createdAt: new Date().toISOString(),
        });
      });
      res.status(503).json({ error: msg });
    }
  });

  // =========================================================================
  // Ad Placements, Settings, Backup, & n8n Webhook Routes
  // =========================================================================
  app.put('/api/admin/ads/:id', requireAuth(['admin']), (req, res) => {
    const id = Number(req.params.id);
    const { isEnabled, embedCode, provider } = req.body ?? {};
    const db = store.read();
    if (!db.adPlacements.some((a) => a.id === id)) {
      res.status(404).json({ error: 'Ad placement slot not found.' });
      return;
    }

    let updated;
    store.mutate((draftDb) => {
      const slot = draftDb.adPlacements.find((a) => a.id === id)!;
      if (typeof isEnabled === 'boolean') slot.isEnabled = isEnabled;
      if (typeof embedCode === 'string') slot.embedCode = embedCode.trim();
      if (typeof provider === 'string' && provider.trim()) slot.provider = provider.trim();
      slot.updatedAt = new Date().toISOString();
      updated = slot;
    });
    res.json({ adPlacement: updated });
  });

  app.put('/api/admin/settings', requireAuth(['admin']), (req, res) => {
    const body = req.body ?? {};
    store.mutate((draftDb) => {
      if (typeof body.siteName === 'string' && body.siteName.trim()) {
        draftDb.settings.siteName = body.siteName.trim().slice(0, 80);
      }
      if (typeof body.siteTagline === 'string') {
        draftDb.settings.siteTagline = body.siteTagline.trim().slice(0, 220);
      }
      if (typeof body.siteUrl === 'string' && body.siteUrl.trim()) {
        const clean = sanitizeUrl(body.siteUrl.trim());
        if (clean) draftDb.settings.siteUrl = clean;
      }
      if (typeof body.requireHumanApproval === 'boolean') {
        draftDb.settings.requireHumanApproval = body.requireHumanApproval;
      }
      if (typeof body.gaMeasurementId === 'string') {
        draftDb.settings.gaMeasurementId = body.gaMeasurementId.trim().slice(0, 40);
      }
      if (typeof body.gscVerificationCode === 'string') {
        draftDb.settings.gscVerificationCode = body.gscVerificationCode.trim().slice(0, 120);
      }
      if (typeof body.telegramNotificationsEnabled === 'boolean') {
        draftDb.settings.telegramNotificationsEnabled = body.telegramNotificationsEnabled;
      }
      if (typeof body.adsterraAccountApproved === 'boolean') {
        draftDb.settings.adsterraAccountApproved = body.adsterraAccountApproved;
      }
    });
    res.json({ settings: store.read().settings });
  });

  app.get('/api/admin/export-backup', requireAuth(['admin']), (_req, res) => {
    const db = store.read();
    const safeBackup = {
      exportedAt: new Date().toISOString(),
      categories: db.categories,
      tags: db.tags,
      articles: db.articles,
      adPlacements: db.adPlacements,
      settings: db.settings,
      automationLogs: db.automationLogs,
    };
    res.setHeader('Content-Disposition', 'attachment; filename="autopublish-backup.json"');
    res.json(safeBackup);
  });

  // n8n / External Automation Webhook Endpoint
  app.post('/api/webhook', async (req, res) => {
    const webhookSecret = (process.env.WEBHOOK_SECRET ?? '').trim();
    const authHeader = String(req.headers.authorization || '');
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';

    // Allow either valid WEBHOOK_SECRET or authenticated admin session
    const session = getSessionFromRequest(req);
    const secretOk = Boolean(webhookSecret && bearer && constantTimeEqual(bearer, webhookSecret));
    if (!secretOk && (!session || !['admin', 'editor'].includes(session.role))) {
      res.status(401).json({ error: 'Unauthorized webhook request.' });
      return;
    }

    const { title, excerpt, content, categorySlug, metaDescription, keywords } = req.body ?? {};
    if (typeof title !== 'string' || typeof content !== 'string') {
      res.status(400).json({ error: 'Webhook payload must include title and content.' });
      return;
    }

    const db = store.read();
    const cat = db.categories.find((c) => c.slug === categorySlug) ?? db.categories[0];
    const cleanExcerpt =
      typeof excerpt === 'string' && excerpt.trim().length > 0 ? excerpt.trim() : content.trim().slice(0, 180);

    const validation = validateArticleDraft({
      title,
      excerpt: cleanExcerpt,
      content,
      metaDescription: typeof metaDescription === 'string' ? metaDescription : cleanExcerpt,
      keywords: Array.isArray(keywords) ? keywords.map(String) : [],
    });

    // Always force pending_review or draft from automated webhooks
    const status: ArticleStatus = validation.valid ? 'pending_review' : 'draft';
    const finalSlug = ensureUniqueSlug(title, db.articles.map((a) => a.slug));
    const now = new Date().toISOString();
    let created!: Article;

    store.mutate((draftDb) => {
      draftDb.counters.article += 1;
      created = {
        id: draftDb.counters.article,
        authorName: 'n8n Automation Webhook',
        categoryId: cat.id,
        categoryName: cat.name,
        categorySlug: cat.slug,
        title: title.trim(),
        slug: finalSlug,
        excerpt: cleanExcerpt,
        content: content.trim(),
        metaTitle: title.trim(),
        metaDescription: (typeof metaDescription === 'string' && metaDescription.trim()) || cleanExcerpt.slice(0, 160),
        keywords: Array.isArray(keywords) ? keywords.map(String) : [],
        tags: [],
        canonicalUrl: `/article/${finalSlug}`,
        featuredImage: '',
        status,
        isAiGenerated: true,
        aiModel: 'n8n-pipeline',
        validationNotes:
          validation.errors.length > 0 ? validation.errors : ['Ingested via n8n webhook; awaiting human approval.'],
        reviewedBy: null,
        reviewedAt: null,
        scheduledAt: null,
        publishedAt: null,
        viewCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      draftDb.articles.unshift(created);
      draftDb.counters.log += 1;
      draftDb.automationLogs.unshift({
        id: draftDb.counters.log,
        workflowName: 'n8n Webhook Receiver',
        eventType: status === 'pending_review' ? 'webhook_queued' : 'webhook_quarantined',
        status: validation.valid ? 'success' : 'warning',
        articleId: created.id,
        message: `Webhook ingested "${created.title}" as ${status}.`,
        createdAt: now,
      });
    });

    if (db.settings.telegramNotificationsEnabled && status === 'pending_review') {
      await sendTelegramNotification(`n8n Webhook Queued: "${created.title}" is pending human review.`);
    }

    res.status(201).json({ article: created, validation });
  });

  // =========================================================================
  // Vite Dev Middleware or Static Production Build
  // =========================================================================
  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AutoPublish server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AutoPublish server:', err);
  process.exit(1);
});
