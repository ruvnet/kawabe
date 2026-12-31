# 0049. Windows and Linux graphics

Date: 2026-12-29

## Context
The game asked for the fast graphics chip once and, if anything refused, stopped with advice to try another browser. Windows and Linux differ from the Mac and the phones it was tuned on: Chrome on Windows gives a page the same chip the browser itself uses, whatever is asked for; WebGPU on Linux is on only for some chips, drivers and browsers; drivers reset.

## Decision
- One way in (`openGpu`, js/chip.js): the fast chip first, then any chip; if a device is refused with the frame clock's extra, a new adapter and a device without it. Windows Chrome is not asked for the fast chip.
- A browser drawing with the processor is told so, once, with what to change on that system.
- The failure card gives advice for the system it is on.
- On a computer the first picture starts larger on an NVIDIA chip and smaller on an Intel one; the frame clock corrects it within seconds.
- A lost driver saves the valley and starts the game again, once in three minutes.

## Not done
- No compatibility-mode (OpenGL ES) fallback: the renderer uses 4× multisampling, sample masks and storage in ways that mode limits, and Chrome does not yet offer it on desktop.
- D3D11-only machines get the advice and no picture.

## Checked
The choices are tested without a browser (chipunit) and in headless Chrome with a faked system and a chip that is not there. Nothing here has been run on a real Windows or Linux graphics chip.
