import { useState } from 'react';
import { api, type AuthSessionState } from '../../api/client';
import type { AdPlacement } from '../../shared/types';

interface AdsManagerViewProps {
  session: AuthSessionState;
  adPlacements: AdPlacement[];
  onRefresh: () => Promise<void>;
}

export function AdsManagerView({ session, adPlacements, onRefresh }: AdsManagerViewProps) {
  const [draftCodes, setDraftCodes] = useState<Record<number, string>>(() =>
    Object.fromEntries(adPlacements.map((ad) => [ad.id, ad.embedCode]))
  );
  const [savingId, setSavingId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleToggle(ad: AdPlacement) {
    setError('');
    setMessage('');
    setSavingId(ad.id);
    try {
      await api.updateAdPlacement(session, ad.id, { isEnabled: !ad.isEnabled });
      setMessage(`Updated "${ad.label}" visibility.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ad slot.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleSaveCode(ad: AdPlacement) {
    setError('');
    setMessage('');
    setSavingId(ad.id);
    try {
      await api.updateAdPlacement(session, ad.id, {
        embedCode: draftCodes[ad.id] ?? ad.embedCode,
      });
      setMessage(`Saved publisher code for "${ad.label}".`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save publisher code.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
          Advertising Placements (Adsterra / Approved Publishers)
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Enable slots only after official publisher account and domain approval. Never configure forced redirects, automated impressions, or hidden iframes.
        </p>
      </section>

      {message && (
        <div className="border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {adPlacements.map((ad) => (
          <section
            key={ad.id}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{ad.label}</h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {ad.slotKey} · {ad.position} · {ad.provider}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggle(ad)}
                disabled={savingId === ad.id}
                aria-pressed={ad.isEnabled}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  ad.isEnabled
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {ad.isEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div>
              <label htmlFor={`ad-code-${ad.id}`} className="block text-xs font-medium mb-1.5">
                Official Publisher Script / Tag
              </label>
              <textarea
                id={`ad-code-${ad.id}`}
                rows={4}
                value={draftCodes[ad.id] ?? ad.embedCode}
                onChange={(e) => setDraftCodes((prev) => ({ ...prev, [ad.id]: e.target.value }))}
                placeholder="Paste approved Adsterra publisher snippet here..."
                className="w-full px-3 py-2 text-xs font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Updated {new Date(ad.updatedAt).toLocaleDateString()}
              </span>
              <button
                type="button"
                onClick={() => handleSaveCode(ad)}
                disabled={savingId === ad.id}
                className="px-4 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
              >
                Save Slot Code
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
