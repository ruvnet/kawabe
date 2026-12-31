# 0013. A real skeleton, and movement from a motion library

Status: accepted (2026-12-27). Replaces the 24-number hinge rig for every body of the cast.

## Context
The first rig was fitted by our own heuristics: one hinge a joint, bent by shares, posed from hand-keyed numbers. Shoulders, hips and hands looked wrong, and more keyframes would not have cured it. A first try at automatic rigging also failed, because the models were sent facing sideways and the bones were fitted to the wrong places.

## Decision
* **Rig.** Models are turned to face +z, stood on the ground in a T-pose, and rigged by Higgsfield. `tools/skeleton/body.py` takes the weights, puts everyone in one shared rest pose, adds finger joints, and packs 32 bytes a point.
* **Movement.** 33 clips from its library are stored as each joint's turn from the shared rest pose, so any body plays any clip (`tools/skeleton/clip.py`, 228 kB in all).
* **Skinning.** Centres of rotation (Le and Hodgins, 2016): blended quaternions about a precomputed centre for each point. Linear blending collapses at a bent elbow; dual quaternions bulge.
* **Run time** (`js/puppet.js`). Gait mixed by true ground speed, so feet do not slide; inertialised transitions; look, stoop, breath and lean added joint by joint; two-bone inverse kinematics for feet on the ground and for the second hand on a shaft; a spear thrust built from these, since the library has none.

## Consequences
* Measured in headless Chrome on the build machine: 10 microseconds a person near, 5 far. People past 45 m are posed every second frame, past 90 m every fourth.
* 832 bytes of uniforms a person.
* The game still asks for actions by name and a place from 0 to 1; `ACTS` maps those to clip frames so that blows land when the rules say they do.
