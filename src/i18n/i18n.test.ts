import { describe, it, expect, afterEach } from 'vitest';
import { t, __setDictForTest, resolveLang } from './index';

const modules = import.meta.glob<{ default: Record<string, string> }>('./locales/*/*.ts', { eager: true });

afterEach(() => __setDictForTest('en', {}));

describe('i18n', () => {
  it('falls back to English and interpolates', () => {
    __setDictForTest('ja', { 'Hello {name}': 'こんにちは、{name}' });
    expect(t('Hello {name}', { name: 'Ken' })).toBe('こんにちは、Ken');
    expect(t('Untranslated')).toBe('Untranslated');
  });
  it('resolves explicit preferences', () => {
    expect(resolveLang('th')).toBe('th');
    expect(resolveLang('ja')).toBe('ja');
  });
  it('has no empty translations and keeps placeholders intact', () => {
    for (const [path, mod] of Object.entries(modules)) {
      for (const [src, tr] of Object.entries(mod.default)) {
        expect(tr.trim(), `${path}: "${src}"`).not.toBe('');
        const want = [...src.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        const got = [...tr.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
        expect(got, `${path}: placeholders in "${src}"`).toEqual(want);
      }
    }
  });
  it('ships Japanese and Thai for the same areas', () => {
    const areas = (lang: string) => Object.keys(modules).filter((p) => p.includes(`/locales/${lang}/`)).map((p) => p.split('/').pop()).sort();
    expect(areas('th')).toEqual(areas('ja'));
  });
});
