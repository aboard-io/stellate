# What makes a song good: stage one

A small model that guesses, from a song's notes, how good a listener will think it is. Stage one builds the model and tests the
listener. It changes no genre. Measured on 26 December 2026.

**In short.** The listener is steady enough to learn from when it hears whole songs. The model is not good enough to steer the genre
engine. On families of genres it never saw, it puts two songs in the right order 63 to 65 times in 100, where a coin gets 50. Use the listener to
decide, and the model only as a guard against a few plain faults.

## The listener

It is a language model that hears sound (`tools/listen/ears.mjs`). A *listening* is one sitting with four to eight takes. Stage one used 83
listenings. 12 of them gave no answer and were lost.

**What it is asked.** The old question played 40 seconds from the fullest section and asked for two marks out of 10. Most songs got a 5 or a 6. The new kind, `song`,
plays the whole song and asks about the piece apart from the sound, out of 100: the music, then tune, harmony, rhythm, parts and shape, and
the faults by name.

| Way of asking | How steady |
| --- | --- |
| Old marks, heard twice, 22 songs | The two hearings agree at .67 (correlation). Music marks moved .34 on average, where the songs differ by about .75 |
| Whole songs, 37 songs heard about three times | .71 of what sets single marks apart is the song. One mark moves about 9 points, and the songs differ by about 15 |
| Pairs of different songs, 7 pairs answered in both orders | The same answer in 5 of 7. The second one played won 15 times and the first 8 |

Whole songs with marks are the steadiest for the money. A pair of whole songs costs twice as much sound and leans to the second, so pairs must be played in both
orders. Pairs are still right for one song in two versions. Old and new marks hardly agree (.20): 40 seconds do not tell what the whole song is like.

**Does it know good from bad?** Each spoilt copy was played against the sound one, once, in one order, eight songs each.

| Spoilt how | The sound one won | No difference heard | The spoilt one won |
| --- | --- | --- | --- |
| Bars shuffled | 8 | 0 | 0 |
| Two bars looped | 8 | 0 | 0 |
| Stops in the middle of a phrase | 8 | 0 | 0 |
| Tune a half step off its chords | 4 | 3 | 1 |
| Every note equally loud | 5 | 2 | 1 |

It hears form surely. Off-key tunes were a poor test in three songs: in Nocturne the whole right hand moved, and in West Film and House the tune can hardly be heard. In
Ottoman the tune is plain, and the listener missed it.

**Printed music on our players.** Nine scores from the app's shelf were given a genre's instruments and room, and played against that genre's own
song. The score won 11 of 15 answers. By piece: 6 of 9 for the score, 1 for ours, 2 split by order. It named none of the scores.

**Old records.** 12 free recordings averaged 81 and our 12 songs beside them 59. This proves little. It named all twelve, and it may have marked their fame or
their words.

**Against Paul's ears.** Five of the genres he marked Good have no singer. The listener put them at 62nd (Raga), 82nd (Ottoman), 92nd (Sizhu), 95th (Gamelan)
and 103rd (Gong Kebyar) of 132. He may have meant the sound more than the piece, and five say little. But it favours jazz and classical music (family means of 72 and 69) over club music (54), so **never compare marks across genres**. Compare a genre with itself.

## What was left out

77 of the 540 old band takes had less than 40 seconds of song left, and the engine began the scrap again. Many "loops" in the old remarks are the
tool's fault. They are out of every count here. 17 of the 77 have no singer, and were heard again as whole songs. The 60 with the old singer
were not heard again.

- Before the scraps went, a model fitted to the old marks explained nothing on families it had not seen (-.16 of the differences). Without them it still
  explained nothing (-.26). The mean old mark for music goes from 5.05 to 5.13.
- The first mend read a metre that a new song does not carry, so it let five scraps by: Lundu, Danzon, Maxixe, Pizzica and Lautari.
  `takes.js` now counts by the song's own tempo. Grindcore's whole song is 28 seconds, so its take now ends there.
- The whole-song takes were checked: each ends in silence or in its last notes ringing.

## The model

