# Mixer commands

<!-- reference -->

Mixer commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`fx.div`](#fx-div) | Synced time. |
| [`fx.feed`](#fx-feed) | Feed. |
| [`fx.init`](#fx-init) | Turn this effect off. |
| [`fx.order`](#fx-order) | Move an effect earlier or later in the chain. |
| [`fx.param`](#fx-param) | Effect setting. |
| [`fx.ret`](#fx-ret) | How much of this effect reaches the mix. FEED still works at zero. |
| [`fx.reverbLast`](#fx-reverblast) | Move reverbs to the end. Keep the other effects in their current order. |
| [`fx.sync`](#fx-sync) | Lock the time to the tempo. |
| [`fx.type`](#fx-type) | Effect type. |
| [`mix.ab`](#mix-ab) | Keep this mix as A and try another as B. |
| [`mix.abForget`](#mix-abforget) | Keep the mix you hear, forget the other. |
| [`mix.bits`](#mix-bits) | Output bit depth. |
| [`mix.ceiling`](#mix-ceiling) | Limiter ceiling, dB true peak. |
| [`mix.comp`](#mix-comp) | Keep the level steady as drive and resonance change. |
| [`mix.dither`](#mix-dither) | Below 16 bits, add a little noise to soften distortion in quiet sounds. |
| [`mix.eq`](#mix-eq) | Master EQ (host parameter). |
| [`mix.eqOn`](#mix-eqon) | The master EQ on or off. |
| [`mix.flat`](#mix-flat) | Every level 80, centred, no sends. |
| [`mix.gain`](#mix-gain) | Gain into the master, in dB. |
| [`mix.glue`](#mix-glue) | Glue compressor on the master. |
| [`mix.limiter`](#mix-limiter) | Limit peaks to the ceiling before tape saturation. |
| [`mix.mono`](#mix-mono) | Listen in mono (the song is not changed). |
| [`mix.monoBass`](#mix-monobass) | Centre frequencies below the cutoff. Higher sounds keep their stereo position. |
| [`mix.monoHz`](#mix-monohz) | Below this the bass is mono. |
| [`mix.pads`](#mix-pads) | Open a strip for each pad of DRUMS. |
| [`mix.path`](#mix-path) | The gesture on the stage becomes the track's automation, one pattern long. |
| [`mix.pdc`](#mix-pdc) | Delay compensation is on. Faster tracks wait for slower inserts. |
| [`mix.scroll`](#mix-scroll) | Scroll the strips. |
| [`mix.slot`](#mix-slot) | Add an insert. |
| [`mix.smart`](#mix-smart) | Set each track's level, EQ and dynamics from its notes and role. |
| [`mix.smartClose`](#mix-smartclose) | Close the report. |
| [`mix.smartUndo`](#mix-smartundo) | Undo every SMART MIX change. |
| [`mix.tape`](#mix-tape) | Tape saturation on the master. |
| [`mix.view`](#mix-view) | A strip a track: inserts, EQ, sends, pan and level. |
| [`mix.wander`](#mix-wander) | Automation that drifts the track round its place on the stage, one pattern long. |

## fx.div

```text
fx.div k=WHOLE value=NUMBER
```

Synced time.

Table: Arguments of fx.div

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 8 |  |  |

See also: [`fx.feed`](cmd-mix.md#fx-feed), [`fx.init`](cmd-mix.md#fx-init).

## fx.feed

```text
fx.feed k=WHOLE value=NUMBER
```

Feed.

Table: Arguments of fx.feed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`fx.div`](cmd-mix.md#fx-div), [`fx.init`](cmd-mix.md#fx-init), [`fx.order`](cmd-mix.md#fx-order).

## fx.init

```text
fx.init k=WHOLE
```

Turn this effect off.

Table: Arguments of fx.init

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`fx.div`](cmd-mix.md#fx-div), [`fx.feed`](cmd-mix.md#fx-feed), [`fx.order`](cmd-mix.md#fx-order), [`fx.param`](cmd-mix.md#fx-param).

## fx.order

```text
fx.order from=WHOLE to=WHOLE
```

Move an effect earlier or later in the chain.

Table: Arguments of fx.order

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |

See also: [`fx.feed`](cmd-mix.md#fx-feed), [`fx.init`](cmd-mix.md#fx-init), [`fx.param`](cmd-mix.md#fx-param), [`fx.ret`](cmd-mix.md#fx-ret).

## fx.param

```text
fx.param j=WHOLE k=WHOLE value=NUMBER
```

Effect setting.

Table: Arguments of fx.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`fx.init`](cmd-mix.md#fx-init), [`fx.order`](cmd-mix.md#fx-order), [`fx.ret`](cmd-mix.md#fx-ret), [`fx.reverbLast`](cmd-mix.md#fx-reverblast).

## fx.ret

```text
fx.ret k=WHOLE value=NUMBER
```

How much of this effect reaches the mix. FEED still works at zero.

Table: Arguments of fx.ret

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`fx.order`](cmd-mix.md#fx-order), [`fx.param`](cmd-mix.md#fx-param), [`fx.reverbLast`](cmd-mix.md#fx-reverblast), [`fx.sync`](cmd-mix.md#fx-sync).

## fx.reverbLast

```text
fx.reverbLast
```

Move reverbs to the end. Keep the other effects in their current order.

See also: [`fx.param`](cmd-mix.md#fx-param), [`fx.ret`](cmd-mix.md#fx-ret), [`fx.sync`](cmd-mix.md#fx-sync), [`fx.type`](cmd-mix.md#fx-type).

## fx.sync

```text
fx.sync k=WHOLE
```

Lock the time to the tempo.

Table: Arguments of fx.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`fx.ret`](cmd-mix.md#fx-ret), [`fx.reverbLast`](cmd-mix.md#fx-reverblast), [`fx.type`](cmd-mix.md#fx-type).

## fx.type

```text
fx.type k=WHOLE value=WHOLE
```

Effect type.

Table: Arguments of fx.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`fx.reverbLast`](cmd-mix.md#fx-reverblast), [`fx.sync`](cmd-mix.md#fx-sync).

## mix.ab

```text
mix.ab v=WHOLE
```

Keep this mix as A and try another as B.

Table: Arguments of mix.ab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`mix.abForget`](cmd-mix.md#mix-abforget), [`mix.bits`](cmd-mix.md#mix-bits).

## mix.abForget

```text
mix.abForget
```

Keep the mix you hear, forget the other.

See also: [`mix.ab`](cmd-mix.md#mix-ab), [`mix.bits`](cmd-mix.md#mix-bits), [`mix.ceiling`](cmd-mix.md#mix-ceiling).

## mix.bits

```text
mix.bits value=NUMBER
```

Output bit depth.

Table: Arguments of mix.bits

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 4 to 16 | 16 |  |

See also: [`mix.ab`](cmd-mix.md#mix-ab), [`mix.abForget`](cmd-mix.md#mix-abforget), [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.comp`](cmd-mix.md#mix-comp).

## mix.ceiling

```text
mix.ceiling value=NUMBER
```

Limiter ceiling, dB true peak.

Table: Arguments of mix.ceiling

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -12 to 0 | -1 |  |

See also: [`mix.abForget`](cmd-mix.md#mix-abforget), [`mix.bits`](cmd-mix.md#mix-bits), [`mix.comp`](cmd-mix.md#mix-comp), [`mix.dither`](cmd-mix.md#mix-dither).

## mix.comp

```text
mix.comp
```

Keep the level steady as drive and resonance change.

See also: [`mix.bits`](cmd-mix.md#mix-bits), [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.dither`](cmd-mix.md#mix-dither), [`mix.eq`](cmd-mix.md#mix-eq).

## mix.dither

```text
mix.dither
```

Below 16 bits, add a little noise to soften distortion in quiet sounds.

See also: [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.comp`](cmd-mix.md#mix-comp), [`mix.eq`](cmd-mix.md#mix-eq), [`mix.eqOn`](cmd-mix.md#mix-eqon).

## mix.eq

```text
mix.eq band=TEXT value=WHOLE
```

Master EQ (host parameter).

Table: Arguments of mix.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`mix.comp`](cmd-mix.md#mix-comp), [`mix.dither`](cmd-mix.md#mix-dither), [`mix.eqOn`](cmd-mix.md#mix-eqon), [`mix.flat`](cmd-mix.md#mix-flat).

## mix.eqOn

```text
mix.eqOn
```

The master EQ on or off.

See also: [`mix.dither`](cmd-mix.md#mix-dither), [`mix.eq`](cmd-mix.md#mix-eq), [`mix.flat`](cmd-mix.md#mix-flat), [`mix.gain`](cmd-mix.md#mix-gain).

## mix.flat

```text
mix.flat
```

Every level 80, centred, no sends.

See also: [`mix.eq`](cmd-mix.md#mix-eq), [`mix.eqOn`](cmd-mix.md#mix-eqon), [`mix.gain`](cmd-mix.md#mix-gain), [`mix.glue`](cmd-mix.md#mix-glue).

## mix.gain

```text
mix.gain value=NUMBER
```

Gain into the master, in dB.

Table: Arguments of mix.gain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -24 to 24 | 0 |  |

See also: [`mix.eqOn`](cmd-mix.md#mix-eqon), [`mix.flat`](cmd-mix.md#mix-flat), [`mix.glue`](cmd-mix.md#mix-glue), [`mix.limiter`](cmd-mix.md#mix-limiter).

## mix.glue

```text
mix.glue value=NUMBER
```

Glue compressor on the master.

Table: Arguments of mix.glue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 30 |  |

See also: [`mix.flat`](cmd-mix.md#mix-flat), [`mix.gain`](cmd-mix.md#mix-gain), [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.mono`](cmd-mix.md#mix-mono).

## mix.limiter

```text
mix.limiter
```

Limit peaks to the ceiling before tape saturation.

See also: [`mix.gain`](cmd-mix.md#mix-gain), [`mix.glue`](cmd-mix.md#mix-glue), [`mix.mono`](cmd-mix.md#mix-mono), [`mix.monoBass`](cmd-mix.md#mix-monobass).

## mix.mono

```text
mix.mono
```

Listen in mono (the song is not changed).

See also: [`mix.glue`](cmd-mix.md#mix-glue), [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.monoBass`](cmd-mix.md#mix-monobass), [`mix.monoHz`](cmd-mix.md#mix-monohz).

## mix.monoBass

```text
mix.monoBass
```

Centre frequencies below the cutoff. Higher sounds keep their stereo position.

See also: [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.mono`](cmd-mix.md#mix-mono), [`mix.monoHz`](cmd-mix.md#mix-monohz), [`mix.pads`](cmd-mix.md#mix-pads).

## mix.monoHz

```text
mix.monoHz value=NUMBER
```

Below this the bass is mono.

Table: Arguments of mix.monoHz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 40 to 300 | 120 |  |

See also: [`mix.mono`](cmd-mix.md#mix-mono), [`mix.monoBass`](cmd-mix.md#mix-monobass), [`mix.pads`](cmd-mix.md#mix-pads), [`mix.path`](cmd-mix.md#mix-path).

## mix.pads

```text
mix.pads [pad=WHOLE] t=WHOLE
```

Open a strip for each pad of DRUMS.

Table: Arguments of mix.pads

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | No |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`mix.monoBass`](cmd-mix.md#mix-monobass), [`mix.monoHz`](cmd-mix.md#mix-monohz), [`mix.path`](cmd-mix.md#mix-path), [`mix.pdc`](cmd-mix.md#mix-pdc).

## mix.path

```text
mix.path places=LIST
```

The gesture on the stage becomes the track's automation, one pattern long.

Table: Arguments of mix.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  |  |

See also: [`mix.monoHz`](cmd-mix.md#mix-monohz), [`mix.pads`](cmd-mix.md#mix-pads), [`mix.pdc`](cmd-mix.md#mix-pdc), [`mix.scroll`](cmd-mix.md#mix-scroll).

## mix.pdc

```text
mix.pdc
```

Delay compensation is on. Faster tracks wait for slower inserts.

See also: [`mix.pads`](cmd-mix.md#mix-pads), [`mix.path`](cmd-mix.md#mix-path), [`mix.scroll`](cmd-mix.md#mix-scroll), [`mix.slot`](cmd-mix.md#mix-slot).

## mix.scroll

```text
mix.scroll by=WHOLE
```

Scroll the strips.

Table: Arguments of mix.scroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  |  |

See also: [`mix.path`](cmd-mix.md#mix-path), [`mix.pdc`](cmd-mix.md#mix-pdc), [`mix.slot`](cmd-mix.md#mix-slot), [`mix.smart`](cmd-mix.md#mix-smart).

## mix.slot

```text
mix.slot slot=WHOLE [t=WHOLE] [pad=WHOLE] [g=WHOLE]
```

Add an insert.

Table: Arguments of mix.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `t` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |

See also: [`mix.pdc`](cmd-mix.md#mix-pdc), [`mix.scroll`](cmd-mix.md#mix-scroll), [`mix.smart`](cmd-mix.md#mix-smart), [`mix.smartClose`](cmd-mix.md#mix-smartclose).

## mix.smart

```text
mix.smart
```

Set each track's level, EQ and dynamics from its notes and role.

See also: [`mix.scroll`](cmd-mix.md#mix-scroll), [`mix.slot`](cmd-mix.md#mix-slot), [`mix.smartClose`](cmd-mix.md#mix-smartclose), [`mix.smartUndo`](cmd-mix.md#mix-smartundo).

## mix.smartClose

```text
mix.smartClose
```

Close the report.

See also: [`mix.slot`](cmd-mix.md#mix-slot), [`mix.smart`](cmd-mix.md#mix-smart), [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.tape`](cmd-mix.md#mix-tape).

## mix.smartUndo

```text
mix.smartUndo
```

Undo every SMART MIX change.

See also: [`mix.smart`](cmd-mix.md#mix-smart), [`mix.smartClose`](cmd-mix.md#mix-smartclose), [`mix.tape`](cmd-mix.md#mix-tape), [`mix.view`](cmd-mix.md#mix-view).

## mix.tape

```text
mix.tape value=NUMBER
```

Tape saturation on the master.

Table: Arguments of mix.tape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 20 |  |

See also: [`mix.smartClose`](cmd-mix.md#mix-smartclose), [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.view`](cmd-mix.md#mix-view), [`mix.wander`](cmd-mix.md#mix-wander).

## mix.view

```text
mix.view v=WHOLE
```

A strip a track: inserts, EQ, sends, pan and level.

Table: Arguments of mix.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.tape`](cmd-mix.md#mix-tape), [`mix.wander`](cmd-mix.md#mix-wander).

## mix.wander

```text
mix.wander [seed=WHOLE]
```

Automation that drifts the track round its place on the stage, one pattern long.

Table: Arguments of mix.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  |  |

See also: [`mix.tape`](cmd-mix.md#mix-tape), [`mix.view`](cmd-mix.md#mix-view).
