#!/bin/sh
# Brings Pulse Studio's instrument engine into the game: audio/pulse-voice.wasm is pulse.ruv.io/lab/voice.wasm.
# The game is built with one particular build of it. If Pulse has moved on, this stops and says so: the instruments here
# (js/pulse.js) are layers of that engine's voices, by number, and a changed engine has to be listened to before it goes in:
#   node tools/pulse/lab.mjs /tmp/pulse-out && python3 -I tools/pulse/see.py /tmp/pulse-out /tmp/pulse-out/sheet.png
# then FORCE=1 sh tools/pulse/fetch.sh, and set WANT below to the new sum.
set -eu
cd "$(dirname "$0")/../.."
WANT=63dcdfea35363be6d5c96451b9846153e49f4a1b29d28c54885a8ab083ec761d
TMP=$(mktemp)
curl -fsS -m 60 -o "$TMP" https://pulse.ruv.io/lab/voice.wasm
GOT=$(sha256sum "$TMP" | cut -c1-64)
if [ "$GOT" != "$WANT" ]; then
  echo "Pulse's engine is not the one this game was made with (it is now $GOT)."
  [ "${FORCE:-}" = 1 ] || { rm -f "$TMP"; exit 1; }
fi
cp "$TMP" audio/pulse-voice.wasm; rm -f "$TMP"
echo "audio/pulse-voice.wasm: $(wc -c < audio/pulse-voice.wasm) bytes, $GOT"
