# How much is seen, and when it changes

[The math](ZUI-MATH.md) says where one is and how to get anywhere else. This says what there is to see there. Things stand along an axis that is
zoomed: events in time, commits, the lines of a file. Each has a **ladder of states**: nothing, a preview, all of it. In no state does it change its
shape. Only where things stand changes, and one state fades over the other.

`ui/lib/atlas/density.js` is all of it, with no page and no clock. `node tests/atlas-density.test.mjs` holds it to what is said here; `--say` prints the
numbers. A port gives `tests/atlas-density.json` the same answers.

What it is for, in the order that matters:

1. How close one is, and nothing else, says what state a thing is in and where it stands. Closer and back again is the same way twice.
2. What comes moves nothing. What opens moves others by little.
3. None lies upon another, and none is cut.
4. No more changes at once than an eye can follow.

$x$ is how close one is, in doublings: $2^x$ units of the window for one of the axis. $H$ is the length of the window, and $h_1 < h_2 < \dots$ how high a thing is in each state, with the
gap under it.

## 1. What there is

Count the things in cells, and in cells half as long, and so on. $N_k$ is the count of cell $k$ of a level, $\bar N$ the mean.

$$ M = \frac{\sum N_k^2}{\sum N_k} \qquad D = \log_2 \frac{M_{\text{level}}}{M_{\text{level}+1}} \qquad \varphi = \max\left(0, \frac{M - 1}{\bar N} - 1\right) $$

- $M$, the **crowd**, is how many are in the cell of a typical thing. It is what one sees on going to a thing. The mean is what one sees on going to a place, and most places are empty.
- $D$, the **dimension**: closer by a doubling keeps $2^{-D}$ of the crowd. 1 is even, 0 is a heap that no zoom takes apart. Where shares $p$ and $1-p$ go to each half, $D = -\log_2(p^2 + (1-p)^2)$.
- $\varphi$, the **clump**: how much more uneven than rain. The density about a thing goes by a gamma law of mean 1 and variance $\varphi$.

## 2. How much of it fits

Things come in turn, the most important first. Each has its own place, may stand up to $\sigma$ of its height from it, and stays out where there is no room. How important a thing is has nothing to do with where it
is, so this is Rényi's parking of cars, with a little sideways allowed. With $\rho$ the load, which is the height of all there are over $H$, gaps longer than one car have the density $F(t)\,e^{-(g-1)t}$ with

$$ F = t^2 \exp\left(-2\sigma(t - 1 + e^{-t}) - 2\operatorname{Ein}(t)\right) \qquad \operatorname{Ein}(t) = \int_0^t \frac{1-e^{-u}}{u}\,du $$

and so the chance that one with the load $t$ before it is let in, and how full it gets:

$$ a(t) = (1 + 2\sigma t)\,\frac{F(t)}{t^2} \qquad \theta(\rho) = \int_0^\rho a(t)\,dt $$

It is exact while $\sigma \le 1$. Where things clump, it is the mean of $\theta(\rho\Lambda)$ over the gamma law of $\Lambda$. Against real parking (in brackets):

| Load | 0.25 | 0.5 | 1 | 2 | 4 | 10 |
|---|---|---|---|---|---|---|
| $\sigma = 0$ | 0.198 (0.202) | 0.326 (0.329) | 0.471 (0.475) | 0.593 (0.597) | 0.669 (0.675) | 0.716 (0.710) |
| $\sigma = 0.5$ | 0.219 (0.219) | 0.383 (0.378) | 0.585 (0.584) | 0.736 (0.734) | 0.783 (0.783) | 0.787 (0.782) |
| $\sigma = 1$ | 0.240 (0.240) | 0.434 (0.434) | 0.665 (0.665) | 0.792 (0.790) | 0.808 (0.809) | 0.809 (0.808) |

So previews alone never fill more than about 0.8 of a window, however many there are, and with open ones among them about 0.9. More of them do not make it fuller. More can only be seen from closer.

## 3. What one will see

`expect` says, from counts alone and before anything is laid out, how many will be there, how many open, and how much changes on the way.

