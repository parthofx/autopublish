import type {
  AdPlacement,
  AiIdeaItem,
  AnalyticsSummary,
  Article,
  AutomationLog,
  Category,
  DashboardStats,
  SiteSettings,
  Tag,
  User,
} from '../shared/types';

export interface AuthSessionState {
  token: string;
  csrfToken: string;
  user: Pick<User, 'id' | 'name' | 'email' | 'role'>;
}

export interface AuthStatusResponse {
  authenticated: boolean;
  user: Pick<User, 'id' | 'name' | 'email' | 'role'> | null;
  csrfToken: string | null;
  needsSetup: boolean;
  envPasscodeActive: boolean;
}

export interface PublicBootstrapResponse {
  articles: Article[];
  categories: Category[];
  tags: Tag[];
  adPlacements: Array<Pick<AdPlacement, 'id' | 'slotKey' | 'label' | 'position' | 'provider' | 'embedCode'>>;
  settings: SiteSettings;
}

export interface AdminOverviewResponse {
  stats: DashboardStats;
  recentLogs: AutomationLog[];
  articles: Article[];
  categories: Category[];
  tags: Tag[];
  adPlacements: AdPlacement[];
  settings: SiteSettings;
  analyticsSummary: AnalyticsSummary;
  telegramConfigured: boolean;
  webhookSecretConfigured: boolean;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

function authHeaders(session: AuthSessionState, includeJson = true): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.token}`,
    'X-CSRF-Token': session.csrfToken,
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

export const api = {
  async getPublicBootstrap(): Promise<PublicBootstrapResponse> {
    const res = await fetch('/api/public/bootstrap');
    return parseJson<PublicBootstrapResponse>(res);
  },

  async getPublishedArticle(slug: string): Promise<{ article: Article; related: Article[] }> {
    const res = await fetch(`/api/public/articles/${encodeURIComponent(slug)}`);
    return parseJson<{ article: Article; related: Article[] }>(res);
  },

  async trackView(payload: { articleId?: number; path: string; referrerHost?: string }): Promise<void> {
    await fetch('/api/public/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => undefined);
  },

  async getAuthStatus(token?: string): Promise<AuthStatusResponse> {
    const res = await fetch('/api/auth/status', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return parseJson<AuthStatusResponse>(res);
  },

  async setupAdmin(payload: { name: string; email: string; password: string }): Promise<AuthSessionState> {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson<AuthSessionState>(res);
  },

  async login(payload: { email: string; password: string }): Promise<AuthSessionState> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson<AuthSessionState>(res);
  },

  async logout(token: string): Promise<void> {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  },

  async getAdminOverview(session: AuthSessionState): Promise<AdminOverviewResponse> {
    const res = await fetch('/api/admin/overview', {
      headers: authHeaders(session, false),
    });
    return parseJson<AdminOverviewResponse>(res);
  },

  async createArticle(session: AuthSessionState, payload: Record<string, unknown>): Promise<{ article: Article }> {
    const res = await fetch('/api/admin/articles', {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ article: Article }>(res);
  },

  async updateArticle(
    session: AuthSessionState,
    id: number,
    payload: Record<string, unknown>
  ): Promise<{ article: Article }> {
    const res = await fetch(`/api/admin/articles/${id}`, {
      method: 'PUT',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ article: Article }>(res);
  },

  async approveArticle(
    session: AuthSessionState,
    id: number,
    payload: { action: 'publish' | 'schedule'; scheduledAt?: string }
  ): Promise<{ article: Article }> {
    const res = await fetch(`/api/admin/articles/${id}/approve`, {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ article: Article }>(res);
  },

  async deleteArticle(session: AuthSessionState, id: number): Promise<void> {
    const res = await fetch(`/api/admin/articles/${id}`, {
      method: 'DELETE',
      headers: authHeaders(session, false),
    });
    await parseJson<{ deleted: boolean }>(res);
  },

  async createCategory(session: AuthSessionState, payload: { name: string; description: string }): Promise<void> {
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    await parseJson(res);
  },

  async deleteCategory(session: AuthSessionState, id: number): Promise<void> {
    const res = await fetch(`/api/admin/categories/${id}`, {
      method: 'DELETE',
      headers: authHeaders(session, false),
    });
    await parseJson(res);
  },

  async createTag(session: AuthSessionState, name: string): Promise<void> {
    const res = await fetch('/api/admin/tags', {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify({ name }),
    });
    await parseJson(res);
  },

  async deleteTag(session: AuthSessionState, id: number): Promise<void> {
    const res = await fetch(`/api/admin/tags/${id}`, {
      method: 'DELETE',
      headers: authHeaders(session, false),
    });
    await parseJson(res);
  },

  async generateIdeas(
    session: AuthSessionState,
    payload: { categoryId: number; focusNote: string }
  ): Promise<{ ideas: AiIdeaItem[] }> {
    const res = await fetch('/api/ai/ideas', {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ ideas: AiIdeaItem[] }>(res);
  },

  async generateArticle(
    session: AuthSessionState,
    payload: {
      topic: string;
      categoryId: number;
      tone?: string;
      targetKeywords?: string[];
      saveAs: 'pending_review' | 'draft';
    }
  ): Promise<{ article: Article }> {
    const res = await fetch('/api/ai/generate', {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ article: Article }>(res);
  },

  async updateAdPlacement(
    session: AuthSessionState,
    id: number,
    payload: { isEnabled?: boolean; embedCode?: string; provider?: string }
  ): Promise<void> {
    const res = await fetch(`/api/admin/ads/${id}`, {
      method: 'PUT',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    await parseJson(res);
  },

  async updateSettings(session: AuthSessionState, payload: Partial<SiteSettings>): Promise<{ settings: SiteSettings }> {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ settings: SiteSettings }>(res);
  },

  async triggerWebhookTest(
    session: AuthSessionState,
    payload: {
      title: string;
      categorySlug: string;
      excerpt: string;
      content: string;
      keywords: string[];
    }
  ): Promise<{ article: Article }> {
    const res = await fetch('/api/webhook', {
      method: 'POST',
      headers: authHeaders(session),
      body: JSON.stringify(payload),
    });
    return parseJson<{ article: Article }>(res);
  },

  async downloadBackup(session: AuthSessionState): Promise<string> {
    const res = await fetch('/api/admin/export-backup', {
      headers: authHeaders(session, false),
    });
    if (!res.ok) throw new Error('Failed to export database backup.');
    return res.text();
  },
};
