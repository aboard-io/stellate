# Connections

*Proposed section for `docs/ZUI-MATH.md` (covering `ui/lib/atlas/links.js` and a matching C++17 port in `src/atlas/`). Numbers in, numbers out; nothing about a web page, pixels or fonts. MIT.*

## 13. Connections

A connection is a directed weighted edge $(u \to v, n)$ meaning $u$ uses $v$, $n$ times. Five pure operations turn raw connections into what a renderer draws: **roll-up**, **module selection**, **matrix ordering**, **routing**, and **overlay emission**.

### 13.1 Rolling up to what is drawn

Given a chosen node $c$ and the set of currently drawn node IDs $D$:

- Let $A(c)$ be $c$ together with all of its ancestors up to the root.
- For any edge crossing the boundary of $c$'s subtree (one end inside $c$, the other end $x$ outside $c$), map $x$ to its nearest drawn representative $\rho(x)$:
  - If $x \in D \setminus A(c)$, then $\rho(x) = x$ (drawn directly; not rolled up).
  - Otherwise walk up $x$'s parents until the first ancestor $a \in D$. If $a \in A(c)$, discard the edge (rolling up into an enclosing ancestor of $c$ would link $c$ to its own container). Otherwise $\rho(x) = a$ (closed container).
- Sum weights $n$ and count distinct rolled-up ends (`under`) per pair $(\text{dir}, \rho(x))$ where $\text{dir} \in \{\text{in}, \text{out}\}$.
- Keep at most $L = 12$ heaviest entries in each direction (tie-breaking lexicographically by ID) and report the counts of omitted entries (`more.in`, `more.out`).

### 13.2 Layering, cycles, and matrix order

On a weighted module graph $(M, W)$ with $W(u, v) \ge 0$ ($u \neq v$):

1. **Cycles (Tarjan).** Find strongly connected components (SCCs) in $O(|M| + |E|)$ using iterative Tarjan search (no recursion stack). Any SCC of size $\ge 2$ is a cycle.
2. **Layers.** On the condensation DAG where $C \to D$ means $C$ uses $D$, assign each SCC its longest-path height from foundation sinks:
   $$\text{layer}(C) = \begin{cases} 0 & \text{if } C \text{ has no outgoing inter-SCC edge}, \\ 1 + \max_{C \to D} \text{layer}(D) & \text{otherwise.} \end{cases}$$
3. **Total order $\pi$.** Order SCCs topologically from sinks (layer $0$) to top consumers (breaking ties by lowest layer, highest incoming inter-SCC weight, lowest outgoing inter-SCC weight, then lexicographically by ID). Within each cycle SCC of size $k \ge 2$, choose a permutation maximizing the total below-diagonal weight $\sum_{\pi(u) > \pi(v)} W(u, v)$:
   - For $k \le 10$, exact bitmask dynamic programming:
     $$\text{dp}[S \cup \{x\}] = \max_{x \notin S} \left(\text{dp}[S] + \sum_{y \in S} W(x, y)\right), \qquad \text{dp}[\emptyset] = 0.$$
   - For $k > 10$, sparse $O((k + |E_{\text{scc}}|) \log k)$ greedy net-in-minus-out ordering (Eades–Lin–Smyth with a max-heap, zero $O(k^2)$ dense allocation) followed by $O(k)$ adjacent swaps whenever $W(a, b) > W(b, a)$.
4. **Matrix cells.** Placing module $\pi^{-1}(i)$ at row $i$ and column $i$ guarantees:
   - Every cycle SCC occupies a contiguous diagonal block $[\text{start}, \text{end})$.
   - Every inter-SCC edge lies strictly **below the diagonal** ($\text{row} > \text{col}$).
   - Only intra-SCC feedback edges lie **above the diagonal** ($\text{row} < \text{col}$), and these are exactly the edges that go **against the layers**.

### 13.3 Choosing module links when far

Let $s_u > 0$ be module $u$'s size (falling back to total degree or $1$), $S = \sum_u s_u$, and $T = \sum_{u \neq v} W(u, v)$. Under size-proportional independence with no self-loops, the expected weight of $(u \to v)$ is:

