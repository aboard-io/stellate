# Ten keyboards' faces, by two readers

The drawings are being replaced (docs/DISPLAYS.md); what is said of hands, layout and print stands.

## First reader

# Stellate 88 — review before showing the owner

**I would hold back all eleven.** The faces have improved considerably. Several of the remaining faults, however, are things a musician will discover in the first minute of playing. The piano has a substantially better damper model, but the claim that its action now follows a concert grand goes considerably further than the implementation.

The three things I would fix first are:

1. **A finger can tap a control and get nothing, or finish a drag with the wrong setting.** Both are reproducible in the supplied keyboard code.
2. **The piano can release a key which another finger is still holding.** Its repetition and sostenuto mechanisms also admit physically impossible playing.
3. **Several drawings promise a different musical operation from the one performed.** Turnstile is the clearest example.

I inspected all 23 pictures, the two earlier reviews, both makers' answers and the supplied source. I exercised the actual JavaScript handlers with small, in-memory substitutes for their missing surroundings. I changed nothing.

There are limits to the evidence. The folder lacks `CLAUDE.md`, the complete application, the ten synthesizer engines, several piano dependencies and the cited tests and recordings. I could inspect the implementation and reproduce particular input failures, but could neither build the complete instrument nor listen to it. I distinguish those limits below.

**MENDED** means the supplied evidence supports the repair. **PARTLY** means a material part survives. **NOT** means the old fault remains or the promised operation is absent.

All file references below are relative to the supplied folder.

# A. The ten keyboard faces

## 1. The shared findings

These correspond to B1–B9 in `docs/synths-a.md:196–208` and `docs/synths-b.md:43–61`.

| Earlier finding | Verdict | What the owner will encounter |
|---|---|---|
| B1. Phone reflow | **MENDED** | All ten have genuine narrow layouts. All ten principal drawings survive. No desk-width face disappears off the right of the phone. |
| B2. Print and finger targets | **PARTLY** | The ordinary control layout now generally provides the requested dimensions. Small custom legends, competing touch areas and narrow musical keys remain. |
| B3. Contents outside the case | **PARTLY** | Most named overruns have been repaired. There are still cut-off hit regions, decorative overruns and collisions at extreme settings. |
| B4. Blue belongs to the hand | **MENDED** for the old colour complaints, **PARTLY** as an explanation of movement | The misleading blue scenery is gone. Several blue controls still give no clue which way to move, or which of two musical quantities they change. |
| B5. Repeated names and wasted space | **PARTLY** | The case inscription has gone. The page title, instrument selector and track selector still repeat the name on every desk picture. The new phone captures omit that toolbar, so they cannot establish that its wrapping is fixed. |
| B6. Sentences on the instrument | **MENDED** | The faces use short legends. The old permanent instructions have gone. |
| B7. The drawing is how one plays | **PARTLY** | There are substantial improvements to Promenade, Tandem and Vespers. Turnstile still retunes oscillators. Several gestures can give the wrong answer or no answer. |
| B8. Resemblance to existing instruments | **PARTLY** | No maker names or logos. Chandelier has lost a particularly recognisable pair of switches. Its overall arrangement and Turnstile's waveform selector remain close to the earlier references. |
| B9. Keep the strongest ideas | **MENDED** | Taproot and Snapper retain their useful musical drawings. Both merit another pass on the relationship between the drawing and the hand. |

### What is apparent before touching anything

- **The programme display is still poor on all ten.** The dark red `11` on the desk is very dim. On the phone a small, isolated `11` sits between two substantial arrows. There is little indication of what the figure represents.
- **The phone pictures are successive columns of one long panel.** A word or control crossing the bottom of one column and continuing at the top of the next is a join in the evidence. I have not counted that as a product defect. The distance between related controls on those long panels is nevertheless real.
- **The shared layout's sizes are intentions, not guarantees.** `looks/classic-lay.js:16–40,70–90` uses 36 and 44 for the two formats and puts ordinary control legends around the 14-pixel type target. Custom drawings and labels have their own dimensions.
- **The visible keyboard is an exception.** Desk white keys are about 22 pixels wide and black keys about 13. The drawings of the wheels have larger invisible targets on the phone. The phone pictures supplied here do not include the common playing keyboard, so I cannot certify its targets or whether it covers controls while scrolling. `looks/classic-panel.css:41–49,205–208`.
- The old blue cyclist, blinds, water and Taproot heading are gone. The ordinary physical knobs and switches retain their material colours. Within the drawings, the common blue now has a much more consistent meaning. `looks/classic-panel.css:210–232`.

## 2. The hand — faults shared by several instruments

These are more urgent than most of the remaining drawing faults.

### 1. A quick phone tap can do nothing — **NOT**

**Reproduced.**

On a scrollable panel, `looks/hold.js:94–159` waits for either a deliberate hold of approximately 220 ms or movement in a direction that cannot scroll the surrounding panel.

There is a separate callback for a finger that simply taps and leaves. `looks/scene.js:71–77` does not supply that callback. Its button operation runs only at the end of a successfully established hold.

I exercised Taproot's row button through those handlers.

| Gesture | Commands issued |
|---|---:|
| Quick tap, no scrollable ancestor | 1 |
| Same quick tap, vertically scrollable ancestor | 0 |

This affects the scene-based presses, including:

- Taproot's new row-routing switches.
- Basement's sub-octave switch.
- Tandem's three gear choices.
- Triphammer's cam presses.

There is a second trap. After a hold is acquired, three pixels of motion can turn a press into a drag and suppress the press even on a button with no drag operation.

**The owner will think the switch is unreliable.** A 44-pixel target does not remedy this.

### 2. A drag can leave the wrong value — **NOT**

**Reproduced using Chandelier's actual slider.**

`looks/classic-hands.js:22–31,39–44` compares each proposed write with the values read on the preceding display update. It does not update that comparison copy immediately after writing.

Take Chandelier's new four-position filter-tracking slider. The two underlying switches represent thirds.

| Action before the next redraw | Intended switches | Switches actually written |
|---|---|---|
| Start at zero | 0, 0 | 0, 0 |
| Move to one-third | 1, 0 | 1, 0 |
| Continue to two-thirds | 0, 1 | **1, 1** |

The second command omits the instruction to clear the first switch, because the display copy still says it is clear. The musician asks for two-thirds and can get full tracking.

`looks/chandelier.js:37–40`.

The same mechanism affects a quick excursion and return on Vespers, Promenade and Turnstile. Returning to the original position before the next display update can leave the intermediate value behind.

