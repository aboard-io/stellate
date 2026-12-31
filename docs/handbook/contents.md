# Inside Stellate

A note starts as an edit to a song. The engine decides when it sounds, the instrument gives it a voice and the mixer carries it to the listener. Follow that path in order, or start with the change you want to make.

## Finding your way

A small edit touches several parts of Stellate. Trace one command from the page to the engine before choosing which layer to change.

- [Choose a manual, guide or specification](../README.md)
- [What a musician should be able to do](../VISION.md)
- [Demonstrate a song in ten minutes](../DEMO.md)
- [Judge the app by the music people make](../CREATIVE-GOALS.md)
- [Trace a change through the workstation](../ARCHITECTURE.md)
- [Find the owner of a file or test](../PRODUCTS.md)
- [Build a part in isolation](../BUILDERS.md)
- [Follow a command through undo and replay](../GRAPH.md)
- [Choose how to present a studio](../SHELLS.md)
- [Follow one edit across views](../ONE-SONG.md)
- [Find the arrangement and mixer](../DAW.md)
- [Navigate the workstation](../SURFACE.md)
- [Use the engine from your own program](../STUDIO_HOSTS.md)
- [Read the numbered specification](../STELLATE88.md)
- [Type safety standard and checks](../TYPES.md)

## The song and the machine

A song stores instructions for a performance. Follow the data from notes and patterns to the samples the host receives. The section numbers in these chapters also appear in the implementation.

- [Patterns, tracks and song data](../machine/song.md)
- [The band and the arrangement](../machine/composer.md)
- [Voices, patches and modulation](../machine/voices.md)
- [Singing, samples and wave cubes](../machine/singing-and-samples.md)
- [Routing, effects and mixing](../machine/mix.md)
- [MIDI, recording and looping](../machine/recording.md)
- [The language inside the workstation](../machine/spl.md)
- [Programs on the DSP-88 chip](../machine/microcode.md)
- [Picture tracks and drawing slots](../machine/video.md)
- [Host and engine responsibilities](../machine/screens.md)
- [What survives an export](../machine/export.md)

## Composing and arranging

Choose what should stay recognizable when a song changes. A different instrument can leave a phrase intact. A different meter can move every accent.

- [Build a grid of musical transformations](../TRANSFORMS.md)
- [Play a score in the workstation](../SCORE-PLAYER.md)
- [Find the edition and license for a score](../SCORE-CREDITS.md)
- [Choose the players and the form](../GENRES.md)
- [Read a genre definition](../GENRE-READING.md)
- [Decide what a genre describes](../GENRE-MODEL.md)
- [Vary a song across eight layers](../GENRE-SLIDER.md)
- [Compare a minuet with its jazz variation](../GENRE-SLIDER-CASE.md)
- [Work outside twelve equal divisions](../TUNING-OCTAVES.md)
- [Find a sound by its stable name](../PRESET-LIBRARY.md)
- [Find a sound that was on the old Models shelf](../PRESET-COUNTERPARTS.md)
- [Map sample recordings with SFZ](../SFZ.md)
- [Apply a mix as one edit](../CONSOLES.md)
- [Balance a song and check the result](../SMART-MIX.md)
- [Arrange scenes and listen to repeated passes](../SCENES-AND-LOSS.md)

## Writing music in SPL

Start with a phrase you can change. When it works, give it a test before turning it into a library or a lesson.

- [Write a song in one line](../ONE-LINE.md)
- [Run a script and read a diagnostic](../SPL.md)
- [Build an app in SPL](../SPL-APP-BUILDER.md)
- [How the editor suggests the next word](../SPL-NEXT.md)
- [Choose where a script belongs](../SPL-CONTENT.md)
- [Write a test in SPL](../SPL-TESTS.md)
- [Author and verify a script with an agent](../llm/SPL-LLM-GUIDE.md)
- [Write a chapter for the Synth Book](../SYNTH-BOOK.md)
- [Play a studio as an instrument](../STUDIO-INSTRUMENTS.md)
- [Program the eight-bit studio](../STELLATE-85.md)

## Building instruments

Listen to the attack, the sustained sound and the release separately. Each points to a different part of a model. Compare the component guide with a working instrument before fitting its parameters.

