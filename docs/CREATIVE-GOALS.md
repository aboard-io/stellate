# Ten ways to judge Stellate by the music people make

Each challenge starts with a new user and ends with an editable piece. Keep the song, the rendered media, a manual walkthrough, and a rehearsal that changes its mind. The club track and minuet have executable rehearsals. The other eight are briefs for future work.

| Challenge | What the composer does | Evidence worth keeping |
|---|---|---|
| 1. Make the room jump | Build a club groove, take away its weight, then land a huge drop. | Compare the two mixes at the same volume. Check the roll, one clear beat, a downbeat with bass and a sustained groove. |
| 2. Write a first minuet | Write a question in 3/4 and answer it with harpsichord, cello and strings. | Keep a changed opening, hear eight downbeats and compare the two cadences. |
| 3. Turn a voice memo into a song | Record a short idea, find its pulse, add chords and make a chorus. | Reopen the project and hear the original take in time. Change the tempo and check the downbeats. |
| 4. Make two melodies talk | Enter a tune, imitate it in a second voice and edit the reply. | Solo each line, then listen together. Mark crossings and let the composer defend a deliberate exception. |
| 5. Trade phrases in Bayati | Answer an oud with a violin, modulate and return home. | Inspect the pitch contour through the decay. Have a musician judge phrasing and arrival separately. |
| 6. Turn a kitchen into a drum kit | Sample four objects and perform a beat with a fill. | Each pad recalls its own recording. The fill resolves on beat one and survives save and reopen. |
| 7. Play an impossible room | Arrange a mechanical percussion duet, move a plate and change the walls. | Match contacts to onsets. Compare the direct sound and decay before and after the move. |
| 8. Draw a changing piece | Use only shapes to phase two repeating figures and constrain improvisation. | Replay a seed, change one rule, recover the original and compare event traces. |
| 9. Make a patch breathe | Build a sound from silence, patch a modulator and perform one evolving phrase. | Remove the cable, verify the modulation disappears, undo and compare renders. |
| 10. Cut a music video by playing it | Trigger film and synthesized feeds with notes and make a glitch wipe land on a chorus. | Compare frame changes with note times and inspect the exported movie after moving the chorus. |

## How the guide works

A goal is a small model of the facts that matter for one job. The song remains authoritative. The model never clones or plays speculative songs. Each action names a live command, required facts, facts it gives or removes, and optional Fluent message IDs for its role in this goal. The same command can have different instructions for different jobs. See [the two-bar break](../ui/tutorials/drop.spl) and [the second pass](../ui/tutorials/bigger.spl).

An example of the interface for a host with a real track and transport follows.

```js
const C = window.S88C
const goal = {
  target: ['heard'],
  actions: [
    {id: 'soften', command: 'track.level', args: {t: 0, value: 32}, gives: ['quiet']},
    {id: 'listen', command: 'transport.from', args: {bar: 0}, requires: ['quiet'], gives: ['heard']}
  ]
}
const controls = C.map({goal})
const measures = C.goals.measure(goal)
const advice = C.goals.recommend(goal, fact =>
  fact === 'quiet' ? window.S88.song.tracks[0].level <= 32 : heardSinceLastEdit)
```

The host supplies the listening evidence (`heardSinceLastEdit`), waits for consent, applies one suggestion and observes again. The club card uses the existing note editor to bind the correct part and track before writing notes. A custom availability predicate can check a gesture that has no current selection yet. Future availability is predicted from declared facts. Incorrect declarations can still lead to bad advice. Always test live commands and their consequences.

### Three degrees of control

- Use `C.goals.render(actions,width,S88Plain.goalKit(send))` to get rows of existing controls. The host mounts the rows and supplies a gesture handler. It re-renders on size, language or state changes. The layout preserves order and groups, minimizing rows and then wasted width for the supplied minimum sizes and an eight-pixel gap.
- Provide a named widget such as `circle` on an action and add a matching `{min,draw}` entry to the kit. The club guide uses this for the suggested edit and its manual alternative.
- For a fully custom canvas, read `C.map({goal})` and map gestures directly. Keep keyboard and screen reader equivalents. Preserve the same command IDs, translation keys and evidence checks.