Both drag implementations also finish without applying the final pointer-up coordinates. A fast last movement may be lost.

### 3. Holding a note prevents adjusting the sound — **NOT**

A musician naturally holds a key with one finger and adjusts the instrument with another.

`looks/hold.js:66–75,119–139` treats the second touch as cancellation and disallows a new non-primary touch taking a control. There is no distinction between a second finger on a playing key and a second finger intended to cancel an edit.

The maker acknowledges this in `docs/ROUND-3-KEYS.md`.

This is particularly serious on a phone, where there may be no other means of holding the note while finding a sound.

### 4. Escape and a second finger do not reliably restore the drawing — **PARTLY**

There is a real repair here. `looks/hold.js:19–44,55–91` handles Escape, blur, pointer cancellation and a second touch. It abandons pending holds, invokes the song's cancellation operation where available and stops the audition.

But `looks/scene.js:25–35,61–76,85–87` has a second copy of the parameter values. It changes that copy optimistically while dragging. Its refresh refuses to reread a rack whose object identity is unchanged.

I exercised Basement's pulse-width drag, including its automatic opening of the pulse. With cancellation restoring the original rack object, the song values returned to their starting positions while the drawing retained the edited ones. This happened with both Escape and a second touch. Restoring a newly constructed rack object avoided it.

The full application's undo and remount code is absent. I cannot establish which route it takes in every case. **The scene's own rollback is demonstrably insufficient.**

Other weaknesses:

- The collision offsets live in the scene definition and are not necessarily recomputed when the hand lets go. A displaced handle can continue to stand apart from its true position. `looks/scene.js:47–53,69–76`, `looks/classic-lay.js:72,97–99`.
- The common hold has no explicit recovery for lost pointer capture or page hiding. Blur and pointer cancellation cover many ordinary interruptions. I cannot prove that every interruption leaves the instrument stuck.
- The pitch and modulation wheels take a separate route. Pitch springs back on several interruption paths. Modulation can retain its edit. Escape and a second finger do not provide the promised common undo. `looks/classic-panel.js:78–91,156–189`.

### 5. Handles can be apart but still compete for the same finger — **PARTLY**

`looks/scene.js:47–53` separates centres. The actual touch areas are rectangles.

For example, Snapper can separate two centres to 46 pixels while giving each a 68-pixel-wide touch area. There is then a **22-pixel strip claimed by both controls** at equal height. Drawing order decides which one wins.

The maker's claim that two handles never lie on one another does not settle this problem.

### 6. Moving the wrong way can change the sound — **PARTLY**

The common hands code starts an edit after sufficient movement in either direction. Its additional writes can run even when the movement produces no useful change on the intended axis.

A sideways movement on a Vespers cord can cancel CHANT. A vertical movement on a Turnstile oscillator can bring a muted oscillator into the mix.

`looks/classic-hands.js:39–44`, `looks/vespers.js:17–19`, `looks/turnstile.js:25–27`.

Arrow-key operation also bypasses the scene's custom position-to-value conversion and additional writes. Basement's silent width control is consequently still available by keyboard, and Taproot's left-facing roots do not follow the same movement rule as the pointer. `looks/scene.js:78–82`.

---

## 3. Each face, desk and phone

Ordered by the severity of the remaining musical or visual misunderstanding.

The picture names in each heading refer to both files in `pictures/`.

### Turnstile — `turnstile-desk.jpg` and `turnstile-phone.jpg`

**The first impression is that I can give an oscillator a key. I cannot.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Oscillators leave the drawing or coincide | **MENDED** | The grouping, forward and backward passes keep the numbered handles inside. The phone alternates their heights. `looks/turnstile.js:29–38`. |
| Gate fails to follow the hand | **MENDED** | The horizontal drag and drawing now use the same logarithmic span. `:20–26,44–46`. |
| Dragging assigns an oscillator to a note | **NOT** | Movement is relative, rounded to semitones, limited to ±30 and written to oscillator octave and frequency. It can also raise the level. `:21–27`. |
| Lit keys and oscillator stems disagree | **PARTLY** | There is a defensible distinction between incoming and sounding pitch. The drawing gives no indication of it, and the lit keys are inferred from assigned notes and mix levels. `:39–50`. |
| Six-position reference waveform selector | **NOT** | The same six choices remain. `:8,57–61`. |

**Desk.** Four numbered handles appear to belong to two tiny keys. The coloured curves disappear into a gap between the gate leaves. The blue gate handle stands on the right-hand piece of the gate. The space to either side of this central cluster is largely unused.

**Phone.** Staggering saves the numbers from direct superposition. The crossed lines and very small key divisions make it harder to follow a particular oscillator. One semitone is only about 7.4 pixels of finger movement. A displaced number is an especially poor starting point for a relative tuning drag.

There is a further boundary problem. The stem endpoint is drawn at a clamped pitch. A sounding pitch beyond the displayed scale can therefore appear to be the end key.

The old assignment complaint in `docs/synths-a.md:435` stands. The correction claimed in the other review concerns the existence of movement.

### Tandem — `tandem-desk.jpg` and `tandem-phone.jpg`

**The two riders still cannot be trusted to tell me who has which note.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Confusing envelope and loudness labels | **MENDED** | ENVELOPE 1, ENVELOPE 2 and LOUDNESS BY 1/2 are clear. `looks/tandem.js:35–40`. |
| Road grip over front wheel | **MENDED** | It hangs below the bicycle, including at the low phone position. `:8–15,20–29`. |
| No visible sync indication | **MENDED** | A strap is drawn when locked. `:20–26`. |
| Pullable chain | **NOT** | The rings select a circuit. The chain has no independent grip or handler. `:26–29`. |
| Which rider took which note | **PARTLY** | The drawing can display separate reported pitches while sounding. The maker reports receiving the same pitch twice. The missing engine prevents an independent confirmation of that fault. `:20–26`. |

**Desk.** The lettering is much easier to understand. The bicycle and road read immediately, although the bicycle sits above the flat portion and has little geometric connection to the actual slope. There is a large expanse of unused sky. The three gear pictures look more informative than the filter response actually drawn.

**Phone.** The road control is clear of the wheel. At the highest saddle setting, a rider's note is very close to the bottom of the gear selectors. The mixer and its switches form a particularly busy group.

The saddle handles alter tuning offsets. They do not independently put notes under riders. The road calculation also treats two of the three circuit choices alike, although the selected gear changes. `looks/tandem.js:8–15`.

### Chandelier — `chandelier-desk.jpg` and `chandelier-phone.jpg`

