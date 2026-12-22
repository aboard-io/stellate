# Commands of the screen only

<!-- reference -->

These commands work only on the screen of the full machine. A script cannot run them, because each one opens a menu, moves the help, or works on the script itself.

You meet these names in two places. The help of the full machine shows them next to a control, and the list of commands includes them. If a script uses one, the script stops with an error.

Most menus have a command that a script can run in their place. For example, a script uses `insert.type` in place of the menu of inserts, and `section.scene` in place of the menu of scenes. To put a chord sequence in the song, it uses `prog.toArrange`.

The Studio has its own windows, and does not use these menus.

## The full machine

Table: The full machine: commands a script cannot run

| Command | What it does |
| --- | --- |
| `help.open` | Opens the manual at the control under the pointer, or at its first page. |
| `help.chapter` | Opens one chapter of the manual. |
| `help.back` | Closes the manual and goes back to the page you were on. |
| `help.show` | Goes from a chapter to the page that it describes. |
| `help.hear` | Plays four plucked notes through a sound block, so that you hear what the block does. |
| `spl.effect` | Plays a test sound through the effect in the script, or without it. |
| `spl.applyEffect` | Saves the effect in the script as a design and puts it on the selected track. |
| `spl.applyVoice` | Saves the voice in the script and puts it in an operator of the selected track. |
| `spl.voice` | Plays the voice that the script describes. The song stays as it is. |
| `spl.video` | Goes to the VIDEO page to place the scene that you saved. |
| `spl.savePicture` | Keeps the preview as a scene in the song, as a copy, or for one clip alone. |
| `spl.picture` | Shows a preview of the scene, effect or wipe that the script draws. |
| `spl.text` | Replaces the text in the script editor. |
| `spl.icon` | Chooses the picture of the script, which is kept in a comment line at its top. |
| `spl.listen` | Plays the end of a section with the transition you are editing, or with the one in the song. |
| `spl.run` | Runs the script in the editor. A script that makes a face or a studio keeps it and shows it. |
| `spl.open` | Opens one of the scripts that come with the program, by its name. |
| `spl.openMenu` | Opens the menu of scripts that come with the program. |
| `spl.example` | Opens a short example script in the editor. |
| `spl.insert` | Adds a line to the end of the script, with a command and its arguments to fill in. |
| `spl.find` | Finds a word in the script. Each use goes to the next place that has it. |
| `spl.tools` | Opens the menu of musical tools that work on the selected notes or on the whole pattern. |
| `spl.tool` | Opens one musical tool as a panel, with a preview on the NOTES page. |
| `spl.compare` | Plays the saved variations of a pattern or the new ones, so that you can choose. |
| `spl.update` | Saves the variations that you chose, together with the script that made them. |
| `spl.recall` | Opens the script that made a set of variations. The script in the editor is replaced. |
| `spl.panel` | Opens the panel that the script describes, or closes it. |
| `spl.field` | Changes a line of text on the open panel. |
| `spl.control` | Moves a control on the open panel and makes the preview again. |
| `spl.scope` | Chooses whether the panel changes one section or every use of the pattern. |
| `spl.action` | Presses a button on the open panel, such as the one that puts the preview in the song. |
| `console.open` | Opens the console, where you type commands one at a time, or closes it. |
| `console.line` | Runs the line that you typed at the console. One undo takes back the whole line. |
| `console.clear` | Clears the lines that the console shows. |

## Menus

Table: Menus: commands a script cannot run

| Command | What it does |
| --- | --- |
| `menu.choose` | Chooses the marked item in the open menu. |
| `menu.sceneProg` | Lists the chord sequences, to choose the one that a scene plays. |
| `menu.progArrange` | Lists the scenes, to choose the ones that play a chord sequence. |
| `menu.progSets` | Lists the sets of chord sequences, both the ones that come with the program and yours. |
| `menu.modAdd` | Lists the settings that a new modulation route can move. |
| `menu.dest` | Opens from a control with the right button, to modulate it or to automate it. |
| `menu.groupInputs` | Lists the tracks, to choose the ones that go through a group. |
| `menu.insertSlot` | Lists what you can do with an insert: remove it, move it or copy it. |
| `menu.insertPreset` | Lists the presets for an insert. |
| `menu.fxPreset` | Lists the presets for a shared effect. |
| `menu.soundPreset` | Lists the sounds for the selected track, or the drum kits for a drum track. |
| `menu.opPreset` | Lists the sounds for one operator. |
| `menu.padSound` | Lists the drum sounds for one pad. |
| `menu.sounds` | Lists the other sounds that a track keeps, which it can change to at the start of a section. |
| `menu.trackKind` | Lists the kinds of track: POLY, MONO, DRUMS and AUDIO. |
| `menu.opWave` | Lists the waves for an operator, in families. |
| `menu.opSample` | Lists the samples for an operator. |
| `menu.voicePreset` | Lists the voices for a singing operator, both the ones that come with the program and yours. |
| `menu.tableShape` | Lists the plain waves that can replace a frame of a wavetable. |
| `menu.frame` | Lists what you can do with a frame of a wavetable. |
| `menu.drvPreset` | Lists programs to start from on the DRIVER page, such as arpeggios, drums and vibrato. |
| `menu.chipStart` | Lists programs to start from on the CHIP page, such as arpeggios, sweeps and drums. |
| `menu.patterns` | Lists the patterns of the selected track. |
| `menu.places` | Lists the scenes that use a pattern, to share it or to make a copy for one of them. |
| `menu.rhythm` | Lists the ways to change a drum row through the rhythm cube, such as fewer hits or another feel. |
| `menu.groove` | Lists the grooves that you can load into the pattern. |
| `menu.laneAdd` | Lists the settings that a new lane can move. |
| `menu.laneDst` | Lists the settings that this lane can move in place of the one it moves now. |
| `menu.mangleAdd` | Lists the mangles that you can add to the chain of the pattern. |
| `menu.manglePreset` | Lists the sets of mangles, and saves the chain as a new set. |
| `menu.scenes` | Lists every scene to play, with the ones that no section uses. |
| `menu.toSong` | Lists the scenes, to add one at the end of the song. |
| `menu.section` | Lists what you can do with a section: play, name, colour, repeat, copy, unlink or remove it. |
| `menu.cell` | Lists the patterns that a track can play in a section. |
| `menu.perfCell` | Lists what you can do with a live control: clear its lanes or stop its movement. |
| `menu.words` | Lists the choices for the words of a voice, such as the lyric and the language. |
| `menu.pron` | Lists the ways to say a word: the one in the song or the one in the dictionary. |
| `menu.cubeMake` | Lists the ways to make a new set of frames, from a script or from the sound of the track. |
| `menu.pathMake` | Lists the ways to make a new path from this one, such as a mirror image or a reversed copy. |
| `menu.pathTools` | Lists the ways to change this path: slower, faster, smoother or simpler. |
| `menu.more` | Lists the actions of the page that do not fit on it. |
| `menu.song` | Lists what you can do with songs: start, open, save, export and import. |
| `menu.pads` | Lists the pads of a drum track, to mute them or hear one alone. |
| `menu.follow` | Lists the ways that a track can follow the chords. |
| `menu.addTrack` | Lists the kinds of track that you can add to the song. |
| `menu.mseg` | Lists what you can do with a drawn envelope: its points, its loop and its sustain. |
| `menu.genreLibrary` | Lists the drum parts and the themes that a genre of your own can use. |
| `menu.genreVar` | Lists the kinds of variation that you can add to a part of a genre of your own. |
| `menu.djLoad` | Lists the songs and genres that you can put on a DJ deck. |
