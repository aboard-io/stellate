# Stellate 88 on a phone

On an iPhone or iPad you can use it as a web page kept on the home screen. For a first loop, open [Acid](https://stellate.app/daw/?studio=acid) in Safari.

### Put it on the phone

1. Open [Stellate](https://stellate.app/daw/) in Safari. Hold the phone upright.
2. Choose **Share**, **Add to Home Screen**, then tap **Add**.
3. Open the new icon. Let the first download finish before you go offline.

The icon opens the Studio. On an Android phone, open the address in Chrome and choose **Install app** from its menu.

| Address | For |
| --- | --- |
| [/](https://stellate.app/daw/) | The whole song, as on a computer, on a narrow screen |
| [?studio=acid](https://stellate.app/daw/?studio=acid) | Two bass machines and drums, a step at a time |
| [?studio=pulse](https://stellate.app/daw/?studio=pulse) | Drums alone |
| [?studio=loss](https://stellate.app/daw/?studio=loss) | Recording loops and wearing them out |

The three studios are also in the Library, under **Studios**. They are the same page on a phone and on a computer.

### Make a loop in Acid

Acid opens with a short loop: two bass lines, **ACID A** and **ACID B**, and drums, **BOOM**.

1. Tap **Play**. The step that sounds is lit.
2. Choose **ACID A** and tap an empty step. It gets a note.
3. Tap a key of the piano to change the note, or drag the step up or down. **Octave** moves it by twelve keys.
4. Choose **BOOM**. Tap a pad to choose a drum, then tap its steps.
5. Back in **ACID A**, drag the dot in the filter pad while it plays.

Tap the chosen step again to make it a rest. **Add note** brings it back. **Slide** glides into a note, **Accent** hits it harder and **Tie** holds it. **Mute** silences the part and **Solo** plays it alone.

**Give each part its own length.** Set **Steps** to 15 for ACID A. Its line now comes round a step early each time, against drums of 16. A part can be 1 to 256 steps. Each drum can have a length of its own too, or stay **As the kit**. If a longer section would let the parts finish together, a button there makes it so.

**Shape a sound.** Raise **Env amount**, then open **Envelopes** and move **Decay**.

**Draw a sweep.** Tap **Record moves** and move the filter while it plays. Tap **Stop recording** when you have it. The section repeats what you did. To draw it instead, open **Draw a curve** and choose a control. The curve can have its own length: try 15 steps against 16. **Clear moves** takes the curves off this part.

**Change the chords.** Open **Key and chords**. **Add a chord** offers chords whose notes are in the key, or on any root. **Parts that follow the chords** says which parts move with them. **Give this section its own chords** separates it from the others.

**Change the notes, or add an effect.** **Changes** has quick ways to vary a part, such as leaving gaps. **Effects** holds the effects on it, as many as you like.

**Add a section.** **Add** makes an empty one after this one. Open **Section** for the rest: **Copy section** makes one to change on its own. **Repeat section** plays this one again, so a change to either changes both, and **Unlink** parts them. Tap a section while the song plays and it comes next.

**Borrow a part.** Open **Copy a pattern here** in the part you want to fill, and choose a pattern of this song.

**Join two sections.** In **Section**, choose a **Transition at the end**. **Hear the ending** plays the join.

Your work is kept on the phone as you go. **Keep as my song** puts it in place of the song open in the Studio, and Undo there brings yours back. **Start over** clears the draft. It asks for a second tap.

### Make a variation

Tap **Make a variation**, at the foot of Acid or Pulse. It works on the section you have open, in four steps.

1. Pick a drum and tap a step. If you have a rhythm, go on.
2. Tap **Copy section**. The copy has its own notes.
3. Add or remove a hit in the copy.
4. Play **Original**, then **Copy**, and listen for the step that differs.

**Next** lights when a step is done. **Close** leaves and keeps your changes. **Undo** takes them back one at a time.

### Try Loss Studio

Loss works on a copy of an Acid or Pulse song from this phone, so the song itself is safe. Make one first. Then tap **Wear it out in Loss**, or open Loss and choose the song to start from.

1. Choose **Loop 1**. Under **What to record**, raise one part.
2. Choose **How long**, and whether to start on the bar or the beat. Tap **Capture**. Red shows how much is recorded.
3. Tap **Age the tape**. Each turn copies the last copy. **Hear the original** compares them. **Freeze this pass** keeps the one you like, and **Discard the copies** goes back to the start.
4. Under **The machine**, choose another machine or change its settings. The line under it says what to listen for.
5. Raise **Song volume** to hear a little of the song under the loop.

Raise a part on two empty loops and tap **Capture together** to record both. Try three beats against one bar. [Scenes and loss](SCENES-AND-LOSS.md) has more on what the wear does.

The recordings are kept on this phone. **Keep as my song** brings the song and its recordings into the Studio.

### Update

Opened online, the app fetches a new version by itself. When it says **Update ready**, reload the page. Your song and your drafts are kept.

An icon you added from 3.stellate.app opens a page that shows you the way here. Songs saved there stay in that browser. Do not clear that site's data.

### Good to know

- **No sound.** Turn the volume up and tap the screen once. On an older iOS, turn the silent switch to ring.
- **Leaving the app.** The sound stops while another app is in front.
- **Your song** is kept in the icon's own storage. Deleting the icon deletes it. The **SONG** menu saves it as a file, or as a picture with the song in it.
- **The Studio on a small screen** has [a chapter in the manual](../ui/docs/phone.md).

## For the developer: what is where

For a web build, run `node tools/build.mjs web` and serve the
contents of `dist/web` over HTTPS or localhost. The [startup check](ARCHITECTURE.md#web-startup)
covers installation and offline use. The
[Pages workflow](../.github/workflows/pages.yml) also uses this build.

- `ui/manifest.webmanifest`, `ui/sw.js`, the tags at the top of `ui/index.html`: the web app.
  `tools/build.mjs web` makes the deployable folder (the service worker's file list and version);
  `.github/workflows/pages.yml` publishes it (by hand only).
- `node tools/build.mjs ios` builds the app itself for the simulator ([the apps](TARGETS.md#the-mac-and-iphone-apps)).
  For a phone, run it once, open `build/ios/emuvst.xcodeproj`, choose your team under **Signing & Capabilities** of
  the target Stellate, pick the phone and press Run.
- `tools/make_app_icons.mjs` draws every icon (web, iOS) from `tools/icons/app.mjs`. `--check` tells if they are stale.
