# Ten ways to judge Stellate by the music people make

Each challenge starts with a new user and ends with an editable piece. Keep the song, the rendered media, a manual walkthrough, and a rehearsal that changes its mind. The first challenge has both walkthroughs. The other nine are briefs for future work.

| Challenge | What the composer does | Evidence worth keeping |
|---|---|---|
| 1. Make the room jump | Build a club groove, take away its weight, then land a huge drop. | Compare the two mixes at the same volume. Check the roll, one clear beat, a downbeat with bass and a sustained groove. |
| 2. Write a first minuet | Hum an original question in 3/4 and answer it with two hands. | Follow the strong first beat in notation. Change the cadence and check the left hand still fits. |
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
const controls = C.graph({goal})
const measures = C.goals.measure(goal)
const advice = C.goals.recommend(goal, fact =>
  fact === 'quiet' ? window.S88.song.tracks[0].level <= 32 : heardSinceLastEdit)
```

The host supplies the listening evidence (`heardSinceLastEdit`), waits for consent, applies one suggestion and observes again. The club card uses the existing note editor to bind the correct part and track before writing notes. A custom availability predicate can check a gesture that has no current selection yet. Future availability is predicted from declared facts. Incorrect declarations can still lead to bad advice. Always test live commands and their consequences.

### Three degrees of control

- Use `C.goals.render(actions,width,S88Plain.goalKit(send))` to get rows of existing controls. The host mounts the rows and supplies a gesture handler. It re-renders on size, language or state changes. The layout preserves order and groups, minimizing rows and then wasted width for the supplied minimum sizes and an eight-pixel gap.
- Provide a named widget such as `circle` on an action and add a matching `{min,draw}` entry to the kit. The club guide uses this for the suggested edit and its manual alternative.
- For a fully custom canvas, read `C.graph({goal})` and map gestures directly. Keep keyboard and screen reader equivalents. Preserve the same command IDs, translation keys and evidence checks.

For the shapes challenge, start with an end-state test. Two circles generate figures of lengths three and four, align every twelve pulses, and stay within a declared pitch set. Give each rule an observable predicate. Ask the model to propose or reuse command bindings, show its graph diff and counterexamples, and rehearse seeded gestures. Only then tune the visual design. Natural language compilation and a live shapes instrument are future work.

### What quality means here

Breadth-first traversal counts declared actions. Reverse reachability identifies states that cannot reach a finish. A bridge is a command whose removal destroys every successful route. A dead end is an unfinished state without a state-changing edge. An unused action can indicate an impossible prerequisite or an unnecessary control. These measures adapt Appenjoyer's command measures to combinations of musical facts. State expansion stops at 2,048 states by default. A truncated analysis withholds negative conclusions.

Use the shortest path as a baseline for effort. Report musical outcomes, user effort and reachability separately. A loud transient alone cannot establish a good drop.

Run the focused checks with `node tests/creative-goals.test.mjs`, `node tools/rehearse.mjs club` and `node tests/browser/lessons-walk.mjs bigger`. The club rehearsal accepts `CHROME_CHANNEL=chrome` for installed Chrome and `PHONE=1` for a narrow viewport. It writes song JSON, screenshots and WAV under `build/club` or `build/club-phone`. The manual walkthrough includes both lessons when asked for the second.

## From scenarios to workflows

A scenario describes one person's attempt. A workflow describes the choices open across attempts. A creative state describes what the composer wants to be true, even if they get there by another route. The current song supplies evidence. The editor retains authority over which commands are legal.

Appenjoyer's runtime sketcher (packages/runtime/engine/src/sketch.ts) compares successful and refused attempts to draft a workflow and leaves unexplained cases for review. Stellate needs a further distinction. “Don't suggest a snare roll yet” is a teaching choice. A composer can still draw the roll before touching the bass.

Run `node tools/rehearse.mjs states` to exercise [the draft helper](../tools/compose/scenario-workflow.mjs) and [the club examples](../tests/scenario-workflow.test.mjs). They cover a small part of the break.

1. Supply action bindings and effects. Show a bass-first pass and a kick-first pass. Neither walk proves either step compulsory.
2. Give explicit teaching examples. Hold back each removal before there is a return. Hold back the roll with only one part removed. Compare examples differing in exactly one fact. A candidate prerequisite must also hold in every successful example for that action.
3. Compare the draft against the actual lesson, keeping its authored edges out of the inputs. Try reopening a partially edited song. Run the real browser rehearsal independently to check what people can click and hear.
4. Review contradictions and missing evidence. These examples assume a complete inventory of true facts within their scope. Unknown observations, alternative sufficient conditions and taste need explicit modeling. Never publish a draft automatically.

This prototype runs in rehearsal only. The live guide uses reviewed, authored edges. Next, collect before and after facts alongside the browser's action trace and ask an author for a contrasting example when a suggested edge is uncertain. Keep a separate user-authored scenario for acceptance. Replaying only the examples that generated the draft will miss shared mistakes.

## Combining creative states

Use `C.goals.compose(parts,actions)` to combine requirements, preferences, human review questions and action priorities. Explicitly conflicting dimensions such as two simultaneous meters need a decision. Assign each to a different section or choose one. Assessment reports missing facts, unknown requirements and pending review separately. Suggestions protect achieved goals and preferences first, then favor shorter routes, author priority and useful gains. The user chooses whether to act.

[The genre rehearsal](../tools/compose/rehearse-destinations.mjs) projects meter and preferred pace from existing genres. It combines four examples with D Bayati, checks the song and Undo, and leaves phrasing to a listener. Setting a tuning cannot establish that a piece sounds idiomatic. A future minimalist interface can use the same model with different facts, commands and controls.
