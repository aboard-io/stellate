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

## Stage two, steps 1 to 4 and 6

Done on 26 December 2026 with 46 of 60 listenings, two of them stopped half way. The question is always the genre as it is against the genre
with one thing changed, whole songs, both orders. Songs that go round on purpose are said to be so (`suits: 'loop'` in a pair).

**In short.** Turning up what the engine already had made songs worse. Changing what comes back works in some genres and not in others, so it is no setting
for all. After trying each on songs it was not made for, **four genres keep a change: TANGO, MINUET, HOUSE and SWING.** The first two are
plain. The other two are slight. Step 6 added VARIATIONS, which is likely. Four genres were tried and put back, and ten more in step 6. The check of step 3 (6 genres of 8, none lost) was not met.

### Step 1: set apart

- Worked on: JIG, TANGO, RAGTIME, SWING, MINUET, SYNTHWAVE, HOUSE, SURF. None has a singer.
- Never to tune: RAGA, OTTOMAN, SIZHU, GAMELAN, GONG KEBYAR, SAMBA, TARAB, DELTA BLUES, which the owner marked Good, and CONCERT, TECHNO, CHORO, POST-ROCK,
  KLEZMER, LO-FI, TRANCE, WALTZ. Only WALTZ has been heard since, in step 6. SAMBA, TARAB and DELTA BLUES are sung: see which singer they have before step 6.
- Three songs built twice are the same to the byte.
- One take against itself: "same" in 5 of 6. House got a winner, at 5 out of 10 for sureness. So a single answer with a sureness of 5 or less is worth little.
- The order no longer leans. The second one played won 50 of the first 95 answers that chose one.

### Step 2: with what the engine has

| Change | Won | Lost | Not heard |
| --- | --- | --- | --- |
| `varies` at 90 | 1 | 4 | 3 |
| `dropouts` at 50 | 1 | 5 | 2 |
| `answers` at 90 | 0 | 6 | 2 |
| No section a third time | 1 | 3 | 4 |

One order each. A change with three losses cannot pass, so the rest was not heard and the test stopped there. None stays. `varies` gave wrong
notes in a known tune. `dropouts` and `answers` pulled out the accompaniment, which is half the tune in a rag or a dance.

**Where `varies` stops.** At 90 it moves 55 in 100 of the lead's notes and 6 in 100 of all the notes with a pitch (middle values of 540 genres, one song each). Three limits do it:

1. It touches only the lead's seat, which has 12 in 100 of the notes. The players beside the four are never touched, nor a tune that a section gives to another player.
2. It touches only what comes back, and only off the strong beats: 61 in 100 of the lead.
3. It moves each note one step of the scale. The rhythm, the harmony, the bass and the players stay.

It does what it says. It cannot make a section come back changed, and turning it further only makes the tune less like itself.

### Step 3: sections that come back changed

