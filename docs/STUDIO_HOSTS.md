# Studio as a set of controls

Studio is a place to try an idea, see what changed and keep editing it. The document is the common result. Presentation, keyboard shortcuts and device access belong to the host.

## Draw energy

Open **Energy → Genre composer** and choose a genre. Draw directly over the section map. Gold marks show each section’s average energy. The line retains 513 normalized samples and scales to the actual section durations for each seed. Left and Right move between sections. Up and Down adjust the focused section, with Shift for finer changes. The shape buttons are optional starting points. Auto uses the section roles. **Save for composer** stores the shape locally for that genre. Step by Step and Pro Composer read it on their next build. Saving leaves the open project untouched.

## Adapt a score or automate the mix

Open **Energy → Adapt a score**. Choose a printed score, genre and seed. Sketch a line with a finger or pointer. With the graph focused, use Left and Right to select a bar and Up and Down to change its energy. Drag the left tab to set the keys entry and the right tab for drums when available. Use the arrow keys for fine adjustments, Shift with an arrow for larger steps, or Home and End for the limits. Arrows beneath a section preview builds and echoes. **Reset entries** restores the genre defaults while leaving the line intact. The project saves the seed, genre settings and entry edits so it can reopen even if the local Genre Lab library changes. Percussion follows attacks in the printed score. **Arrange score** loads an editable adaptation as one undoable project change. **Automate mix** instead draws level, filter and Send A point lanes in the current project. Existing manual lanes take precedence.

The source catalog in [repertoire](../ui/spl/repertoire) gives the editions and encodings for seven scores from 1848–1899. One option is Scott Joplin's *Maple Leaf Rag*, John Stark & Son, Sedalia, 1899. The adaptation keeps the score's pitches and onsets. The curve thins the printed bass, doubles the treble, changes touch and duration and can add Build or Echo Out at a section boundary. The genre supplies the cast, swing, tempo influence and FX. The seed changes the reading and entry threshold. A repeated section has its own editable pattern. The document retains source information under `band.study` and the contour under `band.energy`.

## Create a genre for Energy

Choose **Energy → Genre Lab** to keep the score, seed and line while editing a style. Start from a named style or a family default. **Current instruments** saves the project's drum kit, bass, keys and lead sounds in browser storage. Missing roles use the base style. Patterns stay in the project.

Set **Keys enter** and **Drums enter** independently. Each layer joins where the line reaches its shaded band. **Transitions** controls the strength of builds and echoes. Zero turns them off. **Save & draw energy** returns to the graph. Select a saved style under **Genre Lab** in the genre picker or open **Library → Genre Lab → Energy**. The **Apply** shortcut in the library sets tempo and scale on the current project. Arranging a printed score uses the saved tempo and preserves the score's scale.

## Console color

Open **Mix → Channels** and tap **Color** on the master strip. Drag **Drive** to bend the amber curve. The diagonal shows a clean sum and the curve shows how two equal signals combine. Tap **Color** again to bypass while keeping the Drive setting. New projects start clean.

The engine rounds individual channel peaks and applies paired encoding and decoding around each summing bus, inspired by [Airwindows Console5](https://www.airwindows.com/console5/). Peaks arriving together on the same side interact more strongly. A unity submix with no processing preserves the sum. Returns participate in the mix, while individual track taps remain clean. Master tape and glue run separately downstream. Hosts can edit `mix.consoleDrive` (0–100) and `mix.consoleOn` (0 or 1) during playback.

## Assemble a host

[studio-control.js](../ui/studio/lib/studio-control.js) has no document, timer or audio device dependency. It works in the browser and in Node. Supply a loaded band catalog, a read function, a document replacement function, and a path edit function. Storage is optional. Studio connects replacement to `Doc.load` and edits to `Doc.dispatch` in [host.js](../ui/studio/host.js). The [focused test](../tests/studio-control.test.mjs) demonstrates an in-memory host.

```js
const host = createHost({read, replace, set, band, storage})
const view = host.describe()
const seed = host.guideSeed(genre)
const draft = host.plan(line, selectedTracks, ['level', 'sendA'])
// Present draft.written. Commit on the user's Apply action.
host.apply(draft)
```

A line is an array of normalized values. Mix automation uses one sample per bar plus an endpoint. Score arrangement scales the entire contour to the score. For a score selection call `host.arrange(scoreName, genre, seed, line)`. The host decides how to display the result and when to start playback. SPL owns the reusable screen trees. Components can expose a canvas, text or native controls for the same fields.

| Host sketch | Minimal assembly | First interaction |
| --- | --- | --- |
| Studio web | SPL screen tree, DOM components, document store, WebAudio backend | Select a track, edit, undo |
| CLI | Node adapter, JSON input and output, in-memory document | List tracks with describe, print proposed edits before applying |
| Screen reader | Linear track and section lists, named actions, focus restoration and spoken status | Choose a bar, hear its energy and which layer enters, adjust with arrows |
| SPL live coding | Persistent SPL session and transport clock, document edits queued at a boundary | Evaluate a selected expression, inspect its proposed changes, commit or undo |
| Notation | Existing ABC renderer, event selection and staff-to-pattern mapping | Select a chord, compare voicings in the same range, keep one |
| Mobile web | One graph and one track inspector, shared pointer and keyboard actions | Draw across sections, edit a point, apply |
| Low-resolution SDL | Serialized document and command boundary, native engine, bitmap text and integer coordinates | Move focus with a d-pad, turn a control, redraw that region |

Only the Web UI and the host functions above were implemented in this pass. The other rows describe adapters. SDL still needs a bridge to the command layer. Accessible navigation, score voice leading and live scheduling need their own interaction tests.

## Component review

| Area | Design decision |
| --- | --- |
| ARR | Light empty cells, tinted clips and narrow separators keep the track stripe and note positions visible. |
| LNE and OPS | Drag an LFO onto an existing point lane or an operation grid to print a shape. An empty point lane creates pan. These are editable snapshots. Dropping on a modulation target creates a live route. |
| SND | Four LFOs use the model's wave shapes. Unused LFOs have no phase cursor. Material exposes four positions of the BASICS table as corners. |
| MIX | Repaint only the moving strip's SVG previews while the pointer stays captured. Preserve the base fill and use a small marker for modulation. |
| Video | Keep the existing renderer and clock. Full screen suppresses selection guides and preserves aspect ratio. Escape and Exit return to the same editor. |
| Step by Step | Store a seed per genre in local storage. Keep the step tabs and main actions separate on phones. |
| Notes | Alternate subtle pitch rows, reserve dark keys for accidentals and show velocity values during interaction. |
| Energy | Display the cast and the entry threshold before applying. Allow the same edit with a pointer, touch or keyboard. |

Daylight skin rules live in [studio-day.css](../ui/studio/css/studio-day.css). Shared widgets live in [studio-components.js](../ui/studio/lib/studio-components.js), [infoslider.js](../ui/studio/lib/infoslider.js) and [wavecube.js](../ui/studio/lib/wavecube.js). The alternate pixel look remains independent.
