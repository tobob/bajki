// Copied from the Pastelki repo (frontend/src/video/seeded.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * Seeded pseudo-random numbers for the animation engine. Never use Math.random at render time: every
 * frame must be a pure function of (project, t), so preview, scrubbing and export stay identical.
 */

/** A 32-bit hash of a string (FNV-1a), e.g. a layer or animation id → seed. */
export function seedOf(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** A number in [0, 1) that depends only on (seed, i, j) — the j-th property of the i-th thing. */
export function rand(seed: number, i: number, j = 0): number {
  let h = (seed ^ Math.imul(i + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(j + 0x7f4a7c15, 0xc2b2ae35)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d)
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

/** rand mapped to [a, b). */
export const randIn = (seed: number, i: number, j: number, a: number, b: number) => a + (b - a) * rand(seed, i, j)
