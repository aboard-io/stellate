# The Studio, reviewed

This is about the first Studio page, which is gone. It is kept for what was learned.

Every page and every part: what it is for, where it lives, and what was wrong with it before and after this work. The
pages were opened and measured at 390, 768, 1280 and 1920 px by a tool, which counts what it can count.
Pictures of each were looked at too, and most of what was changed was found by looking. The groups of buttons have their
own list, with pictures before and after: [BUTTON-CLUSTERS.md](BUTTON-CLUSTERS.md). The rules that came out of it are
[HIG.md](../HIG.md), section 18.

## The numbers

The sum over all pages, before and after. Fewer is better.

| Width | Pages | Wider than the screen | Text cut | Small targets | No name | Not reached by keys | Faint words |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 390 | 121 → 119 | 27 → **1** | 47 → **6** | 1290 → **180** | 309 → **0** | 1720 → **0** | 1146 → **1** |
| 768 | 121 → 119 | 0 → **0** | 0 → **6** | 1170 → **144** | 309 → **0** | 1720 → **0** | 1153 → **1** |
| 1280 | 121 → 119 | 0 → **0** | 36 → **6** | 880 → **0** | 309 → **0** | 1720 → **0** | 1156 → **1** |
| 1920 | 121 → 119 | 0 → **0** | 36 → **6** | 745 → **0** | 309 → **0** | 1720 → **0** | 1156 → **1** |

What the counts mean: *small* is under 24 px with another control close by (WCAG 2.5.8). *Faint* is under 4.5 to 1.
*Not reached* takes a press and cannot be focused. A page drawn on a canvas is counted only for its HTML, so a low
number there proves little. Not all of the fall is repair: 908 of the faint words were on an icon page that has been
deleted, and the tool stopped counting what is inside a closed fold, which was most of the last 180 without a name.

## What was found, and what was done

| Found | Done |
| --- | --- |
| Rows of 10 to 50 unlike buttons on the labs, the editors, the effects, the mix, the racks and the song's tools | Each regrouped by what a person came to do: a row of choices, a picker with pictures, a fold, or steps |
| A row's head took a quarter of a small screen, its options were of four shapes, and LFOs shouted over the notes | One 24 px square for every option, a narrower head, LFOs as a faint line until they move something |
| An effect was a name | Each has an icon and a picture of what it does to a test sound, measured in the engine |
| No way to see a whole song | The overview (O): every track one thin line, each a way in |
| A note's velocity was only in a lane below, so a chord's notes could not be told apart | Shown on the note and dragged there, one note at a time or a chosen few with their differences kept |
| The Library had a dozen lists that overlapped, most rows with no picture | One shelf of a few kinds; an icon and a picture on each row, drawn from the thing itself |
| Racks looked alike whoever made them | Knob caps, printing, sliders and lamps by maker and by module; a lamp lights only from something real |
| Dialogs lost the keyboard's place, and some could not be left by Escape | Focus goes in, stays in and goes back; Escape closes the top thing |
| Groups of buttons took a Tab each | One Tab a group, the arrows inside it |
| Colour was the only sign in several places; white words on green, orange and cyan | A shape or word beside the colour; `#111` on the bright ones |
| Pages wider than a phone | None but a few below |
| No component library that could be trusted: its examples were copies | `ui/components.html`: the examples are the Studio itself |
| Nothing to open an instrument in, and no picture of what joins its parts | The instrument window and the patch view |
| The scripted studios showed the internal name of nine kinds of panel in place of the panel | Each is drawn from the open song: fifths, chords, voices, stage, sections, notes |
| Fourteen effect icons were blobs on their coloured tiles | Marks inside a shape take the tile's colour |
| Three of the courses could not go past their first lesson | One page for all six courses, an address for each lesson |
| Video edits could not be undone | They can |
| Pages that did the same thing | Two icon pages, a second counterpoint page and the rooms listed twice in the Library are gone |

## What is left

- The overview's narrow section names are under 24 px on a phone. It is a map: the same sections are full size on the
  timeline.
- A scene's name is cut in the video's strip; the whole name is in the fields beside it.
- On a phone a video scene's settings come after its list, below the fold. So does the Visual Lab's picture.
- WIDTH and the sampled CONVOLVER have no picture. There is no live gain reduction meter.
- In SOURCE, instruments, waves, presets and libraries have an icon and no picture.
- The scripted studios play a click and single notes, not the song, and a pad that says it writes to the progression
  only plays.
