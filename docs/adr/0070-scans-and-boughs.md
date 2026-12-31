# 0070. Scanned ground, scanned bark, and trees grown elsewhere

Four projects were suggested for surfaces, trees and natural things. Each was fetched and read.

| Project | Licence | Used |
|---|---|---|
| [Poly Haven](https://polyhaven.com) | assets CC0 (the Blender add-on that was linked is GPL-3 and is not used) | Seven surfaces and the bark |
| [EZ-Tree](https://github.com/dgreenheck/ez-tree) | MIT | Nine trees |
| [Material Maker](https://github.com/RodZill4/material-maker) | MIT | Not used |
| [Infinigen](https://github.com/princeton-vl/infinigen) | BSD-3 | Three corals (0069) |

## Surfaces

Grass, forest floor, earth, rock, pebbles, thatch and stone are Poly Haven scans now (`tools/tex/scans.py`). The pictures before them were good to look at, but their heights were guessed from how light each spot was, so the ground rose wherever it was pale. These come with heights that were measured. The parallax, the raised ground at Ultra and the shade in the hollows all read that height, so leaves lie on one another and cliffs have faces. The download is the same size to within 20 kB. Bark is a scan of a Japanese cedar laid over the grain the graphics chip makes for itself. Dead leaves no longer lie on steep banks, where they were drawn out into streaks.

## Trees

Oak, zelkova and aspen stand among the maples, birches and ginkgos of ordinary woods. EZ-Tree grew them once (`tools/ez/grow.mjs`), and what is kept is the line of each bough and the place of each leaf, 159 kB for nine trees. `js/flora.js` builds them from that with the game's own leaves, so they have three levels of detail, bend in the wind, and turn with the seasons. EZ-Tree itself needs three.js and makes one mesh per tree; it is not in the game.

Trees already standing were not moved. Some have changed kind.

## Material Maker

It is an editor in Godot. Its results are pictures, and scans do those better here; its method, a graph of small noise functions run on the graphics chip, is what `js/grain.js` and Matsynth already do inside the game.
