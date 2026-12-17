#!/usr/bin/env bash
# Bob the pheasant's intro voice (pl, en): the lines of src/intro/script.ts → assets/voice/bob/<lang>/<step>.m4a
# + src/intro/voice.ts. Same pipeline as Kolorowanki's Edyta (tools/voice there), Bob's voice from the Pastelki
# persona sheet (personas/personas.json `bob`): Chatterbox Multilingual (MIT) cloning the `darkman` reference
# (Piper pl_PL darkman, CC0), exaggeration 0.75, cfg 0.4, no voice effect.
#
#   tools/voice/build.sh             # renders on the GPU machine (ssh $GPU_HOST, default jacek), copies the clips back
#   KEYS=hello,bye LANGS=pl SEED=20000 TAKES=6 tools/voice/build.sh
#                                    # only those lines get new takes (other seeds); unchanged lines keep their clips.
#                                    # Every step is incremental: a line is rendered, trimmed and finished again only
#                                    # when its files on the GPU host are gone, so delete the old ones first (FRESH=
#                                    # "pl-night en-bye" does that for you).
#
# Steps on the GPU host (~/pastelki-voice: venv with Chatterbox, Whisper, the fx deps; env.sh):
#   1. lines.ts (here)      the lines as JSON, the bubble text = the spoken text
#   2. render_chatterbox    TAKES takes per line (other seeds)
#   3. trim_check           Whisper: the best take, cut at the end of speech (no breath or mumble after the words)
#   4. finish               natural chain, natural pace (only a take > 15 % too fast is slowed), −20 LUFS, AAC 64k
#   5. trim_check --verify  Whisper + the ending check on the final clips (exit 1 if any clip is flagged)
# GPU etiquette (pastelki docs/CHANNEL.md): the job queues with gpu_lease.py (prio 20, like the reels) and runs
# under gpu_capped.py 0.29, so Bob's training jobs keep their share. Work files: ~/pastelki-voice/bajki/work.
set -euo pipefail
cd "$(dirname "$0")/../.."
GPU_HOST=${GPU_HOST:-jacek}
TAKES=${TAKES:-4}
CB_ARGS=${CB_ARGS:---exaggeration 0.75 --cfg-weight 0.4 --temperature 0.8}
R=pastelki-voice/bajki
SEED=${SEED:-1000}
KEYS=${KEYS:-}
FRESH=${FRESH:-}
npx tsx tools/voice/lines.ts > tools/.out/bob-lines.json
ssh "$GPU_HOST" "mkdir -p ~/$R/tools/voice ~/$R/work ~/$R/assets/voice/bob ~/$R/src/intro"
scp -q tools/voice/*.py "$GPU_HOST:$R/tools/voice/"
scp -q tools/.out/bob-lines.json "$GPU_HOST:$R/work/lines.json"
for c in $FRESH; do
  ssh "$GPU_HOST" "cd ~/$R && rm -f work/raw/$c.wav work/raw/$c.t*.wav work/trimmed/$c.wav assets/voice/bob/${c%%-*}/${c#*-}.m4a"
done
ssh "$GPU_HOST" "bash -s" <<REMOTE
set -euo pipefail
source ~/pastelki-voice/env.sh
cd ~/$R
REF=~/pastelki-voice/reels/refs/darkman.wav
export PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True
# the GPU steps go in a script file: the lease must not carry "gpu_capped.py" in its own command line (it looks for
# running gpu_capped.py processes to see old-protocol jobs, and would wait for itself)
cat > work/gpu.sh <<GPU
set -e
nice -n 15 \$PY ../gpu_capped.py 0.29 tools/voice/render_chatterbox.py work/lines.json work/raw ${LANGS:-pl,en} --takes $TAKES --seed $SEED ${KEYS:+--keys $KEYS} $CB_ARGS --ref \$REF > work/render.log 2>&1
nice -n 15 \$PY ../gpu_capped.py 0.29 tools/voice/trim_check.py work/lines.json work/raw work/trimmed > work/trim.log 2>&1
GPU
python3 ~/pastelki-voice/bin/gpu_lease.py run --name bajki-bob --prio 20 --wait-s 7200 -- bash work/gpu.sh
OMP_NUM_THREADS=4 nice -n 15 \$PY tools/voice/finish.py work/lines.json work/trimmed work/raw > work/finish.log 2>&1
nice -n 15 \$PY tools/voice/trim_check.py work/lines.json --verify assets/voice/bob > work/verify.log 2>&1 || echo "VERIFY FLAGGED (see work/verify.log)"
tail -5 work/finish.log
REMOTE
rm -rf assets/voice/bob && mkdir -p assets/voice
scp -qr "$GPU_HOST:$R/assets/voice/bob" assets/voice/
scp -q "$GPU_HOST:$R/src/intro/voice.ts" src/intro/voice.ts
ssh "$GPU_HOST" "cat ~/$R/work/verify.log | tail -15"
echo "clips: $(find assets/voice/bob -name '*.m4a' | wc -l | tr -d ' ') → assets/voice/bob, module src/intro/voice.ts"
