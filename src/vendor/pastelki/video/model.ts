// Copied from the Pastelki repo (frontend/src/video/model.ts) by tools/sync-stories.mjs. Do not edit here: change it in
// Pastelki and run `npm run sync`. The app draws book pages with this very logic, so they move like on the site.
/* eslint-disable */
/**
 * Video project model (docs/VIDEO.md). A project is plain JSON: stage size, layers (one Pastelki
 * picture each) with a base pose and a list of timed animations, a camera, and sound clips.
 * Every frame is a pure function of (project, t), so preview and export always match.
 */
import type { Lips } from './face'

export type Ease = 'linear' | 'inOut' | 'out' | 'in' | 'back' | 'bounce' | 'elastic' | 'sine' | 'spring' | 'anticipate'

export interface Anim {
  id: string
  type: string
  start: number // seconds, absolute
  dur: number // seconds
  ease: Ease
  params: Record<string, number>
  /** set on animations made from a sound clip (lip sync): they move and disappear with it */
  src?: string
  /** another layer this animation relates to (look at, follow, camera follow) — its id */
  target?: string
  /** `talk` only: the mouth track of the real voice (channel lip sync, face.ts); without it, a syllable rhythm */
  lips?: Lips
}

export interface Layer {
  id: string
  slug: string
  name: string
  svgUrl: string
  /** the picture as edited in the SVG editor (kept in this project only); overrides svgUrl */
  svg?: string
  /** feet (bottom-centre) position on the stage, px */
  x: number
  y: number
  /** drawn width in px (pictures are 100×100) */
  size: number
  flip: boolean
  rot: number
  opacity: number
  /** base blur in stage px (0 = sharp) */
  blur?: number
  /** distance from the camera for parallax: 1 = moves with the camera (default), 0.3 = far away
   *  (background barely moves when the camera pans/zooms), 1.4 = close to the lens (foreground) */
  depth?: number
  /** visible from..to (seconds); to = null → until the end */
  from: number
  to: number | null
  anims: Anim[]
  /** hidden in the editor: not drawn in the preview nor in the exported film */
  hidden?: boolean
  /** locked in the timeline: its blocks can't be dragged, trimmed or deleted */
  locked?: boolean
  /** "alive" idle, 0/undefined = off, 1 = normal: breathing, blinking, a little weight shift when
   *  standing still (anims.ts `lifeIdle`). On by default for new characters; old projects stay as saved. */
  life?: number
  /** -1 = the picture is drawn facing left (so "face the way it goes" / look-at mirror the other way); unset = right or frontal */
  facing?: -1
  /** soft contact shadow on the ground under the feet, 0/undefined = none, 1 = normal (scene.ts): it stays on the
   *  ground line (the layer's y, or lower when it moves down) and shrinks and fades as the layer goes up (jump, fly) */
  shadow?: number
}

export interface SoundClip {
  id: string
  sound: string // preset id from sounds.ts, or "upload:<name>"
  name: string
  start: number
  /** seconds; for loops longer than the sound it repeats, otherwise it is cut */
  dur: number | null
  volume: number // 0..1
  /** sound track (row) 0…tracks-1; tracks play together */
  track: number
  /** recorded voice: the character whose mouth follows it (layer id) */
  speaker?: string
  /** subtitle shown while it plays (typed lines use their text when this is empty) */
  caption?: string
  /** seconds of linear fade to silence at the clip's end (channel music bed); absent = none */
  fadeOut?: number
}

export interface Project {
  v: 1
  id: string
  name: string
  width: number
  height: number
  fps: number
  duration: number
  background: string
  camera: Anim[]
  layers: Layer[]
  sounds: SoundClip[]
  /** number of sound tracks shown in the timeline */
  tracks: number
  /** sound tracks (0-based) switched off: not heard in the preview nor in the exported film */
  mutedTracks?: number[]
  /** show subtitles for spoken lines (reels are mostly watched without sound) */
  captions?: boolean
  /** big title shown at the top for the whole film (the reel "hook"); empty = none */
  title?: string
  /** lively moves (animation principles: anticipation, follow-through, landing squash, leaning into a
   *  move), 0/undefined = the plain moves of old projects, 1 = normal, up to 1.5 */
  springy?: number
  updatedAt: string
}

export const FORMATS = [
  { id: '16:9', width: 1920, height: 1080 },
  { id: '9:16', width: 1080, height: 1920 },
  { id: '1:1', width: 1080, height: 1080 },
] as const

export const BACKGROUNDS = ['#FFF8EC', '#FDEFF4', '#EAF4FD', '#EEF8EF', '#FFF6D6', '#F3EEFF', '#FFFFFF', '#2E2A3A']

export const uid = () => Math.random().toString(36).slice(2, 10)

export function newProject(name: string, format: (typeof FORMATS)[number] = FORMATS[0]): Project {
  return {
    v: 1, id: uid(), name, width: format.width, height: format.height, fps: 30, duration: 8,
    background: BACKGROUNDS[0]!, camera: [], layers: [], sounds: [], tracks: 3, springy: 1, updatedAt: new Date().toISOString(),
  }
}

