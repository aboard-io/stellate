# The sdk library

<!-- reference -->

The sdk library builds a studio: a page of your own with panels, pads, pictures and rules that play the open song. Every function returns a map, and nothing happens until the studio opens.

```text
use "sdk"
```

A studio is a script that ends with `let room = {...}`. Give it a `title`, set `surface: "sdk"`, and put panels in `layout`. The other entries are optional:

- `keep_song: true` works on the open song and leaves its notes in place.
- `track` is the track the studio selects.
- `state` is a map of values that the pads read and change.
- `automation` takes `auto_curve`, `reactions` takes the rules that start with `on_`, and `lesson` takes `sdk_step`.
- `voices` and `effects` set the sounds when the studio opens.
- `keys` takes `on_key`, and `midi_cc` takes `on_cc`.

A picture made with `canvas_view` is measured from 0 to 1: `x` from the left, `y` from the top. A radius is a part of the shorter side. A value that a studio sets, such as a filter, also runs from 0 to 1.

The colours are "amber", "mB", "mO", "play", "rec", "mP", "mG", "g8", "plus", "select", "white" and "g11". A text can hold a word in curly brackets that the studio fills in: `{song}`, `{bpm}`, `{key}`, `{scale}`, `{track}`, `{chord}`, `{beat}`, `{bar}`, or `{state.name}` for a value of the studio.

Table: Functions of sdk

