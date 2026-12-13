# What belongs in a studio?

Design exploration, December 2026. The syntax below is a proposal. The current SPL parser has no studio declaration.

## Start inside a piece

Select a track in Sound. Open **Studios** on that track. Compare the current sound with a draft. Turn a control. Switch from East to West and back. The edits to East are still there. **Keep on this track** makes one change in the song. Closing the draft leaves the track as it was. The transport, position, selected pattern and other tracks stay put throughout.

The useful unit is a listening experiment. The composer supplies the material. A studio supplies the few controls and views that make a particular question easy to answer.

## Two existing cases

| | Loss Studio | Oscillator Studio |
|---|---|---|
| Starting question | Which part of the sound survives copying? | Which part of the sound comes from the track, and which comes from the bank? |
| What stays in view | The selected loop, its inputs, copy count and listening choice | The selected track, the bank and its output |
| Where the details live | The selected medium and its motion controls | A selected tool and the graph behind its knobs |
| Already reusable | [Machine choices](../ui/spl/loss/machines.spl), [deck controls](../ui/spl/loss/tape.spl), [motion](../ui/spl/loss/motion.spl) and [commands](../ui/os/app/looper.js) | [Tool graphs and cards](../ui/os/app/studios.js), [SPL helpers](../ui/spl/libraries/studios.spl) and [the study](../ui/spl/studios/oscillator-study.spl) |
| What still needs a host | Capture clock, recorded takes, meters, room and film displays, transport and device access | Graph compilation, signal routing, available insert slots and isolated audition |
| Risk | Recording a pass changes audio history. Undoing a setting cannot unrecord that audio. | On touch, pressing a tool can insert or remove it. The desktop menu can open it in Design. The same choice needs the same meaning. |

The [East](../ui/spl/racks/east.spl) and [West](../ui/spl/racks/west.spl) rack programs reveal another boundary. Each selects a numbered track, builds a patch, installs it, changes pattern length and writes example notes. Loading either as a studio would change the piece. Extract the patch builders first. Keep the examples as separate callers. Never try to identify and strip the last few lines of an arbitrary program.

## How small could the definition be?

Start with a literal declaration read by the catalog, like a tutorial. The author chooses the subject, the sequence of views, and one question. A reference selects an existing object. It never runs a file when the browser opens.

```spl
# Proposed syntax only
studio("Loss", {
  subject: "loop",
  overview: "loss.routes",
  views: ["loss.machine", "loss.motion"],
  compare: "loss.listen",
  ask: "Which sound disappears first?"
})
```

Here `loss.machine` would resolve the loop's selected medium through the current machine table. A new medium already known to the engine should appear without an edit to the studio. The view supplies its own drawing and accepts the same commands on both displays. Its settings keep their units, choices, initial values and Help text.

```spl
# Proposed syntax only
studio("Oscillators", {
  subject: "track",
  overview: "insert.chain",
  views: ["insert.controls", "insert.graph"],
  tools: ["OSCILLATOR BANK", "WOBBULATOR", "RING MODULATOR",
          "OCTAVE FILTERS", "ECHO CHAMBER", "PLATE"],
  study: "studios/oscillator-study",
  ask: "Can you let a drum shape the bank without hearing the drum?"
})
```

These declarations test reuse. If every view name requires an entire new native screen, the experiment fails. Try a third definition by recombining existing parts. Put a room after an oscillator bank, expose the bank and the room, and compare against the input. A missing capability here is the ability to bind two instances of a tool independently. A display name is adequate for discovery. Store a stable reference to each instance for editing.

## A common surface

- The heading names the subject and destination. A pinned draft stays on its original track when the player selects another one. Offer an explicit retarget action. If the original disappears, disable Keep.
- The middle shows the path from input to output. Select a stage to reveal its controls. A modulation source points to the parameter it moves. It never appears as an audio stage.
- The foot holds one listening question, comparison and the relevant commitment. With a loop, show the existing Original, First and Latest choices and explicit capture actions. With an instrument, show Original, Draft and Keep. Leave the keyboard available.
- On touch, collapse the path to a stage picker while keeping the subject, comparison and one question visible. Both displays use the same control order. Opening the source reveals the definition of the selected stage.

## Where the other ideas fit

**East and West** can share one synthesis surface. Compare two ways to change brightness on the same input. Keep the controls specific to each patch. A filter cutoff and a modulation index have different meanings and ranges.

**Drone** needs a view of long changes, independent tuning and a clock that does not reset each time a panel opens. **Noise** needs a source, a way to shape its spectrum and a clear level reference. Try each as a selection of existing parts before adding any new chip operations.

**Remix** is the hardest test. Its subject is a section or selection of sections. It should be possible to try a change to a return while the opening stays untouched. The arrangement owns the section order and the shared-pattern rules. The studio should reuse them.

## What would justify building it?

1. Open and close a definition without running its study, changing the selected track, touching a take or adding an undo entry. Reject unknown references and incompatible subjects before opening.
2. Put the same edited rack on two different tracks. Changing one leaves the other intact. Save, reopen and play the piece with the studio definition removed.
3. Change a machine selection in the existing Loss controls and see it in the studio, then change it back there. The command, range, value and undo entry agree. Verify that merely switching views never arms a loop or resets the copy count.
4. Hand a musician one short text file. Can they change the question, remove a stage and swap in a different tool without editing a renderer? If they need coordinates, command callbacks or a second copy of a knob label, simplify the authoring model.

