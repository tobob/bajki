/**
 * The site's text fitting (ReaderPage.tsx: the page text grows up to CEIL and shrinks down to FLOOR so it fills its
 * card without scrolling), done by estimate: words wrapped at an average glyph width of the rounded font
 * (CJK glyphs are square). The reader still scrolls if a phone's text size makes it overflow.
 */
const LINE = 1.5;

function width(word: string): number {
  let w = 0;
  for (const ch of word) w += ch.charCodeAt(0) >= 0x2e80 ? 1 : ch === ' ' ? 0.28 : 0.54;
  return w;
}

/** height (px) the text needs at font size `s` in a box `w` px wide */
export function textHeight(text: string, w: number, s: number): number {
  const max = w / s;
  let lines = 0;
  for (const para of text.split('\n')) {
    lines++;
    let col = 0;
    // CJK has no spaces: every glyph may break
    const words = /[⺀-鿿　-ヿ]/.test(para) ? [...para] : para.split(/\s+/);
    for (const word of words) {
      const ww = width(word);
      const gap = col > 0 && !/[⺀-鿿　-ヿ]/.test(word) ? 0.28 : 0;
      if (col > 0 && col + gap + ww > max) {
        lines++;
        col = ww;
      } else col += gap + ww;
    }
  }
  return lines * s * LINE;
}

/** the largest font size in [min, max] (0.5 px steps) at which the text fits a w × h box */
export function fitText(text: string, w: number, h: number, min: number, max: number): number {
  for (let s = max; s > min; s -= 0.5) if (textHeight(text, w, s) <= h) return s;
  return min;
}

export const LINE_HEIGHT = LINE;
