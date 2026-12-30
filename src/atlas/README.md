# `src/atlas` — C++17 core for the zoomable interface

Header-only C++17 port of [ui/lib/atlas/math.js](../../ui/lib/atlas/math.js) and [ui/lib/atlas/lock.js](../../ui/lib/atlas/lock.js), implementing [docs/ZUI-MATH.md](../../docs/ZUI-MATH.md) and [docs/ZUI.md](../../docs/ZUI.md) section 4.

- **Single header:** `src/atlas/atlas.hpp` (`namespace s88::atlas`).
- **Zero heap allocations** in all math, layout, and lock functions (`strips` uses either a stack buffer up to `MAX_CHUNK_NODES = 600` or caller-provided scratch arrays; `Lock` uses `std::string_view` or integer IDs and a template callable with no `std::function`).
- **No exceptions** (`noexcept` throughout, compiles cleanly with `-fno-exceptions`), **no JUCE**, **no OS headers**.
- **Doubles throughout**, verified against `tests/atlas-vectors.json` to 1 part in $10^9$ (measured worst-case relative error $< 3 \times 10^{-15}$).

---

## How a host uses it: four things in, a display list out

The core knows nothing about pixels, mice, touchscreens, fonts, or GPUs. Every host feeds it the same four inputs and consumes one output:

### Four things in

1. **Window size** — `Size{ W, H }` in the host's own units (logical points, CSS pixels, terminal half-cells, or pad-grid units), plus an optional unit scale $U$ (`unit`, default `1.0` for 1:1 CSS/logical points) that scales LOD thresholds (`FAR * U`) and font-size cutoffs.
2. **Gestures as numbers** — translated by the host into pure numeric calls:
   - Pointer / wheel / trackpad zoom: `zoomTo(view, view.z * wheelFactor(delta), px, py)`
   - Discrete wheel notch or encoder detent: `zoomTo(view, view.z * notch(clicks), px, py)` (eased over 150 ms)
   - Two-finger touch: `pinch(viewAtGestureStart, a0, b0, a, b, lo, hi)` — always reckoned from the gesture's start view, never frame-to-frame, so nothing drifts
   - Inertial pan after release: `coast(velocityUnitsPerSec, elapsedMs)`
   - Keyboard / D-pad / pad navigation: `nextTo(chosenRect, siblingRects, count, dx, dy)`
   - Lock transitions: `LockEvent` (`press`, `keyEvent`, `close`, `arrived`, `zoom`) sent to `lock.send(event)`
3. **Time** — monotonic frame delta `dt` (ms) and elapsed animation time `t` (ms):
   - Node face/children crossfade: `q = opening(q, isNearNow, dt)` (260 ms), with `faceOf(q)` and `underOf(q)` guaranteed disjoint (`faceOf(q) * underOf(q) == 0`)
   - Camera flight: `auto F = flight(from, to, win); View v = F.at(t / F.ms);`
   - Lock / unlock geometry: `Rect cur = between(screenRect, lockRect, smooth(t / durationMs));` (220 ms locking, 260 ms leaving, 160 ms spring-back)
   - Pull-out give while `lock.state() == LockState::Pulling`: `double scale = give(lock.pull(), lock.line());`
4. **Chunks** — tree chunks of up to 600 nodes (`ui/lib/atlas/index.d.ts`), loaded asynchronously by the host:
   - Priority order: smallest `cost(screenRect, win)` first, at most 6 in flight, cancelling requests that leave `inSight(screenRect, win)`
   - During a flight, request chunks at the flight's destination `end` view first, then at the current view
   - Keep an LRU cache (cap 400 chunks; always retain ancestors of the current view)
   - Rebase the camera into/out of a deep chunk with `into(view, chunkRect)` / `outOf(view, chunkRect)` whenever `deep(view) != 0` ($z > 2^{30}$ or $z < 2^{-30}$), where `chunkRect` has both axes measured in the parent's width

