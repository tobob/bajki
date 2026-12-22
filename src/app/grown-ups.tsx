/**
 * The grown-ups' corner, behind the parental gate: the app's language (the device's, or one of the 17), Bob's intro
 * again, music, about the app (where the stories come from, licences, the code), the privacy summary and our pages on
 * pastelki.club (SiteLinks: a notice first, then the system browser; the app itself never connects).
 *
 * testIDs: grownups-screen, grownups-close, lang-auto / lang-<code>, grownups-intro, grownups-music, site-* (SiteLinks).
 */
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, Settings as IOSSettings, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { refreshMusic } from '@/audio';
import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { useReport } from '@/e2e/probe';
import { ParentalGate } from '@/components/parental-gate';
import { SiteLinks } from '@/components/site-links';
import { ACCENTS, NIGHT, RADIUS } from '@/constants/ui';
import { LANG_NAMES, LANGS, useLang, useT, useUi } from '@/i18n';
import { tourUi } from '@/intro/script';
import { startTour } from '@/intro/tour';
import { setSettings, useSettings } from '@/state/settings';
import { Focusable, MAC, TV } from '@/tv';

export default function GrownUps() {
  const t = useT();
  const ui = useUi();
  const lang = useLang();
  const settings = useSettings();
  // DEV screenshots: `-bajkiScreen grown-ups` skips the gate (never in release)
  const [open, setOpen] = useState(__DEV__ && Platform.OS === 'ios' && IOSSettings.get('bajkiScreen') === 'grown-ups');
  const version = Constants.expoConfig?.version ?? '';
  const scroll = useRef<ScrollViewInstance>(null);
  // DEV screenshots: `-bajkiScroll end` shows the last cards (never in release)
  useEffect(() => {
    if (open && __DEV__ && Platform.OS === 'ios' && IOSSettings.get('bajkiScroll') === 'end') setTimeout(() => scroll.current?.scrollToEnd({ animated: false }), 600);
  }, [open]);
  useReport('grownups', { open, lang: settings.lang, music: settings.music, haptics: settings.haptics });

  return (
    <SafeAreaView style={styles.root} testID="grownups-screen">
      <Tap onPress={() => router.back()} testID="grownups-close" style={styles.back} hitSlop={6}>
        <AppText style={styles.backText}>‹ {t('common.back')}</AppText>
      </Tap>
      <ScrollView ref={scroll} contentContainerStyle={styles.body}>
        {open ? (
          <View style={styles.col}>
            <View style={styles.card}>
              <AppText style={styles.h2}>{t('grownups.language')}</AppText>
              <View style={styles.chips}>
                <Chip label={t('grownups.languageAuto')} on={settings.lang === 'auto'} onPress={() => setSettings((s) => ({ ...s, lang: 'auto' }))} testID="lang-auto" />
                {LANGS.map((l) => (
                  <Chip key={l} label={LANG_NAMES[l]} on={settings.lang === l} onPress={() => setSettings((s) => ({ ...s, lang: l }))} testID={`lang-${l}`} />
                ))}
              </View>
            </View>
            <View style={styles.card}>
              <AppText style={styles.h2}>{t('grownups.reading')}</AppText>
              <Chip
                label={settings.music ? ui.musicOn : ui.musicOff}
                on={settings.music}
                onPress={() => {
                  setSettings((s) => ({ ...s, music: !s.music }));
                  refreshMusic();
                }}
                testID="grownups-music"
              />
              <AppText style={styles.p}>{ui.musicCredit}</AppText>
              {TV || MAC ? null : <Chip
                label={settings.haptics ? t('grownups.hapticsOn') : t('grownups.hapticsOff')}
                on={settings.haptics}
                onPress={() => setSettings((s) => ({ ...s, haptics: !s.haptics }))}
                testID="grownups-haptics"
              />}
              {TV ? null : <Tap
                onPress={() => {
                  router.back();
                  setTimeout(() => startTour(), 500);
                }}
                testID="grownups-intro"
                scale={0.97}
                style={styles.button}
              >
                <AppText style={styles.buttonText}>{tourUi(lang).replay}</AppText>
              </Tap>}
            </View>
            <Focusable style={styles.card}>
              <AppText style={styles.h2}>{t('about.title')}</AppText>
              <AppText style={styles.p}>{t('about.body')}</AppText>
              <AppText style={styles.p}>{t('about.stories', { site: 'pastelki.club' })}</AppText>
              <AppText style={styles.p}>{t('about.credit', { pastelki: 'pastelki.club' })}</AppText>
              <AppText style={styles.p}>{t('about.source', { repo: 'github.com/tobob/bajki' })}</AppText>
              <AppText style={styles.small}>{t('about.version', { v: version })}</AppText>
            </Focusable>
            <Focusable style={styles.card}>
              <AppText style={styles.h2}>{t('privacy.title')}</AppText>
              <AppText style={styles.p}>{t('privacy.p1')}</AppText>
              <AppText style={styles.p}>{t('privacy.p2')}</AppText>
              <AppText style={styles.p}>{t('privacy.p3')}</AppText>
              <AppText style={styles.p}>{t('about.promise')}</AppText>
            </Focusable>
            {TV ? null : <SiteLinks />}
          </View>
        ) : (
          <ParentalGate onPass={() => setOpen(true)} onFail={() => router.back()} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Chip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID: string }) {
  return (
    <Tap onPress={onPress} accessibilityState={{ selected: on }} testID={testID} style={[styles.chip, on && styles.chipOn]}>
      <AppText style={[styles.chipText, on && styles.chipTextOn]}>{label}</AppText>
    </Tap>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NIGHT.bg },
  back: { minHeight: 48, paddingHorizontal: 18, justifyContent: 'center', alignSelf: 'flex-start' },
  backText: { color: NIGHT.text, fontSize: 18, fontWeight: '700' },
  body: { flexGrow: 1, justifyContent: 'center', padding: 16, paddingBottom: 40 },
  col: { width: '100%', maxWidth: TV ? 1100 : 640, alignSelf: 'center', gap: 16 },
  card: { backgroundColor: NIGHT.card, borderRadius: RADIUS.card, padding: 18, gap: 12, borderWidth: 1, borderColor: NIGHT.line },
  h2: { color: NIGHT.text, fontSize: 20, fontWeight: '800' },
  p: { color: NIGHT.soft, fontSize: 16, lineHeight: 23 },
  small: { color: NIGHT.faint, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: RADIUS.pill, justifyContent: 'center', backgroundColor: NIGHT.raised, alignSelf: 'flex-start' },
  chipOn: { backgroundColor: ACCENTS.sun.DEFAULT },
  chipText: { color: NIGHT.text, fontSize: 15, fontWeight: '700' },
  chipTextOn: { color: NIGHT.bg },
  button: { minHeight: 52, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: ACCENTS.sun.DEFAULT, paddingHorizontal: 18 },
  buttonText: { color: NIGHT.bg, fontSize: 17, fontWeight: '800', textAlign: 'center' },
});
