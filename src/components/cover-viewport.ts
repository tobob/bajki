import { createContext, useContext, useEffect, type ComponentRef } from 'react';
import { Dimensions, type View } from 'react-native';

export type CoverNode = ComponentRef<typeof View>;

/** one thing that wants to know whether it is on screen */
export interface Watched {
  ref: { current: CoverNode | null };
  set: (visible: boolean) => void;
}

/**
 * Which covers of the library are on screen (or about to be). A breathing cover costs a ShadowTree commit on the UI
 * thread every frame, so only the covers in view breathe (`cancelAnimation` for the others); the library tells this
 * registry when the list scrolled, laid out or lost focus (`update`), and each watched cover measures itself against
 * the window (`measureInWindow`, which already includes the scroll offset).
 */
export class CoverViewport {
  private items = new Set<Watched>();
  private seen = new Set<Watched>();
  /** told when the first cover comes into view / the last one leaves (the shared clock runs only then) */
  private onBusy: (busy: boolean) => void = () => {};
  listen(fn: (busy: boolean) => void) {
    this.onBusy = fn;
  }
  private busy = false;
  private visible(w: Watched, on: boolean) {
    if (on) this.seen.add(w);
    else this.seen.delete(w);
    const b = this.seen.size > 0;
    if (b !== this.busy) {
      this.busy = b;
      this.onBusy(b);
    }
    w.set(on);
  }
  private active = true;
  /** screens' worth of margin above and below that still count as "about to be seen" */
  private margin = 0.25;

  add(w: Watched) {
    this.items.add(w);
    return () => {
      this.items.delete(w);
      this.visible(w, false);
    };
  }

  /** false = the library is behind another screen: nothing breathes */
  setActive(on: boolean) {
    this.active = on;
    this.update();
  }

  update() {
    const h = Dimensions.get('window').height;
    const m = h * this.margin;
    this.items.forEach((w) => {
      const node = w.ref.current;
      if (!this.active || !node) return this.visible(w, false);
      node.measureInWindow((_x, y, _w, ch) => this.visible(w, y + ch > -m && y < h + m));
    });
  }
}

export const CoverViewportContext = createContext<CoverViewport | null>(null);

/** registers a cover with the library's viewport for as long as it is mounted; it is measured once, soon after mounting */
export function useWatchCover(w: Watched) {
  const vp = useContext(CoverViewportContext);
  useEffect(() => {
    if (!vp) {
      w.set(true);
      return;
    }
    const off = vp.add(w);
    const id = setTimeout(() => vp.update(), 350);
    return () => {
      clearTimeout(id);
      off();
    };
    // `w` is rebuilt every render; its functions are stable by construction
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vp]);
}

/** the library's shared breathing clock (ms), see app/index.tsx */
export const BreathClock = createContext<import('react-native-reanimated').SharedValue<number> | null>(null);
