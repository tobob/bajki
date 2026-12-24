# Changelog

All notable changes to this app. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions are the store versions (`expo.version`). Store "What's New" texts per language live in
`store/whats-new.json`.

## [Unreleased]

### Fixed
- Library: a long header word (German) no longer breaks in the middle; the header gets a little smaller instead.

### Changed
- Smoother page turning: the next picture starts fading in at once (its first frame is drawn right away and the neighbouring pages are prepared ahead), and a double tap turns the page the moment the second tap lifts.
- A single tap on the picture no longer turns the page (little hands tap it all the time): turn with a double tap, a swipe or the arrows. Bob's intro says so in all 17 languages, with a new spoken line in Polish and English.

## [1.0.4] - 2026-12-19

### Changed
- The library runs smoother: the gentle breathing of the covers now uses one shared clock and only covers in view move (none while another screen is open).

## [1.0.3] - 2026-12-19

### Fixed
- The moving picture no longer stops after swiping or turning pages quickly, and page turns are smoother.

## [1.0.2] - 2026-12-19

### Added
- Nine new stories from pastelki.club: 14 stories in the app now.
- Grown-ups area: "Check for updates" opens the app's store page (after a notice).
- Bob's intro voice no longer goes quiet in the middle of the tour.


### Fixed
- Gentler page turns: the picture and the text fade softly instead of sliding. Turn pages by swiping anywhere on the page or with a double tap. The menu button no longer covers the picture. Story text is justified, and with a large system text size it scrolls slowly by itself.

## [1.0.1] - 2026-12-17

### Added
- The read-aloud stories of pastelki.club as an offline app: a library in the site's groups, the reader with moving pictures (a native port of the site's animation engine), night mode, music, swipe, tap and arrows, the "Goodnight" page and the checked facts.
- Bob the pheasant's intro: he shows the grown-up how to read, step by step (spoken in Polish and English, speech bubbles in all 17 languages).
- 17 languages; a parental gate before links to sources and the grown-ups' area.
