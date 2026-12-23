import { useEffect, useState } from 'react';

export interface NtThemeTokens {
  theme: 'dark' | 'light';
  bgCanvas: string;
  bgSurface: string;
  bgSurfaceElevated: string;
  bgSurfaceHover: string;
  bgSubtle: string;
  borderSubtle: string;
  borderStrong: string;
  borderHover: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentSecondary: string;
  accentSecondarySoft: string;
  signal: string;
  signalSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  fontMono: string;
  fontSans: string;
}

const FALLBACK_TOKENS: NtThemeTokens = {
  theme: 'dark',
  bgCanvas: 'var(--bg-canvas)',
  bgSurface: 'var(--bg-surface)',
  bgSurfaceElevated: 'var(--bg-surface-elevated)',
  bgSurfaceHover: 'var(--bg-surface-hover)',
  bgSubtle: 'var(--bg-subtle)',
  borderSubtle: 'var(--border-subtle)',
  borderStrong: 'var(--border-strong)',
  borderHover: 'var(--border-hover)',
  textPrimary: 'var(--text-primary)',
  textSecondary: 'var(--text-secondary)',
  textMuted: 'var(--text-muted)',
  accent: 'var(--accent)',
  accentSoft: 'var(--accent-soft)',
  accentSecondary: 'var(--accent-secondary)',
  accentSecondarySoft: 'var(--accent-secondary-soft)',
  signal: 'var(--signal)',
  signalSoft: 'var(--signal-soft)',
  success: 'var(--success)',
  successSoft: 'var(--success-soft)',
  warning: 'var(--warning)',
  fontMono: 'var(--font-mono)',
  fontSans: 'var(--font-sans)',
};

export function readNtThemeTokens(): NtThemeTokens {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return FALLBACK_TOKENS;
  }

  const root = document.documentElement;
  const styles = window.getComputedStyle(root);
  const read = (name: string) => styles.getPropertyValue(name).trim() || `var(${name})`;
  const theme: 'dark' | 'light' = root.dataset.theme === 'light' ? 'light' : 'dark';

  return {
    theme,
    bgCanvas: read('--bg-canvas'),
    bgSurface: read('--bg-surface'),
    bgSurfaceElevated: read('--bg-surface-elevated'),
    bgSurfaceHover: read('--bg-surface-hover'),
    bgSubtle: read('--bg-subtle'),
    borderSubtle: read('--border-subtle'),
    borderStrong: read('--border-strong'),
    borderHover: read('--border-hover'),
    textPrimary: read('--text-primary'),
    textSecondary: read('--text-secondary'),
    textMuted: read('--text-muted'),
    accent: read('--accent'),
    accentSoft: read('--accent-soft'),
    accentSecondary: read('--accent-secondary'),
    accentSecondarySoft: read('--accent-secondary-soft'),
    signal: read('--signal'),
    signalSoft: read('--signal-soft'),
    success: read('--success'),
    successSoft: read('--success-soft'),
    warning: read('--warning'),
    fontMono: read('--font-mono'),
    fontSans: read('--font-sans'),
  };
}

export function useNtThemeTokens(): NtThemeTokens {
  const [tokens, setTokens] = useState<NtThemeTokens>(() => FALLBACK_TOKENS);

  useEffect(() => {
    const sync = () => setTokens(readNtThemeTokens());
    sync();

    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });
    return () => observer.disconnect();
  }, []);

  return tokens;
}
