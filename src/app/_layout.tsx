import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { NIGHT, READER } from '@/constants/ui';
import { Intro } from '@/intro/Intro';
import { useTourStep } from '@/intro/tour';
import { E2E, startLog } from '@/e2e/probe';
import { runSuite } from '@/e2e/suites';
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
  // The status bar follows what is under it. iOS here has view-controller-based status bar appearance (the native
  // stack), so a plain <StatusBar> is overruled by each screen: the style goes on the screens too. Light text on the
  // dark library, reader at night, grown-ups' corner and under Bob's dimmed intro; dark text on the cream day pages.
  const touring = !!useTourStep().step;
  const bar = night || touring ? 'light' : 'dark';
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
      <StatusBar style={bar} />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', animationDuration: 400, contentStyle: { backgroundColor: bg }, statusBarStyle: bar }}>
        <Stack.Screen name="index" />
        {/* turning pages is a horizontal swipe: no edge-swipe back in the reader (the back button is there) */}
        <Stack.Screen name="read/[slug]" options={{ gestureEnabled: Platform.isTV /* TV: the Menu button goes back */ }} />
        <Stack.Screen name="grown-ups" options={{ contentStyle: { backgroundColor: NIGHT.bg }, statusBarStyle: 'light' }} />
      </Stack>
      <Intro />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
