#!/usr/bin/env node
/**
 * End-to-end runner (docs/E2E.md), the same way as Dobranoc's headless runner: no UI driver. It launches the DEV app
 * on a booted iOS simulator with `-bajkiE2E <suite>` (xcrun simctl launch); the app runs that suite by itself
 * (src/e2e/suites.ts: it presses the real controls by testID and checks what the screens report) and writes a
 * history to its key-value store (`bajki.e2e.log`), which this script reads from the app's container with sqlite3.
 *
 *   npm run e2e                          every suite on the simulator "Bajki iPhone" (else the booted one)
 *   npm run e2e -- books gate            the suites whose id starts with these
 *   npm run e2e -- --udid <udid>         another simulator (an iPad: "Bajki iPad")
 *   npm run e2e -- --list
 *   options: --port <n> (Metro, default 8081; started here when it is not running)
 *
 * Needs: the DEV app installed on that simulator (`npx expo run:ios`), sqlite3. Screenshots and logs: tools/e2e/.out/<device>/.
 * Never use the "Dobranoc E2E" simulator (another app's suites run there).
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BUNDLE = 'com.tobob.bajki';
const LOG_KEY = 'bajki.e2e.log';

/**
 * The suites: one or more launches each (a relaunch keeps the storage unless it resets), with launch arguments; a
 * launch passes when the app's history ends with `done=ok` and meets `must` (regexps), and fails at `fail=`.
 */
const BASE = { bajkiReset: '1', bajkiIntro: '0', bajkiLang: 'pl' };
const SUITES = [
  { id: 'launch', title: 'launch: the library with every bundled story', launches: [{ args: { bajkiE2E: 'launch' }, must: ['books='] }] },
  { id: 'intro-play', title: "Bob's intro played through with Next (every step lit)", timeout: 240, launches: [{ args: { bajkiE2E: 'intro-play', bajkiIntro: '' }, must: ['step=bye'] }] },
  { id: 'intro-skip', title: "Bob's intro skipped from the reader", launches: [{ args: { bajkiE2E: 'intro-skip', bajkiIntro: '' }, must: ['skipped=true'] }] },
  { id: 'books', title: 'every story: cover, every page (text fits), end card, back', timeout: 600, launches: [{ args: { bajkiE2E: 'books' }, must: ['end='] }] },
  { id: 'books-en', title: 'every story in English', timeout: 600, launches: [{ args: { bajkiE2E: 'books', bajkiLang: 'en' }, must: ['end='] }] },
  { id: 'gestures', title: 'reader: double tap = one page, picture edges, swipes; the round button in its strip, off the picture', timeout: 120, launches: [{ args: { bajkiE2E: 'gestures', bajkiBar: '0' }, must: ['gestures=ok'] }] },
  { id: 'overflow', title: 'a big system font: the text overflows, autoscrolls after ~3.5 s, a touch stops it', timeout: 150, size: 'accessibility-extra-extra-extra-large', launches: [{ args: { bajkiE2E: 'overflow' }, must: ['autoscroll=ok'] }] },
  { id: 'picture-alive', title: 'the story picture keeps moving after arrows, partial / cancelled / flicked swipes, turns during a fade', timeout: 120, launches: [{ args: { bajkiE2E: 'picture-alive' }, must: ['pictureAlive=ok'] }] },
  { id: 'turn-perf', title: 'page turns timed: fade start after the turn, UI-thread frames, the picture loop\'s longest gap', timeout: 90, launches: [{ args: { bajkiE2E: 'turn-perf' }, must: ['turnPerf=ok'] }] },
  { id: 'controls', title: 'reader: bar, night, music, hide, facts and their gate', timeout: 180, launches: [{ args: { bajkiE2E: 'controls' }, must: ['gateAnswer=wrong', 'openUrl='] }] },
  { id: 'gate', title: "grown-ups' gate: cancel, wrong, right; site link notice; language pl/en", timeout: 180, launches: [{ args: { bajkiE2E: 'gate' }, must: ['gateAnswer=wrong', 'gateAnswer=right', 'openUrl='] }] },
  { id: 'lang-en', title: 'language from the launch: English', launches: [{ args: { bajkiE2E: 'lang', bajkiLang: 'en' }, must: ['lang=en'] }] },
  { id: 'persist', title: 'relaunch: night, music and the page are remembered', launches: [
    { args: { bajkiE2E: 'persist-set' }, must: ['set='] },
    { args: { bajkiE2E: 'persist-check', bajkiReset: '' }, must: ['remembered=true'] },
  ] },
];

const argv = process.argv.slice(2);
const opt = (k, d) => {
  const i = argv.indexOf(k);
  return i >= 0 ? argv.splice(i, 2)[1] : d;
};
const port = Number(opt('--port', process.env.E2E_PORT ?? 8081));
let udid = opt('--udid', process.env.E2E_UDID);
const filters = argv.filter((a) => !a.startsWith('--'));
if (argv.includes('--list')) {
  for (const s of SUITES) console.log(`${s.id.padEnd(14)} ${s.title}`);
  process.exit(0);
}

