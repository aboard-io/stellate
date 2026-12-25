# The math of the zoomable interface

All of it, with nothing about a web page in it. `ui/lib/atlas/math.js` and `lock.js` are this in JavaScript. A port in another language (C++ for the
Mac, iOS and the plug-ins, a terminal, the pads of a Move) is right when it gives the same answers to `tests/atlas-vectors.json`.

A host gives the core four things: the size of its window, gestures as numbers, the time, and chunks. The core gives back a **display list**
([12](#12-what-the-core-gives-a-renderer)). It never asks what a pixel, a mouse or a font is.

## 1. The view

The world is a plane, 1 wide, in doubles. A window is $W \times H$ units (CSS pixels, points, character cells, pads). A view is $(o, z)$: the world point at the
window's top left, and units for one world unit.

$$ s = (w - o)\,z \qquad w = o + s / z $$

Scale is felt as a ratio, so everything about zoom is done on $\log z$. Where an axis has a scale of its own (time across, pitch down) $z$ is a pair, and
every formula here holds for each axis alone. A screen of one line is the same with $y$ left out.

## 2. Zoom about a point

The world point under $p$ stays under $p$: $\; o' = o + p\,(1/z - 1/z')$.

## 3. Two fingers

Fingers at $a_0, b_0$ were over world points $A, B$ and are now at $a, b$. The view has no turn in it, so with $m$ the middle of each pair:

$$ z' = \frac{|b-a|}{|B-A|} \qquad o' = \frac{A+B}{2} - \frac{a+b}{2z'} $$

It is always reckoned from where the gesture **began**, never from the last frame, so nothing drifts. Fingers nearer than 24 units count as 24 apart.

## 4. A wheel, a knob, a key

- A pinch on a trackpad: $z' = z\,e^{-0.01\,d}$, $d$ held to $\pm 50$ an event.
- A notch of a wheel, a click of an encoder: $z' = z \cdot 1.25^{\pm1}$, eased over 150 ms. An encoder zooms about the chosen thing, or the middle.
- Letting go while moving at $v$: the eye goes on by $v\,\tau(1-e^{-t/\tau})$, $\tau = 0.325$ s, and stops when $|v|e^{-t/\tau} < 10$ units a second.

## 5. Hold a rectangle

For a rectangle $r$, insets $i$, and a share $k$ of the room: $z = k \min\left(\frac{W - i_l - i_r}{r_w}, \frac{H - i_t - i_b}{r_h}\right)$, and the middle of $r$ goes to the middle of the room.

## 6. The way over

From middle $c_0$ and width $w_0 = W/z_0$ to $c_1, w_1$, with $u = |c_1 - c_0|$ and $\rho = \sqrt2$ (van Wijk and Nuij, 2003):

$$ b_i = \frac{w_1^2 - w_0^2 + (-1)^i \rho^4 u^2}{2 w_i \rho^2 u} \qquad r_i = \ln\left(\sqrt{b_i^2+1} - b_i\right) \qquad S = \frac{r_1 - r_0}{\rho} $$

$$ u(s) = \frac{w_0}{\rho^2}\,\frac{\sinh \rho s}{\cosh(\rho s + r_0)} \qquad w(s) = \frac{w_0 \cosh r_0}{\cosh(\rho s + r_0)} $$

(The paper has $\cosh r_0\tanh(\rho s+r_0)-\sinh r_0$ for that fraction. It is the same, but in doubles it is 0 all the way when $|r_0| > 18$, and the view jumps at the end.)

When $u < 10^{-6}\min(w_0, w_1)$ it is a plain zoom: $S = |\ln(w_1/w_0)|/\rho$, $w(s) = w_0 e^{\pm\rho s}$, with $+$ when $w_1 > w_0$. When $S < 0.002$ there is no flight.

$S$ is how far apart two views **feel**. It sets the time, $T = \operatorname{clamp}(420\,S^{0.6},\ 120,\ 1100)$ ms, and $s = S\,e(t/T)$ with $e(t) = t^2(3-2t)$.
Two views with $S < 0.002$ are the same view.

$r_i = \ln(\sqrt{b_i^2+1} - b_i)$ loses everything when $b_i$ is large, so it is reckoned as $-\operatorname{asinh}(b_i)$, which is the same and is exact.

## 7. As deep as you like

A double has 53 bits. At a view $(o, z)$ a place on the screen is wrong by about $|o|\,z\,2^{-53}$. For a hundredth of a unit that is $z < 9\cdot10^{13}$,
which is more than files and their letters need. For a space with no floor, the view is kept in the unit space of a chunk near the eye. Going into a node with rectangle
$r$ (both axes in the parent's widths):

$$ o' = (o - r_{xy})/r_w \qquad z' = z\,r_w $$

and out again $o = o'\,r_w + r_{xy}$, $z = z'/r_w$. It is done when $z > 2^{30}$ or $z < 2^{-30}$. A renderer only gets $(r - o)z$ for each chunk, which is small, so floats of 32 bits do for it.

## 8. What to draw and what to ask for

A node is $w \times h$ on the screen, and looks as large as $e = \sqrt{wh}$. (Not its width: a tall thin thing would be far for ever.) A thing that changes at a threshold $E$ changes in at $E$ and back at $0.86E$, so it cannot flicker at the line.

- Not in the window, or $w < 1$: nothing, and nothing under it.
- **Near** when $e \ge 160$, or when its cover ([10](#10-lock)) is 0.6 and its shorter side is over 20. Then its children are drawn. Else **far**.
- **Opening** $q$ goes to 1 (near) or 0 (far) at $\pm dt/260$ ms. What is under it is seen by $\sigma(2q-1)$, $\sigma(t)=t^2(3-2t)$ held to 0..1. Its **name** is one name all the way: each of its lines goes from the middle of the face to its place in the heading, across and in size by $\sigma(4q)$ and then up by $\sigma(4q-1)$, so its lines pass beside each other, and is there before anything under it is seen. So it is never without a name and never has two. A thing opens when the band the layout left for its heading is 12.5 or more, and is closed at once under 11. What is already here (in the same chunk) is near from an extent of 120.
- **Named**: a name fits when one to three lines of it in $0.86w \times 0.72h$ are 11 or larger (12 for what was in a bundle in the last frame, so that it does not flicker). What does not fit is **gathered** with its neighbours while the union of two boxes is a box that meets no other: along the rows, then along the columns, up to three times. A bundle that cannot be named is counted in the heading.
- A thing opens only when the named and the gathered are over 0.55 of the area in it, and closes under 0.4.
- A node that is near and whose chunk is not here is drawn far. It asks for the chunk.
- The heading's band, $\min(0.12\,h, 0.08\,w)$ and 30 at most, is the ground the layout left for it, so a heading never lies on what is under it.

**The order of asking**: $\text{cost} = d / \sqrt{\text{area on the screen}}$, $d$ from the middle of the window to the node, 0 inside it. The least first, six at a time.

**While flying**, chunks are asked for from the view at the **end** of the flight, then from where the eye is. What is flown over is not worth fetching.

## 9. Where things go

A treemap whose places stay. In plain order of name a tiny thing beside a huge one is a sliver, and in plain order of size every edit
moves things. So: a few classes of size, the largest first, and in a class the order of the names.

- **Ground**: $g = 2^{\operatorname{round}(1.4 \log_2 \max(w,1))/2}$. It is $w^{0.7}$, in steps. A file has to grow by about a quarter to a half before anything moves.
- **Class**: $\operatorname{round}(\frac12\log_2 g)$, highest first.
- **Strips** (squarified, Bruls and others): along the shorter side of the ground that is left goes a strip of things, one more for as long as the mean of $\max(w/h, h/w)$ over the strip
  does not get worse. Then the same with the ground that is left. The last strip takes all of it.
- The heading takes $\min(0.12\,r_h, 0.08\,r_w)$ of the top, and $0.012$ of the shorter side is left free round the rest. The gap between things is not in the layout. It is the drawing's: $0.009\sqrt{wh}$ of what holds them, 2 to 10, half of it taken from each side of each.

**Moved** is measured: the mean of how far the middles of the things that stayed went, over the diagonal. An edit to one file must give under 0.01.

A song, or anything along time, is not packed. Across is time, $x = \text{bars}$, and the rows are in their own order.

## 10. Lock

$R$ is where the thing is on the screen and $L$ the window less its insets. Each is reached from the other with one zoom and no sideways swim, because the map
from $R$ to $L$ has one fixed point:

$$ f = \frac{c_L w_R - c_R w_L}{w_R - w_L} \qquad w(p) = w_R^{1-p}\,w_L^{\,p} \qquad c(p) = f + (c_R - f)\,\frac{w(p)}{w_R} $$

Heights the same way, each axis alone. Where $|w_R - w_L| < 10^{-3} w_L$, $c$ goes straight. The camera goes to the view where $R$ has $L$'s middle and fits in it, by the same $p$.

- **Cover** $= \max(\text{seen}_w / W, \text{seen}_h / H)$, of the part in sight. To lock by coming near it counts as 0 when the smaller of the two shares is under 0.3.
- **The give** of a pinch out by the factor $g < 1$: scale $1 - 0.12\,(1-g)/(1-g_u)$, held at 0.88, with $g_u$ the line (0.6, or 0.45).
- Locked, the scale is exactly 1 and the corner is on a whole unit.

The states and what moves between them are in [Lock and unlock](ZUI.md#4-lock-and-unlock).

## 11. Moving without a pointer

For arrows, a D-pad, a screen reader or pads. From a thing with middle $c$ going in direction $\hat d$, each thing at the same depth has $\Delta = c' - c$, and the next is the one with $\Delta\cdot\hat d > 0$ and the least

$$ \Delta\cdot\hat d + 2\,|\Delta - (\Delta\cdot\hat d)\hat d| $$

In goes to the first child, out to the parent. A device with 8 pads shows the first 8 children; its knobs are what the locked thing says they are.

## 12. What the core gives a renderer

A list, back to front, in window units:

| Op | Is |
| --- | --- |
| `rect` | x, y, w, h, corner, color, alpha |
| `text` | x, y (baseline), size, weight, color, alpha, the words, the most room |
| `image` | x, y, w, h, alpha, a name |
| `clip`, `unclip` | x, y, w, h |

The renderer measures its own text: the core asks for one function, the width of a string at size 1.

- **WebGL, Metal**: rectangles in one instanced call, text from a distance field. With a field whose spread is $q$ texels, drawn at $k$ screen pixels a texel, alpha is $\operatorname{clamp}((d-0.5)\cdot 2qk + 0.5)$, and $2qk$ must be at least 1.
- **Canvas, Core Graphics**: as it comes.
- **A terminal**: units are half cells, because a cell is about twice as tall as wide. A rectangle is a block of color, and text is where it fits a row.
- **Pads**: a rectangle is the pad under its middle.

**A globe**, if it is wanted far out, is done by the renderer. It takes the window's point $s$, made to run from $-1$ to $1$, to longitude $\lambda = \frac{\pi}{2} x$ (the half that faces) and $\sin\varphi = y$ (equal areas stay equal),
and to the screen by $(\cos\varphi\sin\lambda, \sin\varphi)$, mixed with the flat place by $\sigma$ of the zoom. A press goes back the same way: $y = \sin\varphi$, $\lambda = \arcsin(X/\cos\varphi)$, and outside $X^2+Y^2 \le 1$ it hits nothing. The core knows nothing of it.
