#!/bin/sh
# Every head of hair again, from the folder that holds the sculptures (*.glb) and their strands (*.json, made by conv.mts with mesh-2-hair).   all.sh <folder>
cd "$1" || exit 1; R=$(dirname "$0"); case $R in /*) ;; *) R=$OLDPWD/$R;; esac; G=$R/../..
for n in hime:hair tail:hair mane:all curly:hair crop:all elder:all; do m=${n%:*}; python3 "$R/bake.py" "$G" $m.json $m ${n#*:} > l_$m.txt 2>&1 & done; wait; cat l_*.txt | grep -i "error\|KB$"; python3 "$R/map.py" "$G" .
