# Working on the map

A person reading a codebase needs to find a file again after inspecting its dependencies. A person watching tools run needs to see what is changing without touching a control. Give each thing one place. Keep that place when the person comes back.

This is a design for [the atlas](ZUI.md). §4 of ZUI governs every lock.

## An everyday trip

A press below means one click, tap or Enter on a chosen item. Opening never changes the underlying files.

### 1. Find what changed under a running component

1. **Far.** Select Live in the path. Activity marks sit on modules and folders. Switch to Churn to compare the same rectangles. Their order and area stay fixed.
2. **Near.** Follow the module into a folder. A component shows its state and source path, a file shows symbols and line shapes, an asset shows a still or duration. Find a symbol to frame its declaration. A matching line is underlined.
3. **Locked.** Press the file. Keep the line in view with selectable text, line numbers and horizontal scroll. Show read-only status unless the host supplies editing. Follow an asset reference to its viewer. The path changes once on arrival.
4. **Back.** Back undoes the last lock. Restore the selection, line offset and layer. If the revision disappeared, show the last known parent and say which file moved.

## Changing views

A list, a map, a scene and a drawing are peers. Open each at the thing
in hand. Back returns to the view you came from. Once a
covered map has arrived, stop drawing it. Draw a fresh frame when it
comes back.

While someone edits a thing on the map, keep it in sight and in its
place, even if the edit changes its rank. Keep the controls there when
the pointer leaves. Put them away when the person leaves the editor.

## A fixed frame

Use CSS pixels throughout. Only the host reads the window and safe areas. Subtract the safe areas first. The phone layout applies below 820 px of available width. Reserve the top bar in both modes. No floating inspector, minimap or permanent sidebar.

| Piece | Desktop | Phone |
| --- | --- | --- |
| Top bar | 56 high, 12 side padding, 8 gaps | 52 high, 4 side padding, 4 gaps |
| First slot | 44 square, Up on map, Close in lock | 44 square at top left, same functions |
| Where | Remaining width, 44 high, root / parent / item | Remaining width, 44 high, item and space on two lines |
| Find | 44 square, 20 magnifier | 44 square, 20 magnifier |
| Zoom out and in | Two 44 squares at the right of the second row, 20 signs | None: a tap goes nearer, Up goes farther, and so does a pinch |
| Inside a lock | Zoom pair controls local scale only | Same pair in the editor footer, reserve 56 high |

At the root, Up fits the whole space. Keep the same slot. Hide the zoom pair in a lock with no local scale. A plain background can run under it. Close has a cross and the accessible name “Close and return to [place]”. A lock symbol precedes the current name.

Press Where to expand the full path, space and layer choices below the bar in a wrapping, scrolling header. Keep the first slot fixed. Recompute the work area. Use the same treatment for Find, with a 44 high input, 44 square Clear and Done buttons, and up to three 44 high result rows. Keep the selected match on the map. Enter visits it at near distance. A second Enter on the map opens it. Escape restores the previous focus. Long labels wrap here. In the collapsed bar remove whole ancestors first, then show the space mark and depth if the item name cannot fit. Keep the full accessible name.

## What survives distance

Use the system sans stack, system monospace for code and tabular digits for values and counts. Use sentence case. The pairs below give size and line height.

| Role | Size | Weight |
| --- | --- | --- |
| Far name | 11/14 up to 14/18 | 600 |
| Near heading and path | 16/20 | 600 |
| Secondary facts, ruler, phone space | 12/16 | 500 |
| Control and value | 14/20 | 500 |
| Reading text and inputs | 16/24 | 400 |
| Code | 14/21 | 400 |
| Locked title | 20/26 | 600 |

