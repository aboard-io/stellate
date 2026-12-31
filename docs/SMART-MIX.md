# SMART MIX: how it works, and how we know

SMART MIX sets the level, EQ and dynamics of every track. This page says why it could never be shown to work, what was
changed, and what is measured.

## Why it went round in circles

Two things, both about testing.

- **It guessed how loud a part is.** First from a model of the whole engine, fitted again after every change to the engine;
  then from the notes. A guess like that is never finished, so the work was always on the guess.
- **It marked its own work.** The test asked SMART MIX's rule where each part had landed. The rule said "in place", 165
  times out of 165, whatever came out of the speakers. A second run moved nothing, which looked like proof.

A meter says otherwise. Of 43 songs, one a genre, the parts stood a middling 1.3 LU from where the rule had them, and one
in twenty was 6 LU out or more.

## What it does now

The notes say what a part is for. The ear says how loud it is.

1. **Listen briefly**, up to 24 seconds, with the tracks' compressors off.
2. **Decide.** The EQ and the dynamics come from the notes and the roles ([section 17.3](machine/mix.md#173-smart-mixs-eq-and-dynamics)),
   with each compressor's threshold set from what it will really hear.
3. **Set the faders.** A fader comes after a track's inserts, so a move of 3 dB is 3 dB. No searching.
4. **Let the lost parts through.** The first listen also keeps what each part has in each third of an octave, at each ear.
   From that it works out how much of each part stands out from the rest. A part that is lost gets, in this order: a dip of up to 4 dB
   (3 on drums and bass) in what covers it, or a lift of its own; then up to 3 dB over its place. A singer's and a lead's own EQ
   are left alone. A band already set, by hand or by an earlier run, is left alone. Where nothing is lost, nothing moves.
5. **Listen again**, up to 72 seconds, with everything in, and put right what the EQ and compressors moved. The Main strip's
   trim comes from the same listen.

A song with a console ([CONSOLES.md](CONSOLES.md)) is brought to the console's loudness and places, and keeps its EQ and its tools. There,
a part within 2 dB of its place stays, and so does the whole within 1 dB (`near`): a mix that is right is left as it is.

Then it stops. Two listens, never more: there is nothing in it to fit and no loop to be stuck in.

It does not play the whole song. It plays two bars at a time, out of scenes it has not heard, until each part has been
heard for 24 seconds of its own playing. Each scene counts for as many bars as the song gives it.

It listens in an engine of its own, off the page, with the song's own recordings and cards. A song takes 9 to 18 seconds
in the browser, and the music and the screen go on. If it cannot listen it goes by the notes. BUILD goes by the
notes too, so that a new song plays at once, and listens behind the music: the levels settle after ten seconds or so.

Code: `src/stellate88/SmartListen.cpp` (the ear), `SmartMix.cpp` (the places and the faders), `SmartClear.cpp` (what is lost), `ui/export-page.js` `listen`.

## Where each part goes

Against the drums, in dB:

| part | place | from |
|---|---|---|
| the singer | +4.5 | measured in engineers' mixes |
| the tune, when nobody sings | +2 | between the two; a judgement |
| drums | 0 | measured |
| bass | -1 | measured |
| a guitar that is not the lead | -1 | a judgement |
| a choir beside a singer | -1.5 | a judgement |
| a lead beside a singer | -2 | a judgement |
| keys | -3 | a judgement |
| pads | -4 | a judgement |
| anything else | -5 | a judgement |

The measured ones are from mixes made by working engineers: a lead vocal 2.7 LU under the whole mix, give or take 1.6; a
drum kit 6.5 to 8.5 under; a bass 8 to 9 under ([De Man, Leonard, King and Reiss, 2014](https://archives.ismir.net/ismir2014/paper/000293.pdf);
[De Man's thesis, 2017](http://www.brechtdeman.com/publications/pdf/PhD-thesis.pdf), table 6.1). SMART MIX had the voice a decibel
*under* the drums. A genre's profile still moves any of these.

## The judge

`tools/smart_lab.cpp` shares nothing with the mixer. It plays the whole song, not the mixer's bars. It has its own meter. And it
has a hearing model of its own: how much of each part's loudness comes through the others (the shape of Moore and
Glasberg's partial loudness). The mixer reckons with another, the Speech Intelligibility Index's (ANSI S3.5), so the one
does not mark the other's sums.

The judge had two faults of its own, now mended. It added the two ears together, so a guitar and its double, left and
right, covered each other. And it counted a part that never plays as buried.

    node tools/genre_eval_corpus.js DIR --every 12 --seeds 7
    build/s88smartlab --secs 400 --profiles DIR/corpus.json DIR/songs/*.json    # 10 min
    node tools/smart-mutants.mjs                                                # breaks SMART MIX eight ways
    build/s88smartmix                                                           # 40 s, one song, in ctest
    node tests/browser/run.mjs studio-balance                                   # 25 s, the button

The limits were written down before the code they judge. Three sets of songs, one song a genre, each with its own seed. The first
(43) was seen while this was built. The last (47, all but 7 of other genres) was run once, when it was finished:

| measured on the finished song | limit | by ear, first set | by ear, last set | by the notes, last set |
|---|---|---|---|---|
| how far a part lands from its place, 95 in 100 | 1 LU | 0.60 | 0.58 | 5.49 |
| the same, the worst part | | 1.50 | 0.77 | 12.92 |
| faders thrown at random first: how far the balance ends from where it did, 95 in 100 | 0.5 LU | 0.02 | 0.02 | 2.14 (a middle set of 40) |
| run a second time: how far it moves, 95 in 100 | 0.5 LU | 0.10 | 0.10 | 0.00 |
| the whole mix from its target, 90 in 100 | 1 LU | 0.88 | 0.99 | over 3 at 95 in 100 |
| parts lost under the others | half of what they are with nothing let through | 0 of 184 (2) | 1 of 197 (5) | 7 (as made 5) |
| how clearly singers and leads come through, the middle one | no less than with nothing let through | 0.38 (0.38) | 0.39 (0.39) | 0.42 |

In brackets: by ear with nothing let through. Singers and leads were a little clearer by the notes, which had them louder than it
knew. The weakest line is the whole mix: loud genres with a deep bass (dubstep, trap, at -9 LUFS) end up to 2 LU quiet, because
the limiter gives less back for each decibel in. It is not pushed further.

## What it does not know

- **Whether it sounds good.** It puts parts where it means to, and the hearing model says fewer are lost. Whether those places are
  right for a song is for a listener.
- **Which part matters.** It takes a singer to be the main one, else the lead. A role set by hand on a track is obeyed.
- **The balance inside a kit.** The kit is one part. Its pads stay as they are.
- **Automation in the Studio's lanes** on the knobs of a track's instrument: it hears the song without them.
- **Panning and reverb.** It sets neither. Engineers keep reverb about 14 LU under the mix (the same thesis); that is the next
  thing it could listen for.
