# Consoles

A console mixes a song the way a kind of record is mixed. It sets each part's level, place, tone, compression and
rooms, and the master, as one undo step. Everything it sets is an ordinary control you can change afterwards.

On the [DAW page](DAW.md), open **Mix** and choose one on the **Console** card. **Amount** goes from your mix to the
console's. **What it does** says what happens to each part and why. **No console** puts back what was there. Anything you
changed since stays.

| Console | The kind of record | What you hear |
|---|---|---|
| Dry layers | Los Angeles, mid 1970s | The voice in front, bass and kick in the middle, each guitar on a side, little room |
| Small desk | Detroit, mid 1980s | Kick and bass lead, almost everything in the middle, one echo, tape and desk pushed |
| Radio orchestra | New York, about 1939 | One channel. Players sit in a short room, and distance makes them softer and less direct |

A console is a study of a method. It does not copy a record, and nobody it draws on has endorsed it.

## What is known and what is judgement

**No setting in a console was measured from a record.** The facts below come from interviews and documents. The decibels
in the data are our judgement, helped by the published figures in [the study](MODEL-EVERYTHING.md#mixing).

**Dry layers** draws on the engineers of Fleetwood Mac's *Rumours*, [interviewed in 1978](https://www.worldradiohistory.com/hd2/IDX-Audio/Archive-REP-IDX/IDX/70s/Recording-1978-04-OCR-Page-0027.pdf)
and [in 2007](https://www.soundonsound.com/techniques/classic-tracks-fleetwood-mac-go-your-own-way).
- Reported: a very dead room, close microphones, direct bass, backing voices bounced to a pair, a lift at 400 Hz on most
  voices, and up to +6 dB at 10 kHz on acoustic guitar.
- Not all of it was dry: the drums of "Go Your Own Way" were in a live room.
- Not found: where voices were placed, compressor settings, or which reverbs were used. Ours are guesses.

**Small desk** draws on Juan Atkins and Model 500's ["No UFO's"](https://www.soundonsound.com/techniques/classic-tracks-model-500-no-ufos).
- Reported: a basement with an 8-track and a 16-channel board, few machines, one reverb, delay on the voice, mixed to a
  home two-track.
- Not found: which desk, how hard it was driven, or any account of mixing by mutes. Pushing the desk and the near-mono
  picture are our reading of the sound.

**Radio orchestra** draws on Arturo Toscanini's NBC broadcasts from Studio 8-H.
- Reported: a studio of [78 by 132 by 30 feet](https://www.worldradiohistory.com/ARCHIVE-RCA/RCA-Miscellaneous/The-House-That-Radio-Built-Radio-CIty.pdf),
  about 8,750 m³. An RCA engineer called it [short, dry and clean](https://www.worldradiohistory.com/Archive-All-Audio/Archive-High-Fidelity/50s/High-Fidelity-1956-Apr.pdf).
  First violins and cellos sat left, violas and second violins right.
- Disputed: one microphone or three.
- Not found: a measured decay. The 0.65 to 1.2 s often quoted belongs to other, smaller studios. Our 1.1 s is a guess.

## How it works

1. SMART MIX reads the notes and says each part's role and loudness. Nothing is rendered.
2. `ui/presets/heard.json` corrects that for each sound. It holds how much louder a sound is than its notes suggest,
   measured from 516 songs.
3. The console finds a part for each track, by a word in the sound's name, then by role, then `ANY`.
4. `ui/consoles.js` turns decibels, hertz, milliseconds and seconds into this mixer's settings.
5. Each track keeps what it had in `mixWas`, so the console can be turned, changed or taken off.

A console with a hall uses [Barron's model](https://www.akutek.info/Papers/MB_ConcertHall_SoundLevels.pdf): from the
seat, the room's size and its decay, it works out how loud the player is and how much of the room is heard. The room is
taken 4.8 dB lower, because a figure-of-eight microphone picks up a third of it.

A console replaces the desk's own tools on a track (COMPRESSOR, TRANSIENT, TAPE, EXCITER) and the three send effects. It
keeps every other insert, and any compressor keyed by another part.

## Adding one

Add an entry to `ui/presets/consoles.json`. It needs no code.

| Field | What it is |
|---|---|
| `name`, `place`, `era`, `method`, `about` | What it is called and what it is |
| `parts[]` | `for`: words of a sound's name, or roles in capitals (`DRUMS BASS LEAD VOICE PAD KEYS ANY`). `is`, `why`: its name and reason |
| `parts[].level`, `pan`, `width`, `dynamics` | dB against the front part; -100 to 100, or a list used in turn; %; % |
| `parts[].eq` | `low` [dB, Hz], `mid` [dB, Hz, Q], `high` [dB, Hz], `cut` Hz |
| `parts[].squeeze` | `ratio`, `over` (dB above the part's own loudness), `attack` and `release` in ms, `mix` % |
| `parts[].wet` | How loud each space is, in dB against the part |
| `parts[].seat` | [metres right, metres away], for a console with a `hall` |
| `pads` | The same for `kick snare hat cymbal tom other` in a kit |
| `spaces[]` | Three at most: `name`, `type`, and `seconds` for a reverb or `div` for an echo |
| `hall` | `space`, `seconds`, `volume` in m³, `mic` [x, y, z], `near`, `trim` |
| `master` | `width glue tape desk ceiling monoHz monoBass eq loudness` |
| `measures` | The range each figure should fall in |

A genre names one with `console: "Dry layers"`, and a new song in that genre starts through it. COASTROCK, SOFT ROCK and
YACHT ROCK name Dry layers. TECHNO and BLEEP TECHNO name Small desk. A genre made from another does not inherit it.

## Testing one

    cmake --build build --target s88genreeval
    node tools/console_lab.mjs /tmp/lab --genres "COASTROCK,TECHNO" --seeds 7 --parts --clips /tmp/clips

It renders each song plain and through each console, and shows every figure outside its range. `--parts` shows how
far each part landed from where the console asked. The clips of one song are all at one loudness.

    node tests/consoles.test.mjs

## What it measured

- **Sound loudness.** On 57 songs not used to learn it, the parts of a song stood 4.8 dB from where SMART MIX's rule put
  them, and 2.9 dB once each sound's own loudness was counted. The sounds were ones it had met.
- **The consoles on six songs they were not tuned on**, 18 renders and 84 figures: 17 fell outside their range. Twelve of
  those were overall loudness, by 2.6 dB at most. Four were peak to loudness and one was width.
- **Where each part landed.** Most are within 3 dB of what the console asked. The worst were a sub bass 8.5 dB low, partly
  because loudness meters hear little that deep, and a synth 8.6 dB low.
- **Nobody has judged them by ear yet.** In range is not the same as good.
