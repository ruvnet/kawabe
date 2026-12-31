# 0050. Computer screens and game controllers

Date: 2026-12-29

## Context
On a computer the panels were the phone's: a narrow column in the middle of a wide screen. There was no controller support, and a computer began on Auto.

## Decision
- With a mouse or trackpad and at least 1000 × 600, every panel but the look panel takes the window and lays itself out across it (css/desk.css). The look panel stays at the side so the figure can be seen.
- A computer with nothing chosen begins at Ultra. The picture's size still follows the frame clock; a choice made before stands.
- USB and Bluetooth controllers with the standard layout (js/pad.js): sticks walk and look, buttons do what keys do, and the cross moves through panels. Rumble where the browser offers it. A full-screen button.

## Not done
The music lanes are not played from a controller. Buttons cannot be remapped.

## Checked
In headless Chrome with a made-up controller (padplay) and pictures at 1600 × 900 and 1100 × 640. No real controller has been tried.
