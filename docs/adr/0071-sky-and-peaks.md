# 0071. Evening and morning light, the high clouds, and the great peaks

Five more projects were suggested, three for light and two for paint.

| Project | Licence | Used |
|---|---|---|
| [Three Geospatial](https://github.com/takram-design-engineering/three-geospatial) | MIT | No code. It led to the published methods below |
| [Filament](https://github.com/google/filament) | Apache-2.0 | No code. A renderer of its own; the game already has its kinds of surface |
| [MoonRay](https://github.com/OpenMoonRay/openmoonray) | Apache-2.0 | No code. Made for film frames on farms of computers, not for sixty a second |
| [ArmorPaint](https://github.com/armory3d/armortools) | zlib | Not used. A program for painting by hand |
| [Dream Textures](https://github.com/carson-katri/dream-textures) | GPL-3.0 | Not used. Generated pictures have no measured height; the scans of 0070 do |

## What was wrong

A low sun bleached everything near it to white. As soon as the sun was down the sky's table was worked out from where the moon stood, so an evening went from cream to flat grey in a few minutes. Clouds took the land's light. The snow of the great peaks was a white sheet with holes cut in it, and trees across the water were pale diamonds.

## What was done

- **The sky's table** (`js/atmos.js`) knows the light that bounces more than once (Hillaire, 2020), worked out once by `tools/sky/air.py` and kept as 64 numbers. The true sun is used by day and by night. Below the horizon it sinks at two fifths of its pace, so an afterglow lasts about an hour of the game's time. The eye opens as the light overhead fails (`js/sun.js`).
- **Clouds** have a sun of their own, redder and later than the land's. When it is down its light comes from a little below. Light that goes from drop to drop is reckoned as three generations (Wrenninge). A veil of ice lies very far up. The lower settings have lit clouds too.
- **Bright light keeps its hue.** It is taken down by its strength as a whole more than colour by colour.
- **The great peaks:** flutes in the snow, shade in its hollows, and stone that shows through where the wind has scoured it.
- **Far trees** have trunks and rounded crowns, and turn with the seasons.

## Cost

Whole frames on a software renderer, old against new, 760 by 500, one run each: heights at Ultra 4242 and 4867 ms, by the sea 8748 and 9022; at Medium 3276 and 3301, 5964 and 6830. Runs differ by a tenth among themselves. Far trees were made lighter on phones after that. No graphics card has been measured yet.