- Rack modules 1630, 212, 218, 246, 248, 256, 261, 277, 280, 295, 951 and 956 were drawn without a photograph to check.
- Nothing opens the instrument window or the patch view yet: the instruments' own work does that.

## Not checked

- Nobody has used it with VoiceOver or another screen reader. Names, roles and focus were checked by script.
- No real phone or tablet, and no Safari or Firefox: Chromium at a phone's size with a mouse. With a mouse the machine's
  own studios are drawn small at 390 px; with a finger they have a phone's layout, which was looked at on three of them.
- The dark styles were not measured for contrast.
- Nobody has listened to any of it for this review.

## Every part

Each has an icon, a live example and an address in `ui/components.html`.

### Song

| Part | For | Where | States | Keys | Sizes |
| --- | --- | --- | --- | --- | --- |
| **Note** | One sound: when, how high, how long, how hard. | `#/?over=notes/3/2/1` | At rest, selected, playing, outside the scale, muted by its chance. | Arrows move over the grid. Enter adds or removes. Shift with left or right changes the length. Alt with the arrows moves the note. + and − change its velocity; V is the tool that sets it by a drag, Cmd or Ctrl with a drag does so with any tool. | A row is 24 px; a step at least 14 px, 24 under a finger. |
| **Step** | A drum hit in its place in the bar. | `#/?over=notes/1/1/1` | Empty, hit, soft or hard, playing. | Arrows move. Enter puts a hit or takes it away. | 32 to 76 px tall; a step at least 24 px wide under a finger. |
| **Clip** | What a track plays in a section, drawn as its notes. | `#/` | Empty, filled, with subs, under the pointer, in focus. | One Tab stop for all clips. Arrows move over sections and tracks. Enter opens the notes. | As wide as its section, as tall as its track. |
| **Track header** | Which track this is, how loud, and what its row shows. | `#/` | At rest, muted, soloed, chosen, armed. | Tab through its controls; arrows on the volume. | 212 px wide, 168 on a phone. Every option and LFO is a 24 px square. |
| **Track row** | A track over the whole song: notes, sound, mix or lanes in the same place. | `#/?rows=2.sound` | Notes, transforms, lanes, sound and mix; zoomed to fill the window. | As its header and its clips. | 118 px; the sound and mix rows as tall as they need. |
| **Section** | A stretch of the song with a name and a length. | `#/` | At rest, chosen (its tools show), being stretched. | Arrows move between sections. Plus and minus change the length. Enter loops it. | As wide as its bars. |
| **Chord** | The harmony under a stretch of bars. | `#/` | At rest, sounding. | Enter opens the chord editor. | As wide as its beats. |
| **Circle of chords** | Every chord by how near it is to the key, with the song's own path drawn over it. | `#/?over=chords/5/1` | A chord in the key, out of it, in the song. | Arrows go round and in; Enter takes a chord. | 360 px across; the width of a phone. |
| **Ruler and playhead** | Where in the song you are, and going somewhere else. | `#/` | At rest, looping (the loop is drawn over it). | Arrows go a bar, with Shift four. Home and End. Enter loops the bar. | As tall as its head. |
| **Transition** | How one section gives way to the next. | `#/` | None, set. | Enter opens the choices; arrows; Escape. | One bar. |
| **Curves over the song** | Energy and five more, drawn over the song, that change how it is played. | `#/row/genre` | One curve in hand, the others faint. | Tab to a curve; Enter takes it in hand. | The header is as wide as a track's. |
| **Lane** | A change to a part, bar by bar. The notes stay as they were written. | `#/?rows=2.ops` | None yet, drawn, locked to a repeat. | Tab to a value; arrows change it. | 36 px and up. |
| **Overview** | The whole song on one screen, every track a line. | `#/overview` | At rest, playing, a place chosen. | O opens it. Arrows move; Enter goes there; Escape comes back. | A line is as tall as the window allows: 24 tracks fit without scrolling. |

### Sound

