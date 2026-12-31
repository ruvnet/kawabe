# Matsynth (MapSynth), as carried in Kawabe

Two shader files from **Matsynth** by xirtus, <https://github.com/xirtus/Matsynth>
(the crate now calls itself `mapsynth`; it began as `foreplay-matsynth` in Foreplay).

- `tools.wgsl`: noise, grains and fades. sha256 `6f088818c41632ddc57c854205c258cfc30367838b9ca706875eac6868309f6f`
- `snow.wgsl`: snow and ice. sha256 `94ad0bf86e82b90c5c65d7389222a14dcc3a352730e01be512e9a5747b09fcc1`

Both are **unchanged** copies of `src/shaders/` at commit `8b407c5f54c63415d3c180255ff3d35b8b10f9b9`
(27 December 2026). They are licensed under the **Mozilla Public License 2.0**; the licence text
is in `LICENSE.txt` beside this file, and each file carries its own notice. The rest of Kawabe is not
under that licence.

How Kawabe uses them is in `js/matsynth.js` and `docs/adr/0041-matsynth-snow-fire-and-rain.md`:
the two files are fetched as text once the valley has been drawn, compiled by themselves, and run
by the graphics chip to grow two squares of snow and to work out what colour snow is. If that
fails anywhere, the game keeps its own snow.
