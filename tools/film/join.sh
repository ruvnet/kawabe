#!/bin/sh
# Joins the finished shots and the sound, and makes the light copy for phones.  join.sh /path/to/work
set -e; cd $1; for f in ident/1 ident/2 ident/3 reel/valley reel/city reel/run reel/sea reel/fight reel/dance reel/ginger reel/leap reel/castle reel/street reel/last; do echo "file $f.mp4"; done > l.txt
ffmpeg -v error -y -f f32le -ar 48000 -ac 2 -i film.f32 -af "alimiter=limit=0.89:level=0" -ar 48000 film.wav
ffmpeg -v error -y -f concat -i l.txt -i film.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart k.tmp.mp4 && mv k.tmp.mp4 kawabe-film.mp4
ffmpeg -v error -y -i kawabe-film.mp4 -vf scale=1920:-2:flags=lanczos -c:v libx264 -preset slow -crf 22 -maxrate 9M -bufsize 14M -pix_fmt yuv420p -c:a copy -movflags +faststart p.tmp.mp4 && mv p.tmp.mp4 kawabe-film-phone.mp4
