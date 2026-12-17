/**
 * Prints Bob's spoken intro lines (pl, en) as JSON, exactly as the bubbles show them (button labels filled in
 * from content/ui.json):  npx tsx tools/voice/lines.ts > lines.json   →  { "pl": { "hello": "…", … }, "en": {…} }
 * src/intro/script.ts is the single source of truth.
 */
import ui from '../../content/ui.json';
import { lineOf, SPOKEN, STEPS } from '../../src/intro/script';

const UI = ui as Record<string, { read: string; start: string; goodnight: string }>;
const out = Object.fromEntries(SPOKEN.map((l) => [l, Object.fromEntries(STEPS.map((s) => [s.id, lineOf(l, s.id, UI[l]!)]))]));
process.stdout.write(JSON.stringify(out, null, 1) + '\n');
