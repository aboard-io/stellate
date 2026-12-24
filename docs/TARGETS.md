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
3. **Controls:** a menu tree, any number of knobs and pads, and a small screen or none.
4. **Text:** the command line and SPL.

## The targets

| Target | Face | Graph runs in | Host | What exists |
| --- | --- | --- | --- | --- |
| **Web** | Full page | The browser | Web Audio, Web MIDI | Live. Installs and works offline |
| **Mac app** | Full page | The app's web view | JUCE | The `STELLATE88_Standalone` target. Built and started on 2026-12-23, after mending a crash. Its window has not been checked |
| **iOS app** | Full page, one instrument | Web view | JUCE | The web app, and an Xcode build of an app and an AUv3 (`cmake/ios.cmake`, [IPHONE.md](IPHONE.md)). Not built lately |
| **Plug-ins** | One instrument | Web view | The music program | Eight, built for the Mac as VST3 and AU, with packages. Not tested in a music program by us |
| **Whole-studio plug-in** | Full page | Web view | The music program | The same `STELLATE88` target makes VST3 and AU |
| **Text** | Text | Node | Files, and audio out | `tests/headless.js` starts in 0.6 s. No program to install |
| **Ableton Move** | Controls | A small JavaScript engine | Schwung, unofficial | Nothing. The face does not exist |

### Plug-ins

Each is a product of its own, with a name, a version and an installer. The eight: West Distributor, Drone Lab, Piano, Guitar, Strings, Brass, Winds, Struck. The six classics and the Buchla 100 are the next to add.

- **Formats:** VST3, AU and a standalone app from one source. CLAP if it proves cheap. AUv3 comes with iOS. AAX needs Avid's agreement, so it waits.
- **Installers:** one signed package for each plug-in, in which you choose the formats, and one for all of them.
- **Automation:** the settings a music program can automate come from the graph, in its order of importance. Their ids can never change after a release, because saved projects point at them.
- **Systems:** Mac first. Windows is next, then Linux.

## One way to build

One list, `targets/targets.json`, says for each target its face, host, formats, the files it includes and its checks. One command reads it:

    node tools/build.mjs web
    node tools/build.mjs plugin west-distributor
    node tools/build.mjs --list

The web target is done: the command builds it, the deploy script and the GitHub workflow use it, and it joins the hundreds of small files into a few. The others join the list as they are built.

Every build:

- goes to `dist/<target>/`, which git ignores, with its version, commit, sizes and checksums beside it;
- has one version number, from one place;
- **takes only what it needs.** `ui/` is 117 MB, and a piano has no use for the videotape;
- starts, plays a note and compares it with the engine's own rendering, before it is called built.

Signing and publishing are separate commands, never part of a build.

## Order

1. **The list and the command.** Wrap what works: web, and the eight plug-ins.
2. **The host contract.** Write down what the graph and the engine ask of a device, then move the web and the test host onto it. Everything after depends on this.
3. **Text.** A `stellate` command: a prompt, run a script, render a song to a file, play it. It is the smallest whole target, so it proves the contract.
4. **Memory.** A song takes 420 to 690 MB now, mostly before a note is played. Load only the sounds a song uses. iOS and Move both need it.
5. **Mac plug-ins, finished.** Host checks (`auval`, `pluginval`), a real music program, signed installers. Then the classics.
6. **Mac app.**
7. **The controls face, on the screen.** Set the number of knobs and pads and play it. Then a MIDI controller, then Move.
8. **iOS app, then its AUv3.**
9. **Windows plug-ins.**

Steps 3, 4 and 5 can run at the same time once 2 is done. Step 7 waits for the command tree and its order of importance.

## Decided

- **Licence: MIT**, for all the code that is ours (2026-12-24; it was GPL). What a build takes in from others keeps its own licence, and three of those ask for more than MIT does:
  - **JUCE**, in the Mac and iPhone apps and the plug-ins: AGPL version 3, or a paid JUCE licence. Without the paid one, a build with JUCE in it goes out under the AGPL, with its source. Our own files in it are still MIT.
  - **reSID**, in the C64 plug-in only: GPL. That plug-in goes out under the GPL.
  - **abc2svg**, a file by itself in the page: LGPL. It may stay beside MIT code as long as it can be replaced and its licence goes with it.
  The engine, the page, the command line, the libraries in `ui/lib/` and the map have none of the first two in them.
- **Windows comes later**, after the Mac apps and plug-ins are finished.

## To settle before iOS

Apple's App Store terms conflict with the GPL and the AGPL. Our own code is MIT and can go there. Code owned by others can go only if its licence allows:

- JUCE under its own licence, not AGPL, for that build alone; or no JUCE.
- `ui/vendor/abc2svg-1.js`, the notation library, is LGPL. Check it, or leave it out.
- Any GPL code borrowed from another project stays out of the iOS build. List each as it comes in.

The web app has none of these limits.

## Risks

- **A web view in a plug-in** costs memory for every copy opened, and differs by system. The sound never depends on it: with the window shut, the engine plays on.
- **JavaScript on Move.** The command layer is 6 MB of source and has only run in node and browsers. Measure a small engine on the device before building on it.
- **Schwung is unofficial.** An update from Ableton could stop it.
