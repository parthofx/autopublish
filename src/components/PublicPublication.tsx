import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Search } from 'lucide-react';
import { estimateReadingTimeMinutes } from '../shared/editorialLogic';
import type { AdPlacement, Article, Category, SiteSettings } from '../shared/types';

interface PublicPublicationProps {
  articles: Article[];
  categories: Category[];
  adPlacements: Array<Pick<AdPlacement, 'id' | 'slotKey' | 'label' | 'position' | 'provider' | 'embedCode'>>;
  settings: SiteSettings;
  onSelectArticle: (slug: string) => void;
  onOpenAdmin: () => void;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Unpublished';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function CoverFrame({
  src,
  title,
  categoryName,
  aspectClass = 'aspect-[4/3]',
}: {
  src: string;
  title: string;
  categoryName: string;
  aspectClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${aspectClass} w-full bg-stone-100 border border-stone-200 flex flex-col justify-between p-6 text-stone-700`}
      >
        <div className="flex items-center justify-between text-xs uppercase tracking-widest text-stone-500">
          <span>{categoryName}</span>
          <BookOpen className="w-4 h-4 text-stone-400" aria-hidden="true" />
        </div>
        <div className="border-t border-stone-300 pt-3 flex items-center justify-between text-xs text-stone-500">
          <span>Text Dispatch</span>
          <span className="font-mono-tabular">Editorial Archive</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} w-full overflow-hidden bg-stone-100 border border-stone-200`}>
      <img
        src={src}
        alt={title}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}

export function AdSlotBanner({
  slot,
}: {
  slot: Pick<AdPlacement, 'id' | 'slotKey' | 'label' | 'position' | 'provider' | 'embedCode'> | undefined;
}) {
  if (!slot || !slot.embedCode.trim()) return null;
  return (
    <aside
      aria-label={`Sponsored placement: ${slot.label}`}
      className="my-6 border border-stone-200 bg-stone-50 px-5 py-4 text-xs text-stone-600"
    >
      <div className="flex items-center justify-between gap-4 mb-2">
        <span className="uppercase tracking-widest text-[11px] text-stone-500">
          Publisher Placement · {slot.provider}
        </span>
        <span className="font-mono-tabular text-[11px] text-stone-400">{slot.slotKey}</span>
      </div>
      <p className="text-stone-700 text-sm">
        Approved {slot.provider} slot ({slot.label}) configured for production HTML injection.
      </p>
    </aside>
  );
}

