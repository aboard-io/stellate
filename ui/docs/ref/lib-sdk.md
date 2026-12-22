# The sdk library

<!-- reference -->

STELLATE STUDIO UI SDK (use "sdk"):.

```text
use "sdk"
```

Table: Functions of sdk

| Function | What it does |
| --- | --- |
| [`split_h`](#split-h) |  |
| [`split_hw`](#split-hw) |  |
| [`split_v`](#split-v) |  |
| [`split_vw`](#split-vw) |  |
| [`panel`](#panel) |  |
| [`panel_col`](#panel-col) |  |
| [`tab`](#tab) |  |
| [`tabs`](#tabs) |  |
| [`note_editor`](#note-editor) |  |
| [`fifths`](#fifths) |  |
| [`chord_editor`](#chord-editor) |  |
| [`chord_lane`](#chord-lane) |  |
| [`chord_voices`](#chord-voices) |  |
| [`song_form`](#song-form) |  |
| [`synth_face`](#synth-face) |  |
| [`chip_macros`](#chip-macros) |  |
| [`rack_view`](#rack-view) |  |
| [`track_knob`](#track-knob) |  |
| [`knob_strip`](#knob-strip) |  |
| [`xy_pad`](#xy-pad) |  |
| [`play_keys`](#play-keys) |  |
| [`mixer_strip`](#mixer-strip) |  |
| [`sound_stage`](#sound-stage) |  |
| [`jam_bar`](#jam-bar) |  |
| [`video_view`](#video-view) |  |
| [`action_btn`](#action-btn) |  |
| [`action_btn_args`](#action-btn-args) |  |
| [`action_bar`](#action-bar) |  |
| [`text_block`](#text-block) |  |
| [`song_knob`](#song-knob) |  |
| [`pt`](#pt) |  |
| [`auto_curve`](#auto-curve) |  |
| [`auto_lane`](#auto-lane) |  |
| [`auto_lanes`](#auto-lanes) |  |
| [`solar_orbits`](#solar-orbits) |  |
| [`subway_map`](#subway-map) |  |
| [`call_response`](#call-response) |  |
| [`rhythm_garden`](#rhythm-garden) |  |
| [`storyboard`](#storyboard) |  |
| [`pocket_play`](#pocket-play) |  |
| [`on_chord`](#on-chord) |  |
| [`on_section`](#on-section) |  |
| [`on_beat`](#on-beat) |  |
| [`on_beat_cycle`](#on-beat-cycle) |  |
| [`on_note`](#on-note) |  |
| [`sdk_step`](#sdk-step) |  |
| [`canvas_view`](#canvas-view) |  |
| [`draw_line`](#draw-line) |  |
| [`draw_ring`](#draw-ring) |  |
| [`draw_text`](#draw-text) |  |
| [`pad_circle`](#pad-circle) |  |
| [`pad_rect`](#pad-rect) |  |
| [`pad_tri`](#pad-tri) |  |
| [`drag_dot`](#drag-dot) |  |
| [`orbit_dot`](#orbit-dot) |  |
| [`pendulum_arm`](#pendulum-arm) |  |
| [`act_note`](#act-note) |  |
| [`act_scale`](#act-scale) |  |
| [`act_chord`](#act-chord) |  |
| [`act_param`](#act-param) |  |
| [`act_cmd`](#act-cmd) |  |
| [`on_beat_note`](#on-beat-note) |  |
| [`on_beat_euclid`](#on-beat-euclid) |  |
| [`on_beat_chord`](#on-beat-chord) |  |
| [`pad_toggle`](#pad-toggle) |  |
| [`step_grid`](#step-grid) |  |
| [`act_set`](#act-set) |  |
| [`act_toggle`](#act-toggle) |  |
| [`act_cycle`](#act-cycle) |  |
| [`act_all`](#act-all) |  |
| [`act_write_note`](#act-write-note) |  |
| [`act_write_chord`](#act-write-chord) |  |
| [`act_write_auto`](#act-write-auto) |  |
| [`act_clear_pat`](#act-clear-pat) |  |
| [`act_commit_grid`](#act-commit-grid) |  |
| [`act_evolve_grid`](#act-evolve-grid) |  |
| [`on_beat_action`](#on-beat-action) |  |
| [`voice_patch`](#voice-patch) |  |
| [`voice_spl`](#voice-spl) |  |
| [`effect_insert`](#effect-insert) |  |
| [`effect_spl`](#effect-spl) |  |
| [`audio_scope`](#audio-scope) |  |
| [`euclid_poly`](#euclid-poly) |  |
| [`bounce_ball`](#bounce-ball) |  |
| [`on_key`](#on-key) |  |
| [`on_cc`](#on-cc) |  |
| [`act_chord_move`](#act-chord-move) |  |
| [`act_chord_set`](#act-chord-set) |  |
| [`act_transpose`](#act-transpose) |  |

## split_h

```text
split_h(items)
```

Table: Parameters of split_h

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |

## split_hw

```text
split_hw(items, weights)
```

Table: Parameters of split_hw

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |
| `weights` |  |  |

## split_v

```text
split_v(items)
```

Table: Parameters of split_v

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |

## split_vw

```text
split_vw(items, weights)
```

Table: Parameters of split_vw

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |
| `weights` |  |  |

## panel

```text
panel(title, body)
```

Table: Parameters of panel

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |
| `body` |  |  |

## panel_col

```text
panel_col(title, color, body)
```

Table: Parameters of panel_col

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |
| `color` |  |  |
| `body` |  |  |

## tab

```text
tab(label, body)
```

Table: Parameters of tab

| Parameter | Type | Description |
| --- | --- | --- |
| `label` |  |  |
| `body` |  |  |

## tabs

```text
tabs(items)
```

Table: Parameters of tabs

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |

## note_editor

```text
note_editor(track)
```

Table: Parameters of note_editor

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |

## fifths

```text
fifths(prog)
```

Table: Parameters of fifths

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |

## chord_editor

```text
chord_editor(prog)
```

Table: Parameters of chord_editor

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |

## chord_lane

```text
chord_lane(prog)
```

Table: Parameters of chord_lane

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |

## chord_voices

```text
chord_voices(prog)
```

Table: Parameters of chord_voices

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |

## song_form

```text
song_form()
```

## synth_face

```text
synth_face(track)
```

Table: Parameters of synth_face

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |

## chip_macros

```text
chip_macros(track)
```

Table: Parameters of chip_macros

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |

## rack_view

```text
rack_view(track)
```

Table: Parameters of rack_view

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |

## track_knob

```text
track_knob(track, param, label)
```

Table: Parameters of track_knob

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `param` |  |  |
| `label` |  |  |

## knob_strip

```text
knob_strip(items)
```

Table: Parameters of knob_strip

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |

## xy_pad

```text
xy_pad(x_target, y_target)
```

Table: Parameters of xy_pad

| Parameter | Type | Description |
| --- | --- | --- |
| `x_target` |  |  |
| `y_target` |  |  |

## play_keys

```text
play_keys(track, oct)
```

Table: Parameters of play_keys

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `oct` |  |  |

## mixer_strip

```text
mixer_strip(tracks)
```

Table: Parameters of mixer_strip

| Parameter | Type | Description |
| --- | --- | --- |
| `tracks` |  |  |

## sound_stage

```text
sound_stage()
```

## jam_bar

```text
jam_bar()
```

## video_view

```text
video_view()
```

## action_btn

```text
action_btn(cmd, label)
```

Table: Parameters of action_btn

| Parameter | Type | Description |
| --- | --- | --- |
| `cmd` |  |  |
| `label` |  |  |

## action_btn_args

```text
action_btn_args(cmd, args, label)
```

Table: Parameters of action_btn_args

| Parameter | Type | Description |
| --- | --- | --- |
| `cmd` |  |  |
| `args` |  |  |
| `label` |  |  |

## action_bar

```text
action_bar(items)
```

Table: Parameters of action_bar

| Parameter | Type | Description |
| --- | --- | --- |
| `items` |  |  |

## text_block

```text
text_block(lines)
```

Table: Parameters of text_block

| Parameter | Type | Description |
| --- | --- | --- |
| `lines` |  |  |

## song_knob

```text
song_knob(param, label)
```

Table: Parameters of song_knob

| Parameter | Type | Description |
| --- | --- | --- |
| `param` |  |  |
| `label` |  |  |

## pt

```text
pt(bar, val, curve)
```

Table: Parameters of pt

| Parameter | Type | Description |
| --- | --- | --- |
| `bar` |  |  |
| `val` |  |  |
| `curve` |  |  |

## auto_curve

```text
auto_curve(target, points)
```

Table: Parameters of auto_curve

| Parameter | Type | Description |
| --- | --- | --- |
| `target` |  |  |
| `points` |  |  |

## auto_lane

```text
auto_lane(target)
```

Table: Parameters of auto_lane

| Parameter | Type | Description |
| --- | --- | --- |
| `target` |  |  |

## auto_lanes

```text
auto_lanes(targets)
```

Table: Parameters of auto_lanes

| Parameter | Type | Description |
| --- | --- | --- |
| `targets` |  |  |

## solar_orbits

```text
solar_orbits()
```

## subway_map

```text
subway_map()
```

## call_response

```text
call_response()
```

## rhythm_garden

```text
rhythm_garden()
```

## storyboard

```text
storyboard()
```

## pocket_play

```text
pocket_play()
```

## on_chord

```text
on_chord(match, target, value)
```

Table: Parameters of on_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `match` |  |  |
| `target` |  |  |
| `value` |  |  |

## on_section

```text
on_section(match, target, value)
```

Table: Parameters of on_section

| Parameter | Type | Description |
| --- | --- | --- |
| `match` |  |  |
| `target` |  |  |
| `value` |  |  |

## on_beat

```text
on_beat(every, target, value)
```

Table: Parameters of on_beat

| Parameter | Type | Description |
| --- | --- | --- |
| `every` |  |  |
| `target` |  |  |
| `value` |  |  |

## on_beat_cycle

```text
on_beat_cycle(every, target, values)
```

Table: Parameters of on_beat_cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `every` |  |  |
| `target` |  |  |
| `values` |  |  |

## on_note

```text
on_note(track, target, value)
```

Table: Parameters of on_note

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `target` |  |  |
| `value` |  |  |

## sdk_step

```text
sdk_step(goal, hint, check)
```

Table: Parameters of sdk_step

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `hint` |  |  |
| `check` |  |  |

## canvas_view

```text
canvas_view(title, shapes)
```

Table: Parameters of canvas_view

| Parameter | Type | Description |
| --- | --- | --- |
| `title` |  |  |
| `shapes` |  |  |

## draw_line

```text
draw_line(x1, y1, x2, y2, color)
```

Table: Parameters of draw_line

| Parameter | Type | Description |
| --- | --- | --- |
| `x1` |  |  |
| `y1` |  |  |
| `x2` |  |  |
| `y2` |  |  |
| `color` |  |  |

## draw_ring

```text
draw_ring(cx, cy, r, color)
```

Table: Parameters of draw_ring

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` |  |  |
| `cy` |  |  |
| `r` |  |  |
| `color` |  |  |

## draw_text

```text
draw_text(x, y, text, color)
```

Table: Parameters of draw_text

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `text` |  |  |
| `color` |  |  |

## pad_circle

```text
pad_circle(cx, cy, r, label, color, on_tap)
```

Table: Parameters of pad_circle

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` |  |  |
| `cy` |  |  |
| `r` |  |  |
| `label` |  |  |
| `color` |  |  |
| `on_tap` |  |  |

## pad_rect

```text
pad_rect(x, y, w, h, label, color, on_tap)
```

Table: Parameters of pad_rect

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `label` |  |  |
| `color` |  |  |
| `on_tap` |  |  |

## pad_tri

```text
pad_tri(x1, y1, x2, y2, x3, y3, label, color, on_tap)
```

Table: Parameters of pad_tri

| Parameter | Type | Description |
| --- | --- | --- |
| `x1` |  |  |
| `y1` |  |  |
| `x2` |  |  |
| `y2` |  |  |
| `x3` |  |  |
| `y3` |  |  |
| `label` |  |  |
| `color` |  |  |
| `on_tap` |  |  |

## drag_dot

```text
drag_dot(x_target, y_target, label, color)
```

Table: Parameters of drag_dot

| Parameter | Type | Description |
| --- | --- | --- |
| `x_target` |  |  |
| `y_target` |  |  |
| `label` |  |  |
| `color` |  |  |

## orbit_dot

```text
orbit_dot(cx, cy, r, period, label, color, on_hit)
```

Table: Parameters of orbit_dot

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` |  |  |
| `cy` |  |  |
| `r` |  |  |
| `period` |  |  |
| `label` |  |  |
| `color` |  |  |
| `on_hit` |  |  |

## pendulum_arm

```text
pendulum_arm(cx, cy, arm, period, label, color, on_hit)
```

Table: Parameters of pendulum_arm

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` |  |  |
| `cy` |  |  |
| `arm` |  |  |
| `period` |  |  |
| `label` |  |  |
| `color` |  |  |
| `on_hit` |  |  |

## act_note

```text
act_note(track, midi, vel)
```

Table: Parameters of act_note

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `midi` |  |  |
| `vel` |  |  |

## act_scale

```text
act_scale(track, degree, oct, vel)
```

Table: Parameters of act_scale

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `degree` |  |  |
| `oct` |  |  |
| `vel` |  |  |

## act_chord

```text
act_chord(track, notes, vel)
```

Table: Parameters of act_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `notes` |  |  |
| `vel` |  |  |

## act_param

```text
act_param(target, value)
```

Table: Parameters of act_param

| Parameter | Type | Description |
| --- | --- | --- |
| `target` |  |  |
| `value` |  |  |

## act_cmd

```text
act_cmd(cmd, args)
```

Table: Parameters of act_cmd

| Parameter | Type | Description |
| --- | --- | --- |
| `cmd` |  |  |
| `args` |  |  |

## on_beat_note

```text
on_beat_note(every, track, degrees, oct)
```

Table: Parameters of on_beat_note

| Parameter | Type | Description |
| --- | --- | --- |
| `every` |  |  |
| `track` |  |  |
| `degrees` |  |  |
| `oct` |  |  |

## on_beat_euclid

```text
on_beat_euclid(hits, steps, track, midi, vel)
```

Table: Parameters of on_beat_euclid

| Parameter | Type | Description |
| --- | --- | --- |
| `hits` |  |  |
| `steps` |  |  |
| `track` |  |  |
| `midi` |  |  |
| `vel` |  |  |

## on_beat_chord

```text
on_beat_chord(every, track, chords)
```

Table: Parameters of on_beat_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `every` |  |  |
| `track` |  |  |
| `chords` |  |  |

## pad_toggle

```text
pad_toggle(x, y, w, h, label, color, key, on_tap)
```

Table: Parameters of pad_toggle

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `label` |  |  |
| `color` |  |  |
| `key` |  |  |
| `on_tap` |  |  |

## step_grid

```text
step_grid(x, y, w, h, rows, cols, track, notes, color, key)
```

Table: Parameters of step_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `rows` |  |  |
| `cols` |  |  |
| `track` |  |  |
| `notes` |  |  |
| `color` |  |  |
| `key` |  |  |

## act_set

```text
act_set(key, value)
```

Table: Parameters of act_set

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `value` |  |  |

## act_toggle

```text
act_toggle(key)
```

Table: Parameters of act_toggle

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |

## act_cycle

```text
act_cycle(key, values)
```

Table: Parameters of act_cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `values` |  |  |

## act_all

```text
act_all(actions)
```

Table: Parameters of act_all

| Parameter | Type | Description |
| --- | --- | --- |
| `actions` |  |  |

## act_write_note

```text
act_write_note(track, step, midi, dur, vel)
```

Table: Parameters of act_write_note

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `step` |  |  |
| `midi` |  |  |
| `dur` |  |  |
| `vel` |  |  |

## act_write_chord

```text
act_write_chord(prog, degree, quality)
```

Table: Parameters of act_write_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` |  |  |
| `degree` |  |  |
| `quality` |  |  |

## act_write_auto

```text
act_write_auto(target, bar, value, curve)
```

Table: Parameters of act_write_auto

| Parameter | Type | Description |
| --- | --- | --- |
| `target` |  |  |
| `bar` |  |  |
| `value` |  |  |
| `curve` |  |  |

## act_clear_pat

```text
act_clear_pat(track)
```

Table: Parameters of act_clear_pat

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |

## act_commit_grid

```text
act_commit_grid(key, track, notes)
```

Table: Parameters of act_commit_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `track` |  |  |
| `notes` |  |  |

## act_evolve_grid

```text
act_evolve_grid(key, rows, cols)
```

Table: Parameters of act_evolve_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `rows` |  |  |
| `cols` |  |  |

## on_beat_action

```text
on_beat_action(every, action)
```

Table: Parameters of on_beat_action

| Parameter | Type | Description |
| --- | --- | --- |
| `every` |  |  |
| `action` |  |  |

## voice_patch

```text
voice_patch(track, preset, cutoff, res, drive, space)
```

Table: Parameters of voice_patch

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `preset` |  |  |
| `cutoff` |  |  |
| `res` |  |  |
| `drive` |  |  |
| `space` |  |  |

## voice_spl

```text
voice_spl(track, title, code)
```

Table: Parameters of voice_spl

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `title` |  |  |
| `code` |  |  |

## effect_insert

```text
effect_insert(track, kind, mix, params)
```

Table: Parameters of effect_insert

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `kind` |  |  |
| `mix` |  |  |
| `params` |  |  |

## effect_spl

```text
effect_spl(track, title, code)
```

Table: Parameters of effect_spl

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `title` |  |  |
| `code` |  |  |

## audio_scope

```text
audio_scope(x, y, w, h, color, label)
```

Table: Parameters of audio_scope

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `w` |  |  |
| `h` |  |  |
| `color` |  |  |
| `label` |  |  |

## euclid_poly

```text
euclid_poly(cx, cy, r, steps, hits, track, midi, color, label)
```

Table: Parameters of euclid_poly

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` |  |  |
| `cy` |  |  |
| `r` |  |  |
| `steps` |  |  |
| `hits` |  |  |
| `track` |  |  |
| `midi` |  |  |
| `color` |  |  |
| `label` |  |  |

## bounce_ball

```text
bounce_ball(x, y, r, vx, vy, label, color, on_hit)
```

Table: Parameters of bounce_ball

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `y` |  |  |
| `r` |  |  |
| `vx` |  |  |
| `vy` |  |  |
| `label` |  |  |
| `color` |  |  |
| `on_hit` |  |  |

## on_key

```text
on_key(key, action)
```

Table: Parameters of on_key

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `action` |  |  |

## on_cc

```text
on_cc(cc, target)
```

Table: Parameters of on_cc

| Parameter | Type | Description |
| --- | --- | --- |
| `cc` |  |  |
| `target` |  |  |

## act_chord_move

```text
act_chord_move(track, move, vel)
```

Table: Parameters of act_chord_move

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `move` |  |  |
| `vel` |  |  |

## act_chord_set

```text
act_chord_set(track, notes, vel)
```

Table: Parameters of act_chord_set

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `notes` |  |  |
| `vel` |  |  |

## act_transpose

```text
act_transpose(track, semis, vel)
```

Table: Parameters of act_transpose

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `semis` |  |  |
| `vel` |  |  |
