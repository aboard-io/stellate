# Show someone the machine in ten minutes

Use a window at least 1280 pixels wide, with the sound on. Serve the page first:

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
```

Open <http://127.0.0.1:8088/>. Learn and Compose opens over an empty song; choose the default song (**River**) to load the demo song.

## 1. A song (two minutes)

1. Press Play. The tracks run under the bars, with the chords above them and the video row available under **Rows**.
2. Open the **Video** tab in the drawer to see the picture follow the song.
3. Open **Library** (`/`), choose **Scripts** (or go to `#room:script/in`), and run `song.bpm value=118`. What a script runs is what the controls do.
4. Press Undo to put the tempo back.

## 2. A page that plays (two minutes)

Go to `#manual.first-song/in`. Press RUN on the first box, then the second. A beat, then a bass under it. Change an `x` in the drum line and run it again. The whole song is made this way, in five minutes.

## 3. The composer (one minute)

Open the song's menu, choose **Learn and Compose** (or pick a genre from **Library** or **Map**). Or go to `#manual.genres/in` and move the seed: the style stays and the tune changes.

## 4. A room (two minutes)

Go to `#studio:acid-line/in`. It asks for four kicks. Follow the first three steps and press PLAY. **Keep as my song** puts it on the timeline.

For someone who would sooner hit things, open `#studio:dub-cartridge/in` and press the four chords.

## 5. How it is made (two minutes)

Switch to **Map** (`#map`) to see the song from its clips to the Main strip, with the studios, the library and the manual under it, on one surface that you zoom, or open **Scripts** (`#room:script/in`) and open an effect such as Echo to read and edit the SPL that runs on the chip. Every sound, genre, room, and manual chapter has an address to send.

## 6. A phone (one minute)

Open `/?studio=acid` on a phone, or in a window 390 pixels wide. Tap steps, then slide the filter while it plays. [On a phone](IPHONE.md) has the rest.

## If something goes wrong

- **No sound.** A browser waits for a click before it plays. Press anything, then Play.
- **A mess.** Reload the page, or open the song's menu and choose the default song (**River**).
