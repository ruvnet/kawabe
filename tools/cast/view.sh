#!/bin/bash
# view.sh in.npz out.png mode views ortho cx,cy,cz res
o=$(/home/claude/bl/venv/bin/python /home/claude/game/tools/cast/view.py "$@" 2>&1); l=$(echo "$o" | grep VIEWS) || { echo "$o" | tail -5; exit 1; }; set -- $2 $l
python3 -c "
from PIL import Image; n=$4; ims=[Image.open(f'/tmp/v_$3_{i}.png').convert('RGB') for i in range(n)]; w,h=ims[0].size; k=min(n,4); s=Image.new('RGB',(w*k,h*((n+k-1)//k)))
[s.paste(m,(i%k*w,i//k*h)) for i,m in enumerate(ims)]; s.save('$1')"; rm -f /tmp/v_$3_*
