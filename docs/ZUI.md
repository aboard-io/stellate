# The zoomable interface

One idea, used everywhere: everything there is has a place on one surface. You move over it like a map. What you want to work on
locks to the window, at its normal size, and lets go when you pull away.

The same engine (`ui/lib/atlas/`) shows three spaces:

| Space | What is on it | Where it comes from |
| --- | --- | --- |
| The song | Tracks, parts, devices, along time | The page |
| The library | Sounds, effects, genres, studios, the manual | The page's lists |
| The system | Products, folders, files, symbols, code, assets, components, and what is running | `tools/atlas/` |

The math, with no web page in it, is in [ZUI-MATH.md](ZUI-MATH.md). How it looks and behaves for a person is in [ZUI-DESIGN.md](ZUI-DESIGN.md). [The surface](SURFACE.md) is the page as it is today. This is what it is moving to, and the rules for anything new.

## 1. Chunks, not everything

A space can be larger than memory. It is cut into chunks, as a map is cut into tiles, but along the tree and not on a grid: a
chunk is a thing and what is under it, up to 600 nodes, and where it is cut a node says there is more.

- A chunk is asked for when its node is **near** ([3](#3-three-distances)), and drawn when it is there. Until then its parent is drawn.
  Nothing is ever blank, and nothing waits.
- At most 6 requests at a time, nearest the middle of the window first. One that has left the window is cancelled.
- The least recently seen chunks are dropped over 400 chunks. The way back up from the view is always kept.
- Rectangles are relative to their chunk, so the numbers stay exact at any depth. The camera is in doubles.
- A place is for good. In a folder the large things come first, in a few classes, and in a class they go by name. Sizes are in steps, so an edit moves as little as it can.

## 2. Text is never a stretched picture

While the eye moves, words are drawn from their outlines at the size they have now. A picture of words that is scaled is a blur, so there is none:

- On the map, text is a distance field in WebGL, sharp at every scale.
- Elements of the page (`div`, `input`) are on the screen in two cases only: **locked**, at a scale of exactly 1 on whole pixels; or
  **at rest**, at the scale they were laid out for. While the eye moves, the map draws them.
- `will-change: transform` is never put on something with words in it that is being scaled.

Words under 7 px are not drawn. A bar stands for each line until then, and the words fade in over it from 7 to 9 px.

## 3. Three distances

| | On the screen | It shows |
| --- | --- | --- |
| Far | under 160 × 160 px, by its area | Its color, its mark, its name if the name fits at 11 px or more |
| Near | that and over, or 60% of the window | What is in it. Its name is a heading that stays at the top while any of it is in the window, two of them at most. What is further out is named in the bar |
| Locked | the window | All of it, to be worked |

A name is shown once: as a face when far, as a heading when near, never both. Names never lie over each other.

## 4. Lock and unlock

A thing worked by hand has a normal size: notes, a mixer, a form, a file being edited. It does not zoom. It **locks**.

| State | What it is | What ends it |
| --- | --- | --- |
| `free` | The eye goes anywhere | |
| `approach` | The thing the eye faces covers over 45% of the window. Its edge lights | Covering less than 40% |
| `locking` | It grows to the window, 220 ms | Arriving. A new gesture stops it where it is, and it is `free` |
| `locked` | Scale 1, whole pixels, elements of the page | Escape, Close, or a long pinch out |
| `pulling` | A pinch out in progress. The thing gives, up to 12% smaller, and says "Let go to leave" past the line | Letting go: before the line it springs back in 160 ms, past it, it leaves |
| `leaving` | It goes back to its place, 260 ms | Arriving. A new gesture takes over at once |

**What locks it.** A press on it, or Enter when it is chosen. Or zooming in: when it covers 80% of the window as the gesture ends, or 92% during it.
Cover is the larger of its share of the window's width and its share of the height, counting only what is in sight. A thing with under 30% of
either does not lock by coming near: a row right across the window is being read. It locks by a press.

**What unlocks it.** Escape, once (it closes a menu in it first). Close, always at the top left. A pinch out: one gesture whose scale goes
under 0.6, or 0.45 in something with a zoom of its own, where the pinch must also begin when that zoom is all the way out. Only the letting go leaves, so turning back stays. A wheel with Ctrl counts as one gesture until it rests for 180 ms.

**After unlocking** the eye is where the thing covers 62% of the window, or where you came from if you came by a press. It cannot lock again until the gesture that unlocked it has ended.

**Inside**, one finger or the wheel scrolls, and the edges do not leak: scrolling past the end does nothing to the map. A pinch is the thing's own zoom if it has one. Undo, play and find work as everywhere.

**One at a time.** Going from one locked thing to another flies across the map: out, over, and in, so you know where you went.

**The address** has the place and whether it is locked: `#at/<id>` and `#in/<id>`. Back undoes a lock.

Someone who asks for less motion gets every one of these at once, with no flight.

## 5. What a component says about itself

A component on the surface declares what it is at each distance (`ui/lib/atlas/index.d.ts`, `LockTraits`):

1. **Far**: a mark that differs from its neighbours without its words.
2. **Near**: a true picture of its state, drawn by the map. No controls to press by accident.
3. **Locked**: its size, which way it scrolls, whether it has a zoom of its own.

It must not: open a panel over the map, hold the wheel when it is not locked, measure the window to lay itself out, or keep state that is lost when it is dropped from the page.

## 6. The numbers it must keep

Tests measure these in a running page (`tests/browser/atlas*.mjs`). Nobody judges them from a screenshot.

| Measure | Limit |
| --- | --- |
| A frame while flying over the whole system, 95th percentile | 16.7 ms of work at 2560 × 1440 |
| The world point under the pointer, through a whole zoom | moves less than 0.5 px |
| Text: the scale it is drawn at over the scale it was made for | 1 exactly for elements; no bitmap text on the map |
| Two names on the screen that overlap | 0 |
| Frames with an empty hole where a parent was drawn | 0 |
| Nodes held after flying for a minute | level, not growing |
| Bytes for the first view | under 150 KB |
| From a press to working in the thing | under 300 ms |
| Lock, then unlock | back to the same view within 1 px |
| Lock flapping: zooming to and fro at the line | at most one change a gesture |

## 7. What it is built from

The idea is Perlin and Fox's Pad and Bederson's Pad++ and Piccolo. The way over is van Wijk and Nuij's. Seadragon and Deep Zoom gave
tiles by level, 3D Tiles the choice of tile by its error on the screen, Mapbox text from distance fields. Ordered treemaps are Shneiderman and Wattenberg's.
