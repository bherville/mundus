export interface ThemeColors {
  '--color-eso-navy': string;
  '--color-eso-charcoal': string;
  '--color-eso-charcoal-light': string;
  '--color-eso-gold': string;
  '--color-eso-gold-dim': string;
  '--color-eso-stone': string;
  '--color-eso-light': string;
}

export interface Theme {
  id: string;
  name: string;
  colors: ThemeColors;
}

export const themes: Record<string, Theme> = {
  dark: {
    id: 'dark',
    name: 'Dark',
    colors: {
      '--color-eso-navy': '#1a1e24',
      '--color-eso-charcoal': '#23272f',
      '--color-eso-charcoal-light': '#2e333d',
      '--color-eso-gold': '#cfa861',
      '--color-eso-gold-dim': '#a68143',
      '--color-eso-stone': '#8c9096',
      '--color-eso-light': '#e5e7eb',
    },
  },
  light: {
    id: 'light',
    name: 'Light',
    colors: {
      '--color-eso-navy': '#f3f4f6',
      '--color-eso-charcoal': '#ffffff',
      '--color-eso-charcoal-light': '#f9fafb',
      '--color-eso-gold': '#926c21',
      '--color-eso-gold-dim': '#6b5226',
      '--color-eso-stone': '#6b7280',
      '--color-eso-light': '#111827',
    },
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    colors: {
      '--color-eso-navy': '#000000',
      '--color-eso-charcoal': '#121212',
      '--color-eso-charcoal-light': '#1e1e1e',
      '--color-eso-gold': '#cfa861',
      '--color-eso-gold-dim': '#a68143',
      '--color-eso-stone': '#8c9096',
      '--color-eso-light': '#ffffff',
    },
  },
};

export function applyThemeToDOM(themeId: string) {
  let activeThemeId = themeId;
  
  if (themeId === 'system') {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    activeThemeId = isDark ? 'dark' : 'light';
  }

  const theme = themes[activeThemeId] || themes.dark;
  const root = document.documentElement;

  // Set the data-theme attribute for CSS targeting
  root.setAttribute('data-theme', activeThemeId);

  // Set the variables on the DOM root
  Object.entries(theme.colors).forEach(([variable, value]) => {
    root.style.setProperty(variable, value);
  });
}