$$E(u, v) = T \cdot \frac{s_u \, s_v}{S^2 - \sum_k s_k^2}$$

- Every edge with $\text{row} < \text{col}$ (**against the layers**) is always kept, regardless of $E(u, v)$ or per-module cap.
- Among remaining edges with $W(u, v) > E(u, v)$, rank by Poisson excess information $W(u, v) \ln\!\big(W(u, v) / E(u, v)\big)$ descending and keep at most $2$ outgoing edges per module.

### 13.4 Routing along borders without crossing names

Given a set of directed link requests $\{(u_i, v_i, d_i, n_i)\}$, drawn rectangles $\{R_k\}$, and forbidden name rectangles $\{N_j\}$:

#### 1. Space-coordinate canonical frame

When the camera view $(o, z)$ is supplied, invert each screen rectangle to the space's own world coordinates $r_w = (o + r_s / z)$ first so panning or zooming changes nothing in the input. Then let $B = [x_{\min}, x_{\max}] \times [y_{\min}, y_{\max}]$ be the bounding box of all endpoint rectangles (ignoring ancestor frames that strictly enclose $B$), with $S = \max(x_{\max} - x_{\min},\; y_{\max} - y_{\min},\; 10^{-9})$. Map every coordinate into quantized dimensionless space ($q_6(v) = \operatorname{round}(10^6 v) \cdot 10^{-6}$):

$$\tilde{x} = q_6\!\left(\frac{x - x_{\min}}{S}\right), \qquad \tilde{y} = q_6\!\left(\frac{y - y_{\min}}{S}\right)$$

Quantizing to $10^{-6}$ absorbs IEEE-754 round-trip noise ($10^{-15}$) from `place`/`toWorld`, so a pan or zoom produces bit-identical canonical coordinates and never flips an equal-cost tie. Output points map back to screen coordinates by $(x_{\min} + \tilde{x} S - o_x) z$ (or $x_{\min} + \tilde{x} S$ when already in screen space).

**Finite move ratio.** For a small view move taking endpoints from $(u, v)$ to $(u', v')$ and curve points from $P$ to $P'$:

