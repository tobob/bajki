#!/usr/bin/env node
/**
 * Pastelki "Bajki do czytania" -> this app's bundled, fully offline content.
 *
 *   npm run sync              # pull every PUBLISHED story + its pictures, validate, write content/, print what is new
 *   npm run sync -- --dry     # fetch and validate, write nothing (shows what a sync would change)
 *   npm run sync -- --check   # exit 1 when the bundled content differs from the site (for a pre-release check)
 *
 * Sources (read only, nothing is ever written to Pastelki):
 *   - the site's public API (PASTELKI_URL, default https://pastelki.club):
 *       GET /api/bajki            the list; only cards with status "published" are taken (drafts never reach the app)
 *       GET /api/bajki/<slug>     the book + its pictures (always the latest APPROVED file of each library picture)
 *       GET /files/<slug>/<slug>-v<n>.svg   each picture, once per version (versioned files never change, so a
 *                                 picture already bundled at that version is not fetched again)
 *   - the Pastelki repo (PASTELKI_REPO, default ~/.openclaw/workspace/pastelki), for what the API does not serve:
 *       frontend/src/video/{model,anims,face,path,particles,seeded}.ts and frontend/src/bajki/{book,stage,film}.ts:
 *         the reader's engine, copied into src/vendor/pastelki (the app draws pages with the very same logic)
 *       frontend/src/data/bajki-ui.json      the reader's texts in 17 languages
 *       frontend/src/data/stories.json       the story groups of the list (series sections) and their names
 *       frontend/src/bajki/film/<slug>.json  shots of the film, for books whose pages are real film shots
 *       frontend/src/bajki/art.ts            the films' own drawings (`film-…` pictures), only when a book uses them
 *
 * Requests are few, sequential and paced (the Mac shares Bob's IP with his browsing; nginx rate-limits crawls).
 * Validation (any problem = exit 1, nothing written): status published, pl + en present, every picture of every page
 * bundled, no long dash "—" left in any text (rewritten to "-" exactly like the site build does), SVGs plain (no script, no external refs).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content');
const VENDOR = join(ROOT, 'src/vendor/pastelki');
const GENERATED = join(ROOT, 'src/content/generated.ts');
const BASE = (process.env.PASTELKI_URL ?? 'https://pastelki.club').replace(/\/$/, '');
const REPO = process.env.PASTELKI_REPO ?? join(homedir(), '.openclaw/workspace/pastelki');
const DRY = process.argv.includes('--dry') || process.argv.includes('--check');
const CHECK = process.argv.includes('--check');
const QUIET = process.argv.includes('--quiet');
const PACE_MS = 350;
const LANGS = ['pl', 'en', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'sv', 'tr', 'ja', 'zh', 'uk', 'cs', 'sk', 'ro', 'hu'];
const OK_URL = /^\/files\/([a-z0-9-]+)\/([a-z0-9-]+)-v(\d+)\.svg$/;
const EM_DASH = '—';

/** The site's own rewrite (pastelki frontend/vite.config.ts `noEmDash`): approved episode texts keep their "—" in the
 *  data, the page shows a plain hyphen. The app shows exactly what the site shows. */
let dashes = 0;
const noEmDash = (v) => {
  if (typeof v === 'string') {
    if (!v.includes(EM_DASH)) return v;
    dashes++;
    return v.replaceAll(` ${EM_DASH} `, ' - ').replaceAll(EM_DASH, '-');
  }
  if (Array.isArray(v)) return v.map(noEmDash);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, noEmDash(x)]));
  return v;
};
const log = (...a) => !QUIET && console.log(...a);
const problems = [];
const fail = (msg) => problems.push(msg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);
const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : fallback);
const stable = (v) => JSON.stringify(v, null, 1) + '\n';

let lastFetch = 0;
async function get(path, kind = 'json') {
  const wait = lastFetch + PACE_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastFetch = Date.now();
  const r = await fetch(BASE + path, { headers: { 'User-Agent': 'bajki-app-sync (offline bundle; read only)', Accept: kind === 'json' ? 'application/json' : 'image/svg+xml' } });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return kind === 'json' ? r.json() : r.text();
}

