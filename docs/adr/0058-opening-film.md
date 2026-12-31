# 0058. The opening film: drawn by the game, watched as a recording

**Status:** accepted, 2026-12-30.

## Context

An opening film was asked for: a flight over the valley with the story, the credits and the song "The mountains of Japan" (3 min 38 s), shown at Ultra and saved as an MP4.
The machine the game is made on has no graphics chip. One Ultra frame at 1920 × 804 took about a minute there, so the 5,244 frames of the film would have taken days,
and a file that large would have had to travel with every visit to the page.

## Decision

The film is part of the game (`js/film.js`). Its shots, its sky and its lettering are data and a little code, so the game can draw it itself.

What plays as the welcome on a first visit, and again from the menu, is a recording: the two films the owner saved from the game with that drawing code, one tall
and one wide (changed later the same day; at first the welcome was drawn live). A screen held upright gets the tall one. `js/filmvideo.js` plays them.

- The 1080p files were about 250 MB each. They are coded again at 720p and about 2 Mbit/s (sound copied unchanged), about 60 MB each, each as a fragmented MP4 in
  two parts so that every file stays under the publishing limit. Where the browser has a MediaSource they are poured in as they arrive and start at once;
  where it has none, both parts are fetched first. Picture and sound are made to start together at 0, or a streaming player can stick at the first frame.
- Drawing it live is kept as the stand-in where the video will not play, and is still what "Save it as a video" uses.
- A recording shows the village as it was when it was saved, not the player's own.
- "Save it as a video" (`js/filmsave.js`, `js/mp4.js`) draws every frame at the size chosen (4K, 1440p or 1080p, 24 a second), codes it with the browser's own H.264 coder,
  lays the song beside it unchanged and writes the MP4 itself. It takes as long as it takes. A computer is the place for it.
- While either runs the game stands still and nothing is saved. What the film moves (the wayfarer, the camera, the sky, enemies and dropped things) is put back.
- The dancer, the messenger and the ginger grower settle somewhere new in every game, so their shots are framed on wherever they are, from a side with nothing in the way.
- The houses that go up in one shot are drawn only for the film.
- The white shelf among the peaks is left out: from so far off it looks like a rock hanging in the sky.
- The video comes in two shapes, chosen on the save card. Desktop is 16:9 with a 2.39:1 picture. Mobile is 9:16, filled, framed and lettered as the film
  plays on a phone held upright (the lens opens so that the shot's subject stays in, and the credits sit on three lines).

## Consequences

- Every game's film is a little different: its own village, its own places for people.
- The song is there twice, 5 MB each: an MP3 to play (a public link serves it to everybody) and an AAC that goes into the saved file as it is
  (served only to the page's own people, who are the ones who can save). The four lettering fonts (`ui/film`, SIL OFL, cut down to the glyphs used) a few tens of KB. They are fetched when the film is asked for.
- A browser without a video coder says so instead of making a file.
- A change to the valley can spoil a shot's framing. The shots are checked by drawing stills.
