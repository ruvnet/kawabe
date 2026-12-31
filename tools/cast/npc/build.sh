#!/bin/sh
# build.sh name file tall skirt [light] [sat]: one Collection 02 villager from the pack's mobile model to game/cast/name.js
set -e; N=$1; F=$2; TALL=$3; SK=$4; LI=${5:-1.0}; SA=${6:-1.0}; O=/home/claude/w/npc/out
[ -n "$SKIP" ] || /home/claude/bl/venv/bin/python -I /home/claude/w/npc/prep.py -- "/home/claude/dl/motion/LOD1/$F.glb" $O/$N.glb $O/${N}_shot.png 2>&1 | grep "^mesh\|head points\|below the hips\|^Head \|stood\|skipped\|no custom\|rror" | grep -v "Draco\|MeshOpt" | cut -c1-260
[ -n "$SKIP" ] || python3 /home/claude/w/npc/shots.py $N
HEADZ=$(/home/claude/bl/venv/bin/python -I - "$O/$N.glb" <<'P' 2>/dev/null | tail -1
import sys, json, struct
b=open(sys.argv[-1],'rb').read(); n=struct.unpack_from('<I',b,12)[0]; j=json.loads(b[20:20+n])
# the head joint's height as a share of the model's height (the model stands 1.7 tall)
def world(i):
    par={c:k for k,nd in enumerate(j['nodes']) for c in nd.get('children',[])}; y=0.0
    while i is not None: y+=j['nodes'][i].get('translation',[0,0,0])[1]*1.0; i=par.get(i)
    return y
i=next(k for k,nd in enumerate(j['nodes']) if nd.get('name')=='Head'); print(round(world(i)/1.7-0.012,3))
P
)
echo "$N: kept whole above $HEADZ of the height"
cp $O/$N.glb /home/claude/dl/rig/$N.glb
cd /home/claude && LOCK_ABOVE=$HEADZ node game/tools/cast/slim.mjs /home/claude/dl/rig/$N.glb /home/claude/cast/$N 20000 2400 700 2>&1 | cut -c1-200
python3 game/tools/skeleton/body.py $N tall=$TALL tex=1024 turn=0 skirt=$SK light=$LI sat=$SA 2>&1 | cut -c1-260 | tail -3
node /home/claude/w/lod/lod.mjs 0.22 game/cast/$N.js 2>&1 | cut -c1-200 | tail -1
# its own first line, and how much sooner its lighter lists are used
python3 - "$N" <<'P'
import sys; n=sys.argv[1]; f=f'/home/claude/game/cast/{n}.js'; s=open(f).read(); i=s.index('\n'); WHO={'koharu':'Koharu the dancer','suzu':'Suzu the shrine attendant','chiyo':'Chiyo the tea merchant','isamu':'Isamu the samurai','ren':'Ren the monk','gen':'Gen the carpenter'}[n]
head=f"// {n}: {WHO}, from the player's Takenomori Collection 02 (the mobile level of the pack), cloth and paint baked into one skin, on the skeleton it came with (tools/skeleton, docs/adr/0038). mesh: gzip of 32-byte points, then four lists of 16-bit corners; skin: WebP"
assert s.count('"painted":2,')==1; s=head+s[i:].replace('"painted":2,','"painted":2,"heavy":1.5,'); open(f,'w').write(s); print(n,'header set')
P
