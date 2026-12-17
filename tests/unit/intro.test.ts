/** Bob's intro script: every step in every language, the button labels filled in, short lines, no em dash. */
import { describe, expect, it } from '@jest/globals';
import { LANGS } from '@/i18n';
import { LINES, lineOf, STEPS } from '@/intro/script';
import ui from '../../content/ui.json';

const UI = ui as Record<string, { read: string; start: string; goodnight: string }>;

describe('intro script', () => {
  it('has every step and the bubble buttons in all 17 languages', () => {
    for (const l of LANGS) {
      const lines = LINES[l]!;
      expect(lines).toBeTruthy();
      for (const s of STEPS) expect([l, s.id, typeof lines[s.id] === 'string' && lines[s.id].length > 0]).toEqual([l, s.id, true]);
      expect(Object.values(lines.ui).every(Boolean)).toBe(true);
    }
  });
  it('fills in the real button labels and has no em dash', () => {
    for (const l of LANGS)
      for (const s of STEPS) {
        const t = lineOf(l, s.id, UI[l]!);
        expect(t).not.toMatch(/[{}]/);
        expect(t.includes('—')).toBe(false);
      }
  });
  it('keeps Bob short: at most three sentences a line (pl, en)', () => {
    for (const l of ['pl', 'en'])
      for (const s of STEPS) expect(lineOf(l, s.id, UI[l]!).split(/[.!?](\s|$)/).filter((x) => x && x.trim()).length).toBeLessThanOrEqual(3);
  });
});