| Part | For | Where | States | Keys | Sizes |
| --- | --- | --- | --- | --- | --- |
| **Shape cube** | Four or more shapes of a sound, and the point between them. | everywhere | At rest, moved by an LFO, on a path. | Arrows move the point. Double-click puts it in the middle. | 132 px wide and up. |
| **Envelope** | How a sound begins, holds and ends. | `#/?rows=3.sound` | Loudness, filter; four stages or drawn by hand. | Tab to a corner; arrows. | 220 px wide and up. |
| **Drum pad** | One drum, with a sound and a chain of its own. | `#/track/1/pad/1` | At rest, struck. | By Tab. | The window. |
| **LFO** | A slow wave that moves a setting. Drag it onto what it should move. | everywhere | Not used (a faint line), in use (its colour). | Enter opens it, with its list of places to go. | In a row head a 24 px square; elsewhere wider. |
| **Effect on a track** | One effect in a chain: a live picture of what it does, over its settings. | `#/?rows=2.mix` | On, off, empty. | The picture is a slider: arrows. The rest by Tab. | 200 px wide and up. |
| **Effect name** | An effect wherever it is named: in a menu, a chain, a list. | everywhere | One. | None of its own. | 16 px in a list, 20 in a menu, 32 on a card. |
| **Send effects** | Effects every track can send some of itself to. | `#/row/fx` | On, off. | By Tab. | Three across; one under another on a phone. |
| **Channel** | A track in the mix: level, mute, solo, where it goes. | `#/row/final` | At rest, muted, soloed. | By Tab; arrows on the level. | 158 px wide. |
| **EQ** | Louder or softer by pitch, drawn as the curve it makes. | `#/row/final` | On, flat, off. | Tab to a band; up and down for gain. | 220 px wide and up. |
| **Level meter** | How loud, now. | everywhere | Still, moving, over. | Not a control. | 6 px wide and up. |
| **Scope** | The sound as a picture: its wave, its spectrum, its width. | `#/row/final` | Still, moving, held. | Enter goes to the next view. | 250 px wide and up; double-click for the large one. |
| **Patch** | The parts of a sound, and what joins them: a signal goes one way, a joint both. | everywhere | A socket: free, used, held, can be joined to the held one. A line: as thick as it is strong, chosen. A part: for the note, the player, or shared by all notes. | Tab goes from part to part, arrows inside one. Enter takes a socket, Enter on another joins them, Escape lets go. Alt with the arrows moves a part. LIST does all of it with plain fields. | A part is 164 px wide, a socket 24 tall. Under 560 px it is a list. |
| **Module, jack and cable** | Sound made by hand: modules, and cables from one to another. | `#/rack` | A jack free, patched, in hand. | By Tab; Enter takes a cable and puts it in. | As the panel is; the rack scrolls. |

### Controls

| Part | For | Where | States | Keys | Sizes |
| --- | --- | --- | --- | --- | --- |
| **Icon** | One picture for one thing, the same wherever the thing is named. | everywhere | It takes the ink of its words. | None: the control it stands on has the name. | 14 px in a square, 16 beside words, 24 in a list. Drawn on 24 units with a round 2-unit line. |
| **Button** | Does what its label says. | everywhere | At rest, under the pointer, in focus, on, off (disabled). | Enter or Space. | 30 px tall, 24 in a row's head, 44 under a finger. |
| **Square** | One option of a row head: a picture, or a letter, and nothing else. | everywhere | At rest, under the pointer, in focus, on. | Enter or Space. Its name is spoken, and shown on hover. | 24 px. Squares that belong together share their edges. |
| **Choice** | One of a few that exclude each other. | everywhere | Chosen, not chosen. | One Tab stop; arrows choose. | As a button. Past six options, a menu or a picker. |
| **Group, and more** | Tools that belong together under one name. What is seldom needed is folded. | everywhere | Folded, open. | One Tab stop a group; arrows inside. | At most five tools in a group. |
| **Menu** | Actions and choices too many to show. | everywhere | Closed, open, with a value chosen. | Enter opens; arrows; letters jump; Escape closes. | As a button; its lines are 28 px, 44 under a finger. |
| **Slider** | A value, its name and its size in one bar. | everywhere | At rest, moving, moved by an LFO. | Arrows; Shift for fine; Home and End. | 24 px tall and up. |
| **Knob** | One setting, turned by ear. | everywhere | At rest, in hand, moved by a route, off. | Arrows; Page Up and Down for a tenth; type a value; Delete puts it back. | Small, middle, large. |
| **Fader** | Values read side by side. | everywhere | As a knob. | As a knob. | Small, middle, large; up or across. |
| **Switches** | On or off, or the next of a list. | everywhere | On, off, one of several. | Enter or Space. | 44 px tall. |
| **Field** | Something typed. | everywhere | Empty, filled, in focus, wrong. | Enter takes it; Escape leaves it as it was. | 30 px tall; 16 px type on a phone, so the page does not zoom. |

