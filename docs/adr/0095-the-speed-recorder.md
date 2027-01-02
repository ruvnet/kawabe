# 0095. The speed recorder

Every stage of this game has been tuned on a machine without a graphics chip, by comparing one picture with another. What a real phone does in five minutes of real play was never seen.

*Menu, Record speed*: for five minutes every frame is timed (js/recorder.js): how long since the last, how much of that was the game's own code and in which of five parts, and once a second where he was, what was going on, the graphics level and how much was drawn. A frame over 80 ms is a stall, and is kept with whatever heavy thing was made in it.

What it says is a comparison: seconds with a thing (the city, a fight, rain, a crowd, a cliff...) against seconds without it, where the difference is more than two and a half frames a second; the slowest places; the worst stalls; and whether the processor or the graphics chip holds it back. The full report is text to be copied and pasted.

It is written to the device every eight seconds, so a page that dies leaves the last moments behind, and the next visit says so. Nothing is sent anywhere.
