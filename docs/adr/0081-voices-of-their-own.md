# 0081. Voices of their own

Villagers spoke written lines, or Claude spoke for them where the page is allowed to ask it. Now they can also speak with nobody asked: a language model small enough to ship inside the game runs on the player's own machine.

## The model

Monad, by PleIAs (Apache-2.0): 56.7 million numbers, 64 thin layers. It was made for short questions with the source in hand, which is this job. As it comes it is no villager; it was trained further on 48,000 (1,400 steps of six on two processor cores) lessons written for this game (`tools/voice/make.mjs`): a sheet about a person, something said to them, and an answer that says only what the sheet allows, or that they do not know. No words from any book, player or other model are in them.

## It knows nobody

Before each answer the model is given one sheet (`js/voicesheet.js`): name, age, temper, feeling, how they stand with the wayfarer, and about six facts. The facts are picked from everything that person carries (kin, knacks, songs, feuds, tales as they have them) by what the question is after, by the names in it, and by likeness of wording in a small RuVector store made for that person. Change the store, and the same model is somebody else. The sheet is made by the same lines of code in the game and in the training, because a small model answers well only what it has been asked in just that way.

## The engine

Packed into four bits a number with one scale for 32, the model is 32 MB (the packing moves each number by 8 % on average). It is run by `voice/engine.wasm`, 20 KB of our own C (`tools/voice/engine.c`): 128-bit SIMD on the processor, in a worker. We had meant to use the graphics card, and did not: the model is small enough that the processor is as quick, and the game needs the card. On a test machine with two slow cores an answer takes 0.5 to 1 second, from the first word of the sheet to the last of the answer. Phones and ordinary computers have not been measured. Where a page may not have a worker it runs on the page, five thousandths of a second at a time.

## Not to be trusted on its own

The answer is read before it counts. A name or a year that is not on the sheet, or a word with no place in this world, and the plain fact is said instead. Talk of love to anybody under eighteen never reaches the model.

## How good is it?

600 questions it had never seen, about people who never were, after packing (`tools/voice/eval.mjs`):

| | As it came | After our lessons |
|---|---|---|
| Uses the right fact from the sheet | 1 of 15 | 318 of 336 (95 %) |
| Says so when the sheet has nothing | 0 of 1 | 23 of 28 (82 %) |
| Held back by the check above | all | 4.5 % |

Most of what it gets wrong is harmless: it answers about the weather. It can trip in the middle of a rare word, so a word that is neither on the sheet nor in its lessons is held back too. It does not remember the last thing said, except through the store, and it is not clever. It is made of our own phrases, and after an hour's talk one can hear it.

Room for it was made by packing the old flight film tighter, from 75 to 37 MB.

## Who speaks when

On a computer, villagers use their own voices, and Claude speaks for what matters: whoever leads the council, a favour done, your own family, and anybody you would like to talk to for longer. On a phone it is Claude unless the 32 MB are asked for in the menu. With neither, the written lines. It is one button, Voices.
