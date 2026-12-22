# The step-compose library

<!-- reference -->

The `step-compose` library holds the decisions of the guided composer: its steps, the genres near a genre, and the variations it offers at each step. It returns plans and does not change the song.

```text
use "step-compose"
```

It brings in [`transform-lanes`](lib-transform-lanes.md), and their functions work too.

Table: Functions of step-compose

| Function | What it does |
| --- | --- |
| [`guide_steps`](#guide-steps) | Returns the six steps of the guided composer, with the text that each shows. |
| [`quick_genres`](#quick-genres) | Returns the names of the genres that the first step offers without a search. |
| [`find_sibling_genres`](#find-sibling-genres) | Returns the names of the genres that are nearest to a genre. |
| [`section_start_bar`](#section-start-bar) | Returns the bar at which a section starts. |
| [`featured_section_index`](#featured-section-index) | Returns the section that shows a song best. |
| [`role_track_index`](#role-track-index) | Returns the track that plays a role in the band. |
| [`chord_at_bar_index`](#chord-at-bar-index) | Returns the chord that sounds at the start of a bar. |
| [`compact_sections`](#compact-sections) | Returns the first sections of a song, until a number of bars is reached. |
| [`rising_lift_curve`](#rising-lift-curve) | Returns values for the lane `trans` that lift a melody toward the end of a section. |
| [`step_variation_plan`](#step-variation-plan) | Returns the choices that the guided composer offers at a step. |

## guide_steps

```text
guide_steps()
```

Returns the six steps of the guided composer, with the text that each shows.

Returns: a list of maps with `id`, `title`, `q` and `hint`.

```spl alone
use "step-compose"
for s in guide_steps()
  say s.id + ": " + s.title
end
```

```result
mood: Genre & Vibe
drums: Drums
bass: Bass
keys: Chords & Keys
lead: Melody
finish: Arrange
```

See also: [`step_variation_plan`](lib-step-compose.md#step-variation-plan), [`pro_steps`](lib-pro-compose.md#pro-steps).

## quick_genres

```text
quick_genres()
```

Returns the names of the genres that the first step offers without a search.

Returns: a list of 12 strings.

```spl alone
use "step-compose"
say quick_genres()
```

```result
["SYNTHWAVE", "HOUSE", "ACID HOUSE", "BOSSA", "JAZZ", "DUB", "FUNK", "BOOM BAP", "BLUES", "TECHNO", "AMBIENT", "WALTZ"]
```

See also: [`find_sibling_genres`](lib-step-compose.md#find-sibling-genres).

## find_sibling_genres

```text
find_sibling_genres(genre, all_genres, count)
```

Returns the names of the genres that are nearest to a genre. Its own list of kin comes first, then its family, then all the others. Inside the last two the nearest tempo comes first.

Table: Parameters of find_sibling_genres

| Parameter | Type | Description |
| --- | --- | --- |
| `genre` | map | The genre, with `name`, `family`, `bpm` and `kin`, a list of names. Without a tempo it counts as 120 BPM. |
| `all_genres` | list | The genres to choose from, each a map of the same form. |
| `count` | number | How many names to return at most. |

Returns: a list of names, without the genre itself. It is empty when `genre` is `none` or there are no genres.

```spl alone
use "step-compose"
let all = [{name: "DUB", family: "JAMAICA", bpm: 75, kin: ["SKA"]}, {name: "SKA", family: "JAMAICA", bpm: 150}, {name: "ROOTS", family: "JAMAICA", bpm: 80}, {name: "ROCK", family: "ROCK", bpm: 74}]
say find_sibling_genres(all[0], all, 2)
say find_sibling_genres(all[0], all, 9)
```

```result
["SKA", "ROOTS"]
["SKA", "ROOTS", "ROCK"]
```

See also: [`quick_genres`](lib-step-compose.md#quick-genres), [`step_variation_plan`](lib-step-compose.md#step-variation-plan).

## section_start_bar

```text
section_start_bar(sections, sec_idx)
```

Returns the bar at which a section starts.

Table: Parameters of section_start_bar

| Parameter | Type | Description |
| --- | --- | --- |
| `sections` | list | Sections, each a map. `bars` is the length, 4 when it is left out, and `repeat` is how many times it plays, 1 when it is left out. |
| `sec_idx` | number | The section, counted from 0. |

Returns: a bar, counted from 0. For a section past the last one it is the length of the whole song.

```spl alone
use "step-compose"
let form = [{bars: 4}, {bars: 8, repeat: 2}, {bars: 4}]
say section_start_bar(form, 2)
say section_start_bar(form, 9)
say section_start_bar(song.sections, 0)
```

```result
20
24
0
```

See also: [`compact_sections`](lib-step-compose.md#compact-sections), [`chord_at_bar_index`](lib-step-compose.md#chord-at-bar-index).

## featured_section_index

```text
featured_section_index(sections, scenes)
```

Returns the section that shows a song best. Sections with more tracks playing score higher, and so do those with VERSE, CHORUS, DROP or HEAD in the name.

Table: Parameters of featured_section_index

| Parameter | Type | Description |
| --- | --- | --- |
| `sections` | list | The sections, each a map with `scene`, the id of its scene. `song.sections` works. |
| `scenes` | list | The scenes, each a map with `id`, `name` and `pats`, the pattern of each track. `song.scenes` works. |

Returns: a section, counted from 0. With no sections it returns 0.

```spl alone
use "step-compose"
let scenes = [{id: 1, name: "INTRO", pats: [0, 0]}, {id: 2, name: "CHORUS", pats: [0, 0]}]
say featured_section_index([{scene: 1}, {scene: 2}], scenes)
say featured_section_index(song.sections, song.scenes)
```

```result
1
0
```

See also: [`section_start_bar`](lib-step-compose.md#section-start-bar).

## role_track_index

```text
role_track_index(tracks, band_members, role_idx)
```

Returns the track that plays a role in the band.

Table: Parameters of role_track_index

| Parameter | Type | Description |
| --- | --- | --- |
| `tracks` | list | The tracks. `song.tracks` works. |
| `band_members` | list | The track of each role, when it is known. With `none` the function finds a track by its mode and its name. |
| `role_idx` | number | The role: 0 drums, 1 bass, 2 keys, 3 lead. |

Returns: a track, counted from 0, or -1 when no track fits.

```spl alone
use "step-compose"
for role in range(4)
  let t = role_track_index(song.tracks, none, role)
  say song.tracks[t].name
end
say role_track_index([], none, 0)
```

```result
DRUMS
BASS
KEYS
TEXTURE
-1
```

See also: [`step_variation_plan`](lib-step-compose.md#step-variation-plan), [`track.select`](cmd-track.md#track-select).

## chord_at_bar_index

```text
chord_at_bar_index(chords, bar_idx)
```

Returns the chord that sounds at the start of a bar. The chords repeat when they are over.

Table: Parameters of chord_at_bar_index

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` | list | The chords, each a map with `beats`, its length. Without it a chord lasts 4 beats. |
| `bar_idx` | number | The bar, counted from 0. A bar has 4 beats. |

Returns: a place in the list, counted from 0, or -1 when the list is empty.

```spl alone
use "step-compose"
let chords = [{beats: 4}, {beats: 8}]
say chord_at_bar_index(chords, 2)
say chord_at_bar_index(chords, 3)
say chord_at_bar_index([], 0)
```

```result
1
0
-1
```

See also: [`section_start_bar`](lib-step-compose.md#section-start-bar).

## compact_sections

```text
compact_sections(sections, max_bars)
```

Returns the first sections of a song, until a number of bars is reached.

Table: Parameters of compact_sections

| Parameter | Type | Description |
| --- | --- | --- |
| `sections` | list | Sections, each a map. `bars` is the length, 4 when it is left out, and `repeat` is how many times it plays, 1 when it is left out. |
| `max_bars` | number | The number of bars at which to stop. The last section stays whole, so the result can be longer. |

Returns: a new list.

```spl alone
use "step-compose"
let form = [{bars: 4}, {bars: 8}, {bars: 8}]
say compact_sections(form, 10)
say compact_sections(form, 0)
```

```result
[{bars: 4}, {bars: 8}]
[]
```

See also: [`section_start_bar`](lib-step-compose.md#section-start-bar), [`step_variation_plan`](lib-step-compose.md#step-variation-plan).

## rising_lift_curve

```text
rising_lift_curve(num_bars)
```

Returns values for the lane `trans` that lift a melody toward the end of a section.

Table: Parameters of rising_lift_curve

| Parameter | Type | Description |
| --- | --- | --- |
| `num_bars` | number | How many bars, 1 or more. |

Returns: a list with 0 for the first half, 1 from the middle on, and 2 for the last bar.

```spl alone
use "step-compose"
say rising_lift_curve(8)
say rising_lift_curve(4)
```

```result
[0, 0, 0, 0, 1, 1, 1, 2]
[0, 0, 1, 2]
```

See also: [`apply_lanes_pattern`](lib-transform-lanes.md#apply-lanes-pattern).

## step_variation_plan

```text
step_variation_plan(step_id, genre_name, siblings, base_seed, roll, has_alt_prog, alt_prog_name, alt_prog_text)
```

Returns the choices that the guided composer offers at a step.

Table: Parameters of step_variation_plan

| Parameter | Type | Description |
| --- | --- | --- |
| `step_id` | string | The step: `"mood"`, `"drums"`, `"bass"`, `"keys"`, `"lead"` or `"finish"`. |
| `genre_name` | string | The name of the genre. |
| `siblings` | list | Names of genres near it, as `find_sibling_genres` returns them. |
| `base_seed` | number | The seed of the song, a whole number. Each choice gets a seed made from it. |
| `roll` | number | How many times other choices were asked for. It picks the next name in `siblings`. |
| `has_alt_prog` | true or false | True when there is another chord progression to offer. It counts at the step `"keys"` only. |
| `alt_prog_name` | string | The name of that progression. |
| `alt_prog_text` | string | Its chords as text. |

Returns: a list of maps. `kind` says how a choice is made, `label` or `badge` names it, and a choice of the kind `"transform"` has its changes in `ops`. A step that is not known gives an empty list.

```spl alone
use "step-compose"
for x in step_variation_plan("bass", "HOUSE", ["DUB"], 88, 0, false, "", "")
  say x.kind + ": " + x.label
end
```

```result
native: Native Bass
member: Alternate Bass
member: DUB Feel
transform: Syncopated Push
transform: Anchored Pedal
```

See also: [`guide_steps`](lib-step-compose.md#guide-steps), [`motif_run_ops`](lib-motif-ops.md#motif-run-ops).

## Inside the library

This function serves the others. A script has no need to call it.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_sort_by_bpm(items, target_bpm)` | Returns genres in order of the distance of their tempo from `target_bpm`, the nearest first. `find_sibling_genres` calls it. |

```spl alone
use "step-compose"
say _sort_by_bpm([{name: "DUB", bpm: 75}, {name: "HOUSE", bpm: 124}], 120)
```

```result
[{name: "HOUSE", bpm: 124}, {name: "DUB", bpm: 75}]
```

## Related topics

- [Genres and the composer](../genres.md)
- [A first song in five minutes](../first-song.md)
- [The timeline and its rows](../timeline.md)