### Shapes and the views on its map

Open Studios. Shapes is under “Generate patterns”. The triangle and square meet every twelve pulses. Change a corner to a rest, send the figures in opposite directions or vary the notes after their opening. Keep notes writes the performance to a new pattern. An occupied cell keeps its previous music.

[The Shapes map](../ui/shapes-map.js) uses `C.surface({placements})` to expose thirteen controls. Seven bind different arguments to one vertex command. `C.surface({goal})` can instead take the actions of a goal. Both retain the song's history, availability checks and live argument ranges. Use a small selection for each job. Rebuilding the entire registry on every playhead tick is expensive.

A view names a selection of the map. [Zoom Atlas](LIBRARY.md#give-a-map-more-than-one-view) turns those names into places and owns their lifetime. The [instrument](../ui/shapes-lab.js) adds the geometric drawing, live pulse and compact kit controls. Zoom out to reveal the other four views. Atlas generates their editors from the same bindings. Changing views keeps the music playing. Leaving the lab stops its preview.

Run `node tools/rehearse.mjs shapes` to compare a player using keys, one discovering the controls and one restricted to the four generated views. They try the same five tasks. The rehearsal verifies the retained notes, plays the pattern offline and saves the song and WAV under `build/shapes`. [The editable script](../ui/spl/examples/shapes.spl) is a separate example with a rest in the triangle.

### What quality means here

Breadth-first traversal counts declared actions. Reverse reachability identifies states that cannot reach a finish. A bridge is a command whose removal destroys every successful route. A dead end is an unfinished state without a state-changing edge. An unused action can indicate an impossible prerequisite or an unnecessary control. These measures adapt Appenjoyer's command measures to combinations of musical facts. State expansion stops at 2,048 states by default. A truncated analysis withholds negative conclusions.

Use the shortest path as a baseline for effort. Report musical outcomes, user effort and reachability separately. A loud transient alone cannot establish a good drop.

## Goal, plan, map and path

- A **goal** says what success sounds like and what can be verified in the song. For the minuet, return to the opening idea, then land on G after leaving the first phrase open on D.
- A **plan** is an example attempt, including moments to hold a suggestion back. One example cannot establish a prerequisite.
- The **map** exposes actions, their arguments, availability, effects and help. Use `C.map({goal})` for one goal or `C.map()` for the whole registry. The older `C.graph` spelling remains an alias for existing clients.
- A **path** is a route from current evidence toward a goal. Ask again after an edit, a refusal or Undo. The person chooses the next change.

Appenjoyer's runtime sketcher (packages/runtime/engine/src/sketch.ts) compares successful and refused attempts. In a music lesson withholding a suggestion is a teaching choice. A composer can still add strings before writing a melody. The [path drafter](../ui/os/core/goals.js) only proposes a prerequisite when examples differ in one fact and all successes agree. Unexplained examples are returned for review. The inputs assume a closed vocabulary of known facts.

### What the minuet generates

[Two authored plans](../ui/tutorials/minuet.spl) give both orders for adding lower voices and both orders for resolving them. Each `{wait:"copy"}` is a negative example at that place in the plan. The drafter infers that copying needs both voices. The planner can combine the choices into four complete paths. The card binds checks to commands, targets the right clip, prepares a private copy when necessary, looks up localized teaching text and lays out controls. Each press materializes the actual note arguments against the current song so the opening survives. The musical examples, copy, checks, planning examples and reusable card layout are authored.

### Rehearse with the page closed

Run `node tools/rehearse.mjs minuet`, `node tools/rehearse.mjs club` or `node tools/rehearse.mjs goals`. The [lesson hand](../tools/compose/rehearse-lesson.mjs) uses the card’s binder, controls as data and real commands. It chooses an alternative, undoes a suggestion, writes an independent opening for the minuet and compares the two phrases. It uses offline audio as evidence that a listening action produced sound. This cannot prove a person heard or liked it. Songs, WAV files and measurements go under `build/minuet` and `build/club`. A visual inspection is outside this loop. If evidence is missing, expose it on the map.

### Combining goals

Use `C.goals.compose(parts,actions)` to combine requirements, preferences, human review questions and priorities. Conflicting dimensions such as two simultaneous meters need a decision. Assign each to a separate passage or choose one. Assessment reports missing facts, unknown requirements and pending review separately. Suggestions protect achieved goals and preferences first, then favor shorter paths, author priority and useful gains.

[The genre rehearsal](../tools/compose/rehearse-goals.mjs) projects meter and preferred pace from existing genres. It combines four examples with D Bayati, checks the song and Undo, and leaves phrasing to a listener.

### What a genre studio can infer

Open `#lab:genre-studio/in` and choose **Edit genre**. The [recipe compiler](../ui/genre-studio-recipe.js) builds a map over the genre draft. It takes the core players, their priorities, meter, scale degrees, chord cycles, variations, form and performance dials from genre data. The shared renderer provides the control types, layout, gestures and picker. No genre needs its own screen.

**Hear arrangement** plays a temporary song. The first edit to a generated pattern keeps that take’s motif for its player. A variation changes how a section uses the pattern. Editing the pattern updates every use. During playback the last good take keeps playing while the next take builds. Only the newest result enters the next-bar queue. Changing **Take number** keeps written patterns, player settings and instrument choices. **Try another take** resets the entire draft to the opened genre and advances the seed. Undo restores the edits and seed together. **Save genre** keeps the reusable source under Yours. **Compile to Arrange** replaces the song with this take after confirmation. Edits in Arrange belong to that song. Compiling again does not merge those edits into the genre.

The section cards select what you edit. The monitor follows the arrangement that is playing. Choose a section, then **Use here** or copy a pattern to bring its player into that section. A variation transforms each use of the source pattern. The monitor distinguishes a generated performance from a written pattern, and shows a rest when a player drops out. A generated drum grid shows the first bar of the selected role’s phrase. The drummer can vary later bars. Inside **Playing rules and sound**, **How this player improvises** changes the generator’s style and probabilities. Writing a note or articulation pins the motif and replaces that generator for the player.

The Acid House recipe illustrates three independent decisions. The bass has a repeating four-bar filter wobble at 55% depth under **Instrument motion**. **Opening up** requests a rise across eight bars. Its Build role also adds a high pass. Explicit sweeps take precedence over automatic cutoff ramps and protect the player from random dropouts. **Off** overrides the automatic build filters for that player. The patch wobble has its own Off switch. These rules are shared across genres.

Command Graph's `compileMap` binds live placements and a stable view plan. Atlas maps the genre role to the shared pattern editor. Stellate chooses the musical roles, pitches, ranges, defaults, section rules and transformations. Command Graph's `createPreview` discards stale builds. Stellate owns the next-bar audio handoff and the single temporary undo step. See [Compiling a Studio](LIBRARY.md#compile-a-studio-for-a-goal) for an example outside music.

Run `node tools/compose/rehearse-genre-recipe.mjs --engine` to compare a live instrument swap with unchanged playback in the browser audio engine. Run `node tools/rehearse.mjs genre-recipe` to measure what changes in the rendered score, including save and reload. Run `node tools/compose/rehearse-genre-recipe.mjs --catalog` to check placement keys and controls across the catalog as well.

### Exploring the genre graph

In **Explore → Genre map**, choose a destination. Tap a stop to apply its sound and playing habits to your existing material. Drag between dots and release to mix up to three neighbours in a single undoable edit. **Clear pull** removes the map contribution. **Open & play original** takes you to a new draft of the selected genre, including its own patterns and meter. Undo returns to your previous draft.

The [network](../ui/os/app/genre-network.js) reads the factory definitions. Similarity combines three normalized comparisons. Sound accounts for 55% through instruments, playing styles, dials and feel. Tonality accounts for 20% through pitch sets, tuning and voicing. Traditions account for 25% through declared traditions, practice, meter, rhythm cycles and instrumentation. These are design weights. A route describes shared settings in this collection and makes no claim about historical influence.

Each genre links to its seven closest neighbours. Command Graph finds disconnected components, which the compiler joins at their closest pair. Its `clusterMap` groups the resulting graph. `findPaths` changes the cost of each link for the chosen comparison while the dots keep their positions. The projection approximates similarity. Drag weights come from distance on the screen. Inspect `recipe.network()` for the nodes, edges, groups, routes and blend function.

**Tendencies** combines settings that distinguish each community from the whole library. Small marks show when patches can switch. **Performance** edits independent dials. **Song energy** draws a genuine curve over time. The composer integrates the curve over each section's duration. Save and Arrange receive the resulting genre settings. Blend handles belong to the current editing session.

### Measuring what a genre studio can edit

The [source compiler](../ui/genre-studio-compiler.js) reads the resolved SPL fields, including inherited defaults. Validators supply numeric limits and vocabularies. The generator tables supply styles, probabilities, ranges and choices. The map supplies availability and dispatch. A player with a filter cycle gets the same automation editor regardless of its genre. Independent percussion gets a grid for its own cycle. Additional players get their own instruments and playing rules.

The specialized editors and the generated controls both report `meta.source`. An edit through `design.genre.parameter` validates the revised script and applies the difference to the draft, preserving the pattern bank, handwritten marks and section assignments. To add a musical capability, describe its values in the schema, bind the corresponding map action and test its effect on the compiled music. Keep names of individual genres in the data and rehearsal fixtures.

Run `node tools/rehearse.mjs genre-coverage`. For a single case run `node tools/compose/rehearse-genre-coverage.mjs "ACID HOUSE"`, substituting `MINUET`, `SHAABI` or `DRONE` as needed.

- `recipe().coverage()` reports each resolved path once. Repeated sections, buttons, voices within a choice and individual steps do not inflate the count. An editable path has an enabled binding. A partial path exposes only some operations, such as pinning a preset from a weighted bank. Derived paths include inactive parts and progressions outside the current selection. Hidden paths give a reason. A missing binding without an explanation fails the catalog rehearsal.
- The live rehearsal changes one control per distinct generated rule or tuning path, checks the value, compares the playing arrangement at seed 88, then undoes it and checks both draft and music. It excludes text fields and measures the pattern grids and other specialized actions separately. A saved setting can leave the music identical when its player rests or its condition never occurs. A score difference alone cannot establish audibility or musical quality.
- Known limits include per-hit chance editing, alternate drum bars, writing independent melodic parts for extra players, and editing a generator’s full library of figures. These remain available in the genre source.

### Where a genre edit lands

After `await A.designGenreSettled()`, inspect `recipe.impact()` on the same map instance that received the edit. Each change has an absolute bar (one-based within the audition), section index, local bar and affected players. The studio shows the next changed bar and marks affected sections. The comparison follows installed scenes and pattern passes. It excludes unused notes, muted parts and console restore data. It measures differences in the compiled performance. It cannot measure perceptual loudness, masking or effect tails.

At seed 88 the 64 formerly unchanged probes break down as follows. The rehearsal keeps their source paths and checks that each repaired probe changes playback and every unchanged one carries a condition.

| Take | Changed now | Still conditional | Examples |
| --- | ---: | ---: | --- |
| Acid House | 5 | 11 | Drum tone at bar 1, accompaniment, filter and exciter at bar 33 |
| Minuet | 2 | 8 | Harpsichord at bar 1, violin settling at bar 19 |
| Shaabi | 1 | 15 | Drum tone at bar 9 |
| Drone | 3 | 19 | Cello chorus at bar 1, lead chorus and exciter at bar 29 |

The other 53 probes include 9 cast choices, 8 form defaults superseded by sections, 6 settings for a missing accompaniment player, 14 harmony choices, 4 walking bass choices, 4 drummer responses, 2 melody weights or bounds, 2 played-phrase rules, 2 scale choices, 1 accompaniment mode and 1 key change. An explanation means a known prerequisite or equivalent result on this take. It does not prove that every combination of rules works. See `tests/genre-rule-performance.test.mjs` for paired examples and `tests/genre-studio-mix.test.mjs` for checks after the console.

`recipe.voices()` follows the current audition. Each bar lists sounding players and the notes and syllables actually assigned to them. For Afrobeats, audition and choose Second Voice to reach Hook. Edit shared lines, a section override or the singer’s own words. Clear an override to resume shared words. The instrument cast can differ from the script. Use Switch lead to singer to hear the lead sing too. Meter edits fit each source bar separately. Steps past a shorter bar’s end are trimmed, and Undo restores them.

### Finding a control by ear

Start with a bar you want to change. These commands use the same take as the genre rehearsals (seed 88). They list the playing parts and suggest up to three enabled map controls. They leave the suggestions for you to choose.

```sh
node tools/compose/inspect-genre.mjs "ACID HOUSE" 25 filter
node tools/compose/inspect-genre.mjs AFROBEATS 5 "section lyrics"
node tools/compose/inspect-genre.mjs MINUET 1 "mute viola"
```

Zoom Atlas indexes the notes in musical steps across player rows. At a bar line, a held note belongs to the new bar and a released note drops out. Command Graph ranks controls from the selected section and players. A syllable on a note makes lyric controls relevant. The word “voice” in a part name alone tells us little about who sings.

Run `node tools/rehearse.mjs genre-navigation` to try five edits in memory, check every genre is reachable, and rehearse routes, blends, energy, undo and restoration of the previous song. This measures the compiled score. Listening is still necessary to judge how much a filter changes the sound.

### Playground

Open **Studios → Playground** or choose **Playground** in Genre Studio. Search for a genre, tradition or scale. Your first pick changes the whole band, including Production. Click one player to change just that part. Shift-click to add or remove players, or use **Select several** on a touchscreen. **Everyone** clears the selection. **Random instruments** changes the selected sounds while keeping their notes and the current mix. You can also drag the musician onto a dot. **By role**, **Tonality** and **Traditions** redraw the same catalogue around different musical relationships. Changing the view leaves the song alone.

Drag a musician between dots to hear a blend of its two nearest genres. To compare any two genres, choose the first one, select **Blend with…** and pick the second. Start at **50/50**, then drag the marker along the line or adjust the percentage. Pull off the line to explore other pairs. Each sweep takes one **Undo move**. The beat continues while the next bar picks up the latest position.

Shared hits interpolate timing, strength and length. Attacks unique to each side fade in or out. The player chooses whole pitches and chord voicings from each side and keeps a single instrument and tuning from the stronger side. Drums blend tempo and swing. Production blends sends, tape, glue and the mono bass cutoff. While recording, the opening tonic and swing subdivision stay fixed. Swing amount, channel effects, levels, sends and master processing follow each move on the next bar.

Playground uses the producer’s Smart Mix role targets to balance the players as you move. A blend interpolates those targets in decibels. Vinyl styles bring out delay and reverb behind the melodic parts while leaving the rhythm section’s sends alone. Record stores the actual fader and send values, so playback never runs a fresh mix. The master filter and stylus share slots across the take. Song automation switches their wet levels and settings, including wear, at the recorded downbeats. These lanes remain editable in Arrange. The recording is an editable performance. Free-running effects and instrument noise can vary on replay.

For a whole-band blend the later genre has more say over production. Its relative weight grows by one per twenty years, up to five times the older genre’s weight. A 50/50 blend of Minuet and Lo-Fi puts 83% of the desk on Lo-Fi in either direction. The player percentages stay at 50%. To override that choice, move Production directly, then pin it. In the Production view, search for `vinyl` to find genres that call for a record surface. These use one stylus on the complete mix, including reverb and delay. The map exposes the year, processors, tape and glue on the Production placement.

Try **Drums** and **Bass** on “drum and bass”, **Melody** on “Arabic pop” → **Shaabi**, and **Voice** on **Beirut Tarab**. **Lasso** selects the players inside the loop. **Pin** holds a player in place even when you choose **Everyone**. **Double** adds a second player you can move independently. **Draw path** visits one stop per bar.

The [genre field](../ui/os/app/playground.js) takes complete phrases from Stellate’s composer. The drummer sets the tempo. The melody supplies the mode and tuning. Other pitched parts adapt to it. Voice uses a soprano on “ah” and borrows a melodic contour when there is no sung line. Production supplies sends and effects. Players share a tempo and retain their own bar lengths.

Choose **Record**, make changes and choose **Finish**. Moves within a bar resolve together at the next bar. **Hear recording** follows the players through the take. **Open in Arrange** turns it into editable patterns and sections in one undoable step. The take stays in memory until you leave the field or record again. The ordinary loop recording limit is 64 bars, subject to the song’s track, sound and bus limits.

**Sound mixer** sits beside the genre map. Draw from an instrument to set its path. Left and right pan the sound, up makes it louder. Each dot marks one transport measure, including the last leg back to the start. Release to cue the loop. Each instrument can have its own length. The arrow keys draw a short out-and-back loop. **Clear loop** restores the producer’s balance. Recording keeps the phase of each loop as editable pan and level automation.

Choose **Connect**, then the leader and the player who should listen. You can also drop one player on another. The answering player can make room, follow the melody or fill rhythmic gaps. The mixer names the relationship. Open **Ensemble** to change it or adjust its strength. **Disconnect** restores their independent parts.

The map exposes the selection as `selection` and applies it through `pick`, `blend-picked` and `again`. Send `motion-1` a `points` array of 2–16 normalized positions, for example `[{"x":-0.5,"y":0},{"x":0.5,"y":-0.3}]`, or `[]` to clear. The `ensemble` placement accepts the leader and partner indices with `mode` set to `auto` or a particular musical relationship. The earlier six-sound instrument remains available to scripts through `playground.open mixer=true`.

Run `node tools/rehearse.mjs playground` for both instruments. To save the 32-bar rehearsal as `build/Across-the-Field.s88`, run `node tools/compose/rehearse-field.mjs --song`.

### Rehearsing a genre duet

Start with a groove, then put the other genre on Melody and Harmony. Listen to the lead on its own for a bar. Bring in the bass, then the drums. When the tune returns, try blending the melody 49% toward the rhythm genre for two bars, then undo it. This keeps the same lead instrument and tonic while changing its attacks. If the line loses its shape, use the denser version as a fill.

**Call and response** is on by default for genre mixes. Follow the highlight between musicians, or switch it off to compare the layered parts. A single genre and the Sample and Translate modes keep their own phrasing. Record captures switches on bar boundaries. Keep writes the actual notes to editable patterns.

The conductor reads the same seeded genre recipe as the band. It keeps three kinds of time separate.

- The **meter** gives each source bar its subdivisions and beat groups. A 7/8 bar grouped 2+2+3 has different places to land from a bar grouped 3+2+2. Each player keeps that bar length against a common tempo. Put Bulgarian on Drums and Minuet on Melody. A bar of drums takes 14 transport steps, the violin takes 12. Their downbeats coincide every 84 steps, after six drum bars and seven violin bars. With eight native bars of material each, both parts return to the beginning after 672 steps (42 transport bars). Select a player to see their meter.
- The **rhythm** can be a named cycle from the theory shelf, a player's independent loop or a succession of written drum bars. The shelf length and the number of drum bars can disagree. Keep both. For example, the Lancaran in the library takes 32 source steps across two generated bars, while the drummer has four bars of variations.
- The **phrase** can be an explicit call and answer, as in Highlife's four bars plus two. A written answer gets whole bars when another upper voice is available. Otherwise the conductor considers a player's loop, a multi-bar metered cycle, paired phrases, recurring attacks or a repeating ending and finally a changing chord sequence. Rhythm and harmony are evidence for a possible phrase, not proof. For free time or no reliable period it only looks for a breath in the notes.

Read `place-i.meta.timing` for a player's source meter, native group starts, shelf identifier, cycle length in source steps, bars to realign, written drum bars, phrase basis and length, optional call and answer lengths, and tempo stretch. `bars: 0` means no regular phrase was inferred. Both sides of a blend run on their own clocks. The dominant source supplies the displayed meter and the lead sets the windows for call and response. The kit plays through the exchanges. In transport steps, `barSteps` and `cycleSteps` give the played lengths of the bar and source excerpt or loop, and `barStep` and `cycleStep` give their zero-based playheads. A player can have a repeating loop without having a regular phrase.

On the map, `playground.dialogue` toggles the switch or accepts `on`. Read `dialogue.meta.turns` for the live score. Its `meta.width` is the duration of each turn in transport steps, and `meta.bars` is the preview length in 16-step transport bars. Each entry has a phrase `basis`, `bars` and zero-based `position`. The `pulse`, `lead` and `answer` fields are musician indices, including copies, or -1 if absent. `step` is the first reply attack and `echo` lists the attacks that took the call's rhythm. A whole-bar answer can start on step zero. `meta.current` and `meta.step` locate the playhead, including the starting phase of a recording.

Playground looks for a common return of phrase and groove. With different meters or independent loops it also includes each source excerpt. The live score spans at least eight transport bars. If the return would fall beyond the 256-bar preview, Playground plays the first 256 bars without forcing an earlier restart. It packs the score into editable patterns of up to 256 steps each. Recording and changes still use transport bar boundaries, and a recording can start partway through any of the players' cycles. A sparse drum intro gives way to an established groove on the drummer's own pattern boundary. Sample mode retains its separate four-bar audio print.

Run `node tools/rehearse.mjs duets` to try five arrangements, or `node tools/compose/rehearse-duets.mjs --songs` to write the editable takes under `build/duets/`. Check the original backing with the switch off, the handoffs, uneven meters, free phrasing, a switch between different cycles during recording, playback, Keep and Undo.

### Playing an ensemble

Open **Ensemble** in Playground. Try **Listen and adapt** with the lead and respondent on Auto. The conductor considers the players' written practices, how often their attacks coincide and how busy each line is. It leaves existing call-and-response handoffs alone. The relationship switch starts on **Original parts**. **Call and response** remains a separate switch.

Drag one musician's card onto another to choose a pair, or use **Lead** and **Respond**. Listen to the same passage with **Fill the gaps**, **Follow behind**, then **Move in contrary motion**. Strength controls how far the respondent moves. Rhythm modes can involve the kit. Pitch modes need two sounding pitched players. A muted part, a rest, a line already doing what you asked or zero strength can leave a turn unchanged.

| Control | What to listen for |
| --- | --- |
| Vary the same tune | One melodic contour in two registers with different attacks |
| Hold a pedal note | The respondent sustains its lowest opening note while the other player moves |
| Trade the foreground | The players alternate emphasis without cutting out the groove |
| Come together or Drift apart | Attacks move toward or away from each other across the inferred phrase |
| Make space | The respondent yields during the lead's notes |
| Find shared pitches | Bass and harmony use degrees shared with the melody, comparing each tuning relative to its tonic within 22 cents. The melody keeps its own tuning. |
| Change paths on shared downbeats | After the first move, a drawn path waits for bar starts shared by the sounding meters and the song transport. Direct changes still play on the next transport bar. |

The rings on the cards show source cycles and illuminate at native downbeats. The moving line on the map connects players in an exchange. The readout identifies the section stage and the source bar of a recalled motif.

**Develop over three minutes** uses the written performances, including rests, and fits the lead genre's section proportions to approximately three minutes at the groove's tempo. It keeps whole phrases where possible. The conductor remembers up to six opening attacks for each section name. A return can transfer the original contour and accents to another musician. A contrasting section can invert it. A new lineup recompiles this history deterministically. It cannot remember an improvisation from a previous session.

Use **Make a take** to hear the developed score from the beginning immediately. It replaces the current Playground take. **Open in Arrange** prints that take as editable patterns. Or turn on development before **Record** for a longer live capture. Its capacity is the greater of 64 transport bars and the current developed score length. Live edits, including changes of relationship, are stored at the next downbeat. The song format allows 64 scenes, with up to 16 transport bars in each pattern. An edit can be refused if too many separate cues, instruments or effects would be needed.

#### Reading the evidence

**Inside the score** compares note events for the current lineup. An original attack is a matching player, position and written pitch or pad before relationship and form edits, after call and response. The percentage is the intersection divided by the union. Shared attacks, simultaneous register separation, neighbouring pitch classes, repeated patterns, phrase differences and rests are separate observations. The balance estimate uses velocity squared times duration. None of these measurements hears effects, tuning deviations or perceived loudness. There is no universal target.

Use the `ensemble` placement for `playground.ensemble`. Its fields expose the relationship IDs, strength, both players (−1 chooses automatically), and `form`, `shared` and `meet` switches. Its metadata includes the scheduled length, common downbeat period and `quality`, including practice-specific comparisons. On `dialogue.meta.turns`, read `link` for the selected relationship and `memory` for the stage, recalled source window and recipient. A recall of −1 means no callback. The `capture` placement runs `playground.capture`.

- `node tools/rehearse.mjs ensemble` checks five long journeys, undo, replay, shared pitches, overlapping meters and the editable relationships.
- `node tools/compose/rehearse-ensemble.mjs --songs` saves the five editable scores under `build/ensemble/`.
- `node tools/compose/rehearse-ensemble-sweep.mjs` writes `build/ensemble/score-evidence.json` for one deterministic 50/50 pairing per genre. Use the extremes to choose combinations to audition.

### Studying a compiled score

The [score map](../ui/genre-studio-map.js) and its [musical goals](../ui/genre-studio-music.js) remain available for headless rehearsals on a realized song. These operate on notes and clips after compilation.

- At a section ending, ask the harmony reader to classify the last chord change. Verify the bass on both downbeats in the correct passes of its pattern. Offer a single change to the final melody note to emphasize the root. This is one possible ending. Other chord tones can work too.
- For a maqam, find a phrase to its resting degree and a way home on the theory shelf. Try lower phrases of other maqamat from that shared note. Require a distinct pitch and the exact sounding cents on existing keys. Rank by the number of changed pitches and then the widest interval. The route is an experiment for a listener to judge. This ranking cannot establish customary melodic practice.
- Each press goes through the map. Inspect `studio.ideas(studio.read())` for the listening action, optional change, observed pitches, target and remaining path. The editor rechecks each step after Undo. Shared patterns, ambiguous final attacks and occupied response windows limit what it can safely offer.

Run `node tools/rehearse.mjs musical-goals` for the two goals in four scores. Run `node tools/compose/rehearse-musical-goals.mjs --catalog` for coverage at seed 88 or use `--audio` for before and after WAVs. The catalog counts scores with at least one recognized goal separately from scores with an available change. A score can have both cadence types.

### Writing less genre code

`S88GenreSpl.write(S88GenreSpl.compact(map))` condenses the explicit choices in a genre definition. Keep a file's comments and separate reading when replacing its definition. The compiler expands these choices before applying inheritance.

- `mode: "bayati"` shares one scale between chords and tune. Override either with `scale` or `tune_scale`.
- `harmony: {cycle: [1, 4, 5, 1], bridge: [6, 2, 5, 1]}` shares a cycle while keeping the bridge distinct.
- `{again: "First strain", times: none, tempo: [100, 88]}` recalls an earlier, uniquely named section, clears its repeat count and changes its tempo.

Keep the genre's musical choices explicit. The test in `tests/genre-spl.test.mjs` parses the shorter scripts and compares every resolved field, including explicit defaults that override a parent.