### Video

| Part | For | Where | States | Keys | Sizes |
| --- | --- | --- | --- | --- | --- |
| **Scene** | What is on the screen for some bars, shown as its own picture. | `#/` | At rest, chosen, on the screen now, being stretched. | Arrows move between scenes. Enter opens one. Plus and minus change its length, Alt and an arrow its place, Delete takes it out. | As wide as its bars, 56 px tall. |
| **Change of scene** | How one scene becomes the next, as a picture half way through. | `#/video/2/change` | At rest, chosen. | Enter opens the 21 changes, each drawn with these two scenes. | 46 by 28 px, 44 tall under a finger; a cut is a small square. |
| **Video page** | The scenes, the picture large, what is in it from front to back, and what is chosen. | `#/video/1/thing/3` | Following the song, still, a scene or a change or a thing chosen, full screen. | Arrows move in the strip and the list. Alt and an arrow moves a thing forward or back. Delete takes it out. | Three columns; one below 640 px, where the picture stays at the top. |
| **Moving picture** | A picture that is made while it plays, chosen by how it looks. | `#/open/lab/visuals` | Still, moving. | Arrows choose. | A choice is 96 px wide; the picture as large as there is room. |

### The app

| Part | For | Where | States | Keys | Sizes |
| --- | --- | --- | --- | --- | --- |
| **Transport** | Play, speed, key and the way to every other place. | `#/` | Stopped, playing. | Space plays. O opens the overview. | 42 px; two lines on a phone. |
| **Console** | Anything the app can do, typed. | `#/row/repl` | Ready, running, an error. | Tab completes; up and down go through what was typed. | 76 px until it has something to say. |
| **Library row** | Anything that can be opened: song, sound, studio, lesson, picture. | `#/library/all` | At rest, chosen (its preview shows). | Arrows move; Enter opens; type to search. | A row is at least 24 px. |
| **Instrument window** | An instrument open over the timeline, while the song plays under it. | everywhere | One tab for each open instrument. The page above a docked window ends where the window begins. | Escape closes. F6 goes between the window and the timeline. Arrows on the grip, the edge and the corner move and size it; Shift is finer. | Docked, floating, or the whole page; always the whole page under 700 px. It keeps its size. |
| **Dialog** | A job that takes the whole attention for a while. | `#/?over=meter` | Open. | The focus goes in, stays in, and goes back. Escape closes. | As large as it needs, inside the window; the whole window on a phone. |
| **Picker** | One of hundreds: by name, by kind, by picture. | `#/?over=compose` | All, narrowed by a search, one chosen, none found. | Type to narrow; arrows; Enter takes it. | The window on a phone. |
| **Steps** | A job done in an order. | everywhere | Done, here, still to come. | Tab and Enter. | 30 px tall. |
| **Nothing here yet** | What would be here, and the button that adds the first. | everywhere | One. | The button. | The middle of the place it stands in. |
| **Something went wrong** | What is wrong and what to try. | everywhere | One. A reader hears it at once. | The button, if there is one. | One line where there is room. |

## Every page

Faults at 390, 768, 1280 and 1920 px, before → after: all six counts added. A dash is a page that was not there. What is
left names the kinds of fault still found at 390.

### The song