$$\text{ratio} = \frac{\max_i \|P'_i - P_i\|}{\max(\|u' - u\|,\; \|v' - v\|) + 1}$$

Under any pan $\mathbf{t}$, every point moves by $|\mathbf{t}|$, so $\text{ratio} = |\mathbf{t}| / (|\mathbf{t}| + 1) < 1 \le 3$. Under any small zoom, $\text{ratio} \le 1.2 \le 3$.

#### 2. Default forbidden name rectangles

If the host passes explicit name rectangles $\{N_j\}$, use them directly. Otherwise, matching §8–9:

- For a box $R$ containing drawn children, protect its heading band $[R_x, R_y, R_w, \min(0.12 R_h, 0.08 R_w)]$.
- For a leaf or far box $R$, protect its face interior $[R_x + 0.06 R_w, R_y + 0.06 R_h, 0.88 R_w, 0.88 R_h]$.

#### 3. Border corridor grid & blocked edges

With dimensionless clearance $\eta = 0.004$, merge tolerance $\tau = 0.008$, and safety margin $\varepsilon = 10^{-6}$:

1. Collect $X_0$ from the outer frame ($\min \tilde{x} - 4\eta$, $\max \tilde{x} + 4\eta$), guard coordinates ($\tilde{N}_j.x - \eta$, $\tilde{N}_j.x + \tilde{N}_j.w + \eta$), and box borders ($\tilde{R}_k.x$, $\tilde{R}_k.x + \tilde{R}_k.w$).
2. Sort, deduplicate within $2 \cdot 10^{-5}$, and merge consecutive $(x_a, x_b)$ with $x_b - x_a \le \tau$ into their midpoint $\frac{1}{2}(x_a + x_b)$ **only when** no name-rectangle edge lies in $[x_a - \frac{1}{2}\eta,\; x_b + \frac{1}{2}\eta]$. Build $Y$ identically.
3. A horizontal grid segment $(X_a, Y_b) \to (X_{a+1}, Y_b)$ is **blocked** iff any $\tilde{N}_j$ satisfies $Y_b \in [\tilde{N}_j.y - \varepsilon,\; \tilde{N}_j.y + \tilde{N}_j.h + \varepsilon]$ and $[X_a, X_{a+1}] \cap [\tilde{N}_j.x - \varepsilon,\; \tilde{N}_j.x + \tilde{N}_j.w + \varepsilon] \neq \emptyset$ (symmetrically for vertical). Unblocked segments along borders cost $1.0\,L$; segments crossing an unblocked box interior cost $3.5\,L$.

#### 4. Bundled shortest paths, fixed-point curves, hysteresis & morphing

1. **Bundled Dijkstra.** Process requests deterministically by $(\text{dir}, -n, \text{from}, \text{to})$ on state space `(vertex, orientation)` with turn penalty $\gamma = 0.025$, tie tolerance $\epsilon_{\text{tie}} = 10^{-7}$, and bundling discount $\beta = 0.45$ on corridor edges already used by the same direction.
2. **Safe parallel lanes & fillets.** Separate $K > 1$ routes sharing a corridor edge within $40\%$ of the perpendicular free clearance to the nearest $\tilde{N}_j$, falling back to zero offset if any offset segment touches a name rect. Round corners with quadratic Béziers whose control triangle $\triangle A P_k B$ is verified disjoint from all $\tilde{N}_j$.
3. **Fixed point count ($M = 25$).** Subdivide the verified safe segments proportionally to length until every curve has exactly $M = 25$ points (keeping all original vertices intact when $K \le M$ so every sub-segment stays strictly on the verified safe corridor).
4. **Hysteresis (`BACK = 0.86`) and smooth morphing (`180 ms`).** When a route state map is retained across frames, keep the previously committed curve $P_{\text{old}}$ as long as it remains disjoint from all $\tilde{N}_j$, stays attached to its endpoints, and satisfies $c(P_{\text{best}}) \ge 0.86 \, c(P_{\text{old}})$ (mirroring `math.js` `BACK`). Only when $P_{\text{old}}$ becomes invalid or worse than $P_{\text{best}}$ by more than $14\%$ does it switch, morphing point-by-point over $T = 180$ ms with $\sigma(t) = t^2(3-2t)$:
   $$P(t)[i] = \big(1 - \sigma(t)\big)\, P_{\text{old}}[i] + \sigma(t)\, P_{\text{new}}[i], \qquad i = 0, \dots, M-1$$
   (with reduced motion, $t = 1$ immediately).

### 13.5 Phone-first display & scene ops (`over`)

On narrow viewports ($W < 600$, e.g. a phone at $390 \times 844$, §13), there is no room for a dependency matrix beside the map:

- Show the answer in words first (`"Uses 4, used by 9"` or `"7 links, 1 cycle"`), draw at most **5** lines (the heaviest across both directions, or anti-layer cycle links first in module view), and count the rest (`"· 8 more"`).
- Every count or summary label uses size $\ge 11$ px (scaled by `unit`) and is placed only where its bounding box overlaps zero drawn names; if no clear slot exists, it is omitted rather than drawn on a name.
- All lines, dashes, caps, and badges emit only `rect` and `text` `Op`s (short dash for `in`, long dash for `out`, solid thick stroke for cycle back-edges), so WebGL2 (`gl.js`), Canvas, terminal (`term.js`), and native Metal/CoreGraphics renderers draw them without new op types.

### 13.6 C++17 implementation notes (`src/atlas/`)

- All constants ($\eta, \tau, \varepsilon, \gamma, \beta, \text{BACK}, M$) are dimensionless `double`s / integers.
- For interactive caps ($24$ desktop / $5$ phone routes), corridor grids stay bounded ($N_X, N_Y \le 120$), so Dijkstra scratch arrays fit in caller-provided buffers with zero per-frame heap allocations, matching `atlas.hpp`.
- Tarjan SCC and sparse FAS use explicit stacks and binary heaps with no recursion and $O(V + E)$ memory.
