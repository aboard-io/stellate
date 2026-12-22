# The step-compose library

<!-- reference -->

STEP-COMPOSE: generalizable 516-genre Step-by-Step song composer logic, sibling-genre discovery,.

```text
use "step-compose"
```

It brings in [`transform-lanes`](lib-transform-lanes.md), and their functions work too.

Table: Functions of step-compose

| Function | What it does |
| --- | --- |
| [`guide_steps`](#guide-steps) | The six guided composition steps (generalizable to any genre in the 516-genre catalog). |
| [`quick_genres`](#quick-genres) | Quick-pick genres shown at the top of Step 1. |
| [`_sort_by_bpm`](#sort-by-bpm) | Insertion-sort genre candidates by distance to TARGET_BPM. |
| [`find_sibling_genres`](#find-sibling-genres) | Find up to COUNT musically related sibling/kin genres for GENRE from ALL_GENRES. |
| [`section_start_bar`](#section-start-bar) | Find the bar offset where section SEC_IDX starts. |
| [`featured_section_index`](#featured-section-index) | Pick the best featured audition section (VERSE/CHORUS/DROP/HEAD with most active tracks). |
| [`role_track_index`](#role-track-index) | Resolve track index for a band role (0 drums, 1 bass, 2 keys, 3 lead). |
| [`chord_at_bar_index`](#chord-at-bar-index) | Find which chord index in CHORDS is active at bar BAR_IDX (4 beats per bar). |
| [`compact_sections`](#compact-sections) | Trim an arrangement's sections down to a compact edit (<= MAX_BARS). |
| [`rising_lift_curve`](#rising-lift-curve) | Generate an upward melodic lift lane curve across NUM_BARS. |
| [`step_variation_plan`](#step-variation-plan) | Declarative variation plan for any step of the 516-genre Step-by-Step Composer. |

## guide_steps

```text
guide_steps()
```

The six guided composition steps (generalizable to any genre in the 516-genre catalog).

## quick_genres

```text
quick_genres()
```

Quick-pick genres shown at the top of Step 1.

## _sort_by_bpm

```text
_sort_by_bpm(items, target_bpm)
```

Insertion-sort genre candidates by distance to TARGET_BPM.

Table: Parameters of _sort_by_bpm

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |
| `target_bpm` |  |  |

## find_sibling_genres

```text
find_sibling_genres(genre, all_genres, count)
```

Find up to COUNT musically related sibling/kin genres for GENRE from ALL_GENRES.

Table: Parameters of find_sibling_genres

| Parameter | Type | Description |
| --- | --- | --- |
| `genre` |  |  |
| `all_genres` |  |  |
| `count` |  |  |

## section_start_bar

```text
section_start_bar(sections, sec_idx)
```

Find the bar offset where section SEC_IDX starts.

Table: Parameters of section_start_bar

| Parameter | Type | Description |
| --- | --- | --- |
| `sections` |  |  |
| `sec_idx` |  |  |

## featured_section_index

```text
featured_section_index(sections, scenes)
```

Pick the best featured audition section (VERSE/CHORUS/DROP/HEAD with most active tracks).

Table: Parameters of featured_section_index

| Parameter | Type | Description |
| --- | --- | --- |
| `sections` |  |  |
| `scenes` |  |  |

## role_track_index

```text
role_track_index(tracks, band_members, role_idx)
```

Resolve track index for a band role (0 drums, 1 bass, 2 keys, 3 lead).

Table: Parameters of role_track_index

| Parameter | Type | Description |
| --- | --- | --- |
| `tracks` |  |  |
| `band_members` |  |  |
| `role_idx` |  |  |

## chord_at_bar_index

```text
chord_at_bar_index(chords, bar_idx)
```

Find which chord index in CHORDS is active at bar BAR_IDX (4 beats per bar).

Table: Parameters of chord_at_bar_index

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` |  |  |
| `bar_idx` |  |  |

## compact_sections

```text
compact_sections(sections, max_bars)
```

Trim an arrangement's sections down to a compact edit (<= MAX_BARS).

Table: Parameters of compact_sections

| Parameter | Type | Description |
| --- | --- | --- |
| `sections` |  |  |
| `max_bars` |  |  |

## rising_lift_curve

```text
rising_lift_curve(num_bars)
```

Generate an upward melodic lift lane curve across NUM_BARS.

Table: Parameters of rising_lift_curve

| Parameter | Type | Description |
| --- | --- | --- |
| `num_bars` |  |  |

## step_variation_plan

```text
step_variation_plan(step_id, genre_name, siblings, base_seed, roll, has_alt_prog, alt_prog_name, alt_prog_text)
```

Declarative variation plan for any step of the 516-genre Step-by-Step Composer. Returns a list of recipe maps: {kind, label, sub, badge, seed, genre, ops, fit_strong, ...}.

Table: Parameters of step_variation_plan

| Parameter | Type | Description |
| --- | --- | --- |
| `step_id` |  |  |
| `genre_name` |  |  |
| `siblings` |  |  |
| `base_seed` |  |  |
| `roll` |  |  |
| `has_alt_prog` |  |  |
| `alt_prog_name` |  |  |
| `alt_prog_text` |  |  |
