# 0073. The opening is the made film; the long flight stays in the menu

**Status:** accepted, 2026-12-31.

## Context

A 95 second film was made for the game with generated shots, cut to one song (`tools/film`). It was asked to be the opening, with a skip button.

## Decision

- The welcome card and the menu's "Opening film" play the new film. The film the game drew of itself (0058), with its credits, is one tap further in, as "The long flight, with credits",
  and that is where "Save it as a video" now lives, because that is the film it saves.
- Two cuts: 1920 × 822 for a wide screen, about 57 MB, and 810 × 1080 for a screen held upright, about 37 MB. The upright one is framed again shot by shot (`tools/film/tall.py`), not just cropped
  at the middle, and its captions are set again. Each is a fragmented MP4 in two whole files, as in 0058 (`tools/film/pack.sh`).
- Who has seen the old opening is offered the new one once.

## Consequences

- The shots are not recordings of the game. The look of the game is being brought towards them (0074).
- The new film carries no credits beyond the producer's card.
