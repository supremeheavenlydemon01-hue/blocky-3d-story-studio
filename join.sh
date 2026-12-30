#!/usr/bin/env bash
# joins out/chunks/*.mp4 and adds the sound. usage: bash join.sh <from second> <to second>
set -euo pipefail
FROM=${1:-0}; TO=${2:-70}
for f in out/chunks/c_*.mp4; do echo "file '$(basename "$f")'"; done > out/chunks/list.txt
ffmpeg -v error -y -f concat -i out/chunks/list.txt -c copy out/picture.mp4
node sound_james.mjs sound_james.json out/sound.wav
SOUND=out/sound_no-song.wav
if ls music/*.{mp3,wav,m4a} >/dev/null 2>&1; then SOUND=out/sound.wav; fi
ffmpeg -v error -y -i "$SOUND" -ss "$FROM" -t "$((TO-FROM))" out/cut.wav
rm -f out/james_reel.mp4
node finish.mjs out/picture.mp4 out/cut.wav out/james_reel.mp4