export function PublicPublication({
  articles,
  categories,
  adPlacements,
  settings,
  onSelectArticle,
  onOpenAdmin,
}: PublicPublicationProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const topCategories = categories.slice(0, 4);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((article) => {
      const catMatch = selectedCategory === 'all' || article.categorySlug === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.excerpt.toLowerCase().includes(q) ||
        article.keywords.some((k) => k.toLowerCase().includes(q)) ||
        article.categoryName.toLowerCase().includes(q)
      );
    });
  }, [articles, selectedCategory, searchQuery]);

  const leadArticle = filtered[0] ?? null;
  const secondaryArticles = filtered.slice(1);
  const headerAd = adPlacements.find((a) => a.position === 'header');
  const footerAd = adPlacements.find((a) => a.position === 'footer');

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="font-display text-2xl font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-900"
          >
            {settings.siteName}
          </button>

          <nav aria-label="Article categories" className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'text-stone-900 border-b border-stone-900'
                  : 'hover:text-stone-900'
              }`}
            >
              All Dispatches
            </button>
            {topCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                  selectedCategory === cat.slug
                    ? 'text-stone-900 border-b border-stone-900'
                    : 'hover:text-stone-900'
                }`}
              >
                {cat.name.split('&')[0].trim()}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 text-xs font-semibold tracking-wide bg-stone-900 text-stone-50 hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Console
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Masthead Descriptor & Live Search */}
        <section className="pb-8 border-b border-stone-200 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-widest text-stone-500 mb-2">
              Independent Technical &amp; Educational Journal
            </p>
            <h1 className="font-display text-3xl lg:text-4xl font-semibold text-stone-900 leading-tight [text-wrap:balance]">
              {settings.siteTagline}
            </h1>
          </div>

          <div className="w-full lg:w-80">
            <label htmlFor="public-search" className="sr-only">
              Search published articles
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="public-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics, keywords, categories..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-stone-300 text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-stone-900"
              />
            </div>
          </div>
        </section>

        {/* Mobile Category Filter Strip */}
        <div className="flex md:hidden items-center gap-2 overflow-x-auto py-4 border-b border-stone-200">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all' ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.slug ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <AdSlotBanner slot={headerAd} />

        {/* Empty State */}
        {filtered.length === 0 ? (
          <section className="py-20 text-center border-b border-stone-200">
            <h2 className="font-display text-2xl text-stone-900 mb-2">No matching published articles</h2>
            <p className="text-sm text-stone-600 mb-6">
              Adjust your search terms or switch categories to inspect other published dispatches.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 cursor-pointer"
            >
              Reset Filters
            </button>
          </section>
        ) : (
          <>
            {/* Tier 1: Lead Story */}
            {leadArticle && (
              <section className="py-10 border-b border-stone-200">
                <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch group">
                  <div className="lg:col-span-7">
                    <button
                      type="button"
                      onClick={() => onSelectArticle(leadArticle.slug)}
                      className="block w-full h-full text-left cursor-pointer"
                      aria-label={`Read lead article: ${leadArticle.title}`}
                    >
                      <CoverFrame
                        src={leadArticle.featuredImage}
                        title={leadArticle.title}
                        categoryName={leadArticle.categoryName}
                        aspectClass="aspect-[16/9] lg:h-full"
                      />
                    </button>
                  </div>

                  <div className="lg:col-span-5 flex flex-col justify-between py-1">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mb-3">
                        <span className="font-medium text-stone-800">{leadArticle.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDate(leadArticle.publishedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{estimateReadingTimeMinutes(leadArticle.content)} min read</span>
                      </div>

                      <h2 className="font-display text-2xl lg:text-3xl font-semibold text-stone-900 leading-snug mb-4 [text-wrap:balance]">
                        <button
                          type="button"
                          onClick={() => onSelectArticle(leadArticle.slug)}
                          className="text-left hover:underline decoration-stone-400 underline-offset-4 cursor-pointer"
                        >
                          {leadArticle.title}
                        </button>
                      </h2>

                      <p className="text-stone-600 text-base leading-relaxed mb-6">{leadArticle.excerpt}</p>
                    </div>

                    <div className="pt-4 border-t border-stone-200 flex items-center justify-between gap-4">
                      <span className="text-xs text-stone-500">By {leadArticle.authorName}</span>
                      <button
                        type="button"
                        onClick={() => onSelectArticle(leadArticle.slug)}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-stone-900 hover:text-stone-700 cursor-pointer whitespace-nowrap"
                      >
                        Read Dispatch
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              </section>
            )}

            {/* Tier 2: Secondary Features Grid */}
            {secondaryArticles.length > 0 && (
              <section className="py-10">
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-xs uppercase tracking-widest font-semibold text-stone-500">
                    Recent Dispatches
                  </h2>
                  <span className="text-xs font-mono-tabular text-stone-500">
                    {filtered.length} published
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
                  {secondaryArticles.map((article) => (
                    <article key={article.id} className="group flex flex-col justify-between">
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectArticle(article.slug)}
                          className="block w-full mb-4 cursor-pointer"
                          aria-label={`Read article: ${article.title}`}
                        >
                          <CoverFrame
                            src={article.featuredImage}
                            title={article.title}
                            categoryName={article.categoryName}
                          />
                        </button>

                        <div className="flex items-center gap-2 text-xs text-stone-500 mb-2">
                          <span className="font-medium text-stone-800">{article.categoryName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(article.publishedAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{estimateReadingTimeMinutes(article.content)} min</span>
                        </div>

                        <h3 className="font-display text-xl font-semibold text-stone-900 leading-snug mb-2 [text-wrap:balance]">
                          <button
                            type="button"
                            onClick={() => onSelectArticle(article.slug)}
                            className="text-left hover:underline decoration-stone-400 underline-offset-4 cursor-pointer"
                          >
                            {article.title}
                          </button>
                        </h3>

                        <p className="text-sm text-stone-600 leading-relaxed line-clamp-3 mb-4">{article.excerpt}</p>
                      </div>

                      <div className="pt-3 border-t border-stone-200 flex items-center justify-between text-xs text-stone-500">
                        <span>{article.authorName}</span>
                        <span className="font-mono-tabular">{article.viewCount} views</span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        <AdSlotBanner slot={footerAd} />
      </main>

      <footer className="border-t border-stone-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500">
          <div>
            <span className="font-display text-sm font-semibold text-stone-900">{settings.siteName}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Human-reviewed automated publishing</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:text-stone-900 underline underline-offset-4">
              XML Sitemap
            </a>
            <a href="/robots.txt" target="_blank" rel="noreferrer" className="hover:text-stone-900 underline underline-offset-4">
              Robots.txt
            </a>
            <button type="button" onClick={onOpenAdmin} className="hover:text-stone-900 underline underline-offset-4 cursor-pointer">
              Editorial Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
