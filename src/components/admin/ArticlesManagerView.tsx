import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, Check, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { api, type AuthSessionState } from '../../api/client';
import type { Article, ArticleStatus, Category, Tag } from '../../shared/types';

interface ArticlesManagerViewProps {
  session: AuthSessionState;
  articles: Article[];
  categories: Category[];
  tags: Tag[];
  onRefresh: () => Promise<void>;
}

const LOCAL_COVERS = [
  { label: 'No Cover Image (Typographic)', value: '' },
  { label: 'Solar Grid Substation', value: '/src/assets/images/cover_solar_grid_1796461388874.jpg' },
  { label: 'Ocean Telemetry Buoy', value: '/src/assets/images/cover_ocean_sensor_1796461389089.jpg' },
  { label: 'Mass Timber Library', value: '/src/assets/images/cover_urban_timber_1796461390498.jpg' },
  { label: 'Photonics Optical Table', value: '/src/assets/images/cover_quantum_optics_1796461390185.jpg' },
];

export function ArticlesManagerView({
  session,
  articles,
  categories,
  tags,
  onRefresh,
}: ArticlesManagerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ArticleStatus>('all');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  // Article Editor State
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 1);
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [featuredImage, setFeaturedImage] = useState('');
  const [status, setStatus] = useState<ArticleStatus>('draft');
  const [scheduledAt, setScheduledAt] = useState('');
  const [saving, setSaving] = useState(false);

  // Category & Tag quick forms
  const [newCatName, setNewCatName] = useState('');
  const [newTagName, setNewTagName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.categoryName.toLowerCase().includes(q)
      );
    });
  }, [articles, statusFilter, search]);

  function openNewForm() {
    setEditingArticle(null);
    setTitle('');
    setSlug('');
    setCategoryId(categories[0]?.id ?? 1);
    setExcerpt('');
    setContent('');
    setMetaTitle('');
    setMetaDescription('');
    setKeywordsText('');
    setTagsText('');
    setFeaturedImage('');
    setStatus('draft');
    setScheduledAt('');
    setError('');
    setShowEditor(true);
  }

  function openEditForm(article: Article) {
    setEditingArticle(article);
    setTitle(article.title);
    setSlug(article.slug);
    setCategoryId(article.categoryId);
    setExcerpt(article.excerpt);
    setContent(article.content);
    setMetaTitle(article.metaTitle);
    setMetaDescription(article.metaDescription);
    setKeywordsText(article.keywords.join(', '));
    setTagsText(article.tags.join(', '));
    setFeaturedImage(article.featuredImage);
    setStatus(article.status);
    setScheduledAt(article.scheduledAt ? article.scheduledAt.slice(0, 16) : '');
    setError('');
    setShowEditor(true);
  }

  async function handleSaveArticle(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        title,
        slug,
        categoryId,
        excerpt,
        content,
        metaTitle,
        metaDescription,
        keywords: keywordsText.split(',').map((s) => s.trim()).filter(Boolean),
        tags: tagsText.split(',').map((s) => s.trim()).filter(Boolean),
        featuredImage,
        status,
        scheduledAt: status === 'scheduled' && scheduledAt ? new Date(scheduledAt).toISOString() : null,
        humanApproved: status === 'published' || status === 'scheduled',
      };

      if (editingArticle) {
        await api.updateArticle(session, editingArticle.id, payload);
      } else {
        await api.createArticle(session, payload);
      }
      setShowEditor(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save article.');
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove(id: number) {
    setError('');
    try {
      await api.approveArticle(session, id, { action: 'publish' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval failed.');
    }
  }

  async function handleScheduleQuick(id: number) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    setError('');
    try {
      await api.approveArticle(session, id, { action: 'schedule', scheduledAt: tomorrow });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scheduling failed.');
    }
  }

  async function handleDelete(id: number) {
    setError('');
    try {
      await api.deleteArticle(session, id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setError('');
    try {
      await api.createCategory(session, { name: newCatName.trim(), description: '' });
      setNewCatName('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Category error.');
    }
  }

  async function handleCreateTag(e: FormEvent) {
    e.preventDefault();
    if (!newTagName.trim()) return;
    setError('');
    try {
      await api.createTag(session, newTagName.trim());
      setNewTagName('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tag error.');
    }
  }

  const tabs: Array<{ key: 'all' | ArticleStatus; label: string }> = [
    { key: 'all', label: 'All' },
    { key: 'pending_review', label: 'Pending Review' },
    { key: 'published', label: 'Published' },
    { key: 'draft', label: 'Drafts' },
    { key: 'scheduled', label: 'Scheduled' },
  ];

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.key
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Filter articles"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title or slug..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Article
          </button>
        </div>
      </div>

      {/* Article Editor Form */}
      {showEditor && (
        <section className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 p-6">
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {editingArticle ? `Edit Article: ${editingArticle.title}` : 'Create New Article'}
            </h2>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              aria-label="Close editor"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveArticle} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="art-title" className="block text-xs font-medium mb-1">
                  Title
                </label>
                <input
                  id="art-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label htmlFor="art-slug" className="block text-xs font-medium mb-1">
                  URL Slug (auto-generated if blank)
                </label>
                <input
                  id="art-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="art-cat" className="block text-xs font-medium mb-1">
                  Category
                </label>
                <select
                  id="art-cat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="art-status" className="block text-xs font-medium mb-1">
                  Status
                </label>
                <select
                  id="art-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ArticleStatus)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                >
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published (Human Approved)</option>
                </select>
              </div>
              <div>
                <label htmlFor="art-cover" className="block text-xs font-medium mb-1">
                  Cover Visual
                </label>
                <select
                  id="art-cover"
                  value={featuredImage}
                  onChange={(e) => setFeaturedImage(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                >
                  {LOCAL_COVERS.map((c) => (
                    <option key={c.label} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {status === 'scheduled' && (
              <div>
                <label htmlFor="art-sched" className="block text-xs font-medium mb-1">
                  Scheduled Publication Date &amp; Time
                </label>
                <input
                  id="art-sched"
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
            )}

            <div>
              <label htmlFor="art-excerpt" className="block text-xs font-medium mb-1">
                Excerpt (minimum 30 characters)
              </label>
              <textarea
                id="art-excerpt"
                required
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
            </div>

            <div>
              <label htmlFor="art-content" className="block text-xs font-medium mb-1">
                Article Body (supports ## Section Headings; minimum 120 words to publish)
              </label>
              <textarea
                id="art-content"
                required
                rows={8}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="art-meta-title" className="block text-xs font-medium mb-1">
                  SEO Meta Title
                </label>
                <input
                  id="art-meta-title"
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label htmlFor="art-meta-desc" className="block text-xs font-medium mb-1">
                  SEO Meta Description
                </label>
                <input
                  id="art-meta-desc"
                  type="text"
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="art-keywords" className="block text-xs font-medium mb-1">
                  Keywords (comma-separated)
                </label>
                <input
                  id="art-keywords"
                  type="text"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label htmlFor="art-tags" className="block text-xs font-medium mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  id="art-tags"
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
              >
                {saving ? 'Saving...' : editingArticle ? 'Save Changes' : 'Create Article'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Articles Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4 font-medium">Title</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Views</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                  No articles match the current filter.
                </td>
              </tr>
            ) : (
              filtered.map((article) => (
                <tr key={article.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4 max-w-md">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{article.title}</div>
                    <div className="text-xs text-slate-500 font-mono-tabular truncate">
                      /{article.slug} {article.isAiGenerated ? '· AI Draft' : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {article.categoryName}
                  </td>
                  <td className="py-3 px-4 text-xs whitespace-nowrap">
                    <span
                      className={`font-medium ${
                        article.status === 'published'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : article.status === 'pending_review'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {article.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                    {article.viewCount}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {article.status !== 'published' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApprove(article.id)}
                            aria-label={`Approve and publish '${article.title}'`}
                            title="Approve & Publish"
                            className="p-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleScheduleQuick(article.id)}
                            aria-label={`Schedule '${article.title}' for tomorrow`}
                            title="Schedule +24h"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Calendar className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditForm(article)}
                        aria-label={`Edit '${article.title}'`}
                        className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(article.id)}
                        aria-label={`Delete '${article.title}'`}
                        className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {/* Categories & Tags Management */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Categories</h3>
          <form onSubmit={handleCreateCategory} className="flex gap-2 mb-4">
            <input
              type="text"
              aria-label="New category name"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Add category..."
              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              Add
            </button>
          </form>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {categories.map((cat) => (
              <li key={cat.id} className="py-2 flex items-center justify-between">
                <span>
                  {cat.name} <span className="text-slate-400 font-mono-tabular">/{cat.slug}</span>
                </span>
                {categories.length > 1 && (
                  <button
                    type="button"
                    onClick={() => api.deleteCategory(session, cat.id).then(onRefresh)}
                    aria-label={`Delete category '${cat.name}'`}
                    className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Tags</h3>
          <form onSubmit={handleCreateTag} className="flex gap-2 mb-4">
            <input
              type="text"
              aria-label="New tag name"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Add tag..."
              className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              Add
            </button>
          </form>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {tags.map((tag) => (
              <li key={tag.id} className="py-2 flex items-center justify-between">
                <span>
                  {tag.name} <span className="text-slate-400 font-mono-tabular">#{tag.slug}</span>
                </span>
                <button
                  type="button"
                  onClick={() => api.deleteTag(session, tag.id).then(onRefresh)}
                  aria-label={`Delete tag '${tag.name}'`}
                  className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
