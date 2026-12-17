/** The bundled content (tools/sync-stories.mjs): published only, every picture there, no em dash, engine builds every page. */
import { describe, expect, it } from '@jest/globals';
import { BOOK_LIST, BOOKS, bookArt, PICTURES, UI } from '@/content';
import { endScene, NEST } from '@/reader/end';
import { pageProject } from '@/vendor/pastelki/bajki/stage';
import { parseSvg } from '@/render/svg';

const scenesOf = (slug: string) => {
  const b = BOOKS[slug]!;
  return [b.cover, ...b.pages, endScene(b)];
};

describe('bundled books', () => {
  it('has the published books only, each with Polish and English', () => {
    expect(BOOK_LIST.length).toBeGreaterThan(0);
    for (const b of BOOK_LIST) {
      expect(b.status).toBe('published');
      expect(b.langs).toEqual(expect.arrayContaining(['pl', 'en']));
      for (const l of b.langs) {
        expect(b.title[l]).toBeTruthy();
        for (const p of b.pages) expect(p.text[l]).toBeTruthy();
      }
    }
  });

  it('has every picture a screen draws', () => {
    for (const b of BOOK_LIST)
      for (const s of scenesOf(b.slug))
        for (const l of s.layers) expect([b.slug, l.picture, l.picture in PICTURES || l.picture === NEST && NEST in PICTURES]).toEqual([b.slug, l.picture, true]);
  });

  it('builds the engine project of every screen with all its pictures', () => {
    for (const b of BOOK_LIST) {
      const art = bookArt(b.slug);
      for (const s of scenesOf(b.slug)) {
        const p = pageProject(s, art.pics, art.svgs, 't');
        expect(p.layers.length).toBeGreaterThanOrEqual(s.layers.filter((l) => !l.cluster).length);
      }
    }
  });

  it('has no em dash in any text', () => {
    const all = JSON.stringify([BOOK_LIST.map((b) => [b.title, b.blurb, b.pages.map((p) => p.text), b.end, b.facts_checked]), UI]);
    expect(all.includes('—')).toBe(false);
  });
});

describe('pictures', () => {
  it('parse with nothing the renderer cannot draw', () => {
    const bad: string[] = [];
    for (const [slug, p] of Object.entries(PICTURES)) {
      const doc = parseSvg(p.svg);
      if (doc.unsupported.length) bad.push(`${slug}: ${doc.unsupported.join(', ')}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('facts', () => {
  it('shows only facts with a web source, each in Polish and English', () => {
    for (const b of BOOK_LIST)
      for (const f of b.facts_checked ?? []) {
        expect([b.slug, /^https?:\/\//.test(f.source)]).toEqual([b.slug, true]);
        expect([b.slug, !!(f.claims?.en ?? f.claim)]).toEqual([b.slug, true]);
      }
  });
});