Home: The bar at the top, and the timeline.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| home | `#/` | Make the song: every track, section and lane. | 321 → 0 | 321 → 0 | 317 → 0 | 317 → 0 | nothing |
| overview | `#/overview` | See the whole song and go anywhere in it. | — → 180 | — → 144 | — → 0 | — → 0 | small 180 |
| pad | `#/track/1/pad/1` | One drum pad: its sound, steps and level. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| row-buses | `#/row/buses` | Shared effects that tracks send to. | 2 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| row-final | `#/row/final` | The last mix: EQ, width, loudness. | 27 → 0 | 17 → 0 | 17 → 0 | 17 → 0 | nothing |
| row-fx | `#/row/fx` | The song's effects. | 2 → 0 | 2 → 0 | 2 → 0 | 2 → 0 | nothing |
| row-genre | `#/row/genre` | Choose and apply a genre. | 106 → 0 | 106 → 0 | 102 → 0 | 102 → 0 | nothing |
| row-repl | `#/row/repl` | Type commands. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |
| rows | `#/?rows=2.ops,3.sound` | Two tracks open in different views. | 302 → 0 | 302 → 0 | 298 → 0 | 298 → 0 | nothing |
| score | `#/score` | Read and print the song as notes. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| track | `#/track/2` | One track filling the page. | 123 → 0 | 123 → 0 | 119 → 0 | 119 → 0 | nothing |
| view-lanes | `#/?view=lanes` | Each track as its lanes of movement. | 321 → 0 | 321 → 0 | 317 → 0 | 317 → 0 | nothing |
| view-ops | `#/?view=ops` | Each track as its remixes and options. | 321 → 0 | 321 → 0 | 317 → 0 | 317 → 0 | nothing |
| view-sound | `#/?view=sound` | Each track as its sound and presets. | 196 → 0 | 196 → 0 | 192 → 0 | 192 → 0 | nothing |

### Over the song

Home: Its button in the bar or on the row; it closes back to the song.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| over-chords-5-1 | `#/?over=chords/5/1` | Change one chord. | 5 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-compose | `#/?over=compose` | Start a song by answering questions. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-cpu | `#/?over=cpu` | What the song costs the processor. | 2 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-floppy | `#/?over=floppy` | Save, open, export. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-machine | `#/?over=machine` | How tracks and buses are joined. | 8 → 0 | 8 → 0 | 8 → 0 | 8 → 0 | nothing |
| over-meter | `#/?over=meter` | Beats in a bar. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-motif | `#/?over=motif` | Grow a tune from a few notes. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-notes-1-1-1 | `#/?over=notes/1/1/1` | Edit notes of one clip. | 9 → 0 | 4 → 0 | 4 → 0 | 4 → 0 | nothing |
| over-notes-3-2-1 | `#/?over=notes/3/2/1` | Edit drums of one clip. | 75 → 0 | 77 → 0 | 80 → 0 | 80 → 0 | nothing |
| over-overview | `#/?over=overview` | (moved to its own page) | 321 → — | 321 → — | 317 → — | 317 → — | gone |
| over-perform-dj | `#/?over=perform/dj` | Mix two songs. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| over-perform-looper | `#/?over=perform/looper` | Record loops live. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-perform-mix | `#/?over=perform/mix` | (gone) | 0 → — | 0 → — | 0 → — | 0 → — | gone |
| over-perform-pads | `#/?over=perform/pads` | (gone) | 0 → — | 0 → — | 0 → — | 0 → — | gone |
| over-perform-zones | `#/?over=perform/zones` | Split the keyboard. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| over-scope | `#/?over=scope` | See the sound: wave, spectrum, stereo. | 8 → 0 | 2 → 0 | 2 → 0 | 2 → 0 | nothing |
| over-style | `#/?over=style` | Fonts, colours and density. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |
| over-transforms-1-2-lanes | `#/?over=transforms/1/2/lanes` | Change a clip by a rule. | 2 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| over-tuning | `#/?over=tuning` | Choose a scale's exact pitches. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |
| over-voices | `#/?over=voices` | How many voices, and which. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |

### The Library

