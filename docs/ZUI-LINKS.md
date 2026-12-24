# Connections

*Proposed section for `docs/ZUI-MATH.md` (covering `ui/lib/atlas/links.js` and a matching C++17 port in `src/atlas/`). Numbers in, numbers out; nothing about a web page, pixels or fonts.*

## 13. Connections

A connection is a directed weighted edge $(u \to v, n)$ meaning $u$ uses $v$, $n$ times. Four pure operations turn raw connections into what a renderer draws: **roll-up**, **module selection**, **matrix ordering**, and **routing**.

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

1. **Cycles (Tarjan).** Find strongly connected components (SCCs) in $O(|M| + |E|)$ using iterative Tarjan search. Any SCC of size $\ge 2$ is a cycle.
2. **Layers.** On the condensation DAG where $C \to D$ means $C$ uses $D$, assign each SCC its longest-path height from foundation sinks:
   $$\text{layer}(C) = \begin{cases} 0 & \text{if } C \text{ has no outgoing inter-SCC edge}, \\ 1 + \max_{C \to D} \text{layer}(D) & \text{otherwise.} \end{cases}$$
3. **Total order $\pi$.** Order SCCs topologically from sinks (layer $0$) to top consumers (breaking ties by lowest layer, highest incoming inter-SCC weight, lowest outgoing inter-SCC weight, then lexicographically by ID). Within each cycle SCC of size $k \ge 2$, choose a permutation maximizing the total below-diagonal weight $\sum_{\pi(u) > \pi(v)} W(u, v)$:
   - For $k \le 10$, exact bitmask dynamic programming:
     $$\text{dp}[S \cup \{x\}] = \max_{x \notin S} \left(\text{dp}[S] + \sum_{y \in S} W(x, y)\right), \qquad \text{dp}[\emptyset] = 0.$$
   - For $k > 10$, greedy net-in-minus-out ordering (Eades–Lin–Smyth) followed by adjacent swaps whenever $W(a, b) > W(b, a)$.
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

#### 1. Canonical similarity-invariant frame

Let $B = [x_{\min}, x_{\max}] \times [y_{\min}, y_{\max}]$ be the bounding box of all endpoint rectangles (ignoring ancestor frames that strictly enclose $B$), and let $S = \max(x_{\max} - x_{\min},\; y_{\max} - y_{\min},\; 10^{-9})$. Transform every coordinate into dimensionless canonical space:

$$\tilde{x} = \frac{x - x_{\min}}{S}, \qquad \tilde{y} = \frac{y - y_{\min}}{S}$$

Because any camera pan and/or zoom applies a uniform similarity transform $p' = \alpha p + \mathbf{t}$ ($\alpha > 0$) to every rectangle in the view, $\tilde{p}' = \tilde{p}$ identically. All grid construction, obstacle tests, pathfinding, lane separation, and corner fillets execute purely in canonical space and map back by $p = (x_{\min}, y_{\min}) + S \tilde{p}$ at the end.

**Consequence (view-move stability).** Under any pan $\mathbf{t}$, every routed point moves by exactly $|\mathbf{t}|$ ($1.0\times$). Under any zoom $\alpha = 1 + \epsilon$ about a point in the window, every routed point transforms by the exact same factor $\alpha$ with zero topological flips.

#### 2. Default forbidden name rectangles

If the host passes explicit name rectangles $\{N_j\}$, use them directly. Otherwise, matching §8–9:

- For a box $R$ containing drawn children, protect its heading band $[R_x, R_y, R_w, \min(0.12 R_h, 0.08 R_w)]$.
- For a leaf or far box $R$, protect its face interior $[R_x + 0.06 R_w, R_y + 0.06 R_h, 0.88 R_w, 0.88 R_h]$.

#### 3. Border corridor grid

With dimensionless clearance $\eta = 0.004$, merge tolerance $\tau = 0.008$, and safety margin $\varepsilon = 10^{-6}$:

1. Collect $X_0$ from:
   - Outer frame $\min \tilde{x} - 4\eta$ and $\max \tilde{x} + 4\eta$ (guarantees connectivity around all obstacles).
   - Guard coordinates $\tilde{N}_j.x - \eta$ and $\tilde{N}_j.x + \tilde{N}_j.w + \eta$ for every name rectangle.
   - Border coordinates $\tilde{R}_k.x$ and $\tilde{R}_k.x + \tilde{R}_k.w$ for all endpoint boxes and nearby sibling boxes.
