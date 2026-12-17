/**
 * Bob the pheasant for the intro: the library drawing `bazant` (personas.json `bob`), alive with the same engine as
 * the books (breathing, blinking, his mouth when he talks), plus a little act per step: proud, a happy hop, a
 * puzzled wobble when he mixes up left and right, a trip with a squash, a long sleepy yawn, a bow.
 * His drawing is a profile; he turns to the control he talks about and his face (eyes, mouth) is towards the
 * viewer's side of the screen.
 */
import type { SkCanvas } from 'react-native-skia';

import { bookArt } from '@/content';
import { PageRenderer } from '@/render/page';
import type { Anim, Layer } from '@/vendor/pastelki/video/model';

import type { Act } from './script';
import type { Box, Move } from './stage';

let n = 0;
const anim = (type: string, start: number, dur: number, params: Record<string, number> = {}): Anim => ({
  id: `intro${(n++).toString(36)}`,
  type,
  start,
  dur,
  ease: 'linear',
  params,
});
const MOOD = { joy: 1, wow: 2, think: 3, sleepy: 4 } as const;

/** stage box Bob stands in (stage units): the canvas maps this square onto itself */
const BOX = { x: 560, y: 260, size: 480 };

export class BobActor {
  private page: PageRenderer;
  private layer: Layer;
  private base: Anim[];

  constructor() {
    this.page = new PageRenderer(
      { background: 'meadow-day', layers: [{ picture: 'bazant', x: 0.5, y: 0.5, k: 1, anim: ['breathe', 'blink'] }] },
      bookArt('bob-i-jajeczko'),
      1,
    );
    this.layer = this.page.project.layers[0]!;
    this.base = [...this.layer.anims];
  }

  /** face right (true) or left */
  face(right: boolean): void {
    // the drawing looks left: flipping it makes him look right
    this.layer.flip = right;
  }

  /**
   * His idle life between the acts, so he never stands like a still picture (Bob, 2026-12-17: "nie widzę, żeby się
   * ruszał"): a deeper breath than the books' background characters, and every 2–3 s something small, in turn: a
   * tail flick, a head tilt, a glance, a little hop, a blink. All slow and soft.
   */
  private idle(from: number, right: boolean): Anim[] {
    const out: Anim[] = [anim('breathe', 0, 600, { period: 3.2, amount: 0.03 })];
    const beat = [
      (t: number) => anim('wag', t, 1.1, { hz: 1.4 }),
      (t: number) => anim('nod', t, 1.4, { hz: 0.9 }),
      (t: number) => anim('gaze', t, 1.6, { dx: right ? 1 : -1, dy: -0.3 }),
      (t: number) => anim('lean', t, 1.8, { deg: 4, dir: right ? 1 : -1 }),
      (t: number) => anim('hop', t, 0.8, { h: 0.05, n: 1 }),
      (t: number) => anim('wag', t, 1.1, { hz: 1.4 }),
      (t: number) => anim('gaze', t, 1.4, { dx: 0, dy: 0.2 }),
    ];
    for (let k = 0, t = from; t < from + 120; k++, t += 2.3 + ((k * 7) % 5) * 0.25) out.push(beat[k % beat.length]!(t));
    return out;
  }

