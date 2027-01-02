# Kawabe

A riverside Japanese hamlet, and the endless country around it. Build a village that lives, trades and changes with the seasons; walk, ride, glide and fight your way through a seeded world that is made as you reach it.

Raw WebGPU, plain ES modules, no engine and no build step.

## Run it

WebGPU needs a secure page, and `localhost` counts as one. Serve this folder with any static server:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a browser with WebGPU. Opening `index.html` straight from disk will not work.

The parts of the game that ask Claude for new people, lands and dialogue only do so when the page runs as a Claude artifact. Anywhere else the game uses its own written material, and the villagers' own small voice (`voice/`), which runs on the player's machine.

## What is where

| Folder | What it holds |
|---|---|
| `js/` | The game. `main.js` starts it, `gfx.js` is the renderer, `quest.js` the adventure, `beyond.js` and `roam.js` the endless world |
| `voice/` | The villagers' own small language model, its engine and its licence |
| `cast/`, `tex/`, `ui/`, `audio/`, `video/` | Characters, surfaces, screens, sound, and the opening film |
| `vendor/` | ruvector, rvlite, ruv-fann, Darwin and Matsynth builds |
| `tools/` | Scripts that made the assets. They keep the paths of the machine they ran on |
| `tests/` | Browser tests |
| `mcp/` | An MCP server: Claude can play, test and measure the game and make models for it in Blender ([how](mcp/README.md)) |
| `desktop/windows/` | The Tauri shell and installer script |
| `docs/adr/` | Why things are built the way they are |

## Tests

```sh
cd tests && npm install
./syn.sh                                   # do all modules parse
LEVEL=0 ./ws.sh node run.mjs saga.mjs 1206 668
```

`run.mjs` starts Chrome from `/usr/bin/google-chrome`; set `CHROME` for another place. `LEVEL` is the graphics level, 0 to 3. Pictures land in `tests/out/`.

## Does inheritance matter?

`node tools/generations/run.mjs out.jsonl 1 10` lives ten villages through fifty generations with and without what parents hand down, and `node tools/generations/analyse.mjs out.jsonl` compares them. What came out is in `docs/adr/0079-minds-that-are-handed-down.md`.

## Windows build

From `desktop/windows/`, copy `index.html`, `audio`, `cast`, `css`, `js`, `tex`, `ui`, `vendor`, `voice` and `LICENSE-kit.txt` into `dist/`, then:

```sh
cd src-tauri && cargo build --release --target x86_64-pc-windows-gnu
```

Copy `kawabe.exe` and `WebView2Loader.dll` into `pack/` and run `makensis setup.nsi` there.

## Licences

- The open character kit is MIT, with parts under Apache 2.0: see `LICENSE-kit.txt`, `cast/kit-LICENSE.txt` and `cast/kit-NOTICE.txt`.
- Three corals were grown with Infinigen (BSD 3-Clause, `cast/sea-LICENSE.txt`) and nine trees with EZ-Tree (MIT, `cast/ez-LICENSE.txt`). Six heads of hair and the beards were drawn off sculptures of our own with mesh-2-hair (MIT, `cast/hair-LICENSE.txt`). Seven ground surfaces and the bark are Poly Haven scans (CC0).
- The sea is a port of NVIDIA WaveWorks (MIT, `docs/waveworks-LICENSE.txt`).
- The villagers' voice is Monad by PleIAs, trained further for this game (Apache 2.0, `voice/LICENSE.txt`).
- Vendored libraries: see the licence file in each folder under `vendor/` that has one.
- No licence has been chosen for the rest of the game yet.