**The most conspicuous unfinished face.** The beautiful part of the drawing is almost hidden by its controls.

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Neighbouring flames and handles collide | **PARTLY** | Stepping the middle candle and limiting lean improve things substantially. On the desk neighbouring outside candles can still approach to about 37 pixels between centres with larger touch areas. `looks/chandelier.js:14–26`. |
| Lean does not follow the hand | **MENDED** | Position and inverse now agree over the intended travel. `:14–26,33–36`. |
| 1/3 and 2/3 tracking switches | **PARTLY** | A single four-position control replaces them. Its rapid-drag failure is reproduced above. `:37–40`. |
| Unclear modulation destinations | **MENDED** structurally | The grid puts the destination switches under oscillator numbers. `:60–83`. |
| Desk print and phone congestion | **PARTLY** | Ordinary print improves. Some custom labels still use 9 capital pixels, roughly 12.4-pixel type by the layout's own conversion. Eight phone envelope sliders remain abreast. |
| Eighteen blue beads at rest | **NOT** | Both pictures still show eighteen unlit controls on pale sticks, plus three vertical controls. |
| Resemblance | **PARTLY** | The old pair of tracking switches is gone. The three oscillator banks, ladder, paired contours, WHOLE, TO ZERO and modulation relationships remain recognisable. |

**Desk.** The middle candle is easier to distinguish from its neighbours. A leaned cluster can still look like crossed brasswork with a collection of blue buttons. The small routing print and narrow spaces between faders are the most tiring parts.

**Phone.** The candle drawing itself fits. The instrument then takes almost three screens' worth of columns to reach all its controls. The candles, their tuning, and their level controls are a long way apart. FILTER and LOUDNESS are packed together at the minimum nominal width. The intermittent empty positions in the VOICE grid can look like missing switches until one understands oscillator 3's role.

The first repair I would make here is the faulty tracking drag. The next is reducing how much blue is required to explain one candle.

### Snapper — `snapper-desk.jpg` and `snapper-phone.jpg`

**The picture makes a fine filter. Unfortunately a straight upward pull can also retune it.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Labels disappear | **MENDED** | Both permanent filter names are present. `looks/snapper.js:25–28`. |
| Curve and ruler use different widths | **MENDED** | Both now use the inset logarithmic mapping. `:14–27`. |
| Live filter positions use a different scale | **MENDED** for the stated engine convention | The conversion is explicitly `9.97 / log2(800)`. `:7–9,29`. |
| Six-pixel background overrun | **MENDED visually** | The path still extends behind the edge. It is clipped and does not spoil either picture. `:18–22`. |
| The two jaws remain unambiguous when they meet | **PARTLY** | Opaque crossing shapes and overlapping hit areas remain. `:28–34`. |

**Desk.** Very large flat jaw surfaces, a useful but shallow curve, and a considerable gap below part of the oscillator group. When the jaws cross, the later opaque jaw can hide the earlier teeth and frequency grid. Both gestures use identical four-way arrows.

**Phone.** The lettering survives. There is no visible scale for the vertical quantity, resonance. The changing size of the teeth makes the horizontal meaning particularly difficult to judge.

**New functional fault.** In `looks/snapper.js:31–34`, the inverse calculation for cutoff includes the new tooth length. A purely vertical change from minimum to maximum resonance on the phone consequently moves the calculated cutoff by

\[
\frac{14}{380-2(68)}\log_2(800)\approx0.55\text{ octaves}.
\]

That is approximately **a 47% frequency increase** on one jaw, or the corresponding decrease on the other, away from the ends. This is large enough to hear immediately.

The curve also represents the saved cutoff positions while the pale live outlines can move elsewhere. That distinction needs to be visible to the musician.

### Taproot — `taproot-desk.jpg` and `taproot-phone.jpg`

**The old geometric faults are mostly repaired. The new switches ought to be the easiest thing to play and are among the least dependable.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Lowest roots and live halos cut off | **MENDED** | Desk extreme is 368 + 22 = 390. Phone extreme is 240 + 22 = 262, just above the lower section. `looks/taproot.js:9–15,21`. |
| Ring handles hit neighbours | **MENDED** | The handles run at radius 22, inside the rings. `:12,25–26`. |
| Routing chips look independent but cycle a common choice | **PARTLY** | Each now toggles its own bit. Ordinary quick touch activation can fail. `:27–28`, `looks/scene.js:71–77`. |
| Phone touch size throughout | **PARTLY** | At the lowest step position, the centre reaches 530 in a 546-pixel scene. A 22-pixel half-target reaches 552. `:10,29,43`. |

**Desk.** The trees, fractions and rotating logs remain one of the clearest ideas in the set. The unused lower soil contrasts with the much busier row and ring area. The fraction tells me what division I have, but gives no indication that pulling sideways also changes the level.

**Phone.** Four ring numbers, the small turning arrows, eight adjacent switches, two row labels and eight slider heads occupy a short stretch. The routing switches are only just large enough once their invisible areas are included. The lowest slider loses part of that area at the boundary.

The blue fractions particularly need to disclose both their directions of movement. Right now an owner can use this instrument for some time without finding the individual root levels.

### Promenade — `promenade-desk.jpg` and `promenade-phone.jpg`

**The wrong end of the stride ruler is repaired. The walkers can still walk through one another.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Stride handle 42 pixels beyond its real value | **MENDED** | It is placed at `late + stride`, with the matching inverse. `looks/promenade.js:22–31`. |
| APART unlabelled | **MENDED** | Both pictures show the legend. `:10–17`. |
| LFO label collisions | **MENDED** | The shorter labels fit the new layout. `:47`. |
| Walkers merge | **PARTLY** | Separate rows work at the supplied setting. Small APART, three companions, zero stride and large figures still permit substantial overlap. `:10–17,25–31`. |
| Wasted desk drawing | **NOT** | The supplied desk picture still concentrates almost everything interesting near the left. |

**Desk.** At the pictured setting, two companions are readily distinguishable. Most of the promenade is empty. The three blue handles are scattered around a thin ruler, with only APART identified. The upper and lower horizontal handles do not explain which is delay and which is variation.

**Phone.** The nonlinear ruler is a sensible use of the width. The cluster around the small millisecond values is busy, with the vertical measuring line, numbers, feet and handles close together.

At minimum separation, neighbouring lanes can be only 20 or 30 pixels apart while the people can be roughly 49 or 69 pixels tall. The middle companion also occupies the principal walker's lane. Pitch annotations can collide as well.