const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pickDevice() {
  const devs = Object.values(JSON.parse(sh('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices).flat();
  if (udid) return devs.find((d) => d.udid === udid);
  return devs.find((d) => d.name === 'Bajki iPhone') ?? devs.find((d) => d.state === 'Booted' && d.name !== 'Dobranoc E2E');
}

async function ensureMetro(out) {
  const up = async () => {
    try {
      return (await (await fetch(`http://localhost:${port}/status`)).text()).includes('running');
    } catch {
      return false;
    }
  };
  if (await up()) return;
  console.log(`starting Metro on :${port}`);
  const fd = openSync(join(out, 'metro.log'), 'a');
  spawn('npx', ['expo', 'start', '--port', String(port)], { cwd: ROOT, detached: true, stdio: ['ignore', fd, fd] }).unref();
  for (let i = 0; i < 90 && !(await up()); i++) await sleep(1000);
}

const sq = (v) => `'${String(v).replace(/'/g, "''")}'`;
function readLog() {
  try {
    const dir = sh('xcrun', ['simctl', 'get_app_container', udid, BUNDLE, 'data']).trim();
    const db = join(dir, 'Documents/SQLite/ExpoSQLiteStorage');
    if (!existsSync(db)) return '';
    return sh('sqlite3', ['-readonly', db, `select value from storage where key=${sq(LOG_KEY)}`]);
  } catch {
    return '';
  }
}
const terminate = () => {
  try {
    sh('xcrun', ['simctl', 'terminate', udid, BUNDLE]);
  } catch {
    // not running
  }
};

async function runLaunch(suite, L, k) {
  const run = `${Date.now().toString(36)}${k}`;
  terminate();
  const args = { RCT_jsLocation: `localhost:${port}`, ...BASE, ...L.args, bajkiRun: run };
  sh('xcrun', ['simctl', 'launch', udid, BUNDLE, ...Object.entries(args).flatMap(([a, v]) => [`-${a}`, String(v)])]);
  const deadline = Date.now() + (suite.timeout ?? 90) * 1000;
  let log = '';
  while (Date.now() < deadline) {
    await sleep(1000);
    log = readLog();
    if (!new RegExp(`^\\d+ launch= run=${run} `).test(log)) continue;
    const ls = log.split('\n').filter(Boolean);
    const fail = ls.find((l) => / fail=/.test(l));
    if (fail) return { ok: false, why: fail.replace(/^\d+ /, ''), log, args };
    if (ls.some((l) => / done=ok/.test(l))) {
      const missing = (L.must ?? []).filter((m) => !ls.some((l) => new RegExp(m).test(l)));
      return missing.length ? { ok: false, why: `never saw ${missing.join(', ')}`, log, args } : { ok: true, log, args };
    }
  }
  return { ok: false, why: log ? `timed out after: ${log.trim().split('\n').pop()}` : 'the app never started an e2e history (DEV build installed? Metro up?)', log, args };
}

async function main() {
  const suites = SUITES.filter((s) => !filters.length || filters.some((f) => s.id === f || s.id.startsWith(f)));
  const dev = pickDevice();
  if (!dev) throw new Error('no simulator: boot "Bajki iPhone" or pass --udid');
  if (dev.name === 'Dobranoc E2E') throw new Error('not on "Dobranoc E2E": another app uses it');
  udid = dev.udid;
  // a simulator this run booted is shut down when it ends (Bob 2026-12-20: left-over booted test sims made
  // `expo run:ios` install into a hidden one); E2E_KEEP_SIM=1 keeps it up for debugging
  if (dev.state !== 'Booted') {
    sh('xcrun', ['simctl', 'boot', udid]);
    if (!process.env.E2E_KEEP_SIM) process.on('exit', () => { try { sh('xcrun', ['simctl', 'shutdown', udid]); } catch {} });
  }
  const out = join(ROOT, 'tools/e2e/.out', dev.name.replace(/\W+/g, '-'));
  mkdirSync(out, { recursive: true });
  await ensureMetro(out);
  console.log(`device ${dev.name} (${udid}), Metro :${port}, ${suites.length} suite(s)`);
  const results = [];
  for (const s of suites) {
    const t0 = Date.now();
    let r = { ok: true };
    const logs = [];
    // a suite may need another system text size (Dynamic Type); it is set back afterwards
    const size = s.size ? sh('xcrun', ['simctl', 'ui', udid, 'content_size']).trim() : null;
    if (s.size) sh('xcrun', ['simctl', 'ui', udid, 'content_size', s.size]);
    try {
      for (let k = 0; k < s.launches.length && r.ok; k++) {
        r = await runLaunch(s, s.launches[k], k);
        logs.push(`${JSON.stringify(r.args)}\n${r.log ?? ''}`);
      }
      try {
        sh('xcrun', ['simctl', 'io', udid, 'screenshot', join(out, `${s.id}.png`)]);
      } catch {
        // no screenshot
      }
    } finally {
      if (size) sh('xcrun', ['simctl', 'ui', udid, 'content_size', size]);
    }
    writeFileSync(join(out, `${s.id}.log`), logs.join('\n'));
    const secs = Math.round((Date.now() - t0) / 1000);
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${s.id} (${secs} s)${r.ok ? '' : `: ${r.why}`}`);
    results.push({ id: s.id, ok: r.ok, secs, why: r.why });
  }
  terminate();
  writeFileSync(join(out, 'results.json'), JSON.stringify({ device: dev.name, results }, null, 2));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} passed on ${dev.name}${failed.length ? `; failed: ${failed.map((f) => f.id).join(', ')}` : ''}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(2);
});
