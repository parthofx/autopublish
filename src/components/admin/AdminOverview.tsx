import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { Article, AutomationLog, DashboardStats } from '../../shared/types';

interface AdminOverviewProps {
  stats: DashboardStats;
  articles: Article[];
  recentLogs: AutomationLog[];
  onApproveArticle: (id: number) => Promise<void>;
  onNavigateTab: (tab: 'overview' | 'articles' | 'generator' | 'analytics' | 'ads' | 'automation') => void;
}

export function AdminOverview({
  stats,
  articles,
  recentLogs,
  onApproveArticle,
  onNavigateTab,
}: AdminOverviewProps) {
  const pendingQueue = articles.filter((a) => a.status === 'pending_review');

  const kpis = [
    { label: 'Total Articles', value: stats.totalArticles.toString() },
    { label: 'Published Articles', value: stats.publishedArticles.toString() },
    { label: 'Draft Articles', value: stats.draftArticles.toString() },
    { label: 'Pending Reviews', value: stats.pendingReviews.toString() },
    { label: 'AI Generated Articles', value: stats.aiGeneratedArticles.toString() },
    { label: 'Website Visitors', value: stats.websiteVisitors.toString() },
    { label: 'Page Views', value: stats.pageViews.toString() },
    {
      label: 'Estimated Revenue',
      value: stats.estimatedRevenue !== null ? `$${stats.estimatedRevenue.toFixed(2)}` : 'Not connected',
      subtext: stats.enabledAdSlots > 0 ? 'Awaiting reporting API' : 'No active ad slots',
    },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Grid */}
      <section aria-label="Platform metrics">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((item) => (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{item.label}</p>
              <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
                {item.value}
              </p>
              {item.subtext && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{item.subtext}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Automation Status + Review Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Pending Editorial Approvals
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('articles')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
            >
              Manage All Articles
            </button>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                No articles are waiting in the review queue.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('generator')}
                className="px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
              >
                Generate New AI Draft
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {pendingQueue.map((article) => (
                <div key={article.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                      <span>{article.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{article.isAiGenerated ? `AI (${article.aiModel})` : 'Manual'}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {article.title}
                    </h3>
                    {article.validationNotes[0] && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{article.validationNotes[0]}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onApproveArticle(article.id)}
                    className="px-3.5 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Approve &amp; Publish
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Automation Status</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              {stats.automationStatus === 'Healthy' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : stats.automationStatus === 'Attention' ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              ) : (
                <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              )}
              {stats.automationStatus}
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-80 overflow-y-auto">
            {recentLogs.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 dark:text-slate-400">No workflow events recorded yet.</p>
            ) : (
              recentLogs.slice(0, 8).map((log) => (
                <div key={log.id} className="px-5 py-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{log.workflowName}</span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{log.message}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
