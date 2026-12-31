# 0051. A portrait: selfie or photograph of the character

Date: 2026-12-29

## Decision
- The look page takes a selfie or a chosen picture (the device's own camera or file picker), or photographs the character. It is cut to 192 × 192 and shown beside the health.
- It is kept in this browser only (`kawabe-portrait`), is not part of the save or any snapshot, and is sent nowhere.
- A real person's picture is never made into the figure's face: this is a public game and the lifelike kit is for invented faces.

## Checked
faceplay in headless Chrome at phone size. The camera itself has not been tried on a real phone.
