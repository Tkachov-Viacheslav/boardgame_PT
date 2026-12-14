export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeOptionMeta {
  id: ThemePreference;
  labelUk: string;
  descriptionUk: string;
}

export const THEME_STORAGE_KEY = 'boardgame_theme';

export const THEME_OPTIONS: readonly ThemeOptionMeta[] = [
  {
    id: 'light',
    labelUk: 'Світла',
    descriptionUk: 'Тепла паперова тема для денного освітлення',
  },
  {
    id: 'dark',
    labelUk: 'Темна',
    descriptionUk: 'Затишна вечірня тема з м’яким контрастом',
  },
  {
    id: 'system',
    labelUk: 'Авто',
    descriptionUk: 'Підлаштовується під тему пристрою',
  },
];

const THEME_COLOR_HEX: Record<ResolvedTheme, string> = {
  light: '#F6F1E7',
  dark: '#181411',
};

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

type ThemeListener = (pref: ThemePreference) => void;
const themeListeners = new Set<ThemeListener>();

function isValidThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function getThemePreference(): ThemePreference {
  if (typeof window === 'undefined') {
    return 'system';
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isValidThemePreference(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') {
    return pref;
  }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? 'dark' : 'light';
}

export function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;

  const color = THEME_COLOR_HEX[resolved];
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  if (metas.length > 0) {
    metas.forEach((meta) => {
      meta.content = color;
    });
    return;
  }
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = color;
  document.head.appendChild(meta);
}

export function setThemePreference(pref: ThemePreference): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Ігноруємо обмеження приватного режиму браузера
  }
  applyThemeToDocument(resolveTheme(pref));
  themeListeners.forEach((listener) => listener(pref));
}

export function subscribeTheme(listener: ThemeListener): () => void {
  themeListeners.add(listener);
  if (typeof window === 'undefined') {
    return () => {
      themeListeners.delete(listener);
    };
  }
  const handleStorage = (event: StorageEvent): void => {
    if (event.key !== THEME_STORAGE_KEY) {
      return;
    }
    const nextPref: ThemePreference = isValidThemePreference(event.newValue)
      ? event.newValue
      : 'system';
    applyThemeToDocument(resolveTheme(nextPref));
    listener(nextPref);
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

export function subscribeSystemThemeChange(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', listener);
    return () => {
      mediaQuery.removeEventListener('change', listener);
    };
  }
  return () => {};
}
