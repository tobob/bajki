# Pastelkowe bajki do czytania (Pastelki Bedtime Stories) - Google Play Console answers (step by step)

Package: `com.tobob.bajki` · version in app.json: 1.0.0 · moving read-aloud picture books for children aged 2-6 and the grown-up who reads to them · store texts in pl-PL, en-US, en-GB (`listing/`; the app itself has 17 languages).
The order follows the Console (Create app → Dashboard "Set up your app" → Store presence). Where the wording of a question differs, answer by its meaning. `<...>` = enter your own details (the files contain no personal data). Models: `dobranoc/store/play/console-answers.md`, `kolorowanki/store/play/console-answers.md`.

## 0. Create the app

| Field | Answer |
|---|---|
| App name | `Pastelkowe bajki do czytania` (pl-PL, 28/30, as in the App Store); en-US and en-GB: `Pastelki Bedtime Stories` (24/30) |
| Default language | **Polish - pl-PL** (as the App Store: Polish is the primary language) |
| App or game | **App** (picture books to read aloud: no levels, points or goals) |
| Free or paid | **Free** (cannot be changed to paid later) |
| Declarations | developer program policies + US export laws: tick |

## 1. App access

**"All functionality is available without special access"** (no account, no login). Paste (in English) into the instructions:

```
No login or account exists. All features are available right away. The app follows the device language
(17 languages); it can be changed in the grown-ups' area.
How to use: on the first launch Bob the pheasant shows how to read in short steps ("Next" goes on, "Skip"
ends it). The library lists the stories in groups: tap "Read", then "Start reading" on the cover. Each page
has a gently moving picture and a short text a grown-up reads aloud. Turn pages with the arrows at the bottom,
a horizontal swipe on the picture or a tap on the picture's left/right edge. The top bar (round arrow button)
has back, night mode, music and hide. The last screen is "Goodnight", with "Read it again", "More read-aloud
stories" and the true facts of the story.
Restricted area: the grown-ups' area ("For grown-ups" button in the library) and opening a fact's source are
behind a parental gate. How to pass it: press and HOLD the button for 3 seconds, lift the finger, then answer
a multiplication written in words (e.g. "What is seven times four?") by tapping one of four numbers. The
question is random each time; a wrong answer or Cancel goes back. Inside the grown-ups' area: language, music,
gentle haptics, Bob's intro again, about the app and privacy, and 4 links to our website pastelki.club (home,
help, privacy policy, terms); each link first shows a notice that it opens in the browser (Cancel / Open).
The app has no purchases, no ads, no sharing and makes no network requests itself.
```

## 2. Ads

**No, my app does not contain ads.**

## 3. Content rating (IARC)

Certificate e-mail: `<your contact e-mail>`.

| Question | Answer |
|---|---|
| Category | **"Reference, news, or educational"** (if there is only "all other app types", choose that; same result) |
| Violence (cartoon too), blood | **No** |
| Fear / horror / disturbing content | **No** (gentle nature stories: bees, a pheasant, apples, a quiet night) |
| Sexuality, nudity | **No** |
| Profanity, crude humour | **No** |
| Controlled substances (alcohol, tobacco, drugs) | **No** |
| Gambling, simulated gambling, loot boxes | **No** |
| Users communicate / exchange content | **No** (no chat, accounts or sharing) |
| User-generated content visible to others | **No** |
| Sharing location / personal data | **No** |
| Digital purchases | **No** |
| Unrestricted internet access / browser | **No** (no in-app browser; the few links to fact sources and to pastelki.club open the system browser only after the parental gate) |
| Ads / contests / age-restricted products | **No** |

Expected result: PEGI 3 / ESRB Everyone / USK 0 (IARC). Apple: 4+, all "None" (`store.config.json` → `advisory`).

## 4. Target audience and content

| Step | Answer |
|---|---|
| Age groups | **ONLY "5 and under"** (as in the App Store: Kids "5 and under", `kidsAgeBand: FIVE_AND_UNDER`, and as Dobranoc) |
| Does the app appeal to children | **Yes** |
| Ads | none → Families certified SDKs do not apply |
| Families policy | accept / confirm compliance (§4a) |
| Teacher Approved | optionally enable; do not mention the badge in the description before it is awarded |

Note: the descriptions say "from 2 to 6 years" (as in the App Store) while the Play age group is 5 and under (same decision and same reasoning as Dobranoc). If Play review challenges it: add the "6-8" group (same Families rules, nothing changes in the app) or change the descriptions to "from 2 to 5 years".