* Below 1 px of projected width omit the node. Keep its parent. While far use a flat field and the kind's mark. At 16 px of room draw a 12 px mark. Add the whole name only when measured to fit with 4 px clearance. For siblings of the same kind use the real contour or a stable edge notch by sibling position. At very small sizes keep the grouped silhouette.
* Open at 160 × 160 px of projected area, or at 60% cover when the shorter side exceeds 20 px. On return keep it open while the square root of area is at least 137.6 px or cover is at least 51.6% with the same short-side test. When data is missing retain its face. Show the largest useful fact first, then detail in place. Draw line bars below 7 px, blend to outline text from 7 to 9 px. Never shrink controls onto the map. Only the item as a whole can open. Pressing a container with no lock frames it.
* Pin a 24 high opaque heading at the greater of the projected top and the work area's top. Clip to visible horizontal bounds. Push it up at the lower edge of its item. Set aside its measured box before placing any more text. Stack nested headings only where they share horizontal space. Keep two rows at most, move older ancestors to Where. Give the focused node first claim, then the deepest visible node, then reading order. If even one row cannot fit, put its name in Where on focus. Suppress a colliding label whole. Never show the face name under the heading.
* Use the world gaps and heading allowance in [the math, §9](ZUI-MATH.md#9-where-things-go). In screen space separate labels by 4, inset near facts by 8. Never repack to fit a translated label. Keep time increasing to the right even when chrome reads right to left.
* Locked layout uses 4 px steps, 8 between controls, 16 between groups, 16 outer padding on desktop and 12 on phones. Start forms at one column. Add a column for each 288 px plus gap that fits. Keep prose within 68 characters per line. Use 30 high controls, 24 square compact row actions and 44 minimum on touch. Keep smaller data marks selectable via a list with 44 high rows. Wide coordinates scroll inside their editor. Wrap actions before shrinking targets. Work at scale 1 on whole pixels. Store drafts, tool choice, selection and scroll by stable id outside the mounted view.

## Colour with a second cue

Use the shared palette below. Ratios below are relative luminance contrast on opaque sRGB fills, rounded to two places. Run `node tests/atlas-traits.test.mjs` to measure them. Minimums are 4.5 for words and 3 for meaningful strokes.

| Token and role | On surf #FFFFFF | On bg #F4F3EE | On rec #E8E6DE |
| --- | ---: | ---: | ---: |
| --ink #111111, words and outlines | 18.88 | 17.00 | 15.11 |
| --mut #4A4A44, facts | 8.92 | 8.03 | 7.14 |
| --blue #1D5BFF, focus stroke | 5.26 | 4.73 | 4.21 |

Use bg for the plane, surf for faces and header strips, rec for wells. Use --line #D4D1C7 only for decorative divisions. Give focus a 3 px blue outline with a 2 px surf gap. Use --amber #FFB800 for selection with an ink corner, --green #00A859 for running with a triangle, --red #E52521 for danger with a warning mark. Red on surf measures 4.55. Set ink on amber (10.89), green (6.07), --cyan #0099CC (5.78) and --orange #F06A00 (6.08). Keep text off arbitrary item colours. Outline coloured marks with ink on a surf ground. Keep kind ownership in a stripe even when a layer is on.

Show one layer at a time. Off is the default. Use the supplied number clamped to 0–1. In a 32 × 6 ink frame fill that fraction from the left, with ink ticks at quarters. A missing sample has a diagonal slash and “Unknown”. Zero has an empty frame. At smaller sizes use the glyph alone with the filled fraction. Where shows the layer name, both endpoints and the focused value as a percentage.

| Layer | Low to high | Fill and glyph |
| --- | --- | --- |
| Age | Recently changed to oldest | Cyan, clock sector |
| Churn | Few to many changes | Orange, stacked cuts |
| Live | Quiet to busiest | Green, rising bars |

Use --violet #7B2CBF on surf (7.11) to underline Find matches. Keep the last live event description available as text. Decay its heat linearly to zero in 2 seconds from receipt. Never flash or move the node. Show “Unavailable” if the stream disconnects.

## Hands and motion

1. A single finger pans the map. Hit on release inside the same item. Cancel a press after 8 px travel, a second contact or pointer cancellation. If several tiny items share a 44 px touch target, frame their parent until the target is unambiguous. Keep the point under the pointer or the midpoint of a pinch fixed. Drag with the primary mouse button to pan. A wheel notch zooms by 1.25 over 150 ms. Two-finger trackpad scroll pans. Ctrl-wheel pinch samples belong together until 180 ms of rest.
2. Follow the hand immediately. On release coast with the 325 ms decay in the math. A named trip takes 120–1100 ms by distance, zero for equivalent views. Opening takes 260 ms, face first out then contents in. Keep the ground throughout. Chrome, focus styling and text sizes in the editor never scale. Never animate arrangement, selection or order. While moving, draw text from outlines on the map. Swap in the editor only at rest.
3. For a lockable target show a blue inner edge above 45% cover. Remove it below 40%. Cover is the larger visible share on either axis. Press or Enter locks directly. Inward zoom locks at 80% on release or 92% during the gesture. Grow from its bounds to the work area in 220 ms. Consume the opening gesture including its release. A new gesture interrupts travel at the current view. One lock at a time. Between locks travel out, across, then in.
4. Inside, the declared axes take scroll. At the limit stop. Keep ordinary wheel movement away from parameter edits. Pinch belongs to local zoom until a new gesture starts at minimum. Sample that condition once and keep it through release. When pulling away, let the map drawing give up to 12%. Below factor 0.6, or 0.45 with local zoom, say “Let go to leave”. Reversing above the line clears the message. Release short or cancel and return in 160 ms. Release past it and leave in 260 ms.
5. Close always leaves. Escape dismisses the innermost menu first. Back undoes the lock. Use `#at/<id>` and `#in/<id>`. Restore the exact press or keyboard view, including focus. After zoom entry frame the item at 62%. Wait for the gesture to end before allowing another lock.
6. With reduced motion, remove flight, coast, spring, fades, give and animated heat. Follow direct input. Change states immediately with a static edge and the same release text. Show current values on demand and the latest still. Never wait for an animation event to enable input.

7. Inside a lock on a phone, one thing scrolls in each direction. A panel that scrolls inside a page that scrolls, with snapping, leaves the reader unable to get past it. Give the inner one its full height. On a wide screen, when more lies to the side, let the edge of the next item show.

## Learning and access

On the first map visit keep a single line under Where until the first zoom. “Pinch or press + to see inside.” With a keyboard say “Use + to see inside.” Then, at the first approach, show “Press to lock. Close brings you back.” In the first lock, label Close and show “Escape returns to the map.” Dismiss on success or explicit dismissal and remember per device. Where → Help repeats the hints. No forced flight.

Tab visits Up or Close, Where, Find, the map or editor, then zoom as one group. Arrows on the map follow §11 of the math. Use `]` for first child and `[` for parent, Home to fit the space, + and − around selection, Enter to open, / to find. Opening a folder frames it. Inside an editor, arrows and typing belong to the focused group. Offer keys or numeric fields for every drag. Preserve platform Undo and Redo. Keep browser zoom shortcuts.

Expose one named navigation landmark and one focusable tree with a stable active descendant. Supply the focused branch, siblings and children in source order with level, position, set size, expanded state and current value. Keep the focused node represented while pictures unload. Provide ordinary Expand, Collapse and Open actions for assistive input. Mark the drawing hidden to accessibility APIs. A lock is one named modal dialog with the map inert. Move focus to its heading, then Tab to controls. Restore focus by id or to the nearest surviving ancestor. Announce a settled path, lock, unlock, match count and errors once through a polite status region. Never announce every frame, meter tick or line traversed in flight.

## When information is missing

| Condition | In place | Recovery |
| --- | --- | --- |
| Empty folder or group | Keep its outline and name. Say “Empty”. | Go up to the parent or add items. |
| Find is waiting | Say “Looking…” | Clear or change the query. |
| Find could not ask | Say “The search did not load.” | Type again to retry. |
| Find has no matches | Keep the view and query. Say “No matches in [space]”. | Clear or change space in the header. |
| First load | Show the root name and outline immediately. After 200 ms add “Loading [name]” and mark the branch busy. | Keep Close and navigation available. Cancel work out of sight. |
| Child pending | Hold the parent face or last good revision until the replacement is drawable. | Clear busy on arrival. Never steal focus. |
| Shelf left empty by a filter | Say how many the filter hides, and which filter. An empty shelf looks like a broken one. | Offer to clear that filter. |
| Failed read | Keep the face with a warning mark. Say “Could not load [name]” in Where. | Retry the same id from Where. Keep the path back. |
| Failed save or removed item | Label the draft “Unsaved”. Keep a copy and its target id. | Retry or copy out in the lock. On deletion return to the parent and offer the recovered draft there. |

## Why the lock has these numbers

They come from traces in `node tests/atlas-traits.test.mjs`. That shows where the lines fall. Whether they are comfortable needs hands on a phone and a trackpad.

| Person and pressure point | What was settled |
| --- | --- |
| Reading a wide row | A 368 × 40 row in 390 × 800 covers 94% of the width and 5% of the area. Coming near does not lock a thing with under 30% of either side. A press does. |
| Mouse wheel | After a zoom out of a lock the thing is at 62%. One notch in takes it to 77.5%, so the line at rest is 80%. |
| Short, tentative pinches | With lines of 0.6 and 0.45, fingers brought together must start 41 or 54 px apart. At 0.5 and 0.35 it was 49 and 69. Separate tries are never added up. |
| Trackpad | Factors multiply until 180 ms of rest. Whether an editor's own zoom was all the way out is asked once, as the gesture begins. |
| Keys only | Enter takes the id that is chosen. |

Not settled: an **Inspect** switch in Where, so that coming near never locks.

## Kinds

Five kinds, each with one color and one sign, the same in every module: Code (blue, a window), Third party (orange, a wave), Settings and data (yellow, a wrench), Tests (green, a tick), Docs (violet, a page). `PLAIN_ROLES` in `tools/atlas/index.mjs` has the colors, `SIGNS` in `ui/atlas-page.js` the signs; repository adapters may supply their own roles. The sign is there for whoever does not see the color. Top-level modules are neutral gray: their heading is what says them.

| View | Plan |
|---|---|
| By module, wide | Modules by size. In each, main kinds on top, then secondary kinds in thirds along the bottom |
| By module, a phone | Two even columns, the largest first, the same plan in each |
| By kind, wide | A table: a column for each kind, a row for each module. A gap says the module has none |
| By kind, a phone | A band for each kind, three modules across, always in the same order |

Turning takes 520 ms, and none at all where motion is reduced.

## Type and spacing

- Sizes are steps, 11, 12, 14, 17, 21 and 26, and nothing is between them at rest.
- All names in one group have one size, taken from its middling box. A name that does not fit is set at 11, and if that does not fit it is gathered with its neighbors in a box that says how many.
- Weight says level: 700 for the heading of what is open, 600 for what can be opened, 500 for what cannot, 400 for what is said about it.
- A name begins at the left edge of its box, closed or open, with the sign before it.
- The gap in a group is 0.009 of the side of its ground, from 2 to 10 px. The layout knows nothing of it.

## Five more trips

These trips describe the shared map. Words in quotes are the map's words. A screen reader adds its own name for a control, its state and its place among its neighbours.

### 2. Watch three agents work and step in

1. I stay far enough out to see Core as one folder. “Core, 412 files, 3 being worked on.” I can finish reading the other folder. The number changes in place.
2. I ask for News. “3 updates.” Newest first, one row for each worker, action and thing. A second edit by the same worker on the same file brings that row to the top. I choose the row that says “Agent A is editing levels.js, lines 8 to 12.”
3. The corner of the file carries the same colour as the flag. A stroke across the face shows how far down the change is. I open it. “Opened levels.js.” I can read the change and leave a note on the words before deciding to edit. If I have only reading rights, the answer to Edit is “Read only.”
4. Escape. “Back to levels.js.” The other two agents are where I left them. I can get back to their rows without following a moving pointer.

### 3. Two people in one map

1. I have the `src` folder in view. The other person's initial is at the right edge. I ask where. “Guest has parser.js open.” Follow takes me to that file. The tip is on a place in the file so it stays there as the window changes size.
2. I press the next file. “Stopped following Guest.” I can still see their flag. I open the note pin in One at a time. The words quoted come before the comment. If the file has gone, its parent keeps the thread and says “Guest, moved from parser.js, keep this guard.”
3. I can read and reply without moving their eye. Following again is my choice. Getting a new pointer position never interrupts reading.

### 4. Before changing a module

1. I choose Parser. “Parser, used by 14, uses 6.” I ask for links. I start at **In**. The short dashes end at things that depend on Parser. **Out** has longer dashes and goes to things Parser needs.
2. A closed module carries one end. The number on it counts uses. I open the module to separate them. The heaviest twelve in each direction get first claim. The rest have a count, “2 more incoming links.” I can read the ends under Used by and Uses even when there is no room for flags.
3. I open the table to check for a way back from an output to an input. “Opened Connections.” Back to Parser keeps the choice and the links. Only now do I open the file.

### 5. A quiet morning

1. I turn on Quiet before opening the saved scope My things. “Quiet on.” News and people's flags go away together. There is no spoken running total.
2. “7 matches in Core.” Lit leaves my landmarks legible on pale ground. Sparse leaves the other folders empty with their outlines in place. No search under an empty outline. A closed matching branch says how many to look for inside.
3. Only puts the seven together, each with its old path. “Only My things, 7 matches.” Clear takes me back to the place I left. “Back to Core.” I turn Quiet off when I want company. “Quiet off, 5 updates missed.” I can ask for the list or carry on.

### 6. The first visit, two ways

* **At type 3.** I choose Tree and press Type + twice. The label now says “Type +, now 3 of 4”. I choose Section. Its name gets a whole line before the first fact. In One at a time I read Where, Inside, Beside, News, Notes, Uses and Used by down the page. I can reach Summary from Inside. Long names wrap. I never have to pan back to the start of a line.
* **With VoiceOver.** I Tab to Tree and press Return. On entering Places I hear the root. With ordinary arrow keys reaching the tree, Right on the open root takes me to Section. Right on a closed Section says “Expanded Section.” Right again takes me to its first child. Open on Summary says “Opened Summary.” Escape says “Back to Summary.” Focus is on the same row. If an arrow is being used for reading, the Expand, Collapse and Open buttons are available by Tab. No gesture on the drawing is required.

## Room for a mark

Reserve the ink of every line of a name and its clearance before placing flags. Try the worker's name, initials, then a folded corner. Leave gaps in a change stroke at words. A round head and stem mark a note. A pointer has a stepped tip. At the edge it has a crossbar too. Write **in** and **out** beside the two dash lengths. Count a flag with its strokes as one mark. Give the window 24 at most. Count the ones that do not fit in the bar, including the ones that lost a place to a name. Do not jitter a flag between frames to make room.

Use roster order for the eight Okabe–Ito colours, then advance the hue by 137.507764 degrees each time. Move a colour towards black on paper or white, towards white on black, until the rounded colour gives 4.5 to 1 against its own backing. Use the colour for the sign. Set the letters in ink. Never pulse an edit. After two minutes without renewed activity it belongs in Changed today.

## Reading without a small-print exception

For §12 use 7 to 1 for **all** words and 3 to 1 for meaningful edges. This includes the facts, the selected thing, a match and the quiet part of a lit scope. Put words on opaque ground. Keep bright fills for small signs with a second cue. In forced colours use the system's canvas, text and highlight, with an underline for selection. With more contrast use ink for the facts and edges.

| Ground | Words | Facts | Edge | Focus |
| --- | --- | --- | --- | --- |
| Paper #F4F3EE | #111111 | #4A4A44 | #555550 | #1D5BFF |
| White #FFFFFF | #111111 | #4A4A44 | #555550 | #1D5BFF |
| Black #000000 | #FFFFFF | #CCCCCC | #AAAAAA | #80CAFF |

Multiply both numbers of every type pair by the setting. Grow the 4 px step, gaps, column allowance, signs, mark clearance, heading band, near and return lengths, short side and line thresholds with them. The reading measure stays 68 characters. Keep the one-pixel cull, focus stroke and gap, gesture travel, world packing, cover fractions and times fixed. A target starts at 44 square and grows to fit its contents. Allow at least 30 times the setting for a control and 48 for phone zoom. At type 4 a 1280 px window has room for one 1152 px form column. A 320 px window may give a single action its own row. Let the header scroll with the words if fixing it would take away the last line.

Use [the declared-properties tree pattern](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/examples/treeview-1b/) with a single Tab stop moving between real rows. The magnifier gets the row's actual focus rectangle. Supply level, position and total even if only one branch is loaded. Omit expanded on leaves. Up and Down read in order, Left closes or goes to the parent, Right opens or goes in. In One at a time the arrows keep the map's directions. Brackets go out and in. A request for more children keeps focus on the parent. After 200 ms say “Loading Section.” On failure say “Could not load Section.” Expand tries again.

Write one result in the polite status after coming to rest. A later choice in flight replaces the earlier destination. Speak no intermediate places. The reader can also announce a focus change of its own. Check actual arrow delivery, position announcements and the return from a lock on VoiceOver with Safari, NVDA with Firefox and JAWS with Chrome. Browser focus measurements alone cannot tell us what someone heard.

[Carbon's tree view](https://www.carbondesignsystem.com/building-blocks/core/components/tree-view/accessibility) documents the same single Tab stop and row focus, with manual screen reader testing covering this pattern. That is precedent for the choice. The atlas adds late arrivals, disappearing branches and travel, which need their own listening tests.

## The form of data

A box is for what has something in it. What is inside a file is shown in the form that says it best, and `tests/atlas-form.test.mjs` judges every one of these on real files, at many sizes, on a desk, on a phone and with large type.

- **A single value is a line.** Values that stand together are one list: what each is called at the left, what it is beside it, all from one edge.
- **Things that are alike are a table**, with one heading and a line for each. A list of plain values is a list.
- **Letters are 14, 12 or 11 px**, times the person's own setting. A short word is never made large to fill its box, and a long text is never made small to fit: it is wrapped to the box, or cut with a last line that says how much more there is.
- **Nothing is said twice**, and a number always has its word: `11 rows`, not `22`.
- **The file keeps its order**, by rows and then from the left.
- **A sign is on all of a group or on none.**
- **What is open has an edge**, whether its heading is held at the top or not.
- **What only tells of a thing** (an About) is a small box, last, however long it is.

## The browser is the map in columns

It stands where the map does, under the same bar and the same key. A row has the tile its kind has on the map, and what holds several kinds has the
color of each, as much of it as there is. The number is the map's number. What is chosen has its own color and the black edge a chosen box has.

Below the columns is the thing itself: a file as the map opens it, with the same views, and what holds other things as the map shows it. A press in
that small map goes there in the columns. **Map** leaves for the same place on the map.