A straight line through 23 numbers read from the notes (`tools/song_shape.mjs`), held short so that no number can run away. A second version picks the seven that go best with
the marks, anew for each test. 132 songs without singers, 201 marks, 9 families. Each family is foretold by a model that never saw it.

| Foretold by | Share of the differences explained | Nine draws in ten | Pairs in the right order |
| --- | --- | --- | --- |
| The mean mark | -.05 | -.09 to -.04 | a coin: 50% |
| The family's own mean (needs the family's marks) | .04 | -.05 to .11 | 64% |
| **The 23 numbers** | **.19** | **.03 to .32** | **65%** |
| **The best seven** | **.16** | **.03 to .27** | **63%** |
| The 23, against the genre's own family | .09 | -.05 to .22 | 60% |
| The family's mean and the 23 | .22 | .06 to .35 | 68% |
| Length, brightness, density and so on, with no shape | -.09 | -.18 to -.04 | 43% |

- At most .73 could be explained. The rest is the listener's own wandering.
- The average miss is 12.5 points. Guessing the mean for every song misses by 13.6.
- Marks dealt out at random never did as well in 200 tries, so there is something there. It is small.
- Within one family, which is nearer to what stage two needs, it orders 59% of pairs.
- Against the listener's direct choices between two songs it was right in 13 of 23. That is no better than a coin.
- Two numbers, `clash` and `joins`, were added and `ending` was rewritten after a first look at the marks. The version before them did about the same (.21).

### What it says matters

Points for one spread more of each, in the whole model. "Alone" is the plain correlation.

| Number | Points | Alone | In words |
| --- | --- | --- | --- |
| `tune_breath` | -1.6 | -.34 | The tune is silent for long |
| `silence` | -1.5 | -.33 | Beats in which nobody starts a note |
| `chords` | +1.5 | .30 | More different harmonies in eight bars |
| `answer` | +1.4 | .25 | A phrase begins like the last and ends elsewhere |
| `groove_moves` | +1.4 | .17 | The drumming changes from bar to bar |
| `pull` | +1.2 | .28 | The harmony goes from home and comes back |
| `motif_moved` | +1.2 | .21 | A figure comes back at another pitch |
| `touch` | +1.1 | .22 | Notes of unlike weight |
| `room` | -1.1 | -.16 | The others play more when the tune rests |
| `same_again` | -.7 | -.17 | Bars repeated note for note |

These are what goes with high marks and not causes. Where the peak falls, the build, the tune's range and the off-beats showed nothing.

**What the listener itself says** is plainer than the model. "Repeats too much" is among the faults in 87 of 100 marks. After it come harmony that goes nowhere (32), stiff
rhythm (29), crowding (21) and no build or release (16). Songs whose harmony goes nowhere got 51, the others 69.

### Where it is wrong

- `ending` counts against a song (-1.7). That is not believable. It does not go with the remark "ends badly" either (-.08), so the number does not measure
  a good ending.
- `same_again` hardly goes with "repeats too much" (.08). The listener means something larger, perhaps whole sections that come back unchanged.
- It cannot tell a shuffled song (2 of 8 marked lower), an off-key tune (1 of 8) or one cut short (3 of 8). It does tell a loop (7 of 8) and flat
  loudness (8 of 8). Our songs never clash, so marks for them cannot teach what a clash costs.
- Silence is marked down whatever the music. In a guqin piece silence is the point. It thought too little of Kwela, Territory and Latin Jazz, and too well of
  Guqin, Furniture and Contradanza.
- `groove_moves` is 0 where there are no drums, so it is partly a sign for "has drums".

## Where the numbers come from

Ideas only, told in our words. Those marked * were seen as an abstract or a summary, the rest are from general knowledge.

