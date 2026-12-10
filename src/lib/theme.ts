// Accent switch. The accent trio lives in src/app/index.css (--vc-accent, --vc-accent-2, --vc-accent-tint):
// blue is the default on :root, and html[data-accent="green" | "violet"] overrides only those three tokens.
export type AccentName = 'blue' | 'green' | 'violet';

export function setAccent(name: AccentName): void {
  const root = document.documentElement;
  if (name === 'green' || name === 'violet') root.setAttribute('data-accent', name);
  else root.removeAttribute('data-accent');
}

// Light and dark. The page follows the device unless the visitor picks a mode, which is
// remembered and written to <html data-theme>. Storage can be unavailable (private mode), so
// every access is guarded.
export type ThemeMode = 'light' | 'dark';
const STORAGE_KEY = 'verdio-theme';

export function initTheme(): void {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') document.documentElement.setAttribute('data-theme', saved);
  } catch { /* follow the device */ }
}

export function currentMode(): ThemeMode {
  const chosen = document.documentElement.getAttribute('data-theme');
  if (chosen === 'light' || chosen === 'dark') return chosen;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setMode(mode: ThemeMode): void {
  document.documentElement.setAttribute('data-theme', mode);
  try { window.localStorage.setItem(STORAGE_KEY, mode); } catch { /* not remembered */ }
}