// ── 1. the engine (src/vendor/pastelki) ─────────────────────────────────────────────────────────────────────────
const ENGINE = [
  ['video/model.ts'], ['video/anims.ts'], ['video/face.ts'], ['video/path.ts'], ['video/particles.ts'], ['video/seeded.ts'],
  ['bajki/book.ts'], ['bajki/stage.ts'], ['bajki/film.ts'],
];
function vendorEngine() {
  const changed = [];
  for (const [rel] of ENGINE) {
    const src = join(REPO, 'frontend/src', rel);
    if (!existsSync(src)) {
      fail(`engine file missing in the Pastelki repo: ${src}`);
      continue;
    }
    let code = readFileSync(src, 'utf8');
    // Vite-only: the film shots are bundled by the app (content/films), not fetched by URL
    if (rel === 'bajki/film.ts') code = code.replace(/\nconst files = import\.meta\.glob[\s\S]*?\n}\n/, '\n');
    if (/import\.meta/.test(code)) fail(`${rel}: uses import.meta (Vite only); teach tools/sync-stories.mjs to cut it out`);
    const out = `// Copied from the Pastelki repo (frontend/src/${rel}) by tools/sync-stories.mjs. Do not edit here: change it in\n`
      + `// Pastelki and run \`npm run sync\`. The app draws book pages with this very logic, so they move like on the site.\n`
      + `/* eslint-disable */\n` + code;
    const dst = join(VENDOR, rel);
    if ((existsSync(dst) ? readFileSync(dst, 'utf8') : '') !== out) {
      changed.push(rel);
      if (!DRY) {
        mkdirSync(dirname(dst), { recursive: true });
        writeFileSync(dst, out);
      }
    }
  }
  return changed;
}

// ── helpers on books ────────────────────────────────────────────────────────────────────────────────────────────
const scenesOf = (b) => [b.cover, ...b.pages, ...(b.sleep ? [b.sleep] : [])];
const sceneSlugs = (s) => (s.film ? s.film.use ?? [] : (s.layers ?? []).map((l) => l.picture));
/** the same key as the engine's film.ts `filmKey` (which shot a page shows) */
const filmKey = (f) => [f.episode ?? '', f.t, f.to ?? '', f.world ?? '', (f.hide ?? []).join(','), (f.fly ?? []).join(','), f.quiet ? 'q' : '',
  f.stroll ? `${f.stroll}:${(f.range ?? []).join('-')}` : ''].join('|');
/** the end screen's pictures (ReaderPage.tsx endScene): Bob always sleeps in his nest */
const END_EXTRA = ['gniazdo-bazanta'];

/** Every text of a book with where it is, for the language and long-dash checks. */
function textsOf(b) {
  const out = [['title', b.title], ['blurb', b.blurb], ['end', b.end]];
  b.pages.forEach((p, i) => out.push([`page ${i + 1}`, p.text]));
  return out;
}

/** The languages a book carries completely (title, blurb, every page, end). */
function langsOf(b) {
  return LANGS.filter((l) => textsOf(b).every(([, t]) => typeof t?.[l] === 'string' && t[l].trim()));
}

const pick = (t, langs) => Object.fromEntries(langs.filter((l) => t?.[l]).map((l) => [l, t[l]]));

/** The book as bundled: only what the reader uses, only complete languages. */
function trimBook(b, langs) {
  const scene = (s) => {
    const { note: _note, ...rest } = s;
    return rest;
  };
  return {
    slug: b.slug, episode: b.episode, status: b.status, langs,
    title: pick(b.title, langs), blurb: pick(b.blurb, langs), age: b.age, minutes: b.minutes,
    cover: scene(b.cover),
    pages: b.pages.map((p) => ({ ...scene(p), text: pick(p.text, langs) })),
    ...(b.sleep ? { sleep: scene(b.sleep) } : {}),
    end: pick(b.end, langs),
    facts_checked: (b.facts_checked ?? []).map((f) => ({ claim: f.claim, ...(f.claims ? { claims: pick(f.claims, langs) } : {}), source: f.source })),
  };
}

