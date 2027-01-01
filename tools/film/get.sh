#!/bin/sh
# Fetches the film's clips from Higgsfield and lays out the working folders beside the scripts.  get.sh /path/to/work
W=${1:?work folder}; T=$(cd "$(dirname "$0")/.." && pwd); mkdir -p $W/ident/tt $W/film1 $W/film2 $W/film3 $W/film4
while read n f; do [ -s $W/$n.mp4 ] || curl -sfo $W/$n.mp4 https://d8j0ntlcm91z4.cloudfront.net/user_3GDuyXYonv4HwCfxhliYVuld4UB/$f.mp4 || echo missing $n; done < $T/film/clips.txt
[ -s $W/song.wav ] || ffmpeg -v error -y -i $T/../audio/opening.mp3 -ar 48000 $W/song.wav
[ -s $W/day.wav ] || ffmpeg -v error -y -i $T/../audio/country.mp3 -ar 48000 $W/day.wav; [ -s $W/night.wav ] || ffmpeg -v error -y -i $T/../audio/night.mp3 -ar 48000 $W/night.wav; [ -s $W/bard.wav ] || ffmpeg -v error -y -i $T/film/the-wandering-bard.mp3 -ar 48000 $W/bard.wav; cp $T/film/music.py $T/film/paint.py $W/
for d in ident film1 film2 film3; do for p in $T/$d/*.py; do [ -e $p ] && sed "s#/mnt/user-data/uploads/The_mountains_of_Japan.wav#$W/song.wav#" $p > $W/$d/$(basename $p); done; done
python3 - $T/../ui/film $W <<'P'
import sys; from fontTools.ttLib import TTFont
for f in ('film-brush','film-mincho','film-caps','film-italic'):
    t=TTFont(f'{sys.argv[1]}/{f}.woff2'); t.flavor=None
    for d in ('ident','film1'): t.save(f'{sys.argv[2]}/{d}/{f}.ttf')
P
cd $W/film1; [ -s mincho.ttf ] || { mkdir -p f; cd f; npm pack @fontsource/shippori-mincho@6.0.1 >/dev/null 2>&1; tar xzf fontsource-*.tgz; python3 -c "
from fontTools.ttLib import TTFont
t=TTFont('package/files/shippori-mincho-japanese-500-normal.woff2'); t.flavor=None; t.save('../mincho.ttf')"; }
