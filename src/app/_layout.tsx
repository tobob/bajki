import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { NIGHT, READER } from '@/constants/ui';
import { Intro } from '@/intro/Intro';
import { E2E, startLog } from '@/e2e/probe';
import { runSuite } from '@/e2e/suites';
import { RemoteRoot } from '@/platform/RemoteRoot';
import { applyDevArgs } from '@/state/dev';
import { useSettings } from '@/state/settings';

applyDevArgs();
startLog();
let suiteStarted = false;
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 500, fade: true });

export default function RootLayout() {
  const night = useSettings().night;
  const bg = night ? READER.night.bg : READER.day.bg;
  // everything is bundled: the splash goes as soon as the first screen has laid out
  const ready = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
    // DEV e2e: run the launch's suite once the first screen is up
    if (E2E && !suiteStarted) {
      suiteStarted = true;
      void runSuite(E2E);
    }
  }, []);
  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: bg }]} onLayout={ready}>
      <StatusBar style={night ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', animationDuration: 400, contentStyle: { backgroundColor: bg } }}>
        <Stack.Screen name="index" />
        {/* turning pages is a horizontal swipe: no edge-swipe back in the reader (the back button is there) */}
        <Stack.Screen name="read/[slug]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="grown-ups" options={{ contentStyle: { backgroundColor: NIGHT.bg } }} />
      </Stack>
      <Intro />
      <RemoteRoot />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
