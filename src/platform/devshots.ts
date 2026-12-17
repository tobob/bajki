/**
 * DEBUG builds only: scripted screenshots of the iPad app on the Mac ("Designed for iPad"), where the agent's shell
 * cannot record the screen and UI tests do not run. Launch with `-bajkiShots <dir>`: the window is resized through
 * a few sizes and keyboard keys go through the same path as real ones (RemoteRoot onKeyboard); every step is saved
 * as mac-*.png in the app's temporary folder by the DEBUG-only native module modules/devshot (the paths are logged).
 */
import { requireOptionalNativeModule } from 'expo';
import { router } from 'expo-router';
import { Platform, Settings } from 'react-native';

import type { RemoteKey } from './remote';

interface DevShot {
  snapshot(name: string): Promise<string | null>;
  macWindow(width: number, height: number): Promise<boolean>;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runDevShots(press: (key: RemoteKey) => void): Promise<void> {
  if (!__DEV__ || Platform.OS !== 'ios') return;
  const on = String(Settings.get('bajkiShots') ?? '') === '1';
  const shot = requireOptionalNativeModule<DevShot>('BajkiDevShot');
  if (!on || !shot) return;
  const save = async (name: string, ms = 2500) => {
    await wait(ms);
    console.log('[bajkiShots]', await shot.snapshot(`${name}.png`));
  };
  await save('mac-1-home', 6000);
  await shot.macWindow(760, 940);
  await save('mac-2-home-narrow');
  await shot.macWindow(1440, 900);
  await save('mac-3-home-wide');
  router.push('/read/bob-i-jajeczko?at=0');
  await save('mac-4-cover', 3000);
  press('space');
  await save('mac-5-space-page-1');
  press('right');
  await wait(800);
  press('right');
  await save('mac-6-right-page-3');
  press('left');
  await save('mac-7-left-page-2');
  await shot.macWindow(760, 940);
  await save('mac-8-page-narrow');
  await shot.macWindow(1180, 760);
  press('back');
  await save('mac-9-escape-library', 3000);
}