- Repetition can please, even in strange music: Margulis, "Aesthetic Responses to Repetition in Unfamiliar Music"*,
  [Princeton](https://collaborate.princeton.edu/en/publications/aesthetic-responses-to-repetition-in-unfamiliar-music/).
- Chords please by surprise where one was sure, and by fitting where one was not: Cheung and others 2019*, [PubMed](https://pubmed.ncbi.nlm.nih.gov/31708393/).
- A middling amount of syncopation moves people most: Witek and others 2014*, [Birmingham](https://research.birmingham.ac.uk/en/publications/syncopation-body-movement-and-pleasure-in-groove-music/).
- Tension as harmony, loudness, contour and pace together: Farbood 2012*, [paper](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/f/11865/files/2020/08/Farbood_2012_Musical_Tension.pdf); Lerdahl and Krumhansl 2007, "Modeling Tonal Tension".
- Phrases that rise and fall: Huron 1996*. A [later study](https://arxiv.org/html/2604.13119v1)* doubts that contours fall into types, so no number rests on it.
- Phrases, groups and cadences: Lerdahl and Jackendoff 1983; Caplin 1998. The key of a score: Krumhansl and Kessler 1982.

## Do it again

    node tools/good_song.mjs jobs whole JOBS.json                            # which takes to make
    node tools/listen/takes.js these JOBS.json --jobs 1 --out build/good/takes
    node tools/listen/ears.mjs hear LIST.json HEARD.json --jobs 1            # kind "song"
    node tools/listen/ears.mjs which PAIRS.json HEARD.json --jobs 1          # two pieces, the sound apart
    node tools/good_song.mjs read JOBS.json SHAPES.json
    node tools/good_song.mjs steady HEARD.json
    node tools/good_song.mjs fit HEARD.json SHAPES.json music

`takes.js these` also makes spoilt copies (`tools/listen/spoil.js`) and printed scores (`tools/listen/scores.js`). Takes and answers stay
in `build/`. A whole song takes the listener about a minute.

What may be given to the listener: our own sound, and only four kinds of recording the owner named. They are Library of Congress solo records from before 1926, the
Irish Melodies, the LibriVox carols of 2011 and the Lehrer albums. None is in the repository.

## Stage two, a plan

It waits for the owner's word. The songs are those with no voice or with the new woman singer. Each step has a check that can fail.
The costs are in listenings. Three pairs of whole songs make one listening, of six to eight minutes.

1. **Set apart.** Build the songs again on the merged engine. Choose 8 genres to work on and 16 never to tune, among them the genres marked Good.
   *Check:* 8 songs built twice are the same, and 6 pairs of one take against itself come back "same". Cost: 2.
2. **One change at a time, with what the engine has.** `jobs turned` has the takes ready: `varies` at 90, `dropouts` at 50, `answers` at 90, and no
   section a third time, in 8 genres. *Check:* a change stays only if it wins in both orders in at least 6 of 8 genres and loses in none. Cost: 22.
3. **Sections that come back changed.** This is the first new ability, because the listener asks for it most and `varies` at 90 moves only 1 to 16 notes in 100 in the twelve genres tried.
   The second time, the tune, the bass or the players differ, by the genre's own habits. *Check:* as in step 2, and "repeats too much" is named less often. Cost: 6 to 12.
4. **Harmony that goes somewhere**, only in genres whose harmony moves: other changes in the second part, and a cadence at its end. *Check:* as in step 2, and drones and one-chord
   genres give the same songs as before. Cost: 6 to 12.
5. **Learn again**, from the differences inside each pair and not from marks across genres. *Check:* it foretells the pairs of a genre left out at least
   70 times in 100. Until it does, it chooses nothing. Cost: 0.
6. **The genres set apart.** Before against now, 16 genres in both orders. *Check:* more won than lost, and none marked Good loses. Cost: 11.
7. **Paul listens** to six pairs, before and now, with every changed genre he marked Good. His word decides. Cost: 0.

Steps 3 to 7 are one round, about 25 to 35 listenings with the second listener's, and three to four hours. Steps 1 and 2 come once and cost 24.

**Against tricks.** Takes are at one loudness. If notes a second, brightness, the number of players or the length moves by more than a tenth, a win is
marked doubtful and heard again with that put right. (In step 2 `dropouts` and the shorter form change these on purpose.) A second listener hears 8 of the pairs each round.
