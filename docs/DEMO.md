# Show someone the machine in ten minutes

Use a window at least 1280 pixels wide, with the sound on. Serve the page first:

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
```

Open <http://127.0.0.1:8088/>. Choose **Open a default song** on the start page to hear River.

## 1. A song (two minutes)

1. Press **Play**. Watch the play line cross the tracks. Open **Lanes** to show the chords.
2. Choose **Video** from the song menu to watch the film.
3. Press B and choose **Scripts**. Open a script or go to `#room:script/in`. Type `song.bpm value=118` in the command line and press Return.
4. Press Undo to put the tempo back.

## 2. A page that plays (two minutes)

Go to `#manual.first-song/in`. Under **Making a beat in SPL**, press **Hear**. Change an `x` in the drum line and listen again.

## 3. The composer (one minute)

Press B and choose **Genres**. Click a genre to replace the song. Press **Undo** to return. In `#manual.genres/in`, change the seed and listen for a different tune.

## 4. A room (two minutes)

Go to `#studio:acid-line/in`. It asks for four kicks. Follow the first three steps and press PLAY. **Keep as my song** puts it on the timeline.

For someone who would sooner hit things, open `#studio:dub-cartridge/in` and press the four chords.

## 5. How it is made (two minutes)

Choose **Map** (`#map`). Zoom in on the song to see its clips. Find the Main strip. Zoom out to see the studios, library and manual.

## 6. A phone (one minute)

Open `/?studio=acid` on a phone, or in a window 390 pixels wide. Tap steps, then slide the filter while it plays. [On a phone](IPHONE.md) has the rest.

## If something goes wrong

- If the page is silent, click it and press **Play**.
- To start over, choose **Start page** in the song menu and **Open a default song**.