- [Find an editable instrument or check its port status](../INSTRUMENT-COVERAGE.md)
- [Choose an instrument design](../INSTRUMENTS.md)
- [Connect parts in a physical model](../INSTRUMENT.md)
- [Edit and play a model](../MODELLER-GUIDE.md)
- [Layer voices by mechanism](../MODEL_KIT.md)
- [Map a gesture to a performance](../PLAYER.md)
- [Fit an instrument to recordings](../FIT.md)
- [Follow the hammer, string and soundboard](../PIANO.md)
- [Strike a bar, bell or string](../STRUCK.md)
- [Pluck a string through a body](../GUITAR.md)
- [Bow a string](../BOWED-STRINGS.md)
- [Couple reeds and lips to a bore](../WIND.md)
- [Build a singing voice](../VOICE.md)
- [Control the singer](../SINGER.md)
- [Shape calls and unusual resonators](../WILD.md)
- [Combine sources in four voices](../COMPLEX-VOICES.md)
- [Read and change a wave cube](../CUBE.md)
- [Extend the instrument collection](../MORE-INSTRUMENTS.md)

## Racks and effects

Listen to the dry signal first. Add one module or one insert, match the output level and compare again. Keep the routing diagram nearby when two paths meet.

- [Build a cabinet](../RACKS.md)
- [Explore the classic instruments](../CLASSICS.md)
- [Compare synth and drum circuits](../CLONES.md)
- [Wire a modular instrument](../EURORACK.md)
- [Read signals on a rack](../RACK-LAMPS.md)
- [Use a rack as a sound source](../RACK-CUBE.md)
- [Route a signal through a matrix](../MATRIX-CABINET.md)
- [Connect six FM operators](../SEXTANT.md)
- [Sustain a changing sound](../DRONE.md)
- [Choose a processor by ear](../EFFECT-LABS.md)
- [Read an effect display](../PICTURES.md)
- [Correct a sung performance](../PITCH.md)
- [Follow a signal across a tape head](../TAPE-HEADS.md)
- [Play with recorded tape](../TAPE-TABLE.md)
- [Hear what changes with each copy](../THIRD-COPY.md)
- [Work with lookahead](../ADVANCE-NOTICE.md)
- [Measure a signal with the scope](../SCOPE.md)

## Playing in a space

Place a player, a microphone and a listener. Moving any one of the three can change the recording. On the Table, the objects themselves also respond to contact.

- [Place a band in the Room](../ROOM.md)
- [Mix from the desk](../ROOM-DESK.md)
- [Play the machines in the Room](../ROOM-SYNTHS.md)
- [Hear the enclosure](../ROOM-PHYSICS.md)
- [Choose a camera and frame the action](../CAMERAS.md)
- [Put instruments on stands](../HOLDERS.md)
- [Give a voice to a player in the Room](../SINGING-ROBOTS.md)
- [Arrange a stage](../BANDSTAND.md)
- [Follow a contact through the simulation](../PHYSICS.md)
- [Choose the material of an object](../MATERIALS.md)
- [Turn an impact into sound](../SMASHING.md)
- [Build an object for the Table](../TABLE-THINGS.md)
- [Trace shapes to their sources](../TABLE-MODELS.md)
- [Set up the kick drum and its players](../table/players.md)
- [Operate the piano roll and the throwing machines](../table/piano-machines.md)
- [Play with hand gestures](../HANDS.md)
- [Control the Fourth Hand](../FOURTH-HAND.md)
- [Extend the Fourth Hand across a wide view](../FOURTH-HAND-2.md)
- [Turn a drawing into a performance](../HANDWRITING.md)
- [Play with weather](../WEATHER.md)
- [Play the Stoats game](../STOATS.md)
- [Explore Frogs, Tide, Purl and Proof](../UNRULY.md)
- [Make music in the Yard](../YARD.md)

## Pictures and video

A picture can follow a performance or become a control. Start with a static frame, change one parameter and then decide how to drive it over time.

- [Follow a picture through the song](../VIDEO.md)
- [Build a VideoLab signal chain](../VIDEOLAB.md)
- [Make pictures with the video synth](../VIDEO-SYNTH.md)
- [Combine glitches and wipes](../GLITCH.md)
- [Build a film from a study](../video-studies/WORKSHOP.md)

## Designing an interface

Start with the action a person needs to take. Give it a name and a keyboard path. Check how the same action reads on a phone, in another language and with a screen reader.

- [Apply the interface rules](../HIG.md)
- [Review an instrument or effect](../PLUGIN-STANDARD.md)
- [Build the native plug-ins](../JUCE-FREE.md)
- [Check the native bundles](../JUCE-FREE-CHECKS.md)
- [Review the second round of native checks](../JUCE-FREE-ROUND2.md)
- [Play a Lab in another program](../LAB-PLUGINS.md)
- [Twelve plug-ins](../PLUGIN-TWELVE.md)
- [Exchange sets with Stellate devices](../PLUGIN-SETS.md)
- [Use Stellate without sight](../ACCESSIBLE.md)
- [Lay out a control](../GRID.md)
- [Map a hardware controller](../CONTROLS.md)
- [Choose a display](../DISPLAYS.md)
- [Draw a view](../DRAWING.md)
- [Choose an icon with a familiar meaning](../icons/METAPHORS.md)
- [Collect feedback on the page](../FEEDBACK.md)
- [Translate controls and handbook pages](../LANGUAGES.md)
- [Write and check a playable chapter](../MANUAL-STANDARD.md)
- [Test on a phone](../IPHONE.md)