### Display list out (plus one host callback)

Walking the loaded chunks back-to-front with `place`, `inSight`, `isNear`, `opening`, `faceOf`, `underOf`, and `cover` produces a flat array of `s88::atlas::Op` in window units:

| `OpKind` | Fields used | Meaning |
| --- | --- | --- |
| `Rect` | `x, y, w, h, r, color, a` | Filled rounded rectangle with corner radius `r >= 0`; if `r < 0`, an outline stroke of thickness `-r` |
| `Text` | `x, y, size, weight, color, a, text, most, role` | Baseline at `y`, font size `size`, clipped/fitted to width `most` |
| `Image` | `x, y, w, h, a, text` (`src`) | Image stretched to `w x h` |
| `Clip` / `Unclip` | `x, y, w, h` | Axis-aligned clip stack |

The host supplies one text-measurement function: `double measure(std::string_view text, int weight)` returning the advance width of `text` at font size `1.0` in window units.

When `lock.state() == LockState::Locked`, the host hides the locked node from the map's display list and mounts its native interactive view (piano roll, mixer, editor, form) at scale `1.0` on whole units inside the inset window rectangle `L`.

### Minimal frame loop

```cpp
#include "atlas.hpp"
using namespace s88::atlas;

// Inside the host's per-frame update (zero heap allocations):
if (flying) {
    view = activeFlight.at(flightElapsedMs / activeFlight.ms);
    if (flightElapsedMs >= activeFlight.ms) {
        flying = false;
        lock.send(LockEvent<>::arrived());
    }
}
if (deep(view) > 0) {
    // Rebase camera into the containing child chunk (isotropic rect in parent widths).
    view = into(view, containingChildRect);
}
// Walk visible chunks using place(), inSight(), isNear(), opening(), faceOf(), underOf()
// and emit Op structs into a preallocated Op buffer for the backend renderer.
```

---

## Drawing the display list on four targets

Each renderer consumes the exact same `Op` list, differing only in coordinate transform, text rendering, and how physical hardware maps the window units.

### 1. Metal (macOS, iOS, AUv3 / VST3 plug-ins)

- **Units and HiDPI scale:** The core runs in logical points $W \times H$. The Metal drawable has physical dimensions $W_{\text{px}} = s W,\ H_{\text{px}} = s H$ where $s$ is the display's `contentsScale` ($1, 2, 3$).
- **Projection to NDC:** Window units have origin top-left ($y$ down); Metal normalized device coordinates run $[-1, 1]$ with $y$ up:
  $$x_{\text{ndc}} = \frac{2x}{W} - 1, \qquad y_{\text{ndc}} = 1 - \frac{2y}{H}$$
  Because `place(view, r)` and `into`/`outOf` already subtract the camera origin in `double`, the emitted `Op` coordinates are small numbers around $[0, W] \times [0, H]$ and convert cleanly to `float32` vertex attributes with no jitter at any zoom depth.
- **Rectangles:** Pack all `OpKind::Rect` ops into a single instanced `MTLBuffer` (split only at `Clip`/`Unclip` boundaries) and draw in one `drawPrimitives` call. In the fragment shader, evaluate the rounded-box signed distance in physical pixels $d_{\text{px}}$ and antialias over 1 physical pixel:
  - Fill (`r >= 0`): $\alpha_{\text{edge}} = \operatorname{clamp}(0.5 - d_{\text{px}},\ 0,\ 1)$
  - Stroke (`r < 0`, thickness $t = -r \cdot s$ px): $\alpha_{\text{edge}} = \operatorname{clamp}(0.5 - (|d_{\text{px}}| - t/2),\ 0,\ 1)$
