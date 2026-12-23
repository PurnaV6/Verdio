/* ================================================================
   VERD.IO — Password Auth Gate (replaces magic link)
   Features: Email + Password Sign in / Sign up, mandatory before upload
   Drop in: src/lib/auth/AuthContext.tsx (overwrite)
   ================================================================ */

import React, { createContext, Fragment, useContext, useEffect, useState } from 'react';
import { getSupabase, isSupabaseEnabled } from './supabaseClient';
import { adoptLocalData, setLocalOwner } from './localOwner';
import { ThemeToggle } from '../../components/ThemeToggle';
import { BrandMark } from '../../components/BrandMark';
import { passwordProblem } from './passwordRules';

type AuthState = {
  user: any | null;
  loading: boolean;
  signOut: () => Promise<void>;
  isEnabled: boolean;
};

const Ctx = createContext<AuthState>({ user: null, loading: false, signOut: async () => {}, isEnabled: false });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(isSupabaseEnabled);
  // True after someone opens the link in a password-reset email, until they have chosen a new password.
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setLoading(false); return; }
    sb.auth.getSession().then(({ data }) => {
      adoptLocalData(data.session?.user.id ?? null);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setUser(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    setUser(null);
  };

  // Set before the children render, and remount them when the account changes, so nothing loaded or
  // analysed under one account stays on screen or gets saved under the next.
  setLocalOwner(user?.id ?? null);
  return <Ctx.Provider value={{ user, loading, signOut, isEnabled: isSupabaseEnabled }}><Fragment key={user?.id ?? 'guest'}>{recovering ? <NewPasswordScreen onDone={() => setRecovering(false)} /> : children}</Fragment></Ctx.Provider>;
}

export function useAuth() { return useContext(Ctx); }

/* Full page password gate */
export function PasswordGateScreen({ initialMode = 'signin', onBack }: { initialMode?: 'signin' | 'signup'; onBack?: () => void } = {}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async () => {
    setError(''); setInfo('');
    if (!email.includes('@')) { setError('Enter a valid email'); return; }
    if (mode === 'signin' && !password) { setError('Enter your password'); return; }
    if (mode === 'signup') { const problem = passwordProblem(password); if (problem) { setError(problem); return; } }
    setLoading(true);
    const sb = getSupabase();
    if (!sb) { setError('Supabase not configured. Check .env'); setLoading(false); return; }

    try {
      if (mode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        // Rate limits are worth saying; anything else gets the same answer so the form never reveals which emails have accounts.
        if (error && (error as { status?: number }).status === 429) throw new Error('Too many requests. Wait a minute and try again.');
        setInfo('If an account exists for that email, we have sent a link to reset the password.');
      } else if (mode === 'signin') {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        // If email confirmation is disabled, user will be signed in immediately
        // If enabled, they need to confirm email
        if (data.user && !data.session) {
          setInfo('Account created. Check your email to confirm, then sign in.');
          setMode('signin');
        }
      }
    } catch (e: any) {
      setError(e.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="v2-entry-shell">
      <ThemeToggle />
      <main className="v2-entry-col is-auth">
        {onBack&&<button type="button" onClick={onBack} className="v2-auth-back">← Back to Verd.io</button>}
        <p className="v2-entry-mark"><BrandMark /><b>Verd.</b><i>io</i></p>
        <div className="v2-auth-panel">
          <header className="v2-auth-head">
            <p className="v2-eyebrow">VERD.IO DECISION INTELLIGENCE</p>
            <h1 className="v2-entry-title is-compact">{mode === 'signin' ? 'Welcome back' : mode === 'forgot' ? 'Reset your password' : 'Create your workspace'}</h1>
            <p className="v2-entry-lede">{mode === 'signin' ? 'Sign in to continue to your executive workspace.' : mode === 'forgot' ? 'Enter your email and we will send you a link to choose a new password.' : 'Turn your business data into prioritised decisions.'}</p>
          </header>

          <form className="v2-auth-form" noValidate onSubmit={e => { e.preventDefault(); void submit(); }}>
            <div className="v2-auth-field">
              <label htmlFor="auth-email">Work email</label>
              <input id="auth-email" name="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" aria-describedby={error ? 'auth-error' : undefined} className="v2-auth-input" />
            </div>
            {mode !== 'forgot' && <div className="v2-auth-field">
              <label htmlFor="auth-password">Password</label>
              <input id="auth-password" name="password" type="password" autoComplete={mode==='signin' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={mode==='signin' ? 'Your password' : 'At least 8 characters'} aria-describedby={error ? 'auth-error' : undefined} className="v2-auth-input" />
              {mode === 'signin' && <button type="button" onClick={()=>{ setMode('forgot'); setError(''); setInfo(''); }} className="v2-link-button is-start">Forgot your password?</button>}
            </div>}

            {error && <div id="auth-error" role="alert" className="v2-auth-msg is-error">{error}</div>}
            {info && <div role="status" className="v2-auth-msg is-info">{info}</div>}

            <button type="submit" disabled={loading} className="v2-btn is-block">
              {loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : mode === 'forgot' ? 'Send reset link' : 'Create account'}
            </button>

            <div className="v2-auth-switch">
              <button type="button" onClick={()=>{ setMode(mode==='signup'?'signin':mode==='forgot'?'signin':'signup'); setError(''); setInfo(''); }} className="v2-link-button">
                {mode === 'signin' ? "Don't have an account? Create one" : mode === 'forgot' ? 'Back to sign in' : "Already have an account? Sign in"}
              </button>
            </div>
          </form>

          <p className="v2-tag v2-auth-foot">SECURE AUTHENTICATION · PRIVATE BY DESIGN</p>
        </div>
      </main>
    </div>
  );
}

/* Shown after someone follows the link in a password-reset email. */
function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    const problem = passwordProblem(password, confirm);
    if (problem) { setError(problem); return; }
    const sb = getSupabase();
    if (!sb) { setError('Supabase not configured. Check .env'); return; }
    setLoading(true);
    const { error: failure } = await sb.auth.updateUser({ password });
    setLoading(false);
    if (failure) { setError(failure.message || 'The password could not be changed. Ask for a new link and try again.'); return; }
    onDone();
  };

  return (
    <div className="v2-entry-shell">
      <ThemeToggle />
      <main className="v2-entry-col is-auth">
        <p className="v2-entry-mark"><BrandMark /><b>Verd.</b><i>io</i></p>
        <div className="v2-auth-panel">
          <header className="v2-auth-head">
            <h1 className="v2-entry-title is-compact">Choose a new password</h1>
            <p className="v2-entry-lede">You will stay signed in once it is saved.</p>
          </header>
          <form className="v2-auth-form" noValidate onSubmit={e => { e.preventDefault(); void submit(); }}>
            <div className="v2-auth-field">
              <label htmlFor="new-password">New password</label>
              <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" aria-describedby={error ? 'new-password-error' : undefined} className="v2-auth-input" />
            </div>
            <div className="v2-auth-field">
              <label htmlFor="confirm-password">Confirm new password</label>
              <input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} aria-describedby={error ? 'new-password-error' : undefined} className="v2-auth-input" />
            </div>
            {error && <div id="new-password-error" role="alert" className="v2-auth-msg is-error">{error}</div>}
            <button type="submit" disabled={loading} className="v2-btn is-block">{loading ? 'Please wait...' : 'Save new password'}</button>
          </form>
        </div>
      </main>
    </div>
  );
}
