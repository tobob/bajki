/**
 * The „Dobranoc” end screen, ported from pastelki frontend/src/bajki/ReaderPage.tsx `endScene`: the cover's
 * characters asleep under the night sky. Flying bees have gone home; a bee that stays only breathes (bees have no
 * eyelids); Bob always sleeps in his nest (Bob 2026-12-09).
 */
import type { BookData, BookScene } from '@/vendor/pastelki/bajki/book';
import { WINGS } from '@/vendor/pastelki/video/model';

export const NEST = 'gniazdo-bazanta';

export function endScene(b: Pick<BookData, 'cover' | 'sleep'>): BookScene {
  if (b.sleep) return b.sleep;
  const winter = b.cover.background.startsWith('winter');
  return {
    background: winter ? 'winter-night' : 'meadow-night',
    sparkles: winter ? 'snow' : 'fireflies',
    layers: b.cover.layers
      .filter((l) => !(l.anim ?? []).some((a) => a.startsWith('fly')))
      .flatMap((l) => {
        const asleep = { ...l, anim: l.picture in WINGS ? ['breathe'] : (l.anim ?? []).includes('sway') ? ['sway'] : ['sleep'] };
        if (l.picture !== 'bazant') return [asleep];
        const k = l.k * 0.85, nest = { picture: NEST, x: l.x, y: l.y + 0.05 * l.k + 0.04, k: l.k };
        return [nest, { ...asleep, k, y: l.y + 0.04 }, { ...nest, front: 60 }];
      }),
  };
}
