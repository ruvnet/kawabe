# 0060 Clouds with a shape, fog that lies on the land, and mountains worth looking at

## Status

Accepted.

## What was wanted

Volumetric clouds and fog. A softer glow in the water at night. A better view of the mountains far off.

## Decision

**Clouds.** The high deck has flat dark bases and rounded bright crowns, shades itself, and its outline wanders as it rises so the flanks are not straight walls (`js/atmos.js`).

**Fog.** On the higher levels it is marched: patches that lie on the ground and water, thickest at dawn, evening and in fog weather, and thin round the wayfarer. In the mountains a sea of cloud fills the valleys below the summits. Lower levels lay a simpler drifting fog on the surfaces it covers (`js/gfx.js`).

**Great peaks.** A finer mesh with jagged crests (`js/heights.js`). Gullies, level beds, woods below a ragged tree line and snow broken by ribs of rock are worked out per pixel, in the mountains' own coordinates so the stone travels with them.

**Nearer mountains.** Seen from afar, slopes outside the valley get gullies, woods and streaked snow. The valley's own ground is left as it was.

**Air.** Haze thins with height, so feet are misty and summits clear. The tilt-shift blur no longer softens what lies far off.

**Water glow.** About half as bright.

## Measured

In the cloud test machine's software renderer, a picture filled with mountains takes about 14% longer to draw than before the mountain work. The cost of the marched fog and clouds was not measured, nor was anything on a phone.
