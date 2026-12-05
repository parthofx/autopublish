export type UserRole = 'admin' | 'editor' | 'reviewer';

export type ArticleStatus = 'draft' | 'pending_review' | 'scheduled' | 'published' | 'archived';

export type AdPosition = 'header' | 'sidebar' | 'in_article' | 'footer';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export interface Article {
  id: number;
  authorName: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  tags: string[];
  canonicalUrl: string;
  featuredImage: string;
  status: ArticleStatus;
  isAiGenerated: boolean;
  aiModel: string | null;
  validationNotes: string[];
  reviewedBy: string | null;
  reviewedAt: string | null;
  scheduledAt: string | null;
  publishedAt: string | null;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationLog {
  id: number;
  workflowName: string;
  eventType: string;
  status: 'success' | 'warning' | 'error';
  articleId: number | null;
  message: string;
  createdAt: string;
}

export interface AnalyticsEvent {
  id: number;
  articleId: number | null;
  path: string;
  visitorHash: string;
  referrerHost: string;
  countryCode: string;
  recordedDate: string;
  createdAt: string;
}

export interface AdPlacement {
  id: number;
  slotKey: string;
  label: string;
  position: AdPosition;
  provider: string;
  embedCode: string;
  isEnabled: boolean;
  impressionsAuthorized: number;
  updatedAt: string;
}

export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  siteUrl: string;
  requireHumanApproval: boolean;
  gaMeasurementId: string;
  gscVerificationCode: string;
  telegramNotificationsEnabled: boolean;
  adsterraAccountApproved: boolean;
}

export interface DashboardStats {
  totalArticles: number;
  publishedArticles: number;
  draftArticles: number;
  pendingReviews: number;
  scheduledArticles: number;
  aiGeneratedArticles: number;
  websiteVisitors: number;
  pageViews: number;
  estimatedRevenue: number | null;
  automationStatus: 'Healthy' | 'Attention' | 'Idle';
  enabledAdSlots: number;
}

export interface AnalyticsSummary {
  dailyViews: Array<{ date: string; views: number; visitors: number }>;
  monthlyVisitors: number;
  totalPageViews: number;
  popularArticles: Array<{ id: number; title: string; slug: string; views: number; categoryName: string }>;
  trafficSources: Array<{ source: string; visits: number }>;
  countries: Array<{ countryCode: string; visits: number }>;
}

export interface AiIdeaItem {
  topic: string;
  angle: string;
  categorySlug: string;
  targetKeywords: string[];
}
