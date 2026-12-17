/**
 * „Prawdziwe fakty w tej bajce (sprawdzone)”: the checked claims behind the story, with their sources, as under the
 * site's reader. The sources are web pages: a link leaves the app only after the parental gate (Kids category),
 * and the app itself never connects to anything. Apple TV has no browser: there the source is plain text (no link,
 * no gate).
 */
import { useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Tap } from '@/components/tap';
import { E2E, noteUrl } from '@/e2e/probe';
import { useAppInsets } from '@/components/insets';
import { ParentalGate } from '@/components/parental-gate';
import { NIGHT, RADIUS } from '@/constants/ui';
import { claimOf, type AppBook } from '@/content';
import { useT } from '@/i18n';
import { TV } from '@/platform/tv';

const host = (url: string) => {
  const m = /^https?:\/\/([^/]+)/.exec(url);
  return (m ? m[1]! : url).replace(/^www\./, '');
};

export function FactsSheet({ open, onClose, book, lang, title }: {
  open: boolean;
  onClose: () => void;
  book: AppBook;
  lang: string;
  title: string;
}) {
  const t = useT();
  const insets = useAppInsets();
  const [gateFor, setGateFor] = useState<string | null>(null);
  const close = () => {
    setGateFor(null);
    onClose();
  };
  return (
    <Modal visible={open} animationType="fade" transparent onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
        <View style={[styles.sheet, { backgroundColor: NIGHT.bg }]}>
          {gateFor ? (
            <ScrollView contentContainerStyle={styles.gate}>
              <ParentalGate
                onPass={() => {
                  const url = gateFor;
                  setGateFor(null);
                  // the e2e suites check the link would open, without leaving the app
                  if (E2E) noteUrl(url);
                  else Linking.openURL(url).catch(() => {});
                }}
                onFail={() => setGateFor(null)}
              />
            </ScrollView>
          ) : (
            <>
              <View style={styles.head}>
                <AppText style={styles.title} accessibilityRole="header">{title}</AppText>
                <Tap onPress={close} accessibilityLabel={t('facts.close')} testID="facts-close" hitSlop={8} scale={0.88} style={styles.close} hasTVPreferredFocus>
                  <AppText style={styles.closeText}>✕</AppText>
                </Tap>
              </View>
              <ScrollView contentContainerStyle={styles.list}>
                {(book.facts_checked ?? []).map((f, i) => (
                  <FactRow key={i}>
                    <AppText style={styles.claim}>{claimOf(f, lang)}</AppText>
                    {TV ? (
                      <AppText style={styles.source}>{t('facts.source', { host: host(f.source) })}</AppText>
                    ) : (
                      <Tap onPress={() => setGateFor(f.source)} accessibilityRole="link" hitSlop={4} scale={0.98} testID={`fact-source-${i}`}>
                        <AppText style={styles.source} accessibilityHint={t('facts.note')}>{t('facts.source', { host: host(f.source) })} ↗</AppText>
                      </Tap>
                    )}
                  </FactRow>
                ))}
                {TV ? null : <AppText style={styles.note}>{t('facts.note')}</AppText>}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

/** a fact; on Apple TV each one takes the remote's focus, so up/down move (and scroll) through the list */
function FactRow({ children }: { children: React.ReactNode }) {
  if (!TV) return <View style={styles.fact}>{children}</View>;
  return (
    <Tap style={[styles.fact, styles.factTV]} accessibilityRole="text" haptic={false} scale={1}>
      {children}
    </Tap>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'rgba(20, 17, 39, 0.6)', justifyContent: 'center' },
  sheet: { flex: 1, maxWidth: 680, width: '100%', alignSelf: 'center', borderRadius: RADIUS.card, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', padding: 18, gap: 12, borderBottomWidth: 1, borderBottomColor: NIGHT.line },
  title: { flex: 1, color: NIGHT.text, fontSize: 20, fontWeight: '800' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: NIGHT.card },
  closeText: { color: NIGHT.text, fontSize: 18, fontWeight: '700' },
  list: { padding: 18, gap: 16 },
  fact: { gap: 6 },
  factTV: { borderRadius: 16, padding: 8 },
  claim: { color: NIGHT.text, fontSize: 17, lineHeight: 24 },
  source: { color: NIGHT.faint, fontSize: 14, fontWeight: '700', paddingVertical: 4 },
  note: { color: NIGHT.faint, fontSize: 13, lineHeight: 19, marginTop: 6 },
  gate: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
});