- **SDF text:** Sample a single-channel or multi-channel distance-field glyph atlas in a second instanced pass. Let $q$ be the SDF spread in atlas texels and $k$ be **physical** screen pixels per atlas texel:
  $$k = s \cdot \frac{\text{op.size}}{\text{atlasEmTexels}}$$
  Then:
  $$\alpha = \operatorname{clamp}\!\left((d - 0.5) \cdot \max(1.0,\ 2 q k) + 0.5,\ 0,\ 1\right) \cdot \text{op.a}$$
  Notes where Metal differs from naive CSS:
  1. $k$ **must** include `contentsScale` $s$; omitting $s$ on a 2× or 3× display makes glyph edges $s\times$ too soft.
  2. Clamping $2qk \ge 1$ prevents the glyph quad's exterior ($d = 0$) from acquiring non-zero alpha ($0.5 - qk > 0$) when tiny text falls below $k < 1/(2q)$ (and the scene builder already replaces text below 7 logical px with bar rects).
- **Clip stack:** Intersect nested `OpKind::Clip` rects, scale by $s$, clamp to $[0, W_{\text{px}}] \times [0, H_{\text{px}}]$, and call `setScissorRect` (Metal validates that `x + width <= drawableWidth` and traps otherwise).
- **Locked view:** Hide the locked node id from the display list and place the native `NSView` / `UIView` / JUCE component at `round(L.x * s) / s`, `round(L.y * s) / s` at scale `1.0`. Never rasterize text into a texture and scale it during `Locking`/`Leaving`.
- **Optional far-out globe:** If enabled when zoomed all the way out, apply the sphere warp in the vertex shader (and inverse warp on pointer hit-tests), restricting longitude to the front hemisphere ($\lambda = \frac{\pi}{2} x$ or discarding $\cos\lambda < 0$) so the back hemisphere does not fold over the front.

### 2. Core Graphics (`CGContext` on macOS / iOS, offline snapshots)

- **Coordinate system:** UIKit's `CGContext` is $y$-down (matches window units directly). AppKit's `NSView` is $y$-up unless `isFlipped` returns `YES`; if unflipped, transform once at the top of the frame:
  ```cpp
  CGContextTranslateCTM(ctx, 0.0, H);
  CGContextScaleCTM(ctx, 1.0, -1.0);
  ```
- **Rectangles:** For `r == 0`, `CGContextFillRect`. For `r > 0`, `CGPathCreateWithRoundedRect` (clamping $r \le \min(w, h)/2$, which Core Graphics requires or it logs an assertion). For `r < 0`, `CGContextSetLineWidth(ctx, -r)` and stroke the rect.
- **Text (`CoreText`):** Draw outline glyphs at exact `op.size` every frame — never scale a cached bitmap:
  - Set `CGContextSetTextMatrix(ctx, CGAffineTransformMakeScale(1.0, -1.0))` when the context is $y$-down so `CTLineDraw` draws upright with its baseline at `(op.x, op.y)`.
  - For `measure(text, weight)`, measure a `CTLine` at a reference size (e.g. `16.0` pt) and divide by `16.0` rather than creating a `1.0` pt `CTFont`, because CoreText applies hinting/minimum-size clamping near 1 pt.
- **Clip stack:** `OpKind::Clip` calls `CGContextSaveGState` + `CGContextClipToRect`; `OpKind::Unclip` calls `CGContextRestoreGState`.
- **Locked view:** Snap the locked rect origin to whole points (or `1 / backingScaleFactor`) at scale `1.0`.

### 3. Terminal (ANSI true-color + Unicode half-blocks)

Mirrors [ui/lib/atlas/term.js](../../ui/lib/atlas/term.js).

- **Aspect ratio and unit scale:** A terminal character cell is roughly twice as tall as it is wide (1:2). Defining **1 window unit = 1 half-cell** makes the window:
  $$W = \text{cols}, \qquad H = 2 \cdot \text{rows}$$
  so world squares remain visually square without changing any formula in `atlas.hpp`. With roughly 8 CSS px per half-cell, pass unit scale $U = 1/8$ to the scene builder (`FAR * U = 20` half-cells).
