/**
 * Our pages on pastelki.club, for the grown-ups' corner only (it sits behind the parental gate, Kids category 1.3):
 * Pastelki's home page and this app's support, privacy policy and terms. A tap first shows a short notice that the
 * page opens in the browser, outside the app (Cancel / Open); only Open hands the address to the system browser
 * (Linking). The app itself still never connects to anything, and nothing is counted.
 *
 * "Check for updates" (Bob 2026-12-18, instead of an update popup): the same notice, then this app's own store page
 * (App Store / Google Play) with Linking. No version check over the network, no update SDK; the row only shows the
 * installed version.
 *
 * Site languages: the app pages exist in Polish and English (others 301 to English), the home page in all 17.
 *
 * DEV (iOS): `-bajkiSite <home|support|privacy|terms>` opens with that notice up (screenshots).
 *
 * testIDs: site-home, site-support, site-privacy, site-terms, site-update, site-notice, site-open, site-cancel.
 */
import { useState } from 'react';
import Constants from 'expo-constants';
import { Linking, Modal, Platform, Settings as IOSSettings, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { E2E, noteUrl, useReport } from '@/e2e/probe';
import { ACCENTS, NIGHT, RADIUS } from '@/constants/ui';
import { useLang, useT, type Key } from '@/i18n';

const SITE = 'https://pastelki.club';
const APP_PAGE_LANGS = ['pl', 'en'];

export function siteUrls(lang: string) {
  const app = `${SITE}/${APP_PAGE_LANGS.includes(lang) ? lang : 'en'}/apps/bajki`;
  return { home: `${SITE}/${lang}/`, support: `${app}/support`, privacy: `${app}/privacy`, terms: `${app}/terms` };
}

/** this app's own store page (no tracking parameters) */
const STORE_URL = Platform.OS === 'ios' ? 'https://apps.apple.com/app/id6848754363' : 'https://play.google.com/store/apps/details?id=com.tobob.bajki';

const LINKS: { id: keyof ReturnType<typeof siteUrls>; key: Key }[] = [
  { id: 'home', key: 'site.home' },
  { id: 'support', key: 'site.support' },
  { id: 'privacy', key: 'site.privacy' },
  { id: 'terms', key: 'site.terms' },
];

export function SiteLinks() {
  const t = useT();
  const urls = siteUrls(useLang());
  // DEV screenshots: `-bajkiSite support` opens with that link's notice up (never in release)
  const [pending, setPending] = useState<string | null>(() => {
    const id = __DEV__ && Platform.OS === 'ios' ? (IOSSettings.get('bajkiSite') as string | undefined) : undefined;
    return id && id in urls ? urls[id as keyof typeof urls] : null;
  });
  useReport('site', { notice: pending });
  const store = pending === STORE_URL;
  const open = () => {
    const url = pending;
    setPending(null);
    if (!url) return;
    // the e2e suites check the link would open, without leaving the app
    if (E2E) noteUrl(url);
    else Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.card}>
      <AppText style={styles.h2}>{t('site.title')}</AppText>
      {LINKS.map(({ id, key }) => (
        <Tap key={id} onPress={() => setPending(urls[id])} accessibilityRole="link" testID={`site-${id}`} scale={0.98} style={styles.link}>
          <AppText style={styles.linkText}>{t(key)}</AppText>
          <AppText style={styles.linkArrow}>↗</AppText>
        </Tap>
      ))}
      <Tap onPress={() => setPending(STORE_URL)} accessibilityRole="link" testID="site-update" scale={0.98} style={styles.link}>
        <View style={styles.linkBody}>
          <AppText style={styles.linkText}>{t('site.update')}</AppText>
          <AppText style={styles.version}>{t('site.version', { version: Constants.expoConfig?.version ?? '' })}</AppText>
        </View>
        <AppText style={styles.linkArrow}>↗</AppText>
      </Tap>
      <Modal visible={!!pending} transparent animationType="fade" onRequestClose={() => setPending(null)} supportedOrientations={['portrait', 'landscape']}>
        <View style={styles.backdrop}>
          <View style={styles.notice} testID="site-notice" accessibilityViewIsModal>
            <AppText style={styles.h2} accessibilityRole="header">{t(store ? 'site.storeTitle' : 'site.leaveTitle')}</AppText>
            <AppText style={styles.p}>
              {t(store ? (Platform.OS === 'ios' ? 'site.storeIos' : 'site.storeAndroid') : Platform.OS === 'ios' ? 'site.leaveIos' : 'site.leaveAndroid', { url: (pending ?? '').replace(/^https:\/\//, '') })}
            </AppText>
            <View style={styles.row}>
              <Tap onPress={() => setPending(null)} testID="site-cancel" scale={0.97} style={[styles.button, styles.cancel]}>
                <AppText style={styles.cancelText}>{t('gate.cancel')}</AppText>
              </Tap>
              <Tap onPress={open} testID="site-open" scale={0.97} style={styles.button}>
                <AppText style={styles.buttonText}>{t('site.open')}</AppText>
              </Tap>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: NIGHT.card, borderRadius: RADIUS.card, padding: 18, gap: 8, borderWidth: 1, borderColor: NIGHT.line },
  h2: { color: NIGHT.text, fontSize: 20, fontWeight: '800', marginBottom: 4 },
  p: { color: NIGHT.soft, fontSize: 16, lineHeight: 23 },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: RADIUS.tile, backgroundColor: NIGHT.raised },
  linkText: { flex: 1, color: NIGHT.text, fontSize: 16, fontWeight: '700' },
  linkBody: { flex: 1, paddingVertical: 6 },
  version: { color: NIGHT.faint, fontSize: 14 },
  linkArrow: { color: NIGHT.faint, fontSize: 16, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(20, 17, 39, 0.6)', justifyContent: 'center', padding: 24 },
  notice: { width: '100%', maxWidth: 460, alignSelf: 'center', backgroundColor: NIGHT.bg, borderRadius: RADIUS.card, padding: 22, gap: 12, borderWidth: 1, borderColor: NIGHT.line },
  row: { flexDirection: 'row', gap: 10, marginTop: 6 },
  button: { flex: 1, minHeight: 52, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: ACCENTS.sun.DEFAULT, paddingHorizontal: 14 },
  buttonText: { color: NIGHT.bg, fontSize: 17, fontWeight: '800' },
  cancel: { backgroundColor: NIGHT.raised },
  cancelText: { color: NIGHT.text, fontSize: 17, fontWeight: '700' },
});
