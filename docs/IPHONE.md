# Stellate 88 on a phone

On an iPhone or iPad you can use it as a web page kept on the home screen, or build it as an app with Xcode. The app also gives GarageBand and AUM an instrument to play. For a first loop, open [Acid](https://3.stellate.app/?studio=acid) in Safari.

## 1. The home-screen way (a web app)

### Put it on the phone

1. Open [Stellate](https://3.stellate.app/) in Safari. Hold the phone upright.
2. Choose **Share**, **Add to Home Screen**, then tap **Add**.
3. Open the new icon. Let the first download finish before you go offline.

The icon opens the Studio. (On 22 December 2026 the public site still had an older version, whose first page is the full machine.) On an Android phone, open the address in Chrome and choose **Install app** from its menu.

| Address | For |
| --- | --- |
| [/](https://3.stellate.app/) | The whole song, as on a computer, on a narrow screen |
| [?studio=acid](https://3.stellate.app/?studio=acid) | Two bass machines and drums, a step at a time |
| [?studio=pulse](https://3.stellate.app/?studio=pulse) | Drums alone |
| [?studio=tape](https://3.stellate.app/?studio=tape), [osc](https://3.stellate.app/?studio=osc), [grains](https://3.stellate.app/?studio=grains) | One tool, on the song you have open in Acid. Add `&from=pulse` for Pulse |
| [?studio=loss](https://3.stellate.app/?studio=loss) | Recording loops and wearing them out |

From your own copy, they are at `machine.html?studio=acid`.

### Make a loop in Acid

1. Tap **1**, then a stripe on a key. Higher stripes are higher octaves. Blue marks the notes of the key.
2. Tap **5**, **9** and **13** and give each a note. Press the triangle.
3. Choose **808**. Tap a pad to hear it, then tap steps.
4. Back in **303 A**, drag **Cutoff** while it plays.

Tap a chosen step to make it a rest, and again to bring it back. **Slide** glides into a note, **Accent** hits it harder and **Tie** holds it. The speaker beside a part mutes it, and **Solo** plays it alone. Swipe a label or the grid to scroll: a slider keeps your finger until you lift it.

**Give each part its own length.** Tap **-** beside **16 steps** once for 303 A. Its line now comes round a step early each time, against drums of 16. A part can be 1 to 256 steps, and each drum can have its own. Tap the step count to see them all together. If a longer section would let them all finish, a button there makes it so.

**Shape a sound.** Raise **Env amount** and move **Decay**. A change goes to every section, until you tap **Part default** and choose **Set for Section 2**.

**Draw a sweep.** Double tap low on the left of **Resonance**, then high in the middle. Play it. Drag a point to move it, and double tap it to take it away. Or press **Record moves**, move a slider, and press **End take**. The steps you touched are kept. The curve can have its own length: try 15 steps against 16.

**Change the chords.** Open **Chords**. **Add chord** offers chords whose notes are all in the key. **All roots** offers the rest. **Follow** makes a bass move with them. A new section shares the chords of the one it came from until you tap **Separate chords**.

**Add a section.** The green **+** adds an empty one. The two pages copy this one. The chain plays this one again, so a change to either changes both, and **Unlink** parts them. Tap a section while the song plays and it comes next.

**Borrow a part.** Tap **Copy from** in the part you want to fill, then **This song** or **Saved loops**.

**Join two sections.** Open **Transition**, choose one, and drag **Duration**. **Listen from bar** plays the join.

Your work is kept on the phone as you go. **Save** makes a named copy in **Files**, and **New draft** clears the page. **Full editor** opens it on the full machine as a separate song.

### Make a variation

Tap the section number at the top right, then **Learn / Make a variation**, in Acid or Pulse. It works on the section you have open, so save a copy first if you want it untouched.

1. Pick a drum and tap a step. Or tap **Next** if you have a rhythm.
2. Tap **Copy section**. The copy has its own notes.
3. Add or remove a hit in the copy.
4. Tap **Original**, wait for **Played**, then tap **Copy**. The white frames show the step that differs.

**Skip** leaves and keeps your changes. **Undo** takes them back one at a time.

### Switch studios

Tap the button to the left of **Save**. It has the name of the studio you are in. You can look while the song plays, and stop it before you leave. Acid and Pulse each keep their own song. Switching clears Undo.

### Shape a part while it plays

Open Tape, Oscillator or Grains from that button. Pick a part, and play the keyboard before you add anything: nothing is written.

1. Choose a tool and tap **Add**. It goes on this part, in every section.
2. With the song playing, try **Tape Loop**. Tap **Short gaps**, then **Long gaps**. Set its length in milliseconds, or as **1 bar** to stay with the tempo.
3. Tap **On** to hear the part without it. **Remove** takes it off.
4. Under **Signal order**, tap a tool to change it. A part holds three. **Pattern** goes back to the notes.

### Try Loss Studio

Loss works on a copy of an Acid or Pulse song from this phone, so the song itself is safe. Write one first. Then open Loss from the button by **Save**.

1. Choose loop **1** and raise the send for one part.
2. Choose a length, and whether to start on the beat or the bar. Tap **Capture**. Red shows how much is recorded.
3. Tap **Age tape**. Each pass copies the last copy. Compare **Original**, **First** and **Latest**. **Freeze** keeps the one you like, and **Discard copies** goes back to the start.
4. Open **Machine** and drag **Playback** to 50%. The loop is an octave lower and twice as long.
5. Raise **Song volume** to 25% to hear a little of the song under it.
6. Stop, and tap **Save**. Nothing here is kept until you do.

Raise a send on two empty decks and tap **Capture 1+2** to record both. Try three beats against one bar. [Scenes and loss](SCENES-AND-LOSS.md) has more on what the wear does.

### Update a studio

Opened online, it fetches a new version by itself. **Files** shows the version you have, and a down arrow means there is a new one. Stop, then choose **Files**, **Update and reopen**. Your song is kept and Undo is cleared. In the Studio, reload when it says **Update ready**.

If Acid says a chord helper is missing, open [Repair Acid](https://3.stellate.app/?studio=acid&repair=1) while online. If it shows an old screen with **Bass / Drums / Song**, open [Refresh Acid](https://3.stellate.app/acid.html?studio=acid). Do not clear the site's data: it holds your songs.

### Good to know

- **No sound.** Turn the volume up and tap the screen once. On an older iOS, turn the silent switch to ring.
- **Leaving the app.** The sound stops while another app is in front. The Xcode app keeps playing.
- **Your songs** are kept in the icon's own storage. Deleting the icon deletes them. On the full machine, **Files**, **Export** makes a picture with the song in it to keep elsewhere.

---

## 2. The Xcode way (an iOS app and an Audio Unit)

You need a Mac with Xcode and an Apple ID. These steps were not repeated for this guide.

### What you get

- **STELLATE 88.app.** The full machine, in landscape: LO-RES on a phone, HI-RES on an iPad. It plays in the background and beside other apps. A MIDI keyboard plays it. Its songs are in **Files**, **On My iPhone**, **STELLATE 88**.
- **An Audio Unit** inside it, for GarageBand, AUM and other hosts, once the app has been opened.

### What a first-timer does, step by step

1. **Install Xcode** from the Mac App Store. It is big (more than 10 GB).
2. **Point the command-line tools at it.** In Terminal:
   `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer` then `sudo xcodebuild -license accept`.

3. **Open Xcode once** and let it install its extra parts. If it offers to download the **iOS** platform
   (the simulator and the device support), say yes.
4. **Sign in to your Apple ID in Xcode.** Xcode > **Settings** (Cmd+,) > **Accounts** > the **+** at the bottom
   left > **Apple ID**. Use the Apple ID of your developer account. You should see the team
   listed with the role **Admin** or **Account Holder**.
5. **Make the Xcode project.** In Terminal, in this repository:

   ```sh
   cmake -B build-ios -G Xcode -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_DEPLOYMENT_TARGET=16.0
   open build-ios/emuvst.xcodeproj
   ```

   The first run downloads JUCE (a minute or two). The project has a team and a
   bundle id set at the top of `cmake/ios.cmake`. To use your own, see the end of this list.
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
   - **Team** says your name. If it says "None", pick it from the menu.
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
      -DS88_BUNDLE_ID=com.example.stellate88 -DS88_DEVELOPMENT_TEAM=YOURTEAMID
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

| | Free Apple ID | Paid Apple Developer Program ($99 a year) |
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
Pick your team in **Signing & Capabilities > Team** for both targets (app and AUv3). If no team is in the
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
That is the free account's 7-day limit. With a paid account, a development build lasts a year.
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
