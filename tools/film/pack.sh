#!/bin/sh
# The film made small enough to stream, wide and tall, each a fragmented MP4 in two whole files (js/filmvideo.js joins them).   pack.sh /path/to/work   (after join.sh and tall.py)
set -e; W=$1; HERE=$(cd "$(dirname "$0")" && pwd); O="$HERE/../../video"; mkdir -p "$W/pack"; cd "$W/pack"
[ -s song.m4a ] || ffmpeg -v error -y -i "$W/kawabe-film.mp4" -vn -c:a aac -b:a 192k song.m4a
make() { # name source filter maxrate level
  ffmpeg -v error -y -i "$2" -vf "$3" -c:v libx264 -preset slow -crf 20 -maxrate "$4" -bufsize 8M -profile:v high -level "$5" -pix_fmt yuv420p -g 48 -keyint_min 48 -sc_threshold 0 -an $1.v.mp4
  ffmpeg -v error -y -i $1.v.mp4 -i song.m4a -map 0:v -map 1:a -c copy -movflags +frag_keyframe+empty_moov+default_base_moof $1.mp4; python3 -I "$HERE/halve.py" $1.mp4 "$O/film-$1"; }
make wide "$W/kawabe-film.mp4" scale=1920:822:flags=lanczos 4700k 4.0
make tall "$W/tall.mp4" null 3000k 3.2
ls -l "$O"
