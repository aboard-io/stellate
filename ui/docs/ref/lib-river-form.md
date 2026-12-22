# The river-form library

<!-- reference -->

The `river-form` library is a set of rules for a genre: a form in which the tune waits, and two guests who enter late. The page GENRE DESIGN loads it under CODE.

```text
use "river-form"
```

The band calls `players` and `sections` by themselves when it writes a song. To change the form, copy the text of the library into the rules of your genre.

Table: Functions of river-form

| Function | What it does |
| --- | --- |
| [`players`](#players) | Returns the guests who join the four players of the genre: bells on the lead and a choir on the keys. |
| [`sections`](#sections) | Returns the 20 sections of the form, 96 bars in all. |

## players

```text
players()
```

Returns the guests who join the four players of the genre: bells on the lead and a choir on the keys.

Returns: a list of maps with `name`, `role`, `sound` and `theme`.

```spl alone
use "river-form"
for p in players()
  say p.name + ", " + p.sound + ": " + p.theme
end
```

```result
BELLS, FM bell: ....3-..5-..2---
CHOIR, Alto, sung: 1---------------
```

See also: [`sections`](lib-river-form.md#sections), [`rulescode`](lib-genres.md#rulescode).

## sections

```text
sections(form)
```

Returns the 20 sections of the form, 96 bars in all.

Table: Parameters of sections

| Parameter | Type | Description |
| --- | --- | --- |
| `form` | list | The sections that the genre chose. This form replaces them and does not read them. |

Returns: a list of maps. `role` and `bars` describe the section, `parts` names a pattern for each player, and `roots` can give a degree of the scale for each bar. The name `"REST"` is silence.

```spl alone
use "river-form"
let plan = sections([])
say len(plan)
say plan[0]
say plan[8]
```

```result
20
{role: "INTRO", bars: 4, parts: {BASS: "REST", LEAD: "REST"}}
{role: "CHORUS", bars: 4, parts: {DRUMS: "PULSE", BASS: "TIDE", KEYS: "GLOW", LEAD: "ANSWER", BELLS: "ECHO"}}
```

See also: [`players`](lib-river-form.md#players), [`section`](lib-genres.md#section), [`rulescode`](lib-genres.md#rulescode).

## Related topics

- [Genres and the composer](../genres.md)
- [Follow along: The return](../play-return.md)
