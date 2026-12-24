"""English source (and Polish What's New) for the 18 extra store locales of the next version. pl/en listings live in
store.config.json. Titles, subtitles and keywords are written by hand per language in listings_meta.py."""

EN = {
    "promo": "14 stories with Bob the pheasant, the bees and Edyta the sheep, with true facts about nature. Free, no ads, works offline.",
    "whatsNew": "Smoother page turning. A single tap on the picture no longer turns the page: use a double tap, a swipe or the arrows.",
    "intro": "Moving picture books for bedtime, for children aged 2 to 6. The picture on every page moves gently while you read the words aloud.",
    "about": "The app brings the stories from pastelki.club and works offline. The stories in it are about Bob the pheasant, his friends and nature: where honey comes from, how bees spend the winter in the hive, where apples come from, how bees dance and what happens to a tiny egg in the honeycomb.",
    "howTitle": "HOW IT WORKS",
    "how1": "A gently moving picture on top, the words to read aloud below it.",
    "how2": "Turn the pages with an arrow, a swipe or a double tap. A single tap on the picture never turns the page. Nothing plays or turns by itself.",
    "how3": "Night mode is on from the start: a darker screen, easy on the eyes before sleep.",
    "how4": "Quiet music in the background and a lullaby on the last pages. One tap turns it off.",
    "how5": "Every story ends with a calm \"{goodnight}\" page.",
    "how6": "On the first launch, Bob the pheasant shows the grown-up how to read, in speech bubbles. His voice speaks only Polish and English. You can skip it and watch it later.",
    "factsTitle": "TRUE FACTS",
    "facts": "The stories teach about nature. The facts behind them are checked and listed at the end of each story, with sources for grown-ups.",
    "parentsTitle": "FOR PARENTS",
    "p1": "Free, with no ads and no in-app purchases.",
    "p2": "Works completely offline and collects no data.",
    "p3": "Stories and the app in 17 languages: English, Polish, German, Spanish, French, Italian, Portuguese, Dutch, Swedish, Turkish, Japanese, Chinese, Ukrainian, Czech, Slovak, Romanian and Hungarian.",
    "p4": "Links to sources, to our website and the settings are behind a grown-ups' gate.",
    "p5": "New stories from pastelki.club arrive with app updates.",
    "pictures": "The pictures come from Pastelki, a free library of gentle illustrations for small children.",
    "opensource": "The app is open source: github.com/tobob/bajki",
    # screenshot captions: two short lines split by |
    "c1": "Bedtime stories|to read aloud",
    "c2": "The picture moves,|you read aloud",
    "c3": "Night mode,|easy on the eyes",
    "c4": "Bob the pheasant|shows you how",
    "c5": "True facts|about nature",
    "c6": "No ads,|works offline",
    "b_hero": "Story time?",
    "b_buzz": "Buzz, buzz!",
    "b_yawn": "Yawn...",
    "b_fact": "Did you know?",
}
PL_WHATS_NEW = "Płynniejsze przewracanie stron. Pojedyncze stuknięcie w obrazek nie przewraca już strony: stuknij dwa razy, przesuń palcem albo użyj strzałek."
EN_WHATS_NEW = EN["whatsNew"]

# Apple locale -> app language (content/ui.json key); es-MX and fr-CA reuse es and fr
LOCALES = {
    "es-MX": "es", "es-ES": "es", "de-DE": "de", "fr-FR": "fr", "fr-CA": "fr", "it": "it", "pt-BR": "pt",
    "pt-PT": "pt", "nl-NL": "nl", "cs": "cs", "sk": "sk", "hu": "hu", "ro": "ro", "sv": "sv", "tr": "tr",
    "uk": "uk", "ja": "ja", "zh-Hans": "zh",
}
# translation key -> (target language for the prompt, app language)
TARGETS = {
    "de": ("German (du)", "de"), "es": ("Spanish (neutral, understandable in Spain and Mexico, tú)", "es"),
    "fr": ("French (suitable for France and Canada)", "fr"), "it": ("Italian", "it"), "pt-BR": ("Brazilian Portuguese", "pt"),
    "pt-PT": ("European Portuguese (Portugal)", "pt"), "nl": ("Dutch", "nl"), "cs": ("Czech", "cs"), "sk": ("Slovak", "sk"),
    "hu": ("Hungarian", "hu"), "ro": ("Romanian with full diacritics", "ro"), "sv": ("Swedish", "sv"), "tr": ("Turkish", "tr"),
    "uk": ("Ukrainian", "uk"), "ja": ("Japanese", "ja"), "zh": ("Simplified Chinese", "zh"),
}
