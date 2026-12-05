import { useCallback, useEffect, useState } from 'react';
import { api, type AuthSessionState, type AuthStatusResponse, type PublicBootstrapResponse } from './api/client';
import { ArticleReader } from './components/ArticleReader';
import { PublicPublication } from './components/PublicPublication';
import { AdminAuthGate } from './components/admin/AdminAuthGate';
import { AdminConsole } from './components/admin/AdminConsole';
import type { Article } from './shared/types';

type AppRoute =
  | { kind: 'public' }
  | { kind: 'article'; slug: string }
  | { kind: 'admin' };

function readInitialRoute(): AppRoute {
  const params = new URLSearchParams(window.location.search);
  if (params.get('view') === 'admin') return { kind: 'admin' };
  const slug = params.get('article');
  if (slug) return { kind: 'article', slug };
  return { kind: 'public' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readInitialRoute);
  const [publicData, setPublicData] = useState<PublicBootstrapResponse | null>(null);
  const [activeArticle, setActiveArticle] = useState<{ article: Article; related: Article[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Session held strictly in React state memory (never localStorage/sessionStorage)
  const [session, setSession] = useState<AuthSessionState | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const loadPublic = useCallback(async () => {
    try {
      const data = await api.getPublicBootstrap();
      setPublicData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load publication.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPublic();
    api.trackView({ path: '/', referrerHost: document.referrer ? new URL(document.referrer).hostname : 'Direct' });
  }, [loadPublic]);

  const openAdmin = useCallback(async () => {
    setRoute({ kind: 'admin' });
    const status = await api.getAuthStatus(session?.token);
    setAuthStatus(status);
  }, [session?.token]);

  useEffect(() => {
    if (route.kind === 'admin' && !authStatus) {
      api.getAuthStatus(session?.token).then(setAuthStatus).catch(() => undefined);
    }
  }, [route.kind, authStatus, session?.token]);

  const openArticle = useCallback(async (slug: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPublishedArticle(slug);
      setActiveArticle(res);
      setRoute({ kind: 'article', slug });
      api.trackView({
        articleId: res.article.id,
        path: `/article/${res.article.slug}`,
        referrerHost: document.referrer ? new URL(document.referrer).hostname : 'Direct',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Article unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (route.kind === 'article' && !activeArticle) {
      openArticle(route.slug);
    }
  }, [route, activeArticle, openArticle]);

  async function handleLogout() {
    if (session?.token) {
      await api.logout(session.token);
    }
    setSession(null);
    const nextStatus = await api.getAuthStatus();
    setAuthStatus(nextStatus);
    setRoute({ kind: 'public' });
  }

  if (route.kind === 'admin') {
    if (!session) {
      if (!authStatus) {
        return (
          <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
            Checking administrator session...
          </div>
        );
      }
      return (
        <AdminAuthGate
          authStatus={authStatus}
          onAuthenticated={(newSession) => {
            setSession(newSession);
          }}
          onBackToSite={() => {
            setRoute({ kind: 'public' });
            loadPublic();
          }}
        />
      );
    }

    return (
      <AdminConsole
        session={session}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onExitToPublic={() => {
          setDarkMode(false);
          setRoute({ kind: 'public' });
          loadPublic();
        }}
        onLogout={handleLogout}
        onPublicDataChanged={loadPublic}
      />
    );
  }

  if (loading && !publicData) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-stone-600">
        Loading AutoPublish...
      </div>
    );
  }

  if (error && !publicData) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="border border-red-300 bg-red-50 p-6 max-w-md text-sm text-red-700">{error}</div>
      </div>
    );
  }

  if (!publicData) return null;

  if (route.kind === 'article' && activeArticle) {
    return (
      <ArticleReader
        article={activeArticle.article}
        related={activeArticle.related}
        adPlacements={publicData.adPlacements}
        settings={publicData.settings}
        onBack={() => {
          setActiveArticle(null);
          setRoute({ kind: 'public' });
          loadPublic();
        }}
        onSelectArticle={openArticle}
        onOpenAdmin={openAdmin}
      />
    );
  }

  return (
    <PublicPublication
      articles={publicData.articles}
      categories={publicData.categories}
      adPlacements={publicData.adPlacements}
      settings={publicData.settings}
      onSelectArticle={openArticle}
      onOpenAdmin={openAdmin}
    />
  );
}