| Function | What it does |
| --- | --- |
| [`split_h`](#split-h) | Puts panels side by side in equal widths. |
| [`split_hw`](#split-hw) | Puts panels side by side, with a share of the width for each. |
| [`split_v`](#split-v) | Stacks panels in equal heights. |
| [`split_vw`](#split-vw) | Stacks panels, with a share of the height for each. |
| [`panel`](#panel) | Puts a frame with a heading round a panel. |
| [`panel_col`](#panel-col) | Puts a frame with a coloured heading round a panel. |
| [`tab`](#tab) | Makes one page for `tabs`. |
| [`tabs`](#tabs) | Shows one page at a time, with a tab for each. |
| [`note_editor`](#note-editor) | Shows the note editor. |
| [`fifths`](#fifths) | Shows the circle of fifths for a chord progression. |
| [`chord_editor`](#chord-editor) | Shows the editor of a chord progression. |
| [`chord_lane`](#chord-lane) | Shows a chord progression as a row of chords in time. |
| [`chord_voices`](#chord-voices) | Shows how the voices of a chord progression move from chord to chord. |
| [`song_form`](#song-form) | Shows the scenes of the song in order. |
| [`synth_face`](#synth-face) | Shows the synthesizer panel of a track. |
| [`chip_macros`](#chip-macros) | Shows the chip macros of a track, the short tables that move its sound. |
| [`rack_view`](#rack-view) | Shows the modular rack of the studio. |
| [`track_knob`](#track-knob) | Names a setting of a track, for a knob, a pad, a rule or an automation lane. |
| [`knob_strip`](#knob-strip) | Shows a row of knobs. |
| [`xy_pad`](#xy-pad) | Shows a pad that sets two values at once as you drag. |
| [`play_keys`](#play-keys) | Shows eight keys in the scale of the song. |
| [`mixer_strip`](#mixer-strip) | Shows a small mixer. |
| [`sound_stage`](#sound-stage) | Shows the tracks on a stage. |
| [`jam_bar`](#jam-bar) | Shows the bar for playing with other people: start, leave, and share the song. |
| [`video_view`](#video-view) | Shows the video of the song. |
| [`action_btn`](#action-btn) | Makes a button that runs a command. |
| [`action_btn_args`](#action-btn-args) | Makes a button that runs a command with arguments. |
| [`action_bar`](#action-bar) | Shows a row of buttons. |
| [`text_block`](#text-block) | Shows lines of text. |
| [`song_knob`](#song-knob) | Names a setting of the whole song, for a knob, a pad, a rule or an automation lane. |
| [`pt`](#pt) | Makes one point of an automation curve. |
| [`auto_curve`](#auto-curve) | Makes an automation lane for the `automation` of the room. |
| [`auto_lane`](#auto-lane) | Shows one automation lane, to draw in. |
| [`auto_lanes`](#auto-lanes) | Shows several automation lanes. |
| [`solar_orbits`](#solar-orbits) | Shows planets whose orbits play rhythms on several tracks. |
| [`subway_map`](#subway-map) | Shows chords as the stations of a map. |
| [`call_response`](#call-response) | Shows a duet: you play a phrase and it answers. |
| [`rhythm_garden`](#rhythm-garden) | Shows a garden of steps, where the notes you plant grow into changing phrases. |
| [`storyboard`](#storyboard) | Shows cards for the moods of a story. |
| [`pocket_play`](#pocket-play) | Shows a small instrument for the fingers: a harp, a ribbon and chord pads. |
| [`on_chord`](#on-chord) | Sets a value each time the song reaches a chord of a kind. |
| [`on_section`](#on-section) | Sets a value each time the song enters a scene. |
| [`on_beat`](#on-beat) | Sets a value again and again while the song plays. |
| [`on_beat_cycle`](#on-beat-cycle) | Steps a setting through a list of values while the song plays. |
| [`on_note`](#on-note) | Sets a value each time a track plays a note. |
| [`sdk_step`](#sdk-step) | Makes one step of a lesson: what to do, a hint, and how the studio knows it was done. |
| [`canvas_view`](#canvas-view) | Shows a picture of your own, made of shapes that can be tapped, dragged and heard. |
| [`draw_line`](#draw-line) | Draws a line. |
| [`draw_ring`](#draw-ring) | Draws a circle in outline. |
| [`draw_text`](#draw-text) | Writes text on the picture. |
| [`pad_circle`](#pad-circle) | Draws a round pad that does something when tapped. |
| [`pad_rect`](#pad-rect) | Draws a rectangular pad that does something when tapped. |
| [`pad_tri`](#pad-tri) | Draws a three-cornered pad that does something when tapped. |
| [`drag_dot`](#drag-dot) | Draws a dot that sets two values as you drag it. |
| [`orbit_dot`](#orbit-dot) | Draws a dot that circles while the song plays, and acts once each time round. |
| [`pendulum_arm`](#pendulum-arm) | Draws a pendulum that swings while the song plays, and acts once in each period. |
| [`act_note`](#act-note) | Plays a note. |
| [`act_scale`](#act-scale) | Plays a note by its place in the scale of the song, so it fits in any key. |
| [`act_chord`](#act-chord) | Plays several notes together. |
| [`act_param`](#act-param) | Sets a knob. |
| [`act_cmd`](#act-cmd) | Runs a command. |
| [`on_beat_note`](#on-beat-note) | Plays through a list of scale notes while the song plays, one at each turn. |
| [`on_beat_euclid`](#on-beat-euclid) | Plays a note in a Euclidean rhythm while the song plays: hits spread as evenly as they can be. |
| [`on_beat_chord`](#on-beat-chord) | Plays through a list of chords while the song plays, one at each turn. |
| [`pad_toggle`](#pad-toggle) | Draws a switch that remembers whether it is on. |
| [`step_grid`](#step-grid) | Draws a grid of steps that plays while the song plays. |
| [`act_set`](#act-set) | Sets a value of the studio. |
| [`act_toggle`](#act-toggle) | Turns a value of the studio on when it is off, and off when it is on. |
| [`act_cycle`](#act-cycle) | Moves a value of the studio to the next in a list. |
| [`act_all`](#act-all) | Runs several actions at once. |
| [`act_write_note`](#act-write-note) | Writes a note into the current pattern of a track. |
| [`act_write_chord`](#act-write-chord) | Adds a chord of four beats to the end of a chord progression. |
| [`act_write_auto`](#act-write-auto) | Adds a point to an automation lane. |
| [`act_clear_pat`](#act-clear-pat) | Removes every note from the current pattern of a track. |
| [`act_commit_grid`](#act-commit-grid) | Writes the steps of a grid into the current pattern of a track. |
| [`act_evolve_grid`](#act-evolve-grid) | Moves a grid on by one generation of the Game of Life, so its rhythm changes by itself. |
| [`on_beat_action`](#on-beat-action) | Runs an action again and again while the song plays. |
| [`voice_patch`](#voice-patch) | Sets the sound of a track when the studio opens. |
| [`voice_spl`](#voice-spl) | Makes the sound of a track with a script when the studio opens. |
| [`effect_insert`](#effect-insert) | Puts an effect on a track when the studio opens. |
| [`effect_spl`](#effect-spl) | Makes an effect on a track with a script when the studio opens. |
| [`audio_scope`](#audio-scope) | Draws bars that rise with the level of the sound. |
| [`euclid_poly`](#euclid-poly) | Draws a Euclidean rhythm as a ring of points, and plays it while the song plays. |
| [`bounce_ball`](#bounce-ball) | Draws a ball that moves while the song plays, and acts each time it meets a wall. |
| [`on_key`](#on-key) | Runs an action when a key of the computer is pressed. |
| [`on_cc`](#on-cc) | Moves a setting with a knob on a MIDI controller. |
| [`act_chord_move`](#act-chord-move) | Changes the chord the studio holds by one step of harmony, and plays it. |
| [`act_chord_set`](#act-chord-set) | Sets the chord the studio holds, and plays it. |
| [`act_transpose`](#act-transpose) | Moves the chord the studio holds up or down, and plays it. |

## split_h

```text
split_h(items)
```

Puts panels side by side in equal widths.

Table: Parameters of split_h

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | The panels, from left to right. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
let room = {title: "TWO UP", surface: "sdk", keep_song: true, layout: split_h([play_keys(0, 4), song_form()])}
say room.layout.kind
```

```result
split_h
```

See also: [`split_hw`](lib-sdk.md#split-hw), [`split_v`](lib-sdk.md#split-v).

## split_hw

```text
split_hw(items, weights)
```

Puts panels side by side, with a share of the width for each.

Table: Parameters of split_hw

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | The panels, from left to right. |
| `weights` | list of numbers | The share of the space for each panel, in the same order. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say split_hw([play_keys(0, 4), mixer_strip([0, 1])], [3, 1])
```

```result
{kind: "split_h", items: [{kind: "keyboard", track: 0, oct: 4}, {kind: "mixer", tracks: [0, 1]}], weights: [3, 1]}
```

See also: [`split_h`](lib-sdk.md#split-h), [`split_vw`](lib-sdk.md#split-vw).

## split_v

```text
split_v(items)
```

Stacks panels in equal heights.

Table: Parameters of split_v

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | The panels, from top to bottom. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say split_v([song_form(), play_keys(1, 3)])
```

```result
{kind: "split_v", items: [{kind: "song_form"}, {kind: "keyboard", track: 1, oct: 3}]}
```

See also: [`split_vw`](lib-sdk.md#split-vw), [`split_h`](lib-sdk.md#split-h).

## split_vw

```text
split_vw(items, weights)
```

Stacks panels, with a share of the height for each.

Table: Parameters of split_vw

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | The panels, from top to bottom. |
| `weights` | list of numbers | The share of the space for each panel, in the same order. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say split_vw([note_editor(0), play_keys(0, 4)], [3, 1])
```

```result
{kind: "split_v", items: [{kind: "note_editor", track: 0}, {kind: "keyboard", track: 0, oct: 4}], weights: [3, 1]}
```

See also: [`split_v`](lib-sdk.md#split-v), [`split_hw`](lib-sdk.md#split-hw).

## panel

```text
panel(title, body)
```

Puts a frame with a heading round a panel.

Table: Parameters of panel

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | The heading. |
| `body` | map | The panel or the layout inside. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say panel("BASS", play_keys(1, 2))
```

```result
{kind: "panel", title: "BASS", body: {kind: "keyboard", track: 1, oct: 2}}
```

See also: [`panel_col`](lib-sdk.md#panel-col), [`tabs`](lib-sdk.md#tabs).

## panel_col

```text
panel_col(title, color, body)
```

Puts a frame with a coloured heading round a panel.

Table: Parameters of panel_col

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | The heading. |
| `color` | string | The name of a colour, such as "amber". |
| `body` | map | The panel or the layout inside. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say panel_col("CHORDS", "mB", fifths(0))
```

```result
{kind: "panel", title: "CHORDS", color: "mB", body: {kind: "fifths", prog: 0}}
```

See also: [`panel`](lib-sdk.md#panel).

## tab

```text
tab(label, body)
```

Makes one page for `tabs`.

Table: Parameters of tab

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | The name on the tab. |
| `body` | map | The panel or the layout on the page. |

Returns: (map) The page.

```spl alone
use "sdk"
say tab("MIX", mixer_strip([0, 1, 2, 3]))
```

```result
{label: "MIX", body: {kind: "mixer", tracks: [0, 1, 2, 3]}}
```

See also: [`tabs`](lib-sdk.md#tabs).

## tabs

```text
tabs(items)
```

Shows one page at a time, with a tab for each.

Table: Parameters of tabs

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | Results of `tab`. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say tabs([tab("PLAY", play_keys(0, 4)), tab("MIX", mixer_strip([0, 1]))])
```

```result
{kind: "tabs", items: [{label: "PLAY", body: {kind: "keyboard", track: 0, oct: 4}}, {label: "MIX", body: {kind: "mixer", tracks: [0, 1]}}]}
```

See also: [`tab`](lib-sdk.md#tab), [`panel`](lib-sdk.md#panel).

## note_editor

```text
note_editor(track)
```

Shows the note editor.

Table: Parameters of note_editor

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track. The editor shows the selected track at present, so set `track` in the room as well. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
let room = {title: "WRITE", surface: "sdk", keep_song: true, track: 1, layout: note_editor(1)}
say room.layout
```

```result
{kind: "note_editor", track: 1}
```

See also: [`play_keys`](lib-sdk.md#play-keys), [`act_write_note`](lib-sdk.md#act-write-note).

## fifths

```text
fifths(prog)
```

Shows the circle of fifths for a chord progression.

Table: Parameters of fifths

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | whole number | The chord progression of the song, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say panel("FIFTHS", fifths(0))
```

```result
{kind: "panel", title: "FIFTHS", body: {kind: "fifths", prog: 0}}
```

See also: [`chord_editor`](lib-sdk.md#chord-editor), [`chord_lane`](lib-sdk.md#chord-lane).

## chord_editor

```text
chord_editor(prog)
```

Shows the editor of a chord progression.

Table: Parameters of chord_editor

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | whole number | The chord progression of the song, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say chord_editor(0)
```

```result
{kind: "chord_editor", prog: 0}
```

See also: [`chord_lane`](lib-sdk.md#chord-lane), [`chord_voices`](lib-sdk.md#chord-voices).

## chord_lane

```text
chord_lane(prog)
```

Shows a chord progression as a row of chords in time.

Table: Parameters of chord_lane

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | whole number | The chord progression of the song, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say split_v([chord_lane(0), play_keys(0, 4)])
```

```result
{kind: "split_v", items: [{kind: "chord_lane", prog: 0}, {kind: "keyboard", track: 0, oct: 4}]}
```

See also: [`chord_editor`](lib-sdk.md#chord-editor), [`fifths`](lib-sdk.md#fifths).

## chord_voices

```text
chord_voices(prog)
```

Shows how the voices of a chord progression move from chord to chord.

Table: Parameters of chord_voices

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | whole number | The chord progression of the song, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say chord_voices(0)
```

```result
{kind: "chord_voices", prog: 0}
```

See also: [`chord_editor`](lib-sdk.md#chord-editor), [`chord_lane`](lib-sdk.md#chord-lane).

## song_form

```text
song_form()
```

Shows the scenes of the song in order.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say panel("FORM", song_form())
```

```result
{kind: "panel", title: "FORM", body: {kind: "song_form"}}
```

See also: [`auto_lane`](lib-sdk.md#auto-lane), [`on_section`](lib-sdk.md#on-section).

## synth_face

```text
synth_face(track)
```

Shows the synthesizer panel of a track.

Table: Parameters of synth_face

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say synth_face(2)
```

```result
{kind: "synth_face", track: 2}
```

See also: [`chip_macros`](lib-sdk.md#chip-macros), [`rack_view`](lib-sdk.md#rack-view).

## chip_macros

```text
chip_macros(track)
```

Shows the chip macros of a track, the short tables that move its sound.

Table: Parameters of chip_macros

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say chip_macros(0)
```

```result
{kind: "chip_macros", track: 0}
```

See also: [`synth_face`](lib-sdk.md#synth-face).

## rack_view

```text
rack_view(track)
```

Shows the modular rack of the studio.

Table: Parameters of rack_view

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track. The view shows the rack that the studio opened, whichever track is given. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say rack_view(2)
```

```result
{kind: "rack", track: 2}
```

See also: [`synth_face`](lib-sdk.md#synth-face), [`use racks`](lib-racks.md).

## track_knob

```text
track_knob(track, param, label)
```

Names a setting of a track, for a knob, a pad, a rule or an automation lane.

Table: Parameters of track_knob

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `param` | string | "cutoff", "res", "drive", "fenv", "glide", "width", "level", "pan" or "send". |
| `label` | string | The words on it. |

Returns: (map) The target.

```spl alone
use "sdk"
say track_knob(1, "cutoff", "FILTER")
```

```result
{track: 1, param: "cutoff", label: "FILTER"}
```

See also: [`song_knob`](lib-sdk.md#song-knob), [`knob_strip`](lib-sdk.md#knob-strip), [`act_param`](lib-sdk.md#act-param).

## knob_strip

```text
knob_strip(items)
```

Shows a row of knobs.

Table: Parameters of knob_strip

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | Results of `track_knob` and `song_knob`. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say knob_strip([track_knob(1, "cutoff", "FILTER"), track_knob(1, "send", "SPACE"), song_knob("bpm", "TEMPO")])
```

```result
{kind: "knobs", items: [{track: 1, param: "cutoff", label: "FILTER"}, {track: 1, param: "send", label: "SPACE"}, {param: "bpm", label: "TEMPO"}]}
```

See also: [`track_knob`](lib-sdk.md#track-knob), [`xy_pad`](lib-sdk.md#xy-pad).

## xy_pad

```text
xy_pad(x_target, y_target)
```

Shows a pad that sets two values at once as you drag.

Table: Parameters of xy_pad

| Parameter | Type | Description |
| --- | --- | --- |
| `x_target` | map | What the left and right movement sets, from `track_knob` or `song_knob`. |
| `y_target` | map | What the up and down movement sets. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say xy_pad(track_knob(1, "cutoff", "FILTER"), track_knob(1, "res", "RES"))
```

```result
{kind: "xy_pad", x: {track: 1, param: "cutoff", label: "FILTER"}, y: {track: 1, param: "res", label: "RES"}}
```

See also: [`drag_dot`](lib-sdk.md#drag-dot), [`knob_strip`](lib-sdk.md#knob-strip).

## play_keys

```text
play_keys(track, oct)
```

Shows eight keys in the scale of the song.

Table: Parameters of play_keys

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `oct` | whole number | The octave of the lowest key. 4 starts at middle C. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say play_keys(1, 2)
```

```result
{kind: "keyboard", track: 1, oct: 2}
```

See also: [`note_editor`](lib-sdk.md#note-editor), [`act_scale`](lib-sdk.md#act-scale).

## mixer_strip

```text
mixer_strip(tracks)
```

Shows a small mixer.

Table: Parameters of mixer_strip

| Parameter | Type | Description |
| --- | --- | --- |
| `tracks` | list of numbers | Up to eight tracks, counted from 0. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say mixer_strip([0, 1, 2, 3])
```

```result
{kind: "mixer", tracks: [0, 1, 2, 3]}
```

See also: [`sound_stage`](lib-sdk.md#sound-stage), [`track_knob`](lib-sdk.md#track-knob).

## sound_stage

```text
sound_stage()
```

Shows the tracks on a stage. Drag one to set its pan and its distance.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say panel("STAGE", sound_stage())
```

```result
{kind: "panel", title: "STAGE", body: {kind: "sound_stage"}}
```

See also: [`mixer_strip`](lib-sdk.md#mixer-strip).

## jam_bar

```text
jam_bar()
```

Shows the bar for playing with other people: start, leave, and share the song.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say split_vw([jam_bar(), play_keys(0, 4)], [1, 8])
```

```result
{kind: "split_v", items: [{kind: "jam_bar"}, {kind: "keyboard", track: 0, oct: 4}], weights: [1, 8]}
```

See also: [`sound_stage`](lib-sdk.md#sound-stage), [`sdk_step`](lib-sdk.md#sdk-step).

## video_view

```text
video_view()
```

Shows the video of the song.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say split_h([video_view(), knob_strip([song_knob("vid.hue", "HUE")])])
```

```result
{kind: "split_h", items: [{kind: "video"}, {kind: "knobs", items: [{param: "vid.hue", label: "HUE"}]}]}
```

See also: [`song_knob`](lib-sdk.md#song-knob).

## action_btn

```text
action_btn(cmd, label)
```

Makes a button that runs a command.

Table: Parameters of action_btn

| Parameter | Type | Description |
| --- | --- | --- |
| `cmd` | string | The id of the command, such as "transport.toggle". |
| `label` | string | The words on it. |

Returns: (map) The button, for `action_bar`.

```spl alone
use "sdk"
say action_btn("edit.undo", "UNDO")
```

```result
{cmd: "edit.undo", label: "UNDO"}
```

See also: [`action_btn_args`](lib-sdk.md#action-btn-args), [`action_bar`](lib-sdk.md#action-bar), [`act_cmd`](lib-sdk.md#act-cmd).

## action_btn_args

```text
action_btn_args(cmd, args, label)
```

Makes a button that runs a command with arguments.

Table: Parameters of action_btn_args

| Parameter | Type | Description |
| --- | --- | --- |
| `cmd` | string | The id of the command. |
| `args` | map | The arguments, such as `{t: 2}`. |
| `label` | string | The words on it. |

Returns: (map) The button, for `action_bar`.

```spl alone
use "sdk"
say action_btn_args("track.select", {t: 2}, "BASS")
```

```result
{cmd: "track.select", args: {t: 2}, label: "BASS"}
```

See also: [`action_btn`](lib-sdk.md#action-btn), [`action_bar`](lib-sdk.md#action-bar).

## action_bar

```text
action_bar(items)
```

Shows a row of buttons.

Table: Parameters of action_bar

| Parameter | Type | Description |
| --- | --- | --- |
| `items` | list | Results of `action_btn` and `action_btn_args`. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say action_bar([action_btn("edit.undo", "UNDO"), action_btn_args("track.select", {t: 0}, "DRUMS")])
```

```result
{kind: "actions", items: [{cmd: "edit.undo", label: "UNDO"}, {cmd: "track.select", args: {t: 0}, label: "DRUMS"}]}
```

See also: [`action_btn`](lib-sdk.md#action-btn), [`pad_rect`](lib-sdk.md#pad-rect).

## text_block

```text
text_block(lines)
```

Shows lines of text.

Table: Parameters of text_block

| Parameter | Type | Description |
| --- | --- | --- |
| `lines` | list of strings | The lines. Words in curly brackets are filled in as the studio runs. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say text_block(["Hold a chord.", "Then open the filter."])
```

```result
{kind: "text", lines: ["Hold a chord.", "Then open the filter."]}
```

See also: [`draw_text`](lib-sdk.md#draw-text), [`panel`](lib-sdk.md#panel).

## song_knob

```text
song_knob(param, label)
```

Names a setting of the whole song, for a knob, a pad, a rule or an automation lane.

Table: Parameters of song_knob

| Parameter | Type | Description |
| --- | --- | --- |
| `param` | string | "bpm" from 60 to 180, "swing" from 50 to 75, "master", "vid.hue" or "vid.bright". |
| `label` | string | The words on it. |

Returns: (map) The target.

```spl alone
use "sdk"
say song_knob("swing", "SWING")
```

```result
{param: "swing", label: "SWING"}
```

See also: [`track_knob`](lib-sdk.md#track-knob), [`knob_strip`](lib-sdk.md#knob-strip).

## pt

```text
pt(bar, val, curve)
```

Makes one point of an automation curve.

Table: Parameters of pt

| Parameter | Type | Description |
| --- | --- | --- |
| `bar` | number | The bar, counted from 0. |
| `val` | number | The value there, 0 to 1. |
| `curve` | string | The way to the next point: "linear", "exp", "log", "smooth", or "step", which holds the value. |

Returns: (map) The point.

```spl alone
use "sdk"
say pt(4, 0.8, "smooth")
```

```result
{bar: 4, val: 0.8, curve: "smooth"}
```

See also: [`auto_curve`](lib-sdk.md#auto-curve), [`act_write_auto`](lib-sdk.md#act-write-auto).

## auto_curve

```text
auto_curve(target, points)
```

Makes an automation lane for the `automation` of the room.

Table: Parameters of auto_curve

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `points` | list | Results of `pt`, in order. |

Returns: (map) The lane.

> **Note:** A song that already has a lane for the same target keeps its own.

```spl alone
use "sdk"
say auto_curve(track_knob(1, "cutoff", "FILTER"), [pt(0, 0.2, "exp"), pt(8, 0.9, "linear")])
```

```result
{target: {track: 1, param: "cutoff", label: "FILTER"}, points: [{bar: 0, val: 0.2, curve: "exp"}, {bar: 8, val: 0.9, curve: "linear"}]}
```

See also: [`pt`](lib-sdk.md#pt), [`auto_lane`](lib-sdk.md#auto-lane).

## auto_lane

```text
auto_lane(target)
```

Shows one automation lane, to draw in.

Table: Parameters of auto_lane

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say auto_lane(track_knob(1, "cutoff", "FILTER"))
```

```result
{kind: "auto_lane", target: {track: 1, param: "cutoff", label: "FILTER"}}
```

See also: [`auto_lanes`](lib-sdk.md#auto-lanes), [`auto_curve`](lib-sdk.md#auto-curve).

## auto_lanes

```text
auto_lanes(targets)
```

Shows several automation lanes.

Table: Parameters of auto_lanes

| Parameter | Type | Description |
| --- | --- | --- |
| `targets` | list | Results of `track_knob` and `song_knob`. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say auto_lanes([track_knob(1, "cutoff", "FILTER"), song_knob("master", "MASTER")])
```

```result
{kind: "auto_lanes", targets: [{track: 1, param: "cutoff", label: "FILTER"}, {param: "master", label: "MASTER"}]}
```

See also: [`auto_lane`](lib-sdk.md#auto-lane).

## solar_orbits

```text
solar_orbits()
```

Shows planets whose orbits play rhythms on several tracks.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say solar_orbits()
```

```result
{kind: "solar_orbits"}
```

See also: [`orbit_dot`](lib-sdk.md#orbit-dot), [`rhythm_garden`](lib-sdk.md#rhythm-garden).

## subway_map

```text
subway_map()
```

Shows chords as the stations of a map. A route through them is a chord progression.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say subway_map()
```

```result
{kind: "subway_map"}
```

See also: [`fifths`](lib-sdk.md#fifths), [`chord_lane`](lib-sdk.md#chord-lane).

## call_response

```text
call_response()
```

Shows a duet: you play a phrase and it answers.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say call_response()
```

```result
{kind: "call_response"}
```

See also: [`pocket_play`](lib-sdk.md#pocket-play), [`play_keys`](lib-sdk.md#play-keys).

## rhythm_garden

```text
rhythm_garden()
```

Shows a garden of steps, where the notes you plant grow into changing phrases.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say rhythm_garden()
```

```result
{kind: "rhythm_garden"}
```

See also: [`solar_orbits`](lib-sdk.md#solar-orbits), [`step_grid`](lib-sdk.md#step-grid).

## storyboard

```text
storyboard()
```

Shows cards for the moods of a story. A card changes the chords, the energy and the tone.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say storyboard()
```

```result
{kind: "storyboard"}
```

See also: [`song_form`](lib-sdk.md#song-form), [`on_section`](lib-sdk.md#on-section).

## pocket_play

```text
pocket_play()
```

Shows a small instrument for the fingers: a harp, a ribbon and chord pads.

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
say pocket_play()
```

```result
{kind: "pocket_play"}
```

See also: [`play_keys`](lib-sdk.md#play-keys), [`call_response`](lib-sdk.md#call-response).

## on_chord

```text
on_chord(match, target, value)
```

Sets a value each time the song reaches a chord of a kind.

Table: Parameters of on_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `match` | string | "minor", "major", "7", "any", or a part of the name of the chord. |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `value` | number | The new value, 0 to 1. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_chord("minor", track_knob(1, "send", "SPACE"), 0.8)
```

```result
{on: "chord", match: "minor", target: {track: 1, param: "send", label: "SPACE"}, value: 0.8}
```

See also: [`on_section`](lib-sdk.md#on-section), [`on_beat`](lib-sdk.md#on-beat).

## on_section

```text
on_section(match, target, value)
```

Sets a value each time the song enters a scene.

Table: Parameters of on_section

| Parameter | Type | Description |
| --- | --- | --- |
| `match` | string | A part of the name of the scene, such as "CHORUS", or "ANY". |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `value` | number | The new value, 0 to 1. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_section("CHORUS", track_knob(1, "cutoff", "FILTER"), 0.9)
```

```result
{on: "section", match: "CHORUS", target: {track: 1, param: "cutoff", label: "FILTER"}, value: 0.9}
```

See also: [`on_chord`](lib-sdk.md#on-chord), [`song_form`](lib-sdk.md#song-form).

## on_beat

```text
on_beat(every, target, value)
```

Sets a value again and again while the song plays.

Table: Parameters of on_beat

| Parameter | Type | Description |
| --- | --- | --- |
| `every` | number | The time between two turns, in beats. 0.25 is a sixteenth and the shortest. |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `value` | number | The new value, 0 to 1. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_beat(4, song_knob("vid.bright", "FLASH"), 1)
```

```result
{on: "beat", every: 4, target: {param: "vid.bright", label: "FLASH"}, value: 1}
```

See also: [`on_beat_cycle`](lib-sdk.md#on-beat-cycle), [`on_beat_action`](lib-sdk.md#on-beat-action).

## on_beat_cycle

```text
on_beat_cycle(every, target, values)
```

Steps a setting through a list of values while the song plays.

Table: Parameters of on_beat_cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `every` | number | The time between two turns, in beats. 0.25 is a sixteenth and the shortest. |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `values` | list of numbers | The values, 0 to 1. After the last it starts over. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_beat_cycle(0.5, track_knob(1, "cutoff", "FILTER"), [0.3, 0.6, 0.9])
```

```result
{on: "beat", every: 0.5, target: {track: 1, param: "cutoff", label: "FILTER"}, values: [0.3, 0.6, 0.9]}
```

See also: [`on_beat`](lib-sdk.md#on-beat), [`act_cycle`](lib-sdk.md#act-cycle).

## on_note

```text
on_note(track, target, value)
```

Sets a value each time a track plays a note.

Table: Parameters of on_note

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. -1 means any track. |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `value` | number | The new value, 0 to 1. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_note(0, song_knob("vid.hue", "HUE"), 0.4)
```

```result
{on: "note", track: 0, target: {param: "vid.hue", label: "HUE"}, value: 0.4}
```

See also: [`on_beat`](lib-sdk.md#on-beat), [`on_chord`](lib-sdk.md#on-chord).

## sdk_step

```text
sdk_step(goal, hint, check)
```

Makes one step of a lesson: what to do, a hint, and how the studio knows it was done.

Table: Parameters of sdk_step

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | What to do. |
| `hint` | string | A line of help. |
| `check` | map | The test. It is one of `{played: true}`, `{notes: 4, track: 1}`, `{chords: 4}`, `{param: "cutoff", track: 1, min: 0.7}`, `{auto_points: 3}`, `{auto_range: 0.4}`, `{jam: true}` or `{reaction: true}`. |

Returns: (map) The step, for the `lesson` of the room.

```spl alone
use "sdk"
say sdk_step("Open the filter", "Drag FILTER to the right", {param: "cutoff", track: 1, min: 0.7})
```

```result
{goal: "Open the filter", say: "Drag FILTER to the right", check: {param: "cutoff", track: 1, min: 0.7}}
```

See also: [`text_block`](lib-sdk.md#text-block), [`use room`](lib-room.md).

## canvas_view

```text
canvas_view(title, shapes)
```

Shows a picture of your own, made of shapes that can be tapped, dragged and heard.

Table: Parameters of canvas_view

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | The heading. |
| `shapes` | list | The shapes, drawn in order, so the last is on top. |

Returns: (map) The panel, for a layout.

```spl alone
use "sdk"
let hit = pad_circle(0.5, 0.5, 0.3, "HIT", "amber", act_note(0, 38, 110))
let room = {title: "ONE PAD", surface: "sdk", keep_song: true, layout: canvas_view("PAD", [hit])}
say len(room.layout.shapes)
```

```result
1
```

See also: [`pad_circle`](lib-sdk.md#pad-circle), [`draw_line`](lib-sdk.md#draw-line), [`step_grid`](lib-sdk.md#step-grid).

## draw_line

```text
draw_line(x1, y1, x2, y2, color)
```

Draws a line.

Table: Parameters of draw_line

| Parameter | Type | Description |
| --- | --- | --- |
| `x1` | number | The start from the left, 0 to 1. |
| `y1` | number | The start from the top, 0 to 1. |
| `x2` | number | The end from the left, 0 to 1. |
| `y2` | number | The end from the top, 0 to 1. |
| `color` | string | The name of a colour, such as "amber". |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say draw_line(0.1, 0.5, 0.9, 0.5, "g8")
```

```result
{shape: "line", x1: 0.1, y1: 0.5, x2: 0.9, y2: 0.5, color: "g8"}
```

See also: [`draw_ring`](lib-sdk.md#draw-ring), [`draw_text`](lib-sdk.md#draw-text).

## draw_ring

```text
draw_ring(cx, cy, r, color)
```

Draws a circle in outline.

Table: Parameters of draw_ring

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` | number | The middle from the left, 0 to 1. |
| `cy` | number | The middle from the top, 0 to 1. |
| `r` | number | The radius, as a part of the shorter side. |
| `color` | string | The name of a colour, such as "amber". |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say draw_ring(0.5, 0.5, 0.35, "mB")
```

```result
{shape: "ring", x: 0.5, y: 0.5, r: 0.35, color: "mB"}
```

See also: [`draw_line`](lib-sdk.md#draw-line), [`pad_circle`](lib-sdk.md#pad-circle).

## draw_text

```text
draw_text(x, y, text, color)
```

Writes text on the picture.

Table: Parameters of draw_text

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The left end of the text, 0 to 1. |
| `y` | number | The height of the text from the top, 0 to 1. |
| `text` | string | The text. Words in curly brackets are filled in as the studio runs. |
| `color` | string | The name of a colour, such as "amber". |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say draw_text(0.05, 0.08, "BEAT GOES HERE", "amber")
```

```result
{shape: "text", x: 0.05, y: 0.08, text: "BEAT GOES HERE", color: "amber"}
```

See also: [`text_block`](lib-sdk.md#text-block), [`draw_line`](lib-sdk.md#draw-line).

## pad_circle

```text
pad_circle(cx, cy, r, label, color, on_tap)
```

Draws a round pad that does something when tapped.

Table: Parameters of pad_circle

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` | number | The middle from the left, 0 to 1. |
| `cy` | number | The middle from the top, 0 to 1. |
| `r` | number | The radius, as a part of the shorter side. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `on_tap` | map | The action for a tap, such as the result of `act_note`. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say pad_circle(0.25, 0.5, 0.15, "KICK", "rec", act_note(0, 36, 120))
```

```result
{shape: "circle", x: 0.25, y: 0.5, r: 0.15, label: "KICK", color: "rec", on_tap: {do: "note", track: 0, midi: 36, vel: 120}}
```

See also: [`pad_rect`](lib-sdk.md#pad-rect), [`pad_tri`](lib-sdk.md#pad-tri), [`act_note`](lib-sdk.md#act-note).

## pad_rect

```text
pad_rect(x, y, w, h, label, color, on_tap)
```

Draws a rectangular pad that does something when tapped.

Table: Parameters of pad_rect

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The left edge, 0 to 1. |
| `y` | number | The top edge, 0 to 1. |
| `w` | number | The width, 0 to 1. |
| `h` | number | The height, 0 to 1. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `on_tap` | map | The action for a tap, such as the result of `act_note`. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say pad_rect(0.05, 0.1, 0.4, 0.2, "Cm", "mB", act_chord(1, [48, 55, 60, 63], 100))
```

```result
{shape: "rect", x: 0.05, y: 0.1, w: 0.4, h: 0.2, label: "Cm", color: "mB", on_tap: {do: "chord", track: 1, notes: [48, 55, 60, 63], vel: 100}}
```

See also: [`pad_circle`](lib-sdk.md#pad-circle), [`pad_toggle`](lib-sdk.md#pad-toggle), [`act_chord`](lib-sdk.md#act-chord).

## pad_tri

```text
pad_tri(x1, y1, x2, y2, x3, y3, label, color, on_tap)
```

Draws a three-cornered pad that does something when tapped.

Table: Parameters of pad_tri

| Parameter | Type | Description |
| --- | --- | --- |
| `x1` | number | The first corner from the left, 0 to 1. |
| `y1` | number | The first corner from the top, 0 to 1. |
| `x2` | number | The second corner from the left. |
| `y2` | number | The second corner from the top. |
| `x3` | number | The third corner from the left. |
| `y3` | number | The third corner from the top. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `on_tap` | map | The action for a tap, such as the result of `act_note`. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say pad_tri(0.2, 0.8, 0.5, 0.2, 0.8, 0.8, "MAJOR", "play", act_chord(1, [60, 64, 67], 100))
```

```result
{shape: "tri", x1: 0.2, y1: 0.8, x2: 0.5, y2: 0.2, x3: 0.8, y3: 0.8, label: "MAJOR", color: "play", on_tap: {do: "chord", track: 1, notes: [60, 64, 67], vel: 100}}
```

See also: [`pad_circle`](lib-sdk.md#pad-circle), [`act_chord_move`](lib-sdk.md#act-chord-move).

## drag_dot

```text
drag_dot(x_target, y_target, label, color)
```

Draws a dot that sets two values as you drag it. It also follows them when they change.

Table: Parameters of drag_dot

| Parameter | Type | Description |
| --- | --- | --- |
| `x_target` | map | What the left and right movement sets, from `track_knob` or `song_knob`. |
| `y_target` | map | What the up and down movement sets. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say drag_dot(track_knob(1, "cutoff", "FILTER"), track_knob(1, "send", "SPACE"), "ORB", "amber")
```

```result
{shape: "dot", x_target: {track: 1, param: "cutoff", label: "FILTER"}, y_target: {track: 1, param: "send", label: "SPACE"}, label: "ORB", color: "amber"}
```

See also: [`xy_pad`](lib-sdk.md#xy-pad), [`track_knob`](lib-sdk.md#track-knob).

## orbit_dot

```text
orbit_dot(cx, cy, r, period, label, color, on_hit)
```

Draws a dot that circles while the song plays, and acts once each time round.

Table: Parameters of orbit_dot

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` | number | The middle from the left, 0 to 1. |
| `cy` | number | The middle from the top, 0 to 1. |
| `r` | number | The radius of the orbit, as a part of the shorter side. |
| `period` | number | The time for one turn, in beats, 0.5 or more. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `on_hit` | map | The action, such as the result of `act_note`. |

Returns: (map) The shape, for `canvas_view`.

> **Note:** A tap on the dot runs the action too.

```spl alone
use "sdk"
say orbit_dot(0.5, 0.5, 0.3, 4, "CLAP", "mP", act_note(0, 39, 100))
```

```result
{shape: "orbit", x: 0.5, y: 0.5, r: 0.3, period: 4, label: "CLAP", color: "mP", on_hit: {do: "note", track: 0, midi: 39, vel: 100}}
```

See also: [`pendulum_arm`](lib-sdk.md#pendulum-arm), [`solar_orbits`](lib-sdk.md#solar-orbits), [`bounce_ball`](lib-sdk.md#bounce-ball).

## pendulum_arm

```text
pendulum_arm(cx, cy, arm, period, label, color, on_hit)
```

Draws a pendulum that swings while the song plays, and acts once in each period.

Table: Parameters of pendulum_arm

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` | number | The pivot from the left, 0 to 1. |
| `cy` | number | The pivot from the top, 0 to 1. |
| `arm` | number | The length of the arm, as a part of the shorter side. |
| `period` | number | The time for one full swing, in beats, 0.5 or more. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `on_hit` | map | The action, such as the result of `act_note`. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say pendulum_arm(0.5, 0.1, 0.6, 2, "BELL", "amber", act_scale(1, 0, 5, 90))
```

```result
{shape: "pendulum", x: 0.5, y: 0.1, r: 0.6, period: 2, label: "BELL", color: "amber", on_hit: {do: "scale_note", track: 1, degree: 0, oct: 5, vel: 90}}
```

See also: [`orbit_dot`](lib-sdk.md#orbit-dot), [`act_scale`](lib-sdk.md#act-scale).

## act_note

```text
act_note(track, midi, vel)
```

Plays a note.

Table: Parameters of act_note

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `midi` | whole number | The note, as a MIDI number from 24 to 108. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

> **Note:** A note outside 24 to 108 goes to the nearest end.

```spl alone
use "sdk"
say act_note(2, 60, 100)
```

```result
{do: "note", track: 2, midi: 60, vel: 100}
```

See also: [`act_scale`](lib-sdk.md#act-scale), [`act_chord`](lib-sdk.md#act-chord), [`act_write_note`](lib-sdk.md#act-write-note).

## act_scale

```text
act_scale(track, degree, oct, vel)
```

Plays a note by its place in the scale of the song, so it fits in any key.

Table: Parameters of act_scale

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `degree` | whole number | The place in the scale, counted from 0. 0 is the root. |
| `oct` | whole number | The octave. 4 starts at middle C. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_scale(1, 4, 4, 100)
```

```result
{do: "scale_note", track: 1, degree: 4, oct: 4, vel: 100}
```

See also: [`act_note`](lib-sdk.md#act-note), [`on_beat_note`](lib-sdk.md#on-beat-note).

## act_chord

```text
act_chord(track, notes, vel)
```

Plays several notes together.

Table: Parameters of act_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `notes` | list of numbers | The notes, as MIDI numbers. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_chord(1, [48, 55, 60, 63], 96)
```

```result
{do: "chord", track: 1, notes: [48, 55, 60, 63], vel: 96}
```

See also: [`act_chord_set`](lib-sdk.md#act-chord-set), [`on_beat_chord`](lib-sdk.md#on-beat-chord), [`act_note`](lib-sdk.md#act-note).

## act_param

```text
act_param(target, value)
```

Sets a knob.

Table: Parameters of act_param

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `value` | number | The new value, 0 to 1. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_param(track_knob(1, "send", "SPACE"), 0.9)
```

```result
{do: "param", target: {track: 1, param: "send", label: "SPACE"}, value: 0.9}
```

See also: [`track_knob`](lib-sdk.md#track-knob), [`song_knob`](lib-sdk.md#song-knob), [`act_write_auto`](lib-sdk.md#act-write-auto).

## act_cmd

```text
act_cmd(cmd, args)
```

Runs a command.

Table: Parameters of act_cmd

| Parameter | Type | Description |
| --- | --- | --- |
| `cmd` | string | The id of the command. |
| `args` | map | The arguments, or `{}`. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_cmd("track.select", {t: 1})
```

```result
{do: "cmd", cmd: "track.select", args: {t: 1}}
```

See also: [`action_btn_args`](lib-sdk.md#action-btn-args), [`act_all`](lib-sdk.md#act-all).

## on_beat_note

```text
on_beat_note(every, track, degrees, oct)
```

Plays through a list of scale notes while the song plays, one at each turn.

Table: Parameters of on_beat_note

| Parameter | Type | Description |
| --- | --- | --- |
| `every` | number | The time between two turns, in beats. 0.25 is a sixteenth and the shortest. |
| `track` | whole number | The track, counted from 0. |
| `degrees` | list of numbers | Places in the scale, counted from 0. After the last it starts over. |
| `oct` | whole number | The octave. 4 starts at middle C. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_beat_note(0.5, 1, [0, 2, 4, 7], 4)
```

```result
{on: "beat", every: 0.5, do: "scale_cycle", track: 1, degrees: [0, 2, 4, 7], oct: 4}
```

See also: [`on_beat_chord`](lib-sdk.md#on-beat-chord), [`act_scale`](lib-sdk.md#act-scale).

## on_beat_euclid

```text
on_beat_euclid(hits, steps, track, midi, vel)
```

Plays a note in a Euclidean rhythm while the song plays: hits spread as evenly as they can be.

Table: Parameters of on_beat_euclid

| Parameter | Type | Description |
| --- | --- | --- |
| `hits` | whole number | The hits in one round. |
| `steps` | whole number | The steps in one round. A step is a sixteenth. |
| `track` | whole number | The track, counted from 0. |
| `midi` | whole number | The note, as a MIDI number from 24 to 108. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_beat_euclid(5, 16, 0, 42, 84)
```

```result
{on: "beat", every: 0.25, do: "euclid", hits: 5, steps: 16, track: 0, midi: 42, vel: 84}
```

See also: [`euclid_poly`](lib-sdk.md#euclid-poly), [`on_beat_note`](lib-sdk.md#on-beat-note).

## on_beat_chord

```text
on_beat_chord(every, track, chords)
```

Plays through a list of chords while the song plays, one at each turn.

Table: Parameters of on_beat_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `every` | number | The time between two turns, in beats. 0.25 is a sixteenth and the shortest. |
| `track` | whole number | The track, counted from 0. |
| `chords` | list | The chords, each a list of MIDI notes. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_beat_chord(4, 1, [[60, 64, 67], [57, 60, 64], [53, 57, 60]])
```

```result
{on: "beat", every: 4, do: "chord_cycle", track: 1, chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60]]}
```

See also: [`act_chord`](lib-sdk.md#act-chord), [`on_beat_note`](lib-sdk.md#on-beat-note).

## pad_toggle

```text
pad_toggle(x, y, w, h, label, color, key, on_tap)
```

Draws a switch that remembers whether it is on.

Table: Parameters of pad_toggle

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The left edge, 0 to 1. |
| `y` | number | The top edge, 0 to 1. |
| `w` | number | The width, 0 to 1. |
| `h` | number | The height, 0 to 1. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `key` | string | The name of the value in the `state` of the studio. |
| `on_tap` | map | The action when it is turned on. Turning it off runs nothing. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say pad_toggle(0.05, 0.4, 0.4, 0.15, "THROW", "rec", "throw", act_param(track_knob(1, "send", "SPACE"), 0.9))
```

```result
{shape: "toggle", x: 0.05, y: 0.4, w: 0.4, h: 0.15, label: "THROW", color: "rec", key: "throw", on_tap: {do: "param", target: {track: 1, param: "send", label: "SPACE"}, value: 0.9}}
```

See also: [`pad_rect`](lib-sdk.md#pad-rect), [`act_toggle`](lib-sdk.md#act-toggle).

## step_grid

```text
step_grid(x, y, w, h, rows, cols, track, notes, color, key)
```

Draws a grid of steps that plays while the song plays. A tap turns a step on or off.

Table: Parameters of step_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The left edge, 0 to 1. |
| `y` | number | The top edge, 0 to 1. |
| `w` | number | The width, 0 to 1. |
| `h` | number | The height, 0 to 1. |
| `rows` | whole number | The rows, 1 to 8. |
| `cols` | whole number | The steps, 1 to 16. A step is a sixteenth. |
| `track` | whole number | The track, counted from 0. |
| `notes` | list of numbers | The MIDI note of each row, from the top. |
| `color` | string | The name of a colour, such as "amber". |
| `key` | string | The name of the value in the `state` of the studio. |

Returns: (map) The shape, for `canvas_view`.

> **Note:** A new grid of three rows and four steps or more starts with a small pattern in it. The grid is separate from the pattern of the track until `act_commit_grid` writes it there.

```spl alone
use "sdk"
say step_grid(0.05, 0.1, 0.9, 0.6, 4, 16, 0, [49, 42, 38, 36], "mG", "beat")
```

```result
{shape: "grid", x: 0.05, y: 0.1, w: 0.9, h: 0.6, rows: 4, cols: 16, track: 0, notes: [49, 42, 38, 36], color: "mG", key: "beat"}
```

See also: [`act_commit_grid`](lib-sdk.md#act-commit-grid), [`act_evolve_grid`](lib-sdk.md#act-evolve-grid).

## act_set

```text
act_set(key, value)
```

Sets a value of the studio.

Table: Parameters of act_set

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name of the value in the `state` of the studio. |
| `value` | any value | The new value. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_set("chord", "Cm")
```

```result
{do: "set", key: "chord", value: "Cm"}
```

See also: [`act_toggle`](lib-sdk.md#act-toggle), [`act_cycle`](lib-sdk.md#act-cycle).

## act_toggle

```text
act_toggle(key)
```

Turns a value of the studio on when it is off, and off when it is on.

Table: Parameters of act_toggle

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name of the value in the `state` of the studio. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_toggle("throw")
```

```result
{do: "toggle", key: "throw"}
```

See also: [`act_set`](lib-sdk.md#act-set), [`pad_toggle`](lib-sdk.md#pad-toggle).

## act_cycle

```text
act_cycle(key, values)
```

Moves a value of the studio to the next in a list. After the last it starts over.

Table: Parameters of act_cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The name of the value in the `state` of the studio. |
| `values` | list | The values, in order. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_cycle("kit", ["DRY", "ROOM", "HALL"])
```

```result
{do: "cycle", key: "kit", values: ["DRY", "ROOM", "HALL"]}
```

See also: [`act_set`](lib-sdk.md#act-set), [`on_beat_cycle`](lib-sdk.md#on-beat-cycle).

## act_all

```text
act_all(actions)
```

Runs several actions at once.

Table: Parameters of act_all

| Parameter | Type | Description |
| --- | --- | --- |
| `actions` | list | The actions, in order. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_all([act_set("chord", "Cm"), act_chord(1, [48, 55, 60, 63], 100)])
```

```result
{do: "all", actions: [{do: "set", key: "chord", value: "Cm"}, {do: "chord", track: 1, notes: [48, 55, 60, 63], vel: 100}]}
```

See also: [`act_cmd`](lib-sdk.md#act-cmd), [`pad_rect`](lib-sdk.md#pad-rect).

## act_write_note

```text
act_write_note(track, step, midi, dur, vel)
```

Writes a note into the current pattern of a track. When that note is already on the step, it is removed.

Table: Parameters of act_write_note

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `step` | whole number | The step, counted from 0. |
| `midi` | whole number | The note, as a MIDI number from 24 to 108. |
| `dur` | number | The length, in steps. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_write_note(1, 0, 48, 2, 100)
```

```result
{do: "write_note", track: 1, step: 0, midi: 48, len: 2, vel: 100}
```

See also: [`act_clear_pat`](lib-sdk.md#act-clear-pat), [`act_commit_grid`](lib-sdk.md#act-commit-grid), [`note.add`](cmd-pattern.md#note-add).

## act_write_chord

```text
act_write_chord(prog, degree, quality)
```

Adds a chord of four beats to the end of a chord progression.

Table: Parameters of act_write_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | whole number | The chord progression of the song, counted from 0. |
| `degree` | number or string | The place of the root in the scale, 0 to 6, or a roman numeral. |
| `quality` | string | The kind of chord, such as "min", "maj" or "7". |

Returns: (map) The action.

```spl alone
use "sdk"
say act_write_chord(0, 3, "min")
```

```result
{do: "write_chord", prog: 0, degree: 3, quality: "min"}
```

See also: [`chord_lane`](lib-sdk.md#chord-lane), [`act_chord`](lib-sdk.md#act-chord).

## act_write_auto

```text
act_write_auto(target, bar, value, curve)
```

Adds a point to an automation lane. It makes the lane when there is none.

Table: Parameters of act_write_auto

| Parameter | Type | Description |
| --- | --- | --- |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |
| `bar` | number | The bar, counted from 0. |
| `value` | number | The value, 0 to 1. 0 is written as 0.5, so use 0.01 for the bottom. |
| `curve` | string | The way to the next point: "linear", "exp", "log", "smooth" or "step". |

Returns: (map) The action.

```spl alone
use "sdk"
say act_write_auto(track_knob(1, "cutoff", "FILTER"), 4, 0.9, "exp")
```

```result
{do: "write_auto", target: {track: 1, param: "cutoff", label: "FILTER"}, bar: 4, value: 0.9, curve: "exp"}
```

See also: [`auto_curve`](lib-sdk.md#auto-curve), [`pt`](lib-sdk.md#pt), [`act_param`](lib-sdk.md#act-param).

## act_clear_pat

```text
act_clear_pat(track)
```

Removes every note from the current pattern of a track.

Table: Parameters of act_clear_pat

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_clear_pat(1)
```

```result
{do: "clear_pat", track: 1}
```

See also: [`act_write_note`](lib-sdk.md#act-write-note), [`act_commit_grid`](lib-sdk.md#act-commit-grid).

## act_commit_grid

```text
act_commit_grid(key, track, notes)
```

Writes the steps of a grid into the current pattern of a track.

Table: Parameters of act_commit_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The key that the `step_grid` was given. |
| `track` | whole number | The track, counted from 0. |
| `notes` | list of numbers | The MIDI note of each row, from the top. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_commit_grid("beat", 0, [49, 42, 38, 36])
```

```result
{do: "commit_grid", key: "beat", track: 0, notes: [49, 42, 38, 36]}
```

See also: [`step_grid`](lib-sdk.md#step-grid), [`act_clear_pat`](lib-sdk.md#act-clear-pat).

## act_evolve_grid

```text
act_evolve_grid(key, rows, cols)
```

Moves a grid on by one generation of the Game of Life, so its rhythm changes by itself.

Table: Parameters of act_evolve_grid

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The key that the `step_grid` was given. |
| `rows` | whole number | The rows of the grid. |
| `cols` | whole number | The steps of the grid. |

Returns: (map) The action.

> **Note:** The edges join up. A grid that dies or stops changing starts again with a small moving shape.

```spl alone
use "sdk"
say on_beat_action(4, act_evolve_grid("beat", 4, 16))
```

```result
{on: "beat", every: 4, action: {do: "evolve_grid", key: "beat", rows: 4, cols: 16}}
```

See also: [`step_grid`](lib-sdk.md#step-grid), [`on_beat_action`](lib-sdk.md#on-beat-action).

## on_beat_action

```text
on_beat_action(every, action)
```

Runs an action again and again while the song plays.

Table: Parameters of on_beat_action

| Parameter | Type | Description |
| --- | --- | --- |
| `every` | number | The time between two turns, in beats. 0.25 is a sixteenth and the shortest. |
| `action` | map | The action. |

Returns: (map) The rule, for the `reactions` of the room.

```spl alone
use "sdk"
say on_beat_action(8, act_cycle("kit", ["DRY", "WET"]))
```

```result
{on: "beat", every: 8, action: {do: "cycle", key: "kit", values: ["DRY", "WET"]}}
```

See also: [`on_beat`](lib-sdk.md#on-beat), [`act_all`](lib-sdk.md#act-all).

## voice_patch

```text
voice_patch(track, preset, cutoff, res, drive, space)
```

Sets the sound of a track when the studio opens.

Table: Parameters of voice_patch

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `preset` | string | The name of a preset, or "" to keep the sound. |
| `cutoff` | number | The filter, 0 to 1. |
| `res` | number | The resonance, 0 to 1. |
| `drive` | number | The drive, 0 to 1. |
| `space` | number | The reverb, 0 to 1. |

Returns: (map) The voice, for the `voices` of the room.

```spl alone
use "sdk"
say voice_patch(1, "", 0.44, 0.56, 0.34, 0.72)
```

```result
{track: 1, preset: "", cutoff: 0.44, res: 0.56, drive: 0.34, space: 0.72}
```

See also: [`voice_spl`](lib-sdk.md#voice-spl), [`effect_insert`](lib-sdk.md#effect-insert).

## voice_spl

```text
voice_spl(track, title, code)
```

Makes the sound of a track with a script when the studio opens.

Table: Parameters of voice_spl

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `title` | string | The name of the sound. |
| `code` | string | The script to run, in SPL. |

Returns: (map) The voice, for the `voices` of the room.

```spl alone
use "sdk"
let code = "use \"gm-bank\"\ndesign.instrument inst=gm_program(12)"
say voice_spl(1, "MARIMBA", code)
```

```result
{track: 1, title: "MARIMBA", spl: "use \"gm-bank\"\ndesign.instrument instrument=gm_program(12)"}
```

See also: [`voice_patch`](lib-sdk.md#voice-patch), [`effect_spl`](lib-sdk.md#effect-spl).

## effect_insert

```text
effect_insert(track, kind, mix, params)
```

Puts an effect on a track when the studio opens.

Table: Parameters of effect_insert

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `kind` | string | The type of insert, such as "TAPE" or "SPRING". |
| `mix` | number | The mix, 0 to 100. |
| `params` | list of numbers | The settings of the effect in order, 0 to 100. |

Returns: (map) The effect, for the `effects` of the room.

```spl alone
use "sdk"
say effect_insert(1, "TAPE", 58, [62, 54, 46, 50])
```

```result
{track: 1, type: "TAPE", mix: 58, params: [62, 54, 46, 50]}
```

See also: [`effect_spl`](lib-sdk.md#effect-spl), [`insert.add`](cmd-insert.md#insert-add).

## effect_spl

```text
effect_spl(track, title, code)
```

Makes an effect on a track with a script when the studio opens.

Table: Parameters of effect_spl

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `title` | string | The name of the effect. |
| `code` | string | The script to run, in SPL. |

Returns: (map) The effect, for the `effects` of the room.

```spl alone
use "sdk"
say effect_spl(1, "SPRINGS", "insert.add t=1 type=\"SPRING\"")
```

```result
{track: 1, title: "SPRINGS", spl: "insert.add track=1 type=\"SPRING\""}
```

See also: [`effect_insert`](lib-sdk.md#effect-insert), [`voice_spl`](lib-sdk.md#voice-spl).

## audio_scope

```text
audio_scope(x, y, w, h, color, label)
```

Draws bars that rise with the level of the sound.

Table: Parameters of audio_scope

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The left edge, 0 to 1. |
| `y` | number | The top edge, 0 to 1. |
| `w` | number | The width, 0 to 1. |
| `h` | number | The height, 0 to 1. |
| `color` | string | The name of a colour, such as "amber". |
| `label` | string | The words on it. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say audio_scope(0.05, 0.8, 0.9, 0.15, "play", "LEVEL")
```

```result
{shape: "scope", x: 0.05, y: 0.8, w: 0.9, h: 0.15, color: "play", label: "LEVEL"}
```

See also: [`canvas_view`](lib-sdk.md#canvas-view), [`euclid_poly`](lib-sdk.md#euclid-poly).

## euclid_poly

```text
euclid_poly(cx, cy, r, steps, hits, track, midi, color, label)
```

Draws a Euclidean rhythm as a ring of points, and plays it while the song plays.

Table: Parameters of euclid_poly

| Parameter | Type | Description |
| --- | --- | --- |
| `cx` | number | The middle from the left, 0 to 1. |
| `cy` | number | The middle from the top, 0 to 1. |
| `r` | number | The radius, as a part of the shorter side. |
| `steps` | whole number | The points round the ring, 3 to 16. A step is a sixteenth. |
| `hits` | whole number | How many of them play, spread as evenly as they can be. |
| `track` | whole number | The track, counted from 0. |
| `midi` | whole number | The note, as a MIDI number from 24 to 108. |
| `color` | string | The name of a colour, such as "amber". |
| `label` | string | The words on it. |

Returns: (map) The shape, for `canvas_view`.

```spl alone
use "sdk"
say euclid_poly(0.5, 0.5, 0.35, 8, 3, 0, 38, "mO", "3 IN 8")
```

```result
{shape: "poly", x: 0.5, y: 0.5, r: 0.35, steps: 8, hits: 3, track: 0, midi: 38, color: "mO", label: "3 IN 8"}
```

See also: [`on_beat_euclid`](lib-sdk.md#on-beat-euclid), [`orbit_dot`](lib-sdk.md#orbit-dot).

## bounce_ball

```text
bounce_ball(x, y, r, vx, vy, label, color, on_hit)
```

Draws a ball that moves while the song plays, and acts each time it meets a wall.

Table: Parameters of bounce_ball

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The start from the left, 0 to 1. |
| `y` | number | The start from the top, 0 to 1. |
| `r` | number | The radius, as a part of the shorter side. |
| `vx` | number | The speed to the right. Below 0 is to the left. |
| `vy` | number | The speed down. Below 0 is up. |
| `label` | string | The words on it. |
| `color` | string | The name of a colour, such as "amber". |
| `on_hit` | map | The action, such as the result of `act_note`. |

Returns: (map) The shape, for `canvas_view`.

> **Note:** A tap on the ball turns it round, a little faster, and runs the action.

```spl alone
use "sdk"
say bounce_ball(0.3, 0.4, 0.06, 0.2, 0.13, "PING", "amber", act_scale(1, 2, 5, 90))
```

```result
{shape: "bounce", x: 0.3, y: 0.4, r: 0.06, vx: 0.2, vy: 0.13, label: "PING", color: "amber", on_hit: {do: "scale_note", track: 1, degree: 2, oct: 5, vel: 90}}
```

See also: [`orbit_dot`](lib-sdk.md#orbit-dot), [`pendulum_arm`](lib-sdk.md#pendulum-arm).

## on_key

```text
on_key(key, action)
```

Runs an action when a key of the computer is pressed.

Table: Parameters of on_key

| Parameter | Type | Description |
| --- | --- | --- |
| `key` | string | The key, such as "q". |
| `action` | map | The action. |

Returns: (map) The rule, for the `keys` of the room.

```spl alone
use "sdk"
say on_key("q", act_note(0, 36, 120))
```

```result
{key: "q", action: {do: "note", track: 0, midi: 36, vel: 120}}
```

See also: [`on_cc`](lib-sdk.md#on-cc), [`act_note`](lib-sdk.md#act-note).

## on_cc

```text
on_cc(cc, target)
```

Moves a setting with a knob on a MIDI controller.

Table: Parameters of on_cc

| Parameter | Type | Description |
| --- | --- | --- |
| `cc` | whole number | The number of the MIDI controller, 0 to 127. |
| `target` | map | What it moves: the result of `track_knob` or `song_knob`. |

Returns: (map) The rule, for the `midi_cc` of the room.

```spl alone
use "sdk"
say on_cc(74, track_knob(1, "cutoff", "FILTER"))
```

```result
{cc: 74, target: {track: 1, param: "cutoff", label: "FILTER"}}
```

See also: [`on_key`](lib-sdk.md#on-key), [`track_knob`](lib-sdk.md#track-knob).

## act_chord_move

```text
act_chord_move(track, move, vel)
```

Changes the chord the studio holds by one step of harmony, and plays it.

Table: Parameters of act_chord_move

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `move` | string | "fifth", "fourth", "tritone", "semitone_up", "semitone_down", "P", "R", "L", "invert" or "inv_down". |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

> **Note:** P turns major into minor on the same root, R goes to the relative chord, and L moves one note by a semitone. The first chord is C major. The notes and the name stay in `state` as `chord_notes` and `chord_name`.

```spl alone
use "sdk"
say act_chord_move(1, "R", 96)
```

```result
{do: "chord_move", track: 1, move: "R", vel: 96}
```

See also: [`act_chord_set`](lib-sdk.md#act-chord-set), [`act_transpose`](lib-sdk.md#act-transpose).

## act_chord_set

```text
act_chord_set(track, notes, vel)
```

Sets the chord the studio holds, and plays it.

Table: Parameters of act_chord_set

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `notes` | list of numbers | The notes, as MIDI numbers. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_chord_set(1, [57, 60, 64], 96)
```

```result
{do: "chord_set", track: 1, notes: [57, 60, 64], vel: 96}
```

See also: [`act_chord_move`](lib-sdk.md#act-chord-move), [`act_chord`](lib-sdk.md#act-chord).

## act_transpose

```text
act_transpose(track, semis, vel)
```

Moves the chord the studio holds up or down, and plays it.

Table: Parameters of act_transpose

| Parameter | Type | Description |
| --- | --- | --- |
| `track` | whole number | The track, counted from 0. |
| `semis` | whole number | The semitones. Below 0 is down. |
| `vel` | number | The velocity, 1 to 127. |

Returns: (map) The action.

```spl alone
use "sdk"
say act_transpose(1, -2, 96)
```

```result
{do: "transpose", track: 1, semis: -2, vel: 96}
```

See also: [`act_chord_move`](lib-sdk.md#act-chord-move), [`act_chord_set`](lib-sdk.md#act-chord-set).

## Related topics

- [Studios and rooms](../studios.md)
- [Panels and controls](../panels.md)
