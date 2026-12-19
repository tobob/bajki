/**
 * The end-to-end suites the app runs by itself (`-bajkiE2E <suite>`, DEV on iOS; tools/e2e/run.mjs launches them
 * and reads the history). Each suite presses the real controls by testID (src/e2e/probe.ts) and checks what the
 * screens report. A suite ends with `done=ok`, or `fail=<why>` at the first broken expectation.
 */
import { voicePlaying } from '@/audio';
import { BOOK_LIST } from '@/content';
import { VOICE } from '@/intro/voice';
import { endTour, rectOf, tourStep } from '@/intro/tour';
import { STEPS } from '@/intro/script';
import { getSettings, setSettings } from '@/state/settings';

import { canPress, errorCount, log, openedUrl, press, probeMode, seen } from './probe';

class Fail extends Error {}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** wait until `ok()` holds (polling), or fail with `what` */
async function until(what: string, ok: () => unknown, ms = 8000): Promise<void> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (ok()) return;
    await wait(100);
  }
  throw new Fail(`timed out: ${what}`);
}
function expect(ok: unknown, what: string): void {
  if (!ok) throw new Fail(what);
}
/** press a control, waiting for it to be on screen first */
async function tap(id: string, ms = 8000): Promise<void> {
  await until(`control ${id}`, () => canPress(id), ms);
  press(id);
  await wait(250);
}
const reader = () => seen('reader') as { slug: string; screen: number; pages: number; night: boolean; music: boolean; bar: boolean; facts: boolean; over: number; landscape: boolean } | undefined;
const library = () => seen('library') as { lang: string; night: boolean; books: string[]; h: string } | undefined;
const intro = () => seen('intro') as { step: string | null; n: number; total: number } | undefined;
const site = () => seen('site') as { notice: string | null } | undefined;
const grownups = () => seen('grownups') as { open: boolean; lang: string; music: boolean } | undefined;

async function atLibrary() {
  await until('the library', () => library() && !reader());
}

/** open a story from the library (its "Read" button) and come to its cover */
async function openBook(slug: string) {
  await atLibrary();
  await tap(`read-${slug}`);
  await until(`${slug} open`, () => reader()?.slug === slug);
}

/** read forward from the cover to the end card, checking every page's text fits its card */
async function readThrough(slug: string, swipe: boolean) {
  await tap('reader-start');
  await until('page 1', () => reader()?.screen === 1);
  const N = reader()!.pages;
  for (let i = 1; i <= N; i++) {
    await until(`page ${i}`, () => reader()?.screen === i);
    await wait(500); // the text has laid out
    const over = reader()!.over;
    log({ page: `${slug}:${i}`, over });
    expect(over <= 2, `${slug} page ${i}: the text is ${over} pt taller than its card`);
    // vary the turns: the arrow, a swipe, a double tap, a tap on the picture's right edge
    await tap(swipe ? (['reader-next', 'reader-swipe-next', 'reader-double-tap', 'reader-edge-next'] as const)[i % 4]! : 'reader-next');
  }
  await until('the end card', () => reader()?.screen === N + 1);
  await until('the end buttons', () => canPress('reader-again') && canPress('reader-more'));
  const book = BOOK_LIST.find((b) => b.slug === slug)!;
  if (book.facts_checked?.length) await until('the facts button', () => canPress('reader-facts'));
  log({ end: slug });
}

