import { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { buildRobotsTxt, buildSitemapXml } from '../../shared/editorialLogic';
import type { AnalyticsSummary, Article, SiteSettings } from '../../shared/types';

interface AnalyticsSeoViewProps {
  analytics: AnalyticsSummary;
  articles: Article[];
  settings: SiteSettings;
}

export function AnalyticsSeoView({ analytics, articles, settings }: AnalyticsSeoViewProps) {
  const maxViews = Math.max(1, ...analytics.dailyViews.map((d) => d.views));
  const sitemapXml = useMemo(() => buildSitemapXml(articles, settings.siteUrl), [articles, settings.siteUrl]);
  const robotsTxt = useMemo(() => buildRobotsTxt(settings.siteUrl), [settings.siteUrl]);

  return (
    <div className="space-y-8">
      {/* Genuine Traffic Overview */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Recorded Page Views</p>
          <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {analytics.totalPageViews}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Unique Visitors (30d)</p>
          <p className="font-mono-tabular text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {analytics.monthlyVisitors}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Google Analytics 4</p>
          <p className="font-mono-tabular text-sm font-medium text-slate-900 dark:text-slate-100 mt-1">
            {settings.gaMeasurementId || 'Not configured'}
          </p>
        </div>
      </section>

      {/* Daily Views Bar Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Daily Views &amp; Visitors (First-Party Telemetry)
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">Zero fabricated traffic</span>
        </div>

        {analytics.dailyViews.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No reader visits recorded yet. Open a published article on the public site to record live views.
            </p>
          </div>
        ) : (
          <div className="flex items-end gap-3 h-44 pt-4">
            {analytics.dailyViews.map((day) => {
              const heightPct = Math.max(8, Math.round((day.views / maxViews) * 100));
              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span className="font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                    {day.views}
                  </span>
                  <div className="w-full max-w-[40px] bg-slate-100 dark:bg-slate-800 h-28 flex items-end">
                    <div
                      className="w-full bg-slate-900 dark:bg-slate-200 transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[10px] text-slate-500 truncate w-full text-center">
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Popular Articles + Traffic Sources + Countries */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Popular Published Articles</h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {analytics.popularArticles.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{item.title}</p>
                  <p className="text-slate-500">{item.categoryName}</p>
                </div>
                <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                  {item.views} views
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Traffic Sources</h3>
          {analytics.trafficSources.length === 0 ? (
            <p className="text-xs text-slate-500">No referrer events yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {analytics.trafficSources.map((s) => (
                <li key={s.source} className="py-2 flex items-center justify-between">
                  <span className="truncate">{s.source}</span>
                  <span className="font-mono-tabular font-medium">{s.visits}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Region / Country</h3>
          {analytics.countries.length === 0 ? (
            <p className="text-xs text-slate-500">No regional data recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {analytics.countries.map((c) => (
                <li key={c.countryCode} className="py-2 flex items-center justify-between">
                  <span>{c.countryCode}</span>
                  <span className="font-mono-tabular font-medium">{c.visits}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Live XML Sitemap & Robots.txt Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Dynamic XML Sitemap (Published Only)
            </h3>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs underline underline-offset-4 text-slate-600 dark:text-slate-300"
            >
              Open /sitemap.xml
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <pre className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-[11px] font-mono-tabular overflow-x-auto max-h-56">
            {sitemapXml}
          </pre>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Robots.txt Directives</h3>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs underline underline-offset-4 text-slate-600 dark:text-slate-300"
            >
              Open /robots.txt
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <pre className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-[11px] font-mono-tabular overflow-x-auto">
            {robotsTxt}
          </pre>
        </section>
      </div>
    </div>
  );
}