A further small discrepancy remains. The dotted walk includes `fidget` in its extent. The solid stride measure excludes it. That is musically reasonable, but the two measures can appear to contradict one another.

### Cricket — `cricket-desk.jpg` and `cricket-phone.jpg`

**The battery still explains the sound well. The scrapers are much less clear.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Two scraper handles coincide | **MENDED** for the handles | The second moves aside when they occupy the same row. `looks/cricket.js:8–20`. |
| PULSE grouped with wrong controls | **MENDED** | Now with the counters. `:26–29`. |
| KEYS grouped with counters | **MENDED** | Now with the filter. `:26–29`. |
| The scraper drawing identifies the chosen setting | **PARTLY** | The tips remain at the real positions while handles move aside. Coincident tips and ambiguous row relationships survive. `:12–20`. |

**Desk.** The battery is immediately comprehensible. The scraper heads and their pointers are less successful. The handle can sit beside one footage marking while the pointed end reaches the next. The mode and pulse switches look rather isolated from some of the controls they affect.

**Phone.** The small 2-foot marking and the right-hand end of the scale are cramped. At the rightmost setting the first scraper and the battery have approximately 45 pixels between centres against half-targets of about 22 and 26. Their touch regions can compete.

There is no useful level graduation beside the pitch rows. Once the tips coincide, the user has to follow the coloured lines back to their respective controls.

### Basement — `basement-desk.jpg` and `basement-phone.jpg`

**The principal repairs are genuine. The little sequencer remains the weak part.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Deep cellar and sub switch below desk edge | **MENDED** | The cellar now ends within the 300-pixel drawing and the tab fits. `looks/basement.js:8–11,18–26`. |
| Phone roof outside the case | **MENDED** | Its extreme is now 378 in 380. `:8–11,18–20`. |
| Width pull does nothing when pulse is closed | **PARTLY** | A pointer pull opens the pulse to 0.7 at very low level. The keyboard route misses that operation. `:23–26`, `looks/scene.js:78–82`. |
| EXT belongs with oscillator | **MENDED** | It has moved. `:35,39–40`. |
| Sixteen tiny steps across a phone | **MENDED** | Two rows of eight and separate editing modes are retained. |
| Small pitch lettering | **PARTLY** | Still visibly small on the desk. The referenced `classic-line.js` is absent, so its final dimensions cannot be certified here. |

**Desk.** The building now fits its frame. The very small pitch information, empty-looking inactive steps and unmarked sub-octave area take longer to interpret than the house itself. The width grip has little visible travel.

**Phone.** The new sequence arrangement is a considerable improvement. Having to change what the step controls edit still makes it possible to lose one's place. The small switch in the cellar is particularly exposed to the quick-tap failure.

The earlier low-note limitation remains in the supplied layout. There is no evidence here of the earlier circuit changes being addressed.

### Triphammer — `triphammer-desk.jpg` and `triphammer-phone.jpg`

**Much better geometry. The owner still encounters a great black space and a crowded row of working parts.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Highest hammer enters the phone trough | **MENDED** | At +24 the limiting height is about 266, below the trough boundary at 262. `looks/triphammer.js:9–20`. |
| Anvil, bars and water fill outside drawing | **MENDED** for the working parts | The revised positions and dimensions fit. `:9–20,30–36`. |
| Phone wave wider than its box | **PARTLY** | The decorative wave is still constructed across 400 pixels in a 380-pixel scene. The excess is clipped. `:9–20`. |
| SYNC separated from oscillator | **MENDED** | Now grouped with oscillator two. `:30–36`. |
| Empty upper-right desk area | **PARTLY** | The bars fill more width. The black area above them is still conspicuous at the illustrated settings. |

**Desk.** The dark unoccupied area remains substantial, even allowing for the necessary hammer travel. The water line continues into the adjoining gap. The actual bars are easier to follow.

**Phone.** Four adjacent caps nearly fill the available spacing, around 42 pixels of visible head in 45 pixels of pitch. The radial cam grips remain prominent even when their particular cam is doing nothing.

The old pitch and cam-timing complaints require the absent synthesizer engine. Nothing in the repositioned drawing proves those repaired.

### Vespers — `vespers-desk.jpg` and `vespers-phone.jpg`

**The shutters are more visible. There is still a setting at which the hand can move them and have little or no say in the sound.**

| Earlier finding | Verdict | Evidence |
|---|---|---|
| Ten shutters do not fit | **MENDED** | One row of ten and two rows of five respectively. `looks/vespers.js:11–16,39–44`. |
| Shutters disappear in the dark | **PARTLY** | The thicker, lighter closed slats help. Narrow open slats against very dark frames remain difficult to read. `:15–21`, both pictures. |
| First pull or vowel inaudible with shutter mix shut | **MENDED** for that cause | It opens `through` to 0.8 when shut and clears CHANT. `:17–24`. |
| Full CHANT overrides manual setting | **MENDED** for a deliberate pull or vowel | The additional write removes CHANT. `:17–24`. |
| Full microphone override | **NOT** at face level | Neither operation changes `speak`. The earlier engine finding therefore has no corresponding repair here. `:17–24,33–35`. |

**Desk.** Some windows, particularly the narrow dark bands, still read as recesses. The cord indicates the stored position while the slats can show a changing live value. That difference is useful once understood and obscure beforehand. There is also a MIC lamp, a MIC knob, and repeated CHANT lettering.

**Phone.** Two rows make the frequencies legible and all ten cords accessible. The narrow space between the upper legends and the next row of arches is busy. I would use the available contrast to distinguish the actual opening more plainly.

When the live information disappears, `looks/vespers.js:26–27` redraws the stored shutter positions but does not reset the microphone lamp. It can continue to report an obsolete state.

---

## 4. Earlier circuit and resemblance findings still outstanding

The earlier reviews discuss the engines as well as the faces. The following is what can be established from the new panels against `docs/synths-a.md:342–357` and `docs/synths-b.md:76–79,141–145`.

| Instrument | Still absent or unresolved on the supplied face |
|---|---|
| Snapper | **NOT** — integrated pitch/gate following and the proposed patch connections. |
| Basement | **NOT** — the proposed arpeggiator and combined performance lever. |
| Cricket | **NOT** — independent first-envelope release, separate sync and the proposed touch playing surface. |
| Tandem | **NOT** — independently accessible oscillator width and modulation arrangements. |
| Taproot | **NOT** — independent access to each root from the modulation rows. TREE, ROOTS and BOTH remain grouped choices. |
| Triphammer | **PARTLY** — the reorganised controls are present, additional decay and noise routing remain absent. |
| Chandelier | **PARTLY** — modulation layout improved, proposed performance routing and arpeggiator still absent. |
| Promenade | **NOT** — no panel phaser, chord memory or arpeggiator. |
| Turnstile | **PARTLY** — no complete four-way cross-modulation arrangement or separate stereo chorus. |
| Vespers | **PARTLY** — shared ensemble controls remain, individual section switching and pitch sweep absent. |