Home: LIBRARY.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| components | `#/components` | Every part of the interface. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| list-aging | `#/library/effects.aging` | Tapes, lo-fi chains and sample discs. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| list-all | `#/library/all` | Everything there is to open. | 23 → 0 | 10 → 0 | 28 → 0 | 28 → 0 | nothing |
| list-docs | `#/library/learn.docs` | Documents. | 10 → 0 | 10 → 0 | 10 → 0 | 10 → 0 | nothing |
| list-effects | `#/library/effects` | Effects. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| list-genres | `#/library/genres` | Genres. | 22 → 0 | 22 → 0 | 12 → 0 | 12 → 0 | nothing |
| list-icons | `#/library/learn.icons` | What each icon means. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| list-learn | `#/library/learn` | Courses, lessons and documents. | 12 → 0 | 12 → 0 | 12 → 0 | 12 → 0 | nothing |
| list-manual | `#/docs` | (merged into Learn) | 10 → — | 10 → — | 10 → — | 10 → — | gone |
| list-pictures | `#/library/pictures` | Pictures for the video. | 10 → 0 | 10 → 0 | 10 → 0 | 10 → 0 | nothing |
| list-racks | `#/library/racks` | Racks and their patches. | 16 → 0 | 16 → 0 | 16 → 0 | 16 → 0 | nothing |
| list-samples | `#/library/effects.aging` | (merged into Effects) | 10 → — | 10 → — | 10 → — | 10 → — | gone |
| list-songs | `#/library/songs` | Songs. | 27 → 0 | 14 → 0 | 32 → 0 | 32 → 0 | nothing |
| list-studios | `#/library/studios` | Studios and labs. | 14 → 0 | 14 → 0 | 14 → 0 | 14 → 0 | nothing |
| source | `#/source/effects/fuzz-2x` | Read and change the source of anything. | 106 → 0 | 106 → 0 | 101 → 0 | 101 → 0 | nothing |

### Labs

Home: LIBRARY, Labs.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| lab-bandstand | `#/open/lab/bandstand` | Your tracks on a stage: left and right is pan, front and back is level. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| lab-drone | `#/open/lab/drone` | Four held voices, each a wave cube with its own feedback and inserts, through a filter bank. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |
| lab-garden | `#/open/lab/garden` | Plant notes for fireflies to find, or play a harp and four chords. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |
| lab-gravity | `#/open/lab/gravity` | Balls that play a note when they bounce, and pendulums that swing in different counts. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| lab-life | `#/open/lab/life` | A grid of notes that grows by the rules of Life. | 128 → 0 | 128 → 0 | 128 → 0 | 128 → 0 | nothing |
| lab-racks | `#/open/lab/racks` | Make a track sound old, or open a modular rack. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| lab-solar | `#/open/lab/solar` | Four rings of different lengths turning round one chord. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| lab-subway | `#/open/lab/subway` | Chords as stations: ride a line, or make a route of your own. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| lab-visuals | `#/open/lab/visuals` | Ten moving pictures to shape, a pixel painter, and the scripted pictures, for the video track. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |

### Studios