export const SUITES: Record<string, () => Promise<void>> = {
  /** the app starts at the library with every bundled story, no errors */
  async launch() {
    await atLibrary();
    const want = BOOK_LIST.map((b) => b.slug).sort();
    expect(JSON.stringify([...library()!.books].sort()) === JSON.stringify(want), `library shows ${library()!.books.join(',')} not ${want.join(',')}`);
    log({ books: want.join(',') });
  },

  /** Bob's intro on the first launch, played through with "Next": every step, its control lit */
  async 'intro-play'() {
    await until('the intro starts', () => intro()?.step === 'hello', 12000);
    for (let k = 0; k < STEPS.length; k++) {
      const s = STEPS[k]!;
      await until(`intro step ${s.id}`, () => intro()?.step === s.id, 10000);
      if (s.target !== 'none') await until(`${s.id}: its control (${s.target}) on screen`, () => rectOf(s.target), 6000);
      if (s.at === 'page') await until(`${s.id}: reader at page ${s.page}`, () => reader()?.screen === s.page);
      log({ step: s.id, lit: s.target });
      // Bob is drawn and on screen (iPad 2026-12-17: the steps went on while he was nowhere to be seen)
      await until(`${s.id}: Bob on screen`, () => {
        // at least a quarter of Bob by his bubble (132 pt box: ≈ 6000 pt² of him), on any screen size
        const b = seen('bob') as { step: string; area: number; canvas: string; window: string } | undefined;
        return b?.step === s.id && b.area > 1500 && b.canvas === b.window;
      }, 10000).catch(() => {
        throw new Fail(`${s.id}: Bob not on screen (${JSON.stringify(seen('bob') ?? null)})`);
      });
      // and he speaks: the recorded line plays (Bob 2026-12-18: from step 12 on he went quiet)
      if (VOICE[getSettings().lang ?? 'pl']?.[s.id] || VOICE.pl[s.id]) {
        await until(`${s.id}: Bob's voice plays`, () => voicePlaying(), 5000);
        log({ voice: s.id });
      }
      // and alive: his frames change and the UI-thread clock runs (iPad 2026-12-17: he stood frozen)
      type Bob = { step: string; share: number; area: number; sig: number; clock: number; canvas: string };
      const b0 = seen('bob') as Bob;
      await wait(1600);
      const b1 = seen('bob') as Bob;
      log({ bob: b1.share, area: b1.area, canvas: b1.canvas, clock: b1.clock, moved: b0.sig !== b1.sig });
      expect(b1.step === s.id && b1.clock - b0.clock > 0.8, `${s.id}: Bob's clock stands (${b0.clock} -> ${b1.clock})`);
      expect(b0.sig !== b1.sig, `${s.id}: Bob's frame did not change in 1.6 s`);
      await tap('intro-next');
    }
    await until('the intro ends', () => !intro()?.step);
    await atLibrary();
    expect(getSettings().introSeen, 'introSeen not saved');
  },

  /** "Skip" ends the intro at once, from the middle of the reader */
  async 'intro-skip'() {
    await until('the intro starts', () => intro()?.step === 'hello', 12000);
    for (let k = 0; k < 5; k++) await tap('intro-next');
    await until('the reader under the intro', () => reader());
    await tap('intro-skip');
    await until('the intro ends', () => !tourStep());
    expect(getSettings().introSeen, 'introSeen not saved');
    log({ skipped: true });
  },

  /** every bundled story: open it, read to the end card (arrows and swipes), back a few pages, back home */
  async books() {
    for (const b of BOOK_LIST) {
      await openBook(b.slug);
      await readThrough(b.slug, true);
      await tap('reader-swipe-prev');
      await until('back one page', () => reader()?.screen === b.pages.length);
      await tap('reader-prev');
      await until('back two pages', () => reader()?.screen === b.pages.length - 1);
      await tap('reader-show', 1500).catch(() => {}); // phones: the bar is hidden at first
      await tap('reader-back');
      await atLibrary();
    }
  },

  /** the page's gestures (their handlers) and the round button's place: never over the picture */
  async gestures() {
    const slug = BOOK_LIST[0]!.slug;
    await openBook(slug);
    await tap('reader-start');
    await until('page 1', () => reader()?.screen === 1);
    // the bar hidden (phones' default): the round button sits in its own strip, above the picture, at the right
    if (reader()!.bar) await tap('reader-hide');
    await until('the bar hidden', () => !reader()!.bar);
    await until('the round button measured', () => rectOf('show') && rectOf('picture'));
    await wait(600);
    const sh = rectOf('show')!;
    const pic = rectOf('picture')!;
    log({ show: sh, picture: pic });
    if (!reader()!.landscape) expect(sh.y + sh.height <= pic.y + 0.5, `the round button (${sh.y}+${sh.height}) overlaps the picture (top ${pic.y})`);
    else expect(sh.x >= pic.x + pic.width - 0.5, `the round button (x ${sh.x}) overlaps the picture (right ${pic.x + pic.width})`);
    expect(sh.x + sh.width > pic.x + pic.width * 0.75 || reader()!.landscape, 'the round button is not at the far right');
    // a double tap = exactly one page on
    await tap('reader-double-tap');
    await until('page 2 (double tap)', () => reader()?.screen === 2);
    await wait(700);
    expect(reader()!.screen === 2, `a double tap turned ${reader()!.screen - 1} pages`);
    // the picture's middle does nothing, its edges turn
    await tap('reader-edge-middle');
    await wait(500);
    expect(reader()!.screen === 2, 'a tap in the middle of the picture turned the page');
    await tap('reader-edge-next');
    await until('page 3 (right edge)', () => reader()?.screen === 3);
    await tap('reader-edge-prev');
    await until('page 2 (left edge)', () => reader()?.screen === 2);
    await tap('reader-swipe-next');
    await until('page 3 (swipe)', () => reader()?.screen === 3);
    await tap('reader-swipe-prev');
    await until('page 2 (swipe back)', () => reader()?.screen === 2);
    // the text fits at the default font: no autoscroll
    await wait(4200);
    const t = seen('text') as { over: number; auto: string; y: number } | undefined;
    expect(t && t.over <= 2 && t.auto === 'off' && t.y === 0, `the text scrolled though it fits (${JSON.stringify(t ?? null)})`);
    log({ gestures: 'ok' });
  },

  /** a big system font (the runner sets the simulator's text size): the text overflows, autoscrolls after ~3.5 s, a touch stops it */
  async overflow() {
    const slug = BOOK_LIST[0]!.slug;
    await openBook(slug);
    await tap('reader-start');
    const text = () => seen('text') as { screen: number; over: number; auto: string; y: number } | undefined;
    // the longest of the first pages overflows for sure
    let found = false;
    for (let i = 1; i <= 6 && !found; i++) {
      await until(`page ${i}`, () => reader()?.screen === i && text()?.screen === i);
      await wait(400);
      if ((text()?.over ?? 0) > 2) found = true;
      else await tap('reader-next');
    }
    expect(found, `no page overflows with the big font (${JSON.stringify(text() ?? null)})`);
    const t0 = text()!;
    log({ overflow: t0.over, screen: t0.screen });
    // nothing moves before ~3.5 s
    await wait(2000);
    expect(text()!.y === 0, `the autoscroll started too early (y ${text()!.y})`);
    // then it moves down, slowly
    await until('the autoscroll moves', () => text()!.y > 4, 5000);
    const y1 = text()!.y;
    await wait(1000);
    const y2 = text()!.y;
    log({ y1, y2, pace: y2 - y1 });
    expect(y2 - y1 > 0 && y2 - y1 <= 25, `the autoscroll pace is ${y2 - y1} pt/s`);
    // a touch stops it for this page
    await tap('reader-text-touch');
    const y3 = text()!.y;
    await wait(1500);
    expect(text()!.auto === 'stopped' && Math.abs(text()!.y - y3) <= 2, `the autoscroll went on after a touch (${y3} -> ${text()!.y})`);
    // the next page starts from the top again
    await tap('reader-next');
    await until('next page from the top', () => text()?.screen === t0.screen + 1 && text()!.y === 0);
    log({ autoscroll: 'ok' });
  },

  /** the story picture stays alive after every way of turning (Bob 1.0.2: after a swipe it stood still) */
  async 'picture-alive'() {
    type Pic = { sig: number; clock: number; over: number; frames: number };
    const pic = () => seen('picture') as Pic | undefined;
    const slug = BOOK_LIST[0]!.slug;
    const alive = async (what: string) => {
      await wait(1100); // the fade is over
      await until(`${what}: picture probe`, () => pic());
      const a = pic()!;
      await wait(1200);
      const b = pic()!;
      log({ alive: what, sig: b.sig !== a.sig, clock: Math.round((b.clock - a.clock) * 100) / 100, over: b.over, frames: b.frames - a.frames });
      expect(b.over === 0, `${what}: the old page's frame still covers the picture (opacity ${b.over})`);
      expect(b.clock - a.clock > 0.6, `${what}: the picture's clock stands (${a.clock} -> ${b.clock})`);
      expect(b.frames - a.frames > 15, `${what}: the picture's loop drew ${b.frames - a.frames} frames in 1.2 s`);
      expect(b.sig !== a.sig, `${what}: the picture did not change in 1.2 s`);
    };
    await openBook(slug);
    await alive('cover');
    await tap('reader-start');
    await until('page 1', () => reader()?.screen === 1);
    await alive('page 1');
    await tap('reader-next');
    await alive('arrow');
    await tap('reader-pan-partial');
    await wait(600);
    expect(reader()!.screen === 2, 'a partial swipe turned the page');
    await alive('partial swipe');
    await tap('reader-pan-cancelled');
    await wait(700);
    expect(reader()!.screen === 2, 'a cancelled swipe turned the page');
    await alive('cancelled swipe');
    await tap('reader-pan-flick');
    await until('page 3 (flick)', () => reader()?.screen === 3);
    await alive('flick');
    await tap('reader-swipe-next');
    await until('page 4 (swipe)', () => reader()?.screen === 4);
    await alive('swipe');
    // a swipe in the middle of a crossfade
    press('reader-next');
    await wait(250);
    await tap('reader-pan-flick');
    await until('page 6', () => reader()?.screen === 6);
    await alive('swipe during a fade');
    // a double tap in the middle of a fade
    press('reader-next');
    await wait(200);
    press('reader-double-tap');
    await until('page 8', () => reader()?.screen === 8);
    await alive('double tap during a fade');
    // a burst of turns, back and forth
    for (const id of ['reader-next', 'reader-swipe-next', 'reader-prev', 'reader-double-tap', 'reader-swipe-prev']) {
      press(id);
      await wait(90);
    }
    await alive('a burst of turns');
    log({ pictureAlive: 'ok' });
  },

  /** page turns timed (the probes quiet): each fade logs when it started after the turn and its frames */
  async 'turn-perf'() {
    const slug = BOOK_LIST[0]!.slug;
    await openBook(slug);
    await tap('reader-start');
    await until('page 1', () => reader()?.screen === 1);
    await wait(1500);
    probeMode.quiet = true;
    for (const id of ['reader-next', 'reader-next', 'reader-swipe-next', 'reader-next', 'reader-double-tap', 'reader-swipe-next', 'reader-next', 'reader-prev']) {
      press(id);
      await wait(1500);
    }
    probeMode.quiet = false;
    log({ turnPerf: 'ok' });
  },

  /** the reader's controls: the bar, night mode, music, hiding the bar, the facts and their gate */
  async controls() {
    const slug = BOOK_LIST.find((b) => b.facts_checked?.length)!.slug;
    await openBook(slug);
    await tap('reader-start');
    if (!reader()!.bar) await tap('reader-show');
    await until('the bar', () => reader()!.bar);
    const night = reader()!.night;
    await tap('reader-night');
    await until('night mode toggled', () => reader()!.night === !night);
    await tap('reader-night');
    await until('night mode back', () => reader()!.night === night);
    const music = reader()!.music;
    await tap('reader-music');
    await until('music toggled', () => reader()!.music === !music);
    await tap('reader-music');
    await until('music back', () => reader()!.music === music);
    await tap('reader-hide');
    await until('the bar hidden', () => !reader()!.bar);
    await tap('reader-show');
    await until('the bar back', () => reader()!.bar);
    // to the end card and its facts
    const N = reader()!.pages;
    while (reader()!.screen <= N) await tap('reader-next');
    await tap('reader-facts');
    await until('the facts sheet', () => reader()!.facts && canPress('fact-source-0'));
    // a source opens only after the gate: a wrong answer closes the gate and opens nothing
    await tap('fact-source-0');
    await tap('gate-hold');
    await tap('gate-wrong');
    await until('back at the facts', () => canPress('fact-source-0'));
    expect(!openedUrl(), 'a wrong answer opened the source');
    await tap('fact-source-0');
    await tap('gate-hold');
    await tap('gate-right');
    await until('the source opens', () => openedUrl(), 3000);
    await tap('facts-close');
    await until('the facts closed', () => !reader()!.facts);
  },

  /** the grown-ups' corner: cancel, a wrong answer, the right one; a site link (notice, cancel, open); the language there switches the app */
  async gate() {
    await atLibrary();
    await tap('library-grownups');
    await until('the gate', () => grownups() && !grownups()!.open);
    await tap('gate-cancel');
    await atLibrary();
    await tap('library-grownups');
    await tap('gate-hold');
    await tap('gate-wrong');
    await atLibrary();
    expect(!grownups(), 'a wrong answer let the grown-ups in');
    await tap('library-grownups');
    await tap('gate-hold');
    await tap('gate-right');
    await until('the grown-ups corner', () => grownups()?.open);
    // our pages on pastelki.club: a notice first; Cancel opens nothing, Open hands the address to the browser
    await tap('site-support');
    await until('the browser notice', () => !!site()?.notice);
    await tap('site-cancel');
    await until('the notice closed', () => !site()?.notice);
    expect(!openedUrl(), 'Cancel opened the page');
    await tap('site-privacy');
    await until('the browser notice', () => !!site()?.notice);
    await tap('site-open');
    await until('the page opens', () => /^https:\/\/pastelki\.club\/(pl|en)\/apps\/bajki\/privacy$/.test(openedUrl() ?? ''), 3000);
    await tap('lang-en');
    await until('English', () => grownups()!.lang === 'en');
    await tap('grownups-close');
    await until('the library in English', () => library()?.lang === 'en');
    log({ h: library()!.h });
    await tap('library-grownups');
    await tap('gate-hold');
    await tap('gate-right');
    await tap('lang-pl');
    await tap('grownups-close');
    await until('the library in Polish', () => library()?.lang === 'pl');
    log({ h: library()!.h });
    setSettings((s) => ({ ...s, lang: 'auto' }));
  },

  /** the language from the launch (the device's): the library in it */
  async lang() {
    await atLibrary();
    log({ lang: library()!.lang, h: library()!.h });
  },

  /** relaunch, part 1: change night, music, a book's page */
  async 'persist-set'() {
    const slug = BOOK_LIST[0]!.slug;
    await openBook(slug);
    await tap('reader-start');
    await tap('reader-next');
    await tap('reader-next');
    await until('page 3', () => reader()?.screen === 3);
    if (!reader()!.bar) await tap('reader-show');
    if (reader()!.night) await tap('reader-night');
    if (reader()!.music) await tap('reader-music');
    await until('day, no music', () => !reader()!.night && !reader()!.music);
    log({ set: `${slug}:3 day nomusic` });
  },
  /** relaunch, part 2 (same storage): all of it is remembered */
  async 'persist-check'() {
    await atLibrary();
    expect(!library()!.night, 'night mode was not remembered');
    const slug = BOOK_LIST[0]!.slug;
    await openBook(slug);
    expect(reader()!.screen === 3, `the book opened at ${reader()!.screen}, not page 3`);
    expect(!reader()!.music, 'music off was not remembered');
    log({ remembered: true });
  },
};

/** run the launch's suite (root layout, after the first screen is up) */
export async function runSuite(name: string): Promise<void> {
  const suite = SUITES[name];
  if (!suite) return log({ fail: `no suite ${name}` });
  await wait(1500);
  try {
    if (name !== 'intro-play' && name !== 'intro-skip' && tourStep()) endTour();
    await suite();
    const errors = errorCount();
    log(errors ? { fail: `${errors} console error(s)` } : { done: 'ok' });
  } catch (e) {
    log({ fail: e instanceof Fail ? e.message : `crash: ${String(e)}`, errors: errorCount() });
  }
}
