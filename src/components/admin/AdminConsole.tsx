import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Moon,
  Sparkles,
  Sun,
  Workflow,
} from 'lucide-react';
import { api, type AdminOverviewResponse, type AuthSessionState } from '../../api/client';
import { AdsManagerView } from './AdsManagerView';
import { AdminOverview } from './AdminOverview';
import { AiGeneratorView } from './AiGeneratorView';
import { AnalyticsSeoView } from './AnalyticsSeoView';
import { ArticlesManagerView } from './ArticlesManagerView';
import { AutomationSetupView } from './AutomationSetupView';

type AdminTab = 'overview' | 'articles' | 'generator' | 'analytics' | 'ads' | 'automation';

interface AdminConsoleProps {
  session: AuthSessionState;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onExitToPublic: () => void;
  onLogout: () => void;
  onPublicDataChanged: () => Promise<void>;
}

export function AdminConsole({
  session,
  darkMode,
  onToggleDarkMode,
  onExitToPublic,
  onLogout,
  onPublicDataChanged,
}: AdminConsoleProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setError('');
    try {
      const res = await api.getAdminOverview(session);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function refreshAll() {
    await loadOverview();
    await onPublicDataChanged();
  }

  async function handleQuickApprove(id: number) {
    await api.approveArticle(session, id, { action: 'publish' });
    await refreshAll();
  }

  const navItems: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'articles', label: 'Articles & Review', icon: FileText },
    { key: 'generator', label: 'AI Generator', icon: Sparkles },
    { key: 'analytics', label: 'Analytics & SEO', icon: BarChart3 },
    { key: 'ads', label: 'Ad Placements', icon: Megaphone },
    { key: 'automation', label: 'Automation & Setup', icon: Workflow },
  ];

  const activeLabel = navItems.find((n) => n.key === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between">
        <div>
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="font-display text-xl font-bold tracking-tight">AutoPublish</span>
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <nav aria-label="Admin sections" className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-left whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 text-xs">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{session.user.name}</p>
            <p className="text-slate-500 dark:text-slate-400 truncate">
              {session.user.email} · {session.user.role}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExitToPublic}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              Public Site
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out of admin console"
              className="p-2 border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Admin Console</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{activeLabel}</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitToPublic}
              className="lg:hidden px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 cursor-pointer"
            >
              Public Site
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('generator')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              AI Draft Studio
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
          {loading && !data ? (
            <div className="space-y-4">
              <div className="h-24 bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="h-64 bg-slate-200 dark:bg-slate-800 animate-pulse" />
            </div>
          ) : error && !data ? (
            <div role="alert" className="border border-red-300 bg-red-50 p-5 text-sm text-red-700">
              {error}
            </div>
          ) : data ? (
            <>
              {activeTab === 'overview' && (
                <AdminOverview
                  stats={data.stats}
                  articles={data.articles}
                  recentLogs={data.recentLogs}
                  onApproveArticle={handleQuickApprove}
                  onNavigateTab={setActiveTab}
                />
              )}
              {activeTab === 'articles' && (
                <ArticlesManagerView
                  session={session}
                  articles={data.articles}
                  categories={data.categories}
                  tags={data.tags}
                  onRefresh={refreshAll}
                />
              )}
              {activeTab === 'generator' && (
                <AiGeneratorView
                  session={session}
                  categories={data.categories}
                  onGenerated={async () => {
                    await refreshAll();
                  }}
                  onOpenReview={() => setActiveTab('articles')}
                />
              )}
              {activeTab === 'analytics' && (
                <AnalyticsSeoView
                  analytics={data.analyticsSummary}
                  articles={data.articles}
                  settings={data.settings}
                />
              )}
              {activeTab === 'ads' && (
                <AdsManagerView
                  session={session}
                  adPlacements={data.adPlacements}
                  onRefresh={refreshAll}
                />
              )}
              {activeTab === 'automation' && (
                <AutomationSetupView
                  session={session}
                  settings={data.settings}
                  categories={data.categories}
                  logs={data.recentLogs}
                  telegramConfigured={data.telegramConfigured}
                  webhookSecretConfigured={data.webhookSecretConfigured}
                  onRefresh={refreshAll}
                />
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
