/**
 * Sound, as on the site's reader (pastelki frontend/src/bajki/music.ts): one quiet looped tune while a story is
 * read (story.m4a) and the lullaby from the last page on (lullaby.m4a), both Pastelki's own (MIT). On by default,
 * the grown-ups can switch it off in the reader; it starts only when reading starts (a tap), crossfades slowly,
 * follows the mute switch (ambient session, no background audio, no microphone) and stops with the reader.
 * Bob the pheasant's intro voice (pl, en) plays over it; the music ducks under him.
 *
 * DEV builds on the simulator are silent (`-bajkiSound 1` turns sound on), like Dobranoc: the Mac's speakers.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from 'expo-audio';
import { AppState, Platform, Settings } from 'react-native';

import { getSettings } from '@/state/settings';

const DEV_SILENT = __DEV__ && Platform.OS === 'ios' && String(Settings.get('bajkiSound') ?? '') !== '1';
const out = (v: number) => (DEV_SILENT ? 0 : v);

/** the site's level (music.ts VOLUME 0.6 of a quiet master); under Bob's voice: 0.15 */
const VOLUME = 0.6;
const UNDER_VOICE = 0.15;
const FADE_S = 2.5;

export type Tune = 'story' | 'lullaby' | 'off';
const FILES: Record<Exclude<Tune, 'off'>, AudioSource> = {
  story: require('../../assets/audio/story.m4a'),
  lullaby: require('../../assets/audio/lullaby.m4a'),
};

let moded = false;
function mode() {
  if (moded) return;
  moded = true;
  setAudioModeAsync({ playsInSilentMode: false, shouldPlayInBackground: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

interface Deck { tune: Exclude<Tune, 'off'>; player: AudioPlayer; mix: number; target: number }
const decks: Deck[] = [];
let wanted: Tune = 'off';
let duck = 1;
let timer: ReturnType<typeof setInterval> | null = null;

function deck(tune: Exclude<Tune, 'off'>): Deck {
  let d = decks.find((x) => x.tune === tune);
  if (!d) {
    const player = createAudioPlayer(FILES[tune], { keepAudioSessionActive: true });
    player.loop = true;
    player.volume = 0;
    d = { tune, player, mix: 0, target: 0 };
    decks.push(d);
  }
  return d;
}

function step() {
  const dt = 0.1;
  let busy = false;
  for (const d of decks) {
    if (d.mix !== d.target) {
      const k = dt / FADE_S;
      d.mix = d.target > d.mix ? Math.min(d.target, d.mix + k) : Math.max(d.target, d.mix - k);
      busy = true;
    }
    try {
      d.player.volume = out(VOLUME * d.mix * duck);
      if (d.mix <= 0 && d.player.playing) d.player.pause();
    } catch {
      // a released player: nothing to do
    }
  }
  if (!busy && timer) {
    clearInterval(timer);
    timer = null;
  }
}
const run = () => (timer ??= setInterval(step, 100));

/** Play this tune (crossfading from the other), or fade out ('off'). Respects the music setting. */
export function music(tune: Tune): void {
  wanted = tune;
  const on = tune !== 'off' && getSettings().music && AppState.currentState === 'active';
  if (on) mode();
  for (const d of decks) d.target = 0;
  if (on) {
    const d = deck(tune as Exclude<Tune, 'off'>);
    d.target = 1;
    try {
      if (!d.player.playing) d.player.play();
    } catch {
      // never let sound break reading
    }
  }
  run();
}

/** Re-apply after the setting changed. */
export const refreshMusic = () => music(wanted);

AppState.addEventListener('change', (s) => {
  if (s === 'active') music(wanted);
  else
    for (const d of decks) {
      d.mix = 0;
      d.target = 0;
      try {
        d.player.pause();
      } catch {
        // ignore
      }
    }
});

// ── Bob's voice ────────────────────────────────────────────────────────────────────────────────────────────────
// ONE player for every line, made once and never released, with keepAudioSessionActive. expo-audio switches the
// audio session off 100 ms after a pause (of a player without that flag) when nothing is playing; a new player is
// still loading then, so a fresh player per line went silent from some step on (Bob 2026-12-18: quiet after step 12).
let voicePlayer: AudioPlayer | null = null;
let voiceEnd: (() => void) | undefined;
let speaking = false;

function voice(): AudioPlayer {
  if (!voicePlayer) {
    const p = createAudioPlayer(null, { keepAudioSessionActive: true });
    p.addListener('playbackStatusUpdate', (s) => {
      if (s.didJustFinish && speaking) {
        speaking = false;
        duck = 1;
        run();
        const end = voiceEnd;
        voiceEnd = undefined;
        end?.();
      }
    });
    voicePlayer = p;
  }
  return voicePlayer;
}

/** Speak one recorded line (fire and forget); stops the previous one; ducks the music meanwhile. */
export function say(source: AudioSource | undefined, onEnd?: () => void): void {
  stopVoice();
  if (!source) return;
  mode();
  try {
    const p = voice();
    p.replace(source);
    p.volume = out(1);
    voiceEnd = onEnd;
    speaking = true;
    duck = UNDER_VOICE / VOLUME;
    run();
    p.play();
  } catch {
    speaking = false;
    duck = 1;
  }
}

export function stopVoice(): void {
  voiceEnd = undefined;
  duck = 1;
  run();
  if (!speaking) return;
  speaking = false;
  try {
    voicePlayer?.pause();
  } catch {
    // already gone
  }
}

/** for the e2e probe: the line Bob is saying right now is actually playing */
export const voicePlaying = (): boolean => speaking && !!voicePlayer?.playing;