## Navigating with Atlas

Atlas organizes things in space. Start with a small tree and a camera. Add relationships and live views once you know how the reader will find a particular item.

- [Build a first Atlas view](../LIBRARY.md)
- [Understand the zoomable interface](../ZUI.md)
- [Design for changes of scale](../ZUI-DESIGN.md)
- [Describe an item](../ZUI-KINDS.md)
- [Model a space](../ZUI-SPACES.md)
- [Connect two items](../ZUI-LINKS.md)
- [Compute a zoom and layout](../ZUI-MATH.md)
- [Share a live view](../ZUI-LIVE.md)
- [Choose a component](../ZUI-COMPONENTS.md)
- [Locate the workstation on the map](../ZUI-STELLATE.md)

## Running and measuring the engine

Reproduce a failure with a small song. Record the host, sample rate, block size and build before comparing results with earlier measurements.

- [Read a fault report](../FAULTS.md)
- [Follow a status update to an idle page](../REST.md)
- [Inspect the sound buffer](../SOUND-BUFFER.md)
- [Budget memory for a song](../ENGINE-MEMORY.md)
- [Measure the signal chain](../SIGNAL-CHAIN.md)
- [Set up a listening comparison](../LISTENING-TESTS.md)
- [Inspect the Room map](../ROOM-PROOF.md)

## Plans and open questions

These documents record decisions to make and designs to test. Check the relevant guide and implementation before relying on a proposed feature.

- [Read the development roadmap](../ROADMAP.md)
- [Reproduce an open issue](../ISSUES.md)
- [Compare build targets](../TARGETS.md)
- [Manage the website](../HOMEPAGE.md)
- [Evaluate plug-in hosting on macOS](../PLUGIN-HOSTING.md)
- [Review the model editor design](../MODELLER.md)
- [Consider other things to model](../MODEL-EVERYTHING.md)
- [Find gaps in the sound collection](../GENRES-SOUNDS.md)
- [Write a theory lesson](../THEORY-PLAN.md)
- [Review the Room design](../ROOM-PLAN.md)
- [Compare approaches to rendering a room](../ROOM-INSIDE.md)
- [Explore the instruments on the Table](../TABLE.md)

## Studies and measurements

These findings belong to the recordings, builds and listeners named in each study. Use the methods to repeat a comparison. A score alone cannot establish what a listener will hear.

- [Trace recordings to their sources](../STUDY-SOURCES.md)
- [Read the physical modeling report](../MODELING_REPORT.md)
- [Review General MIDI model coverage](../GM-MODELS.md)
- [See where networks run](../NETWORKS.md)
- [See where each sound comes from](../SOUND-SOURCES.md)
- [Compare the voice with recorded singers](../VOICE-MEASURED.md)
- [Measure a pop vocal style](../VOICE-POP.md)
- [Test a listener model against songs](../GOOD-SONG.md)

## Creative rehearsals

Transcripts from running creative musical tasks through Stellate’s command graph and studio tools, tracing friction points to design and documentation improvements.

- [Creative task rehearsals overview](../rehearsals/README.md)
- [Arabic pop song (D Hijaz to D Bayati)](../rehearsals/01-arabic-pop.md)
- [Learning counterpoint (two-voice species)](../rehearsals/02-counterpoint.md)
- [Minimal-note fugue (sparse subject and stretto)](../rehearsals/03-minimal-fugue.md)
- [Writing a song in notation](../rehearsals/04-notation-song.md)
- [Fooling around in the Room](../rehearsals/05-room.md)
- [Making a tiny music app](../rehearsals/06-tiny-app.md)
- [Writing several one-line songs](../rehearsals/07-one-line.md)
- [Orchestrating across four families](../rehearsals/08-orchestration.md)
- [Adding effects to a post-rock song](../rehearsals/09-post-rock.md)
- [Maqam and Canvas improvisation](../rehearsals/10-maqam-canvas.md)
- [Custom genre remix and mastering](../rehearsals/11-custom-genre-master.md)
- [Independent agent-as-judge evaluation report](../rehearsals/JUDGE_REPORT.md)
