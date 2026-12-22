# The pro-compose library

<!-- reference -->

PRO-COMPOSE: note-by-note motif composition and SPL transform-driven song development engine.

```text
use "pro-compose"
```

It brings in [`transform-lanes`](lib-transform-lanes.md), [`step-compose`](lib-step-compose.md), and their functions work too.

Table: Functions of pro-compose

| Function | What it does |
| --- | --- |
| [`pro_steps`](#pro-steps) | The six Pro Motif Composer steps. |
| [`pro_role_recipes`](#pro-role-recipes) | Selectable SPL transform recipes per instrument role. |
| [`pro_arc_presets`](#pro-arc-presets) | Four curated song-development arcs built around the user's hand-written motifs. |
| [`pro_find_recipe`](#pro-find-recipe) | Look up a recipe by role + id. |
| [`_expand_recipe_lanes`](#expand-recipe-lanes) | Expand a recipe's lane arrays to NUM_BARS (repeating cleanly if NUM_BARS differs from 4). |
| [`_build_chord_base`](#build-chord-base) | Build chord-voicing base notes across NUM_BARS for the Keys track (using each bar's chord tones). |
| [`_adapt_bass_to_chords`](#adapt-bass-to-chords) | Adapt a 1-bar bass motif across NUM_BARS so each bar tracks its active chord root smoothly. |
| [`pro_build_section_notes`](#pro-build-section-notes) | Develop a user's 1-bar motif into a full multi-bar section pattern via SPL transform-lanes! |
| [`pro_starter_motif`](#pro-starter-motif) | Starter 1-bar motif sketches (users can also start completely blank and draw note by note). |

## pro_steps

```text
pro_steps()
```

The six Pro Motif Composer steps.

## pro_role_recipes

```text
pro_role_recipes(role)
```

Selectable SPL transform recipes per instrument role.

Table: Parameters of pro_role_recipes

| Parameter | Type | Description |
| --- | --- | --- |
| `role` |  |  |

## pro_arc_presets

```text
pro_arc_presets()
```

Four curated song-development arcs built around the user's hand-written motifs.

## pro_find_recipe

```text
pro_find_recipe(role, recipe_id)
```

Look up a recipe by role + id.

Table: Parameters of pro_find_recipe

| Parameter | Type | Description |
| --- | --- | --- |
| `role` |  |  |
| `recipe_id` |  |  |

## _expand_recipe_lanes

```text
_expand_recipe_lanes(lanes_map, num_bars)
```

Expand a recipe's lane arrays to NUM_BARS (repeating cleanly if NUM_BARS differs from 4).

Table: Parameters of _expand_recipe_lanes

| Parameter | Type | Description |
| --- | --- | --- |
| `lanes_map` |  |  |
| `num_bars` |  |  |

## _build_chord_base

```text
_build_chord_base(num_bars, bar_steps, key_pc, bar_chords)
```

Build chord-voicing base notes across NUM_BARS for the Keys track (using each bar's chord tones).

Table: Parameters of _build_chord_base

| Parameter | Type | Description |
| --- | --- | --- |
| `num_bars` |  |  |
| `bar_steps` |  |  |
| `key_pc` |  |  |
| `bar_chords` |  |  |

## _adapt_bass_to_chords

```text
_adapt_bass_to_chords(motif_notes, num_bars, bar_steps, key_pc, bar_chords)
```

Adapt a 1-bar bass motif across NUM_BARS so each bar tracks its active chord root smoothly.

Table: Parameters of _adapt_bass_to_chords

| Parameter | Type | Description |
| --- | --- | --- |
| `motif_notes` |  |  |
| `num_bars` |  |  |
| `bar_steps` |  |  |
| `key_pc` |  |  |
| `bar_chords` |  |  |

## pro_build_section_notes

```text
pro_build_section_notes(role, motif_notes, num_bars, bar_steps, key_pc, scale_name, bar_chords, recipe_id)
```

Develop a user's 1-bar motif into a full multi-bar section pattern via SPL transform-lanes!

Table: Parameters of pro_build_section_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `role` |  |  |
| `motif_notes` |  |  |
| `num_bars` |  |  |
| `bar_steps` |  |  |
| `key_pc` |  |  |
| `scale_name` |  |  |
| `bar_chords` |  |  |
| `recipe_id` |  |  |

## pro_starter_motif

```text
pro_starter_motif(role, key_pc, scale_name, style_id)
```

Starter 1-bar motif sketches (users can also start completely blank and draw note by note).

Table: Parameters of pro_starter_motif

| Parameter | Type | Description |
| --- | --- | --- |
| `role` |  |  |
| `key_pc` |  |  |
| `scale_name` |  |  |
| `style_id` |  |  |
