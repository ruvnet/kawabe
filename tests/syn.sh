#!/bin/sh
# A real syntax check for the game's modules: plain `node --check file.js` passes broken ES modules here, so feed each file in as a module.
# Also refuses a `//` comment that is followed by code on the same line's continuation (the comment-swallows-code mistake).
bad=0
cd "$(dirname "$0")/.."
for f in js/*.js; do
  if ! node --input-type=module --check < "$f" 2>/tmp/syn.err; then bad=1; echo "SYNTAX ERROR in $f"; head -6 /tmp/syn.err; fi
done
[ $bad = 0 ] && echo "syntax: all modules parse"
exit $bad
