# 0084. A server for assistants

"Include detailed MCP tools and resources and headless Blender capabilities." Until now whoever worked on the game with Claude wrote a fresh script for every look at it, and every model went through a chain of tools that kept the paths of one machine.

## What was made

`mcp/` is a server for the Model Context Protocol over standard input and output: 31 tools, 109 listed resources with six patterns, and five prompts. `mcp/README.md` lists them. Four groups:

- **The project and its country** are read straight from the game's own modules. A list of weapons or a map of a seed is always what the game would use, because it is the game's code that gives it.
- **The running game** is the real page in a browser without a window, kept open between calls. Steps (walk there, hold the sun at six, let ten years pass) are typed; there is no tool that runs free code in the page.
- **Simulations** of villages and seas, in processes of their own.
- **Models**, in Blender without a window.

## Models

A model is a list of parts: ten shapes, twenty-one paints worked out by noise, and eleven ready recipes of traditional objects. Each job starts Blender anew from an empty file, which costs half a second and means that nothing is left over from the job before.

Baking writes each input of the surface as if it were light, because Blender's own bake of colour leaves metal black. What shines is now told to `tools/props/bake.py` by a picture of its own (`emit=1`) where before it was guessed from colour.

Drafts are never in the game's folders. The server's small web server lays them over the game's files, so a model can stand in the world and be looked at before `model_install` writes anything.

## Kept apart

Files are read only inside the project, the work folder and folders named by whoever set it up. Programs are started without a shell. `blender_python` runs any code it is given, so it does not exist unless `KAWABE_MCP_PYTHON=1` is set. A model the game already uses is replaced only when that is said.

## Checked

`mcp/test.mjs` goes through every tool but `project_test` as a client would, with what should be refused as well as what should work. Putting a model in and taking it out again leaves the game's files the same to the byte. Not tried on Windows or a Mac, nor with an installed Blender in place of the package, nor with a graphics card.
