# 0001. Raw WebGPU, no engine

Status: accepted, 27 December 2026

## Context

The game is one page of plain JavaScript modules, opened mostly on phones. The renderer has to stay small, start fast and be ours to change.

## Decision

Keep the hand-written WebGPU renderer (js/gfx.js) and give it a fixed frame graph with four levels (Low, Medium, High, Ultra). WGSL lives beside the JavaScript that drives it. Only core WebGPU is needed: no subgroups, no bindless, no hardware ray tracing.

## What else was weighed

three.js would have brought ready-made passes and about a megabyte of code we do not use. Subgroups were left out because Safari does not have them. Hardware ray tracing was left out because the web has no standard for it: what is called ray-traced here walks rays over the drawn picture.

## Consequences

Every effect is written, tested and tuned here. The timestamp-query feature is used for measuring when a browser has it, and nothing depends on it.

Code: js/gfx.js

Sources: caniuse.com/wf-webgpu-subgroups; w3.org/groups/cg/gpu/activity/2026
