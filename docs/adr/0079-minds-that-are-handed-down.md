# 0079. Minds that are handed down

"What else can we do to push beyond sota?" The villagers had inherited blood: eight genes, and the eight drives of their harness (`js/agents.js`). What a life taught somebody died with them, apart from a share of their opinion of themselves.

## What is handed on now

`js/lineage.js`, with its plain data in `js/ways.js`.

- **A mind.** Everybody has a small network of their own (ruv-FANN, 8 in, 6 hidden, 6 out: 96 numbers and no more), taught by their own days: in this state, at this season, how well does each kind of work go for me? It bears on what they choose. A child starts with its parents' networks as they are on the day it is born, mixed neuron by neuron, with a little noise. What the parents had learned wrong is inherited too.
- **Ways.** 26 knacks (smoking fish, the hidden joint, willow-bark tea). Somebody hits upon one at work; it is shown from hand to hand and is never copied quite whole; nobody can hold more than seven. They help with food, cold, health, work, teaching and quarrels. When the last who knows one dies, it is gone, and the village says so.
- **Customs.** How one greets, buries, keeps luck; the day of the feast; the mark on the gate. They do nothing. They are there to drift.
- **Songs**, made about things that happened, worn down and mended as they are passed on.
- **Grudges.** When somebody dies, about half of what they felt for each person goes to their children. Between two houses it can become a feud, with a cause and a year, which ends in a wedding, over tea, when it has gone cold, or because somebody stands between them (0080).

## One year, in one place

The year used to be 90 lines inside `js/main.js`. It is now `js/year.js`, which knows nothing of pictures, so the game and the experiment live the same year. On the way a mistake from the very first version came out: the village's yearly upkeep had been worked out and never paid, because the line stood inside a comment. It is paid now.

## Does any of it matter? Fifty generations, with and without

`tools/generations` runs the game's own people, economy, law and wars without a page. Each seed starts every arm from the same four households and runs for fifty generations, 1,160 to 1,250 years. ruv-FANN is the real thing; RuVector and rvlite are replaced by plain search with the same answers; building ground never runs out, so what limits a village is the thirty-six houses the council will build.

Eight seeds for each arm, forty villages in a mild valley; twenty-four more where the winters are two and a half times as hard. All tables are in `tools/generations/results`.

| Mild valley, mean of 8 | All passed on | Nothing from parents | Nobody learns from anybody |
|---|---|---|---|
| How wrong children of 6 to 8 are about what work will bring | 0.034 | 0.073 | 0.073 |
| Mean age at death | 64.3 | 62.8 | 59.2 |
| Killed by cold, per 1,000 person-years | 3.5 | 3.8 | 5.4 |
| Knacks alive in the village | 13 | 17 | 15 |
| Knacks a grown person holds | 6.9 | 6.1 | 0.3 |
| Songs, legends | 26, 8 | 25, 13 | 4, 0 |
| People at the end | 173 | 175 | 175 |

- **A child born to what its parents learned starts half as wrong.** This is the clearest result, and it is the same in the hard valley.
- **Being taught by somebody is worth five years of life** and a third of the deaths from cold. That is the knacks at work: take the knacks away and keep the minds, and the five years go.
- **It hardly matters that it is the parents.** Neighbours and friends teach nearly as well (a year and a half less, which could be chance). Parents make a house good at a few things, so the village as a whole keeps fewer: 13 knacks instead of 17.
- **The inherited minds alone lengthen nobody's life.** Children choose better early, but by the time it could kill them they would have learned it anyway.
- **The number of people does not change**, in either valley. Housing sets it.
- **Villages did not drift further apart for being taught by parents.** Two villages differ in their customs by about 0.11 (0 alike, 1 nothing shared) in every arm. We had expected more. What differs is which knacks they have.

Songs, legends and feuds are in the table for completeness: without teaching they cannot exist, so those rows prove nothing.

## Cost

A few thousandths of a second a year for a village of ninety. Forty to sixty kilobytes in the save. Villages saved before this keep everything: their people turn out to have brought a knack and some customs from home.
