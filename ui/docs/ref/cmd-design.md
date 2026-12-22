# Design commands

<!-- reference -->

Design commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`design.add`](#design-add) | Add node. |
| [`design.addMenu`](#design-addmenu) | Add node. |
| [`design.block.add`](#design-block-add) | Add block. |
| [`design.block.remove`](#design-block-remove) | Delete block. |
| [`design.block.save`](#design-block-save) | Save as block. |
| [`design.code`](#design-code) | Show or hide the instructions compiled from SPL. |
| [`design.control`](#design-control) | Describe a knob on the playing surface. |
| [`design.dsp`](#design-dsp) | Build an editable DSP patch from nodes and cables. |
| [`design.edit`](#design-edit) | Edit design. |
| [`design.formula`](#design-formula) | Edit formula. |
| [`design.hear`](#design-hear) | Play the test buzz through this design. |
| [`design.hearOn`](#design-hearon) | Play the design again each time a knob turns or a cable moves. |
| [`design.instrument`](#design-instrument) | Give the selected operator the instrument a script built. |
| [`design.knob`](#design-knob) | Name knob 1. |
| [`design.listen`](#design-listen) | Switch between the live insert and a separate SPL test signal. |
| [`design.look`](#design-look) | Declare a colourway the rack can wear. |
| [`design.module`](#design-module) | Add a module to the rack. |
| [`design.move`](#design-move) | Move node. |
| [`design.new`](#design-new) | New design. |
| [`design.newMenu`](#design-newmenu) | New design. |
| [`design.open`](#design-open) | Factory designs. |
| [`design.openMenu`](#design-openmenu) | Factory designs. |
| [`design.palette`](#design-palette) | Change the colours of this picture design. |
| [`design.param`](#design-param) | Setting. |
| [`design.path`](#design-path) | Draw the way sound goes through this effect. Click a box to find its line. |
| [`design.pixel`](#design-pixel) | Build a VSE pixel program from named nodes and sockets. |
| [`design.preview`](#design-preview) | Try this effect before applying it. Knobs edit the SPL draft. |
| [`design.prog`](#design-prog) | Design. |
| [`design.program`](#design-program) | Add a program. |
| [`design.rackFind`](#design-rackfind) | Go to a module by its name. |
| [`design.rackFindMenu`](#design-rackfindmenu) | Go to a module by its name. |
| [`design.rackFit`](#design-rackfit) | Show the whole rack at once. |
| [`design.rackLook`](#design-racklook) | Choose the colours of the rack. |
| [`design.rackTake`](#design-racktake) | Take a cable from this output, then choose an input. |
| [`design.rackWide`](#design-rackwide) | Give the rack the whole width of the page. |
| [`design.rackZoom`](#design-rackzoom) | Make the rack bigger or smaller, in per cent. |
| [`design.remove`](#design-remove) | Delete design. |
| [`design.removeNode`](#design-removenode) | Remove node. |
| [`design.rename`](#design-rename) | Rename. |
| [`design.script`](#design-script) | Open in SCRIPT. |
| [`design.select`](#design-select) | Select node. |
| [`design.setting`](#design-setting) | Knob 1. |
| [`design.signal`](#design-signal) | Repeat the test sound through the chip. Play a key to change its pitch. |
| [`design.source`](#design-source) | Keep its SPL. |
| [`design.studio`](#design-studio) | Studio tool. |
| [`design.studioMenu`](#design-studiomenu) | Studio tools and pieces. |
| [`design.studioPiece`](#design-studiopiece) | Studio piece. |
| [`design.text`](#design-text) | Make the design from the text. |
| [`design.textDraft`](#design-textdraft) | The design as SPL. |
| [`design.textRevert`](#design-textrevert) | Back to the design. |
| [`design.tool`](#design-tool) | Design tool. |
| [`design.unwire`](#design-unwire) | Unplug. |
| [`design.use`](#design-use) | Use on DRUMS. |
| [`design.view`](#design-view) | Board. |
| [`design.wire`](#design-wire) | Plug cable. |

## design.add

```text
design.add type=TEXT [x=WHOLE] [y=WHOLE] [id=TEXT] [mod=TEXT] [ins=MAP|TEXT] [outs=MAP|TEXT] [knobs=MAP|TEXT] [face=TEXT] [row=WHOLE]
```

Add node.

Table: Arguments of design.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `type` | string | Yes |  |  |  |
| `x` | whole number | No |  |  |  |
| `y` | whole number | No |  |  |  |
| `id` | string | No |  |  |  |
| `mod` | string | No |  |  |  |
| `ins` | map or string | No |  |  |  |
| `outs` | map or string | No |  |  |  |
| `knobs` | map or string | No |  |  |  |
| `face` | string | No |  |  |  |
| `row` | whole number | No |  |  |  |

See also: [`design.addMenu`](cmd-design.md#design-addmenu), [`design.block.add`](cmd-design.md#design-block-add).

## design.addMenu

```text
design.addMenu
```

Add node.

See also: [`design.add`](cmd-design.md#design-add), [`design.block.add`](cmd-design.md#design-block-add), [`design.block.remove`](cmd-design.md#design-block-remove).

## design.block.add

```text
design.block.add name=TEXT [x=WHOLE] [y=WHOLE]
```

Add block.

Table: Arguments of design.block.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `x` | whole number | No |  |  |  |
| `y` | whole number | No |  |  |  |

See also: [`design.block.remove`](cmd-design.md#design-block-remove), [`design.block.save`](cmd-design.md#design-block-save).

## design.block.remove

```text
design.block.remove name=TEXT
```

Delete block.

Table: Arguments of design.block.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`design.block.add`](cmd-design.md#design-block-add), [`design.block.save`](cmd-design.md#design-block-save).

## design.block.save

```text
design.block.save value=TEXT
```

Save as block.

Table: Arguments of design.block.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.block.add`](cmd-design.md#design-block-add), [`design.block.remove`](cmd-design.md#design-block-remove).

## design.code

```text
design.code
```

Show or hide the instructions compiled from SPL.

See also: [`design.block.remove`](cmd-design.md#design-block-remove), [`design.block.save`](cmd-design.md#design-block-save), [`design.control`](cmd-design.md#design-control), [`design.dsp`](cmd-design.md#design-dsp).

## design.control

```text
design.control k=WHOLE [start=WHOLE] label=TEXT [group=TEXT] [scale=TEXT] [low=NUMBER] [high=NUMBER] [unit=TEXT] [tip=TEXT]
```

Describe a knob on the playing surface.

Table: Arguments of design.control

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `start` | whole number | No |  |  |  |
| `label` | string | Yes |  |  |  |
| `group` | string | No |  |  |  |
| `scale` | string | No |  |  |  |
| `low` | number | No |  |  |  |
| `high` | number | No |  |  |  |
| `unit` | string | No |  |  |  |
| `tip` | string | No |  |  |  |

See also: [`design.block.save`](cmd-design.md#design-block-save), [`design.code`](cmd-design.md#design-code), [`design.dsp`](cmd-design.md#design-dsp), [`design.edit`](cmd-design.md#design-edit).

## design.dsp

```text
design.dsp name=TEXT [about=TEXT] knobs=LIST [defaults=LIST] nodes=LIST wires=LIST
```

Build an editable DSP patch from nodes and cables.

Table: Arguments of design.dsp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `about` | string | No |  |  |  |
| `knobs` | list | Yes |  |  |  |
| `defaults` | list | No |  |  |  |
| `nodes` | list | Yes |  |  |  |
| `wires` | list | Yes |  |  |  |

See also: [`design.code`](cmd-design.md#design-code), [`design.control`](cmd-design.md#design-control), [`design.edit`](cmd-design.md#design-edit), [`design.formula`](cmd-design.md#design-formula).

## design.edit

```text
design.edit value=WHOLE
```

Edit design.

Table: Arguments of design.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.control`](cmd-design.md#design-control), [`design.dsp`](cmd-design.md#design-dsp), [`design.formula`](cmd-design.md#design-formula), [`design.hear`](cmd-design.md#design-hear).

## design.formula

```text
design.formula id=TEXT value=TEXT
```

Edit formula.

Table: Arguments of design.formula

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.dsp`](cmd-design.md#design-dsp), [`design.edit`](cmd-design.md#design-edit), [`design.hear`](cmd-design.md#design-hear), [`design.hearOn`](cmd-design.md#design-hearon).

## design.hear

```text
design.hear [note=WHOLE]
```

Play the test buzz through this design.

Table: Arguments of design.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | No |  |  |  |

See also: [`design.edit`](cmd-design.md#design-edit), [`design.formula`](cmd-design.md#design-formula), [`design.hearOn`](cmd-design.md#design-hearon), [`design.instrument`](cmd-design.md#design-instrument).

## design.hearOn

```text
design.hearOn
```

Play the design again each time a knob turns or a cable moves.

See also: [`design.formula`](cmd-design.md#design-formula), [`design.hear`](cmd-design.md#design-hear), [`design.instrument`](cmd-design.md#design-instrument), [`design.knob`](cmd-design.md#design-knob).

## design.instrument

```text
design.instrument inst=MAP [k=WHOLE]
```

Give the selected operator the instrument a script built.

Table: Arguments of design.instrument

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `inst` | map | Yes |  |  |  |
| `k` | whole number | No |  |  |  |

See also: [`design.hear`](cmd-design.md#design-hear), [`design.hearOn`](cmd-design.md#design-hearon), [`design.knob`](cmd-design.md#design-knob), [`design.listen`](cmd-design.md#design-listen).

## design.knob

```text
design.knob k=WHOLE [start=WHOLE] value=TEXT
```

Name knob 1.

Table: Arguments of design.knob

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `start` | whole number | No |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.hearOn`](cmd-design.md#design-hearon), [`design.instrument`](cmd-design.md#design-instrument), [`design.listen`](cmd-design.md#design-listen), [`design.look`](cmd-design.md#design-look).

## design.listen

```text
design.listen
```

Switch between the live insert and a separate SPL test signal.

See also: [`design.instrument`](cmd-design.md#design-instrument), [`design.knob`](cmd-design.md#design-knob), [`design.look`](cmd-design.md#design-look), [`design.module`](cmd-design.md#design-module).

## design.look

```text
design.look name=TEXT style=TEXT value=MAP|TEXT [wear=TRUE]
```

Declare a colourway the rack can wear.

Table: Arguments of design.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `style` | string | Yes |  |  |  |
| `value` | map or string | Yes |  |  |  |
| `wear` | true or false | No |  |  |  |

See also: [`design.knob`](cmd-design.md#design-knob), [`design.listen`](cmd-design.md#design-listen), [`design.module`](cmd-design.md#design-module), [`design.move`](cmd-design.md#design-move).

## design.module

```text
design.module lib=TEXT fn=TEXT
```

Add a module to the rack.

Table: Arguments of design.module

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lib` | string | Yes |  |  |  |
| `fn` | string | Yes |  |  |  |

See also: [`design.listen`](cmd-design.md#design-listen), [`design.look`](cmd-design.md#design-look), [`design.move`](cmd-design.md#design-move), [`design.new`](cmd-design.md#design-new).

## design.move

```text
design.move id=TEXT x=WHOLE y=WHOLE
```

Move node.

Table: Arguments of design.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `x` | whole number | Yes |  |  |  |
| `y` | whole number | Yes |  |  |  |

See also: [`design.look`](cmd-design.md#design-look), [`design.module`](cmd-design.md#design-module), [`design.new`](cmd-design.md#design-new), [`design.newMenu`](cmd-design.md#design-newmenu).

## design.new

```text
design.new [factory=WHOLE]
```

New design.

Table: Arguments of design.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `factory` | whole number | No |  |  |  |

See also: [`design.module`](cmd-design.md#design-module), [`design.move`](cmd-design.md#design-move), [`design.newMenu`](cmd-design.md#design-newmenu), [`design.open`](cmd-design.md#design-open).

## design.newMenu

```text
design.newMenu
```

New design.

See also: [`design.move`](cmd-design.md#design-move), [`design.new`](cmd-design.md#design-new), [`design.open`](cmd-design.md#design-open), [`design.openMenu`](cmd-design.md#design-openmenu).

## design.open

```text
design.open value=WHOLE [tool=WHOLE]
```

Factory designs.

Table: Arguments of design.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |
| `tool` | whole number | No |  |  |  |

See also: [`design.new`](cmd-design.md#design-new), [`design.newMenu`](cmd-design.md#design-newmenu), [`design.openMenu`](cmd-design.md#design-openmenu), [`design.palette`](cmd-design.md#design-palette).

## design.openMenu

```text
design.openMenu
```

Factory designs.

See also: [`design.newMenu`](cmd-design.md#design-newmenu), [`design.open`](cmd-design.md#design-open), [`design.palette`](cmd-design.md#design-palette), [`design.param`](cmd-design.md#design-param).

## design.palette

```text
design.palette value=WHOLE
```

Change the colours of this picture design.

Table: Arguments of design.palette

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.open`](cmd-design.md#design-open), [`design.openMenu`](cmd-design.md#design-openmenu), [`design.param`](cmd-design.md#design-param), [`design.path`](cmd-design.md#design-path).

## design.param

```text
design.param id=TEXT name=TEXT value=NUMBER
```

Setting.

Table: Arguments of design.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `name` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`design.openMenu`](cmd-design.md#design-openmenu), [`design.palette`](cmd-design.md#design-palette), [`design.path`](cmd-design.md#design-path), [`design.pixel`](cmd-design.md#design-pixel).

## design.path

```text
design.path
```

Draw the way sound goes through this effect. Click a box to find its line.

See also: [`design.palette`](cmd-design.md#design-palette), [`design.param`](cmd-design.md#design-param), [`design.pixel`](cmd-design.md#design-pixel), [`design.preview`](cmd-design.md#design-preview).

## design.pixel

```text
design.pixel name=TEXT nodes=LIST [palette=WHOLE|TEXT] [black=TRUE] [knobs=LIST] [wipe=TRUE]
```

Build a VSE pixel program from named nodes and sockets.

Table: Arguments of design.pixel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `nodes` | list | Yes |  |  |  |
| `palette` | whole number or string | No |  |  |  |
| `black` | true or false | No |  |  |  |
| `knobs` | list | No |  |  |  |
| `wipe` | true or false | No |  |  |  |

See also: [`design.param`](cmd-design.md#design-param), [`design.path`](cmd-design.md#design-path), [`design.preview`](cmd-design.md#design-preview), [`design.prog`](cmd-design.md#design-prog).

## design.preview

```text
design.preview [k=WHOLE] [value=WHOLE] [hit=TRUE] [side=TRUE] [note=WHOLE] [hold=WHOLE] [velocity=WHOLE] [dry=TRUE] [band=WHOLE]
```

Try this effect before applying it. Knobs edit the SPL draft.

Table: Arguments of design.preview

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |
| `value` | whole number | No |  |  |  |
| `hit` | true or false | No |  |  |  |
| `side` | true or false | No |  |  |  |
| `note` | whole number | No |  |  |  |
| `hold` | whole number | No |  |  |  |
| `velocity` | whole number | No |  |  |  |
| `dry` | true or false | No |  |  |  |
| `band` | whole number | No |  |  |  |

See also: [`design.path`](cmd-design.md#design-path), [`design.pixel`](cmd-design.md#design-pixel), [`design.prog`](cmd-design.md#design-prog), [`design.program`](cmd-design.md#design-program).

## design.prog

```text
design.prog value=WHOLE
```

Design.

Table: Arguments of design.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.pixel`](cmd-design.md#design-pixel), [`design.preview`](cmd-design.md#design-preview), [`design.program`](cmd-design.md#design-program), [`design.rackFind`](cmd-design.md#design-rackfind).

## design.program

```text
design.program prog=MAP
```

Add a program.

Table: Arguments of design.program

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `prog` | map | Yes |  |  |  |

See also: [`design.preview`](cmd-design.md#design-preview), [`design.prog`](cmd-design.md#design-prog), [`design.rackFind`](cmd-design.md#design-rackfind), [`design.rackFindMenu`](cmd-design.md#design-rackfindmenu).

## design.rackFind

```text
design.rackFind name=TEXT
```

Go to a module by its name.

Table: Arguments of design.rackFind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`design.prog`](cmd-design.md#design-prog), [`design.program`](cmd-design.md#design-program), [`design.rackFindMenu`](cmd-design.md#design-rackfindmenu), [`design.rackFit`](cmd-design.md#design-rackfit).

## design.rackFindMenu

```text
design.rackFindMenu
```

Go to a module by its name.

See also: [`design.program`](cmd-design.md#design-program), [`design.rackFind`](cmd-design.md#design-rackfind), [`design.rackFit`](cmd-design.md#design-rackfit), [`design.rackLook`](cmd-design.md#design-racklook).

## design.rackFit

```text
design.rackFit
```

Show the whole rack at once.

See also: [`design.rackFind`](cmd-design.md#design-rackfind), [`design.rackFindMenu`](cmd-design.md#design-rackfindmenu), [`design.rackLook`](cmd-design.md#design-racklook), [`design.rackTake`](cmd-design.md#design-racktake).

## design.rackLook

```text
design.rackLook value=TEXT
```

Choose the colours of the rack.

Table: Arguments of design.rackLook

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.rackFindMenu`](cmd-design.md#design-rackfindmenu), [`design.rackFit`](cmd-design.md#design-rackfit), [`design.rackTake`](cmd-design.md#design-racktake), [`design.rackWide`](cmd-design.md#design-rackwide).

## design.rackTake

```text
design.rackTake from=TEXT out=WHOLE
```

Take a cable from this output, then choose an input.

Table: Arguments of design.rackTake

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  |  |
| `out` | whole number | Yes |  |  |  |

See also: [`design.rackFit`](cmd-design.md#design-rackfit), [`design.rackLook`](cmd-design.md#design-racklook), [`design.rackWide`](cmd-design.md#design-rackwide), [`design.rackZoom`](cmd-design.md#design-rackzoom).

## design.rackWide

```text
design.rackWide
```

Give the rack the whole width of the page.

See also: [`design.rackLook`](cmd-design.md#design-racklook), [`design.rackTake`](cmd-design.md#design-racktake), [`design.rackZoom`](cmd-design.md#design-rackzoom), [`design.remove`](cmd-design.md#design-remove).

## design.rackZoom

```text
design.rackZoom value=WHOLE
```

Make the rack bigger or smaller, in per cent.

Table: Arguments of design.rackZoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.rackTake`](cmd-design.md#design-racktake), [`design.rackWide`](cmd-design.md#design-rackwide), [`design.remove`](cmd-design.md#design-remove), [`design.removeNode`](cmd-design.md#design-removenode).

## design.remove

```text
design.remove
```

Delete design.

See also: [`design.rackWide`](cmd-design.md#design-rackwide), [`design.rackZoom`](cmd-design.md#design-rackzoom), [`design.removeNode`](cmd-design.md#design-removenode), [`design.rename`](cmd-design.md#design-rename).

## design.removeNode

```text
design.removeNode id=TEXT
```

Remove node.

Table: Arguments of design.removeNode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`design.rackZoom`](cmd-design.md#design-rackzoom), [`design.remove`](cmd-design.md#design-remove), [`design.rename`](cmd-design.md#design-rename), [`design.script`](cmd-design.md#design-script).

## design.rename

```text
design.rename [about=TEXT] value=TEXT
```

Rename.

Table: Arguments of design.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `about` | string | No |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`design.remove`](cmd-design.md#design-remove), [`design.removeNode`](cmd-design.md#design-removenode), [`design.script`](cmd-design.md#design-script), [`design.select`](cmd-design.md#design-select).

## design.script

```text
design.script
```

Open in SCRIPT.

See also: [`design.removeNode`](cmd-design.md#design-removenode), [`design.rename`](cmd-design.md#design-rename), [`design.select`](cmd-design.md#design-select), [`design.setting`](cmd-design.md#design-setting).

## design.select

```text
design.select id=TEXT
```

Select node.

Table: Arguments of design.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`design.rename`](cmd-design.md#design-rename), [`design.script`](cmd-design.md#design-script), [`design.setting`](cmd-design.md#design-setting), [`design.signal`](cmd-design.md#design-signal).

## design.setting

```text
design.setting k=WHOLE value=WHOLE
```

Knob 1.

Table: Arguments of design.setting

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`design.script`](cmd-design.md#design-script), [`design.select`](cmd-design.md#design-select), [`design.signal`](cmd-design.md#design-signal), [`design.source`](cmd-design.md#design-source).

## design.signal

```text
design.signal [n=WHOLE] [sweep=TRUE]
```

Repeat the test sound through the chip. Play a key to change its pitch.

Table: Arguments of design.signal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | No |  |  |  |
| `sweep` | true or false | No |  |  |  |

See also: [`design.select`](cmd-design.md#design-select), [`design.setting`](cmd-design.md#design-setting), [`design.source`](cmd-design.md#design-source), [`design.studio`](cmd-design.md#design-studio).

## design.source

```text
design.source value=TEXT
```

Keep its SPL.

Table: Arguments of design.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.setting`](cmd-design.md#design-setting), [`design.signal`](cmd-design.md#design-signal), [`design.studio`](cmd-design.md#design-studio), [`design.studioMenu`](cmd-design.md#design-studiomenu).

## design.studio

```text
design.studio [name=TEXT] [card=WHOLE] [tool=WHOLE]
```

Studio tool.

Table: Arguments of design.studio

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  |  |
| `card` | whole number | No |  |  |  |
| `tool` | whole number | No |  |  |  |

See also: [`design.signal`](cmd-design.md#design-signal), [`design.source`](cmd-design.md#design-source), [`design.studioMenu`](cmd-design.md#design-studiomenu), [`design.studioPiece`](cmd-design.md#design-studiopiece).

## design.studioMenu

```text
design.studioMenu
```

Studio tools and pieces.

See also: [`design.source`](cmd-design.md#design-source), [`design.studio`](cmd-design.md#design-studio), [`design.studioPiece`](cmd-design.md#design-studiopiece), [`design.text`](cmd-design.md#design-text).

## design.studioPiece

```text
design.studioPiece card=WHOLE k=WHOLE
```

Studio piece.

Table: Arguments of design.studioPiece

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `card` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`design.studio`](cmd-design.md#design-studio), [`design.studioMenu`](cmd-design.md#design-studiomenu), [`design.text`](cmd-design.md#design-text), [`design.textDraft`](cmd-design.md#design-textdraft).

## design.text

```text
design.text [value=TEXT] [only=TRUE]
```

Make the design from the text.

Table: Arguments of design.text

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  |  |
| `only` | true or false | No |  |  |  |

See also: [`design.studioMenu`](cmd-design.md#design-studiomenu), [`design.studioPiece`](cmd-design.md#design-studiopiece), [`design.textDraft`](cmd-design.md#design-textdraft), [`design.textRevert`](cmd-design.md#design-textrevert).

## design.textDraft

```text
design.textDraft value=TEXT
```

The design as SPL.

Table: Arguments of design.textDraft

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`design.studioPiece`](cmd-design.md#design-studiopiece), [`design.text`](cmd-design.md#design-text), [`design.textRevert`](cmd-design.md#design-textrevert), [`design.tool`](cmd-design.md#design-tool).

## design.textRevert

```text
design.textRevert
```

Back to the design.

See also: [`design.text`](cmd-design.md#design-text), [`design.textDraft`](cmd-design.md#design-textdraft), [`design.tool`](cmd-design.md#design-tool), [`design.unwire`](cmd-design.md#design-unwire).

## design.tool

```text
design.tool value=WHOLE
```

Design tool.

Table: Arguments of design.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.textDraft`](cmd-design.md#design-textdraft), [`design.textRevert`](cmd-design.md#design-textrevert), [`design.unwire`](cmd-design.md#design-unwire), [`design.use`](cmd-design.md#design-use).

## design.unwire

```text
design.unwire to=TEXT in=WHOLE
```

Unplug.

Table: Arguments of design.unwire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | string | Yes |  |  |  |
| `in` | whole number | Yes |  |  |  |

See also: [`design.textRevert`](cmd-design.md#design-textrevert), [`design.tool`](cmd-design.md#design-tool), [`design.use`](cmd-design.md#design-use), [`design.view`](cmd-design.md#design-view).

## design.use

```text
design.use
```

Use on DRUMS.

See also: [`design.tool`](cmd-design.md#design-tool), [`design.unwire`](cmd-design.md#design-unwire), [`design.view`](cmd-design.md#design-view), [`design.wire`](cmd-design.md#design-wire).

## design.view

```text
design.view value=WHOLE
```

Board.

Table: Arguments of design.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`design.unwire`](cmd-design.md#design-unwire), [`design.use`](cmd-design.md#design-use), [`design.wire`](cmd-design.md#design-wire).

## design.wire

```text
design.wire from=TEXT out=WHOLE to=TEXT in=WHOLE
```

Plug cable.

Table: Arguments of design.wire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  |  |
| `out` | whole number | Yes |  |  |  |
| `to` | string | Yes |  |  |  |
| `in` | whole number | Yes |  |  |  |

See also: [`design.use`](cmd-design.md#design-use), [`design.view`](cmd-design.md#design-view).
