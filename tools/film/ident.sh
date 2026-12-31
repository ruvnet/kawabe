#!/bin/sh
# The studio intro: title, last shot, three encoded files and the sound.  ident.sh /path/to/work
set -e; cd $1/ident; python3 title.py 2520 1080 24 5.1 tt; python3 pic.py
E="-c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -r 24 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -video_track_timescale 24000 -an"; S="scale=2520:1080:flags=lanczos,setsar=1,format=yuv420p"
ffmpeg -v error -y -i A.mp4 -vf "trim=end_frame=96,setpts=PTS-STARTPTS,$S,fade=in:0:14" $E 1.tmp.mp4 && mv 1.tmp.mp4 1.mp4
ffmpeg -v error -y -i B.mp4 -vf "trim=start_frame=22:end_frame=113,setpts=PTS-STARTPTS,$S" $E 2.tmp.mp4 && mv 2.tmp.mp4 2.mp4
ffmpeg -v error -y -i C.mp4 -i D2.mp4 -filter_complex "[0:v]trim=start_frame=4:end_frame=143,setpts=PTS-STARTPTS,$S,settb=1/24000,fps=24[a];[1:v]$S,settb=1/24000,fps=24[b];[a][b]xfade=transition=fade:duration=0.7083:offset=5.0833" $E 3.tmp.mp4 && mv 3.tmp.mp4 3.mp4
python3 sound.py >/dev/null; echo intro ready
