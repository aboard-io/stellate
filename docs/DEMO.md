# Show someone the machine in ten minutes

Use a window at least 1280 pixels wide, with the sound on. Serve the page first:

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
```

Open <http://127.0.0.1:8088/>. RIVER is loaded and nothing has to be set up.

## 1. A song (two minutes)

1. Press PLAY. Eight tracks run under the bars, with the chords above them and a picture in the VIDEO row.
2. Press STAGE on VIDEO. The duck and the words follow the song.
3. In the REPL line at the top, type `bpm 118` and Enter, then `track bass ; vol 40`. What you type is what the buttons do.
4. Press the arrow at the top left twice to undo both.

## 2. A page that plays (two minutes)

Go to `#/docs/first-song`. Press RUN on the first box, then the second. A beat, then a bass under it. Change an `x` in the drum line and run it again. The whole song is made this way, in five minutes.

## 3. The composer (one minute)

Open SONG, Compose, Step by step, from a genre. Pick one the person likes. Or go to `#/docs/genres` and move the seed: the style stays and the tune changes.

## 4. A room (two minutes)

Go to `#/open/room/acid-line`. It asks for four kicks. Follow the first three steps and press PLAY. **KEEP AS MY SONG** would put it on the timeline.

For someone who would sooner hit things, open `#/open/room/dub-cartridge` and press the four chords.

## 5. How it is made (two minutes)

Go to `#/source/effects/echo`. This is the whole echo, and the machine runs these lines. Change a number and press APPLY LIVE. Every sound, genre, picture and song in the Library has a page like this, and an address to send.

## 6. A phone (one minute)

Open `/machine.html?studio=acid` on a phone, or in a window 390 pixels wide. Tap steps, then slide the filter while it plays. [On a phone](IPHONE.md) has the rest.

## If something goes wrong

- **No sound.** A browser waits for a click before it plays. Press anything, then PLAY.
- **A mess.** Reload the page. If a song was left open from before, use SONG, Open, The demo song.
