# Zoom Atlas quickstart

Display any hierarchy, dataset, or command **Map** as a zoomable **Atlas**, an outline list, or a multi-panel **Studio**. Paper is the default theme. The same data sources, previews, and View editors work across all shells.

Pack the release archive with `npm pack` in the source repository, place it in an empty folder, and serve it locally with Node, npm, and Python 3:

```text
npm install ./zoom-atlas-1.0.0-rc.1.tgz
python3 -m http.server 8000 --bind 127.0.0.1
```

Save this as `index.html` beside the archive. Visit [the local demo](http://127.0.0.1:8000/).
Keep the package together. The map loads CSS and a camera module by relative URL.

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stock</title>
<style>
  body { margin: 0; padding: env(safe-area-inset-top) 0 0 }
  #stock { height: calc(100dvh - env(safe-area-inset-top)) }
</style>
<main id="stock"></main>
<script type="importmap">
{"imports":{"zoom-atlas":"./node_modules/zoom-atlas/ui/lib/atlas/src/index.js"}}
</script>
<script type="module">
// stock.js: the complete app
import { createAtlas, definePlugin, fromRows } from 'zoom-atlas'

export const data = fromRows([
  { id: 'a', name: 'Apples', load: 90 },
  { id: 'b', name: 'Beans', load: 40 }
], { kind: () => 'bin', group: () => ['Market'], size: 'load' })

/** @typedef {import('zoom-atlas').Thing & { data: { load: number } }} Bin */
/** @param {Bin} t */
const say = t => t.data.load + '% full' + (t.data.load > 80 ? ' — High' : '')
const stock = definePlugin({
  name: 'shop/stock', api: 1, version: '1', about: 'Market bins',
  kinds: { bin: {
    name: 'Bin', say,
    draw: { glance(p, /** @type {Bin} */ t) {
      p.rect(0, 0, p.w * t.data.load / 100, 6, { fill: 'accent' })
    } },
    open: { width: 360, height: 240, scroll: 'y',
      mount(box, /** @type {Bin} */ t) {
        const button = document.createElement('button')
        button.className = 'za-b edged'
        const update = (/** @type {Bin} */ item) => { button.textContent = say(item) + ' · Empty bin' }
        update(t)
        button.onclick = () => data.patch(t.id, { data: { load: 0 }, size: 0 })
        box.append(button)
        return { update, close() { button.remove() } }
      }
    }
  } }
})

export const app = createAtlas('#stock', {
  data, use: [stock], shell: 'phone',
  theme: { name: 'market', from: 'paper', color: { accent: '#003951' },
    modes: { dark: { color: { accent: '#83b6d2' } } } },
  rules: [{ kind: 'bin', where: { field: 'data.load', over: 80 },
    set: { edge: 'warn', edgeWidth: 3 } }]
})
</script>
</html>
```

Expand Market. Apples has a warning stripe and says High. Open Apples.
Use More to switch to Classic or Map. Empty the bin and close it.
The amount changes to zero in memory. Reload to start again.
Use Tab, arrow keys and Enter, or tap the names. Map has a List button.

## Recipes

### Show a command Map

Call `createCommandAtlas(element, engine)` with a `command-graph` engine or an existing `CommandMap`. Every public command gets a node grouped by owner. Navigating to a command inspects its help and input schema without executing it; submitting the form validates live arguments and reports either the result or a refusal reason. The engine or map supplies undo/redo history (an explicit `history` option overrides it). Call `app.destroy()` to detach the UI.

When passing an engine, supply `placements` (an array or function) to select, order, group, rename, or pre-bind controls. For example, `{ key: 'twice', command: 'beat:repeat', group: 'Rhythm', bind: { value: 2 } }` creates a zero-field action button at a stable key. When passing a prebuilt `CommandMap`, define placements when creating the map. To customize drawing or editing for specific placements, pass a plugin in `use` and return its kind from `kind(item)`; the plugin receives the `MapItem` as `thing.data`. Calling `app.commandMap.run(key, values)` runs the exact same validation checks as the built-in form.

For headless testing in Node, import `fromCommands` and `laid` from `zoom-atlas/core`. Inspect `data.commandMap.read()`, check geometry with `laid(data, { aspect })`, run commands through `data.commandMap.run(...)`, and verify state. Close the layout and call `data.close()` to detach subscriptions.

### Give a Map more than one View

A **View** is a named representation of some part of the Map and its current state. Declare Views with stable keys, translated labels, and optional placement selections (keys or predicates). Selections may overlap. Zoom Atlas places each View on the map, mounts its editor when entered, and manages focus, navigation, suspension, and cleanup. Views never own a copy of application state—the command engine owns rules and undo history.

Take the beat example in the README. The first view generates the whole
editor. The second one draws the current pattern and edits it via the very
same command.

```js
import { createEngine, part } from 'zoom-atlas/graph'
import { createCommandAtlas } from 'zoom-atlas'

const engine = createEngine({ parts: [part({
  name: 'beat', state: { n: 2 },
  commands: {
    repeat: {
      label: 'Repeats', doc: 'Set the number of repeats',
      input: { type: 'integer', minimum: 1, maximum: 16, default: 4 },
      does: (ctx, n) => ({ set: { n }, back: [['repeat', ctx.state.n]] })
    }
  }
})] })
const views = [
  { key: 'controls', label: 'Rhythm', select: ['beat:repeat'] },
  {
    key: 'dots', label: 'Pattern', select: ['beat:repeat'],
    observe: () => ({ count: engine.slices.beat.n }),
    mount(box, commands, host, { thing }) {
      const button = document.createElement('button')
      button.type = 'button'
      box.append(button)
      function update(t) {
        const n = t.data.state.count
        button.textContent = '● '.repeat(n)
        button.setAttribute('aria-label', n + ' beats. Add a beat')
        button.disabled = n >= 16
        button.onclick = () => commands.run('beat:repeat', { value: n + 1 })
      }
      update(thing)
      return { update, close() { button.remove() } }
    }
  }
]
const app = createCommandAtlas('#studio', engine, { views, open: ['dots'] })
```

In the map shell, approach a view to snap into its editor. A pinch outward
or Ctrl/Cmd-wheel reveals the map at the previous camera. A short pull
springs back. Set `near: false` for explicit opening only. An editor with its
own scale, such as notation, sets `zoom: 'both'`, handles its own zoom and
returns `'start'` from `atEdge('zoom')` at its minimum. Atlas can then take
the rest of the gesture. Use `keep()` and `was.kept` for local scroll or scale,
`rest()` and `wake()` for drawing, and `close()` for cleanup. Keep the selected
measure in the app if the note grid and notation should follow one another.

Use `draw` for a custom preview and `mount` for an editor. Each is optional.
The preview and `update` see `thing.data.items` and the optional, JSON-valued
`thing.data.state` from `observe`. Read only the relevant state there. Use
`fromCommands(engine, { views })` to rehearse without mounting anything.
Both it and the live app expose `commandView(key)` for reading and running
that subset. A stale control loses access when its selection changes.
These views are places in the map. The separate `Plugin.views` API adds
regions to the shell itself, such as the bar and list.

### Compile a Studio for a Goal

Pass a `CompiledMap` created with `compileMap` from `zoom-atlas/graph` to `createCommandAtlas`. Its `viewPlan` declares stable View destinations with keys, labels, and command groups. Atlas creates one View per entry (defaulting to one per initial group if `views` is omitted). Passing `views` explicitly to `createCommandAtlas` overrides the compiled plan.

For a print shop, an operator needs a copy count, margins and paper size.
The proof shows the many labels that will be printed from those few inputs.
A compiler for a mailing list might reuse the same proof renderer.

```js
import { compileMap, createEngine, part } from 'zoom-atlas/graph'
import { createCommandAtlas } from 'zoom-atlas'

const engine = createEngine({ parts: [part({
  name: 'sheet', state: { copies: 30, margin: 5 },
  commands: {
    copies: { doc: 'Labels on the sheet', input: { type: 'integer', minimum: 1, maximum: 60 },
      does: (ctx, copies) => ({ set: { copies }, back: [['copies', ctx.state.copies]] }) },
    margin: { doc: 'Margin in millimeters', input: { type: 'number', minimum: 0, maximum: 20 },
      does: (ctx, margin) => ({ set: { margin }, back: [['margin', ctx.state.margin]] }) }
  }
})] })
const map = compileMap(engine, {
  project: () => [
    { key: 'margin', command: 'sheet:margin', group: 'Page' },
    { key: 'copies', command: 'sheet:copies', group: 'Label' }
  ],
  views: [
    { key: 'layout', label: 'Page setup', groups: ['Page'] },
    { key: 'proof', label: 'Print proof', groups: ['Page', 'Label'], role: 'proof' }
  ]
})
const app = createCommandAtlas('#shop', map, {
  open: ['layout'],
  renderers: {
    proof: {
      mount(box, commands) {
        const sheet = document.createElement('p')
        box.append(sheet)
        const update = () => { sheet.textContent = commands.read().map(c => c.label).join(', ') }
        update()
        return { update, close() { sheet.remove() } }
      }
    }
  }
})
```

Here the host supplies the placements and the optional sheet renderer. The
standard form works before that renderer exists.
The same placement can appear in both views. An editor receives a live map
scoped to its groups. Check the scope again after changes. Allow the host to
refuse an edit even when the old preview showed it as available.

A few lessons from building a genre editor that compiles patterns into a song
also apply to a template, a batch image processor or a report designer.

* Choose the unit of authorship first. Give repeated output its own inspection
  view. Editing every output copy individually makes the rules disappear.
* Keep the view identities stable across edits. Re-read the controls when the
  source changes. Remount for a different set of views. Preserve the user's
  focus, scroll position and local zoom across updates.
* Let the host own continuous work. A preview can swap at a frame or a bar
  boundary while an old result remains usable. Zooming into a view, closing
  it or redrawing its controls should never start a build or commit output.
* Rehearse the task through `fromCommands(map)` with no page. Compare
  `commandView(key)` with the mounted scope, try a stale action, undo it
  from another view and check the actual output. A passing layout test
  says little about the quality of a print or a performance.

### Show an invoice without writing a window

Pass this plug-in in `use`. Give an item `kind: 'invoice'` and
`data: { customer: 'Ada', total: '€90' }`. The map previews the sheet.
Open it from the list to read every field.

```js
import { definePlugin } from 'zoom-atlas'

/** @typedef {import('zoom-atlas').Thing & { data: { customer: string, total: string } }} Invoice */
export default definePlugin({
  name: 'shop/billing', version: '1', api: 1, about: 'Invoices',
  kinds: { invoice: {
    name: 'Invoice', say: (/** @type {Invoice} */ t) => t.data.total,
    read: (_, /** @type {Invoice} */ t) => ({
      name: t.name, parts: [],
      facts: [['Customer', t.data.customer], ['Total', t.data.total]]
    })
  } }
})
```

### What comes first in a folder

A folder called Hymns held 225 pieces. The first screen showed a mass,
an opera composer and a symphony. A visitor said that no hymns showed up.

Give each row two scores. Put the best examples first. Use liking to break
ties. Check the first ten names in each folder with the real collection.

```js
import { fromRows } from 'zoom-atlas'
import { find } from 'zoom-atlas/parts'

/** @typedef {{ name: string, fit: number, stars: number }} Song */
const songs = [
  { name: 'Mass', fit: 1, stars: 5 },
  { name: 'Morning hymn', fit: 2, stars: 3 },
  { name: 'Evening hymn', fit: 2, stars: 4 }
]
const data = fromRows(songs, {
  group: () => ['Hymns'], sort: find.typical((/** @type {Song} */ s) => s.fit, (/** @type {Song} */ s) => s.stars)
})
const first = await data.children('Hymns', {
  from: 0, limit: 10, signal: new AbortController().signal
})
export const names = first.items.map(t => t.name) // Evening hymn, Morning hymn, Mass
```

### Load one page at a time

Use the returned source as `data`. Replace the array slice with a server call.
Pass `signal` to fetch. Return stable IDs. Increase `rev` when membership or order changes.

```js
import { fromPages } from 'zoom-atlas'

const rows = [{ id: 'a', name: 'Apples' }]
export const source = fromPages(async (id, { from, limit, signal }) => {
  signal.throwIfAborted()
  const all = id === '/' ? rows : []
  return { items: all.slice(from, from + limit), total: all.length, rev: 1 }
}, {
  async get(ids) { return rows.filter(t => ids.includes(t.id)) },
  async locate(id) {
    const at = rows.findIndex(t => t.id === id)
    return at < 0 ? null : { path: ['/'], at }
  }
})
```

### Start in a custom shell

Pass this object as `shell`. The top bar stays in place while an item opens.
Below 600 scaled pixels Phone takes over. Use `view: 'list'` for a tree.

```js
import { defineShell } from 'zoom-atlas'

export default defineShell({
  name: 'workspace', area: ['bar', 'main'], columns: ['*'], rows: ['auto', '*'],
  regions: { bar: { view: 'bar' }, main: { view: 'map' } },
  layers: { window: { over: 'main', size: 'all', from: 'place' } },
  routes: [{ to: 'window' }],
  narrow: [{ under: 600, shell: 'phone' }]
})
```

### Check a theme without a page

Use package imports in Node or a bundler. In plain HTML add any subpaths
you use to the import map. Their files are listed in the package exports.

```js
import { check, look } from 'zoom-atlas/core'
import { tell } from 'zoom-atlas/check'

const theme = { name: 'slate', color: { track: '#777777' }, modes: { dark: {} } }
export const report = tell(await check(theme))
export const repaired = look(theme).names['on-track']
```

### Show a bill or any XML

`ui/lib/atlas/src/page/demo/any.html` demonstrates this and the next three recipes live (append `?show=bill`, `sound`, `agents`, or `commands` when serving the repository root).

Numbered or headed elements become items; intervening text nodes are preserved as items too. With `zoom-atlas/flow`, internal document cross-references are drawn as connecting lines.

```js
import { createAtlas } from 'zoom-atlas'
import flow from 'zoom-atlas/flow'
import { fromXML } from 'zoom-atlas/xml'

/** @param {string} bill */
export const show = async bill =>
  createAtlas('#bill', { data: fromXML(await (await fetch(bill)).text()), use: [flow] })
```

### Show dependencies and data flow

Give items `data: { to: ['id'] }` to express directed edges. Upstream items sit before downstream items—left-to-right on wide screens and top-to-bottom on phones. Cycles are handled automatically. Each row is ordered so that few lines cross, and an item keeps its place in that order as others come and go.

```js
import { createAtlas } from 'zoom-atlas'
import flow from 'zoom-atlas/flow'

export const app = createAtlas('#sound', { use: [flow], data: [
  { id: 'voice', name: 'Voice', data: { to: ['mixer'] } },
  { id: 'drums', name: 'Drums', data: { to: ['mixer'] } },
  { id: 'mixer', name: 'Mixer' }
] })
```

### Stream live events

Send rows as newline-delimited JSON or async iterable items. Repeating an existing `id` updates that item in place; `up` sets its parent; `{ "id": "a", "gone": true }` removes it.

```js
import { createAtlas } from 'zoom-atlas'
import { fromStream } from 'zoom-atlas/stream'

/** @param {string} from */
export async function watch(from) {
  const { body } = await fetch(from)
  if (!body) throw Error('Nothing comes from ' + from)
  const data = fromStream(body, { top: 'Agents' })
  data.ended.catch(why => console.error('The stream has ended', why))
  return createAtlas('#agents', { data })
}
```

### Explore a database

```text
node tools/atlas/spaces/db.mjs shop.sqlite
node tools/atlas/spaces/db.mjs postgres://localhost/shop
```

Tables stand in the order of their foreign keys. A row opens as a sheet, with
its keys as links and the rows that lead to it. What changes shows within a
second or so. It listens on this machine alone and only reads. Node has SQLite,
and Postgres is asked by `psql`.

In a server of your own, `fromSQL` takes one function that does a query. Give it
a connection that can only read. `answers` makes any source into a function from
a `Request` to a `Response`. No SQL goes over the network. Check who is asking
before you call it.

```js
import { answers } from 'zoom-atlas/remote'
import { fromSQL } from 'zoom-atlas/sql'

/** @param {{ query(sql: string, values: string[]): Promise<{ rows: Record<string, unknown>[] }> }} pool */
export const database = pool => answers(fromSQL(
  async (sql, values) => (await pool.query(sql, values)).rows,
  { dialect: 'postgres', name: 'Shop', live: 2000 }))
```

```js
import { createAtlas } from 'zoom-atlas'
import flow from 'zoom-atlas/flow'
import { fromRemote } from 'zoom-atlas/remote'

export const show = async () =>
  createAtlas('#shop', { data: await fromRemote('/database'), use: [flow] })
```

### Verify plugin commands exhaustively

`explore` runs every command across reachable states and simulated effect outcomes. `always` asserts invariants that must hold in every state; failures report the shortest counterexample path. `whole` is `true` only when every input domain was exhaustively covered; `some` lists any sampled inputs (supply representative values in `words`). Use `fuzz` for seeded random walks over larger state spaces. Map navigation commands (`map:*`) are omitted by default—include them in `only` to explore them too.

```js
import { definePlugin } from 'zoom-atlas/core'
import { explore, fuzz } from 'zoom-atlas/prove'

const lamp = definePlugin({
  name: 'home/lamp', version: '1', api: 1, about: 'A lamp', state: { on: false },
  commands: { turn: { doc: 'Turns it on or off', does: c => ({ set: { on: !c.state.on } }) } }
})
export const { whole, broken, states } = explore([lamp], {
  always: s => typeof s['home/lamp'].on === 'boolean' || 'it is neither on nor off'
})
export const far = fuzz([lamp], { seed: 7, steps: 10000 })
```

### Use commands and state-space checks without a map

`zoom-atlas/graph` re-exports `command-graph` (`ui/lib/command-graph`), which works completely independently of Zoom Atlas—including `clashes` for shortcut-conflict checks, `stroll` for live random walks, `createHelp` for Goals/Paths, `createHand` for headless gestures, and `rehearse` for Goal evaluations. Commands return pure state updates, execute atomically, record undo and replay logs, and can observe external read-only state via `ctx.world` (observations are logged so replays require no external state).

```js
import { createEngine, explore, part, replay } from 'zoom-atlas/graph'

const count = part({ name: 'count', state: { n: 0 }, commands: {
  up: { doc: 'One more', can: c => c.state.n < 9 || 'It is full',
    does: c => ({ set: { n: c.state.n + 1 }, back: [['down']] }) },
  down: { doc: 'One less', can: c => c.state.n > 0 || 'It is empty',
    does: c => ({ set: { n: c.state.n - 1 }, back: [['up']] }) }
} })
const engine = createEngine({ parts: [count] })
engine.run('count:up')
engine.run('undo')
export const again = replay({ parts: [count] }, engine.log).slices
export const { whole, broken, never } = explore([count], { always: s => s.count.n <= 9 })
```

### Localize strings

Pass a `words` map keyed by English template strings using `{}` placeholders (or `{0}`, `{1}` when word order changes). Set `lang` and `dir` on the document element.

```js
import { createAtlas } from 'zoom-atlas'

export const app = createAtlas('#stock', { data: [{ id: 'a', name: 'Äpfel' }], words: {
  'There is nothing to take back': 'Es gibt nichts zurückzunehmen',
  '{} is not open. Open it first': '{} ist nicht offen. Öffne es zuerst'
} })
```

## Reference

### Entry points and navigation

`zoom-atlas` includes the map. Without a shell it starts in Map at any width.
`zoom-atlas/app` requires a shell without a map. Both expose the same helpers.
Import a theme object from `zoom-atlas/themes/paper`, `/newspaper`, `/circuit`
or `/storybook` under that prefix. The legacy `zoom-atlas/parts` modules
have a separate API. They do not supply extra shell views.

Give the container a width and height. Use the available viewport height.
Use safe area insets. When a software keyboard covers the host, resize
the container to the visible height on `visualViewport.resize`.
`open` and `check` are creation options. Use `update` for the other options.
Stop subscriptions and call `destroy()` when removing the app.

| Action | Result |
| --- | --- |
| `app.run('choose', { id })` | Select an item. Omit the argument to clear. |
| `app.go(id)` | Select and reveal. Use `{ now: true }` for immediate movement. |
| `app.go(id, { open: true })` | Open the body or bring it forward. |
| `place.front` | Bring an open ID forward. |
| `place.close` | Close the given ID or the front place. |
| `place.back` | Return to a previous set of open places. |
| `choose.out` | Choose the parent. |
| `shell.use` | Switch with `{ name: 'classic' }`. |
| `see.lens` | Set a qualified lens name. Omit it to clear. |
| `setting.set` | Set `{ name: 'type', value: 2 }` for double size. |
| `app.goTo('#/in/b?with=a')` | Open B with A in the background. |

`#/at/a` selects an ID. `#/` opens no places. Links can include settings marked
`address`. Use `app.address()` to build one. Camera coordinates stay local.
Navigation can fail or await confirmation. Use `can` to get a refusal reason.
The log keeps at least four lines. It is diagnostic. Keep application data separately.

<details>
<summary>Index declarations</summary>

```ts
// types/index.d.ts: createAtlas, definePlugin, defineTheme, defineShell, fromRows, fromTree, fromPages
/** Mount a zoomable Atlas inside the given element or CSS selector. */
function createAtlas(el: string | HTMLElement, o: AtlasOptions): Atlas;
/** Validate, freeze, and return a plugin definition. */
function definePlugin<S extends object = object, const N extends PluginName = PluginName, const C extends Record<string, unknown> = Record<string, unknown>,
  const E extends Record<string, unknown> = Record<string, unknown>>(plugin: Written<S, N, C, E>): Plugin<S, N>;
/** Validate, freeze, and return a visual theme definition. */
function defineTheme(theme: Theme): Theme;
/** Validate, freeze, and return a shell layout definition. */
function defineShell(shell: Shell): Shell;
/** Create an editable Atlas data source from a flat list of records. */
function fromRows<T>(rows: readonly T[], how?: RowMap<T>): Full<readonly T[]>;
/** Create an editable Atlas data source from a root node and its descendants. */
function fromTree(root: Item): Full<Item>;
function fromTree<T>(root: T, how: TreeMap<T>): Full<T>;
/** Create a source that loads child pages lazily on demand. */
function fromPages(children: Source['children'], more?: Partial<Source>): Source;
```

```ts
// types/index.d.ts: fromServer, defaults
/** Connect to a remote Atlas chunk server with optional bearer token and custom fetch implementation. */
function fromServer(url: string, o?: { token?: string; fetch?: typeof fetch }): Source;
/** Default plugins loaded when `AtlasOptions.defaults` is omitted. */
const defaults: readonly Plugin[];
```

</details>

<details>
<summary>App declarations</summary>

```ts
// types/app.d.ts: createApp
function createApp(el: string | HTMLElement, o: Omit<AtlasOptions, 'shell'> & { shell: Shell | string }): Atlas;
```

</details>

<details>
<summary>Atlas declarations</summary>

```ts
// types/atlas.d.ts: AtlasOptions, Address, Ran, MenuItem, Atlas, Events
interface AtlasOptions {
  data: Source | Item | readonly Item[];
  /** Initially open item IDs. The last ID is focused in front. */
  open?: readonly string[];
  /** Check command determinism and undo integrity during development. */
  check?: boolean;
  /** Additional plugins applied in order after `defaults`. */
  use?: readonly Plugin[];
  /** Built-in plugins loaded before `use`. Pass `[]` for a bare map. */
  defaults?: readonly Plugin[];
  /** Theme object or registered theme name. Defaults to `'paper'`. */
  theme?: Theme | string;
  /** Color mode. Defaults to `'auto'`, following system light/dark and contrast preferences. */
  mode?: 'auto' | Mode;
  /** Style rules appended after the theme's own rules. */
  rules?: readonly Rule[];
  /** Visual spacing and reveal threshold density. */
  density?: 'roomy' | 'normal' | 'dense';
  /** Personal UI text scale factor from 1 to 4. */
  type?: number;
  /** Shell object or registered shell name. Defaults to `'map'`. */
  shell?: Shell | string;
  /** Translation overrides keyed by token, full command ID, or English template with `{}` / `{0}` placeholders. */
  words?: Record<string, string>;
  /** `true` syncs navigation state with the page URL hash, or pass a custom `Address` adapter. */
  address?: boolean | Address;
  /** Override keyboard shortcuts per command ID. Pass `null` to unbind. */
  keys?: Record<string, string | readonly string[] | null>;
  /** Pass `false` to disable app, region, and map shortcuts (tree navigation stays active). */
  shortcuts?: boolean;
  /** Initial plugin settings keyed by full name (e.g. `'acme/review:mine'`). */
  settings?: Record<string, Setting['default']>;
  /** External undo/redo history adapter supplied by the host application. */
  history?: History;
  /** Maximum command log entries retained (minimum 4; defaults to 2,000; `Infinity` keeps all). */
  log?: number;
}
interface Address {
  read(): string;
  /** Write a new address. `step: true` creates a browser Back history entry. */
  write(address: string, step: boolean): void;
  watch?(changed: () => void): Stop;
}
type Ran = { ok: true; said?: string } | { ok: false; why: string };
interface MenuItem { command: string; args?: Json; name?: string }
interface Atlas {
  /** Execute a command by ID. Pass the same `group` across a drag gesture to coalesce undo into one step. */
  run(command: string, args?: Json, o?: { group?: string }): Ran;
  /** Check whether a command can run right now without side effects. Returns `true` or a refusal reason. */
  can(command: string, args?: Json): true | string;
  /** Navigate to an item (fetching via `get` if unloaded). `now` skips animation; `afar` frames the full map around it. */
  go(id: string, o?: { open?: boolean; now?: boolean; afar?: boolean }): Promise<boolean>;
  /** Update options in place while preserving the current camera position and open Views. */
  update(o: Partial<Omit<AtlasOptions, 'open' | 'check'>>): void;
  /** Prompt the user with a modal choice. Pressing Escape returns `q.safe`. */
  ask(q: Question): Promise<string>;
  menu(at: Element, items: readonly MenuItem[]): void;
  /** Return a currently loaded item by ID, or `null`. */
  thing(id: string): Thing | null;
  /** Return items currently visible on the map with screen bounds. */
  shown(): readonly Placed[];
  /** Return diagnostic information explaining the computed appearance of an item. */
  inspect(id: string): Inspection | null;
  readonly data: Data;
  readonly state: State;
  readonly place: Place;
  readonly chosen: string | null;
  readonly shell: ShellNow;
  /** Effective shortcut-to-action map covering commands, regions, and local map bindings. */
  readonly keys: ReadonlyMap<string, string>;
  readonly commands: ReadonlyMap<string, AnyCommand>;
  readonly history: History;
  /** Recent command log entries (consecutive navigation moves coalesce to the latest). */
  readonly log: readonly LogLine[];
  readonly faults: readonly Fault[];
  address(): string;
  goTo(address: string): Promise<boolean>;
  on<K extends keyof Events>(type: K, tell: (e: Events[K]) => void): Stop;
  /** Resolves once the initial frame has rendered. */
  readonly ready: Promise<void>;
  toSVG(): string;
  /** Render a kind's preview for an item as standalone SVG, or `''` if the kind draws nothing. */
  picture(id: string, w: number, h: number): string;
  toText(cols: number, rows: number): string;
  /** Unmount the Atlas and restore its container element. */
  destroy(): void;
}
interface Events {
  place: Place;
  choose: { id: string | null };
  open: { id: string };
  close: { id: string };
  setting: { name: string; value: Json };
  /** Fired when the active theme, color mode, or personal text scale changes. Re-query `paint()`. */
  theme: { mode: Mode; type: number };
  shell: ShellNow;
  said: { text: string };
  fault: Fault;
}
```

</details>

### Sources

`fromTree` takes one root. An array gets a root automatically.
`fromRows` uses the row itself as data. `fromPages` defaults to root `/`.
Implement `get` to open unloaded IDs and `locate` to reveal their path and row.
Use `Item.size` or map a row's size to give a layout its weights.
Use numeric offsets for random access. A page holds at most 200 items.
Use `fromServer` for an Atlas chunk server. Give every item a readable name.
Two items can have the same label. The chunk writer and reader refuse a
second row with the same ID.

If you compare an index of versions by name, have the writer refuse a
second use of a name. Compare the index with itself in a test. One duplicate
made a page report a new version every time it asked.

<details>
<summary>Data declarations</summary>

```ts
// types/data.d.ts: Stop, Size, Json, Item, Thing, Page, PageAsked
/** Idempotent unsubscribe/cleanup callback. */
type Stop = () => void;
interface Size { w: number; h: number }
/** Strict JSON value type used for state, logs, and serialized messages. */
type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json | undefined };
/** Raw item returned by a data `Source`. */
interface Item {
  /** Stable identifier. If omitted, derived from the ancestor path and name. */
  id?: string;
  name: string;
  kind?: string;
  /** Relative layout weight compared to siblings. Defaults to 1. */
  size?: number;
  /** Optional secondary subtitle or status line. */
  note?: string;
  /** Explicit sort order among siblings. Defaults to source order. */
  order?: number;
  /** Optional time span `[startYear, endYear]`. */
  when?: readonly [number, number];
  /** Arbitrary domain payload inspected by plugins, `where` rules, and custom Views.
   * Setting `door: true` marks the item as a link to another place rather than a sibling tab. */
  data?: unknown;
  /** Child count hint when children are loaded lazily. */
  count?: number;
  /** Inline child array, or `true` to indicate lazily loadable children. */
  children?: readonly Item[] | true;
}
/** Normalized, frozen item returned by the Atlas API. */
interface Thing extends Readonly<Omit<Item, 'children'>> {
  readonly id: string;
  readonly kind: string;
  readonly size: number;
  /** Parent item ID, or `null` for the root item. */
  readonly up: string | null;
  /** Child count (`1` also indicates lazily loaded children whose exact count is not yet known). */
  readonly count: number;
}
/** One page of children for a parent item. */
interface Page {
  items: readonly Item[];
  /** Total number of children if known. */
  total?: number;
  /** Monotonically increasing revision number. Stale pages with lower revisions are ignored; higher revisions refresh sibling pages. */
  rev: number;
  /** Optional opaque cursor for cursor-paginated sources. */
  cursor?: string;
}
interface PageAsked {
  from: number;
  limit: number;
  cursor?: string;
  /** Aborted when the caller no longer needs this page. */
  signal: AbortSignal;
}
```

```ts
// types/data.d.ts: Asked, SourceChange, Source, Located, Hit, Link, Content
interface Asked { signal: AbortSignal }
/** Incremental change event emitted by `Source.watch()`. */
type SourceChange =
  /** Update properties of existing items without refetching siblings. */
  | { type: 'patch'; items: readonly (Partial<Item> & { id: string })[] }
  /** Child list membership or ordering changed for `id`. */
  | { type: 'children'; id: string; rev: number }
  | { type: 'remove'; ids: readonly string[] }
  /** Invalidate and refetch the entire source. */
  | { type: 'reset' };
/** Data provider interface for rows, trees, databases, streams, and servers. Only `root` and `children` are required. */
interface Source {
  readonly root: string;
  children(id: string, q: PageAsked): Promise<Page>;
  /** Batch-fetch unloaded items by ID. Missing items are omitted. */
  get?(ids: readonly string[], q: Asked): Promise<readonly Item[]>;
  /** Return the ancestor path and sibling index for an unloaded item, or `null` if absent. */
  locate?(id: string, q: Asked): Promise<Located | null>;
  /** Fetch an item's readable body content (text, media, JSON, or structured sheet). */
  content?(id: string, q: { from: number; signal: AbortSignal }): Promise<Content>;
  search?(words: string, q: { limit: number; signal: AbortSignal }): Promise<readonly Hit[]>;
  links?(id: string, q: Asked): Promise<readonly Link[]>;
  watch?(changed: (change: SourceChange) => void): Stop;
}
interface Located {
  /** Ancestor IDs from root down to the item's parent. */
  path: readonly string[];
  /** Zero-based sibling index within the parent, used to fetch the right page. */
  at?: number;
}
interface Hit { id: string; name: string; kind?: string; path?: readonly string[] }
/** Directed reference indicating `from` uses `to` (`count` times). */
interface Link { from: string; to: string; kind: string; count?: number }
type Content =
  | { type: 'text'; lines: readonly string[]; from: number; total: number; code?: string }
  | { type: 'image'; url: string; width: number; height: number; say: string }
  | { type: 'audio'; url: string; say: string }
  | { type: 'data'; value: Json }
  | { type: 'sheet'; sheet: Sheet };
```

```ts
// types/data.d.ts: EditableSource, RowMap, TreeMap, Reading, Range, Data
/** Mutable in-memory data source that notifies the Atlas on every change. */
interface EditableSource<T = unknown> extends Source {
  /** Replace all rows while preserving layout stability for unchanged IDs. */
  set(rows: T): void;
  patch(id: string, facts: Partial<Item> | { [key: string]: unknown }): void;
  remove(...ids: string[]): void;
}
/** Field mapping options for `fromRows()`. */
interface RowMap<T> {
  id?: keyof T | ((row: T) => string);
  name?: keyof T | ((row: T) => string);
  kind?: keyof T | ((row: T) => string);
  size?: keyof T | ((row: T) => number);
  note?: keyof T | ((row: T) => string);
  /** Sort order among siblings. */
  order?: keyof T | ((row: T) => number);
  /** Time span `[startYear, endYear]`. */
  when?: keyof T | ((row: T) => readonly [number, number] | undefined);
  /** `'name'` sorts naturally (2 before 10), or pass a comparator. Defaults to input order. */
  sort?: 'name' | ((a: T, b: T) => number);
  /** Ancestor folder names from outermost to innermost. */
  group?: (row: T) => readonly string[];
  /** Value stored in `thing.data`. Defaults to the row itself. */
  data?: (row: T) => unknown;
}
interface TreeMap<T> extends Omit<RowMap<T>, 'group'> { children?: (node: T) => readonly T[] | undefined }
/** Async load state. Preserves the last known `value` while loading or after failure. */
type Reading<T> =
  | { state: 'ready'; value: T }
  | { state: 'loading'; value: T | null }
  | { state: 'failed'; value: T | null; fault: Fault; retry(): void };
interface Range {
  from: number;
  total: number | null;
  things: readonly Thing[];
}
/** Subscription-based reader exposed to plugins and View bodies. Deduplicates concurrent requests. */
interface Data {
  /** Up to 200 items per page. */
  children(id: string, q: { from: number; limit: number }, tell: (r: Reading<Range>) => void): Stop;
  content(id: string, q: { from: number }, tell: (r: Reading<Content>) => void): Stop;
  things(ids: readonly string[], tell: (r: Reading<readonly Thing[]>) => void): Stop;
  links(id: string, tell: (r: Reading<readonly Link[]>) => void): Stop;
}
```

</details>

### Find

With `find` from `zoom-atlas/parts`, `find.create(search, show)` gives
`look(words, missing)` and `stop()`. Supply a search that returns a promise
of hits. Call `stop()` on close. Late answers are ignored.

`show(state, hits, missing)` gets `idle` for a blank field and `short` if
you give a positive count of missing parts. Neither starts a search.
Otherwise it gets `looking`, then `found`, `empty` or `failed`. Clear the timer
when it fires. We once counted a spent timer as a search still in progress.

Keep the folder and the unfinished tune in the address. On opening it,
apply the same test as when typing. For one note of four, call
`look('C', 3)`. Show the folder and say “3 more notes to search.”

### Choose from a tree

For a menu of nested subjects or places, `find.tree(top, { words, folds, now })`
gives the rows to draw. A thing is `{ id, name, also, in }`: other names go in
`also`, what it holds in `in`. Each row says how `deep` it is, how many `kids`
it has and whether it is `open`.

Pass the chosen ids as `now` to open the way to them, and what a person opened
or shut as `folds`. With `words`, only matches stay, inside what holds them. A
match by another name says which in `why`, so that “Persia” can explain Iran.

`find.best(rows, now)` is the row to begin at. `find.step(rows, at, key, typing)`
gives the next `at`, or `open` to change a fold, or null for a key that is not
the tree's. Set `typing` while the caret is within text. Drawing is yours.

### Columns side by side

To compare several things, `abreast.share(room, count, { lead, least })` shares
the width between their columns. `lead` is what stays in its place before them,
such as a scale. Where they would be narrower than `least`, they keep that
width, and `far` says how far one can go along them. It is 0 where all are in
sight. With `lanes`, a column that stands alone is laid out in several.

After adding a column, go to `abreast.reveal(shared, index, across)`. It moves
no farther than it takes to see that column. Let the names over the columns
scroll, and move what is under them by as much. A name can open
[a tree to choose from](#choose-from-a-tree). Drawing is yours.

### Extensions and commands

A plug-in ID has two segments of lowercase letters, digits or hyphens,
joined by a slash. Supply dependencies first. Kinds are global short names.
Use that name in items, routes and rules. Explicit kinds win over matches.
The last matching kind wins otherwise. Reserve the five Sort names for categories.
Use `replaces: ['shop/stock:bin']` to take over the global kind bin.

Use `owner/plugin:name` outside a plug-in for its commands, settings, colors,
views, lenses, shells and layouts. Use local names in command calls within
the plug-in and for its own paints. Shell keys determine their registered names.
Built-in shell and command names are short. Layouts use full names, including
`zoom-atlas/layouts:rows`, `:columns`, `:plan`, `:time` and `:treemap`.
The last layout that fits wins. Treemap remains the fallback even with no defaults.

Set `small: 'keep'` on a layout whose places mean something, such as a table,
a plan or a scale of time. Its boxes stay exactly where `place` puts them and are
never gathered, and a long low row opens too. Use `heads` for the names of its
rows and columns, which stay at the edge of the window. Name the layout in a rule
(`{ kind: 'row', set: { layout: 'acme/table:row' } }`) so that the map knows it
before it is opened. What is at the very top has no kind, so its layout says that
it `fits`. Several rows of the same shape with the same shares have a common scale.
Such a map may be higher than its window: `tall` says by how much.
Set `bare` on a kind whose picture is all of it, such as the notes on that scale.
Use `joins` of an overlay for what feeds what, and `live` for what moves,
such as a line at the time that is being played. `ruler` draws over the held names
too, and `controls` puts things to press on the map itself.

What opens over a map goes back to where the eye was when it closes: by Escape, by
Close, by a pinch, or by four notches of the wheel with Ctrl or Cmd. A body keeps a
pinch for itself with `zoom`, and gives it up at the end of its own scale. Set
`near: false` in `open` for a thing that only a command opens. Set `door: true` in
the data of an item that leads to another place. It is no tab beside its neighbours.

A frame spends a few milliseconds on pictures, first on those that show nothing yet.
A kind whose pictures take more than 8 ms three times in a row is named in the
console. It is drawn all the same.

Only install trusted plug-ins and source implementations. Treat data as JSON.
Validate external data, image URLs and CSS inputs before use. Keep command
checks and changes pure. Run asynchronous work in effects. Use `say` in an
answer command for visible and spoken feedback. Use `changed()` to redraw
pictures and overlays. A Setting describes one preference. A Schema checks
command or effect input. Use `choice` with choices for a preference and
`string` with enum for an input.

Commands without required arguments can request a bar button or a More row.
Use `touch: 'bar'` to request both. `more`, `tap` and `view` request More.
Use `inner` to omit both. Supply your own control for required
arguments. Inspect `app.commands` for metadata and effective command keys.
Use `keys: { 'shop/tools:refresh': null }` to disable a binding or supply
another key. `app.keys` includes local map and region bindings.
Commands take priority over region keys, then local view keys.
Set `shortcuts: false` to disable all three. Tree navigation, Tab, F6
and Escape remain available. Text fields keep typing and native editing keys.

<details>
<summary>Plugin declarations</summary>

```ts
// types/plugin.d.ts: PluginName, Plugin, Written, Taken, Setting, PluginHost, Is, Match, Kind, Quad
/** Namespaced plugin identifier in `owner/name` format. */
type PluginName = `${string}/${string}`;
/** Kinds live in the global namespace; commands, settings, colors, views, lenses, shells, and layouts
 * are namespaced under `owner/name:<localName>`. `S` is the plugin's private JSON state slice. */
interface Plugin<S extends object = object, N extends string = PluginName> {
  name: N;
  version: string;
  api: 1;
  about: string;
  /** Plugin names that must be registered before this plugin. */
  needs?: readonly string[];
  /** Existing qualified names this plugin explicitly overrides (e.g. `'zoom-atlas/files:table'`). */
  replaces?: readonly string[];
  /** Custom color tokens exposed to themes under `color.own`. */
  tokens?: { color?: Record<string, OwnColor> };
  words?: Record<string, string>;
  rules?: readonly Rule[];
  settings?: Record<string, Setting>;
  /** Initial plugin state as plain JSON. Modified only through commands. */
  state?: S;
  kinds?: Record<string, Kind<S>>;
  layouts?: Record<string, Layout>;
  lenses?: Record<string, Lens>;
  overlays?: Record<string, Overlay<S>>;
  commands?: Record<string, Command<S, unknown>>;
  effects?: Record<string, AnyEffect>;
  /** Context-sensitive next-step hints consumed by `createHelp`. */
  hints?(ctx: Context<S>): readonly Hint[];
  views?: Record<string, View<S>>;
  shells?: Record<string, Shell>;
  /** Setup hook for timers, listeners, or sockets. Return a cleanup function. */
  start?(host: PluginHost<S>): void | Stop;
}
/** Plugin authoring type that infers command and effect argument types from `state` and `input` schemas. */
type Written<S extends object, N extends string, C, E> = Omit<Plugin<S, N>, 'commands' | 'effects'> & {
  commands?: { [K in keyof C]: Command<S, Taken<C[K]>, Taken<C[K], false>, C[K]> & { input?: Schema } };
  effects?: { [K in keyof E]: Omit<Effect<Taken<E[K]>>, 'input'> & { input?: E[K] & Schema } };
};
/** Infer input types from a JSON Schema, applying defaults unless `Filled` is `false`. */
type Taken<S, Filled extends boolean = true> = Schema extends S ? {} : Given<S, Filled>;
type Setting = { doc: string; address?: boolean } & (
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; least?: number; most?: number }
  | { type: 'text'; default: string }
  | { type: 'choice'; default: string; choices: readonly [string, ...string[]] }
);
/** Scoped subset of the Atlas API exposed to plugins (excludes `destroy`, `update`, and `ask`). */
interface PluginHost<S extends object = object> extends Pick<Atlas,
  'run' | 'can' | 'go' | 'thing' | 'data' | 'menu' | 'on' | 'place' | 'chosen'> {
  /** This plugin's current read-only state slice. */
  readonly state: Readonly<S>;
  /** Read a plugin setting, or `undefined` if not declared. */
  setting(name: string): Setting['default'] | undefined;
  /** Resolve a theme token to its current `#rrggbb` color string. Re-query after the `theme` event. */
  paint(token: Paint): string;
  /** Trigger redraw of previews and overlays when external data changed without a command. */
  changed(): void;
  fault(what: Fault | Error): void;
}
/** Semantic category used by shells when routing unknown kinds. */
type Is = 'thing' | 'list' | 'tool' | 'editor' | 'form';
/** Automatic kind-matching rules. Explicit `item.kind` always wins; otherwise the last matching rule wins. */
interface Match {
  /** Required property names on `item.data`. */
  data?: readonly string[];
  /** Filename suffixes such as `'.csv'`. */
  ends?: readonly string[];
}
/** Definition of how an item kind is labeled, spoken, previewed, and opened. */
interface Kind<S extends object = object> {
  name: string | readonly [one: string, many: string];
  color?: string;
  /** SVG path string defined on a 24 × 24 viewBox. */
  sign?: string;
  is?: Is;
  match?: Match;
  /** Concise accessible summary (put the primary fact first). */
  say?(thing: Thing): string;
  /** Return a structured `Sheet` rendered across all sizes and themes, or `null`. */
  read?(content: Content | null, thing: Thing): Sheet | null;
  /** Custom progressive-detail drawing callbacks. Missing tiers fall back to the next smaller tier. */
  draw?: { glance?(pen: Pen, thing: Thing): void; face?(pen: Pen, thing: Thing): void; page?(pen: Pen, thing: Thing): void };
  /** When `true`, renders the drawing edge-to-edge without an overlaid title label (still announced to screen readers). */
  bare?: boolean;
  open?: Open<S>;
}
type Quad = readonly [x: number, y: number, w: number, h: number];
```

```ts
// types/plugin.d.ts: Layout, Head, Lens, Overlay, Mark, Join, LiveAt, View
/** Pure deterministic spatial layout algorithm. */
interface Layout {
  name: string;
  fits(things: readonly Thing[]): boolean;
  /**
   * Compute bounding boxes `[x, y, w, h]` for up to 200 items in input order. `of` is the parent item.
   * `was` is this layout's previous result for that parent, or `null`: read it to keep things where people last saw them.
   */
  place(things: readonly Thing[], box: Size, of: Thing | null, was?: Laid | null): readonly Quad[];
  /** `'keep'` preserves exact coordinates without grouping small items (for tables, timelines, or plans). */
  small?: 'gather' | 'keep';
  /** For root `'keep'` layouts, height expressed in multiples of viewport height (>= 1). */
  tall?(things: readonly Thing[]): number;
  /** Sticky row/column headers for `'keep'` layouts. */
  heads?(things: readonly Thing[], box: Size, of: Thing | null): readonly Head[];
}
interface Head {
  name: string;
  at: Quad;
  /** Viewport edge this header sticks to. */
  side: 'top' | 'left';
  align?: 'start' | 'end';
  /** Target item ID when clicked (defaults to the container item). */
  id?: string;
  /** Open the target item on click instead of only focusing it. */
  opens?: boolean;
  /** Toggle horizontal zoom to the range `[x, w]` on click. */
  fills?: readonly [x: number, w: number];
  /** Highlight predicate polled per frame (e.g. active track or row). */
  on?: () => boolean;
  /** Optional swatch color displayed beside the header label. */
  color?: string;
}
/** Data-driven color mapping evaluated once per item (never per frame). */
interface Lens {
  name: string;
  /** Normalized value in `[0, 1]`, or `null` when unavailable. */
  value(thing: Thing): number | null;
  ramp: readonly [Paint, Paint, ...Paint[]];
  ends: readonly [least: string, most: string];
  say(thing: Thing): string;
}
/** Visual overlay layer positioned cleanly without obscuring item labels. */
interface Overlay<S extends object = object> {
  marks(ctx: Context<S>): readonly Mark[];
  /** Summary label for marks rolled up onto a collapsed parent container. */
  roll?(count: number): string;
  /** Directed edges connecting visible items. `level()` is polled per frame during animation. */
  joins?(ctx: Context<S>): readonly Join[];
  /** Per-frame overlay drawing in CSS px at text scale 1. Return `true` to request another frame. */
  live?(pen: Pen, at: LiveAt): boolean | void;
  /** Same as `live()`, layered above sticky row/column headers (e.g. a timeline ruler). */
  ruler?(pen: Pen, at: LiveAt): boolean | void;
  /** Interactive HTML controls overlaid directly on items while nothing is open. Return `true` to keep animating. */
  controls?(box: HTMLElement, at: LiveAt): boolean | void;
}
interface Mark {
  /** Target item ID. */
  on: string;
  say: string;
  text?: string;
  sign?: string;
  ink?: Paint;
}
interface Join {
  from: string;
  to: string;
  color: string;
  /** Relative stroke weight in `[0, 1]`. */
  much?: number;
  /** Render dimly behind primary links. */
  faint?: boolean;
  /** Bidirectional/general routing with an arrowhead, avoiding obstacles. */
  any?: boolean;
  /** Route beneath intervening items and enter the target from below. */
  under?: boolean;
  /** Live flow intensity in `[0, 1]`. */
  level?(): number;
}
interface LiveAt {
  /** Current screen bounds for an item, or `null` if off-screen. */
  of(id: string): { x: number; y: number; w: number; h: number } | null;
  w: number;
  h: number;
}
/** Custom View rendered inside a shell region (separate from map-placed `CommandView`). */
interface View<S extends object = object> {
  name: string;
  mount(box: HTMLElement, host: PluginHost<S>): { show(place: Place): void; resize?(size: Size): void; close(): void };
}
```

</details>

<details>
<summary>Command declarations</summary>

```ts
// types/command.d.ts: Context, Command, Effect
/** Frozen read-only context passed to Atlas plugin commands, overlays, and views. */
interface Context<S extends object = object> {
  /** This plugin's own state slice. Isolated from other plugins. */
  readonly state: Readonly<S>;
  readonly place: Place;
  readonly chosen: string | null;
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  /** Epoch timestamp in milliseconds recorded in the log for deterministic replay. */
  readonly now: number;
  /** Read a plugin setting, or `undefined` if not declared. */
  setting(name: string): Setting['default'] | undefined;
  /** Return a loaded item by ID, or `null`. */
  thing(id: string): Thing | null;
  /** Iterate over all currently loaded items (intended for overlays and links). */
  things(): Iterable<Thing>;
  /** Read-only snapshot of the visible map state, or `null` when headless. Observations are recorded in the log. */
  readonly world: unknown;
}
/** Command definition with Atlas `Context`. `S` is plugin state; `A` is normalized input. */
type Command<S extends object = object, A = unknown, E = A, I = graph.Schema> = graph.Command<S, A, Context<S>, E, I>;
/** Async effect definition receiving the Atlas `Data` reader in `q.data`. */
type Effect<I = unknown, O = unknown> = graph.Effect<I, O, Data>;
```

```ts
// ui/lib/command-graph/index.d.ts: Command, Schema, Call, Done, Later, Answered
/** A command declaration. `can` and `does` must be pure and synchronous—no I/O, randomness, or system clock reads.
 * Type parameters: `S` part state, `A` normalized arguments, `C` context, `E` raw caller input, `I` schema type. */
interface Command<S = unknown, A = unknown, C = Context<S>, E = A, I = Schema> {
  /** Full description shown in tooltips, help results, and agent tool sheets. */
  doc: string;
  /** Concise label (1–2 words, up to 40 chars) for buttons and menus. Falls back to `doc`. */
  label?: string;
  /** For toggle commands, returns whether the command is currently active. */
  pressed?(ctx: C): boolean;
  /** JSON Schema describing command arguments. Omit for zero-argument commands. */
  input?: I;
  /** Keyboard shortcut(s) such as `'R'` or `'Mod+Z'`. User overrides take precedence. */
  keys?: string | readonly string[];
  /** Placement hint for touch/UI chrome. `'inner'` hides the command from public lists and allows only internal or effect calls. */
  touch?: 'bar' | 'more' | 'tap' | 'view' | 'inner';
  /** Fully qualified ID of an existing command that this command overrides (e.g. `'cart:add'`). */
  replaces?: string;
  /** Optional role names permitted to run this command. Omit for unrestricted commands. */
  roles?: readonly string[];
  /** Guard returning `true` when the command is allowed, or a refusal reason string otherwise. */
  can?(ctx: C, args: A): true | string;
  /** Pure state transition returning updates, follow-up calls, messages, async effects, and undo instructions. */
  does(ctx: C, args: A): Done<S>;
  // ---- Optional help metadata (`createHelp`)
  /** Synonyms and search keywords used by `help.find()`. */
  words?: readonly string[];
  /** Valid example invocations with short descriptions. Checked against `input` at registration. */
  examples?: readonly Example<E>[];
  /** Prerequisite command calls to run first when `can()` returns a refusal reason. */
  needs?(ctx: C, args: A): readonly Call[];
  /** Suggested follow-up hints ordered from best to least relevant. */
  next?(ctx: C, args: A): readonly Hint[];
  /** Commands that this command supersedes in a single batch call (used by `help.friction()`). */
  spares?: readonly string[];
  /** Marks navigation-only commands (selection, focus, camera) that do not modify document data. */
  goes?: boolean;
}
/** Subset of JSON Schema accepted by command inputs. Unlike standard JSON Schema,
 * unknown properties are rejected unless `additionalProperties: true` is set, and
 * omitted properties receive their `default` value when present. */
interface Schema {
  type?: 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';
  description?: string;
  enum?: readonly Json[];
  default?: Json;
  properties?: Record<string, Schema>;
  required?: readonly string[];
  additionalProperties?: boolean;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
}
/** A command invocation tuple. Short names work within the same part; cross-part calls use `part:command`. */
type Call = readonly [command: string, args?: Json];
/** Pure result returned by `command.does()`. Applied atomically—if any step fails, nothing changes. */
interface Done<S = unknown> {
  /** Partial update merged into this part's state slice. */
  set?: Partial<S>;
  /** Nested commands to run in the same atomic transaction. A single refusal rolls back everything. */
  run?: readonly Call[];
  /** User-facing confirmation or status message. */
  say?: string;
  /** Async effects to dispatch after this command commits. */
  later?: readonly Later[];
  /** Inverse calls that undo this command. Required for data-mutating commands that participate in undo/redo. */
  back?: readonly Call[];
}
/** Declaration of an async effect to start after a command commits. */
interface Later {
  /** Name of the effect defined on this part. */
  effect: string;
  input?: Json;
  /** Deduplication key: dispatching a newer effect with the same key cancels the in-flight one and drops late replies. */
  key?: string;
  /** Command invoked when the effect resolves, receiving `{ input, answer }`. */
  done?: string;
  /** Command invoked when the effect rejects, receiving `{ input, why }`. */
  failed?: string;
}
/** Payload passed to an effect's `done` command. */
interface Answered<I = Json, O = Json> { input: I; answer: O }
```

```ts
// ui/lib/command-graph/index.d.ts: Failed, Effect, History, LogLine
/** Payload passed to an effect's `failed` command. */
interface Failed<I = Json> { input: I; why: string }
/** Async operation (network request, file read, timer). Cannot mutate state directly; reports back via `done`/`failed` commands. */
interface Effect<I = unknown, O = unknown, D = unknown> {
  doc: string;
  input?: Schema;
  does(input: I, q: { signal: AbortSignal; data: D }): Promise<O>;
}
/** External undo/redo history adapter. When provided by a host, the engine delegates undo/redo to it. */
interface History {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  undo(): void;
  redo(): void;
}
/** Entry in the deterministic replay log. Refused commands are omitted.
 * `inner` marks internal commands. `id` is the 1-based effect counter; effect entries appear
 * when they settle, not when started, and cancelled effects are omitted. `did` records world observations. */
type LogLine =
  | { at: number; command: string; args?: Json; group?: string; inner?: true; did?: Json }
  | { at: number; effect: string; id: number; input?: Json; key?: string; answer?: Json; why?: string; did?: Json };
```

</details>

### Shells and bodies

Map shows a zoomable hierarchy. Its List button opens Phone and keeps open
places available through More. Classic shows a list, tabs, tool windows and
form dialogs. Its list folds below 860 scaled pixels. Phone opens one place
over a list. More includes the path, open places, shell and type controls.
It keeps the latest status after it leaves the screen. It lists folding panels.
On the map it also offers zoom buttons. Use the list for browser pinch zoom.

Empty lists say No items. Tabs control the visible panel.
The shell event reports both the requested name and the effective shell.
It fires when either changes. Region controls act on the effective shell.
F6 cycles visible regions. Focusing an open body brings it forward.
Escape dismisses a menu, answers a question safely, hides a side panel,
closes a layer or chooses a parent. In a tree use Right to expand, Left to
collapse, Space to choose or fold, and Enter to open or expand.

Region `shows: ''` means the source root. Standard views are `bar`, `map`
and `list`. A route uses the first match. End with a catch-all.
`auto` uses 52 scaled pixels, capped at 80 pixels for the bar.
Both dimensions of `least` trigger narrow rules. A body must still wrap
at smaller sizes. Use `scroll: 'y'` for pages and `none` for a body that
handles its own scrolling. Reserve horizontal scrolling for spatial tools.
Place actions at the top. Label inputs. Return a cleanup function in `close`.

<details>
<summary>Shell declarations</summary>

```ts
// types/shell.d.ts: Track, Shell, Region, Layer, Route, Narrow, ShellNow
/** Grid track size in scaled px, flexible remainder (`'*'`), or standard toolbar height (`'auto'`). */
type Track = number | '*' | 'auto';
/** Declarative layout of regions, overlay layers, and item routes surrounding the Atlas. */
interface Shell {
  name: string;
  about?: string;
  /** CSS-grid-like area names defining rows and columns. */
  area: readonly string[];
  columns: readonly Track[];
  rows: readonly Track[];
  /** Persistent regions always mounted in the shell. */
  regions: Record<string, Region>;
  /** Overlay layers activated when a route targets them. */
  layers?: Record<string, Layer>;
  /** Routing rules deciding where opened items appear (first match wins). */
  routes: readonly Route[];
  /** Responsive fallbacks applied when viewport space shrinks (restored automatically when space returns). */
  narrow?: readonly Narrow[];
}
interface Region {
  /** Pinned item ID (`''` means root). */
  shows?: string;
  /** Track the selected item or its nearest ancestor of the given kind. */
  follows?: { kind: string };
  /** Automatic tab source for this region. */
  tabs?: 'children' | 'siblings' | readonly string[];
  /** Show this region only while an item is open inside it. */
  opened?: boolean;
  /** View renderer name (`'map'`, `'list'`, `'bar'`, or a qualified plugin View). Defaults to the item's own body. */
  view?: string;
  head?: boolean;
  /** Allow users to resize this region by dragging. */
  drag?: boolean;
  folds?: boolean;
  key?: string;
}
interface Layer {
  /** Region name(s) or `'window'` covered by this layer. */
  over: string | readonly string[];
  size: 'all' | 'half' | 'body';
  /** Entrance animation origin (`'place'` zooms from the item's bounds; `'end'` slides from the edge). */
  from?: 'place' | 'end';
  side?: 'end' | 'bottom';
  shade?: boolean;
  outside?: 'close';
  /** Maximum simultaneously mounted items in this layer. */
  holds?: number;
  tabs?: 'siblings';
}
interface Route { id?: string; kind?: string; is?: Is; to: string }
/** Responsive collapse or shell-switch rule triggered by viewport width/height (in px at text scale 1). */
interface Narrow {
  under?: number;
  lower?: number;
  fold?: readonly string[];
  shell?: string;
}
/** Current shell layout state (persisted independently per shell name). */
interface ShellNow {
  /** Active shell name after applying `narrow` rules. `name` is the user-requested shell. */
  readonly effective: string;
  readonly name: string;
  readonly folded: readonly string[];
  readonly sizes: Readonly<Record<string, number>>;
  readonly tabs: Readonly<Record<string, string>>;
}
```

```ts
// types/shell.d.ts: Place, OpenPlace, Question, State, Placed
/** Addressable navigation location synced to the URL hash. */
interface Place {
  /** Focused item ID, or frontmost open item ID. */
  readonly id: string;
  readonly open: boolean;
  /** Additional open background item IDs. */
  readonly with: readonly string[];
}
interface OpenPlace {
  readonly id: string;
  /** ID of the open View that launched this one, if any. */
  readonly by: string | null;
  /** Focus restoration target when this View closes. */
  readonly returnTo: { readonly place: string | null; readonly control: string | null };
}
/** Blocking modal prompt. Pressing Escape selects `safe`. */
interface Question { readonly text: string; readonly answers: readonly string[]; readonly safe: string }
/** Shell-independent Atlas state snapshot. */
interface State {
  readonly chosen: string | null;
  /** Frontmost open View with focus. */
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  readonly asked: Question | null;
  readonly settings: Readonly<Record<string, Json>>;
  /** Map presentation state (scope, lens, focus mode), shared across shells and undoable. */
  readonly look: Readonly<Record<string, Json>>;
  /** Private plugin state slices keyed by plugin name. */
  readonly plugins: Readonly<Record<string, Json>>;
}
/** Visible item with computed viewport coordinates in CSS px. */
interface Placed {
  readonly thing: Thing;
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
  readonly depth: number;
}
```

</details>

<details>
<summary>Body declarations</summary>

```ts
// types/body.d.ts: Open, Body, BodyHost
/** Configuration describing how a kind opens into a live View body. */
interface Open<S extends object = object> {
  /** Preferred width in CSS px at text scale 1. */
  width: number;
  height: number;
  /** Preferred minimum dimensions. Triggers shell `narrow` rules when unavailable. */
  least?: readonly [width: number, height: number];
  /** Axes scrolled internally by this body. */
  scroll: 'none' | 'x' | 'y' | 'both';
  /** Axes with internal zoom. Pinches affect the body instead of the Atlas until its edge is reached. */
  zoom?: 'none' | 'x' | 'both';
  /** Set `false` to prevent zooming or clicking on the map from auto-opening this View (commands can still open it). */
  near?: boolean;
  /** When `true`, renders as an overlay panel without zooming the underlying map. */
  panel?: boolean;
  /** Mount the View body once into `box` (the element persists until `close()`).
   * Call `preventDefault()` in `pointerdown` to claim a drag gesture. */
  mount(box: HTMLElement, thing: Thing, ctx: BodyHost<S>, was: { kept: Json | undefined }): Body | void;
}
/** Optional lifecycle hooks returned by `Open.mount()`. */
interface Body {
  /** Optional toolbar element placed beside the View title. */
  tools?: HTMLElement;
  /** Called when the item's data or plugin state changes (including after commands run by this body). */
  update?(thing: Thing): void;
  /** Called when the container box resizes. Lay out relative to `size`, not the browser window. */
  resize?(size: Size): void;
  /** Called at the start of a pinch gesture. Return `'start'` or `'both'` to hand zoom control back to the Atlas. */
  atEdge?(axis: 'zoom'): 'start' | 'end' | 'both' | null;
  /** Called when covered or hidden: pause animation loops, while keeping audio playing if active. */
  rest?(): void;
  wake?(): void;
  /** Return serializable UI state (scroll offset, local zoom) to preserve across unmount/remount. */
  keep?(): Json;
  /** Clean up listeners, timers, and resources created in `mount()`. */
  close?(): void;
}
interface BodyHost<S extends object = object> extends PluginHost<S> {
  /** Mark this View as having unsaved changes so it is not evicted until the returned release function is called. */
  hold(why: string): Stop;
}
```

</details>

### Color, size and drawing

Provide the essential fact in `say` as well as any picture or color.
Lists and tiles include the note, lens speech, summary and direct overlay
speech. The lens value is shared across views for the same item object.
They use the rule fill on the symbol and the edge beside the name.
Use `read` for a sheet or `open` for an interactive body.
A custom body owns its contents. Without either, open a leaf to read
source text by page, data as JSON or a media description. Write `centre` for centered pen text.

Atlas `type` is the personal scale from 1 to 4. Theme `type` describes fonts.
An invalid personal scale is refused before applying changes.
The six steps are CSS pixel sizes for pen text. The map and shell scale
together by the mean ratio to Paper, rounded to 0.05. Density adjusts padding
and reveal thresholds. Space values are CSS pixels. Set touch targets to at
least 44. `open.at` sets the map reveal width. `opensAt` overrides it per kind
or depth. `motion.fly` scales camera time. `motion.open` scales map reveals
and window entrances. Zero removes that animation.

Later matching rules override earlier properties. Theme rules come first,
then plug-in rules, then app rules. Use at most ten conditions with `where`.
Use `inspect(id)` for rules and the last drawn picture level.
The stage uses `--za-color-ink` and related CSS properties. In custom color
names, replace each character outside ASCII letters, digits and hyphens
with its lowercase hex UTF-16 value between underscores.

Theme names are shared by the loaded module. Give them unique names.
`check` does not register themes. It reports repairs, even on shipped themes.
`look` repairs automatically unless `repair: 'reject'` is set.
Ink, soft, status and code text on ground, surface and well need 7 to 1.
Named on-fill pairs need the same ratio. Edges and focus need 3 to 1.
Contrast mode raises these to 10 and 4.5. The checker samples map rows.
Check your own pictures, custom CSS and controls on real devices.

<details>
<summary>Theme declarations</summary>

```ts
// types/theme.d.ts: Mode, FillName, CodeName, PaintName, Paint, Role, OwnColor
type Mode = 'light' | 'dark' | 'contrast';
/** Semantic surface/fill token names. */
type FillName = 'ground' | 'surface' | 'well' | 'track' | 'accent' | 'good' | 'warn' | 'bad' | 'live' | 'mark';
/** Syntax highlighting token names shared across code previews and views. */
type CodeName = 'name' | 'keyword' | 'string' | 'number' | 'comment' | 'method' | 'plain';
type PaintName = FillName | 'ink' | 'soft' | 'edge' | 'focus' | 'line' | 'kind' | `on-${FillName | 'kind'}`
  | `code-${CodeName}` | (string & {});
/** Color token name (never a raw hex literal). Plugin tokens resolve as `pluginName:token`. */
type Paint = PaintName;
/** Contrast validation role: `'word'` enforces 7:1, `'edge'` enforces 3:1, `'fill'` is decorative. */
type Role = 'word' | 'edge' | 'fill';
interface OwnColor { value: string; role: Role }
```

```ts
// types/theme.d.ts: Colors, TextSize, Weight, Type, Theme, RuleState, Sort
/** Color palette using `#rrggbb` hex strings. */
interface Colors {
  ground?: string; surface?: string; well?: string; track?: string;
  ink?: string; soft?: string; edge?: string; focus?: string;
  accent?: string; good?: string; warn?: string; bad?: string;
  /** Subtle divider line between rows (exempt from contrast checks). */
  line?: string;
  /** Live-activity indicator and search-match highlight colors. */
  live?: string; mark?: string;
  /** Explicit foreground colors on each fill. Missing pairs are computed automatically. */
  on?: Partial<Record<FillName | 'kind', string>>;
  code?: Partial<Record<CodeName, string>>;
  /** Whether to honor item-supplied colors (`'keep'`) or map them onto `series`. */
  given?: 'keep' | 'series';
  /** Default categorical color palette assigned to kinds in order of appearance. */
  series?: readonly string[];
  kinds?: Record<string, string>;
  /** Custom named color tokens declared by themes or plugins. */
  own?: Record<string, OwnColor>;
}
/** Named sizes corresponding to the six entries of `type.steps`. */
type TextSize = 'note' | 'text' | 'name' | 'title' | 'figure' | 'display';
type Weight = 'heading' | 'opens' | 'leaf' | 'note';
interface Type {
  text?: string;
  code?: string;
  /** Pixel sizes for `note`, `text`, `name`, `title`, `figure`, and `display`. */
  steps?: readonly [number, number, number, number, number, number];
  line?: number;
  weight?: Partial<Record<Weight, number>>;
  case?: { heading?: 'upper' | 'none' };
  tracking?: { heading?: number };
  /** When `false`, map labels never truncate—they wrap onto up to three lines or collapse to an icon. */
  cut?: boolean;
}
interface Theme {
  name: string;
  /** Base theme to inherit from. Defaults to `'paper'`. */
  from?: string;
  color?: Colors;
  type?: Type;
  /** `pad`: inner spacing in lists/panels. `target`: minimum touch target size in px. */
  space?: { pad?: number; target?: number };
  /** `lift`: window drop-shadow strength in `[0, 1]`. */
  shape?: { corner?: number; edge?: number; lift?: number };
  /** Minimum projected width in px before a container reveals its children. */
  open?: { at?: number };
  /** Animation duration multipliers (`1` = default, `0` = instant). */
  motion?: { fly?: number; open?: number };
  /** Conditional styling rules evaluated in order (last match wins). */
  rules?: readonly Rule[];
  modes?: Partial<Record<Mode, Omit<Theme, 'name' | 'from' | 'modes' | 'repair'>>>;
  /** Contrast failure policy: `'auto'` adjusts lightness and reports a fault; `'reject'` throws. */
  repair?: 'auto' | 'reject';
}
type RuleState = 'chosen' | 'pointed' | 'open' | 'lit' | 'pale' | 'live' | 'changed' | 'loading' | 'failed';
/** Built-in structural kind categories matched by rules (`bundle` groups items too small to label). */
type Sort = 'folder' | 'file' | 'part' | 'leaf' | 'bundle';
```

```ts
// types/theme.d.ts: Where, Paints, Geometry, StillRule, LiveRule, Rule, Look
/** Property predicate evaluated against an item (e.g. `'size'`, `'data.load'`). */
type Where = { field: string } & ({ is: string | number | boolean | null } | { over: number } | { under: number }
  | { over: number; under: number });
/** Visual paint properties modifiable by state-dependent rules. */
interface Paints {
  fill?: Paint;
  /** Blend opacity of `fill` over `over` in `[0, 1]`. Defaults to `1`. */
  tint?: number;
  /** Base token blended beneath `fill`. Defaults to `'ground'`. */
  over?: Paint;
  ink?: Paint;
  edge?: Paint;
  /** Blend opacity of `edge` over the item background in `[0, 1]`. Defaults to `1`. */
  edgeTint?: number;
  edgeWidth?: number;
  corner?: number;
  rule?: 'top' | 'none';
  ruleWidth?: number;
}
/** Layout-affecting properties restricted to static kind/depth rules so interactive state never shifts geometry. */
interface Geometry { opensAt?: number; layout?: string; sign?: string | null }
interface StillRule {
  kind?: Sort | (string & {}) | readonly string[];
  depth?: number | readonly [from: number, to: number];
  state?: undefined;
  where?: undefined;
  set: Paints & Geometry;
}
interface LiveRule {
  kind?: Sort | (string & {}) | readonly string[];
  depth?: number | readonly [from: number, to: number];
  state?: RuleState;
  where?: Where;
  set: Paints;
}
type Rule = StillRule | LiveRule;
/** Final computed appearance of an item after all matching rules resolve. Colors are `#rrggbb`. */
interface Look {
  readonly fill: string; readonly edge: string; readonly ink: string;
  readonly edgeWidth: number; readonly corner: number;
  readonly rule: 'top' | 'none'; readonly ruleWidth: number;
  readonly sign: string | null;
  readonly opensAt: number; readonly layout: string | null;
}
```

</details>

<details>
<summary>Pen declarations</summary>

```ts
// types/pen.d.ts: Level, Draw, TextLook, Pen
/** Size tier for progressive detail rendering, from smallest to largest. */
type Level = 'name' | 'glance' | 'face' | 'page' | 'open';
/** Pure deterministic draw callback (no clocks, randomness, or I/O). */
type Draw = (pen: Pen, thing: Thing) => void;
/** Text styling options. Defaults to `text`, `leaf`, and `ink`. */
interface TextLook {
  size?: TextSize;
  weight?: Weight;
  ink?: Paint;
  /** Maximum width in px; overflowing text truncates with an ellipsis between characters. */
  most?: number;
  /** Alignment within `most`, or anchor relative to `x` when `most` is omitted. */
  align?: 'start' | 'center' | 'centre' | 'end';
}
/** Coordinates are CSS px at text scale 1 from the top-left corner. Drawing is clipped to `[0, w] × [0, h]`. */
interface Pen {
  readonly w: number;
  readonly h: number;
  rect(x: number, y: number, w: number, h: number,
    o?: { fill?: Paint; edge?: Paint; width?: number; corner?: number }): void;
  /** Polyline coordinates `[x0, y0, x1, y1, ...]`. */
  line(points: readonly number[], o?: { ink?: Paint; width?: number }): void;
  /** Single line of text clipped at `most`. `y` is the top edge. Returns rendered width. */
  text(words: string, x: number, y: number, o?: TextLook): number;
  /** Wrapped text limited to `rows` lines. Returns rendered height. */
  wrap(words: string, x: number, y: number, w: number, rows: number, o?: TextLook): number;
  /** Draw a registered kind or built-in icon. */
  sign(name: string, x: number, y: number, size: number, ink?: Paint): void;
  /** Draw an image centered inside the box. Optional `until` shows a low-res placeholder while loading. */
  image(src: string, x: number, y: number, w: number, h: number, say: string, until?: string): void;
  sheet(sheet: Sheet, x: number, y: number, w: number, h: number): void;
  /** Measure text width at text scale 1. */
  measure(words: string, o?: TextLook): number;
  /** Render the default kind drawing this callback overrides (counts toward the draw budget). */
  base(): void;
}
```

</details>

<details>
<summary>Sheet declarations</summary>

```ts
// types/sheet.d.ts: Fact, Sheet, Part, Form
/** Key-value fact tuple with an optional target item ID for navigation. */
type Fact = readonly [name: string, value: string, go?: string];
/** Structured preview document. `parts` may be empty when `facts` or `about` is populated. */
interface Sheet { name: string; about?: string; facts?: readonly Fact[]; parts: readonly Part[] }
/** A named section within a Sheet. */
type Part = { name: string } & Form;
type Form =
  | { facts: readonly Fact[] }
  | { table: { names: readonly string[]; right?: readonly boolean[]; rows: readonly (readonly string[])[] } }
  | { list: readonly string[] }
  | { text: string }
  /** Hierarchical rows: `[depth, label, optionalNote]`. */
  | { tree: readonly (readonly [number, string, string?])[] }
  /** Proportional horizontal bars: `[label, fraction 0..1, displayValue]`. */
  | { bars: readonly (readonly [string, number, string])[] }
  /** Step-sequencer pattern: rows of `[label, velocities 0..1]` grouped by beat. */
  | { steps: { group: number; rows: readonly (readonly [string, readonly number[]])[] } }
  | { grid: readonly (readonly [string, readonly string[]])[] }
  /** Normalized line plot `[x, y]` in `[0, 1]` with endpoint labels. */
  | { curve: { points: readonly (readonly [number, number])[]; from: string; to: string } }
  /** Musical note events: `[start, pitch, duration]`. */
  | { notes: readonly (readonly [number, number, number])[] }
  | { colors: readonly (readonly [string, string])[] };
```

</details>

### Diagnostics and page-free tools

`zoom-atlas/check` exports check and tell. `zoom-atlas/core` also supplies
theme compilation, layouts, drawing, SVG and source readers.
A reader watch receives a source change or a load notification.

<details>
<summary>Fault declarations</summary>

```ts
// ui/lib/command-graph/index.d.ts: Fault, FaultError
/** Structured diagnostic describing a fault, where it occurred, expected shape, and suggested fix. */
interface Fault {
  /** Stable machine-readable fault code (e.g. `key.twice`, `command.throws`). */
  code: string;
  /** Location in the registered definition (e.g. `cart commands.add`). */
  at: string;
  found: string;
  wanted: string;
  /** Suggested fix. */
  repair: string;
  /** Underlying error when an exception was thrown. */
  cause?: unknown;
  /** Optional host entity ID associated with the fault. */
  thing?: string;
}
/** Error thrown when engine registration fails validation. Contains all collected faults. */
class FaultError extends Error {
  constructor(faults: readonly Fault[]);
  readonly faults: readonly Fault[];
}
```

```ts
// types/fault.d.ts: Inspection
/** Diagnostic explanation of why an item renders with its current appearance. */
interface Inspection {
  id: string;
  kind: string;
  /** Plugin providing the kind and how it was resolved. */
  from: { plugin: string; by: 'name' | 'match' | 'nothing' };
  depth: number;
  state: readonly RuleState[];
  level: Level;
  look: Look;
  /** Matching rules in application order, listing which properties each rule contributed. */
  rules: readonly { from: string; at: number; rule: Rule; set: readonly string[] }[];
  /** Effective foreground/background contrast ratios for text drawn on this item. */
  words: readonly { ink: PaintName; on: PaintName; ratio: number; moved: boolean }[];
  faults: readonly Fault[];
}
```

</details>

<details>
<summary>Check declarations</summary>

```ts
// types/check.d.ts: CheckPart, Report, check, tell
type CheckPart = 'shape' | 'reading' | 'kinds' | 'targets';
interface Report {
  ok: boolean;
  parts: readonly { part: CheckPart; ok: boolean; tried: number; faults: readonly Fault[] }[];
}
/** Validate a theme across four checks: `shape` (names and rules), `reading` (7:1 text and 3:1 edge contrast),
 * `kinds` (distinguishable under color-vision deficiencies), and `targets` (label room on phone widths). */
function check(theme: Theme | string, o?: { only?: readonly CheckPart[] }): Promise<Report>;
/** Format a validation report as human-readable text with suggested fixes. */
function tell(report: Report): string;
```

</details>

<details>
<summary>Core declarations</summary>

```ts
// types/core.d.ts: themes, layouts, Dressed, look, css, Drawn, Drawing, pen
/** Built-in themes. */
const themes: Readonly<Record<'paper' | 'white' | 'black' | 'newspaper' | 'circuit' | 'storybook', Theme>>;
/** Built-in layouts. */
const layouts: Readonly<Record<'treemap' | 'rows' | 'plan' | 'columns' | 'time', Layout>>;
/** Resolved theme for a specific color mode, including computed hex colors and any contrast repairs. */
interface Dressed {
  readonly name: string;
  readonly mode: Mode;
  readonly dark: boolean;
  /** Map of token name to resolved `#rrggbb` color string. */
  readonly names: Readonly<Record<string, string>>;
  readonly faults: readonly import('./fault.js').Fault[];
  readonly [made]: 'look';
}
function look(theme: Theme | string, mode?: Mode,
  o?: { density?: 'roomy' | 'normal' | 'dense'; rules?: readonly { from: string; at: number; rule: Rule }[] }): Dressed;
/** Serialize a resolved theme into a CSS custom-property rule for SSR or pre-script styling. */
function css(look: Dressed, selector: string): string;
/** Opaque drawing primitive produced by `pen()`. */
interface Drawn { readonly [made]: 'mark' }
interface Drawing { readonly marks: readonly Drawn[]; readonly w: number; readonly h: number;
  readonly words: readonly string[]; readonly faults: readonly string[] }
/** Execute a kind's draw callback headlessly for testing or SVG export. `measure` returns text width at size 1. */
function pen<T>(draw: (pen: Pen, thing: T) => void, thing: T, w: number, h: number,
  o: { measure(text: string, weight: number): number; paint?(name: string, word?: boolean): string; sign?(name: string): string | undefined;
    budget?: number }): Drawing;
```

```ts
// types/core.d.ts: svg, read, laid
/** Render drawing primitives to standalone SVG markup. */
function svg(marks: readonly Drawn[], w: number, h: number, o?: { ground?: string; say?: string; id?: string }): string;
/** Wrap a `Source` in a shared paged cache and subscription reader. */
function read(source: Source, o?: { keep?: number; name?: string }): Data & {
  thing(id: string): import('./data.js').Thing | null;
  watch(tell: (change: SourceChange | { type: 'loaded' }) => void): import('./data.js').Stop;
  close(): void };
/** Compute Atlas spatial layout chunks headlessly for testing or inspection. Internal chunk shape may change. */
function laid(source: Source, o?: { layouts?: Record<string, Layout>; aspect?: number; name?: string }): {
  readonly root: string; chunk(id: string, signal?: AbortSignal): Promise<unknown>; close(): void };
```

</details>