- **Open** ones are parked too: $m = \lfloor 0.72H/h_2 \rfloor$ together, and $0.35H$ to the next, so at most $mH / (mh_2 + 0.35H)$.
- One opens where its neighbours can make way for the $e = (h_2-h_1)/H$ it needs, $1 - \sigma_3\left(\frac{e - p}{4p}\right)$ with $p$ the push of [4](#4-from-how-close-each-is-what), or where it has none: $e^{-n(e - 2p)}$. ($\sigma_3(t) = t^2(3-2t)$, held to 0..1.) This one curve is **fitted**, to rain at $p = 0.1$; the rest is derived.
- **There** are $\theta$ of the length that the open ones leave, over $h_1$.
- **Changes.** Closer by a doubling, what is there thins out by $\ln 2$, and as many come and open as make up for it. So there are $\ln 2\,(n_{\text{there}} + n_{\text{open}})$ of them.
- **At once.** By Little's law, as many are changing at once as change in a doubling, times how long each takes: $\ln 2\,(0.3\,n_{\text{there}} + 0.55\,n_{\text{open}})$.

An eye follows about 4 things that move (Pylyshyn and Storm, 1988). A column has about 1.5 changing at once, so there is room for **three columns** beside each other. That is `columns`.

Over 144 cases (rain, clumps and a cascade; three windows; four sizes of card; four distances) the forecast is off by 0.49 of 4.6 that are there, and by 0.29 of 1.45 that are open. It is worst for cards half as
high as a large window, where it says 7.8 for 9 to 10. For changes it says 4.7 a doubling where 4.4 are counted, and 1.8 at once for 1.6.

## 4. From how close each is what

`ladder` goes from the whole of the axis inwards, a quarter of a doubling at a time. What is there stays, and what is open stays open. As all moves apart there is new room, and it is given out:

1. To what is there, the most important first. It goes up a state when no other is moved more than **push** farther from its place, none ends farther than **far**, it stands within **self** of its own, and no more than **open** of the window is open about it. What is higher than **tall** opens only when it is asked for.
2. Then others come, the most important first, each where there is room within **near** of its place *as things are now*.

| | of the window | |
|---|---|---|
| push | 0.10 | the one that matters most for the calm of it: see [7](#7-how-restless-it-is) |
| self | 0.20 | |
| far | 0.24 | |
| near | 0.14 | |
| open | 0.72 | |
| free | never | with 0.05: where more than `open` is taken, one no higher than that opens all the same, if it is within so much of its own place and moves nothing farther |
| tall | 0.86 | |

Only what is within 2.5 windows of the middle is worked out. Going along by up to a window changes the state of nothing in sight.

**Where more is fetched on the way in**, give each thing `since`: from how close it is asked for at all (the closeness of the first level of tiles that tells of it). It then comes no sooner. So what one sees
depends on the closeness and on nothing else. Without it, it depends on what happens to be known: in Unscroll one zoomed in by half a doubling and out again and found 9 of 17 things where they had been. With it, 17 of 17.

`nextChange` is the nearest distance, in or out, at which something in sight changes. When it gives null there is nothing to come closer to, and the zoom ends there. A step of the zoom that
would change nothing goes on to it.

## 5. Between two states

A state takes 0.3 of a doubling to come and 0.55 to give way to the next, by $x$ and not by time. First there is room (to 0.6 of the way), then the next is laid over the one before (from 0.6). The two always make 1 together: with a dip between them a
thing would blink. At rest a renderer goes to the nearer of the two, so nothing stands half open.

## 6. Where each stands

As near as can be to its place, in the order of the axis, none upon another:

$$ \min_y \sum_i w_i\,(y_i - a_i)^2 \quad\text{with}\quad y_{i+1} \ge y_i + h_i $$

With $u_i = y_i - \sum_{j<i} h_j$ it is isotonic regression, done in one pass: a thing that would lie on the one before is joined to it, and the two move as one from their common mean. $w = e^{\text{worth}/9}$: the
most important hardly move. The answer goes smoothly with every $a$, $h$ and $w$, so nothing jumps.

## 7. How restless it is

When one zooms, everything goes outwards. That is the zoom and nobody minds it. What unsettles is what goes **to and fro**: pushed away by one that opens, and back when there is room again. For each thing, with $y$ its place in every frame:

$$ \text{to and fro} = \sum_t |y_{t+1} - y_t| - |y_{\text{end}} - y_{\text{start}}| $$

`unrest` measures this for any recorded zoom, with the changes for each doubling and how many change at once. In a window of 768 over three doublings:

| Cards of | push 0.36, far 0.36 | push 0.10, far 0.24 |
|---|---|---|
| 200 | 7%, 13 a thing | 5%, 9 a thing |
| 330 | 11%, 20 a thing | 5%, 8 a thing |

## Who uses it

Unscroll, a timeline of everything: its events are put to `ladder`, stood by `stand`, and + and − go by `nextChange`. In 12 views of real history, 36 columns, with cards from 240 to 650 high in a window of 768:

- `expect` said 6.3 there where 5.3 were, and 1.4 open where 1.2 were. For one column it is off by 1.8 and 1.1: it says how it goes by and large and not what one column will hold. Give it as `large` the mean of the lower third of the heights, because the short ones open first. With the mean of all it says 7.0 and 0.2.
- Zooming over some three doublings, 2 to 13% of the way things go is to and fro, 2 to 21 px a thing. A layout that moved each to the middle of its neighbours, whatever their importance, had 53 to 67%.

The map of files does not use it. It nests, and has [its own thresholds](ZUI-MATH.md#8-what-to-draw-and-what-to-ask-for). Nor does the time page here yet, which gathers events in boxes.
