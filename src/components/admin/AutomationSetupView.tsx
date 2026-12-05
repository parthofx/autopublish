import { useState, type FormEvent } from 'react';
import { Download, Send, Server } from 'lucide-react';
import { api, type AuthSessionState } from '../../api/client';
import type { AutomationLog, Category, SiteSettings } from '../../shared/types';

interface AutomationSetupViewProps {
  session: AuthSessionState;
  settings: SiteSettings;
  categories: Category[];
  logs: AutomationLog[];
  telegramConfigured: boolean;
  webhookSecretConfigured: boolean;
  onRefresh: () => Promise<void>;
}

export function AutomationSetupView({
  session,
  settings,
  categories,
  logs,
  telegramConfigured,
  webhookSecretConfigured,
  onRefresh,
}: AutomationSetupViewProps) {
  const [siteName, setSiteName] = useState(settings.siteName);
  const [siteTagline, setSiteTagline] = useState(settings.siteTagline);
  const [siteUrl, setSiteUrl] = useState(settings.siteUrl);
  const [gaId, setGaId] = useState(settings.gaMeasurementId);
  const [gscCode, setGscCode] = useState(settings.gscVerificationCode);
  const [requireHumanApproval, setRequireHumanApproval] = useState(settings.requireHumanApproval);
  const [telegramEnabled, setTelegramEnabled] = useState(settings.telegramNotificationsEnabled);

  const [testTitle, setTestTitle] = useState('Automated Microgrid Voltage Telemetry Overview');
  const [testCat, setTestCat] = useState(categories[0]?.slug ?? 'energy-infrastructure');
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setBusy(true);
    try {
      await api.updateSettings(session, {
        siteName,
        siteTagline,
        siteUrl,
        gaMeasurementId: gaId,
        gscVerificationCode: gscCode,
        requireHumanApproval,
        telegramNotificationsEnabled: telegramEnabled,
      });
      setStatusMessage('System settings saved.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleWebhookTest(e: FormEvent) {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setBusy(true);
    try {
      const bodyText = Array(140)
        .fill(
          'Automated telemetry workflows aggregate voltage stability readings across distributed grid-forming inverters and substation transformers.'
        )
        .join(' ');
      const res = await api.triggerWebhookTest(session, {
        title: testTitle,
        categorySlug: testCat,
        excerpt: 'Webhook test submission demonstrating n8n ingestion into the human editorial review queue.',
        content: bodyText,
        keywords: ['microgrid', 'telemetry', 'n8n automation'],
      });
      setStatusMessage(`Webhook queued "${res.article.title}" as ${res.article.status}.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Webhook test failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadBackup() {
    setError('');
    try {
      const json = await api.downloadBackup(session);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `autopublish-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backup download failed.');
    }
  }

  return (
    <div className="space-y-8">
      {statusMessage && (
        <div className="border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMessage}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* System Settings */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Publication, SEO &amp; Notification Settings
            </h2>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 underline underline-offset-4 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export JSON Backup
            </button>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-name" className="block text-xs font-medium mb-1">
                  Publication Name
                </label>
                <input
                  id="set-name"
                  type="text"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label htmlFor="set-url" className="block text-xs font-medium mb-1">
                  Canonical Site URL
                </label>
                <input
                  id="set-url"
                  type="url"
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-tagline" className="block text-xs font-medium mb-1">
                Editorial Tagline
              </label>
              <input
                id="set-tagline"
                type="text"
                value={siteTagline}
                onChange={(e) => setSiteTagline(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-ga" className="block text-xs font-medium mb-1">
                  Google Analytics Measurement ID
                </label>
                <input
                  id="set-ga"
                  type="text"
                  value={gaId}
                  onChange={(e) => setGaId(e.target.value)}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <div>
                <label htmlFor="set-gsc" className="block text-xs font-medium mb-1">
                  Search Console Verification Code
                </label>
                <input
                  id="set-gsc"
                  type="text"
                  value={gscCode}
                  onChange={(e) => setGscCode(e.target.value)}
                  placeholder="google-site-verification token"
                  className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 text-xs">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requireHumanApproval}
                  onChange={(e) => setRequireHumanApproval(e.target.checked)}
                />
                <span>Require human editorial approval before publishing AI-generated drafts</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={telegramEnabled}
                  onChange={(e) => setTelegramEnabled(e.target.checked)}
                />
                <span>
                  Send Telegram Bot notifications ({telegramConfigured ? 'Server credentials active' : 'Configure TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID in Secrets'})
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              Save Configuration
            </button>
          </form>
        </section>

        {/* n8n Webhook Tester */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">n8n Webhook Ingestion Test</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Endpoint: <code className="font-mono-tabular">POST /api/webhook</code> (
            {webhookSecretConfigured ? 'WEBHOOK_SECRET configured' : 'uses admin session or WEBHOOK_SECRET'}).
          </p>

          <form onSubmit={handleWebhookTest} className="space-y-3">
            <div>
              <label htmlFor="wh-title" className="block text-xs font-medium mb-1">
                Simulated n8n Article Title
              </label>
              <input
                id="wh-title"
                type="text"
                required
                value={testTitle}
                onChange={(e) => setTestTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              />
            </div>
            <div>
              <label htmlFor="wh-cat" className="block text-xs font-medium mb-1">
                Category Slug
              </label>
              <select
                id="wh-cat"
                value={testCat}
                onChange={(e) => setTestCat(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.slug})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 px-4 text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 cursor-pointer"
            >
              Simulate n8n Webhook Queueing
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">Recent Automation Events</h3>
            <ul className="space-y-2 max-h-40 overflow-y-auto text-xs">
              {logs.slice(0, 6).map((log) => (
                <li key={log.id} className="text-slate-600 dark:text-slate-400">
                  <span className="font-mono-tabular text-[11px] text-slate-500">[{log.status}]</span> {log.message}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      {/* PHP/MySQL Project Architecture & Step 1 Installation Reference */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-slate-700 dark:text-slate-300" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Exportable PHP 8+ / MySQL Architecture &amp; Step 1 Setup (AutoPublish/)
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Complete PHP/MySQL shared-hosting deliverables are included in the repository under{' '}
          <code className="font-mono-tabular">AutoPublish/</code>: <code className="font-mono-tabular">database/schema.sql</code>{' '}
          (9 normalized InnoDB tables), <code className="font-mono-tabular">app/config/Database.php</code>,{' '}
          <code className="font-mono-tabular">app/config/Env.php</code>, <code className="font-mono-tabular">app/helpers/Security.php</code>,{' '}
          <code className="font-mono-tabular">automation/n8n-workflow.json</code>, and <code className="font-mono-tabular">README.md</code>.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700 dark:text-slate-300">
          <div className="border border-slate-200 dark:border-slate-800 p-4">
            <h3 className="font-semibold mb-2">Windows Laragon / XAMPP Step 1</h3>
            <ol className="list-decimal list-inside space-y-1">
              <li>Place AutoPublish/ inside C:\laragon\www\ or C:\xampp\htdocs\.</li>
              <li>Enable pdo_mysql, curl, mbstring, and openssl extensions.</li>
              <li>Import AutoPublish/database/schema.sql into MySQL / MariaDB.</li>
              <li>Copy .env.example to .env and configure DB + API secrets.</li>
            </ol>
          </div>
          <div className="border border-slate-200 dark:border-slate-800 p-4">
            <h3 className="font-semibold mb-2">Free Hosting &amp; Cron Alternatives</h3>
            <ol className="list-decimal list-inside space-y-1">
              <li>Standard PHP 8+ / MySQL runtime with zero Node.js requirement.</li>
              <li>Run n8n externally and push drafts via Bearer-authenticated webhooks.</li>
              <li>If host lacks Cron, trigger scheduled publishes via web-cron or n8n.</li>
              <li>All AI &amp; webhook drafts remain in pending_review until approved.</li>
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