## Which language should a person or a model write?

Separate three decisions. What does the contributor type? What can the catalog inspect without execution? What does the player need to run offline? These can have different answers.

### Can Lua target a chip without a new parser?

Yes, by constructing a graph. The [experiment](../tools/compare_studio_languages.mjs) runs a fixed Lua expression with a small set of node constructors. Stock Lua handles the syntax. Stellate receives nodes, constants and wires, then compiles the graph with [the existing note compiler](../ui/os/core/micro-note.js).

The existing [DROP](../ui/spl/mangles/drop.spl) tool checks whether snapping a note to the scale leaves it unchanged. The Lua equivalent in the experiment is

```lua
local note = node("NOTE")
output(pick(same(snap(note), note), note, -1))
```

Both paths produced the same five instructions. The check also compares the result against scale membership for every MIDI pitch in each major key. This establishes one path to note microcode. DSP, video, live scripting and safe execution of contributed Lua remain separate questions.

Arithmetic can use Lua metamethods. [Lua comparisons](https://www.lua.org/manual/5.5/manual.html#2.4) produce booleans, which is why the test uses `same`. An ordinary Lua `if` chooses a branch while building the graph. A chip that must choose while processing a note needs a node like `pick`. Compiling ordinary Lua control flow directly would require a front end that can inspect the program and translate a supported subset. A third-party parser could supply the syntax tree.

Smallness matters here. Keep a two-line example close to each editable surface. In the [tutorial example](../ui/spl/tutorials/README.md), changing one track index moves the highlight, correction and touch prompt. The author need not know screen IDs or write a second interface.

For example, the tape speed selector shows **3.75 ips** and the machine stores **375**. All three spellings need the same knowledge of the selected loop, allowed values and units. A better authoring interface would let a contributor name the displayed value and have the editor resolve it against [the machine definition](../ui/spl/loss/tape.spl). The compiler can report the available speeds on the offending line. Keep stored values independent of translated labels.

The [comparison](../tools/compare_studio_languages.mjs) runs the current SPL engine, local Lua and local Python over the same generated Loss controls. Run `node tools/compare_studio_languages.mjs` from the root with Lua 5.4 or later and Python 3.10 or later installed. They are optional research tools. With Lua 5.5.1 and Python 3.15.2 the three versions agreed on 1,888 displayed labels for 299 single-setting cases across seven panels. Each case changes one value and holds the others at their defaults. This tests translation of data, without measuring model accuracy, execution cost in a browser, audio output or runtime isolation.

**Deferred experiment.** We are keeping SPL. If we revisit general-purpose scripting, give both Lua and Python a small, identical API generated from command arguments and control definitions. Lua can express a behavior as a function returning a list of edits. Python can do the same and has a natural path for offline analysis. Either can produce ordinary data for the existing host. Keep the current SPL version as the baseline. Try one authored language per source file. Do not ask contributors to maintain a second translation.

**Example task for a model.** “On the selected tape loop, offer the two speeds immediately above and below the current speed. Show only valid choices. Give each its speed in inches per second. Let me preview either change, cancel it or keep it. Do not change another loop.” At a boundary, offer the single neighbour. On a different medium, explain why the tool is unavailable. The author should have to reason about the choice of speeds, never about committing undo history or scheduling audio.

### Compare model-written scripts

Use the same model, fresh context, equal token budget and equal reference material in each language. Give the model the task, generated signatures, units and one unrelated working example. Do not give it the test answers. Use several independent attempts. Record the first result before giving it diagnostics. Then allow one repair with the same failing test information.

| Task | Observable acceptance check |
|---|---|
| Tape speed neighbours | Try every speed, off and empty loops, a different medium, and a loop other than the first. No fabricated controls or invalid speeds. |
| Instrument inspection | Read the East and West graphs without executing the example passages or writing to a fixed track. Display the stage driving the selected control. |
| Tutorial feedback | In the existing Acid House and Rock drum steps, count each requested hit once, identify a wrong row, and recalculate after Undo. Compare the result against the built-in row checker. |
| One return | Apply an existing note tool only to the selected return. Changing the selection while a draft is open invalidates the draft. One Undo restores sharing. |
| Change request | Replace a control with a different valid one. Update preview, error text and touch layout from the same definition. Check the author's diff for duplicated values. |

Score first-pass functional success and success after one repair separately. Record invented API names, wrong indices, missing units and unnecessary code. Any unintended write disqualifies that attempt. Verify the same edit list on repeated runs. Test startup, memory, offline use and interrupting a runaway script in the actual hosts before selecting a runtime. No model-generation comparison has been run yet.

### Keep the boundary small

1. Generate a typed description of the host from the existing commands and SPL metadata. Mark which commands are suitable for preview. Do not expose unrestricted command dispatch.
2. Supply a snapshot, stable object references, explicit units and a deterministic random source where needed. Return a checked edit list or a description of a view. Validate the subject again before committing.
3. Keep the saved song playable without the author's runtime. Retain source alongside the data when the player wants to edit the definition. A published tool that needs live callbacks still needs a bounded runtime or compilation to a supported representation.
4. Keep DSP and picture code on the chips. Neither a Python interpreter nor a Lua callback belongs in the audio rendering loop.