  /** start an act at loop time t, talking for `talk` seconds */
  act(a: Act, t: number, talk: number): void {
    const out: Anim[] = [...this.base, ...this.idle(t + Math.max(3, talk + 0.6), this.layer.flip)];
    if (talk > 0) out.push(anim('talk', t + 0.25, talk, { rate: 4, amount: 1 }));
    switch (a) {
      case 'proud':
        out.push(anim('face', t, 2.6, { mood: MOOD.joy, amount: 1 }), anim('lean', t + 0.2, 2.2, { deg: 6, dir: -1 }));
        break;
      case 'joy':
        out.push(anim('hop', t + 0.1, 0.8, { h: 0.07, n: 1 }), anim('face', t, 2.6, { mood: MOOD.joy, amount: 1 }));
        break;
      case 'oops':
        // "the left arrow…" (sure of himself), then puzzled, then "the right one!" (a happy nod)
        out.push(anim('face', t + 1.6, 2.2, { mood: MOOD.think, amount: 1 }), anim('wobble', t + 1.8, 0.9, { amount: 0.12 }),
          anim('nod', t + 3.6, 1.2, { hz: 2 }), anim('face', t + 4, 2.4, { mood: MOOD.joy, amount: 1 }));
        break;
      case 'trip':
        out.push(anim('squash', t, 0.5, { amount: 0.25 }), anim('wobble', t + 0.3, 0.9, { amount: 0.18 }),
          anim('face', t, 1.8, { mood: MOOD.wow, amount: 1 }), anim('hop', t + 1.6, 0.8, { h: 0.06, n: 1 }),
          anim('face', t + 2.4, 2.4, { mood: MOOD.joy, amount: 1 }));
        break;
      case 'yawn':
        out.push(anim('face', t + 2.2, 3.6, { mood: MOOD.sleepy, amount: 1 }), anim('lean', t + 2.4, 2.6, { deg: 4, dir: 1 }));
        break;
      case 'bow':
        out.push(anim('lean', t + 0.3, 2.4, { deg: 10, dir: this.layer.flip ? 1 : -1 }));
        break;
      case 'point':
        out.push(anim('lean', t + 0.2, 2, { deg: 5, dir: this.layer.flip ? 1 : -1 }), anim('nod', t + 1.2, 1.2, { hz: 2 }));
        break;
      case 'talk':
        out.push(anim('nod', t + 0.6, 1.2, { hz: 1.6 }));
        break;
    }
    this.layer.anims = out;
  }

  /**
   * A big moment (stage.ts): his moves in step time, and his beak talking from `voice` for `talk` seconds. The
   * moves are the engine's own (walk = the legs only: stage.ts moves him across the screen).
   */
  cameo(moves: Move[], voice: number, talk: number, done: number): void {
    const out: Anim[] = [...this.base, ...this.idle(Math.max(done + 0.8, voice + talk + 0.6), this.layer.flip)];
    if (talk > 0) out.push(anim('talk', voice + 0.25, talk, { rate: 4, amount: 1 }));
    for (const m of moves) {
      switch (m.type) {
        case 'walk':
          out.push(anim('walk', m.t, m.dur, { dx: 0, steps: 1.6, bob: 10, face: 0 }));
          break;
        case 'face':
          out.push(anim('face', m.t, m.dur, { mood: m.v ?? 1, amount: 1 }));
          break;
        case 'yawn':
          // one long, slow, very wide opening of the beak (a single "syllable" of the talking beak), head back
          out.push(anim('talk', m.t, m.dur, { rate: 1 / m.dur, amount: 1.6 }), anim('lean', m.t, m.dur, { deg: 5, dir: 1 }));
          break;
        case 'gaze':
          out.push(anim('gaze', m.t, m.dur, { dx: m.v ?? 1, dy: 0 }));
          break;
        case 'wag':
          out.push(anim('wag', m.t, m.dur, { hz: 1.2 }));
          break;
        case 'bow':
          out.push(anim('lean', m.t, m.dur, { deg: m.v ?? 12, dir: -1 }));
          break;
        case 'hop':
          out.push(anim('hop', m.t, m.dur, { h: 0.07, n: 1 }));
          break;
        case 'blink':
          out.push(anim('blink', m.t, m.dur, { every: 10 }));
          break;
        case 'nod':
          out.push(anim('nod', m.t, m.dur, { hz: 1.6 }));
          break;
        case 'squash':
          out.push(anim('squash', m.t, m.dur, { amount: 0.18 }));
          break;
        case 'wobble':
          out.push(anim('wobble', m.t, m.dur, { amount: 0.1 }));
          break;
      }
    }
    this.layer.anims = out;
  }

  /** draw him in a screen box (stage.ts): centre, size, tilt and which way he faces */
  drawAt(c: SkCanvas, t: number, b: Box): void {
    this.layer.flip = b.flip;
    c.save();
    c.translate(b.x, b.y);
    if (b.r) c.rotate(b.r, 0, 0);
    c.translate(-b.s / 2, -b.s / 2);
    this.draw(c, t, b.s);
    c.restore();
  }

  /** draw into a square canvas of `px` pixels at loop time t */
  draw(c: SkCanvas, t: number, px: number): void {
    const k = px / BOX.size;
    c.save();
    c.scale(k, k);
    c.translate(-BOX.x, -BOX.y);
    this.page.layers(c, t);
    c.restore();
  }
}
