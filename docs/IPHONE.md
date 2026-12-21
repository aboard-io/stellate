# Stellate 88 on an iPhone

Start with [Acid](https://3.stellate.app/?studio=acid) to sketch a loop in Safari.
Install it on the home screen for offline use. For GarageBand or AUM, use
the [native app and Audio Unit](#2-the-xcode-way-an-ios-app-and-an-audio-unit).

## 1. The home-screen way (a web app)

### Put it on the phone

The icon opens the Studio, wherever it was added from. Acid and the other phone studios stay a link away and work offline too.

1. Open [Stellate](https://3.stellate.app/) in Safari. Hold the phone upright.
2. Choose **Share → Add to Home Screen**, then tap **Add**.
3. Open the new icon. Let the first download finish before going offline.

### Switch studios

Tap the little instrument beside **Save**. You can look
while the song plays. Stop playback before leaving the song. Tap the highlighted
instrument to go back without leaving the current studio.

**Acid** and **Pulse** each reopen their own draft. Switching clears Undo.
The floppy disk saves a named copy in **Files**.

### Make a variation

Tap the section number at the top right, then **Learn / Make a variation** in Acid or Pulse. You work
in the selected section of your current draft. Save a copy first if you
want to keep the draft exactly as it is.

1. Pick a drum and tap a step. If you already have a rhythm, tap **Next**.
   A long pattern can outlast the section. If a hit falls too late to
   play, the guide shows you the last step the section reaches.
2. Tap **Copy section**. The new section gets its own patterns. Changing
   a drum hit here leaves the original alone. Try **Repeat** to share patterns
   instead, then **Unlink** to make the second section independent.
3. Add or remove a hit in the copy. If the patterns match again, the
   guide tells you immediately.
4. Tap **Original**, wait for **Played**, then tap **Copy**. Listen for
   the drum and step named in the lesson. The white frames show the
   same step in both rhythms. Blue means a hit, dark means a rest.
   Watch the amber line reach the frame in each version.
   **Finish** returns to Sections. Try **Earlier** to hear the variation first.

**Skip** leaves the lesson and keeps your edits. **Undo** reverses each
edit, including the copy. Listening adds no Undo steps.

### Shape a part while it plays

In Acid or Pulse, choose a part and tap the instrument beside **Save**.
Open [Tape](https://3.stellate.app/?studio=tape),
[Oscillator](https://3.stellate.app/?studio=osc) or
[Grains](https://3.stellate.app/?studio=grains). These links
open your Acid draft. Add `&from=pulse` for the Pulse draft. The picker
stays in the current song.

Play the keyboard or tap a drum pad before adding anything. These controls
let you try a sound without writing a step. Hold a key with one finger
and drag a slider with another. The slider changes the song. **Undo**
takes back that change. Use **Pattern** to write notes again.

1. Choose a tool and tap **Add**. It affects the selected track in every
   section. Just looking through the tools leaves the song alone.
2. With a pattern playing, try **Tape Loop**. Tap **Short gaps**, then
   **Long gaps**. Listen for the spacing between echoes. The outlined
   **Length** slider shows the time for all four echoes in milliseconds.
   Tap **Loop / Free ms** and choose **1 bar** to put an echo on each
   beat. The four heads follow tempo changes. Choose **Free ms** to
   set the time by hand again.
3. Tap **On** to bypass the tool, then **Bypassed** to
   compare it with the same settings. **Remove** frees a slot.
4. Scroll to **Signal order**. Tap any of the three slots in use to edit
   that tool. **Pattern** returns to the notes without stopping playback.

The song keeps the chip programs and their settings. Each effect in
**Signal order** carries its studio's icon. Stop playback and tap
**Editor** to open a copy in the full editor for sample keyboards and
studies. In **Mix → Inserts**, pick the effect to try the same two
settings on a track, pad or group. Choose **More → Studios → All**
to see the choices again.

### Try Loss Studio

[Loss](https://3.stellate.app/?studio=loss) works on a separate copy of an
Acid or Pulse draft on this device. Tap **Loss** in the studio picker to
bring the song you're editing. Opening the link directly starts in **Files**.

1. Choose loop **1**. Raise the send for a track you've written. Leave the
   other sends at zero to hear what happens to one part.
2. Choose **On beat** or **On bar** for the start. Tap **Record / 1 bar** and
   choose a length from **1/16** to **4 bars**. For an uneven loop, drag
   **Sixteenths** to an exact count. **Next** sets the next recording.
   Tap **Capture** to start playback and record. If the song is already
   playing, capture waits for the beat or bar you chose. Red shows how
   much you've recorded. The white line follows playback across the
   original waveform. Tall ticks mark beats and short ticks mark sixteenths.
   To record two loops together, raise a send on each empty deck. Choose
   a length for each, then tap **Capture 1+2**. The numbers tell you which
   decks will record. The smaller **Capture 2** button records just loop 2.
   When every deck uses **On beat**, they start on the next beat. If any
   deck uses **On bar**, they wait for the next bar together.

   With two or more loops playing, watch the count under the waveform.
   Four lights count down the last beat. **Together** marks a shared start.
   Try three beats against one bar. The pattern repeats every three bars.
   **Starts stay apart** means the loops repeat without a shared start.
   The count includes soloed and muted loops while their clocks run.
3. Tap **Age tape** to hear the recording alone. Each pass through the deck
   becomes the input to the next. If the take is silent, check the Input
   meter, erase the take and capture a track that moves the meter.
   The reels follow the loop. The meters show the incoming mix and the copy.
   Raise **Song volume** to 25% to blend a little of the original back in.
   This leaves Solo and keeps all four recording sends at their set levels.
   At 0% you hear only the loops. **Loop 1 volume** adjusts just that return.
   Open **Machine**. Drag **Playback** to 50% to hear the loop an octave
   lower and twice as long. Try 200% for the opposite effect. The other
   tracks hold their tempo. Lower **Copy ips** to soften each new copy.
   Compare **Original**, **First** and **Latest**. **Match 1** and **Match now** bring the first and latest copies closer to the original volume. Choose **Freeze** to
   keep the pass you like. **Discard copies** takes you back to the recording.
4. On **LFO**, choose **Playback** and **3 beats**. Listen for the pitch
   to rise and fall against the beat. This works on **Freeze**, so the
   sound can move while you keep your favourite copy. The shared countdown
   hides while the speed moves. The other targets need **Recopy**.
5. Stop at the top and tap **Save**. Open **Files** to recall the recording,
   copies and settings. Save before leaving or reloading. Audio experiments
   have no automatic draft. The original Acid or Pulse draft stays separate.

### Update a studio

If the screen reports a missing chord helper, open [Repair Acid](https://3.stellate.app/?studio=acid&repair=1) online in the same browser. The player and chord tools now download together. Keep the site data so the studio can reopen your draft.

If Acid still shows **Bass / Drums / Song**, save your work and open [Refresh Acid](https://3.stellate.app/acid.html?studio=acid) in the same browser. Stay online until **303 A**, **303 B** and **808** appear. An older screen can appear briefly during the download. Keep the site data. It holds your draft and saved copies.

Leave the studio online while the new files download. If the update finishes during the first 45 seconds of an untouched launch, the studio reopens automatically. Older installations may need one extra visit to pick up this behavior.

Once you touch the controls, you choose when to update. **Files** shows the current build. A down arrow on **Files** means a new version is ready. Stop playback, then choose **Files → Update and reopen**. The studio saves the draft on this device and restores your selected section. Reloading clears Undo history. If the draft cannot be stored, use **Save** before closing.

### Make a loop in Acid

Acid opens on the song. One row stays in reach as you scroll. Use the
triangle to play, the circular arrow to loop the section, and the numbered
button at the right to get back to the section. Hover over a control with
a mouse to read its tip.

**Listen to a part.** Tap **303 A**, **303 B** or **808** to open the pattern.
The speaker inside each button mutes that part without changing which one
you edit. Tap **Solo** beside the step count to hear just that instrument.
Tap again to return to the mix. You can solo more than one part.

**Play a bass line.** Tap a step. Choose a pitch by tapping a stripe on a
white or black key. Higher stripes play higher octaves. Try moving from C2
to C3 on the same key. Blue marks the scale, amber marks your choice, and
the sounding pitch lights up. Tap the selected step for a rest. Tap it
again to bring back its pitch. **Slide** glides into this note, **Accent**
emphasizes it and **Tie** holds it longer.

**Give each instrument its own loop.** Open **303 A** and tap **−** beside
**16 steps** once. Keep the **808** at 16. Watch their amber markers in
the section preview. The bass now starts over one step earlier on each
pass. This is called polymeter. Tap the step count for quick lengths or
use **−** and **+** for any length from 1 to 256. Scroll down through the
whole pattern. Labels mark each group of 16 steps. A 256-step pattern spans
16 bars at the usual speed. If a longer pattern needs more room, its
current section grows with it. Each drum follows the 808 length until
you give it a separate loop of 1 to 256 steps. For example, set **Snare**
to 256 while the kit stays at 16. Scroll to the last row for steps 249–256.
The snare takes 16 bars to come back around while the kick repeats every bar.

**Bring a section back.** Tap the chain beside the copy button. With one
section this repeats it immediately. With several, choose the number you
want to hear again. It goes after the selected section. **Section 3 = 1**
means both use the same patterns. Editing either changes both. Each
appearance can have its own duration and transition. **Remove** takes
just that appearance out of the song.

Choose **Unlink** to give one appearance independent patterns in place.
Use **Copy** if you want to add an independent variation instead. Both
keep the chord sequence shared until you choose **Separate chords**.

**Give one drum a different length.** Choose **808**, then **Snare**.
Use **−** beside **Snare / 16 Steps**. The snare now wraps at 15 while
the other drums stay at 16. Tap **Kit** to link the snare to the 808 again.
Each section remembers its own lengths. A shorter row hides later hits
until you lengthen it again.

**See the loops together.** Tap the step count beside the instrument name.
Scroll past the length buttons. Each row shows a part, a drum with its own
length or a separate recorded move. The bars share a time scale. Press Play
and watch the amber marks return to the left edge at different times. Tap
any row to open its controls while the song keeps playing. The small section
preview marks the kit in amber and independently cycling drums in white.

**See where a section ends.** Set **303 A** to 15 steps. Tap the section number at the top right,
then tap the bar count between **−** and **+** below Transition. Choose **4**.
Four bars give you 64 steps. The 808 plays four whole loops of 16. The bass
plays four loops of 15 and starts again for four steps, shown in amber.
Tap the bass row to edit its length. The bar count sets when the song
moves on. The step count sets when one instrument starts over.

**Find where the loops meet.** Try 15 steps on **303 A**, 12 on **303 B**
and 16 on **808**. Tap a step count. These patterns line up on a bar line
every 15 bars. An eight-bar section restarts them before then. Tap **Fit
loops** to extend the section to 15 bars. Undo takes it back to eight.
The button only appears when a longer section can finish every loop
within the 256-bar limit. **Loop** lets the patterns run freely.

The length belongs to this part in this section. **Copy section** keeps
the lengths. **Add section** starts at 16 steps. In song playback, each new
section restarts its parts together. Shortening hides later notes. Extend
the pattern to see them again. If shortening would cut recorded moves,
choose **Cancel** to keep them or **Trim** to proceed. Undo restores them.

In the full editor, select the instrument and pattern, then change
**Notes → Steps**. On the small display use **Notes → Pattern → Steps**.
Find **Fit loops** in **Arrange → Song Order** or **Arrange → Section**
on the small display. It counts each assigned pattern at its own step
rate, including triplets. Tracks set to Rest do not count.

**Add drums.** Open **808** or start with [Pulse](https://3.stellate.app/?studio=pulse)
for drums alone. Tap a pad to hear it. Choose **Hit** to place or remove hits,
**Accent** to emphasize them or **Velocity** to adjust a single hit.
Swing affects the whole song. In Acid, the BOOM kit has kick, snare, clap, closed and open hats, tom, rim
and cowbell. Each pad has its own row of hits with its own loop length.

**Listen to one drum.** Tap **Snare**, then **Solo Snare**. Other pads dim.
Solo another pad to hear both drums together. **Mute Snare** silences the
snare even while soloed. These switches apply across all sections and leave
your hits intact. Tap each lit switch again to clear it.

**Shape a sound.** Each 303 has its own controls shared across sections.
Open **Filter env**. Start with **Sustain** at zero and raise **Env amount**.
Move **Decay** to hear the sweep take longer to settle. **Attack** sets the
time to reach the peak and **Release** sets how long the tail lasts after
you let go. Switch to **Volume env** to shape loudness instead. The graph
shows the four stages with a short held note.

**Change one section.** Select section 2. Under the piano, find **Resonance**. When the
button says **Part default**, dragging the line changes this 303 in
every section without its own resonance curve. Tap **Part default**
and choose **Set for Section 2** to give the second section its own
value. Drag anywhere along the flat line to adjust it.

If you used **Repeat**, the button can show **Sections 1, 2**. Both
sections hear the same moves. Choose **Unlink 2** to make independent
copies of all the parts in section 2 and edit the value there. The chords
stay shared. One **Undo** reverses the split.

**Sketch a sweep.** Double tap **Resonance** low on the left,
then high in the middle. Two amber handles appear. The white line rises
and falls back to the first handle. Play the section and watch the blue
stripe follow the sound. Drag a handle to change its height or timing.
Double tap a handle to remove it. **Reset** clears just this curve and
reveals the part setting again. **Undo** brings the curve back.

Swipe the envelope diagram, an empty part of the grid or a label between
controls to scroll. A slider keeps your finger until you lift it, even
if you cross the next row. Look at the opposite edge of the screen for
the larger value. Dragging a handle shows its step and value. For precise
edits with a keyboard, focus the graph and press
**Enter** to add a handle. Use **Left** and **Right** to choose a step,
**Up** and **Down** to change its value, and **Delete** to remove the
handle. Hold **Shift** to change the value in larger jumps.

**Loop the filter separately.** Tap the step count above the graph.
Try 15 steps against a 16-step bass. Hear the peak arrive one step
earlier each time. Set each curve from 1 to 256 steps, or tap **Follow**
to match the part. For a long sweep, leave the bass at 16 and set
Cutoff to 256. The bass repeats 16 times per sweep. The selected section
grows to fit, and Undo restores both lengths together. The chain icon means their lengths are linked.
Sketching works on Cutoff, Resonance, Env amount and Drive on either 303.

**Record a sweep.** Press **Record moves** to loop this section. Move a
slider and press **End take**. The steps you touched become handles.
Record again to overwrite steps. **Copy section** gives the copy its
own curves. **Clear take** removes all four curves for this part in this
section. Tap the lit loop arrow to resume song playback.

**Change the harmony.** Open **Chords** and set the key and scale. **Add
chord** shows triads whose notes all belong to that scale. In C minor,
choose **C MIN**. Tap the amber root to hear the chord. The blue keys
mark the other chord tones. Open **Quality**. The first group uses notes
in C minor. Each button shows the notes you’ll hear. Choose **major** in
the second group. Watch E flat move up to E while C and G stay put.
The button names E as the note outside the scale. **All roots** lets you start on any
note. Changing the key updates the choices and keeps existing chords intact.
During playback, green marks show the current chord on both keyboards.
You can edit a different chord while the play marker moves.

In the full editor, open **Chords** and tap **Add a chord** to put a
chord at the end. To insert one in the middle, open the chord just before
the gap and tap **Add after**. Both menus list the chords in your key
first. Tap the amber key to hear your choice or another key to move
the root. **Bass** changes the lowest note while keeping the root.

**Separate the chords.** New sections share chords with the section you
started from. **Chords** lists the sections that will change together.
Tap **Separate chords** to keep a copy just for this section. Try changing
its quality, then check the original. **Use chords from** links sections
again. You can also recover unused chords there. Key, scale and each
bass’s **Follow** setting apply to the whole song.

**Beats** sets how long the chord lasts. Each bass can follow the chords
independently. Leave **Follow** off to keep the pitches you entered.
The chord preview uses a polyphonic track so you can hear the tones together.
It leaves the bass steps alone.

**Build a second section.** Beside the section preview, tap **+**
for empty patterns or the **two pages** to start with independent copies of
the current patterns. Both insert after the selection and keep its bar count. Tap a section as the song plays to cue it at the next bar.
Tap another number to keep the same instrument open as you move between sections.
Blue shows where you’re editing. An amber line marks the section you hear.
For longer songs, the row shows up to five nearby sections. Tap the section number at the top right
to return to the selected section without interrupting playback. The number buttons sit under the selected section.

**Reuse one part.** Open a part in the destination section and tap
**Copy from**. Choose **This song** or **Saved loops**. For example, open
**303 B**, choose **Saved loops**, tap a saved song and select **From 303 A**.
Tap the miniature pattern for the section you want. Empty patterns are grey.
If the destination already has edits, confirm the replacement or cancel.

The copy includes Mangles and filter moves. The destination keeps its sounds,
tempo, chords, other parts, bar count and transition. Tap **Undo** to restore
the previous pattern. You can also start in **Files** with a part open.
Choose a saved song and tap **Copy into** followed by the part name.

**Vary a repeat.** Copy a section, open **808** in the copy and tap
**Mangles → Add mangle → Leave gaps**. Raise **Chance**. Which hits still
land on the beat? Tap the power button to compare with your original steps.
The Mangle changes how this part plays in the copy. Your steps stay put.

**Transition** affects all parts in this section. Pick a move, then drag
**Duration** to choose how many beats it lasts. Drag **Start beat** to
move it earlier. The amber strip under the pattern shows where you’ll
hear it. Slide all the way right to pin it to the end. Tap **Listen from
bar** to play from just before the change and into the next section.
If a loop is playing, the song starts on the next bar. **Earlier** and
**Later** move a section with its transition.

Acid keeps a draft on this device. **Save** makes a separate copy in Files.
Choose **Files** and tap a copy to reopen it or insert one section with
the current sounds and tempo. **Files → New draft** clears the draft after confirmation.
**Full editor** opens Notes for an unfolded pattern or Arrange for a
collapsed section. Further edits there are separate from the Acid draft.

The [Acid link](https://3.stellate.app/?studio=acid) works on larger screens
too. Use [the full editor](https://3.stellate.app/?lores=1) to go straight
to the original phone layout. The native app and Audio Unit still use it.

### Good to know

- **The silent switch.** On recent iOS the app asks to play through the ring/silent switch, like a music app.
  On older iOS, if there is no sound, flip the switch on the side of the phone to ring.
- **Leaving and coming back.** When you switch to another app the sound pauses; it comes back when you return.
  If iOS wants a fresh tap first (after a phone call, for example), the next tap brings it back.
- **No background playing.** A home-screen web app stops when it is not on screen. The Xcode app keeps playing.
- **Updates.** When a new version is published, the app picks it up the next time it is opened with internet.
  If it looks stale, close it fully (swipe it away in the app switcher) and open it again.
- **Your songs.** Songs saved in the web app live in that app's own storage on the phone. Export a floppy PNG
  (FILES > EXPORT) to keep a copy anywhere. Deleting the home-screen icon deletes its storage.
- On an Android phone: open the address in Chrome, then menu > **Install app**.

---

## 2. The Xcode way (an iOS app and an Audio Unit)

### What you get

- **STELLATE 88.app** on the phone. Full screen, landscape, LO-RES on a phone and HI-RES on an iPad. Keeps
  playing in the background and with the screen locked. Plays along with other apps' sound. MIDI keyboards
  plugged in by USB (or connected by Bluetooth in iOS settings or another app) play it. Songs, presets and
  exports go to **Files > On My iPhone > STELLATE 88**. FILES > IMPORT and EXPORT use the iOS file picker, so
  floppy PNGs and WAV samples come and go through iCloud Drive, AirDrop, a USB stick and other apps.
- **The STELLATE 88 Audio Unit** inside it. GarageBand, AUM and other hosts find it once the app has been
  opened once.

### What a first-timer does, step by step

The steps marked **(done)** are already done on your Mac.

1. **Install Xcode** from the Mac App Store. It is big (more than 10 GB). **(done: Xcode 27.2)**
2. **Point the command-line tools at it.** In Terminal:
   `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` then `sudo xcodebuild -license accept`.
   **(done)**
3. **Open Xcode once** and let it install its extra parts. If it offers to download the **iOS** platform
   (the simulator and the device support), say yes. **(done: the iOS 17 simulator is there)**
4. **Sign in to your Apple ID in Xcode.** Xcode > **Settings** (Cmd+,) > **Accounts** > the **+** at the bottom
   left > **Apple ID**. Use the Apple ID of your developer account. You should see the team
   **Paul Ford** listed with the role **Admin** or **Account Holder**. **(probably done, since you signed Mouse
   Party; check it is still there)**
5. **Make the Xcode project.** In Terminal, in this repository:

   ```sh
   cmake -B build-ios -G Xcode -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_DEPLOYMENT_TARGET=16.0
   open build-ios/emuvst.xcodeproj
   ```

   The first run downloads JUCE (a minute or two). The project already has your team (`4984LAJC8A`) and the
   bundle id `io.github.ftrain.stellate88` set, with automatic signing.
6. **Plug the iPhone into the Mac** with a cable. Unlock the phone. If the phone asks **Trust This Computer?**,
   tap **Trust** and type the phone's passcode.
7. **Turn on Developer Mode on the phone.** iPhone **Settings > Privacy & Security**, scroll to the bottom,
   **Developer Mode**, turn it on. The phone restarts. After the restart, unlock it and tap **Turn On** in the
   box that appears. (Developer Mode only shows up in Settings after the phone has been plugged into a Mac
   running Xcode at least once. If it is not there, do step 6 first, wait a minute, and look again.)
8. **Pick the scheme and the phone.** In Xcode's toolbar at the top there are two menus side by side. In the
   left one (the scheme), pick **STELLATE88_Standalone**. In the right one (the destination), pick your iPhone
   by name, under **iOS Device**. (The first time, Xcode spends a few minutes "preparing" the phone. Wait for it.)
9. **Check the signing.** In the left column, click the blue project icon at the top (**emuvst**). In the middle,
   under **TARGETS**, click **STELLATE88_Standalone**, then the **Signing & Capabilities** tab.
   - **Automatically manage signing** is ticked.
   - **Team** says **Paul Ford**. If it says "None", pick it from the menu.
   - **Bundle Identifier** is `io.github.ftrain.stellate88`. You can keep it. If Xcode says it is taken, change
     it to something only you would use, like `io.github.ftrain.stellate88app`.
   - Do the same for the target **STELLATE88_AUv3** (the Audio Unit). Its bundle id must start with the
     app's, plus a dot: `io.github.ftrain.stellate88.stellate88AUv3`. Keep that.
   - Any red error here is a signing problem: see the troubleshooting below.
10. **Run.** Press the **Play** button (triangle) at the top left, or Cmd+R. Xcode builds (several minutes the
    first time), copies the app to the phone, and opens it. You see the start-up screen, then LO-RES:

    ![The app starting, in the iPhone simulator](ios/simulator-boot.png)
    ![The app in LO-RES, in the iPhone simulator](ios/simulator-lores.png)

    **Debug is slow to start.** Xcode's Run builds the Debug version, which takes half a minute or more to get
    past the start-up screen. For a normal speed: Product > Scheme > **Edit Scheme…** > **Run** > **Build
    Configuration: Release**. (Debug builds let Safari's Web Inspector see the page: Safari > Develop > your
    phone > STELLATE 88.)
11. **If the phone says "Untrusted Developer"**: on the phone, **Settings > General > VPN & Device Management**,
    tap your developer name under **Developer App**, tap **Trust "Apple Development: …"**, tap **Trust** again.
    Then open the app from the home screen. (With a paid account this usually does not appear.)

To change the bundle id or team for good (so every new `cmake` run uses yours), pass them when you make the
project, or edit the top of `cmake/ios.cmake`:

```sh
cmake -B build-ios -G Xcode -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_DEPLOYMENT_TARGET=16.0 \
      -DS88_BUNDLE_ID=io.github.ftrain.stellate88 -DS88_DEVELOPMENT_TEAM=4984LAJC8A
```

Leave `S88_DEVELOPMENT_TEAM` empty (`-DS88_DEVELOPMENT_TEAM=`) to pick the team in Xcode instead.

### The simulator (no phone, no signing)

```sh
cmake --build build-ios --config Release --target STELLATE88_Standalone -- -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO
xcrun simctl boot "iPhone 15"
open -a Simulator
xcrun simctl install booted "build-ios/STELLATE88_artefacts/Release/Standalone/STELLATE 88.app"
xcrun simctl launch booted io.github.ftrain.stellate88
```

Or in Xcode: pick an iPhone under **iOS Simulators** in the destination menu and press Run.

### Free versus paid Apple account

| | Free Apple ID | Paid Apple Developer Program ($99 a year), which you have |
|---|---|---|
| Run on your own phone | Yes | Yes |
| How long the app lasts | **7 days**, then it will not open until you press Run in Xcode again | **1 year** |
| Devices | A few of your own | Up to 100 iPhones a year, by device id |
| Background audio, AUv3, Files | Yes | Yes |
| App Groups, iCloud | No | Yes |
| **TestFlight** (send a link, friends install) | No | Yes: up to 10,000 testers by email or a public link; each build lasts 90 days |
| **App Store** | No | Yes, after Apple's review |

**TestFlight**, when you want to share it: in Xcode, choose **Any iOS Device (arm64)** as the destination, then
**Product > Archive**. When the Organizer window opens, **Distribute App > TestFlight & App Store**, and follow
the steps. The first time, you make an app record on **appstoreconnect.apple.com** (My Apps > + > New App) with
the same bundle id. After Apple's quick automatic check (usually less than an hour), add testers in the
TestFlight tab. They install Apple's **TestFlight** app and tap your link.

**The App Store** is the same archive, sent for review instead, plus a description, screenshots, an age rating
and a privacy form (STELLATE 88 collects nothing).

**A licence to check before TestFlight or the App Store:** the app is built on JUCE, which is free under the
AGPLv3 (your app's source must then be open under the AGPLv3 too) or under a paid JUCE licence. Putting it on
your own phone is fine either way; giving it to other people is where the choice matters. See juce.com/get-juce.

### Using the Audio Unit in GarageBand

1. Open the STELLATE 88 app once (this registers the Audio Unit with iOS). You can close it again.
2. Open **GarageBand**, start a new song, swipe through the instruments to **External** (or **Audio Units
   Extensions**; the name changes between versions), tap **Audio Unit Extensions**.
3. Pick **STELLATE 88**. Its screen appears in GarageBand (tap the plugin's icon or name at the top left to open
   it full size). GarageBand's keyboard plays it; record as for any GarageBand instrument.
4. GarageBand's tempo drives STELLATE 88's sync. The song you build in it is saved inside the GarageBand project.

### Using the Audio Unit in AUM

1. Open the STELLATE 88 app once. Open **AUM**.
2. Tap **+** on a new channel > **Audio Unit Extension** > **Instruments** > **STELLATE 88**.
3. Tap the plugin's slot to open its window. Add a MIDI source with the channel's MIDI button (AUM's keyboard,
   a hardware keyboard, or another app).
4. AUM's transport and tempo drive the sync. Save AUM's session to keep the song.

Inside a host the Audio Unit keeps its song with the host's project. Its FILES page uses its own private folder
(an Audio Unit cannot see the app's). Use EXPORT to get a floppy PNG out to iCloud Drive or Files, and IMPORT to
bring one in.

### Troubleshooting

**"Signing for 'STELLATE88_Standalone' requires a development team."**
Pick **Paul Ford** in **Signing & Capabilities > Team** for both targets (app and AUv3). If no team is in the
menu, you are not signed in: Xcode > Settings > Accounts.

**"Failed to register bundle identifier" / "The app identifier … cannot be registered to your development team
because it is not available."**
Someone (maybe you, on another team) already used that bundle id. Change it, in both targets: the app to, say,
`io.github.ftrain.stellate88app`, the AUv3 to that plus `.stellate88AUv3`. Or re-run cmake with
`-DS88_BUNDLE_ID=…`, which changes both.

**"No profiles for 'io.github.ftrain.stellate88' were found."**
Xcode has not made the provisioning profile yet. Make sure **Automatically manage signing** is ticked and the
phone is plugged in and chosen as the destination, then press Run again. From Terminal, add
`-allowProvisioningUpdates` to `xcodebuild`.

**"Embedded binary is not signed with the same certificate as the parent app" / "The bundle identifier of the
app extension must be prefixed by the bundle identifier of the containing app."**
The AUv3 target has a different team or a bundle id that does not start with the app's. Fix it in **Signing &
Capabilities** for STELLATE88_AUv3, or re-run cmake (which sets both from `S88_BUNDLE_ID`).

**"Could not launch 'STELLATE 88'. Unable to launch … because it has an invalid code signature, inadequate
entitlements or its profile has not been explicitly trusted by the user." / "Untrusted Developer".**
On the phone: **Settings > General > VPN & Device Management > Developer App >** your name **> Trust**.

**"Developer Mode disabled" / Xcode says the phone is not available.**
Turn on Developer Mode (step 7). Unlock the phone; keep it unlocked while Xcode installs.

**"iPhone is busy: Preparing iPhone for development" for a long time.**
Normal the first time with a new iOS version: Xcode copies debugging support from the phone. Leave it 5 to 10
minutes. Unplugging and replugging helps if it hangs.

**"The app has expired" / it will not open after a week.**
That is the free account's 7-day limit. With the paid account (yours), a development build lasts a year.
Either way: plug in, press Run again.

**"This device is not registered."**
With automatic signing Xcode registers the phone itself the first time you run on it. If it does not, open
developer.apple.com > Certificates, IDs & Profiles > Devices > +, and add it by its UDID (Xcode > Window >
Devices and Simulators shows it).

**No sound.** Check the volume and that nothing else holds the audio (a call). Put the phone's silent switch to
ring if the web app is silent. In the app, leave and come back.

**The Audio Unit is not in GarageBand's list.** Open the STELLATE 88 app once, then quit and reopen GarageBand.
If it still is not there, restart the phone.

---

## For the developer: what is where

For a web build, run `node tools/build_pwa.mjs build/pages` and serve the
contents of `build/pages` over HTTPS or localhost. The [startup check](ARCHITECTURE.md#web-startup)
covers installation, offline launch and handoff to the editor. The
[Pages workflow](../.github/workflows/pages.yml) also uses this build.

- `ui/manifest.webmanifest`, `ui/sw.js`, the tags at the top of `ui/machine.html`: the web app.
  `tools/build_pwa.mjs` makes the deployable folder (the service worker's file list and version);
  `.github/workflows/pages.yml` publishes it (by hand only).
- `tools/make_app_icons.mjs` draws every icon (web, iOS) from `tools/icons/app.mjs` (the start-up screen's badge
  and 88, on the icon pen). `--check` tells if they are stale.
- `cmake/ios.cmake`: the iOS project (bundle id, team, orientations, background audio, Files, the AUv3).
  `src/stellate88/Plugin.cpp` has the few iOS differences: where the big audio files are (the app's folder; the
  AUv3 reads the app's), Documents instead of ~/Music, the document picker for IMPORT and EXPORT, no forced
  aspect ratio, and the status sent only once the page is up. `src/stellate88/IosWebView.mm` hands the page the
  whole screen (no automatic safe-area insets; `ui/machine.html` keeps clear of the notch itself), turns off
  scrolling and zoom, and lets Safari's Web Inspector see a Debug build.
- `ui/os/lores/lo-frame.js` `LO.startMode`: the plugin on an iPhone opens in LO-RES (an iPad in HI-RES).
- The audio session (JUCE): Playback category, mixing with other apps (`-DS88_IOS_MIX_WITH_OTHERS=OFF` to take
  the sound for itself), interruptions (a call, Siri) stop and restart the audio. CoreMIDI inputs are opened
  automatically in the app; in a host, the host routes MIDI.
- Not done: Bluetooth MIDI pairing from inside the app (pair in another app or in AUM), and sharing songs between
  the app and the Audio Unit (that needs an App Group, a paid-account capability; `APP_GROUPS_ENABLED` in
  `cmake/ios.cmake`).
