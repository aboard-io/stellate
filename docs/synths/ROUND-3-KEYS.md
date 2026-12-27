# Round 3: the faces of the ten keyboards

What the two readers found on them ([synths-a.md](../round-3/synths-a.md), [synths-b.md](../round-3/synths-b.md)), looked at in the
code and in a picture. The pictures here are new: `<name>-desk.jpg` at 1440 wide, `<name>-phone.jpg` at 390, a long panel in columns.

## Mended

**All ten**
- Escape or a second finger takes back what a hand has pulled in a drawing. Only the knobs did that before.
- Two handles never lie on each other, and none leaves the drawing: tried with the hard settings and 14 drawn ones of each.
- The panel does not say the instrument's name; the programs stand there.

**One by one**
- **Snapper**: the drawn jaws, the jaws as heard, the curve and the figures are on one scale. HIGH-PASS and LOW-PASS are always there.
- **Basement**: the cellar and the roof are inside the drawing. A pull of the pulse's width opens the pulse if it is shut. EXT is with the
  oscillator. The circuit is as it was.
- **Cricket**: the two scrapers can be told apart on one row. KEYS is with the filter.
- **Tandem**: ENVELOPE 1 and 2, and LOUDNESS BY 1 or 2, for "plainer one" and "loud by". The road's handle hangs under the bicycle, off its
  wheel. A strap shows SYNC. Each rider has their note over them.
- **Taproot**: the roots end above the foot of the drawing. The rings' handles are inside the rings. The rows a ring turns are two keys.
- **Triphammer**: water, wheel and bars do not overlap on a phone. The bars fill the desk's drawing.
- **Chandelier**: the middle candle stands on a step, and a lean goes as far as the hand does. One slider for how far the filter follows the
  keys. What VOICE and WHEEL bend are keys under each candle's number. Print is 12 px or more.
- **Promenade**: each walker has a way of their own. The handle of the stride is where the walk ends. "Apart" is written.
- **Turnstile**: no oscillator is drawn outside. The gate goes with the hand.
- **Vespers**: the shutters can be seen in the dark. A hand on a shutter, or a vowel, takes them out of the CHANT, or it would not be heard.

## Not so

- Snapper's jaw past the edge: it is clipped by the drawing (`.sc-scene`, `overflow: hidden`), so nobody sees it.
- Turnstile's stems at the "wrong" key: they show what sounds, the key and the oscillator's own tuning.
- Tandem's chain pulled by hand: it is chosen with the three rings. The note that said so was old.

## Left

- **Tandem's second key, for the engine.** With TWO KEYS on and two keys held, by hand or in its own pattern, the unit says one pitch for both
  riders in the page (`low` and `high` alike). `overKey` in Synth.cpp should tell them apart. Nobody has listened.
- Chandelier's slider has four places, for `key_third` and `key_two`. One even input in the unit would make it smooth.
- The page's head, the rack's button and the track's list still say the name (`ui/rack-studio.js`).
- While a finger holds a key on a phone, `S88Hold.over` refuses a second one on a handle.
- The pitch and modulation wheels are not taken back by a second finger: they are played beside the other hand.

## Tests

`tests/browser/classics-grips.mjs` (new), and more in `classics-hands.mjs` and `monos.mjs`. Not covered by a test of its own: the moved knobs
and names, Triphammer's water, Tandem's strap, the light of the shutters.
