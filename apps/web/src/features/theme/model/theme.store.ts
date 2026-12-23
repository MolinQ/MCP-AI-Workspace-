import { create } from 'zustand';

export type ColorScheme = 'light' | 'dark';
type ColorSchemeOverride = ColorScheme | null;

const STORAGE_KEY = 'color-scheme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readOverride(): ColorSchemeOverride {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function writeOverride(value: ColorSchemeOverride) {
  try {
    if (value) {
      localStorage.setItem(STORAGE_KEY, value);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    return;
  }
}

function applyOverride(value: ColorSchemeOverride) {
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]',
  );
  if (meta) {
    meta.content = value ?? 'light dark';
  }
}

function readSystemScheme(): ColorScheme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

interface ThemeState {
  override: ColorSchemeOverride;
  systemScheme: ColorScheme;
  toggle: () => void;
}

export const useThemeStore = create<ThemeState>()((set, get) => ({
  override: readOverride(),
  systemScheme: readSystemScheme(),
  toggle: () => {
    const { override, systemScheme } = get();
    const rendered = override ?? systemScheme;
    const target: ColorScheme = rendered === 'dark' ? 'light' : 'dark';
    const next = target === systemScheme ? null : target;
    writeOverride(next);
    applyOverride(next);
    set({ override: next });
  },
}));

export const selectResolvedScheme = (state: ThemeState): ColorScheme =>
  state.override ?? state.systemScheme;

export function initThemeSync() {
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = (event: MediaQueryListEvent) => {
    useThemeStore.setState({ systemScheme: event.matches ? 'dark' : 'light' });
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    const override = readOverride();
    applyOverride(override);
    useThemeStore.setState({ override });
  };

  applyOverride(useThemeStore.getState().override);
  media.addEventListener('change', onSystemChange);
  window.addEventListener('storage', onStorage);

  return () => {
    media.removeEventListener('change', onSystemChange);
    window.removeEventListener('storage', onStorage);
  };
}