I would not make all these additions a condition of showing the instruments. The owner wants few words and playable instruments. The more important distinction is between an omitted facility and a visible control that promises something it cannot do.

The earlier audio findings, including Tandem's two pitches, Turnstile's assignment state, Taproot's division behaviour, Triphammer's missed-cam tuning and Vespers' octave behaviour, cannot be independently closed from this folder.



## Second reader

### A. Ten Keyboards' Faces

*(Note: this folder includes the ten faces in `looks/` and `pictures/`, without the ten `Unit*.cpp` synth engines or `ui/rack-studio.js`. Engine-only findings from [docs/synths-a.md] and [docs/synths-b.md] that were not part of [docs/ROUND-3-KEYS.md] remain unverified in C++ here and are noted where they affect what the face promises.)*

#### 1. Point-by-Point Audit of Prior Findings and Maker Claims

**Shared across all ten**
- **Escape or a second finger cancels a drawing drag** ([docs/ROUND-3-KEYS.md:8-9]): **PARTLY.** Both [looks/scene.js:76-80] and [looks/classic-hands.js:35-43] now wrap grips in `S88Hold.over` + `S88Hold.start`, **but** cancelling on all six `S88Scene` instruments leaves the drawing visually and locally frozen at the cancelled drag position ([looks/scene.js:31], [looks/scene.js:79], [looks/scene.js:88]); wheels ignore `Escape` and cannot be grabbed by a second hand while holding a key ([looks/classic-panel.js:115-124], [looks/hold.js:122-132]). Full trace in **A.3**.
- **Two handles never lie on each other, and none leaves the drawing** ([docs/ROUND-3-KEYS.md:10], [docs/synths-a.md:88-100]): **PARTLY.**
  - On **Snapper** and **Cricket**, `settle()` fails to clear `aside` when the shifted second grip is grabbed (`if (!of.includes(held)) aside.delete(one.id)` in [looks/scene.js:55]), and `stand()` adds `shift(g)` *after* clamping to `[E, W - E]` ([looks/scene.js:53-54]), pushing the handle center up to **31 px past the right border** (`W - 15 + 46 = W + 31`) during a drag.
  - On **Chandelier** phone ([looks/chandelier.js:15], [looks/chandelier.js:49]), lowering an upper arm (`arm1 = -24` st -> `drop` bead at `y = 192.8`) and raising the arm below it (`arm3 = +24` st -> stepped middle candle `lean` bead at `y = 207.2`) brings two blue beads to **14.4 px apart** (visibly colliding; `0 px` at `±30` st). On **Chandelier** desk (`draw` height `212`, `low = 152`, `DROP = 2.1`, [looks/chandelier.js:15], [looks/chandelier.js:78]), pulling any arm below `-11` st (`y = 226.4` at `-24` st) drives its blue `drop` bead **outside the bottom of the drawing**; horizontally on desk, outer candles leaned `±50c` reach **37.2 px** center-to-center, overlapping their 46 px hit circles ([looks/classic-hands.js:59]).
  - On **Triphammer** phone ([looks/triphammer.js:8], [looks/triphammer.js:17]), adjacent cams at `force = 0` (`r = 60`, `45°` apart) have `44×44` axis-aligned hit rects that overlap (`Δx = 42.4 < 44`, `Δy = 17.6 < 44`).
- **Repeated instrument names & program bar** ([docs/ROUND-3-KEYS.md:11], [docs/ROUND-3-KEYS.md:38], [docs/synths-a.md:343-348]): **PARTLY (with new regression).** The case inscription is gone, **but** every `*-desk.jpg` header still repeats the name **3 times** (`Name`, `Name ▼`, `Track 10 Name ▼`), and `ownName()` ([looks/classic-panel.js:140], [looks/classic-panel.js:143]) strips `t === n` to `""`, leaving **all ten `*-phone.jpg` program bars saying only `11` with no patch name**. (The new phone renders also crop out the `rack-studio.js` toolbar and bottom phone keyboard, leaving the wrapped phone `More ▼` header unmended per [docs/ROUND-3-KEYS.md:38].)
- **Phone reflow (`B1`), no sentences (`B6`), and blue-only-for-movable (`B4`)** ([docs/synths-a.md:221-226]): **MENDED** across all ten (`looks/*.js`, `pictures/*-desk.jpg`, `pictures/*-phone.jpg`).
- **Print size (`≥ 14 px` control names, `≥ 12 px` legends) & touch targets (`44 px` phone, `36 px` desk) (`B2`)** ([docs/synths-a.md:322-333]): **PARTLY.** [looks/classic-lay.js:17] raised default `type` to `10.2` (~14.1 px), fixing main panel labels, **but** Chandelier's desk `PITCH / WIDTH / FILTER / VOICE / WHEEL` matrix still hardcodes `type = 9` (~12.4 px, [looks/chandelier.js:24], [looks/chandelier.js:80]), Tandem's three filter ring buttons use `8.8` (~12.1 px, [looks/tandem.js:29]), and desk piano keys remain `22 px` / `12.76 px` wide ([looks/classic-panel.css:44-47]).

**One by one**
1. **Snapper** ([looks/snapper.js], [pictures/snapper-desk.jpg], [pictures/snapper-phone.jpg]):
   - *Jaws, response curve, live movement, and Hz ruler on one scale*: **MENDED** ([looks/snapper.js:7], [looks/snapper.js:21], [looks/snapper.js:26-29]).
   - *`HIGH-PASS` / `LOW-PASS` labels disappearing; 6 px jaw background bleed*: **MENDED** ([looks/snapper.js:27], clipped by `.sc-scene` in [looks/classic-panel.css:202]).
2. **Basement** ([looks/basement.js], [pictures/basement-desk.jpg], [pictures/basement-phone.jpg]):
   - *Cellar bottom (`290 <= 300`) and phone roof (`378 <= 380`) inside drawing*: **MENDED** ([looks/basement.js:8], [looks/basement.js:17]).
   - *`EXT` grouped with `OSCILLATOR` instead of `OUT`*: **MENDED** ([looks/basement.js:34]).
   - *Pulse-width grip audible when pulse blind starts shut*: **PARTLY** — pointer drags open `pulse: 0.7` ([looks/basement.js:25]), **but** keyboard arrow keys on `width` bypass `g.to()` ([looks/scene.js:84]), leaving `pulse = 0` silent.
