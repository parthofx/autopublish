import { useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { api, type AuthSessionState, type AuthStatusResponse } from '../../api/client';

interface AdminAuthGateProps {
  authStatus: AuthStatusResponse;
  onAuthenticated: (session: AuthSessionState) => void;
  onBackToSite: () => void;
}

export function AdminAuthGate({ authStatus, onAuthenticated, onBackToSite }: AdminAuthGateProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSetup = authStatus.needsSetup;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isSetup) {
        const session = await api.setupAdmin({ name, email, password });
        onAuthenticated(session);
      } else {
        const session = await api.login({ email, password });
        onAuthenticated(session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center px-6 py-12">
      <div className="max-w-md w-full mx-auto">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Return to Public Publication
        </button>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8">
          <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100 mb-2">
            {isSetup ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Lock className="w-5 h-5 text-slate-700 dark:text-slate-300" aria-hidden="true" />
            )}
            <h1 className="font-display text-2xl font-semibold">
              {isSetup ? 'Claim Administrator Account' : 'AutoPublish Admin Sign In'}
            </h1>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
            {isSetup
              ? 'Create the primary administrator account to secure editorial approvals, AI generation, and site settings.'
              : authStatus.envPasscodeActive
                ? 'Enter the configured server passcode to access the editorial console.'
                : 'Sign in with your administrator email and password.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSetup && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Managing Editor"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                />
              </div>
            )}

            {(!authStatus.envPasscodeActive || isSetup) && (
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required={!authStatus.envPasscodeActive}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="editor@publication.org"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                {authStatus.envPasscodeActive && !isSetup ? 'Admin Passcode' : 'Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSetup ? 'Minimum 8 characters' : 'Enter password'}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Verifying...' : isSetup ? 'Create Administrator & Enter' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
