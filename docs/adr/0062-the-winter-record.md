# 0062 Depth: lakes, great landmarks and a long story that runs through them

## Status

Accepted.

## What was wanted

More depth to the story and the landscape.

## Decision

**Lakes.** Low ground beyond the valley may hold a tarn, one to a 300 m square at most, with an uneven shore (`js/beyond.js`).

**Great landmarks.** One may stand in each 420 m square: an ancient camphor, a great cherry, a red gate standing in a pool, spires of ice, a ring of standing stones or an arch of rock, chosen by the kind of country (`js/landmarks.js`). The ancient trees are built bough by bough with leaves of an ordinary size: a young tree scaled up had leaves a metre wide. Near one, the camera stands back and lowers so that the whole of it shows.

**The winter record.** A story in six parts (`js/saga.js`), kept by the stone beside any landmark and told in the order they are read, whichever is found first. It begins with the first stone or with the lord of a castle, leads the on-screen aim out in the country, and ends with a choice made before a lord. Progress is saved for each world seed.

**Beams and leaf clouds.** `limb()` and `leaves()` write points as given and ignore `push()`. Arches, roof ornaments and straw bales built inside `push()` were therefore drawn at the wrong place. `beam()` and `crown()` apply the current frame first.

## Measured

In the cloud test machine's software renderer at the middle setting, a frame beside the ancient camphor took 4.1 s with the landmark drawn and 3.7 s without, about the same as the valley's own village. These show proportion only, not speed on a real device.

## Effect on worlds already played

Lakes and the level ground under landmarks change the lie of the land beyond the valley for a seed already walked. The valley and saved progress are unchanged.

## Not done

The road to the Emperor, which the story's second ending points to, is not built.
