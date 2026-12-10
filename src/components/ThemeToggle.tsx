import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { currentMode, setMode, type ThemeMode } from '../lib/theme';

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => unknown };

/** Round glass button that switches between light and dark, with a cross-fade where the browser has one. */
export function ThemeToggle() {
  const [mode, setState] = useState<ThemeMode>(currentMode);

  useEffect(() => {
    const device = window.matchMedia?.('(prefers-color-scheme: dark)');
    const sync = () => setState(currentMode());
    device?.addEventListener('change', sync);
    return () => device?.removeEventListener('change', sync);
  }, []);

  const next: ThemeMode = mode === 'dark' ? 'light' : 'dark';
  const toggle = () => {
    const apply = () => { setMode(next); flushSync(() => setState(next)); };
    const doc = document as ViewTransitionDocument;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (doc.startViewTransition && !still) doc.startViewTransition(apply);
    else apply();
  };

  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {mode === 'dark'
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          : <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />}
      </svg>
    </button>
  );
}
