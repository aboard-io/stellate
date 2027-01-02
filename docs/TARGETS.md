# Targets

STELLATE is one set of parts built into several things. This is the plan for building them: what each one is, what it shares, and the order to do it in.

## Four layers

| Layer | What it is | Today |
| --- | --- | --- |
| **Engine** | The sound. C++, with no framework in it | Builds for the browser, macOS and Linux |
| **Graph** | Every function by name, the song, undo and SPL (`ui/os`). JavaScript | Runs in a browser, and in node with no screen |
| **Host** | What a device gives: audio, MIDI, files, a clock, somewhere to keep things | A different one in each place, never written down as one contract |
| **Face** | What a person sees and holds | The page (Song and Map). No face yet for a small device |

A target is a choice of one from each. It adds no function of its own: if a target can do something, it is a command, and every other target can do it too.

There are four faces to choose from:

1. **Full page:** the song's page and the map.
2. **One instrument:** a rack or a model filling a window.
3. **Controls:** a menu tree, any number of knobs and pads, and a small screen or none ([CONTROLS.md](CONTROLS.md)).
4. **Text:** the command line and SPL.

## The targets

| Target | Face | Graph runs in | Host | What exists |
| --- | --- | --- | --- | --- |
| **Web** | Full page | The browser | Web Audio, Web MIDI | Live. Installs and works offline |
| **Mac app** | Full page | The app's web view | `src/app`: Core Audio, Core MIDI, files | `node tools/build.mjs mac`. Signed for this Mac only. See [the apps](#the-mac-and-iphone-apps) |
| **iOS app** | Full page | Web view | The same | `node tools/build.mjs ios`, for the simulator. On a phone through Xcode ([IPHONE.md](IPHONE.md)) |
| **Plug-ins** | One instrument or effect | Its own page | The music program | Native CLAP, VST3, Audio Unit and standalone builds in testing. See [the plug-in builds](#plug-ins). |
| **Whole-studio plug-in** | Full page | Web view | The music program | None. It was the same program as the old Mac app |
| **Text** | Text | Node | Files, and audio out | `tests/headless.js` starts in 0.6 s. No program to install |
| **Portable controller** | Controls | A small JavaScript engine | Schwung, unofficial | Silverfish as a module (`node tools/build.mjs portable`), tried in a stand-in host on a Mac. Not yet compiled for a the controller, or run on one ([CONTROLS.md](CONTROLS.md)) |

### The Mac and iPhone apps

Both are the page in a web view with the engine built for the machine under it. The host is ours, in `src/app`, and uses only what Apple supplies.

| File | What is in it |
| --- | --- |
| `App.h`, `App.cpp` | The engine, the calls of the page, songs and presets on the disk, and the work kept between runs. Nothing of Apple's |
| `Shell.mm` | The web view, the page's files and the two-way talk with it |
| `Sound.mm` | The sound output, the microphone and MIDI. `Input.h` keeps a microphone with its own clock in step |
| `Mac.mm`, `Phone.mm` | The window or the screen, the menus and the file dialogs |
| `Settings.mm` | The Mac's Settings window: General, Sound and MIDI |
| `Update.mm` | The Mac app's updates, from GitHub |

- **The talk** is the native protocol at the top of `ui/bridge.js`: `s88invoke` and `s88complete` for a call, `s88status` thirty times a second.
- **The work** is kept every ten seconds if it has changed, and again when the app closes or goes to the background. It is in `Application Support/Stellate/Work`: `work.json`, and a file for each recording and sample. Work that cannot be read is put aside, never written over.
- **Songs, presets and exports** are in `Music/Stellate` on a Mac. On a phone they are in the Files app, under On My iPhone.
- **MIDI.** Every keyboard plays the app. What the tracks send goes to every MIDI device, and other apps see a port named Stellate. On a Mac, Settings turns each device on or off. A track cannot send to one device alone yet.
- **Settings** (⌘,) on a Mac has the output, the microphone, the sample rate, the buffer, the MIDI devices and the updates. The page's **Inputs and outputs** room shows and sets the same output, rate and buffer. A device that was chosen and is unplugged is used again when it is back.
- **The microphone** opens when something is recorded, and the system asks the first time.

Plug-ins cannot be opened inside the apps.

#### Updates of the Mac app

The app looks at the repository's releases when it opens and once a day, unless **Update Stellate automatically** is off in Settings. It gets a newer one in the background, and puts it in its own place when it closes. **Restart to Update** in the Stellate menu does it at once. By itself it does not download over a telephone's connection. GitHub sees the request, and nothing else is sent.

A release counts if its tag is `mac-vX.Y.Z`, above the app's version, and it is not a draft or a pre-release. Its `Stellate.zip` must have the size and SHA-256 that GitHub gives for it, and hold a Stellate of that version, signed with a Developer ID. An app that is signed takes only what the same team signed. If any of this is wrong, nothing is changed and Settings says why.

To make a release:

1. Put the new version in `targets/targets.json`. The plug-ins have the same one.
2. Commit it, and push it to `main`.
3. Tag that commit and push the tag: `git tag mac-v0.2.0`, then `git push origin mac-v0.2.0`.

`.github/workflows/mac-app.yml` then builds, signs and publishes it. It stops before it builds if the tag and the version differ, if the commit is not on `main`, or if one of the five signing secrets is missing (`tools/mac-secrets.sh` puts them there).

`node tools/build.mjs mac` makes `Stellate.app`, `Stellate.dmg` and `Stellate.zip` in `dist/mac`, for both kinds of Mac. It signs them as the plug-ins are signed, so without the certificates other Macs refuse them. The checks are `s88app` (ctest, no window), `tests/app.mjs`, which opens the app twice, and `tests/app-update.mjs`, which updates it from releases of its own:

    cmake -S . -B build/app -G Ninja -DCMAKE_BUILD_TYPE=Release -DS88_APP=ON -DS88_APP_TEST=ON -DCMAKE_OSX_DEPLOYMENT_TARGET=13.0
    cmake --build build/app --target s88app StellatePages
    build/app/s88app ui && node tests/app.mjs && node tests/app-update.mjs

### Plug-ins

The host lists each product with its own name, ID, editor and presets. `plugins/catalog.json` is the list. To add one, add an entry.

| Kind | Plug-ins | Where the sound comes from |
| --- | --- | --- |
| Track | Stellate | One complete engine track, including a kit or a joined insert grid |
| Modeled instruments | Stellate Piano, Guitar, Strings, Brass, Winds, Struck | One of the engine's instruments, with presets of its own |
| Synthesizers | Silverfish, Walnut, Quintet, Field Case, Orrery, Hundred | The racks of the same names (`ui/spl/racks`), with every preset the app has for them |
| Drum machines | Boom Machine, Club Machine | The two drum kits and their panels |
| Modular | West Distributor, Drone Lab | Their own engines, and their own pages |
| [Effects](LAB-PLUGINS.md) | Fuzz, Filter, Limit, Freq, Delay, Verb, Mod, Pitch, Beat and Loop Lab | One engine insert and the app's Lab board |

Four of the racks are the classics in [CLASSICS.md](CLASSICS.md) under the names we give them. No plug-in is named after another maker's.

**How one is made.** The twelve native plug-ins share one processor. CLAP, clap-wrapper and the VST3 SDK use the MIT licence. AudioUnitSDK uses Apache-2.0. `plugins/Core.h` owns the song,
`Clap.cpp` handles the host and `Page.h` and `Mac.mm` connect the page.

- `plugins/bake.mjs` runs the app without a screen and writes down each preset as the song the engine plays, and each parameter as the numbers in that song it moves. The plug-in runs no commands and no SPL.
- `plugins/page.mjs` puts the page together: `plugins/ui` and only the files of `ui/` it needs. The sound never waits for the page. With the window shut, the engine plays on.
- `plugins/param-ids.json` is the id of every parameter, which a saved project points at. An id never changes what it means: a parameter that goes keeps its line, and a new one gets a new line at the end (`node plugins/param-ids.mjs`). `tests/plugin-ids.test.mjs` compares the table with the last commit and with what the plug-ins are made of.
- `plugins/settings.mjs` holds the words for the settings (groups, names, what a switch's places are called) and `LEFT`, the short list of what is not published, each with its reason. The settings themselves come from the app's own descriptions of a rack, a patch, a drum machine and the Drone Lab. `tests/plugin-settings.test.mjs` fails when there is a setting that is neither published nor on that list.
- `plugins/ui/moves.js` says what a parameter does to the song and how it reads ("12 ms", "Low, 24 dB"). The page and the bake use it. The shell does the same in C++, and the settings check holds the two together.
- `plugins/icons.mjs` cuts instrument icons from their faces. `plugins/lab-icons.mjs` draws the ten effect icons. Run it again when a face changes.

**What a music program can move.** Every setting, in groups named as on the page, with the ones that matter most first:

| Plug-in | Settings | Plug-in | Settings |
| --- | --- | --- | --- |
| West Distributor | 85 | Silverfish | 11 |
| Drone Lab | 468 | Walnut | 40 |
| Stellate Piano | 62 | Quintet | 54 |
| Stellate Guitar | 61 | Field Case | 68 |
| Stellate Strings | 60 | Orrery | 177 |
| Stellate Brass | 74 | Hundred | 47 |
| Stellate Winds | 74 | Boom Machine | 53 |
| Stellate Struck | 64 | Club Machine | 38 |

See the [Lab settings and checks](LAB-PLUGINS.md) for the effects. Patches, patterns and drawn curves are not numbers. They stay in the saved state.

STELLATE 88's saved state has two songs: the one the engine plays, and the page's own, whole (`Studio::pageSong`, `tellPage` in `ui/bridge.js`). The engine has a studio as the tracks that play it, and is never sent the labs, the film or a track's other kinds. The page opens its own again. If the engine's song has changed since the page last sent its own (a note recorded, a level moved by the host), the state also has the engine's song from that moment, and the page adds the difference.

A move by the host lands in the West Distributor at the start of the block it comes in, eased over 4 ms. The Labs read automation at each block boundary. In the remaining instruments, the main timer sees the change and wakes a worker that puts it in the song. The engine takes the result at a block boundary. Successive points can coalesce.

The Drone Lab's Key and Octave move the drone its Play button holds. A key played by hand or by the host sounds at its own pitch, whatever they say.

**Private build on macOS**. Run `JOBS=4 tools/build-plugins.sh` from the repository root. It builds all four bundles and the offline probes in `build/native`. It links arm64 and x86_64 together when available, signs ad hoc and checks the signatures. It installs nothing.

For a local audition, `tools/user-plugins.py lay` copies only the three plug-in bundles into the CLAP, VST3 and Components directories under `~/Library/Audio/Plug-Ins`. It refuses existing destinations. Close the host and use `tools/user-plugins.py lift` before laying another build. Lift checks the receipt, file identities and contents of all three trees before removing any. It stops if a file was replaced, edited or added.

**To build just one locally** without the studio targets, signing or installation

    cmake -S . -B build/clap -G Ninja -DCMAKE_BUILD_TYPE=Release \
      -DS88_MAC_VSTS=ON -DS88_PRODUCTS=silverfish
    cmake --build build/clap -j4 --target plugins clap-check au-check vst-check incoming-check notes-check
    ctest --test-dir build/clap -R '^(clap_silverfish|plugin_au|plugin_vst|plugin_incoming|plugin_notes|plugin_bundles)$'

Use comma-separated catalog IDs in `S88_PRODUCTS`. Leaving it empty
selects all 17 instruments and 10 effects. The four self-contained bundles
are `Stellate.clap`, `Stellate.vst3`, `Stellate.component` and `Stellate.app` under
`Stellate_artefacts/Release`. Each links the engine privately. Each carries one
`Contents/Resources/en.lproj/Stellate.data` archive with a per-product index and one
compressed copy of each distinct file. In Stellate.app, choose a product from the list to open a window.
You can open the same product twice. Windows share one audio and MIDI setup.
Instruments receive the same MIDI input and effects receive the same audio input.
Their stereo outputs add together. Save and Open keep a separate state for each
open window. Quit and relaunch restore the last session. Input starts off.
Choose an input in audio settings to request microphone access.

The `plugins` target also runs `tests/browser/plugin-pages.mjs` on the baked
pages. It requires Chromium or Chrome and the project Node dependencies.
It checks rendered pixels, clipping, errors, missing assets and words, gestures
and automation. Set `SHOTS` to save screenshots. The native checks open copies
with new names, inspect dependencies and exports, and query VST3 classes and AU
factories in process. The AU probe calls the SDK dispatch table directly
without registering a component.

**The release command** `node tools/build.mjs plugins` builds both
architectures, runs host checks and packages under `dist/plugins/`.
`S88_PLUGINS=silverfish,walnut`
selects those two. Packaging signs the copies. It installs nothing.

It replaces `dist/plugins/` only if it made what is there. If the folder holds anything else, it stops and changes nothing. The same goes for any folder given with `--out`.

**Accents on the drum machines.** A MIDI note at velocity 112 or more is an accent, and the Accent knob says how much louder and sharper it is. On the page, press a pad near its top, hold Shift, or turn on the panel's accent button. `tests/s88accent.cpp` checks it in the engine (`Engine::hardAccent`, which only the drum machines set).



**The other checks.** `plugins/settings-check.cpp` (ctest `plugin_settings`) takes every setting of every plug-in. It puts each at its ends and its middle and reads it back, from the host's side and from the song's. It reads the value as text and types that text in. It moves each one while a note sounds, and fails if the sound jumps by more than 0.01 of full scale at each block. It saves, opens again and compares the sound, opens a state from before the settings were there, and sees that a knob turned on the page is one gesture and that the host is never told what it said itself. `--cost` says how long each takes to open and what it costs while nothing plays. `plugins/shell-check.cpp` runs the shared core with no plug-in format round it. It is given blocks longer than it was told to expect. It also checks which change wins when a preset and automation meet, and that an edit made in one preset never lands in another. `node tests/browser/plugin-pages.mjs` opens the catalog pages in a browser and uses a control, a preset and a key on each.

**The installer** (`tools/package_mac_vsts.mjs`, `plugins/installer/`) comes on one disk image with the remover. Each selected format installs the whole collection. The four choices are CLAP, VST3, Audio Unit and App. App starts off. The download page offers just the disk image. The disk also has the licenses and a link to the source, at the commit it was built from. It can install for everyone, or for one person, in their home folder. Its pages are web pages. `node plugins/installer/look.mjs dist/plugins/pages OUT` draws them in a window like the installer's, in light and dark.

| What | Where it goes |
| --- | --- |
| CLAP | `/Library/Audio/Plug-Ins/CLAP` |
| VST3 | `/Library/Audio/Plug-Ins/VST3` |
| Audio Unit | `/Library/Audio/Plug-Ins/Components` |
| App | `/Applications/Stellate` |
| Shared sounds | `/Library/Application Support/Stellate/<SHA-256>/Stellate.data` |

A hidden component carries the shared sounds once. Each selected format hard-links that file into its resources and verifies the bundle signature before cleaning up old formats. In the package a bundle has no sounds yet. They belong in `en.lproj` because a signature allows a file in a language's folder to be missing, and Apple refuses a package with a broken signature in it. The bank digest is part of its receipt ID so a later build can leave unselected formats using their original bank.

**Installing over what is there.** Each selected format replaces older versions of the suite. The install log lists the old individual bundles, runtime libraries and receipts it removes for that format. The installer and remover use the same list of exact filenames and receipt IDs in `plugins/installer/remove.command`. Unknown revisions, altered files and another maker's products stay in place.

**Taking them off.** `Remove Stellate plug-ins.command`, on the disk image, goes by the installer's own records. It removes a plug-in only if a record names it at that place, and it is still ours, unchanged, not a link, and of the owner that place has. It lists them and asks first. For those that need a password, it asks for the password, then looks at each again and deletes it in the same step, so nothing can be put in its place in between. Those in your home folder go to the Trash. Those for everyone are deleted, which needs a password. Folders stay, and it says what it left and why.

**Native licenses.** Our plug-in code is MIT. The installer includes
the SDK and other third-party notices. The source is not in the download: the disk, the download page and `manifest.json` link to the exact commit on GitHub, which has the vendored headers and sources too. Developer ID builds require a clean checkout. This packaging path rejects legacy builds.

**Signing** is ad hoc, which is enough for this Mac only, and nothing is sent anywhere. For other people's Macs, name the certificates and how to reach Apple (`tools/mac-sign.mjs`), and pack:

    APPLE_SIGN_IDENTITY="Developer ID Application: ..." APPLE_INSTALLER_IDENTITY="Developer ID Installer: ..." \
      NOTARY_PROFILE=NAME node tools/package_mac_vsts.mjs

`NAME` is a keychain profile, made once with `xcrun notarytool store-credentials NAME`: the key stays in the keychain. On a machine with no profile, an App Store Connect key does: `APPLE_API_KEY_PATH`, `APPLE_API_KEY_ID` and `APPLE_API_ISSUER_ID`. Prefer the profile: Apple's tool takes the path and the ids only as arguments, which others on the same machine can see while it runs. None of these is ever printed. It then signs each plug-in from the inside out with the hardened runtime and a timestamp, sends them to Apple, fastens Apple's answer to each, and does the same for the packages and the disk image. Only Stellate.app requests audio input.

- An installer needs both certificates. A signed release stops before packaging if the Developer ID Installer certificate is missing.
- **On GitHub:** Actions > "Mac plug-ins" > Run workflow builds the same thing on GitHub's Mac (`.github/workflows/mac-plugins.yml`). It runs only by hand, and keeps what it made with the run. With "sign" ticked it needs both certificates, exported together from Keychain Access as one `.p12`. Put all five there yourself with `bash tools/mac-secrets.sh stellate.p12 AuthKey_XXXXXXXXXX.p8`. It asks for the password and the issuer ID, looks at the files and asks Apple about the key before it sends anything. Delete the `.p12` afterwards.
- `--rehearse` signs ad hoc and prints the proposed notarization commands. It creates an unmounted image with the same files and skips the custom Finder window.

- **Other formats.** AUv3 comes with iOS.
- **Automation:** the settings a music program can automate come from the graph, in its order of importance. Their ids can never change after a release, because saved projects point at them.
- **Systems:** Mac first. Windows is next, then Linux.

## One way to build

One list, `targets/targets.json`, says for each target its face, host, formats, the files it includes and its checks. One command reads it:

    node tools/build.mjs web
    node tools/build.mjs pages
    node tools/build.mjs plugins
    node tools/build.mjs portable
    node tools/build.mjs --list

The `pages` target is the web one without what only a browser needs to work offline. It is for an app to carry. No app uses it now.

The web target is done: the command builds it, the deploy script and the GitHub workflow use it, and it joins the hundreds of small files into a few. The others join the list as they are built.

Every build:

- goes to `dist/<target>/`, which git ignores, with its version, commit, sizes and checksums beside it;
- has one version number, from one place;
- **takes only what it needs.** `ui/` is 117 MB, and a piano has no use for the videotape;
- starts, plays a note and compares it with the engine's own rendering, before it is called built.

Signing and publishing are separate commands, never part of a build.

## Order

1. **The list and the command.** Wrap what works: web and the plug-ins. Done.
2. **The host contract.** Write down what the graph and the engine ask of a device, then move the web and the test host onto it. Everything after depends on this.
3. **Text.** A `stellate` command: a prompt, run a script, render a song to a file, play it. It is the smallest whole target, so it proves the contract.
4. **Memory.** A song takes 420 to 690 MB now, mostly before a note is played. Load only the sounds a song uses. iOS and the controller both need it.
5. **Mac plug-ins.** Finish Audio Unit, editor and standalone validation before distribution.
6. **Mac app.** Done, but for signing it for other people's Macs.
7. **The controls face, on the screen.** Set the number of knobs and pads and play it. Then a MIDI controller, then the controller.
8. **iOS app, then its AUv3.** The app runs in the simulator. Next, a phone.
9. **Windows plug-ins.**

Steps 3, 4 and 5 can run at the same time once 2 is done. Step 7 waits for the command tree and its order of importance.

## Decided

- **License: MIT**, for all the code that is ours (2026-12-24; it was GPL). What a build takes in from others keeps its own license, and one of those asks for more than MIT does:
  - **abc2svg**, a file by itself in the page: LGPL. It may stay beside MIT code as long as it can be replaced and its license goes with it.
- **Windows comes later**, after the Mac apps and plug-ins are finished.

## To settle before iOS

Apple's App Store terms conflict with the GPL and the AGPL. Our own code is MIT and can go there. Code owned by others can go only if its license allows:

- `ui/vendor/abc2svg-1.js`, the notation library, is LGPL. Check it, or leave it out.
- Any GPL code borrowed from another project stays out of the iOS build. List each as it comes in.

The web app has none of these limits.

## Risks

- **A web view in a plug-in** costs memory for every copy opened, and differs by system. The sound never depends on it: with the window shut, the engine plays on.
- **JavaScript on the controller.** The command layer is 6 MB of source and has only run in node and browsers. Measure a small engine on the device before building on it.
- **Schwung is unofficial.** A firmware update could stop it.