Home: LIBRARY, Studios.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| phone-loop | `#/open/room/pulse` | The loop studio, for a phone. | 1 → 1 | 1 → 1 | 1 → 1 | 1 → 1 | faint 1 |
| phone-loss | `#/open/room/loss` | The tape loss studio, for a phone. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-acid | `#/open/room/acid` | Edit two bass lines, tap in drums and record filter moves as you play | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-acid-line | `#/open/room/acid-line` | Build the beat, write a bass line that squelches, then answer it | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-bandstand-live | `#/open/room/bandstand-live` | A bandstand for several players, with places on the stage, cues and a mixer | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-breaks-resample | `#/open/room/breaks-resample` | Shape a resonant bassline and set its accents against a break | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-build-instrument | `#/open/room/build-instrument` | Build a hybrid instrument from a wavefolder, FM and a low-pass gate | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-cabinet | `#/open/room/cabinet` | Patch the big cabinet from one oscillator to its sequencer and filter bank | 257 → 0 | 232 → 0 | 156 → 0 | 27 → 0 | nothing |
| studio-chord-compass | `#/open/room/chord-compass` | Pure-SPL harmonic compass: walk the circle of fifths, chromatic semitones, Neo-Riemannian P/R/L, tritone subs & inversions live with smooth voice-leading. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-chords | `#/open/room/chords` |  | 1 → — | 0 → — | 0 → — | 0 → — | gone |
| studio-cubes | `#/open/room/cubes` | Move a point through a cube of waves, then of chords and of drums | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-dj | `#/open/room/dj` | Two records and a mixer, to match the tempo, swap the bass and cross over | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-drum-and-bass | `#/open/room/drum-and-bass` | Chop a break and make it roll, put a reese under it, then switch to half-time | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-dub-cartridge | `#/open/room/dub-cartridge` | All-in-one SPL cartridge: embedded Track 2 dub synth patch, TAPE echo insert, chord stabs, tape throw, XY orb, automation, mixer & coach. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-ear | `#/open/room/ear` |  | 1 → — | 0 → — | 0 → — | 0 → — | gone |
| studio-east-coast | `#/open/room/east-coast` | Patch oscillators through a ladder filter and envelopes in a big black modular | 61 → 0 | 36 → 0 | 4 → 0 | 4 → 0 | nothing |
| studio-form | `#/open/room/form` |  | 1 → — | 0 → — | 0 → — | 0 → — | gone |
| studio-fux | `#/open/room/fux` |  | 1 → — | 0 → — | 0 → — | 0 → — | gone |
| studio-genre-ears | `#/open/room/genre-ears` | Hear the band play any genre, a part at a time | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-genres | `#/open/room/genres` | Pick any genre and learn its pulse, feel, bass, chords and lead | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-grain-keys | `#/open/room/grain-keys` | A choir and two bells played from the keys as clouds of grains. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-grain-study | `#/open/room/grain-study` | One held chord read back as four grains at once, longer, lower and scattered. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-gravity-arp | `#/open/room/gravity-arp` | Physics & audio-reactive SPL studio: bouncing arpeggiator particles, Euclidean rhythm polygons, live audio scope, QWERTY & MIDI CC bindings. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-harmony-lab | `#/open/room/harmony-lab` | SPL SDK studio: Circle of Fifths, Notes, Chip, Synth, OST Jam, and XY Pad. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-horns | `#/open/room/horns` | Sculpt brass flare, breath pressure, warm horn chorus and expressive vibrato | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-life-sequencer | `#/open/room/life-sequencer` | Stateful Conway's Game of Life step sequencer in pure SPL that evolves melodies and commits to your song. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-melody | `#/open/room/melody` | Write a tune someone could sing back, over four chords going round | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-mix | `#/open/room/mix` | Bring a band's song up from silence, one fader at a time | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-oscillator-study | `#/open/room/oscillator-study` | Nine tuned sources opened by a drum, a swept echo, and noise through octave filters. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-pendulum-clock | `#/open/room/pendulum-clock` | Polyrhythmic swinging pendulums, orbital clock, and generative Euclidean beats in pure SPL. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-perform-desk | `#/open/room/perform-desk` | Pure-SPL live performance desk: OST scene launcher, FX snapshots, XY pad, mixer, automation, and scale keys. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-piano-pedals | `#/open/room/piano-pedals` | Shape piano lid brightness, hammer strike, sympathetic decay and sustain pedal release | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-pocket-canvas | `#/open/room/pocket-canvas` | Pure-SPL port of Pocket Play: touch harp strings, song-writing chord pads, XY tone orb, and chord lane. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-pulse | `#/open/room/pulse` | Tap a drum part, shape single hits and hear how swing changes the song | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-sing-a-line | `#/open/room/sing-a-line` | Sculpt vocal formants, throat timbre, expressive glide and harmonic choir shimmer | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-splice-study | `#/open/room/splice-study` | One gong on tape, cut in four, put in another order and spliced. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-synth-drop-lab | `#/open/room/synth-drop-lab` | Reactive filter drop studio with arrangement automation, XY pad, chip macros, and live coach. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tape | `#/open/room/tape` | A phrase on tape: slow it, turn it round, cut, splice, loop, echo and wear it | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tape-study | `#/open/room/tape-study` | A hand bell at five speeds and a gong backwards, round a tape loop. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tonnetz-lattice | `#/open/room/tonnetz-lattice` | Neo-Riemannian harmonic triangle lattice built purely with SDK canvas_view, automation, and live keys. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-echo-chamber | `#/open/room/tool-echo-chamber` | A loudspeaker and a microphone in a bare room | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-generation-loss | `#/open/room/tool-generation-loss` | A copy of a copy of a copy, each duller, noisier and less steady | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-grain-cloud | `#/open/room/tool-grain-cloud` | Four grains at once from the last seconds of the track | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-octave-filters | `#/open/room/tool-octave-filters` | Eight filters an octave apart, 63 Hz to 8 kHz, two octaves a knob | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-oscillator-bank | `#/open/room/tool-oscillator-bank` | Mix five sine waves, three square waves and noise | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-plate | `#/open/room/tool-plate` | A steel plate on springs, driven and heard | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-ring-modulator | `#/open/room/tool-ring-modulator` | The track times an oscillator, or its left channel times its right | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-tape-loop | `#/open/room/tool-tape-loop` | A loop of tape past four playback heads, the last recorded again | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-wobbulator | `#/open/room/tool-wobbulator` | A sine swept up and down by a slower one | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-tool-wow-and-flutter | `#/open/room/tool-wow-and-flutter` | A transport never quite steady, so the pitch wanders and shakes | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| studio-west-200 | `#/open/room/west-200` | Patch the cream cabinet from one complex oscillator to a patch that plays itself | 218 → 0 | 191 → 0 | 59 → 0 | 53 → 0 | nothing |
| studio-west-coast | `#/open/room/west-coast` | Bend sines into timbre and strike it through a low pass gate in a cream modular | 35 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |

### Learning

Home: LIBRARY, Learn.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| course-bass | `#/open/course/bass` | Interactive lessons with live keyboard/grid checks and model answers. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| course-counterpoint | `#/open/course/counterpoint` | Interactive lessons with live keyboard/grid checks and model answers. | 1 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | nothing |
| course-drums | `#/open/course/drums` | Interactive lessons with live keyboard/grid checks and model answers. | 128 → 0 | 128 → 0 | 128 → 0 | 128 → 0 | nothing |
| course-harmony | `#/open/course/harmony` | Interactive lessons with live keyboard/grid checks and model answers. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| doc | `#/docs/first-song` | Read, and play the examples in the text. | 55 → 0 | 57 → 0 | 58 → 0 | 58 → 0 | nothing |
| learn-chords | `#/library/learn/learn:chords` | Hands-on diatonic chord room with progression playback. | 10 → 0 | 10 → 0 | 10 → 0 | 10 → 0 | nothing |
| learn-cof | `#/library/learn/learn:cof` | Open the full Circle of Fifths, Tonnetz lattice, and voice-leading editor. | 10 → 0 | 10 → 0 | 10 → 0 | 10 → 0 | nothing |
| learn-ear | `#/library/learn/learn:ear` | Train intervals, triads, and chord progressions by ear. | 10 → 0 | 10 → 0 | 10 → 0 | 10 → 0 | nothing |
| learn-form | `#/library/learn/learn:form` | Arrange verses, choruses, bridges, and energy arcs. | 10 → 0 | 10 → 0 | 10 → 0 | 10 → 0 | nothing |
| learn-fux | `#/library/learn/learn:fux` | Write 1st–4th species counterpoint over a cantus firmus with live voice-leading checks. | 12 → — | 12 → — | 12 → — | 12 → — | gone |
| tutorial-acid | `#/open/tutorial/acid` | Build a beat and choose where the bass slips between notes. Then play the filter like an instrument. | 1 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |

### Racks

Home: LIBRARY, Racks.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| rack | `#/rack` | Build a sound from modules. | 95 → 0 | 95 → 0 | 95 → 0 | 95 → 0 | nothing |

### Video

Home: The video row.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| picture-80-cassette | `#/open/picture/80-cassette` | Watch the reels spin behind the label. Change Turns to wind the tape faster. | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | nothing |
| row-video | `#/row/video` | The video under the song. | 101 → — | 101 → — | 97 → — | 97 → — | gone |
| video | `#/video` | The video under the song. | — → 2 | — → 2 | — → 2 | — → 2 | cut 2 |
| video-add | `#/video?over=add-to-scene` | Choose what to put in a scene. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| video-change | `#/video/2/change` | How one scene becomes the next. | — → 2 | — → 2 | — → 2 | — → 2 | cut 2 |
| video-into | `#/video/2?over=scene-change` | Choose a change of scene. | — → 0 | — → 0 | — → 0 | — → 0 | nothing |
| video-thing | `#/video/1/thing/3` | One thing in a scene, and its settings. | — → 2 | — → 2 | — → 2 | — → 2 | cut 2 |

### Other pages

Home: Its own address.

| Page | Address | For | 390 | 768 | 1280 | 1920 | Left at 390 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| components-page | `components.html` | Every part of the interface. | 61 → 1 | 61 → 0 | 61 → 0 | 61 → 0 | off 1 |
| icons-page | `icons.html` | (deleted: the component library shows every icon) | 908 → — | 908 → — | 908 → — | 908 → — | gone |
| sheet-page | `sheet.html` | (deleted: the component library shows every icon) | 0 → — | 0 → — | 0 → — | 0 → — | gone |
