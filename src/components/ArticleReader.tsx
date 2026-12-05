import { useMemo, useState } from 'react';
import { ArrowLeft, Code2 } from 'lucide-react';
import { estimateReadingTimeMinutes } from '../shared/editorialLogic';
import type { AdPlacement, Article, SiteSettings } from '../shared/types';
import { AdSlotBanner } from './PublicPublication';

interface ArticleReaderProps {
  article: Article;
  related: Article[];
  adPlacements: Array<Pick<AdPlacement, 'id' | 'slotKey' | 'label' | 'position' | 'provider' | 'embedCode'>>;
  settings: SiteSettings;
  onBack: () => void;
  onSelectArticle: (slug: string) => void;
  onOpenAdmin: () => void;
}

export function ArticleReader({
  article,
  related,
  adPlacements,
  settings,
  onBack,
  onSelectArticle,
  onOpenAdmin,
}: ArticleReaderProps) {
  const [showSeoInspector, setShowSeoInspector] = useState(false);

  const blocks = useMemo(() => {
    return article.content
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);
  }, [article.content]);

  const jsonLd = useMemo(() => {
    const cleanBase = settings.siteUrl.replace(/\/+$/, '');
    return JSON.stringify(
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.metaTitle || article.title,
        description: article.metaDescription || article.excerpt,
        author: {
          '@type': 'Person',
          name: article.authorName,
        },
        publisher: {
          '@type': 'Organization',
          name: settings.siteName,
        },
        datePublished: article.publishedAt || article.createdAt,
        dateModified: article.updatedAt,
        mainEntityOfPage: `${cleanBase}/article/${article.slug}`,
      },
      null,
      2
    );
  }, [article, settings]);

  const inArticleAd = adPlacements.find((a) => a.position === 'in_article');
  const sidebarAd = adPlacements.find((a) => a.position === 'sidebar');

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900">
      <header className="border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-stone-700 hover:text-stone-900 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            All Dispatches
          </button>

          <span className="font-display text-lg font-bold text-stone-900 truncate">{settings.siteName}</span>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="px-4 py-2 text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin Console
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Primary Reading Column (70%) */}
          <article className="lg:col-span-8">
            <header className="pb-8 border-b border-stone-200 mb-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-4">
                <span className="font-semibold text-stone-800">{article.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {article.publishedAt
                    ? new Date(article.publishedAt).toLocaleDateString('en-US', {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'Draft'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{estimateReadingTimeMinutes(article.content)} min read</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{article.viewCount} views</span>
              </div>

              <h1 className="font-display text-3xl lg:text-5xl font-semibold text-stone-900 leading-tight mb-5 [text-wrap:balance]">
                {article.title}
              </h1>

              <p className="text-lg text-stone-600 leading-relaxed mb-6 max-w-2xl">{article.excerpt}</p>

              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-stone-500">
                <span>
                  By <strong className="font-semibold text-stone-800">{article.authorName}</strong>
                  {article.reviewedBy ? ` · Reviewed by ${article.reviewedBy}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSeoInspector((v) => !v)}
                  aria-expanded={showSeoInspector}
                  className="inline-flex items-center gap-1.5 text-stone-600 hover:text-stone-900 underline underline-offset-4 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {showSeoInspector ? 'Hide SEO & Schema' : 'Inspect SEO & JSON-LD'}
                </button>
              </div>
            </header>

            {showSeoInspector && (
              <section
                aria-label="SEO and structured data metadata"
                className="mb-8 border border-stone-300 bg-white p-5 text-xs space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="block text-stone-500 uppercase tracking-wider mb-1">Canonical URL</span>
                    <code className="font-mono-tabular text-stone-900 break-all">
                      {settings.siteUrl.replace(/\/+$/, '')}
                      {article.canonicalUrl}
                    </code>
                  </div>
                  <div>
                    <span className="block text-stone-500 uppercase tracking-wider mb-1">SEO Title</span>
                    <span className="text-stone-900">{article.metaTitle}</span>
                  </div>
                </div>
                <div>
                  <span className="block text-stone-500 uppercase tracking-wider mb-1">Meta Description</span>
                  <span className="text-stone-700">{article.metaDescription}</span>
                </div>
                <div>
                  <span className="block text-stone-500 uppercase tracking-wider mb-1">JSON-LD Structured Data</span>
                  <pre className="bg-stone-50 border border-stone-200 p-3 overflow-x-auto font-mono-tabular text-[11px] text-stone-800">
                    {jsonLd}
                  </pre>
                </div>
              </section>
            )}

            {article.featuredImage && (
              <figure className="mb-10">
                <div className="aspect-[16/9] w-full overflow-hidden border border-stone-200 bg-stone-100">
                  <img
                    src={article.featuredImage}
                    alt={article.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="text-xs text-stone-500 italic mt-2">
                  Editorial photography — {article.categoryName}
                </figcaption>
              </figure>
            )}

            {/* Safe Prose Rendering (no raw HTML injection) */}
            <div className="max-w-2xl space-y-5 text-base lg:text-[17px] leading-[1.8] text-stone-800">
              {blocks.map((block, idx) => {
                if (block.startsWith('## ')) {
                  return (
                    <h2 key={idx} className="font-display text-2xl font-semibold text-stone-900 pt-4 pb-1">
                      {block.replace(/^##\s+/, '')}
                    </h2>
                  );
                }
                if (block.startsWith('### ')) {
                  return (
                    <h3 key={idx} className="font-display text-xl font-semibold text-stone-900 pt-2">
                      {block.replace(/^###\s+/, '')}
                    </h3>
                  );
                }
                if (idx === 0) {
                  return (
                    <p
                      key={idx}
                      className="first-letter:text-5xl first-letter:font-display first-letter:font-bold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none"
                    >
                      {block}
                    </p>
                  );
                }
                return <p key={idx}>{block}</p>;
              })}
            </div>

            <AdSlotBanner slot={inArticleAd} />

            {article.keywords.length > 0 && (
              <div className="mt-10 pt-6 border-t border-stone-200 text-xs text-stone-500">
                <span className="uppercase tracking-wider mr-3 text-stone-400">Indexed Keywords:</span>
                <span>{article.keywords.join(' · ')}</span>
              </div>
            )}
          </article>

          {/* Margin Sidebar (30%) */}
          <aside className="lg:col-span-4 space-y-8">
            <AdSlotBanner slot={sidebarAd} />

            <div className="border-t border-stone-300 pt-5">
              <h2 className="text-xs uppercase tracking-widest font-semibold text-stone-500 mb-4">
                Related Reading
              </h2>
              {related.length === 0 ? (
                <p className="text-sm text-stone-500">No related articles published yet.</p>
              ) : (
                <div className="divide-y divide-stone-200">
                  {related.map((item) => (
                    <div key={item.id} className="py-4 first:pt-0">
                      <span className="block text-xs text-stone-500 mb-1">{item.categoryName}</span>
                      <button
                        type="button"
                        onClick={() => onSelectArticle(item.slug)}
                        className="font-display text-base font-semibold text-stone-900 text-left hover:underline underline-offset-4 cursor-pointer"
                      >
                        {item.title}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
