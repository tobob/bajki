#!/usr/bin/env python3
"""Builds the store texts of the NEXT version from translations/ + listings_meta.py:
  store/locales-next.json   18 extra Apple locales (NOT in store.config.json, so `studio metadata` cannot push them early)
  store/whats-new.json      adds their "unreleased" What's New (+ pl/en)
  tools/store/captions.json screenshot captions, read by studio/tools/store-shots/specs/bajki.mjs
`build.py --merge` moves locales-next.json into store.config.json (only when the next version is created in ASC)."""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
sys.path.insert(0, str(HERE))
from listings_meta import META  # noqa: E402
from source import EN, EN_WHATS_NEW, LOCALES, PL_WHATS_NEW  # noqa: E402


def load(p):
    return json.loads(p.read_text())


def save(p, obj):
    p.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n")


def description(t, goodnight):
    how = [t[f"how{i}"] for i in range(1, 7)]
    parents = [t[f"p{i}"] for i in range(1, 6)]
    blocks = [t["intro"], t["about"], "\n".join([t["howTitle"], *["• " + x for x in how]]),
              f"{t['factsTitle']}\n{t['facts']}", "\n".join([t["parentsTitle"], *["• " + x for x in parents]]),
              f"{t['pictures']}\n{t['opensource']}"]
    return "\n\n".join(blocks).replace("{goodnight}", goodnight)


def main():
    conf_path, next_path, wn_path = APP / "store.config.json", APP / "store/locales-next.json", APP / "store/whats-new.json"
    wn = load(wn_path)
    if "--merge" in sys.argv:
        conf = load(conf_path)
        for loc, info in load(next_path)["info"].items():
            conf["apple"]["info"][loc] = info
        save(conf_path, conf)
        print(f"store.config.json: {len(conf['apple']['info'])} locales")
        return
    conf = load(conf_path)["apple"]["info"]
    ui = load(APP / "content/ui.json")
    info, captions, errors = {}, {}, []
    notes = {"pl": PL_WHATS_NEW, "en-US": EN_WHATS_NEW, "en-GB": EN_WHATS_NEW}
    for loc, lang in LOCALES.items():
        key = {"pt-BR": "pt-BR", "pt-PT": "pt-PT"}.get(loc, lang)
        t = load(HERE / "translations" / f"{key}.json")
        if set(t) != set(EN):
            errors.append(f"{loc}: keys differ")
        title, subtitle, words = META[loc]
        desc = description(t, ui[lang]["goodnight"])
        page = lang if lang == "pl" else "en"
        base = conf["en-US"]
        info[loc] = {
            "title": title, "subtitle": subtitle, "description": desc, "keywords": words.split(","),
            "promoText": t["promo"], "releaseNotes": t["whatsNew"],
            **{k: base[k].replace("/en/", f"/{page}/") for k in ("supportUrl", "privacyPolicyUrl", "marketingUrl")},
        }
        notes[loc] = t["whatsNew"]
        captions[loc] = {"lang": lang, "captions": [t[f"c{i}"] for i in range(1, 7)],
                         "bubbles": {k: t[f"b_{k}"] for k in ("hero", "buzz", "yawn", "fact")}}
        for name, value, limit in (("title", title, 30), ("subtitle", subtitle, 30), ("promo", t["promo"], 170),
                                   ("description", desc, 4000), ("whatsNew", t["whatsNew"], 500)):
            if len(value) > limit:
                errors.append(f"{loc}: {name} {len(value)} > {limit}")
        if len(words.encode()) > 100:
            errors.append(f"{loc}: keywords {len(words.encode())} bytes > 100")
        if re.search("[\u2014\u2013]", json.dumps(info[loc], ensure_ascii=False)):
            errors.append(f"{loc}: long dash")
    if errors:
        sys.exit("\n".join(errors))
    save(next_path, {"_doc": "Extra App Store locales for the NEXT version. Not pushed by `studio metadata` until "
                             "`python3 tools/store/build.py --merge` (see STUDIO.md).", "info": info})
    wn["unreleased"] = notes
    save(wn_path, wn)
    save(HERE / "captions.json", captions)
    print(f"{len(info)} locales ok; max promo {max(len(i['promoText']) for i in info.values())}")


main()