/** Default width of a new picture, in project px. */
export const newLayerSize = (p: Project) => Math.round(Math.min(p.width, p.height) * 0.38)

/** Library categories (and a few single pictures) that are characters: they get the "alive" idle. */
const CHARACTER_CATEGORIES = new Set(['zwierzeta', 'maluchy', 'buzki', 'dinozaury', 'morze', 'owady', 'emocje'])
const CHARACTER_SLUGS = new Set(['teddy', 'snowman', 'astronauta-mis', 'maly-kosmita', 'krasnoludek', 'gumowa-kaczuszka'])
/** Library pictures drawn facing left (side views); the others face right or the viewer. */
const DRAWN_LEFT = new Set(['hedgehog', 'bazant', 'fish', 'snail', 'zlota-rybka', 'konik-morski', 'whale', 'delfin', 'turtle', 'rekin', 'narwal', 'kogut'])
/** Library pictures with wings drawn as the `pk-arm-*` parts, and how the wings move when the layer is alive
 *  (`Layer.life`, anims.ts `lifeIdle`): `buzz` = insects, quick and always (softer when sitting still); `flutter` =
 *  butterflies, slow and always; `flap` = birds, only while flying (moving). The `flutter` animation does it by hand. */
export const WINGS: Record<string, 'buzz' | 'flutter' | 'flap'> = {
  bee: 'buzz', osa: 'buzz', trzmiel: 'buzz', komar: 'buzz', wazka: 'buzz', swietlik: 'buzz',
  butterfly: 'flutter', 'motylek-w-kropki': 'flutter', cytrynek: 'flutter', 'rusalka-pawik': 'flutter', bielinek: 'flutter',
  'paz-krolowej': 'flutter', modraszek: 'flutter',
  bird: 'flap', crow: 'flap', mewa: 'flap', owl: 'flap', parrot: 'flap', dzieciol: 'flap', 'maly-pterodaktyl': 'flap',
}
export const isCharacter = (a: { slug: string; category?: string }) =>
  CHARACTER_SLUGS.has(a.slug) || (a.category != null && CHARACTER_CATEGORIES.has(a.category))

export function newLayer(p: Project, a: { slug: string; name: string; svg_url: string; category?: string }): Layer {
  const size = newLayerSize(p)
  const l: Layer = {
    id: uid(), slug: a.slug, name: a.name, svgUrl: a.svg_url,
    x: Math.round(p.width / 2), y: Math.round(p.height * 0.82), size,
    flip: false, rot: 0, opacity: 1, from: 0, to: null, anims: [],
  }
  if (isCharacter(a)) l.life = 1
  if (DRAWN_LEFT.has(a.slug)) l.facing = -1
  return l
}

/** Pictures only come from this site's library (`/files/<slug>/<file>.svg`): a project file from a
 *  stranger must not make the browser contact another host (it would leak the visitor's IP). */
export const isSiteSvg = (url: string) => /^\/files\/[a-z0-9-]+\/[a-z0-9._-]+\.svg$/.test(url) && !url.includes('..')

/** Fill in fields added after a project was saved, so old files keep working. */
export function normalize(p: Project): Project {
  const sounds = (p.sounds ?? []).map((c) => ({ ...c, track: c.track ?? 0 }))
  const tracks = Math.max(p.tracks ?? 3, ...sounds.map((c) => c.track + 1), 1)
  const layers = (p.layers ?? []).map((l) => {
    let out = l.svgUrl && !isSiteSvg(l.svgUrl) ? { ...l, svgUrl: '' } : l
    if (out.life != null && !(Number.isFinite(out.life) && out.life > 0)) out = { ...out, life: undefined }
    if (out.facing != null && out.facing !== -1) out = { ...out, facing: undefined }
    if (out.shadow != null && !(Number.isFinite(out.shadow) && out.shadow > 0)) out = { ...out, shadow: undefined }
    return out
  })
  const out: Project = { ...p, camera: p.camera ?? [], layers, sounds, tracks }
  if (p.springy != null && !Number.isFinite(p.springy)) delete out.springy
  if (p.mutedTracks) out.mutedTracks = p.mutedTracks.filter((n) => Number.isInteger(n) && n >= 0 && n < tracks)
  return out
}

export function parseProject(text: string): Project {
  const p = JSON.parse(text) as Project
  if (!p || p.v !== 1 || !Array.isArray(p.layers)) throw new Error('notProject')
  return normalize({ ...p, id: uid() })
}

/** First sound track from `prefer` on with nothing playing in [start, start+dur]; adds one if all are busy. */
export function freeTrack(p: Project, start: number, dur: number, prefer: number, lenOf: (c: SoundClip) => number): number {
  const busy = (tr: number) => p.sounds.some((c) => c.track === tr && c.start < start + dur && start < c.start + lenOf(c))
  const order = [...Array(p.tracks).keys()].filter((i) => i >= prefer).concat([...Array(p.tracks).keys()].filter((i) => i < prefer && i > 0))
  const tr = order.find((i) => !busy(i))
  if (tr != null) return tr
  if (p.tracks < 12) return (p.tracks += 1) - 1
  return Math.min(prefer, p.tracks - 1)
}