- **Text measurement:** `measure(text, weight)` returns the Unicode display column count (`wcwidth` sum), ignoring `weight`, so 1 glyph of width 1 occupies 1 unit horizontally.
- **Rasterization:** Maintain a `double` or `float` RGB buffer `px[W * H * 3]` (half-cell resolution) and a cell buffer `chars[cols * rows]` + `inks[cols * rows]`:
  - `Rect` (skip `r < 0`, or draw box-drawing border on the perimeter cells): alpha-blend `op.color` over `[round(x), round(x+w)) x [round(y), round(y+h))` clipped to the clip stack; clear `chars[cell]` where `op.a > 0.5`.
  - `Text` (`op.a > 0.5`): map baseline `op.y` to character row
    $$\text{row} = \left\lfloor \frac{\text{op.y} - 0.35 \cdot \text{op.size}}{2} \right\rfloor, \qquad x_0 = \operatorname{round}(\text{op.x})$$
    and place each glyph sequentially across columns `[x0, x0 + len)`.
  - **Emit ANSI:** For each cell `(c, r)`, let $a = \text{px}(c, 2r)$ (top half) and $b = \text{px}(c, 2r+1)$ (bottom half):
    - If `chars[r * cols + c]` is empty: emit `ESC[38;2;bR;bG;bB;48;2;aR;aG;aBm` + `▄` (`U+2584`), packing two vertical pixels into one character cell.
    - If a character is present: emit `ESC[38;2;inkR;inkG;inkB;48;2;aR;aG;aBm` + that character.
- **Controls:** Arrow keys call `nextTo(chosen, siblings, n, dx, dy)` with unit cardinal vectors `(±1, 0)` / `(0, ±1)`; `+`/`-` zoom with `notch(±1)`; `Enter` sends `LockEvent::press(chosenId)`; `Escape` sends `LockEvent::keyEvent(LockKey::Escape)`.

### 4. portable controller (8 pads and 8 endless encoders, plus 128×64 OLED)

The Move has no pointer; it combines illuminated RGB pads, 8 touch-capacitive endless encoders, and a small 1-bit monochrome OLED.

- **Pads — two ways to map the display list:**
  1. **Spatial map sampling** ([docs/ZUI-MATH.md](../../docs/ZUI-MATH.md) section 12): lay out $m \times n$ pads across the window (e.g. $m = 8, n = 1$ for an 8-pad row, $m = 4, n = 2$ for a 2×4 block, or $m = 8, n = 4$ for the full 32-pad matrix). Each pad $(i, j)$ samples the display list at its center:
     $$p_{i,j} = \left(\frac{i + 0.5}{m}\,W,\ \frac{j + 0.5}{n}\,H\right)$$
     Composite every `OpKind::Rect` (`r >= 0`) containing $p_{i,j}$ back-to-front by `op.a` to obtain an RGB color, ignore `Text`/`Image`, quantize RGB to the Move's MIDI LED palette, and pulse brightness on the `chosen` pad or when `lock.state() == LockState::Approach`.
  2. **Child-slot mapping** ([docs/ZUI-MATH.md](../../docs/ZUI-MATH.md) section 11): when 8 pads cannot spatially separate siblings (for example, a narrow 1×8 strip), assign pads $0 \dots 7$ directly to the first 8 children of the current container in treemap order (`strips` class order). Each pad shows its child's `color`; pressing pad $k$ zooms into child $k$ via `flight(view, hold(childRect, win), win)` (if container) or sends `LockEvent::press(childId)` (if lockable). A back/shift button zooms out to the parent (`outOf` / `hold(parentRect, win)`).
