/**
 * The app's language: one of the 17 Pastelki languages. The grown-ups' choice (settings.lang), otherwise the first
 * supported device language (expo-localization), otherwise English. Two sets of texts:
 *  - the reader's and the list's own words come from the site (content/ui.json = pastelki bajki-ui.json, synced), so
 *    the app says exactly what pastelki.club says;
 *  - the app's own words (parental gate, grown-ups' area, privacy) are in ./locales; gate and shared lines are the
 *    ones Kolorowanki ships, the rest translated from pl/en (machine translations, no native review yet).
 * Book texts fall back to English when a book lacks the language (the site's textOf).
 */
import { useLocales, type Locale as DeviceLocale } from 'expo-localization';
import { Platform, Settings as IOSSettings } from 'react-native';

import { UI, type UiTexts } from '@/content';
import { useSettings } from '@/state/settings';

import cs from './locales/cs';
import de from './locales/de';
import en from './locales/en';
import es from './locales/es';
import fr from './locales/fr';
import hu from './locales/hu';
import it from './locales/it';
import ja from './locales/ja';
import nl from './locales/nl';
import pl from './locales/pl';
import pt from './locales/pt';
import ro from './locales/ro';
import sk from './locales/sk';
import sv from './locales/sv';
import tr from './locales/tr';
import uk from './locales/uk';
import zh from './locales/zh';
import type { Key, Locale } from './types';

export type { Key };

export const LANGS = ['pl', 'en', 'de', 'es', 'fr', 'it', 'pt', 'nl', 'sv', 'tr', 'ja', 'zh', 'uk', 'cs', 'sk', 'ro', 'hu'] as const;
export type Lang = (typeof LANGS)[number];

export const LOCALES: Record<Lang, Locale> = { pl, en, de, es, fr, it, pt, nl, sv, tr, ja, zh, uk, cs, sk, ro, hu };

export const LANG_NAMES: Record<Lang, string> = {
  pl: 'Polski', en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français', it: 'Italiano', pt: 'Português', nl: 'Nederlands',
  sv: 'Svenska', tr: 'Türkçe', ja: '日本語', zh: '中文', uk: 'Українська', cs: 'Čeština', sk: 'Slovenčina', ro: 'Română', hu: 'Magyar',
};

export const isLang = (x: string | null | undefined): x is Lang => !!x && (LANGS as readonly string[]).includes(x);

export function langFromLocales(locales: readonly DeviceLocale[]): Lang {
  for (const l of locales) {
    const code = l.languageCode?.toLowerCase();
    if (isLang(code)) return code;
  }
  return 'en';
}

/** DEV only (screenshots): the launch argument `-bajkiLang pl` forces a language */
let devLang: string | undefined | null = null;
const DEV_LANG = () => {
  if (devLang === null) {
    try {
      devLang = __DEV__ && Platform.OS === 'ios' ? (IOSSettings.get('bajkiLang') as string | undefined) : undefined;
    } catch {
      devLang = undefined;
    }
  }
  return devLang;
};

export function useLang(): Lang {
  const device = langFromLocales(useLocales());
  const chosen = useSettings().lang;
  if (isLang(chosen)) return chosen;
  const dev = DEV_LANG();
  return isLang(dev) ? dev : device;
}

export type Vars = Record<string, string | number>;
export const fill = (s: string, v: Vars) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

export function translate(lang: Lang, key: Key, vars?: Vars): string {
  const raw = LOCALES[lang].strings[key] ?? en.strings[key];
  return vars ? fill(raw, vars) : raw;
}

export const numberWord = (lang: Lang, n: number) => LOCALES[lang].numbers[n] ?? String(n);

export function useT() {
  const lang = useLang();
  return (key: Key, vars?: Vars) => translate(lang, key, vars);
}

/** The site's reader texts in the app's language (English where the site has none). */
export function useUi(): UiTexts {
  const lang = useLang();
  return UI[lang] ?? UI.en!;
}