A new field, `returns`, says what each player does when a part is played again: [GENRES.md](GENRES.md#how-a-part-comes-back). Each way is a
rule, worked out from the notes that were there (`ui/generators/returns.js`). No dice. The words for each genre came from its own reading: divisions on the repeat of a
minuet, the bandoneons' runs in the last part of a tango, the last chorus of a swing band.

The first try won 5 of 8 in one order. The second won 7 of 8, then 3 of 8 with the order turned. Six of the eight were then brought to win in both orders. **That was on one
song each, which had been worked on.** So each was heard again on other songs of the same genre:

| Genre | What it does now | On the song worked on | On other songs |
| --- | --- | --- | --- |
| TANGO | The lead runs in quick notes the last time. The bass walks into each new phrase | not heard | **4 won, 0 lost** (two songs) |
| MINUET | Passing notes in the tune, a bass that moves, thinner chords at the first repeat | 2 won, 0 lost | **2 won, 0 lost** |
| SWING | The last time, the lead in octaves | 1 won, 1 the same | 2 won, 0 lost, at a sureness of 4 and 6 |
| HOUSE | From the second time: the bass climbs in each fourth bar, the lead fills in, other chords | 2 won, 0 lost | 1 won, 1 the same |
| JIG | nothing | 2 won, 0 lost | 2 won, 3 lost, 1 the same, with two later versions |
| SYNTHWAVE | nothing | 2 won, 0 lost | 2 won, 2 lost. With runs the last time, split on both songs |
| RAGTIME | nothing | 2 won, 0 lost | 1 won, 3 lost. Octaves near the end lost on one song and were not heard on another |
| SURF | nothing | 3 won, 2 lost, in three versions. Octaves the last time lost both | Octaves the last time lost both |

What the listener said, over and over:

- **Save it.** One bold change, the last time, beats small ones everywhere. TANGO with runs in each refrain lost 0 to 2 on a second song. With runs only at the end it won 4 to 0.
- **Add where there is room.** The minuet had room. A busy tune with a walking bass under it is called crowded: jig, ragtime.
- **Do not take the ground away.** Fewer chords in the rag, and bars without a kick in house, lost at a sureness of 9.
- **Leave a known tune alone.** Swapping notes inside the jig's tune was heard as wrong notes. That way is gone from the code.

"Repeats too much" was named 66 times in 82 for the songs as they were, and 56 times for the changed ones. In the versions kept it is 11 against 8, of 16. It is still the first complaint.

### Step 4: harmony that goes somewhere

`returns` can also give the second time other chords (`harmony`) and lead into it (`turn`). Alone, one order in 8 genres: 1 won, 3 lost, 4 "I hear the same". Changed once and heard in
four genres in both orders: HOUSE won both, at a sureness of 6. TANGO, MINUET and SWING were split. In SYNTHWAVE it won alone, then lost 0 to 2 joined to the
rest. **The check is not met.** Only HOUSE keeps it, joined to its other changes.

A reason may be that these eight have chords enough, or that a listener does not mark a chord a third away as another chord. It did hear every chord that fought a written tune.

Songs on one chord are as they were: `harmony` and `turn` do nothing there, and a test holds RAGA and DHRUPAD to it. Of all 540 genres, one song each, only the four that keep a change differ from
before this step. A genre made `from` one of them does not take its `returns`.

### How far to trust this

- Eight genres, at most four songs of each, one listener. A run of 2 to 0 comes one time in four by chance. TANGO's 4 to 0 and MINUET's 4 to 0 are the only firm ones.
- Many versions were tried, so the ones that won on the song worked on had been picked for it. That is why only other songs count.
- Loudness was matched. In the four kept, length, brightness, players and notes a second moved by less than 3 in 100. MINUET's loudness ranges wider, by a sixth on one song and a tenth on the other,
  so part of its win may be that.
- No second listener yet, and Paul has not heard any of it.

### Step 6: other genres

On 26 December 2026, with 10 more listenings (one gave no answer), so 56 of 60. The song worked on is seed 7 and was only read. What was heard is seed 23, and seed 31 for those that did well.
The one change is TANGO's: the lead in quick notes the last time (`last: "runs"`). The new notes go to instruments the owner has accepted. No singer.

**It mostly fails.** Of the first eight genres none holds. Of three more, chosen by what the first eight taught, one holds: **VARIATIONS**.

| Genre | First song | Second song | Now |
| --- | --- | --- | --- |
| VARIATIONS | 2 won, 0 lost | 1 won, the turned order not heard | **kept** |
| STRING QT | 3 won, 0 lost | 0 won, 2 lost, sure 9 | as it was |
| WALTZ | 2 won, 1 lost | 1 won, 1 lost | as it was |
| MARCH | 1 won, turned order not heard | 0 won, 1 lost | as it was |
| CLASSICAL | 1 won, 2 lost | 0 won, 2 lost | as it was |
| POLKA (its bass leads too), TSABA-TSABA, GALLIARD, CONTRADANZA, PIANO SONATA, CAPE JAZZ | 0 won, 1 lost each | not heard | as they were |

A genre that lost its first answer could not pass, so it was not heard again. In all 11 answers for the change and 15 against. VARIATIONS is one that passed out of eleven tried, and a run of three comes one time in eight by chance: call it likely, not firm.
Its tune is written out, so its songs differ in key and pace and hardly in the tune.

**What the numbers show.** Count how many notes a second the tune starts in the bars that are to be changed. All songs heard with runs the last time, this step and the ones before:

| The tune before the change | Won | Lost |
| --- | --- | --- |
| Under 3 notes a second (TANGO, VARIATIONS, WALTZ, SYNTHWAVE, MARCH, CAPE JAZZ, one STRING QT) | 16 | 6 |
| 3 or more (the rest, and the other STRING QT) | 1 | 11 |

So a slow tune is needed and is not enough. The line was drawn after most of these were heard. Songs under it that were heard later went 5 to 3. It is a reason not to try runs on a quick tune, no more.

**What the listener said.** "Crowded" was named in 19 of 26 answers for the changed songs and in 1 for the songs as they were. "Repeats too much" went from 22 to 19. The change trades one fault for another.

### What rules alone cannot do

1. **Know which rests are the tune.** "The trick of the tune is the space between the long accented notes and the little tumbling answers", it said of TSABA-TSABA, and much the same of WALTZ, MARCH and CONTRADANZA. A rule sees an empty beat and fills it.
   Someone has to say of each tune which rests and which long notes are its own.
2. **Arrange the last time as a whole.** In the quartet the run "keeps barging across the other voices' entries". When one player runs, another should stop, and that is one decision for the whole band. `returns` changes each player by itself.
3. **Have a second idea.** In six of the eleven genres it complained that the bass or the chords go on with one figure too long. In WALTZ, CLASSICAL and VARIATIONS it asked for one repeat fewer. Leaving a section out
   was tried in step 2 and lost, so it is not the length: something new has to stand there.

All three are writing. The next thing to try is a last strain **written out in the genre's script**, with its own tune, its own figure for the accompaniment and its own rests, for one
genre at a time, two or three versions of it, and the listener to choose. TSABA-TSABA and POLKA are good places to begin: a plain tune, and a clear complaint. The printed scores in `ui/spl/scores` can show what composers change the last time.

## What is left

4 listenings are left of 60. The turned order of VARIATIONS on its second song is the first to spend one on.

5. **Learn again**, from the differences inside each pair and not from marks across genres. *Check:* it foretells the pairs of a genre left out at least
   70 times in 100. Until it does, it chooses nothing. Cost: 0. There are about 150 answers now on 19 genres, so expect little.
7. **Paul listens** to TANGO, MINUET and HOUSE, before and now. His word decides. Cost: 0.