3. **Cricket** ([looks/cricket.js], [pictures/cricket-desk.jpg], [pictures/cricket-phone.jpg]):
   - *`KEYS` moved from `COUNTERS` to `FILTER`*: **MENDED** ([looks/cricket.js:27]).
   - *Two scraper handles independently reachable at every setting*: **PARTLY** — `apart` separates them at rest ([looks/cricket.js:18]), **but** dragging `s2` while shifted triggers the [looks/scene.js:55] stale-shift bug, and on phone at `vol1 = 1` (`x = 299 ± 22`), `s1`'s hit box overlaps the battery tab's hit box (`x = 318..370`, [looks/cricket.js:8], [looks/cricket.js:22]).
4. **Tandem** ([looks/tandem.js], [pictures/tandem-desk.jpg], [pictures/tandem-phone.jpg]):
   - *`ENVELOPE 1/2` & `LOUDNESS BY`; road handle clear of front wheel on phone; gold `SYNC` strap*: **MENDED** ([looks/tandem.js:9], [looks/tandem.js:23], [looks/tandem.js:39-40], [pictures/tandem-phone.jpg]).
   - *Two riders show the two actual sounding notes*: **NOT** — `noteOf(lo)` / `noteOf(hi)` was added ([looks/tandem.js:25]), **but** as [docs/ROUND-3-KEYS.md:35-36] admits, the engine reports the same pitch for both `low` and `high` under `TWO KEYS`, and `noteOf` ignores each rider's own `freq1`/`freq2` saddle offset.
5. **Taproot** ([looks/taproot.js], [pictures/taproot-desk.jpg], [pictures/taproot-phone.jpg]):
   - *Deepest root & halo inside border (`368 + 22 = 390`); ring handles inside logs (`46.9 px` min phone separation); two independent routing keys (`1`, `2`) per ring*: **MENDED** ([looks/taproot.js:9-12], [looks/taproot.js:19-28]). *(Engine `/3` vs `/4` initial divider in `UnitTaproot` unverified here.)*
6. **Triphammer** ([looks/triphammer.js], [pictures/triphammer-desk.jpg], [pictures/triphammer-phone.jpg]):
   - *Phone water, wheel, hammer (`hy >= 266 > 262`), and bars non-overlapping*: **MENDED** ([looks/triphammer.js:8], [looks/triphammer.js:14-16]).
   - *Water wave overrun*: **NOT** — on desk ([looks/triphammer.js:14], [pictures/triphammer-desk.jpg]), the water fill ends at `x = 338` (`x0 - 14`) while the white wave repeats `Math.ceil(352 / 40) * 40 = 360 px`, shooting **22 px out of the water into empty black air** until it hits the anvil; on phone it still draws `400 px` across `380 px`. *(Engine silent-cam pitch drop in `UnitTriphammer` unverified here.)*
7. **Chandelier** ([looks/chandelier.js], [pictures/chandelier-desk.jpg], [pictures/chandelier-phone.jpg]):
   - *Candle separation & bounds*: **PARTLY** (stepped middle candle helps horizontally, **but** vertical phone tiers collide to `14.4 px` and desk `drop` leaves the `212 px` box below `-11` st).
   - *Moog `1/3`+`2/3` switches & trade dress*: **PARTLY** — replaced by one 4-notch `KEYS` slider and candle-column matrix ([looks/chandelier.js:20-25]), while retaining the overall Memorymoog section architecture and `TO ZERO` / `WHOLE`.
   - *Desk print `≥ 14 px`*: **PARTLY** — main controls fixed, modulation matrix still `type = 9` (~12.4 px, [looks/chandelier.js:24]).
8. **Promenade** ([looks/promenade.js], [pictures/promenade-desk.jpg], [pictures/promenade-phone.jpg]):
   - *Separate walker lanes even at `apart = 0`*: **MENDED** (`BASE = 20` / `30`, [looks/promenade.js:10-11], [pictures/promenade-desk.jpg]).
   - *`stride` handle aligned to walk end; `apart` labelled*: **PARTLY** — `stride` now sits at `at(min(FAR, late + stride))` and `"apart"` is printed ([looks/promenade.js:19], [looks/promenade.js:33]), **but** `apart`'s 20 px desk track is completely hidden behind its 26 px bead, `ArrowUp` moves `apart` downward, and the right two-thirds of [pictures/promenade-desk.jpg] remains empty.
9. **Turnstile** ([looks/turnstile.js], [pictures/turnstile-desk.jpg], [pictures/turnstile-phone.jpg]):
   - *Oscillators kept inside phone drawing (`≥ 45.3 px` apart); gate tracks hand*: **MENDED** ([looks/turnstile.js:21], [looks/turnstile.js:27], [looks/turnstile.js:31-37]).
   - *Dragging an oscillator assigns it to that key; 6-stop Moog `TRI/T+S/SAW/SQUARE/WIDE/THIN` selector*: **NOT** ([looks/turnstile.js:8], [looks/turnstile.js:23-30] — drag still only offsets `octave`+`freq` within `±30` st, leaving the outer 12 keys of the 73-key desk ruler unreachable from middle C).
10. **Vespers** ([looks/vespers.js], [pictures/vespers-desk.jpg], [pictures/vespers-phone.jpg]):
    - *Shutters visible in the dark; pulling a cord or pressing a vowel opens `SHUTTERS` and clears `CHANT`*: **MENDED** ([looks/classic-panel.css:278], [looks/vespers.js:20-25]). *(Engine top-octave `4'` pitch clamp in `UnitVespers` unverified here.)*

---

#### 2. What the Owner Will See at Once in the Twenty Pictures (Ordered by Notice)

