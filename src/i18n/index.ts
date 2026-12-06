// Lightweight i18n. English source strings are the keys, so untranslated text
// falls back to English instead of showing ids. Translations live in
// locales/<lang>/<area>.ts and are lazy-loaded per language.
export type Lang = 'en' | 'ja' | 'th';
export type LangPref = 'system' | Lang;

export const LANGUAGES: { id: Lang; label: string; english: string; locale: string }[] = [
  { id: 'en', label: 'English', english: 'English', locale: 'en' },
  { id: 'ja', label: '日本語', english: 'Japanese', locale: 'ja-JP' },
  { id: 'th', label: 'ไทย', english: 'Thai', locale: 'th-TH' },
];

type Dict = Record<string, string>;
const loaders = import.meta.glob<{ default: Dict }>('./locales/*/*.ts');
const dicts: Record<Lang, Dict> = { en: {}, ja: {}, th: {} };
const loaded = new Set<Lang>(['en']);
let current: Lang = 'en';

export function resolveLang(pref?: string | null): Lang {
  if (pref === 'en' || pref === 'ja' || pref === 'th') return pref;
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase();
  if (nav.startsWith('ja')) return 'ja';
  if (nav.startsWith('th')) return 'th';
  return 'en';
}

export async function loadLang(lang: Lang): Promise<void> {
  if (!loaded.has(lang)) {
    const entries = Object.entries(loaders).filter(([path]) => path.startsWith(`./locales/${lang}/`));
    const mods = await Promise.all(entries.map(([, load]) => load()));
    for (const m of mods) Object.assign(dicts[lang], m.default);
    loaded.add(lang);
  }
  current = lang;
  try { localStorage.setItem('foundyfit:lang', lang); } catch { /* ignore */ }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export const getLang = () => current;
export const langLocale = (l: Lang = current) => LANGUAGES.find((x) => x.id === l)?.locale ?? 'en';

const missing = new Set<string>();

/** Translates an English source string. `{name}` placeholders are filled from `vars`. */
export function t(source: string, vars?: Record<string, string | number | undefined>): string {
  let out = source;
  if (current !== 'en') {
    const hit = dicts[current][source];
    if (hit) out = hit;
    else if (import.meta.env.DEV && source.trim()) {
      missing.add(source);
      (globalThis as unknown as { __ffMissing?: Set<string> }).__ffMissing = missing;
    }
  }
  return vars ? out.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] === undefined ? `{${k}}` : String(vars[k]))) : out;
}

/** For tests: inject a dictionary without the lazy loader. */
export function __setDictForTest(lang: Lang, dict: Dict) {
  dicts[lang] = dict;
  loaded.add(lang);
  current = lang;
}
