# The pro-compose library

<!-- reference -->

The `pro-compose` library turns a bar of bass, melody or drums into a section of a song. A recipe names the changes for each bar, and the library runs them over the chords.

```text
use "pro-compose"
```

It brings in [`transform-lanes`](lib-transform-lanes.md), [`step-compose`](lib-step-compose.md), and their functions work too.

A recipe is a map: `id`, `name` and `desc` describe it, `ops` is a list of changes, and `lanes` holds values for each bar. An arc is a plan for a song: its sections, the roles that play in each, and a recipe for each role.

Table: Functions of pro-compose

| Function | What it does |
| --- | --- |
| [`pro_steps`](#pro-steps) | Returns the six steps of the motif composer, with the text that each shows. |
| [`pro_role_recipes`](#pro-role-recipes) | Returns the recipes for a role. |
| [`pro_arc_presets`](#pro-arc-presets) | Returns the four plans for a whole song. |
| [`pro_find_recipe`](#pro-find-recipe) | Returns a recipe by its id. |
| [`pro_build_section_notes`](#pro-build-section-notes) | Returns the notes of a section, made from one bar and a recipe. |
| [`pro_starter_motif`](#pro-starter-motif) | Returns one bar to start from. |

## pro_steps

```text
pro_steps()
```

Returns the six steps of the motif composer, with the text that each shows.

Returns: a list of maps with `id`, `title`, `q` and `hint`.

```spl alone
use "pro-compose"
for s in pro_steps()
  say s.id + ": " + s.title
end
```

```result
setup: Genre & Chords
bass_motif: Bass Motif
lead_motif: Melody Motif
drum_motif: Drum Groove
develop: Transform Song
finish: Arrange
```

See also: [`guide_steps`](lib-step-compose.md#guide-steps).

## pro_role_recipes

```text
pro_role_recipes(role)
```

Returns the recipes for a role.

Table: Parameters of pro_role_recipes

| Parameter | Type | Description |
| --- | --- | --- |
| `role` | string | The role: `"drums"`, `"bass"`, `"keys"` or `"lead"`. Any other text gives the recipes for drums. |

Returns: a list of recipes: 7 for drums, 7 for bass, 6 for keys and 10 for lead.

```spl alone
use "pro-compose"
for r in pro_role_recipes("bass")
  say r.id + ": " + r.name
end
```

```result
orig: Original Bass
anchor: Anchored Pedal
syncopate: Syncopated Push
driving: Driving Pulse
halftime: Half-Time Deep
stacc_funk: Tight Staccato
fade_out: Sparse Outro
```

See also: [`pro_find_recipe`](lib-pro-compose.md#pro-find-recipe), [`pro_arc_presets`](lib-pro-compose.md#pro-arc-presets).

## pro_arc_presets

```text
pro_arc_presets()
```

Returns the four plans for a whole song.

Returns: a list of maps with `id`, `name`, `desc` and `sections`. A section has `name`, `bars`, `on`, which roles play, and `rec`, the recipe of each role.

```spl alone
use "pro-compose"
for arc in pro_arc_presets()
  say arc.name + ", " + len(arc.sections) + " sections"
end
say pro_arc_presets()[0].sections[2].rec
```

```result
Classic Arc, 6 sections
Call & Response, 5 sections
Minimalist Evolution, 5 sections
Theme & Variations, 4 sections
{drums: "driving", bass: "driving", keys: "arp", lead: "lift_8va"}
```

See also: [`pro_role_recipes`](lib-pro-compose.md#pro-role-recipes), [`pro_build_section_notes`](lib-pro-compose.md#pro-build-section-notes).

## pro_find_recipe

```text
pro_find_recipe(role, recipe_id)
```

Returns a recipe by its id.

Table: Parameters of pro_find_recipe

| Parameter | Type | Description |
| --- | --- | --- |
| `role` | string | The role: `"drums"`, `"bass"`, `"keys"` or `"lead"`. |
| `recipe_id` | string | The id, such as `"driving"`. |

Returns: the recipe. For an id that is not known it is the first recipe of the role, with no error.

```spl alone
use "pro-compose"
say pro_find_recipe("bass", "driving").ops
say pro_find_recipe("bass", "nothing").name
```

```result
[{op: "dense", v: 1}]
Original Bass
```

See also: [`pro_role_recipes`](lib-pro-compose.md#pro-role-recipes).

## pro_build_section_notes

```text
pro_build_section_notes(role, motif_notes, num_bars, bar_steps, key_pc, scale_name, bar_chords, recipe_id)
```

Returns the notes of a section, made from one bar and a recipe.

Table: Parameters of pro_build_section_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `role` | string | The role: `"drums"`, `"bass"`, `"keys"` or `"lead"`. For keys the notes come from the chords, and the bar given is not used. |
| `motif_notes` | list | The notes of one bar, each with `s`, `n`, `l` and `v`. |
| `num_bars` | number | How many bars the section has. |
| `bar_steps` | number | The length of a bar in steps, 16 for 4/4. |
| `key_pc` | number | The key as a pitch class, from 0 for C to 11 for B. |
| `scale_name` | string | A scale, such as `"MINOR"`. A name that is not known counts as MAJOR. |
| `bar_chords` | list | A chord for each bar, `{root: 5, tones: [0, 4, 7]}`. The root is a pitch class, and the tones are semitones above it. With `none`, or for a bar without one, the chord is the triad on the key. |
| `recipe_id` | string | The id of a recipe for the role. |

Returns: a list of notes for `note.add`. With no notes in the bar it is empty, except for keys.

```spl alone
use "pro-compose"
let motif = pro_starter_motif("lead", 9, "MINOR", "rising")
let chords = [{root: 9, tones: [0, 3, 7]}, {root: 5, tones: [0, 4, 7]}, {root: 0, tones: [0, 4, 7]}, {root: 7, tones: [0, 4, 7]}]
track.select t=5
pattern.len value=64
note.add notes=pro_build_section_notes("lead", motif, 4, 16, 9, "MINOR", chords, "develop")
```

```result
song.tracks[5].patterns[0].notes length: was 0, now 28
```

See also: [`pro_find_recipe`](lib-pro-compose.md#pro-find-recipe), [`pro_starter_motif`](lib-pro-compose.md#pro-starter-motif), [`apply_lanes_pattern`](lib-transform-lanes.md#apply-lanes-pattern).

## pro_starter_motif

```text
pro_starter_motif(role, key_pc, scale_name, style_id)
```

Returns one bar to start from.

Table: Parameters of pro_starter_motif

| Parameter | Type | Description |
| --- | --- | --- |
| `role` | string | The role: `"drums"`, `"bass"`, `"keys"` or `"lead"`. Any other text gives a drum bar. |
| `key_pc` | number | The key as a pitch class, from 0 for C to 11 for B. |
| `scale_name` | string | A scale, such as `"MINOR"`. A name that is not known counts as MAJOR. |
| `style_id` | string | The style: `"pulse"` for bass, `"rising"` for lead, `"four"` for drums, or `"clear"` for an empty bar. Any other text gives the second bar of the role. |

Returns: a list of notes for `note.add`.

```spl alone
use "pro-compose"
track.select t=1
note.add notes=pro_starter_motif("bass", 9, "MINOR", "pulse")
```

```result
song.tracks[1].patterns[0].notes length: was 0, now 5
```

See also: [`pro_build_section_notes`](lib-pro-compose.md#pro-build-section-notes), [`note.add`](cmd-pattern.md#note-add).

## Inside the library

These functions serve the others. A script has no need to call them.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_expand_recipe_lanes(lanes_map, num_bars)` | Repeats the values in the lanes of a recipe until there is one for each bar. |
| `_build_chord_base(num_bars, bar_steps, key_pc, bar_chords)` | Returns the chord of each bar as notes that last the whole bar, near middle C, with four voices at most. |
| `_adapt_bass_to_chords(motif_notes, num_bars, bar_steps, key_pc, bar_chords)` | Repeats a bar of bass over a number of bars and moves each to the root of its chord, between the keys 28 and 60. |

```spl alone
use "pro-compose"
say _expand_recipe_lanes({trans: [0, 1]}, 4)
say _build_chord_base(1, 16, 9, none)
```

```result
{trans: [0, 1, 0, 1]}
[{s: 0, n: 57, l: 16, v: 84}, {s: 0, n: 61, l: 16, v: 84}, {s: 0, n: 64, l: 16, v: 84}]
```

## Related topics

- [Genres and the composer](../genres.md)
- [Notes and the note editor](../notes.md)
- [The timeline and its rows](../timeline.md)