1. **Every phone program bar says `<   11   >` with no patch name, while every desk header repeats the instrument name 3 times beside a muddy `"88"`-like red LED** — all ten `pictures/*-phone.jpg` and `pictures/*-desk.jpg` ([looks/classic-panel.js:140-144], [looks/classic-panel.css:62-63]). On patch 1 of bank 1 (`title === instrument`), `ownName` erases the entire title, leaving a bare `"11"` in a 360 px bar.
2. **Triphammer has no hammer in its picture, and its white water wave hangs 22 px out in mid-air past the water block** — [pictures/triphammer-desk.jpg], [pictures/triphammer-phone.jpg] ([looks/triphammer.js:14-16]). At rest, `live()` draws nothing, leaving a wheel on the left, 8 bars under a large black void on the right, and no hammer connecting them; at bottom-center of [pictures/triphammer-desk.jpg], the wave line extends past `x = 338` to `360`, colliding into the anvil.
3. **Promenade skewers `"5"` on the phone ruler, leaves two-thirds of the desk drawing empty, hides `apart`'s slider track on desk, and crams 6 knobs onto one phone row** — [pictures/promenade-phone.jpg], [pictures/promenade-desk.jpg] ([looks/promenade.js:10-19], [looks/promenade.js:33], [looks/promenade.js:51]):
   - In [pictures/promenade-phone.jpg], the 5 px brown vertical stem from the `late` bead (`x = 164.6`, `y = 304..356`) cuts straight down through the `"5"` label (`y = 329`), and on desk/phone dragging `late` onto any tick (or `2.5 ms` `"ms behind"` on desk) crosses the ruler text.
   - In [pictures/promenade-desk.jpg], `x = 380..1140` (~760 px) is empty tan sand; on the far left, `apart`'s 20 px track (`y = 148..168`) is completely covered by its 26 px blue bead (`y = 153..179`), looking like an unanchored circle; when `ALONE` is chosen, all three blue walk grips remain active despite zero walkers.
   - In [pictures/promenade-phone.jpg], `THE WALK` squeezes 6 knobs (`60 px` pitch, tick rings ~3 px apart, `APART` and `COMPANY` nearly touching) onto one 360 px row, and `FILTER` squeezes 5 knobs (`CUTOFF RESONANCE ENVELOPE` nearly running together).
4. **Chandelier's 24 blue beads swallow the unlit candles at rest, 8 ADSR faders crowd one phone row, and the `KEYS` slider has unlabelled notches** — [pictures/chandelier-desk.jpg], [pictures/chandelier-phone.jpg] ([looks/chandelier.js:18-21], [looks/chandelier.js:79]). With flames invisible at rest (`opacity: 0`), the 22 px blue beads (`UP = 28`) cover the upper half of every 12 px wax stick like blue lollipops; on [pictures/chandelier-phone.jpg] column 2, `FILTER` and `LOUDNESS` pack 8 faders side by side at the bare `44 px` limit (right below `MIX` with 4 spacious faders); under `LADDER`, the 4-position `KEYS` slider shows 4 brass ticks without `0, 1/3, 2/3, 1`; under candle `3` in `VOICE`, the blank hole where `PITCH`/`WIDTH` are omitted is unexplained.
5. **Turnstile crams 6 knobs onto `THE GATE` on phone, its gate drawing looks like two black planks impaled on red spikes, and its desk mode buttons crowd the mini-keyboard** — [pictures/turnstile-phone.jpg], [pictures/turnstile-desk.jpg] ([looks/turnstile.js:13-14], [looks/turnstile.js:45], [looks/turnstile.js:65]). On phone, `CUTOFF` (`R: 24`) and `PEAK` tick rings are ~1 px apart; at high cutoff (`12–20 kHz`) and low-to-mid peak, the asymmetric blue gate bead lands right over the right post (`x = 282` vs `288` on phone); on desk, `ALL ON ONE / SHARED OUT / IN TURN` sit just 8 px above the mini-keys.
6. **Cricket's lit button colors invert its scraper colors** — [pictures/cricket-desk.jpg], [pictures/cricket-phone.jpg] ([looks/cricket.js:6], [looks/cricket.js:24]). Scraper `1` is rust-orange and Scraper `2` is pale straw, whereas `PULSE 1` (off = straw) and `PULSE 2` (on = rust-orange) swap those exact two colors right beside the drawing. Also, `1` and `2` move in 2D (across and between files) with no directional cue on the beads.
7. **Tandem never names ring modulation (`THIRD` when `NOISE` is off), and its 50 px saddle pills sit across the riders' thighs** — [pictures/tandem-desk.jpg], [pictures/tandem-phone.jpg] ([looks/tandem.js:27], [looks/tandem.js:36-37]).
8. **Taproot's ring beads graze the center numbers and notch marks, and its root beads hide their horizontal volume action** — [pictures/taproot-desk.jpg], [pictures/taproot-phone.jpg] ([looks/taproot.js:17], [looks/taproot.js:22-25]). Inside log `8`, the `r = 13` bead at `IN = 22` crowds both the center `"8"` and the 6-o'clock notch; the `1/2`, `1/3`, `1/4` root beads adjust volume horizontally and divisor vertically with no arrow sign.
9. **Basement omits a `"SUB"` label on the cellar floor (only `1 DOWN`), and its 8-across phone sequencer pitch sliders have tiny visual caps** — [pictures/basement-desk.jpg], [pictures/basement-phone.jpg] ([looks/basement.js:21], [looks/basement.js:40]).
10. **Vespers repeats `MIC` (lamp and knob) and stacks `THE SHUTTERS` directly over `SHUTTERS`, with 5 tight knobs on `HOW IT COMES` on phone** — [pictures/vespers-desk.jpg], [pictures/vespers-phone.jpg] ([looks/vespers.js:33-34], [looks/vespers.js:42-43]). Otherwise the cleanest of the twenty pictures.
11. **Snapper** — [pictures/snapper-desk.jpg] and [pictures/snapper-phone.jpg] are clean and well-aligned at rest (only the `< 11 >` phone bar and desk 3× name/LED chrome apply).

---

#### 3. Drags: Half Done, Wrong Value, or Not Taken Back (Ordered by Notice)

1. **Escape or a second finger fails to restore the drawing on all six `S88Scene` keyboards (Snapper, Basement, Cricket, Tandem, Taproot, Triphammer), and corrupts the next drag** — [looks/scene.js:31], [looks/scene.js:68], [looks/scene.js:79], [looks/scene.js:88].
   - While `held` is truthy (`if (!held && V.fresh()) draw()`), `V.fresh()` never runs, so `from` inside `reader()` stays equal to the pre-drag rack object `rack0`, while `put()` mutates `now` via `V.put(n, x)`.
   - When `S88Hold.cancel()` reverts `S88.song` back to the pre-drag snapshot (`rack0`), `cancel` calls `V.fresh()`, which sees `r === from` (`rack0 === rack0`) and returns `false`! `now` keeps the cancelled drag values, `draw()` redraws the handle at the cancelled position, and dragging it again computes `off` from that wrong position and refuses to write back the true value (`Math.abs(x - V.raw(n)) < 1e-6`).
   - Also, if `S88Doc?.provisional?.()` is absent (standalone page without `S88Doc`, [looks/hold.js:23-24]), neither `scene.js` nor `classic-hands.js` restores initial values in `cancel`.
