# Mangle commands

<!-- reference -->

Mangle commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`mangle.add`](#mangle-add) | A mangle. |
| [`mangle.bypass`](#mangle-bypass) | Turn this mangle on. |
| [`mangle.left`](#mangle-left) | Earlier in the chain. |
| [`mangle.param`](#mangle-param) | A mangle setting. |
| [`mangle.remove`](#mangle-remove) | Remove this mangle and its lanes. |
| [`mangle.right`](#mangle-right) | Later in the chain. |
| [`mangle.saveSet`](#mangle-saveset) | Keep this chain of mangles as a set of your own. |
| [`mangle.select`](#mangle-select) | Edit this mangle. |
| [`sdk.builder`](#sdk-builder) | Open the typed drag-and-drop Studio UI Builder & Live SPL Playground. |
| [`sdk.builder.add`](#sdk-builder-add) | Add a typed SDK widget to the studio layout. |
| [`sdk.builder.autofix`](#sdk-builder-autofix) | Automatically repair unknown widget, param, or color names in SPL. |
| [`sdk.builder.close`](#sdk-builder-close) | Exit Studio Builder back to Stellate Studios. |
| [`sdk.builder.codeApply`](#sdk-builder-codeapply) | Live-compile the SPL playground buffer into the studio preview. |
| [`sdk.builder.delete`](#sdk-builder-delete) | Remove the selected widget from the studio. |
| [`sdk.builder.generate`](#sdk-builder-generate) | Generate a live custom SPL studio cartridge from a natural-language description. |
| [`sdk.builder.llmConfig`](#sdk-builder-llmconfig) | Give a language model of your own. The setting stays in this browser. |
| [`sdk.builder.mode`](#sdk-builder-mode) | Switch between DESIGN, CODE + LIVE Playground, and FULL LIVE modes. |
| [`sdk.builder.openSpl`](#sdk-builder-openspl) | Generate SPL script and open it in the SPL Editor. |
| [`sdk.builder.paste`](#sdk-builder-paste) | Paste SPL code from clipboard (or LLM reply) and live-compile it immediately. |
| [`sdk.builder.prompt`](#sdk-builder-prompt) | Copy complete LLM prototyping prompt (live spec + current SPL + diagnostics). |
| [`sdk.builder.redo`](#sdk-builder-redo) | Redo layout change. |
| [`sdk.builder.refine`](#sdk-builder-refine) | Iteratively mutate and extend the current studio from a natural-language prompt. |
| [`sdk.builder.save`](#sdk-builder-save) | Save as SPL Studio on your shelf and launch it live. |
| [`sdk.builder.slot`](#sdk-builder-slot) | Hot-swap between A / B / C live studio prototypes without stopping playback. |
| [`sdk.builder.template`](#sdk-builder-template) | Load a starter Studio layout template. |
| [`sdk.builder.undo`](#sdk-builder-undo) | Undo last layout change. |
| [`sdk.copySpec`](#sdk-copyspec) | Copy the live single-page Stellate SDK prompt contract to clipboard for any LLM. |
| [`sdk.exportFloppy`](#sdk-exportfloppy) | Export this studio as a real drag-and-drop Studio Floppy PNG cartridge. |
| [`sdk.list`](#sdk-list) | List all composable Stellate Studio SDK layout and musical UI components. |
| [`sdk.shareUrl`](#sdk-shareurl) | Encode this studio into a shareable #studios/code/... URL and copy to clipboard. |
| [`sdk.validate`](#sdk-validate) | Check the studio being built and show how to mend what is wrong. |

## mangle.add

```text
mangle.add [op=WHOLE] type=TEXT
```

A mangle.

Table: Arguments of mangle.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `op` | whole number | No |  |  |  |
| `type` | string | Yes |  |  |  |

See also: [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.left`](cmd-mangle.md#mangle-left).

## mangle.bypass

```text
mangle.bypass i=WHOLE [op=WHOLE]
```

Turn this mangle on.

Table: Arguments of mangle.bypass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `op` | whole number | No |  |  |  |

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`mangle.left`](cmd-mangle.md#mangle-left), [`mangle.param`](cmd-mangle.md#mangle-param).

## mangle.left

```text
mangle.left i=WHOLE [op=WHOLE]
```

Earlier in the chain.

Table: Arguments of mangle.left

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `op` | whole number | No |  |  |  |

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.param`](cmd-mangle.md#mangle-param), [`mangle.remove`](cmd-mangle.md#mangle-remove).

## mangle.param

```text
mangle.param i=WHOLE k=TEXT [op=WHOLE] value=WHOLE|TEXT
```

A mangle setting.

Table: Arguments of mangle.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `k` | string | Yes |  |  |  |
| `op` | whole number | No |  |  |  |
| `value` | whole number or string | Yes |  |  |  |

See also: [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.left`](cmd-mangle.md#mangle-left), [`mangle.remove`](cmd-mangle.md#mangle-remove), [`mangle.right`](cmd-mangle.md#mangle-right).

## mangle.remove

```text
mangle.remove i=WHOLE [op=WHOLE]
```

Remove this mangle and its lanes.

Table: Arguments of mangle.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `op` | whole number | No |  |  |  |

See also: [`mangle.left`](cmd-mangle.md#mangle-left), [`mangle.param`](cmd-mangle.md#mangle-param), [`mangle.right`](cmd-mangle.md#mangle-right), [`mangle.saveSet`](cmd-mangle.md#mangle-saveset).

## mangle.right

```text
mangle.right i=WHOLE [op=WHOLE]
```

Later in the chain.

Table: Arguments of mangle.right

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `op` | whole number | No |  |  |  |

See also: [`mangle.param`](cmd-mangle.md#mangle-param), [`mangle.remove`](cmd-mangle.md#mangle-remove), [`mangle.saveSet`](cmd-mangle.md#mangle-saveset), [`mangle.select`](cmd-mangle.md#mangle-select).

## mangle.saveSet

```text
mangle.saveSet value=TEXT
```

Keep this chain of mangles as a set of your own.

Table: Arguments of mangle.saveSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`mangle.remove`](cmd-mangle.md#mangle-remove), [`mangle.right`](cmd-mangle.md#mangle-right), [`mangle.select`](cmd-mangle.md#mangle-select).

## mangle.select

```text
mangle.select i=WHOLE [op=WHOLE]
```

Edit this mangle.

Table: Arguments of mangle.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `op` | whole number | No |  |  |  |

See also: [`mangle.right`](cmd-mangle.md#mangle-right), [`mangle.saveSet`](cmd-mangle.md#mangle-saveset).

## sdk.builder

```text
sdk.builder [fromRoom=WHOLE] [fromPlay=TEXT] [template=TEXT] [mode=TEXT]
```

Open the typed drag-and-drop Studio UI Builder & Live SPL Playground.

Table: Arguments of sdk.builder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `fromRoom` | whole number | No |  |  |  |
| `fromPlay` | string | No |  |  |  |
| `template` | string | No |  |  |  |
| `mode` | string | No |  |  |  |

See also: [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix).

## sdk.builder.add

```text
sdk.builder.add kind=TEXT [side=TEXT]
```

Add a typed SDK widget to the studio layout.

Table: Arguments of sdk.builder.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  |  |
| `side` | string | No |  |  |  |

See also: [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix), [`sdk.builder.close`](cmd-mangle.md#sdk-builder-close).

## sdk.builder.autofix

```text
sdk.builder.autofix
```

Automatically repair unknown widget, param, or color names in SPL.

See also: [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.close`](cmd-mangle.md#sdk-builder-close), [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply).

## sdk.builder.close

```text
sdk.builder.close
```

Exit Studio Builder back to Stellate Studios.

See also: [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix), [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply), [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete).

## sdk.builder.codeApply

```text
sdk.builder.codeApply [src=TEXT]
```

Live-compile the SPL playground buffer into the studio preview.

Table: Arguments of sdk.builder.codeApply

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `src` | string | No |  |  |  |

See also: [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix), [`sdk.builder.close`](cmd-mangle.md#sdk-builder-close), [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete), [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate).

## sdk.builder.delete

```text
sdk.builder.delete [path=TEXT]
```

Remove the selected widget from the studio.

Table: Arguments of sdk.builder.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `path` | string | No |  |  |  |

See also: [`sdk.builder.close`](cmd-mangle.md#sdk-builder-close), [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply), [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig).

## sdk.builder.generate

```text
sdk.builder.generate [idea=TEXT]
```

Generate a live custom SPL studio cartridge from a natural-language description.

Table: Arguments of sdk.builder.generate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `idea` | string | No |  |  |  |

See also: [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply), [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete), [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig), [`sdk.builder.mode`](cmd-mangle.md#sdk-builder-mode).

## sdk.builder.llmConfig

```text
sdk.builder.llmConfig [endpoint=TEXT] [apiKey=TEXT] [model=TEXT] [preset=TEXT] [open=WHOLE]
```

Give a language model of your own. The setting stays in this browser.

Table: Arguments of sdk.builder.llmConfig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `endpoint` | string | No |  |  |  |
| `apiKey` | string | No |  |  |  |
| `model` | string | No |  |  |  |
| `preset` | string | No |  |  |  |
| `open` | whole number | No |  |  |  |

See also: [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete), [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.mode`](cmd-mangle.md#sdk-builder-mode), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl).

## sdk.builder.mode

```text
sdk.builder.mode [mode=TEXT]
```

Switch between DESIGN, CODE + LIVE Playground, and FULL LIVE modes.

Table: Arguments of sdk.builder.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | No |  |  |  |

See also: [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl), [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste).

## sdk.builder.openSpl

```text
sdk.builder.openSpl
```

Generate SPL script and open it in the SPL Editor.

See also: [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig), [`sdk.builder.mode`](cmd-mangle.md#sdk-builder-mode), [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste), [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt).

## sdk.builder.paste

```text
sdk.builder.paste [src=TEXT]
```

Paste SPL code from clipboard (or LLM reply) and live-compile it immediately.

Table: Arguments of sdk.builder.paste

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `src` | string | No |  |  |  |

See also: [`sdk.builder.mode`](cmd-mangle.md#sdk-builder-mode), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl), [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt), [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo).

## sdk.builder.prompt

```text
sdk.builder.prompt
```

Copy complete LLM prototyping prompt (live spec + current SPL + diagnostics).

See also: [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl), [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste), [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo), [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine).

## sdk.builder.redo

```text
sdk.builder.redo
```

Redo layout change.

See also: [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste), [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt), [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save).

## sdk.builder.refine

```text
sdk.builder.refine [idea=TEXT]
```

Iteratively mutate and extend the current studio from a natural-language prompt.

Table: Arguments of sdk.builder.refine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `idea` | string | No |  |  |  |

See also: [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt), [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save), [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot).

## sdk.builder.save

```text
sdk.builder.save
```

Save as SPL Studio on your shelf and launch it live.

See also: [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo), [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot), [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template).

## sdk.builder.slot

```text
sdk.builder.slot slot=WHOLE
```

Hot-swap between A / B / C live studio prototypes without stopping playback.

Table: Arguments of sdk.builder.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |

See also: [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save), [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.template

```text
sdk.builder.template name=TEXT
```

Load a starter Studio layout template.

Table: Arguments of sdk.builder.template

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save), [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.undo

```text
sdk.builder.undo
```

Undo last layout change.

See also: [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot), [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template).

## sdk.copySpec

```text
sdk.copySpec
```

Copy the live single-page Stellate SDK prompt contract to clipboard for any LLM.

See also: [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo), [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy), [`sdk.list`](cmd-mangle.md#sdk-list).

## sdk.exportFloppy

```text
sdk.exportFloppy
```

Export this studio as a real drag-and-drop Studio Floppy PNG cartridge.

See also: [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo), [`sdk.copySpec`](cmd-mangle.md#sdk-copyspec), [`sdk.list`](cmd-mangle.md#sdk-list), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl).

## sdk.list

```text
sdk.list
```

List all composable Stellate Studio SDK layout and musical UI components.

See also: [`sdk.copySpec`](cmd-mangle.md#sdk-copyspec), [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl), [`sdk.validate`](cmd-mangle.md#sdk-validate).

## sdk.shareUrl

```text
sdk.shareUrl
```

Encode this studio into a shareable #studios/code/... URL and copy to clipboard.

See also: [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy), [`sdk.list`](cmd-mangle.md#sdk-list), [`sdk.validate`](cmd-mangle.md#sdk-validate).

## sdk.validate

```text
sdk.validate
```

Check the studio being built and show how to mend what is wrong.

See also: [`sdk.list`](cmd-mangle.md#sdk-list), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl).
