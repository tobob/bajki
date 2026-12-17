// Copied from the Pastelki repo (frontend/src/video/path.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * Motion paths: a smooth curve through a few waypoints (centripetal Catmull–Rom, α = 0.5 — no loops
 * or cusps even when points are close), walked at an even speed (arc-length parametrisation), so the
 * animation's ease alone decides how fast it goes. Pure functions; points are offsets from the start.
 */

export type Pt = [number, number]

const SAMPLES = 24 // per segment, for the arc-length table

function knot(a: Pt, b: Pt): number {
  // centripetal: the square root of the distance (never 0, so repeated points stay finite)
  return Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])))
}

/** A point on the segment p1→p2 of a centripetal Catmull–Rom spline (u in 0…1). */
function segment(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number): Pt {
  const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3)
  const t = t1 + (t2 - t1) * u
  const lerp = (a: Pt, b: Pt, ta: number, tb: number): Pt => {
    const w = (t - ta) / (tb - ta)
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]
  }
  const a1 = lerp(p0, p1, 0, t1), a2 = lerp(p1, p2, t1, t2), a3 = lerp(p2, p3, t2, t3)
  const b1 = lerp(a1, a2, 0, t2), b2 = lerp(a2, a3, t1, t3)
  return lerp(b1, b2, t1, t2)
}

export interface Curve {
  /** sampled points along the whole curve and the running length at each */
  pts: Pt[]
  len: number[]
  total: number
}

/** Build the curve through (0,0) and the given waypoints. */
export function curve(points: Pt[]): Curve {
  const P: Pt[] = [[0, 0], ...points]
  if (P.length < 2) return { pts: [[0, 0]], len: [0], total: 0 }
  // mirrored end points so the curve starts and ends heading along its first/last leg
  const first: Pt = [2 * P[0]![0] - P[1]![0], 2 * P[0]![1] - P[1]![1]]
  const n = P.length
  const last: Pt = [2 * P[n - 1]![0] - P[n - 2]![0], 2 * P[n - 1]![1] - P[n - 2]![1]]
  const Q = [first, ...P, last]
  const pts: Pt[] = [[0, 0]]
  const len = [0]
  for (let i = 1; i < Q.length - 2; i++)
    for (let k = 1; k <= SAMPLES; k++) {
      const q = segment(Q[i - 1]!, Q[i]!, Q[i + 1]!, Q[i + 2]!, k / SAMPLES)
      const prev = pts[pts.length - 1]!
      len.push(len[len.length - 1]! + Math.hypot(q[0] - prev[0], q[1] - prev[1]))
      pts.push(q)
    }
  return { pts, len, total: len[len.length - 1]! }
}

/** Position and unit direction of travel at fraction p (0…1) of the curve's length. */
export function along(c: Curve, p: number): { x: number; y: number; tx: number; ty: number } {
  const n = c.pts.length
  if (n < 2 || c.total <= 0) return { x: 0, y: 0, tx: 1, ty: 0 }
  const s = Math.min(1, Math.max(0, p)) * c.total
  // binary search the segment holding arc length s
  let lo = 0, hi = n - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (c.len[mid]! < s) lo = mid
    else hi = mid
  }
  const a = c.pts[lo]!, b = c.pts[hi]!
  const seg = c.len[hi]! - c.len[lo]!
  const w = seg > 0 ? (s - c.len[lo]!) / seg : 0
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1
  return { x: a[0] + dx * w, y: a[1] + dy * w, tx: dx / d, ty: dy / d }
}

// a few curves are reused every frame for the same parameters
const cache = new Map<string, Curve>()

/** `curve` with a small memo (keyed by the points). */
export function curveOf(points: Pt[]): Curve {
  const key = points.map((p) => `${p[0]},${p[1]}`).join(';')
  let c = cache.get(key)
  if (!c) {
    if (cache.size > 200) cache.clear()
    c = curve(points)
    cache.set(key, c)
  }
  return c
}
