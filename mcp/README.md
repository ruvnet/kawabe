# Kawabe's MCP server

Lets Claude, or any other MCP client, work on the game itself: read it, play it, test and measure it, live its villages and seas, and make models for it in Blender without a window.

## Set up

Needs Node 20 or later and Chrome.

```sh
cd mcp
npm install
npm run setup      # Blender as a Python package, about 500 MB. Only the model tools need it
```

To use a Blender you already have: `npm run setup -- --own-blender`, and set `KAWABE_BLENDER` to the program.

**Claude Code** finds the server by itself when it is opened in this project (`.mcp.json`) and asks once whether it may use it.

**Claude desktop app**: Settings, Developer, Edit Config:

```json
{ "mcpServers": { "kawabe": { "command": "node", "args": ["/full/path/to/kawabe/mcp/server.mjs"] } } }
```

## Tools

| Group | Tools |
|---|---|
| The project | `project_overview`, `project_module`, `project_search`, `project_catalogue`, `project_check`, `project_test` |
| The endless country, worked out from its seed | `world_at`, `world_places`, `world_map` |
| The running game | `game_start`, `game_state`, `game_act`, `game_look`, `game_measure`, `game_stop` |
| Without pictures | `simulate_village`, `simulate_sea` |
| Models | `blender_info`, `model_list`, `model_recipe`, `model_build`, `model_import`, `model_inspect`, `model_render`, `model_bake`, `model_slim`, `model_rig`, `model_animate`, `model_export`, `model_to_game`, `model_install` |
| Only when switched on | `blender_python` |

Long ones report how far they are and can be called off. Errors come back as words that say what to do next.

## Resources

`kawabe://guide` (this page), `readme`, `overview`, `records` and `records/{number}` (the design records), `modules` and `modules/{name}`, `catalogue/{kind}`, `kit`, `licences`, `blender`, `models`, `models/{name}/picture`, `models/{name}/parts`, `world/{seed}/map`, `game/state`, `game/view`. Record numbers, module names and lists complete as you type.

## Prompts

`make_a_model`, `find_a_bug`, `tune_speed`, `explore_a_world`, `write_a_record`.

## From an idea to a thing in the game

```
model_build    { "name": "torii", "recipe": "torii", "measures": { "height": 5 } }
model_render   { "name": "torii", "views": ["corner", "front", "right", "back"] }
model_bake     { "name": "torii", "sheet": 1024 }
model_to_game  { "name": "torii" }
game_start     { "level": 2 }
game_act       { "steps": [{ "do": "hour", "hour": 17.5 }, { "do": "show_model", "name": "torii" }] }
game_look      { "distance": 12, "pitch": 12 }
model_install  { "name": "torii" }
```

Until the last line nothing of the game is changed: drafts live in `mcp/work/` and are laid over the game's files by the server's own small web server.

A model is a list of parts. This is a whole one:

```json
{ "name": "stool", "parts": [
  { "shape": "cylinder", "size": [0.4, 0.05, 0.4], "at": [0, 0.42, 0], "paint": "wood" },
  { "shape": "cylinder", "size": [0.05, 0.42, 0.05], "at": [0.13, 0.21, 0.13], "turn": [-6, 0, 6], "mirror": "xz", "paint": "dark-wood" } ] }
```

Shapes: box, cylinder, cone, ball, ring, lathe, slab, tube, roof, rock. Parts can be repeated, put in a ring, mirrored, bent, tapered, rounded and have holes cut in them. Paints are worked out by noise, so they carry no licence; `blender_info` lists them.

## Settings

| Variable | What it does |
|---|---|
| `CHROME` | Where Chrome is |
| `KAWABE_GPU` | `hardware` or `software`. By default the graphics card is used where there is one |
| `KAWABE_WINDOW=1` | Shows the browser's window |
| `KAWABE_BLENDER` | A Blender program, or a Python that has `bpy` |
| `KAWABE_PYTHON` | A Python with numpy, scipy, pillow, xatlas and fast-simplification |
| `KAWABE_MCP_WORK` | Another place for drafts |
| `KAWABE_MCP_FILES` | More folders from which models may be imported |
| `KAWABE_MCP_PYTHON=1` | Switches on `blender_python`, which can run any code. Leave it off unless you need it |

## What it may touch

It reads only the project, its own work folder and folders you name. It writes only to `mcp/work/` and `tests/out/`, except `model_install`, which changes `props/`, `js/propdata.js` and `props/far.js`. Its web server answers only on this machine. Scripts inside `.blend` files are never run.

## What it cannot do yet

- Rigged and animated models leave as `.glb` or `.fbx`. The game's moving figures have a format of their own (`docs/adr/0013-skeleton.md`), and there is no tool for that step.
- Without a graphics card a picture takes up to half a minute and times mean nothing. `game_measure` says so.

## Tests

`node test.mjs` goes through everything as a client would, in about six minutes without a graphics card. `quick`, `model` and `game` run a part of it.
