import { useState, type FormEvent } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import { api, type AuthSessionState } from '../../api/client';
import type { AiIdeaItem, Article, Category } from '../../shared/types';

interface AiGeneratorViewProps {
  session: AuthSessionState;
  categories: Category[];
  onGenerated: (article: Article) => Promise<void>;
  onOpenReview: () => void;
}

export function AiGeneratorView({ session, categories, onGenerated, onOpenReview }: AiGeneratorViewProps) {
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 1);
  const [focusNote, setFocusNote] = useState('');
  const [ideas, setIdeas] = useState<AiIdeaItem[]>([]);
  const [loadingIdeas, setLoadingIdeas] = useState(false);

  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('Measured, analytical, educational journalism');
  const [keywordsText, setKeywordsText] = useState('');
  const [saveAs, setSaveAs] = useState<'pending_review' | 'draft'>('pending_review');
  const [generating, setGenerating] = useState(false);

  const [error, setError] = useState('');
  const [lastCreated, setLastCreated] = useState<Article | null>(null);

  async function handleGenerateIdeas() {
    setError('');
    setLoadingIdeas(true);
    try {
      const res = await api.generateIdeas(session, { categoryId, focusNote });
      setIdeas(res.ideas);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate topic ideas.');
    } finally {
      setLoadingIdeas(false);
    }
  }

  async function handleGenerateArticle(e: FormEvent) {
    e.preventDefault();
    setError('');
    setGenerating(true);
    setLastCreated(null);
    try {
      const targetKeywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const res = await api.generateArticle(session, {
        topic,
        categoryId,
        tone,
        targetKeywords,
        saveAs,
      });
      setLastCreated(res.article);
      await onGenerated(res.article);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate article draft.');
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
          Human-Gated AI Content Studio
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Generated drafts run through structural validation and are saved exclusively as Pending Review or Draft—never published automatically.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Topic Ideation */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">1. Editorial Topic Ideation</h3>
          </div>

          <div>
            <label htmlFor="ai-idea-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Target Category
            </label>
            <select
              id="ai-idea-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ai-focus" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Editorial Focus (Optional)
            </label>
            <input
              id="ai-focus"
              type="text"
              value={focusNote}
              onChange={(e) => setFocusNote(e.target.value)}
              placeholder="e.g., grid interconnection bottlenecks"
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={handleGenerateIdeas}
            disabled={loadingIdeas}
            className="w-full py-2 px-4 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 cursor-pointer"
          >
            {loadingIdeas ? 'Generating Ideas...' : 'Generate 5 Topic Ideas'}
          </button>

          {ideas.length > 0 && (
            <div className="pt-2 divide-y divide-slate-200 dark:divide-slate-800">
              {ideas.map((idea, index) => (
                <div key={index} className="py-3">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-1">{idea.topic}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">{idea.angle}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setTopic(idea.topic);
                      setKeywordsText(idea.targetKeywords.join(', '));
                    }}
                    className="text-xs font-semibold text-slate-800 dark:text-slate-200 underline underline-offset-4 cursor-pointer"
                  >
                    Use This Topic
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Full Article Draft Generation */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">2. Structured Draft Generator</h3>
          </div>

          <form onSubmit={handleGenerateArticle} className="space-y-4">
            <div>
              <label htmlFor="ai-topic" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Article Topic or Working Headline
              </label>
              <input
                id="ai-topic"
                type="text"
                required
                minLength={5}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., How Thermal Batteries Store Industrial Process Heat"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ai-tone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Editorial Tone
                </label>
                <input
                  id="ai-tone"
                  type="text"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="ai-save-as" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Destination Queue
                </label>
                <select
                  id="ai-save-as"
                  value={saveAs}
                  onChange={(e) => setSaveAs(e.target.value as 'pending_review' | 'draft')}
                  className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="pending_review">Pending Human Review</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ai-keywords" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target SEO Keywords (comma-separated)
              </label>
              <input
                id="ai-keywords"
                type="text"
                value={keywordsText}
                onChange={(e) => setKeywordsText(e.target.value)}
                placeholder="thermal storage, industrial decarbonization, grid heat"
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              className="px-5 py-2.5 text-sm font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 cursor-pointer"
            >
              {generating ? 'Generating & Validating Draft...' : 'Generate Structured Article'}
            </button>
          </form>

          {lastCreated && (
            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Saved as {lastCreated.status}
                </span>
                <button
                  type="button"
                  onClick={onOpenReview}
                  className="text-xs font-semibold underline underline-offset-4 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  Open in Articles &amp; Review Queue
                </button>
              </div>
              <h4 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                {lastCreated.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400">Slug: /{lastCreated.slug}</p>
              <p className="text-sm text-slate-700 dark:text-slate-300">{lastCreated.excerpt}</p>
              {lastCreated.validationNotes.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Validation: {lastCreated.validationNotes.join(' ')}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
