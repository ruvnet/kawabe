#!/bin/sh
# Joins the finished scenes and the sound, and makes the light copy for phones.  join.sh /path/to/work
set -e; cd $1; printf "file ident/1.mp4\nfile ident/2.mp4\nfile ident/3.mp4\nfile film1/s1.mp4\nfile film2/s2.mp4\nfile film3/s3.mp4\n" > l.txt
ffmpeg -v error -y -f f32le -ar 48000 -ac 2 -i film.f32 -af "alimiter=limit=0.89:level=0" -ar 48000 film.wav
ffmpeg -v error -y -f concat -i l.txt -i film.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart k.tmp.mp4 && mv k.tmp.mp4 kawabe-film.mp4
ffmpeg -v error -y -i kawabe-film.mp4 -vf scale=1920:-2:flags=lanczos -c:v libx264 -preset slow -crf 21 -maxrate 11M -bufsize 16M -pix_fmt yuv420p -c:a copy -movflags +faststart p.tmp.mp4 && mv p.tmp.mp4 kawabe-film-phone.mp4
