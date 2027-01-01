#!/bin/sh
# Every model of the city, from the .glb files Higgsfield made (kept out of this repository for their size) to what the game loads:  sh all.sh <folder of glb> <work> [names...]
G=$1; O=$2; shift 2; cd "$(dirname "$0")"; mkdir -p $O; one() { n=$1; shift; case " $WANT " in *" $n "*|"  ") python3 bake.py $O $n "$G/$n.glb" "$@";; esac; }; WANT="$*"
one keep   -x 20000:2048,8500:1024,1100:512 bands=.263:.43:.59:.745~.016
one gate   +x 18000:2048,7000:1024,900:512 pale=.8
one pagoda +z 20000:2048,9500:1024,2000:512 glow=0
one inn    +x 28000:2048,8000:1024,900:512 front=1.5 pale=.9 hi=.40 zones=.12:.88:.60:.70,.12:.88:.35:.46,.12:.88:.09:.19
one shop   +x 24000:2048,4800:1024,600:512 front=1.9 hi=.36 zones=.26:.75:.49:.65,.12:.475:.07:.33,.51:.75:.07:.19
one store  +x 24000:2048,4800:1024,600:512 front=1.8 hi=.40 zones=.2:.84:.46:.62,.19:.79:.02:.265
one diner  +x 25000:2048,5500:1024,600:512 front=1.8 red=1 hi=.42 zones=.25:.77:.51:.68,.295:.71:.01:.2
one tea    +x 24000:2048,4800:1024,600:512 front=1.7 hi=.45 zones=.18:.80:.12:.42
one turret +x 12000:1024,5000:512,600:256 bands=.296~.045:.6~.045 tint=1.5
one stall  +x 14000:1024,6500:512,1500:256 pale=1 paper=.86 hi=.72 sat=.3
one cart   +z 12000:1024,5500:512,1200:256 glow=0
one toro   +z 6000:1024,2000:512,260:256 hi=.5
one boat   +z 9000:1024,4500:512,1200:256 pale=1 paper=.84 hi=.7
one drum   +x 14000:1024,7000:512,1800:256 pale=1 paper=.84 hi=.7
node index.mjs $O