2. **On phone/tablet touch, holding a key locks out every blue handle AND every pitch/mod wheel** — [looks/hold.js:78-85], [looks/hold.js:122], [looks/hold.js:132], [looks/classic-panel.js:115]. Despite [docs/ROUND-3-KEYS.md:40] claiming wheels *"are played beside the other hand"*, `wheels()` uses `S88Hold.over`, which immediately drops any touch when `!e.isPrimary` or `down.size > 1`. And touching a key within 220 ms of touching a wheel calls `abandon()`, cancelling the wheel grab before it starts.
3. **Dragging the shifted grip on Snapper (`lp`) or Cricket (`s2`) writes a restricted/clamped value, pushes the bead outside the frame, and jumps 46 px on release** — [looks/scene.js:53-55], [looks/scene.js:77]. `if (!of.includes(held)) aside.delete(one.id)` is inverted: grabbing `lp` or `s2` while shifted by `+46 px` never clears its `shift`, so `clamp(q[0] + off[0], 0, W) - 46` cannot reach `[W - 46, W]` (blocking Snapper phone `lp` from reaching top cutoff), draws the bead `46 px` off its jaw/scraper (up to `W + 31`), and snaps `46 px` left on the frame after `pointerup`.
4. **Modulation and pitch wheels can be left half done and ignore `Escape`** — [looks/classic-panel.js:115-124]:
   - Wheels never call `S88Hold.start`: pressing `Escape` during a wheel drag does nothing.
   - `pointercancel`, `blur`, or `pagehide` on a modulation wheel (`!el.dataset.back`, on Chandelier, Promenade, Turnstile) leaves it half-dragged and permanently committed to Undo instead of restoring `was`.
   - Bending a pitch wheel (`data-back="1"`) via keyboard `ArrowUp`/`ArrowDown` and triggering a panel re-render or window blur without `keyup`/`focusout` leaves the engine's trial pitch bend stuck off-center (`letGo()` only tracks pointer drags in `held`).
5. **Fast same-frame drag-and-return in `S88ClassicHands` (Chandelier, Promenade, Turnstile, Vespers) writes the wrong value** — [looks/classic-hands.js:27]. `put()` checks `Math.abs(v - val[k]) > 1e-9` without updating `val[k]` (updated only when `look()` runs on `requestAnimationFrame`). Two `pointermove` events in one frame that move away from `val[k]` and back to `val[k]` skip the second `S88C.exec`, leaving the song at the first event's value.
6. **A brief grazing touch on a scrollable phone panel can start a drag after the finger has already lifted** — [looks/hold.js:89-99], [looks/hold.js:119-125]. Window `pointerup` removes `pointerId` from `down` (`down.size` becomes `0`) without calling `waiting?.()`. If the finger drifted `< 5 px` off `el` (no pointer capture yet) and lifted before the 220 ms `RESTS` timer, `el`'s own `pointerup` never fires; at 220 ms `take()` checks `down.size > 1` (`0 > 1` is `false` instead of checking `!down.has(pointerId)`) and invokes `begin()`, either throwing `NotFoundError` on `el.setPointerCapture(ev.pointerId)` or opening an orphaned `S88Hold` drag with no finger left to end it.
7. **Promenade `stride` dead zone & reversed `apart` keyboard drag** — [looks/promenade.js:26-27], [looks/promenade.js:33], [looks/classic-hands.js:48]. When `late + stride > 38 ms`, `stand()` clamps the `stride` bead at `38 ms` while `place()` starts unclamped, creating a dead drag zone when pulling left; on `apart`, `Math.max(0.01, -0.05)` evaluates to `+0.01`, so `ArrowUp` moves the bead *down*.

---

### Verdict for Each of the Eleven

1. **Basement:** **NOT READY** — fix `S88Scene`'s `V.fresh()` cancel bug ([looks/scene.js:31]) so Escape and a second finger actually restore the blinds and pulse width on screen.
2. **Chandelier:** **NOT READY** — keep candle and arm handles from colliding between phone tiers or clipping out the bottom of the 212 px desk stage ([looks/chandelier.js:15], [looks/chandelier.js:49]).
3. **Cricket:** **NOT READY** — fix `S88Scene`'s `apart` shift-clear and cancel bugs ([looks/scene.js:31], [looks/scene.js:55]) and align `PULSE 1/2` colors with Scrapers `1/2`.
4. **Promenade:** **NOT READY** — keep the `late` stem clear of the ruler figures, wrap `THE WALK` on phone instead of cramming 6 knobs into 360 px, and give `apart` a visible desk track ([looks/promenade.js:10-33]).
5. **Snapper:** **NOT READY** — fix `S88Scene`'s `apart` shift-clear and cancel bugs ([looks/scene.js:31], [looks/scene.js:55]) so dragging the low-pass jaw away from a meeting never pushes it out of frame or blocks top cutoff on phone.
6. **Tandem:** **NOT READY** — make the engine and drawing report and display the two distinct pitches under `TWO KEYS` ([docs/ROUND-3-KEYS.md:35-36], [looks/tandem.js:25]) alongside fixing `S88Scene` drag cancel.
7. **Taproot:** **NOT READY** — fix `S88Scene` drag cancel ([looks/scene.js:31]) and show the default patch name on phone instead of a bare `11` ([looks/classic-panel.js:140]).
8. **Triphammer:** **NOT READY** — draw the resting hammer above the bars, clip the 22 px floating water-wave overshoot on desk ([looks/triphammer.js:14-16]), and fix `S88Scene` drag cancel.
9. **Turnstile:** **NOT READY** — let dragging an oscillator onto a key assign it to that key across the full drawn keyboard rather than offsetting tuning by `±30` semitones ([looks/turnstile.js:23-30]).
10. **Vespers:** **NOT READY** — allow a second finger on a phone to pull a shutter cord or wheel while a key is held ([looks/hold.js:122-132]) and restore the default patch name on the `< 11 >` phone bar.
11. **Piano:** **NOT READY** — make damper felt damp high partials much faster than low ones (fixing both bright damped plucks and flat half-pedaling), catch sostenuto without a 25 ms foot-slew lag, and keep *ppp* MIDI velocities 1–5 audible ([engine/PreparedStrings.cpp:288], [engine/PreparedPiano.h:238-243], [engine/Piano.cpp:1404]).

