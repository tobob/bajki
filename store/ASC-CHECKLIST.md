# Pastelkowe bajki do czytania (Pastelki Bedtime Stories) - App Store Connect: release 1.0.0 checklist

Status: 2026-12-17. The app in ASC: **https://appstoreconnect.apple.com/apps/6848754363** (ascAppId `6848754363`, also in
`eas.json` → `submit.production.ios.ascAppId`). Bundle ID `com.tobob.bajki`, team `2WC7QCX72J`, EAS account `tobobu`,
EAS project `e8f8426e-27e8-4ccb-8925-93b3be7129f6`. Store texts: `store.config.json` (pl, en-US, en-GB). The App Review
contact **never** goes into this repo (it is public).
Listing texts (pl/en: names, subtitles, descriptions, keywords, promotional text, screenshot captions, Play short/full
descriptions): **Bob pre-approved 2026-12-17** (relayed by the coordinator).

## 1. What is ready

| What | Where | Status |
|---|---|---|
| Privacy policy, support, terms (pl/en; other languages redirect to en) | https://pastelki.club/pl/apps/bajki/privacy · /support · /terms, same under `/en/` | ✅ live (checked 2026-12-17) |
| Marketing URL | `https://pastelki.club/{pl,en}/apps/bajki?utm_source=bajki&utm_medium=appstore` | ✅ live |
| Name, subtitle, description, keywords, promotional text, URLs (pl, en-US, en-GB) | `store.config.json` → `apple.info` | ✅ within limits: names 28/24 (≤ 30), subtitles 30/29 (≤ 30), keywords 97/80 (≤ 100), promo 116/107 (≤ 170), descriptions ~1.7k (≤ 4000); no long dash |
| Categories | `apple.categories` | ✅ primary **Books**, secondary **Education** (Kids comes from Made for Kids) |
| Age rating answers, Made for Kids 5 and under | `apple.advisory` (`kidsAgeBand: FIVE_AND_UNDER`, all None/No) | ✅ result 4+ |
| Copyright, automatic release | `apple.copyright` "2026 tobob", `apple.release.automaticRelease: true` | ✅ |
| Note for App Review (Guideline 2.1 answers + KIDS CATEGORY 1.3 section, how to pass the gate, no contact) | `apple.review.notes` | ✅ ~3200/4000 |
| Screenshots iPhone 6.9" (1320×2868) and iPad 13" (2064×2752), 6 per language, pl and en-US | `store/marketing/<pl|en-US>/<APP_IPHONE_67|APP_IPAD_PRO_3GEN_129>/` (composed), raw frames in `store/screenshots/<pl|en>/<iphone|ipad>/` | ✅ regenerate: `node studio/tools/store-shots/compose.mjs bajki --store ios --contact` |
| What's New | none for the first version (Apple) | ✅ `store/whats-new.json` is empty on purpose |
| Export compliance | `ITSAppUsesNonExemptEncryption: false` in `app.json` | ✅ ASC does not ask |
| Privacy manifest | `app.json` → `ios.privacyManifests` (no tracking, no collected data, required-reason APIs) | ✅ |

## 2. Filled automatically (Claude, no clicks for Bob)

- `studio metadata bajki` (after the first build is processed): `eas metadata:push` of the texts, URLs, categories,
  age rating and copyright from `store.config.json` for pl, en-US and en-GB. It strips `apple.review` (the notes are
  entered separately, through ASC/iris, so no contact data ever passes through the repo).
- Review notes (`apple.review.notes`), "Sign-in required: No": entered via ASC (iris/Chrome) by Claude.
- Screenshots: uploaded via ASC (Chrome/iris; `eas metadata:push` rejects the 6.9" set). en-GB gets the en-US set
  (otherwise en-GB shows the Polish set of the primary language).
- Attaching the build to version 1.0.0 and checking "Automatically release this version".
- EAS Metadata cannot set the new age-rating field `socialMedia` (Social Media under 13) or create new languages: check
  them in ASC (Bob or Claude via Chrome).

## 3. What Bob clicks himself, in order

1. **Agreements:** Business → Agreements, Tax, and Banking: no red banners (the Free Apps Agreement is enough).
2. **App Privacy** (App Store → App Privacy → Get Started): "Do you or your third-party partners collect data from this
   app?" → **No, we do not collect data from this app** → Save → **Publish**. Result: "Data Not Collected".
   Privacy Policy URL there: `https://pastelki.club/pl/apps/bajki/privacy` (pl), `https://pastelki.club/en/apps/bajki/privacy` (en-US, en-GB).
3. **Content Rights** (App Information → Content Rights Information): **No, it does not contain, show, or access
   third-party content** (stories and pictures from our own Pastelki, our own music, Bob's voice synthesised by us).
4. **DSA** (App Information → App Store Regulations & Permits → Digital Services Act): check that it shows
   "non-trader" (inherited from the account, declared 2026-11-16). Ignore the China-only rows (Security Assessment,
   AI Generated Content) when mainland China is not in the availability.
5. **Pricing and Availability:** Free; all countries **except mainland China** (as the other apps), new countries automatically.
6. **Age Rating** (App Information): check everything None/No, including the new questions (Shared Location, Dating and
   Relationships, Social Media Under 13, Messaging, User-Generated Content, Advertising, Gambling, Loot Boxes,
   Unrestricted Web Access, Age Assurance, Health and Wellness, Parental Controls) and **Made for Kids: 5 and under**.
   Unrestricted Web Access = **No**: there is no in-app browser; the few links open Safari only after the parental gate.
7. **App Review Information → Contact:** first name, last name, phone, e-mail (only in ASC). Keep the notes as entered
   (do not remove the KIDS CATEGORY section).
8. **Build:** on "zbuduj" Claude runs `bin/studio release bajki ios --version 1.0.0` (without `--version` studio would
   bump to 1.0.1). The first iOS build of a new bundle ID may need an Apple login for the certificate/profile: then
   `! cd ~/.openclaw/workspace/studio/apps/bajki && npx eas-cli@latest credentials -p ios` first.
9. **TestFlight on your iPhone:** fresh install → Bob's intro (voice, Skip), library, reading (arrows, swipe, edge
   tap), night mode, music and the silent switch, the "Goodnight" end and the facts, the gate (wrong and right answer),
   a website link (notice → Safari), Reduce Motion (still pictures).
10. **Screen recording for App Review** (Guideline 2.1 asks for one; physical iPhone, latest iOS, from launch): the
    order in the first line of the review notes. Reduce to ≤ 10 MB (3 min → 600 px, ~360 kb/s), App Review
    Information → Attachment (or give it to Claude to upload through Chrome).
11. **Add for Review → Submit to App Review** (Bob). Release after approval is automatic.

## 4. Separate decisions (not needed for the first review)

- **Mac availability ("Designed for iPad" on Apple silicon Macs):** Pricing and Availability → "iPhone and iPad Apps
  on Apple Silicon Macs". Default is on; decide separately (not tested on a Mac yet).
- **More App Store languages:** the app speaks 17 languages, the listing has pl, en-US, en-GB. Adding de-DE, fr-FR,
  es-ES, it, pt-BR, nl-NL, … needs approved texts and screenshot sets (compose.mjs can make them).
- App Preview video, product page header, App Accessibility page: optional, later.

## 5. After submission

- Replies to Apple (2.1 Information Needed, 1.3 Kids): `studio/docs/STORE_REVIEW_LESSONS.md`, the store-release skill.
- After approval: `apps.json` → `store.ios`, `STUDIO.md` → Stores and History.
- Android: `store/play/console-answers.md`.
