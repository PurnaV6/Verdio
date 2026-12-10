import { useEffect, useState } from "react";
import { buildChartTheme, themeKey, type ChartTheme } from "./chartTheme";

function readTheme(): ChartTheme {
  const style = getComputedStyle(document.documentElement);
  return buildChartTheme(token => style.getPropertyValue(token));
}

// The --vc-* tokens as plain values, for Recharts. Re-read only when data-accent on <html> changes
// (setAccent in src/lib/theme.ts), so a render never calls getComputedStyle.
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(readTheme);
  useEffect(() => {
    const update = () => {
      const next = readTheme();
      setTheme(prev => (themeKey(prev) === themeKey(next) ? prev : next));
    };
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-accent', 'data-theme'] });
    const device = window.matchMedia?.('(prefers-color-scheme: dark)');
    device?.addEventListener('change', update);
    return () => { observer.disconnect(); device?.removeEventListener('change', update); };
  }, []);
  return theme;
}
