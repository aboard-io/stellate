# Sample commands

<!-- reference -->

Sample commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`sample.audition`](#sample-audition) | Listen. |
| [`sample.cat`](#sample-cat) | 0 instruments. |
| [`sample.chop`](#sample-chop) | Chop where each hit starts. |
| [`sample.chopBy`](#sample-chopby) | Chop where each hit starts. |
| [`sample.clearSearch`](#sample-clearsearch) | Clear the search. |
| [`sample.codec`](#sample-codec) | As recorded. |
| [`sample.era`](#sample-era) | An era's interpolation, codec, bits and rate at once. |
| [`sample.import`](#sample-import) | Import samples or an instrument (WAVs by note, SFZ, SoundFont), or drop them. |
| [`sample.importEra`](#sample-importera) | Imports go on as they are. |
| [`sample.interp`](#sample-interp) | A smooth curve through four frames. |
| [`sample.loopFind`](#sample-loopfind) | Loop points at zero crossings where the wave matches. |
| [`sample.loopNext`](#sample-loopnext) | The next loop points the finder suggests. |
| [`sample.next`](#sample-next) | Play the next instrument (DOWN). |
| [`sample.play`](#sample-play) | Put it on PAD 1 and play it. |
| [`sample.prev`](#sample-prev) | Play the previous instrument (UP). |
| [`sample.resample`](#sample-resample) | Record two bars of the master into a new sample, from the next bar. |
| [`sample.search`](#sample-search) | Search by name. |
| [`sample.toKeys`](#sample-tokeys) | Play the slices on PAD 1, one a key from C4 up. |
| [`sample.toKit`](#sample-tokit) | Make the slices this track's kit, a slice a pad. |
| [`sample.use`](#sample-use) | Put it on PAD 1. |

## sample.audition

```text
sample.audition group=TEXT
```

Listen.

Table: Arguments of sample.audition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | Yes |  |  |  |

See also: [`sample.cat`](cmd-sample.md#sample-cat), [`sample.chop`](cmd-sample.md#sample-chop).

## sample.cat

```text
sample.cat cat=TEXT
```

0 instruments.

Table: Arguments of sample.cat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cat` | string | Yes |  |  |  |

See also: [`sample.audition`](cmd-sample.md#sample-audition), [`sample.chop`](cmd-sample.md#sample-chop), [`sample.chopBy`](cmd-sample.md#sample-chopby).

## sample.chop

```text
sample.chop [how=TEXT]
```

Chop where each hit starts.

Table: Arguments of sample.chop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | No |  |  |  |

See also: [`sample.audition`](cmd-sample.md#sample-audition), [`sample.cat`](cmd-sample.md#sample-cat), [`sample.chopBy`](cmd-sample.md#sample-chopby), [`sample.clearSearch`](cmd-sample.md#sample-clearsearch).

## sample.chopBy

```text
sample.chopBy value=WHOLE
```

Chop where each hit starts.

Table: Arguments of sample.chopBy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sample.cat`](cmd-sample.md#sample-cat), [`sample.chop`](cmd-sample.md#sample-chop), [`sample.clearSearch`](cmd-sample.md#sample-clearsearch), [`sample.codec`](cmd-sample.md#sample-codec).

## sample.clearSearch

```text
sample.clearSearch
```

Clear the search.

See also: [`sample.chop`](cmd-sample.md#sample-chop), [`sample.chopBy`](cmd-sample.md#sample-chopby), [`sample.codec`](cmd-sample.md#sample-codec), [`sample.era`](cmd-sample.md#sample-era).

## sample.codec

```text
sample.codec value=WHOLE
```

As recorded.

Table: Arguments of sample.codec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sample.chopBy`](cmd-sample.md#sample-chopby), [`sample.clearSearch`](cmd-sample.md#sample-clearsearch), [`sample.era`](cmd-sample.md#sample-era), [`sample.import`](cmd-sample.md#sample-import).

## sample.era

```text
sample.era value=WHOLE
```

An era's interpolation, codec, bits and rate at once.

Table: Arguments of sample.era

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sample.clearSearch`](cmd-sample.md#sample-clearsearch), [`sample.codec`](cmd-sample.md#sample-codec), [`sample.import`](cmd-sample.md#sample-import), [`sample.importEra`](cmd-sample.md#sample-importera).

## sample.import

```text
sample.import
```

Import samples or an instrument (WAVs by note, SFZ, SoundFont), or drop them.

See also: [`sample.codec`](cmd-sample.md#sample-codec), [`sample.era`](cmd-sample.md#sample-era), [`sample.importEra`](cmd-sample.md#sample-importera), [`sample.interp`](cmd-sample.md#sample-interp).

## sample.importEra

```text
sample.importEra value=WHOLE
```

Imports go on as they are.

Table: Arguments of sample.importEra

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sample.era`](cmd-sample.md#sample-era), [`sample.import`](cmd-sample.md#sample-import), [`sample.interp`](cmd-sample.md#sample-interp), [`sample.loopFind`](cmd-sample.md#sample-loopfind).

## sample.interp

```text
sample.interp value=WHOLE
```

A smooth curve through four frames.

Table: Arguments of sample.interp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`sample.import`](cmd-sample.md#sample-import), [`sample.importEra`](cmd-sample.md#sample-importera), [`sample.loopFind`](cmd-sample.md#sample-loopfind), [`sample.loopNext`](cmd-sample.md#sample-loopnext).

## sample.loopFind

```text
sample.loopFind
```

Loop points at zero crossings where the wave matches.

See also: [`sample.importEra`](cmd-sample.md#sample-importera), [`sample.interp`](cmd-sample.md#sample-interp), [`sample.loopNext`](cmd-sample.md#sample-loopnext), [`sample.next`](cmd-sample.md#sample-next).

## sample.loopNext

```text
sample.loopNext
```

The next loop points the finder suggests.

See also: [`sample.interp`](cmd-sample.md#sample-interp), [`sample.loopFind`](cmd-sample.md#sample-loopfind), [`sample.next`](cmd-sample.md#sample-next), [`sample.play`](cmd-sample.md#sample-play).

## sample.next

```text
sample.next
```

Play the next instrument (DOWN).

See also: [`sample.loopFind`](cmd-sample.md#sample-loopfind), [`sample.loopNext`](cmd-sample.md#sample-loopnext), [`sample.play`](cmd-sample.md#sample-play), [`sample.prev`](cmd-sample.md#sample-prev).

## sample.play

```text
sample.play
```

Put it on PAD 1 and play it.

See also: [`sample.loopNext`](cmd-sample.md#sample-loopnext), [`sample.next`](cmd-sample.md#sample-next), [`sample.prev`](cmd-sample.md#sample-prev), [`sample.resample`](cmd-sample.md#sample-resample).

## sample.prev

```text
sample.prev
```

Play the previous instrument (UP).

See also: [`sample.next`](cmd-sample.md#sample-next), [`sample.play`](cmd-sample.md#sample-play), [`sample.resample`](cmd-sample.md#sample-resample), [`sample.search`](cmd-sample.md#sample-search).

## sample.resample

```text
sample.resample
```

Record two bars of the master into a new sample, from the next bar.

See also: [`sample.play`](cmd-sample.md#sample-play), [`sample.prev`](cmd-sample.md#sample-prev), [`sample.search`](cmd-sample.md#sample-search), [`sample.toKeys`](cmd-sample.md#sample-tokeys).

## sample.search

```text
sample.search value=TEXT
```

Search by name.

Table: Arguments of sample.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`sample.prev`](cmd-sample.md#sample-prev), [`sample.resample`](cmd-sample.md#sample-resample), [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit).

## sample.toKeys

```text
sample.toKeys
```

Play the slices on PAD 1, one a key from C4 up.

See also: [`sample.resample`](cmd-sample.md#sample-resample), [`sample.search`](cmd-sample.md#sample-search), [`sample.toKit`](cmd-sample.md#sample-tokit), [`sample.use`](cmd-sample.md#sample-use).

## sample.toKit

```text
sample.toKit
```

Make the slices this track's kit, a slice a pad.

See also: [`sample.search`](cmd-sample.md#sample-search), [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.use`](cmd-sample.md#sample-use).

## sample.use

```text
sample.use [group=TEXT]
```

Put it on PAD 1.

Table: Arguments of sample.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | string | No |  |  |  |

See also: [`sample.toKeys`](cmd-sample.md#sample-tokeys), [`sample.toKit`](cmd-sample.md#sample-tokit).