### 4a. Families compliance
- No ads, no analytics/advertising/crash SDKs, no account, no purchases.
- No network use by the app: all stories, pictures, music and Bob's voice are bundled (`npm run sync` at build time only). Nothing is sent anywhere.
- Links out: only (a) a fact's web source at the end of a story and (b) 4 pastelki.club pages in the grown-ups' area. Both are behind the parental gate (hold 3 s + a multiplication in words); the website links also show a "this opens in your browser" notice with Cancel / Open. They open the system browser; there is no WebView.
- No permissions requested: `android.blockedPermissions` removes, among others, AD_ID, RECORD_AUDIO, CAMERA, location, READ/WRITE_EXTERNAL_STORAGE, READ_MEDIA_*, VIBRATE, SYSTEM_ALERT_WINDOW, FOREGROUND_SERVICE. Verify in the merged manifest (App bundle explorer) after the first build.
- The privacy policy in the Console and a summary in the app (grown-ups' area → about and privacy).

## 5. Data safety

| Question | Answer |
|---|---|
| Does the app collect or share any of the required user data types? | **No** |
| Encryption in transit / data deletion | not applicable (nothing is collected or sent) |
| Play Families compliance badge | tick, if offered |
| Privacy policy | `https://pastelki.club/en/apps/bajki/privacy` (Polish: `https://pastelki.club/pl/apps/bajki/privacy`) |

Checked in the code (HEAD ff03292):
- No `fetch`/XHR/WebView in `src/`; `Linking.openURL` only in `src/reader/FactsSheet.tsx` (fact source, after the gate) and `src/components/site-links.tsx` (grown-ups' area, after the gate and a notice). Opening a page in the user's browser is not collection by the app.
- Stored only on the device (expo-sqlite key-value): language, night mode, music, haptics, intro seen, last page read per story. Uninstalling deletes everything.
- Manifest permissions kept from the template: INTERNET, ACCESS_NETWORK_STATE, MODIFY_AUDIO_SETTINGS (expo-audio). Check them on the first build (`aapt dump permissions` or App bundle explorer). Play does not require declaring them; the form is about what the app actually collects.
- Android Auto Backup to the user's Google Drive is a system feature, not collection by the developer.

## 6. Advertising ID

**No** - `com.google.android.gms.permission.AD_ID` is in `android.blockedPermissions`. Verify in the merged manifest after the first build.

## 7. Other declarations

| Declaration | Answer |
|---|---|
| Government apps | **No** |
| Financial features | **None** |
| Health | **None** (bedtime reading, not a sleep or health app) |
| News apps | **No** |
| Foreground service | none (blocked; music does not play in the background) |
| Photo and video permissions | does not use (READ_MEDIA_* blocked) |
| Full-screen intents / alarms / accessibility | does not use |
| Privacy policy | `https://pastelki.club/en/apps/bajki/privacy` |
| DSA (EU) | as per the account (an individual) |

## 8. Category and tags

| Field | Answer |
|---|---|
| App/game | App |
| Category | **Books & Reference** (picture books to read aloud; matches the App Store primary category Books). Alternative: **Education** (as Dobranoc and Kolorowanki) if Bob prefers the Pastelki apps side by side; it can be changed later. |
| Tags | up to 5 from the Console list: children's books / kids, bedtime stories (if available), education (preschool), nature, offline |
| Contact details | e-mail `<public contact e-mail>` (required), website `https://pastelki.club/pl/apps/bajki/support` (en: `https://pastelki.club/en/apps/bajki/support`), phone optional |

## 9. Main store listing

Texts pl/en: **Bob pre-approved 2026-12-17** (relayed by the coordinator).

For each language (`listing/*.json`): title, short description (≤ 80), full description (≤ 4000); "What's new" from `release_notes` (≤ 500).
Order: pl-PL (default), then en-US, en-GB.
Graphics (generated by `studio/tools/store-shots/compose.mjs bajki --store play`, from real simulator frames in `store/screenshots/`):
- `graphics/icon-512.png` (512×512, 32-bit PNG from `assets/images/icon.png`, no alpha needed by Play),
- `graphics/feature-graphic-pl-PL.png`, `graphics/feature-graphic-en-US.png` (1024×500; `feature-graphic.png` = the pl-PL one for `bin/play push-listing`; centre left free of small detail),
- `screenshots/<pl-PL|en-US>/phone/*.png` (1080×1920), `screenshots/<locale>/tablet7/*.png` (1080×1920), `screenshots/<locale>/tablet10/*.png` (1440×2560), 6 each; en-GB uses the en-US set,
- alt texts per image: `alt.json`.
The texts come from the App Store descriptions (`store.config.json`) with two changes: "Za darmo, bez reklam i bez zakupów" → "Bez reklam i bez zakupów" (Play shows "Free" itself, and "free" in Play metadata can read as a promise; the sentence about the "free library" of Pastelki stays, it describes the library), and one line on who it is for ("Sprawdzi się jako bajka na dobranoc..." / "It works as a bedtime story...") like Dobranoc.
Closed test (studio rule): testers = the Google Group and the feedback e-mail from `studio/CLAUDE.md` (not in this public repo).
