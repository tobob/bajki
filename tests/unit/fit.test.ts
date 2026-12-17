import { fitText, textHeight } from '@/reader/fit';
import { describe, expect, it } from '@jest/globals';

describe('text fitting', () => {
  it('grows short text to the ceiling and shrinks long text to the floor', () => {
    expect(fitText('Dobranoc.', 300, 200, 14.5, 22)).toBe(22);
    expect(fitText('słowo '.repeat(400), 300, 200, 14.5, 22)).toBe(14.5);
  });
  it('needs more height at a bigger size', () => {
    const t = 'Pszczółki wracały z łąki do ula, jedna za drugą.';
    expect(textHeight(t, 200, 22)).toBeGreaterThan(textHeight(t, 200, 15));
  });
});
