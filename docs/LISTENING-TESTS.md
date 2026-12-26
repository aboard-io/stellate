# Listening tests, and the hearing score

Two guides for modelling work: what a person hears, and a measure that tries to foretell it. The measure is only as
good as the listening behind it, and **so far nobody has listened**. Until someone has, its weights are guesses.

## Listen

    node tools/listen.mjs --session first     # the first session, already prepared
    node tools/listen.mjs --session new-recordings  # the oud, koto and others heard against the library below
    node tools/listen.mjs                     # later: go on with the newest unfinished session
    node tools/listen.mjs flute nylon         # a session of these instruments, with this tree's engine
    node tools/listen.mjs report              # what the answers say

A page opens. Each trial plays two sounds, A and B, and asks which is nearer to the real thing and which you prefer.
"Can't tell" is an answer. You may also mark what is wrong: attack, tone, noise, join, release, pitch, too even. About twelve
trials take two minutes, and the page says when it is a good place to stop. Every answer is kept at once; the same command goes on
where you stopped.

Keys: `1` A, `2` B, `3` the recording, space all in turn; left arrow A, right arrow B, down can't tell; `Q` to `U` mark A, `A` to `J`
mark B; backspace goes back.

What a trial may be, without saying so:

| | You hear | It tells |
|---|---|---|
| Before and now | the recording, openly, and the two engines hidden | whether the change was for the better |
| Model or recording | one of each, both hidden | whether the model passes for real |
| A check | two copies of one sound | how often a difference is heard that is not there |
| Again | an earlier trial, sides swapped | how steady the answers are |

Half the material is single notes. The rest is phrases: slurs, tongued notes, bow changes and long notes that swell and die
away, as played on recordings, with the engine asked for the same notes at the same times. The struck and plucked instruments have no
recorded phrases here, so theirs is a line put together from single recorded notes, each softer than the last, and says so.

The clips of a trial have one loudness (weighted as ITU-R BS.1770, gated), one length and one fade. What they cannot hide: a recording has
its room and its hiss, so a listener may pick the recording by those. Read "taken for the recording" with that in mind.