- **8 encoders (knobs):**
  - While **`Free` or `Approach`**: encoders drive camera navigation directly in numbers:
    - Zoom encoder: each detent $d \in \{-1, +1\}$ multiplies scale by `notch(d)` ($1.25^{\pm 1}$), anchored at the chosen node's center or `(W/2, H/2)` via `zoomTo`, eased over 150 ms.
    - Pan / browse encoders: step `view.x` / `view.y` by $\Delta / z$, or step focus via `nextTo`.
  - While **`Locked`**: the 8 encoders bind to the locked component's own parameters (macros, filter, envelopes, mixer strips — whatever the locked thing declares).
  - **Pull-out unlock with an encoder:** Hold a zoom/back modifier (or turn the dedicated zoom encoder counter-clockwise) to accumulate detents $n < 0$ into a single gesture factor:
    $$f = \operatorname{notch}(n) = 1.25^n$$
    Send `LockEvent::zoom(f, lock.id(), 1.0, ended, atEdge)` where `ended = true` after 180 ms of rest (or on encoder touch release):
    - Standard locked thing (`LINE.out = 0.6`): 2 detents out gives $1.25^{-2} = 0.64$ (still `Pulling`, `goes() == false`), **3 detents out** gives $1.25^{-3} = 0.512 < 0.6$ (`goes() == true`, unlocks on release).
    - Thing with its own zoom (`LINE.outOwn = 0.45`, starting at `atEdge = true`): **4 detents out** gives $1.25^{-4} = 0.4096 < 0.45$.
- **128×64 1-bit OLED (optional companion):** Run the same display list with `Size{ 128, 64 }` and $U = 0.25$ (or render only the active `Heading`/`Face` text and knob values, showing `"Let go to leave"` whenever `lock.goes()` is true), thresholding luminance/alpha at `0.5` instead of color blending.

---

## Building and running the C++ verification test

Standalone (no CMake needed):

```sh
clang -std=c99 -O2 -DYYJSON_DISABLE_FILE=1 -DYYJSON_DISABLE_INCR_READER=1 \
  -DYYJSON_DISABLE_UTILS=1 -DYYJSON_DISABLE_NON_STANDARD=1 \
  -c third_party/yyjson/yyjson.c -o /tmp/yyjson.o

clang++ -std=c++17 -Wall -Wextra -Werror -O2 \
  -Isrc/atlas -Ithird_party/yyjson \
  tests/atlas/vectors.cpp /tmp/yyjson.o -o /tmp/atlas_vectors
/tmp/atlas_vectors
```

With AddressSanitizer + UndefinedBehaviorSanitizer:

```sh
clang -std=c99 -O1 -g -fsanitize=address,undefined -DYYJSON_DISABLE_FILE=1 \
  -DYYJSON_DISABLE_INCR_READER=1 -DYYJSON_DISABLE_UTILS=1 -DYYJSON_DISABLE_NON_STANDARD=1 \
  -c third_party/yyjson/yyjson.c -o /tmp/yyjson_san.o

clang++ -std=c++17 -Wall -Wextra -Werror -fsanitize=address,undefined -O1 -g \
  -Isrc/atlas -Ithird_party/yyjson \
  tests/atlas/vectors.cpp /tmp/yyjson_san.o -o /tmp/atlas_vectors_san
/tmp/atlas_vectors_san
```

Pass `--audit` to print the measured `docs/ZUI-MATH.md` edge-case breakdowns.

### Suggested `CMakeLists.txt` addition

```cmake
add_library(s88_atlas INTERFACE)
target_include_directories(s88_atlas INTERFACE ${CMAKE_SOURCE_DIR}/src/atlas)
target_compile_features(s88_atlas INTERFACE cxx_std_17)

add_executable(s88_atlas_vectors tests/atlas/vectors.cpp)
target_link_libraries(s88_atlas_vectors PRIVATE s88_atlas s88_yyjson)
target_compile_options(s88_atlas_vectors PRIVATE
  $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-Wall -Wextra -Werror -Wshadow -Wconversion -Wno-sign-conversion -O2>)
add_test(NAME s88_atlas_vectors COMMAND s88_atlas_vectors ${CMAKE_SOURCE_DIR}/tests/atlas-vectors.json)
```