2. Sort $X_0$, deduplicate within $10^{-5}$, and merge consecutive coordinates $(x_a, x_b)$ with $x_b - x_a \le \tau$ into their midpoint $\frac{1}{2}(x_a + x_b)$ **only when** no name-rectangle edge lies in $[x_a - \frac{1}{2}\eta,\; x_b + \frac{1}{2}\eta]$. Adjacent treemap siblings merge onto the exact centerline of the gutter between them, while name guards remain strictly outside every $\tilde{N}_j$.
3. Build $Y$ identically.

#### 4. Blocked edges and corridor costs

A horizontal grid segment $(X_a, Y_b) \to (X_{a+1}, Y_b)$ is **blocked** iff any $\tilde{N}_j$ satisfies:

$$Y_b \in [\tilde{N}_j.y - \varepsilon,\; \tilde{N}_j.y + \tilde{N}_j.h + \varepsilon] \quad \text{and} \quad [X_a, X_{a+1}] \cap [\tilde{N}_j.x - \varepsilon,\; \tilde{N}_j.x + \tilde{N}_j.w + \varepsilon] \neq \emptyset$$

and symmetrically for vertical segments. Every unblocked segment has base cost:

$$c_0(e) = L(e) \cdot \begin{cases} 1.0 & \text{if } e \text{ lies along a border or gutter}, \\ 3.5 & \text{if } e \text{ cuts across an unblocked box interior.} \end{cases}$$

A grid vertex is **free** iff it lies outside every $\tilde{N}_j$ (expanded by $\varepsilon$) and has at least one unblocked incident edge.

#### 5. Bundled shortest paths

Sort requests deterministically by $(\text{dir}, -n, \text{from}, \text{to})$ so the heaviest links establish the main trunks. For each request:

- **Ports.** Free grid vertices within $2.5\eta + 0.6\tau$ of the endpoint box's perimeter (falling back to the 4 nearest free vertices if an adversarial layout covers the entire perimeter). Each port carries an attachment cost $d_{\text{edge}} + 0.012(1 - \hat{n}\cdot\hat{u})$, where $\hat{n}$ is the outward unit vector from the box center and $\hat{u}$ points toward the partner box.
- **State-space Dijkstra.** Search over `(vertex, orientation)` with orientation $\in \{\text{H}, \text{V}\}$. Changing orientation costs turn penalty $\gamma = 0.025$. Traversing an edge $e$ already used by a prior route of the same direction costs $\beta \, c_0(e)$ with bundling factor $\beta = 0.45$, drawing routes headed the same way onto shared border trunks.

#### 6. Lane separation and safe corner fillets

1. **Parallel lanes.** On any corridor edge $e$ shared by $K > 1$ routes, measure perpendicular free clearance $(c_-, c_+)$ to the nearest $\tilde{N}_j$ on each side (capped at $0.005$). Assign route rank $r \in \{0, \dots, K-1\}$ perpendicular offset:
   $$o_r = \left(r - \frac{K - 1}{2}\right) \min\!\left(0.0022,\; \frac{0.8 \min(c_-, c_+)}{K - 1}\right)$$
   If any offset segment or corner transition intersects any $\tilde{N}_j$ (tested with exact Liang–Barsky slab clipping), fall back to the zero-offset corridor path (which is guaranteed disjoint from all $\tilde{N}_j$).
2. **Safe fillets.** Simplify collinear points. At each corner $(P_{k-1}, P_k, P_{k+1})$ with leg lengths $L_u, L_v$, choose radius $r_k = \min(0.32 L_u, 0.32 L_v, 0.016)$ and endpoints $A = P_k - r_k \hat{u}$, $B = P_k + r_k \hat{v}$. Because the quadratic Bézier curve $(A, P_k, B)$ lies inside its convex hull $\triangle A P_k B$, test $\triangle A P_k B$ against every $\tilde{N}_j$. If it intersects, shrink $r_k \leftarrow 0.45 r_k$ up to 4 times, or set $r_k = 0$ (sharp corner). Sample the verified curve at $t \in \{0, \frac{1}{4}, \frac{1}{2}, \frac{3}{4}, 1\}$.
3. **Stroke width.** Suggested screen width for weight $n$: $\min(6,\; 1 + 1.35 \log_2(1 + n))$.

### 13.5 C++17 implementation notes (`src/atlas/`)

- All constants ($\eta, \tau, \varepsilon, \gamma, \beta$) are dimensionless `double`s; no pixel or platform assumptions exist.
- For the interactive cap of 24 routes (`roll`) or $\sim 30$ module routes (`between`), grid dimensions stay bounded ($N_X, N_Y \le 120$), so Dijkstra arrays (`dist`, `parent`, `heap`) fit inside caller-supplied scratch buffers with zero per-frame heap allocations, matching `atlas.hpp`.
- Tarjan SCC uses explicit integer stacks (`callU`, `callI`, `tarjanStack`) with no recursion.