**Where things are.** Sessions hold clips of the recordings, so they live outside the repository, in
`~/dev/stellate-ref/listening/NAME` (or `$STELLATE_LISTEN`), and the command refuses a place inside it. `session.json` has the truth
(don't read it before you listen), `answers.jsonl` a line an answer, with both engines' revisions. The page is served to this
machine alone, on 127.0.0.1. It fits a phone's screen, but a phone cannot reach it that way.

**Engines.** Each git revision holds its own built engine, so nothing is compiled: `--before REV` (default `66d87bd0`, the
engine before the models of 21 December 2026) and `--now REV` take a revision or a `.wasm` file. If the source is newer than
the built engine, preparing says so. `build/work/py` or `$S88_PY` must be a Python with numpy and scipy.

## A listener that hears

Some language models hear sound itself. `tools/listen/ears.mjs` gives takes to one, under blind names, and writes down what it says.
It looks for the worst fault before a person has to. **It does not decide.** On 25 December 2026 it heard 120 instruments twice. Its
order was not the order of the person who listens here, but the faults it named were mostly theirs: strokes all alike, held notes
that stand still, bends that move the pitch and nothing else.

    node tools/listen/takes.js players                 # each modelled instrument, alone, as a song uses it
    node tools/listen/takes.js bands NAME,NAME     # each genre's band
    node tools/listen/ears.mjs hear build/listen/takes/players.json build/listen/players.json
    node tools/listen/ears.mjs list build/listen/players.json       # the worst first
    node tools/listen/ears.mjs pairs PAIRS.json OUT.json            # [{ id, a, b }]: which is better, in both orders

    node tools/listen/takes.js these JOBS.json                      # songs asked for one by one: whole, spoilt, or a printed score
    node tools/listen/ears.mjs which PAIRS.json OUT.json            # two different pieces: which is the better music

- To judge a song and not its sound, give whole songs with `"kind": "song"`. How steady that is, and what it is worth: [GOOD-SONG.md](GOOD-SONG.md).
- Each take is heard twice, in different company. Takes a person has already judged sit among them; a listening that marks one of
  those far outside its place is thrown away.
- Prove a change with `pairs`, before against now. One mark by itself says little.
- What a person has called good changes only after they have heard it before and after.
- The takes leave this machine. Give it only STELLATE's own sound, never a real singer's or a library's recording, but for the free ones named in [GOOD-SONG.md](GOOD-SONG.md).
- It needs the `codex` command line, signed in, and a model that takes sound.

## The report

For each instrument and family: how often now was called nearer than before, how often it was preferred, and how often the model
was taken for the recording, each with the range that holds the true share nine times in ten (Jeffreys' interval). A
verdict appears only when the whole range is on one side of a half; one listener's two or three answers never reach that, so expect "too
few to say" for single instruments and look at the families first. A repeat counts once, with its first asking.

Then, for each term of the score, how often it sided with the listener. And the weights: a logistic fit of the choices,
held to the present weights by a ridge. They move only when there are at least 40 clear answers over 8 instruments **and** the new
weights foretell instruments that were left out better than the old ones by more than two standard errors.
`report --apply` then writes `tools/model_lab/hearing_weights.json`.

## The hearing score

    build/work/py tools/model_lab/hearing_score.py rank                   # every instrument, worst first (20 minutes)
    build/work/py tools/model_lab/hearing_score.py rank flute --notes 10
    build/work/py tools/model_lab/hearing_score.py check flute            # against known damage
    build/work/py tools/model_lab/hearing_score.py pair A.wav B.wav --key 60

Both sounds are set to one loudness and passed through 38 gammatone bands, one ERB apart, in 2 ms frames. What lies under
the threshold in quiet, under the recording's own hiss, or behind a loud sound just gone, does not count. Louder bands weigh more.

| Term | What is compared | One step |
|---|---|---|
| tone | the average level of each band | 1.5 dB |
| attack_time | how long the lows, middles and highs take to rise | a quarter longer |
| attack_shape | each band through the first 170 ms, tone aside | 3 dB |
| course | each partial (held) or band (struck) through the note, slower than 5 Hz | 2 dB |
| noise | what lies between the partials, by band, where the tone does not hide it; for struck sounds, how noisy each band is | 3 dB |
| unsteady | how much level, colour and pitch wander, in three ranges of rate | 1.4 times |
| release | each band after the note is let go | 3 dB |
| level | a note's loudness against the rest of its set | 2 dB |
| pitch | how the pitch settles | 8 cents |
| joins | in phrases: the dip, the gap, the rise, the hiss and the suddenness where one note gives way to the next | |
| modulation | how the whole picture ripples, by rate (2 to 32 Hz) and by scale | 2 dB |

A step is meant to be about the least change a listener notices. Only the attack's rests on a published threshold; the others are
judgement, and marked so in the code. The total saturates each term (one gross fault does not drown the rest) and
averages them by weight. One fault among good terms moves the total little: **read the terms, not only the total.**

**The floor** is the same score between two real sounds, as near alike as the recordings allow: one note played twice. Where there
is only one take of each note, neighbouring keys or strengths are used, brought down by what such pairs exceed real takes by on the instruments
that have both ("eased"). At its floor, an instrument differs from a recording no more than a player's next note does.

### Does it work?

Against changes made on purpose to real recordings (`check`, five notes each), the steps of the term that should see it, and the old distance:

| Change | Should show in | Flute | Trumpet | Cello | Grand | Nylon | Old, held | Old, struck |
|---|---|---|---|---|---|---|---|---|
| Half as loud | nothing | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 dB | 0.0 dB |
| Attack spread over 45 ms | attack shape | 3.6 | 3.7 | 3.2 | 5.1 | 4.9 | 0.1 to 0.3 | 10 |
| Noise added at -24 dB | noise | 2.4 | 3.3 | 2.1 | 2.9 | 1.8 | 0.7 to 2.1 | 4 to 9 |
| Partials frozen | unsteady | 1.4 | 1.0 | 2.5 | | | 0.7 to 1.8 | |
| Highs dulled | tone | 1.3 | 1.2 | 1.5 | 1.0 | 1.2 | 2.5 | 2 |
| 45 ms gaps in a phrase | joins | 2.3 | 2.7 | 2.2 | | | cannot see it | |

Each change shows where it should. The old distance for held notes hardly sees a spoilt attack and cannot see a join. Two weak
places: a general dulling of the highs moves the total by only 0.3, less than the floor, where the old distance sees it plainly; and added noise shows in
tone as much as in noise. Keep the old distance beside the new one.

Two takes of one note stand about 1.0 apart by the total (0.2 to 2.6 over the 39 sets of recordings that have them).
By the old distance 39 of 92 rows below already stood nearer to their recordings than two real sounds do to each other, which is why it could
no longer say what to fix; by the new one, two do.

The orders differ. Over all instruments the two agree only loosely (rank correlation 0.6, and 0.3 to 0.4 within the held and the
struck once the floor is taken off). The new score thinks worse of the piccolo, tuba, trombone and horn (attacks and joins), and of the kicks
(two real strokes are very alike, so little is forgiven); it thinks better of the accordion, clarinet, cello and English horn, whose partials are
far off in dB but less so weighed by loudness and against how much two takes differ.

Against the engine before (`66d87bd0`), on the first session's material, the score puts now nearer than before for 58 of 64 instruments. Trombone, tuba, horn and sitar come out
worse, by 0.4 to 0.6: the first thing to ask a listener about.

### What it says so far

The models move too little. On nine of eighteen instruments looked at more closely, up to six notes each, the picture ripples 3 to 19 dB less than the recording's
at 4 to 8 Hz: violin, viola, bowed bass, celesta, crotales, steel pan, sitar, nylon guitar and plucked bass. For the struck and
plucked that is beating between near partials. For the violin it is mostly vibrato, which its preset does not play: against one fiddle, modulation is 6.6
steps when the player uses vibrato and 1.9 when not. So judge a bowed or blown model's tone against plain notes, and vibrato apart. Some of a recording's
ripple is its room, so this wants an ear before it is acted on. Second is tone, on the timpani (a hard stroke does not bring up
its upper partials), mandolin and steel pan. Third is the attack of the brass, double reeds and bass clarinet.

### Which recordings

`tools/model_lab/heard.py` lists each instrument's. Most are dry, open recordings in `~/dev/stellate-ref`. Seven instruments with no other (oud, koto,
hammered dulcimer, shakuhachi, pan pipes, music box, melodica) use the sampler library that comes with GarageBand and Logic, where it is installed;
four more have it as a second set, shown as its own row. It is read where it lies, for study, and must never be copied into the repository or
published. A prepared session holds clips of it, so sessions stay on this Mac. Trust it less:

- Its notes are cut close at the start, and looped or faded at the end, so attacks are a little hard and releases are not scored.
- All but the koto, dulcimer, shakuhachi and pan pipes are brought to one peak a note, so their level is not scored and no softening line is made of them.
- Stereo is wide on some (one channel is used), with some room. The melodica is a toy one. The music box and melodica are compressed files.
- What "p" and "f" mean in the oud's and sitar's names is a guess: soft and loud.
- The dulcimer's names are two octaves low and the tenor's one, which is put right; notes whose pitch does not match are left out.

### Every instrument, worst first

A second set is another player and instrument, not another take, so a gap between an instrument's two rows is as much the recordings' as the model's.

Engine of 22 December 2026 (engine file `aa33ca19717d`), up to ten notes an instrument. Ordered by *over*, the score less the floor. "Hurts most" gives the
two terms with the most weighed distance over their floors, in steps, with the floor in brackets. *Old* is the fitters' own distance in dB:
harmonics for held notes, bands over time for the rest, so the two kinds don't compare.

| | Score | Floor | Over | Old | Hurts most |
|---|---|---|---|---|---|
| Steel pan | 2.6 | 0.7 | 2.0 | 9.6 | modulation 3.9 (0.4), tone 5.1 (1.5) |
| Hammered dulcimer | 2.8 | 1.0 | 1.8 | 10.8 | tone 7.0 (1.5), course 4.1 (1.6) |
| Mandolin | 2.9 | 1.1* | 1.8 | 9.9 | tone 6.3 (1.8), course 5.3 (2.2) |
| Crotales | 2.8 | 1.2* | 1.6 | 10.1 | modulation 5.9 (1.4), tone 6.0 (1.7) |
| Melodica (against a toy one) | 2.0 | 0.4 | 1.6 | 8.7 | tone 5.0 (0.4), attack time 6.0 (0.3) |
| Timpani | 2.5 | 0.9 | 1.6 | 9.2 | tone 6.5 (1.0), noise 2.1 (0.4) |
| Double bass, plucked | 2.1 | 0.6 | 1.5 | 5.6 | tone 3.5 (0.9), modulation 2.4 (0.3) |
| Violin | 2.9 | 1.4 | 1.5 | 8.2 | modulation 8.0 (1.5), tone 6.3 (1.6) |
| Sitar | 2.4 | 1.0* | 1.4 | 5.7 | modulation 4.3 (0.7), tone 4.0 (1.6) |
| Celesta | 2.1 | 0.7 | 1.4 | 6.8 | modulation 5.2 (0.9), tone 2.6 (1.2) |
| Violin, against a fiddle | 2.7 | 1.4* | 1.4 | 7.6 | modulation 6.6 (1.1), tone 5.1 (2.1) |
| Oud | 2.5 | 1.2* | 1.3 | 7.6 | tone 5.5 (1.7), noise 2.9 (0.7) |
| Nylon guitar | 2.4 | 1.1* | 1.3 | 7.8 | tone 4.9 (2.2), noise 4.2 (1.0) |
| Piccolo | 2.2 | 0.9* | 1.3 | 1.8 | modulation 3.7 (0.8), attack time 4.5 (1.0) |
| Double bass, bowed | 2.7 | 1.4 | 1.3 | 12.7 | modulation 3.2 (0.9), tone 4.4 (1.8) |
| Tenor saxophone, second set | 1.9 | 0.7* | 1.2 | 11.6 | tone 5.8 (1.9), attack time 4.0 (0.3) |
| Room kick | 1.7 | 0.4 | 1.2 | 4.4 | modulation 2.4 (0.3), tone 2.5 (0.7) |
| Glockenspiel | 2.1 | 0.9* | 1.2 | 7.0 | tone 3.7 (1.4), modulation 3.2 (1.0) |
| Bassoon | 2.0 | 0.8 | 1.2 | 7.2 | tone 4.0 (1.4), attack time 3.4 (0.4) |
| Jazz snare | 1.6 | 0.4* | 1.2 | 4.5 | tone 2.5 (0.8), course 2.1 (0.6) |
| Koto | 2.2 | 1.0* | 1.2 | 8.9 | tone 5.4 (1.9), course 3.6 (1.5) |
| Sitar, second set | 2.6 | 1.4* | 1.2 | 7.3 | modulation 4.9 (0.9), tone 4.3 (2.7) |
| Shakuhachi | 2.1 | 0.9* | 1.2 | 11.9 | tone 5.6 (1.7), noise 2.7 (0.5) |
| Pan pipes | 2.2 | 1.0* | 1.2 | 6.8 | modulation 3.8 (1.1), tone 3.5 (1.5) |
| Bass clarinet | 2.0 | 0.9 | 1.1 | 7.3 | tone 3.7 (1.1), attack time 3.7 (0.6) |
| Pipe organ, principals | 2.2 | 1.1* | 1.1 | 6.5 | tone 4.8 (1.7), modulation 2.6 (1.0) |
| Ride cymbal | 2.2 | 1.1* | 1.1 | 5.2 | noise 5.8 (2.0), attack time 2.2 (0.2) |
| Grand piano (MODEL GRAND) | 2.0 | 0.9* | 1.1 | 8.7 | tone 3.7 (1.4), noise 2.4 (0.3) |
| Harmonium | 1.8 | 0.7* | 1.1 | 7.5 | modulation 4.1 (1.1), tone 3.1 (0.9) |
| Jazz kick | 1.3 | 0.2 | 1.1 | 2.9 | tone 2.2 (0.3), noise 1.7 (0.2) |
| Violin, against a fiddle without vibrato | 2.1 | 1.0* | 1.1 | 9.2 | tone 5.9 (2.1), modulation 1.9 (0.5) |
| Upright piano | 2.0 | 0.9* | 1.0 | 6.7 | modulation 3.0 (0.7), tone 3.0 (1.7) |
| Electric grand | 1.9 | 0.9* | 1.0 | 5.3 | modulation 4.3 (0.8), tone 2.6 (1.1) |
| English horn, second set | 2.0 | 1.0* | 1.0 | 7.6 | attack time 4.5 (1.1), modulation 3.1 (1.0) |
| Electric bass, pick | 1.6 | 0.6* | 1.0 | 4.0 | tone 3.1 (0.9), course 1.8 (0.7) |
| Recorder | 2.4 | 1.4* | 1.0 | 10.9 | modulation 5.0 (1.1), tone 6.0 (2.8) |
| Tuba | 2.0 | 1.0 | 1.0 | 4.7 | attack time 5.1 (1.5), tone 4.2 (1.8) |
| Floor tom | 1.5 | 0.6* | 0.9 | 5.0 | course 2.8 (0.8), tone 2.3 (1.0) |
| Electric bass, fingers | 1.3 | 0.4 | 0.9 | 4.1 | tone 2.4 (0.7), modulation 1.3 (0.2) |
| Kalimba | 1.9 | 1.0 | 0.9 | 7.9 | tone 4.6 (2.7), course 2.3 (0.8) |
| Cajon | 1.6 | 0.7 | 0.9 | 3.9 | tone 2.6 (1.1), course 2.1 (0.9) |
| Viola | 2.8 | 1.9 | 0.9 | 6.2 | modulation 6.3 (1.3), joins 3.5 (0.9) |
| Contrabassoon | 1.9 | 1.0 | 0.9 | 6.9 | tone 4.2 (0.8), attack time 3.2 (1.0) |
| Rack tom | 1.7 | 0.8* | 0.9 | 4.6 | course 2.0 (0.7), tone 2.2 (1.1) |
| Triangle | 2.4 | 1.5* | 0.9 | 5.2 | noise 7.7 (0.9), course 2.5 (1.2) |
| Soprano saxophone | 1.7 | 0.8* | 0.9 | 7.5 | tone 3.2 (1.1), modulation 2.2 (0.5) |
| Oboe | 1.8 | 1.0 | 0.9 | 7.0 | attack time 5.2 (1.1), tone 3.1 (1.0) |
| Room snare | 1.3 | 0.4 | 0.9 | 4.3 | attack time 1.8 (0.0), course 1.5 (0.4) |
| Xylophone | 1.4 | 0.6* | 0.9 | 5.9 | noise 3.7 (0.4), tone 3.3 (1.3) |
| Trombone | 1.7 | 0.8 | 0.8 | 4.1 | joins 2.9 (0.4), tone 2.3 (1.1) |
| Grand piano (STRUCK GRAND) | 1.7 | 0.9* | 0.8 | 6.4 | tone 3.2 (1.4), modulation 2.3 (0.7) |
| Side stick | 1.5 | 0.7* | 0.8 | 3.8 | course 2.1 (0.8), level 3.6 (0.4) |
| Tabla, right hand | 1.8 | 1.0 | 0.8 | 7.0 | tone 4.2 (2.0), course 2.6 (0.8) |
| Baritone saxophone | 1.7 | 0.9* | 0.8 | 5.5 | attack time 4.8 (1.3), tone 2.7 (1.6) |
| Ukulele | 1.9 | 1.2* | 0.8 | 4.9 | modulation 2.7 (1.0), noise 2.7 (0.7) |
| French horn | 1.8 | 1.0 | 0.8 | 3.5 | tone 2.9 (0.6), noise 1.5 (0.3) |
| Vibraphone | 1.3 | 0.6* | 0.7 | 4.8 | tone 2.6 (0.9), noise 2.1 (0.5) |
| Harp | 1.9 | 1.1* | 0.7 | 5.6 | modulation 3.3 (0.9), tone 3.1 (1.7) |
| Pianet | 1.3 | 0.6* | 0.7 | 5.6 | tone 2.6 (1.0), level 2.6 (0.4) |
| English horn | 1.6 | 0.9 | 0.7 | 9.6 | tone 4.2 (2.1), joins 1.8 (0.6) |
| Tenor saxophone | 1.8 | 1.1* | 0.7 | 7.8 | tone 4.2 (2.0), modulation 2.0 (0.8) |
| Darbuka | 1.4 | 0.8 | 0.7 | 5.4 | tone 2.8 (1.8), course 1.7 (0.8) |
| Marimba | 1.4 | 0.7* | 0.7 | 5.4 | tone 2.6 (1.2), noise 1.7 (0.7) |
| Tine electric piano | 1.2 | 0.6* | 0.6 | 5.5 | tone 2.5 (1.1), noise 1.3 (0.4) |
| Harpsichord | 1.5 | 0.9* | 0.6 | 6.3 | tone 3.3 (1.8), modulation 1.6 (0.4) |
| Reed electric piano | 1.4 | 0.9* | 0.6 | 6.5 | tone 2.5 (0.9), level 2.5 (0.1) |
| Frame drum | 1.5 | 0.9 | 0.6 | 4.8 | noise 1.6 (0.3), modulation 1.3 (0.5) |
| Ocarina | 1.3 | 0.8* | 0.6 | 5.3 | modulation 2.1 (1.1), tone 1.9 (1.0) |
| Tubular bells | 1.4 | 0.8* | 0.5 | 5.0 | modulation 1.5 (0.5), noise 1.7 (0.5) |
| Cello | 2.1 | 1.6 | 0.5 | 9.5 | modulation 4.2 (1.5), tone 3.6 (1.8) |
| Flute | 1.8 | 1.3 | 0.5 | 4.8 | modulation 2.7 (1.3), attack time 3.1 (1.2) |
| Bongo | 1.5 | 1.0 | 0.5 | 4.9 | modulation 1.6 (0.4), course 1.7 (0.8) |
| Tabla, left hand | 1.3 | 0.8* | 0.5 | 4.9 | course 1.9 (0.7), tone 2.6 (1.9) |
| Pipe organ, flute stop | 1.4 | 0.9* | 0.5 | 5.2 | tone 2.8 (1.7), level 2.4 (0.8) |
| Electric guitar, clean | 1.2 | 0.7 | 0.5 | 4.4 | tone 3.1 (1.9), level 2.5 (0.3) |
| Trumpet | 1.6 | 1.1 | 0.5 | 3.3 | attack time 4.5 (1.0), joins 2.6 (1.7) |
| Clarinet | 1.6 | 1.1 | 0.5 | 8.3 | tone 4.0 (2.2), attack shape 3.6 (1.7) |
| Shaker | 1.5 | 1.1* | 0.5 | 5.4 | tone 2.8 (1.8), course 2.1 (1.2) |
| Conga | 1.4 | 1.0 | 0.4 | 4.0 | modulation 1.9 (0.7), course 1.9 (0.9) |
| Wood block | 1.6 | 1.2* | 0.4 | 6.0 | noise 2.1 (0.7), modulation 1.3 (0.5) |
| Closed hat | 1.1 | 0.8 | 0.4 | 4.6 | tone 2.4 (1.3), modulation 0.9 (0.5) |
| Banjo | 2.0 | 1.7 | 0.4 | 5.3 | modulation 3.1 (1.7), noise 2.8 (1.7) |
| Crash cymbal | 2.0 | 1.8* | 0.3 | 4.7 | course 2.1 (1.5), level 5.0 (2.6) |
| Alto saxophone | 1.7 | 1.5 | 0.3 | 6.5 | joins 2.5 (1.0), release 4.0 (2.1) |
| Steel guitar | 1.5 | 1.2* | 0.2 | 3.9 | attack time 0.9 (0.4), noise 1.5 (1.0) |
| Tambourine | 1.7 | 1.5* | 0.2 | 4.6 | tone 2.5 (1.7), noise 1.7 (0.7) |
| Accordion | 1.4 | 1.2 | 0.2 | 8.9 | tone 5.0 (3.9), noise 0.9 (0.4) |
| Music box | 2.8 | 2.6 | 0.1 | 10.3 | course 5.1 (1.7), modulation 2.0 (0.8) |
| Open hat | 1.4 | 1.3* | 0.1 | 4.2 | noise 1.5 (0.7), course 2.1 (1.6) |
| Claves | 1.6 | 1.5* | 0.1 | 6.2 | attack shape 1.3 (0.7), modulation 1.7 (1.5) |
| Harmonica | 1.6 | 1.8 | -0.1 | 6.8 | unsteady 0.9 (0.4), attack shape 3.1 (2.7) |
| Cowbell | 1.6 | 2.2* | -0.6 | 5.1 | modulation 1.7 (0.8), course 2.0 (1.6) |

\* No second take of a note: from neighbouring keys or strengths, eased, or (piccolo) its family's.

Differences of a few tenths in *over* mean nothing. Three warnings. The accordion, harmonica and harmonium are played with one bank
of reeds, as recorded. Drums are held to the drum that was recorded, which may be tuned otherwise. And a recording's room counts as part
of it wherever it is louder than the hiss.

Not in the table, having no recording of their own: Djembe (its fit borrowed a small darbuka), Flugelhorn, Tonewheel organ, Clavinet, Brush snare, Church bell, Singing voices.

### Sources

- B. R. Glasberg and B. C. J. Moore, "Derivation of auditory filter shapes from notched-noise data", Hearing Research 47, 1990. The bands.
- E. Terhardt, "Calculating virtual pitch", Hearing Research 1, 1979. The threshold in quiet.
- V. J. J. P. van Heuven and M. P. R. van den Broecke, "Auditory discrimination of rise and decay times in tone and noise bursts", JASA 66, 1979. About a quarter for the attack; [paper](https://scholarlypublications.universiteitleiden.nl/access/item%3A2723023/view).
- S. McAdams, J. W. Beauchamp and S. Meneguzzi, "Discrimination of musical instrument sounds resynthesized with simplified spectrotemporal parameters", JASA 105, 1999. Which simplifications are heard; [paper](https://mcgill.ca/mpcl/files/mpcl/mcadams_1999_jasa.pdf).
- T. Tolonen and H. Järveläinen, "Perceptual study of decay parameters in plucked string synthesis", JAES 49, 2001. Decay times 25 to 40 % off went unheard; [abstract](https://www.aes.org/e-lib/browse.cfm?elib=10173).
- M. R. Schroeder, B. S. Atal and J. L. Hall, "Optimizing digital speech coders by exploiting masking properties of the human ear", JASA 66, 1979. Noise under a tone. The formula used, 14.5 dB and one more for each Bark, is as commonly quoted from it, not checked against the paper.
- T. Chi, P. Ru and S. A. Shamma, "Multiresolution spectrotemporal analysis of complex sounds", JASA 118, 2005. Rate and scale. Only the idea is used; the filters here are simple ones of our own.

These were read as abstracts, search extracts or second-hand, not in full.
