# 0091. What am I looking at?

A button with an eye beside the small map (or P). It answers the question, and then any other about the place.

- **First the facts.** `js/eyes.js` gathers what is in view from the world itself: people by name, foes with what they are weak to, animals, buildings and who lives in them, trees by kind, places near and far, what is within reach, the hour, the weather, the country. Each is weighed by how near it is and how near the middle of the screen.
- **Then Claude**, where the page may ask: the list, and a small picture of the screen where pictures are allowed. It may look closer, find the nearest of some kind of place, set a mark, ask about a companion, whistle for the horse, or do what is within reach, when asked to. The list is right where picture and list disagree.
- **Without Claude** the same list answers in plain sentences.

Hidden places are never given away.
