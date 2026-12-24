#!/usr/bin/env python3
"""Draft translations on Jacek (Ollama, GPU lease). Every language is then reviewed by hand (fix the JSON files).
    python3 tools/store/translate.py [de fr ...]   -> tools/store/translations/<key>.json (skips existing ones)"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
APP = HERE.parents[1]
sys.path.insert(0, str(APP.parents[2] / "pastelki/channel/pipeline"))
sys.path.insert(0, str(HERE))
import jacekllm  # noqa: E402
from source import EN, TARGETS  # noqa: E402

ui = json.loads((APP / "content/ui.json").read_text())
out_dir = HERE / "translations"
out_dir.mkdir(exist_ok=True)
jobs = []
for key, (name, lang) in TARGETS.items():
    if (sys.argv[1:] and key not in sys.argv[1:]) or (out_dir / f"{key}.json").exists():
        continue
    src = dict(EN, how5=EN["how5"].replace("{goodnight}", ui[lang]["goodnight"]))
    prompt = (
        f"Translate the values of this JSON from English into {name}. It is the App Store listing of a calm read-aloud "
        "bedtime story app for parents of children aged 2-6. Natural, simple, warm, correct grammar; no marketing hype, "
        "add nothing and drop nothing. Keep the keys, keep the | in the c1..c6 captions (they must stay very short, "
        "at most 22 characters per line), keep Bob, Edyta, Pastelki, pastelki.club, github.com/tobob/bajki unchanged. "
        "Never use a long dash. Headings (keys ending in Title) in capitals if the language has them. "
        f"Use exactly \"{ui[lang]['goodnight']}\" for the goodnight page. Reply with JSON only.\n"
        + json.dumps(src, ensure_ascii=False, indent=1)
    )
    jobs.append({"id": key, "prompt": prompt, "json": True, "num_ctx": 8192, "num_predict": 4096})
for job in jobs:  # one lease per language: voices can cut in between
    res = jacekllm.batch([job], "bajki-store", wait_s=600)
    data = res and jacekllm.json_in(res[job["id"]].get("text") or "")
    if not data or set(EN) - set(data):
        print(job["id"], "FAILED", res and res[job["id"]].get("error"), data and set(EN) ^ set(data), flush=True)
        continue
    (out_dir / f"{job['id']}.json").write_text(json.dumps({k: data[k] for k in EN}, ensure_ascii=False, indent=1) + "\n")
    print(job["id"], "ok", flush=True)
