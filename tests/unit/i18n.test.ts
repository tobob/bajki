/** App strings: the same keys in all 17 languages, the gate's number words, no em dash. */
import { describe, expect, it } from '@jest/globals';
import { LANGS, LOCALES } from '@/i18n';
import en from '@/i18n/locales/en';


describe('locales', () => {
  it('has every key everywhere', () => {
    const keys = Object.keys(en.strings).sort();
    for (const l of LANGS) {
      expect([l, Object.keys(LOCALES[l].strings).sort()]).toEqual([l, keys]);
      expect(LOCALES[l].numbers).toHaveLength(10);
      expect(JSON.stringify(LOCALES[l]).includes('—')).toBe(false);
    }
  });
});