function checkSvg(slug, svg) {
  if (!/^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/.test(svg)) fail(`picture ${slug}: not an SVG`);
  if (/<script|<foreignObject|\son[a-z]+\s*=|javascript:|(?:xlink:)?href\s*=\s*"(?!#)/i.test(svg)) fail(`picture ${slug}: active content or an external reference`);
  if (svg.length > 400_000) fail(`picture ${slug}: ${svg.length} bytes, too big`);
}

// ── film drawings (`film-…` pictures): the repo's art.ts, bundled with the repo's own esbuild ──────────────────────
let filmArt = null;
async function filmArtOf(slug) {
  if (!filmArt) {
    const esbuildPath = join(REPO, 'frontend/node_modules/esbuild/lib/main.js');
    if (!existsSync(esbuildPath)) throw new Error(`a book uses film drawings (${slug}); needs ${esbuildPath} (npm install in pastelki/frontend)`);
    const { build } = await import(pathToFileURL(esbuildPath).href);
    const out = await build({ entryPoints: [join(REPO, 'frontend/src/bajki/art.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
    const file = join(tmpdir(), `bajki-film-art-${process.pid}.mjs`);
    writeFileSync(file, out.outputFiles[0].text);
    try {
      filmArt = (await import(pathToFileURL(file).href)).FILM_ART;
    } finally {
      rmSync(file, { force: true });
    }
  }
  return filmArt[slug];
}

// ── main ─────────────────────────────────────────────────────────────────────────────────────────────────────────
async function main() {
  if (!existsSync(REPO)) throw new Error(`no Pastelki repo at ${REPO} (set PASTELKI_REPO)`);
  const engineChanged = vendorEngine();

  const prevManifest = readJson(join(CONTENT, 'manifest.json'), { books: {}, pictures: {} });
  const prevPictures = readJson(join(CONTENT, 'pictures.json'), {});

  log(`source: ${BASE} (published books only), repo ${REPO}`);
  const list = await get('/api/bajki');
  const cards = (list.books ?? []).filter((c) => c.status === 'published');
  const skipped = (list.books ?? []).length - cards.length;
  if (skipped) log(`(${skipped} unpublished card(s) in the API answer ignored)`);

  const books = {};
  const pictures = {};
  const films = {};
  for (const card of cards) {
    const b = noEmDash(await get(`/api/bajki/${encodeURIComponent(card.slug)}`));
    if (b.status !== 'published') {
      fail(`${card.slug}: status "${b.status}", only published books are bundled`);
      continue;
    }
    const langs = langsOf(b);
    if (!langs.includes('pl') || !langs.includes('en')) fail(`${b.slug}: pl and en must be complete (has: ${langs.join(' ')})`);
    for (const [where, t] of textsOf(b)) for (const l of langs) if (t[l]?.includes(EM_DASH)) fail(`${b.slug} ${where} [${l}]: long dash "—"`);
    for (const f of b.facts_checked ?? []) for (const c of [f.claim, ...Object.values(f.claims ?? {})]) if (c?.includes(EM_DASH)) fail(`${b.slug} fact: long dash "—"`);
    if (b.missing?.length) fail(`${b.slug}: the site cannot draw ${b.missing.join(', ')} (missing in the library)`);

    // pictures: the API's resolved files (latest approved version), each fetched once per version
    const need = new Set([...scenesOf(b).flatMap(sceneSlugs), ...END_EXTRA.filter((s) => b.pictures[s])]);
    for (const slug of need) {
      if (pictures[slug]) continue;
      if (slug.startsWith('film-')) {
        const svg = await filmArtOf(slug);
        if (!svg) fail(`${b.slug}: film drawing ${slug} not in pastelki frontend/src/bajki/art.ts`);
        else (checkSvg(slug, svg), (pictures[slug] = { v: 0, category: 'rzeczy', svg }));
        continue;
      }
      const pic = b.pictures[slug];
      const m = pic && OK_URL.exec(pic.svg);
      if (!m) {
        fail(`${b.slug}: picture ${slug} has no library file (${pic?.svg ?? 'none'})`);
        continue;
      }
      const v = Number(m[3]);
      const prev = prevPictures[slug];
      const svg = prev && prev.v === v ? prev.svg : await get(pic.svg, 'text');
      checkSvg(slug, svg);
      pictures[slug] = { v, category: pic.category, svg };
    }

    // pages that are real film shots: the shots file from the repo, and every shot a page needs must be in it
    if (scenesOf(b).some((s) => s.film)) {
      const fp = join(REPO, 'frontend/src/bajki/film', `${b.slug}.json`);
      const file = readJson(fp, null);
      if (!file) fail(`${b.slug}: pages show film shots but ${fp} is missing`);
      else {
        for (const s of scenesOf(b)) if (s.film && !file.shots[filmKey(s.film)]) fail(`${b.slug}: film shot ${filmKey(s.film)} not in ${fp}`);
        films[b.slug] = file;
      }
    }
    books[b.slug] = trimBook(b, langs);
  }

  // UI texts and the list's sections (series groups) from the repo
  const ui = noEmDash(readJson(join(REPO, 'frontend/src/data/bajki-ui.json'), null));
  if (!ui) fail('frontend/src/data/bajki-ui.json missing in the Pastelki repo');
  const uiOut = ui ? Object.fromEntries(LANGS.filter((l) => ui[l]).map((l) => [l, ui[l]])) : {};
  if (!uiOut.pl || !uiOut.en) fail('bajki-ui.json: pl and en needed');
  const walk = (v, where) => {
    if (typeof v === 'string') return v.includes(EM_DASH) && fail(`ui ${where}: long dash "—"`);
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
  };
  walk(uiOut, 'bajki-ui');
  const stories = noEmDash(readJson(join(REPO, 'frontend/src/data/stories.json'), { groups: [], group_names: {} }));
  const groups = {
    // the site's list order (API order), then its series sections
    order: cards.map((c) => c.slug).filter((s) => books[s]),
    groups: (stories.groups ?? []).map((g) => ({ id: g.id, episodes: g.episodes })),
    names: Object.fromEntries(LANGS.filter((l) => stories.group_names?.[l]).map((l) => [l, stories.group_names[l]])),
  };
  walk(groups.names, 'group names');

  if (!Object.keys(books).length) fail('no published book found: refusing to empty the app');

  // ── report ──
  const manifest = {
    _doc: 'Written by tools/sync-stories.mjs: what the app bundles and from where. Compare with the next sync to see what is new.',
    source: BASE,
    books: Object.fromEntries(Object.entries(books).map(([s, b]) => [s, { pages: b.pages.length, langs: b.langs.length, hash: sha(JSON.stringify(b)) }])),
    pictures: Object.fromEntries(Object.entries(pictures).sort().map(([s, p]) => [s, p.v])),
    films: Object.keys(films).sort(),
  };
  const was = prevManifest.books ?? {};
  const added = Object.keys(books).filter((s) => !was[s]);
  const removed = Object.keys(was).filter((s) => !books[s]);
  const updated = Object.keys(books).filter((s) => was[s] && was[s].hash !== manifest.books[s].hash);
  const picChanges = Object.entries(manifest.pictures).filter(([s, v]) => prevManifest.pictures?.[s] !== v).map(([s, v]) => `${s} ${prevManifest.pictures?.[s] != null ? `v${prevManifest.pictures[s]}→` : 'new '}v${v}`);
  const title = (s) => `${s} („${books[s].title.pl}” / "${books[s].title.en}", ${books[s].pages.length} pages, ${books[s].langs.length} languages)`;

  if (dashes) log(`(${dashes} text(s) with "—" shown with a plain "-", as the site does)`);
  log(`\npublished on the site: ${Object.keys(books).length} book(s)`);
  log(added.length ? `NEW since the last sync (${added.length}):\n${added.map((s) => `  + ${title(s)}`).join('\n')}` : 'no new books since the last sync');
  if (updated.length) log(`changed (${updated.length}):\n${updated.map((s) => `  ~ ${title(s)}`).join('\n')}`);
  if (removed.length) log(`NO LONGER PUBLISHED, removed from the app (${removed.length}):\n${removed.map((s) => `  - ${s}`).join('\n')}`);
  if (picChanges.length) log(`pictures (${picChanges.length}): ${picChanges.join(', ')}`);
  if (engineChanged.length) log(`engine updated from Pastelki: ${engineChanged.join(', ')} (check the reader on the simulator)`);

  if (problems.length) {
    console.error(`\n✗ ${problems.length} problem(s), nothing written:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  const dirty = added.length || updated.length || removed.length || picChanges.length || engineChanged.length;
  if (CHECK) {
    console.log(dirty ? '\n✗ the bundled content is out of date: run npm run sync' : '\n✓ the bundled content matches the site');
    process.exit(dirty ? 1 : 0);
  }
  if (DRY) return log('\n(dry run: nothing written)');

  // ── write ──
  mkdirSync(join(CONTENT, 'books'), { recursive: true });
  mkdirSync(join(CONTENT, 'films'), { recursive: true });
  for (const f of readdirSync(join(CONTENT, 'books'))) if (!books[f.replace(/\.json$/, '')]) rmSync(join(CONTENT, 'books', f));
  for (const f of readdirSync(join(CONTENT, 'films'))) if (!films[f.replace(/\.json$/, '')]) rmSync(join(CONTENT, 'films', f));
  for (const [s, b] of Object.entries(books)) writeFileSync(join(CONTENT, 'books', `${s}.json`), stable(b));
  for (const [s, f] of Object.entries(films)) writeFileSync(join(CONTENT, 'films', `${s}.json`), JSON.stringify(f) + '\n');
  writeFileSync(join(CONTENT, 'pictures.json'), stable(Object.fromEntries(Object.entries(pictures).sort())));
  writeFileSync(join(CONTENT, 'ui.json'), stable(uiOut));
  writeFileSync(join(CONTENT, 'groups.json'), stable(groups));
  writeFileSync(join(CONTENT, 'manifest.json'), stable(manifest));

  const id = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toUpperCase());
  const slugs = Object.keys(books).sort();
  const filmSlugs = Object.keys(films).sort();
  writeFileSync(GENERATED, [
    '// Generated by tools/sync-stories.mjs (npm run sync): the bundled books. Do not edit.',
    ...slugs.map((s) => `import book${id(s)} from '../../content/books/${s}.json';`),
    ...filmSlugs.map((s) => `import film${id(s)} from '../../content/films/${s}.json';`),
    "import pictures from '../../content/pictures.json';",
    "import ui from '../../content/ui.json';",
    "import groups from '../../content/groups.json';",
    '',
    `export const BOOK_JSON: Record<string, unknown> = {\n${slugs.map((s) => `  '${s}': book${id(s)},`).join('\n')}\n};`,
    `export const FILM_JSON: Record<string, unknown> = {\n${filmSlugs.map((s) => `  '${s}': film${id(s)},`).join('\n')}\n};`,
    'export const PICTURE_JSON: Record<string, unknown> = pictures;',
    'export const UI_JSON: Record<string, unknown> = ui;',
    'export const GROUP_JSON: unknown = groups;',
    '',
  ].join('\n'));

  log(`\n✓ written: content/ (${slugs.length} books, ${Object.keys(pictures).length} pictures${filmSlugs.length ? `, ${filmSlugs.length} film files` : ''}) and src/content/generated.ts`);
  if (dirty) {
    log('next: npm run check && npm test, look at the new pages on the simulator, then commit content/ src/');
    for (const s of added) log(`      studio changelog bajki "New story: ${books[s].title.en.replace(/[.!?]$/, '')}." --added   (+ store/whats-new.json "unreleased")`);
  }
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exit(1);
});
