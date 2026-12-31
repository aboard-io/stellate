# Zoom Atlas in five minutes

Show a tree as a map, a list or an app with windows. Paper is the default theme.
The same data, pictures and editors work across shells.

Run `npm pack` in the release source or get the resulting archive from its maintainer.
Put it in an empty folder. Run these commands there with Node, npm and Python 3.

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

### Show a command graph

Call `createCommandAtlas(element, engine)` with a command graph engine or an
existing command map. Each public command gets a place in its owner's group.
Zoom to see its help and edit its arguments. Numbers, choices, switches,
text and structured JSON come from the input schema. Only a submit runs the
command. It checks the live arguments and reports the result or refusal.
An engine or prebuilt map can supply its own Undo and Redo. An explicit
`history` takes precedence. Call `app.destroy()` when the interface goes away.

With an engine, pass `placements` as a list or a function returning a list
to select, order, group, rename or pre-bind controls. A placement such as
`{ key: 'twice', command: 'beat:repeat', group: 'Rhythm', bind: { value: 2 } }`
offers one action with no field to edit. The key is its address. With a
prebuilt map, define placements when creating the map. For a custom drawing
or editor, pass your plug-in in `use` and return its kind from `kind(item)`
for just those placements. The plug-in gets the map item as `thing.data`.
Call `app.commandMap.run(key, values)` for the same checks as the built-in editor.

For a rehearsal without a page, import `fromCommands` and `laid` from
`zoom-atlas/core`. Use `const data = fromCommands(engine)`, inspect
`data.commandMap.read()` and check the layout with `laid(data, { aspect })`.
Exercise the chosen keys through `data.commandMap.run` and verify the new
state. Close the layout and call `data.close()` to stop following the engine.

### Give a map more than one view

A view is a named way of working on the current app state. Declare the
views alongside the app's command bindings. Give each one a stable key, a
translated label and optionally a selection of placement keys or a predicate.
Selections may overlap. Zoom Atlas gives each view a place, creates its editor
when entered, and handles focus, navigation, suspension and cleanup. A view
never owns a copy of the song. The command graph owns the rules and history.

For the beat example in the README, replace the call to `createCommandAtlas`
with the following. The first view generates the whole editor. The second
one draws the current pattern and edits it via the very same command.

```js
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

### Compile a workspace for a task

Give Atlas a map from `compileMap` in `zoom-atlas/graph`. Its `viewPlan`
describes places using stable keys, translated labels and groups of commands.
Atlas creates one view per place. With no explicit plan the compiler makes
one view per initial group. Pass `views` to override the plan completely.

For a print shop, an operator needs a copy count, margins and paper size.
The proof shows the many labels that will be printed from those few inputs.
A compiler for a mailing list might reuse the same proof renderer.

```js
const map = compileMap(engine, {
  project: () => templateControls(template()),
  views: [
    { key: 'layout', label: 'Page setup', groups: ['Page'] },
    { key: 'proof', label: 'Print proof', groups: ['Page', 'Label'], role: 'proof' }
  ]
})
const app = createCommandAtlas('#shop', map, {
  open: ['layout'],
  renderers: { proof: { draw: drawSheet, mount: editSheet } }
})
```

Here the host supplies the template reader, its placements and the optional
sheet renderer. The standard form works before either drawing function exists.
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

### Show a bill, or any XML

`ui/lib/atlas/src/page/demo/any.html` has this and the next three recipes at work:
add `?show=bill`, `sound`, `agents` or `commands`. Serve the folder of the repository.

What has a number or a heading of its own is a thing. Words that stand between
things are things too, so nothing is left out. With `flow`, a reference inside
the document is a line when you choose what holds it.

```js
import { createAtlas } from 'zoom-atlas'
import flow from 'zoom-atlas/flow'
import { fromXML } from 'zoom-atlas/xml'

/** @param {string} bill */
export const show = async bill =>
  createAtlas('#bill', { data: fromXML(await (await fetch(bill)).text()), use: [flow] })
```

### Show what feeds what

Give an item `data: { to: ['id'] }`. What feeds stands before what it feeds,
across on a wide screen and down on a phone. Circles are allowed.

```js
import { createAtlas } from 'zoom-atlas'
import flow from 'zoom-atlas/flow'

export const app = createAtlas('#sound', { use: [flow], data: [
  { id: 'voice', name: 'Voice', data: { to: ['mixer'] } },
  { id: 'drums', name: 'Drums', data: { to: ['mixer'] } },
  { id: 'mixer', name: 'Mixer' }
] })
```

### Show what happens now

Send a row as a line of JSON or as an event. A row with a known `id` changes
that thing. `up` is what it is in. `{ "id": "a", "gone": true }` takes it away.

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

### Prove what the commands of a plug-in can do

`explore` does every command in every state, with every answer that a server may
give, in any order. `always` is what must be so in each. What breaks it is told
by the shortest way there. `whole` says whether every state was reached, by every
input. `some` names the inputs of which only a few were tried: say in `words` which
texts and numbers matter for them.
`fuzz` goes on by chance where there are too many. The same seed goes the same
way. The map is there, and nobody sees it: its own commands, for the eye, the
lock and what is chosen, are under `map:`. Name them in `only` to walk them too.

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

### Use the commands and the proofs with no map

`zoom-atlas/graph` is the same engine for any program, and a package of its own in
`ui/lib/command-graph`, whose README has all of it: also `clashes`, for one key that
means two things, and `stroll`, a walk by chance over the real page. A command says what is to
change, as data. The engine does all of it or nothing, takes it back, keeps a
log, and plays the log again. `world` is what is outside, for commands to look
at. What a command came to that looked is in the log, so a replay needs no world.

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

### Say it in another language

Give `words` the English sentence, with `{}` for what is put in it. Use `{0}`
and `{1}` when the order is another. Set `lang` and `dir` on the page.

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
function createAtlas(el: string | HTMLElement, o: AtlasOptions): Atlas;
/** Each of these three checks what it is given, freezes it and gives it back */
function definePlugin<S extends object = object, const N extends PluginName = PluginName, const C extends Record<string, unknown> = Record<string, unknown>,
  const E extends Record<string, unknown> = Record<string, unknown>>(plugin: Written<S, N, C, E>): Plugin<S, N>;
function defineTheme(theme: Theme): Theme;
function defineShell(shell: Shell): Shell;
function fromRows<T>(rows: readonly T[], how?: RowMap<T>): Full<readonly T[]>;
function fromTree(root: Item): Full<Item>;
function fromTree<T>(root: T, how: TreeMap<T>): Full<T>;
function fromPages(children: Source['children'], more?: Partial<Source>): Source;
```

```ts
// types/index.d.ts: fromServer, defaults
function fromServer(url: string, o?: { token?: string; fetch?: typeof fetch }): Source;
/** what is used when nothing is said */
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
  /** Initially open IDs. The last is in front. */
  open?: readonly string[];
  /** Check command determinism and undo during development. */
  check?: boolean;
  /** plug-ins, after the defaults. The order is that of the list */
  use?: readonly Plugin[];
  /** what is there before them. [] for a bare map */
  defaults?: readonly Plugin[];
  /** a theme, or the name of one that was made. `paper` when nothing is said */
  theme?: Theme | string;
  /** `auto`, when nothing is said: as the system is set, dark or light, and with more contrast when it asks for that */
  mode?: 'auto' | Mode;
  /** after the theme's own */
  rules?: readonly Rule[];
  /** how early things open, and how much room is round words */
  density?: 'roomy' | 'normal' | 'dense';
  /** the size of all type, 1 to 4 */
  type?: number;
  /** a shell, or the name of one. `map` when nothing is said */
  shell?: Shell | string;
  /** other words for the library's own: by name, by the whole name of a command, or by the English sentence with {} for
   * what is put in it: 'There is no "{}" here. Give the id of a thing that is there'. {0} and {1} when their order is another */
  words?: Record<string, string>;
  /** true: the address of the page. Or your own */
  address?: boolean | Address;
  /** from a command to its key. null: none. These are the last word */
  keys?: Record<string, string | readonly string[] | null>;
  /** false turns off app, region and map shortcuts. Tree navigation stays on. */
  shortcuts?: boolean;
  /** the settings of plug-ins, as `acme/review:mine` */
  settings?: Record<string, Setting['default']>;
  /** the history of your own program, for undo and redo */
  history?: History;
  /** at least four lines. The most lines that the log keeps. 2,000 when nothing is said. Infinity keeps all of them */
  log?: number;
}
interface Address {
  read(): string;
  /** step: it is a step that Back goes to */
  write(address: string, step: boolean): void;
  watch?(changed: () => void): Stop;
}
type Ran = { ok: true; said?: string } | { ok: false; why: string };
interface MenuItem { command: string; args?: Json; name?: string }
interface Atlas {
  /** Everything that is done goes through here. group: runs of one drag have the same, and are one step to take back */
  run(command: string, args?: Json, o?: { group?: string }): Ran;
  /** true, or why not. It changes nothing */
  can(command: string, args?: Json): true | string;
  /** Select a loaded item or fetch it with get. now skips animation. afar: a map shows all of it, with the item in its frame. */
  go(id: string, o?: { open?: boolean; now?: boolean; afar?: boolean }): Promise<boolean>;
  /** changes any of the options. The place is kept, and what is open stays open */
  update(o: Partial<Omit<AtlasOptions, 'open' | 'check'>>): void;
  /** a question that must be answered. Escape gives the safe answer */
  ask(q: Question): Promise<string>;
  menu(at: Element, items: readonly MenuItem[]): void;
  /** a thing that is loaded */
  thing(id: string): Thing | null;
  /** what is on the map now */
  shown(): readonly Placed[];
  /** why a thing looks as it does */
  inspect(id: string): Inspection | null;
  readonly data: Data;
  readonly state: State;
  readonly place: Place;
  readonly chosen: string | null;
  readonly shell: ShellNow;
  /** Shortcut to command ID, region name or local map action. */
  readonly keys: ReadonlyMap<string, string>;
  readonly commands: ReadonlyMap<string, AnyCommand>;
  readonly history: History;
  /** What was run, and what was answered. Of going from thing to thing only the last is kept, and of all the last `log` lines */
  readonly log: readonly LogLine[];
  readonly faults: readonly Fault[];
  address(): string;
  goTo(address: string): Promise<boolean>;
  on<K extends keyof Events>(type: K, tell: (e: Events[K]) => void): Stop;
  /** the first picture is there */
  readonly ready: Promise<void>;
  toSVG(): string;
  /** what its kind draws on an item, as SVG of this size in px, for use outside the map. '' when its kind draws nothing */
  picture(id: string, w: number, h: number): string;
  toText(cols: number, rows: number): string;
  /** gives the element back as it was */
  destroy(): void;
}
interface Events {
  place: Place;
  choose: { id: string | null };
  open: { id: string };
  close: { id: string };
  setting: { name: string; value: Json };
  /** a theme, a mode or the size of type has changed: ask `paint` again */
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
/** Ends what began it. It may be called more than once */
type Stop = () => void;
interface Size { w: number; h: number }
/** What can be written down as JSON. What is kept, sent or written in the log is only this */
type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json | undefined };
/** One thing, as a source gives it */
interface Item {
  /** the same thing has the same id, always. Without one, it is made from the names on the way to it */
  id?: string;
  name: string;
  kind?: string;
  /** how much of the map it asks for, beside the others in the same place. 1 when nothing is said */
  size?: number;
  /** a short second line */
  note?: string;
  /** its place among the others. Without it, the order is that of the list */
  order?: number;
  /** from and to, in years */
  when?: readonly [number, number];
  /** what your own rows hold. `match` and `where` look in it by name; your own plug-ins do what they like. One name is
   * the library's: with `door: true` a thing leads to another place, and is no tab beside its neighbours. Who made the rows knows what they
   * hold, and says it: `Thing & { data: { load: number } }` */
  data?: unknown;
  /** how many children it has, when they are to be asked for */
  count?: number;
  /** true: it has children, to be asked for */
  children?: readonly Item[] | true;
}
/** One thing, as the library gives it back. It is frozen */
interface Thing extends Readonly<Omit<Item, 'children'>> {
  readonly id: string;
  readonly kind: string;
  readonly size: number;
  /** what it is in. null: it is everything */
  readonly up: string | null;
  /** Child count. 1 also means children are present but the count is unknown. */
  readonly count: number;
}
/** Some of the children of one thing. */
interface Page {
  items: readonly Item[];
  /** how many there are in all, when that is known */
  total?: number;
  /** which children there are, and in what order, as a number that only goes up. The first page pins it. A page
   * with a lower one is dropped; a higher one moves all the pages on */
  rev: number;
  /** what the source wants to be given for the next page, when it cannot go by number */
  cursor?: string;
}
interface PageAsked {
  from: number;
  limit: number;
  cursor?: string;
  /** it goes off when nobody wants the answer any more */
  signal: AbortSignal;
}
```

```ts
// types/data.d.ts: Asked, SourceChange, Source, Located, Hit, Link, Content
interface Asked { signal: AbortSignal }
/** What changed at the source. A watch says nothing else */
type SourceChange =
  /** facts of things. Nothing beside them is asked again */
  | { type: 'patch'; items: readonly (Partial<Item> & { id: string })[] }
  /** other children in it, or another order */
  | { type: 'children'; id: string; rev: number }
  | { type: 'remove'; ids: readonly string[] }
  /** ask for everything again */
  | { type: 'reset' };
/** Where things come from: rows, a server, files. Only `root` and `children` are needed */
interface Source {
  readonly root: string;
  children(id: string, q: PageAsked): Promise<Page>;
  /** things that are not loaded, by id. One that is gone is left out */
  get?(ids: readonly string[], q: Asked): Promise<readonly Item[]>;
  /** the way to a thing that is not loaded. null: there is no such thing */
  locate?(id: string, q: Asked): Promise<Located | null>;
  /** what is in a thing: its words, or where its picture is */
  content?(id: string, q: { from: number; signal: AbortSignal }): Promise<Content>;
  search?(words: string, q: { limit: number; signal: AbortSignal }): Promise<readonly Hit[]>;
  links?(id: string, q: Asked): Promise<readonly Link[]>;
  watch?(changed: (change: SourceChange) => void): Stop;
}
interface Located {
  /** the ids from the root down to what holds it */
  path: readonly string[];
  /** its number among the children there. It says which range to load */
  at?: number;
}
interface Hit { id: string; name: string; kind?: string; path?: readonly string[] }
/** `from` uses `to`, `count` times */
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
/** A source of your own rows. The map follows what you change */
interface EditableSource<T = unknown> extends Source {
  /** all of the rows anew. What stays keeps its place where it can */
  set(rows: T): void;
  patch(id: string, facts: Partial<Item> | { [key: string]: unknown }): void;
  remove(...ids: string[]): void;
}
/** How a row is read. A name of one of its fields, or a function */
interface RowMap<T> {
  id?: keyof T | ((row: T) => string);
  name?: keyof T | ((row: T) => string);
  kind?: keyof T | ((row: T) => string);
  size?: keyof T | ((row: T) => number);
  note?: keyof T | ((row: T) => string);
  /** its place among the others */
  order?: keyof T | ((row: T) => number);
  /** from and to, in years */
  when?: keyof T | ((row: T) => readonly [number, number] | undefined);
  /** 'name': by name, as a person counts: 2 is before 10. Or a comparison of two rows. Without it, the order is that of
   * the list */
  sort?: 'name' | ((a: T, b: T) => number);
  /** the names of what it is in, from the outside in */
  group?: (row: T) => readonly string[];
  /** what becomes `thing.data`. The row itself when nothing is said */
  data?: (row: T) => unknown;
}
interface TreeMap<T> extends Omit<RowMap<T>, 'group'> { children?: (node: T) => readonly T[] | undefined }
/** What was asked for, as it is now. While it loads, and when it failed, `value` is what was there before */
type Reading<T> =
  | { state: 'ready'; value: T }
  | { state: 'loading'; value: T | null }
  | { state: 'failed'; value: T | null; fault: Fault; retry(): void };
interface Range {
  from: number;
  total: number | null;
  things: readonly Thing[];
}
/** The way in which bodies and plug-ins read a source. Each tells at once what there is and again at each change,
 * until it is stopped. What several ask for is loaded once */
interface Data {
  /** at most 200 at a time */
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
/** whose it is, a stroke, and what it is */
type PluginName = `${string}/${string}`;
/** Kinds are global. Other names are local. For example, `done` in acme/review is `acme/review:done` outside. S: its state */
interface Plugin<S extends object = object, N extends string = PluginName> {
  name: N;
  version: string;
  api: 1;
  about: string;
  /** plug-ins that must come before it */
  needs?: readonly string[];
  /** what it takes the place of: `zoom-atlas/files:table`. Taking a name that is not said here is a fault */
  replaces?: readonly string[];
  /** its own colors, each with what it is for. A theme may change them, in `color.own` */
  tokens?: { color?: Record<string, OwnColor> };
  words?: Record<string, string>;
  rules?: readonly Rule[];
  settings?: Record<string, Setting>;
  /** what its own state is at first: plain JSON. Only its commands change it */
  state?: S;
  kinds?: Record<string, Kind<S>>;
  layouts?: Record<string, Layout>;
  lenses?: Record<string, Lens>;
  overlays?: Record<string, Overlay<S>>;
  commands?: Record<string, Command<S, unknown>>;
  effects?: Record<string, AnyEffect>;
  /** what it would do as things stand, best first, each with why (`createHelp`) */
  hints?(ctx: Context<S>): readonly Hint[];
  views?: Record<string, View<S>>;
  shells?: Record<string, Shell>;
  /** only for what lives: timers, sockets, listeners. It gives back how to end them */
  start?(host: PluginHost<S>): void | Stop;
}
/** A plug-in as it is written. The state of its commands, and what each command and effect takes, come from `state` and `input`:
 * nothing is declared twice, and a slip is told before anything runs. C: the schemas of its commands. E: those of its effects */
type Written<S extends object, N extends string, C, E> = Omit<Plugin<S, N>, 'commands' | 'effects'> & {
  commands?: { [K in keyof C]: Command<S, Taken<C[K]>, Taken<C[K], false>, C[K]> & { input?: Schema } };
  effects?: { [K in keyof E]: Omit<Effect<Taken<E[K]>>, 'input'> & { input?: E[K] & Schema } };
};
/** what a schema lets through. Without one, nothing. Without Filled it is what may be given: a name with a `default` may then be left out */
type Taken<S, Filled extends boolean = true> = Schema extends S ? {} : Given<S, Filled>;
type Setting = { doc: string; address?: boolean } & (
  | { type: 'boolean'; default: boolean }
  | { type: 'number'; default: number; least?: number; most?: number }
  | { type: 'text'; default: string }
  | { type: 'choice'; default: string; choices: readonly [string, ...string[]] }
);
/** What a plug-in may do. It is less than the atlas: it cannot end it, change its options or ask a question */
interface PluginHost<S extends object = object> extends Pick<Atlas,
  'run' | 'can' | 'go' | 'thing' | 'data' | 'menu' | 'on' | 'place' | 'chosen'> {
  /** the plug-in's own state, as in a command */
  readonly state: Readonly<S>;
  /** one of the plug-in's settings. undefined: it has none of this name */
  setting(name: string): Setting['default'] | undefined;
  /** the color of a token now, as '#rrggbb', for a canvas of your own. The event `theme` says when to ask again */
  paint(token: Paint): string;
  /** says that pictures or marks must be made again, though no thing and no state has changed */
  changed(): void;
  fault(what: Fault | Error): void;
}
/** What a shell goes by when it does not know the kind */
type Is = 'thing' | 'list' | 'tool' | 'editor' | 'form';
/** A kind that is named on the thing beats a match, and the last match wins. All that is said must fit */
interface Match {
  /** names that its data must have */
  data?: readonly string[];
  /** ends of its name: '.csv' */
  ends?: readonly string[];
}
interface Kind<S extends object = object> {
  name: string | readonly [one: string, many: string];
  color?: string;
  /** an SVG path, drawn as a line in a square of 24 */
  sign?: string;
  is?: Is;
  match?: Match;
  /** what a person hears who cannot see it: a few words, the main fact first */
  say?(thing: Thing): string;
  /** a sheet, which the library sets at every size. null: this one has none */
  read?(content: Content | null, thing: Thing): Sheet | null;
  /** or marks of your own. A level that is missing uses the one before */
  draw?: { glance?(pen: Pen, thing: Thing): void; face?(pen: Pen, thing: Thing): void; page?(pen: Pen, thing: Thing): void };
  /** its picture is all there is of it: from edge to edge and at any size, with no name written on it. The name is still said */
  bare?: boolean;
  open?: Open<S>;
}
type Quad = readonly [x: number, y: number, w: number, h: number];
```

```ts
// types/plugin.d.ts: Layout, Head, Lens, Overlay, Mark, Join, LiveAt, View
/** Numbers in, numbers out, and the same answer each time */
interface Layout {
  name: string;
  fits(things: readonly Thing[]): boolean;
  /** never more than 200 things. Each gets a box, in the same order. `of` is the thing they are in */
  place(things: readonly Thing[], box: Size, of: Thing | null): readonly Quad[];
  /** 'keep': where a box is means something, as in a table or on a scale. Each stays where it was put, to the last px, and is never
   * gathered with others however small it is. The layout has the whole box, and leaves the room for names itself (`heads`) */
  small?: 'gather' | 'keep';
  /** for the layout of everything, where it keeps: how many windows high all of it is, 1 or more. It is then as wide as the
   * window from the start, and one goes down it as down a page. Without this all of it is in the window at once */
  tall?(things: readonly Thing[]): number;
  /** the names of rows and columns, for a layout that keeps. They stay in sight at the edge of the window while what they
   * are of is in sight. `of` is the thing they are in */
  heads?(things: readonly Thing[], box: Size, of: Thing | null): readonly Head[];
}
interface Head {
  name: string;
  at: Quad;
  /** the edge that it is held at */
  side: 'top' | 'left';
  /** where in its box the name is: at its start, unless this says its end */
  align?: 'start' | 'end';
  /** the thing that a press goes to. Without it, the one that the layout is of */
  id?: string;
  /** a press opens that thing, and does not only go to it */
  opens?: boolean;
  /** a press makes this much of the box fill the width of the window, from x and so wide, and the next press shows all again */
  fills?: readonly [x: number, w: number];
  /** whether its row or column is the one that is at work: its name then stands on a tint of its color. Asked at each frame */
  on?: () => boolean;
  /** a color beside the name, such as that of its row */
  color?: string;
}
/** Colors things by a number. It is asked once a thing, never once a frame */
interface Lens {
  name: string;
  /** 0 to 1, or null for what has none */
  value(thing: Thing): number | null;
  ramp: readonly [Paint, Paint, ...Paint[]];
  ends: readonly [least: string, most: string];
  say(thing: Thing): string;
}
/** Marks on things. It says what; the map finds room, counts what is in closed things and keeps off names */
interface Overlay<S extends object = object> {
  marks(ctx: Context<S>): readonly Mark[];
  /** what a closed thing says of the marks in it */
  roll?(count: number): string;
  /** what feeds what: lines from the right side of one thing to the left side of another. They are asked for again when the
   * things or the state change, and `level` at each frame that is drawn */
  joins?(ctx: Context<S>): readonly Join[];
  /** drawn over the map at each frame, in px of the window at type 1. `true` asks for the next frame too. Keep it small */
  live?(pen: Pen, at: LiveAt): boolean | void;
  /** the same, and also over the names of rows and columns that are held at the edge of the window: a ruler along the top */
  ruler?(pen: Pen, at: LiveAt): boolean | void;
  /** controls that can be used in things where they are, without opening them. `box` is empty at first, lies over the map and is
   * the plug-in's own; what it puts there it places at each frame, by the same px. A finger on one of them is its own, and with a
   * second finger the map is zoomed. It is hidden while something opens. `true` asks for the next frame too */
  controls?(box: HTMLElement, at: LiveAt): boolean | void;
}
interface Mark {
  /** the id of a thing */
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
  /** how much goes that way, 0 to 1: how thick the line is */
  much?: number;
  /** it is there, and steps back behind the others */
  faint?: boolean;
  /** it goes whichever way the other thing is, with a point at its end, and round what stands between, or behind it */
  any?: boolean;
  /** along the gap beside what it comes from, under whatever stands between, and in at the foot of where it goes */
  under?: boolean;
  /** what goes through it now, 0 to 1 */
  level?(): number;
}
interface LiveAt {
  /** where a thing is now, or null when it is not seen */
  of(id: string): { x: number; y: number; w: number; h: number } | null;
  w: number;
  h: number;
}
/** Another way to look at the same things, for a region of a shell */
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
/** What a command, a mark or a view may look at. It is frozen, and nothing in it changes while it is read */
interface Context<S extends object = object> {
  /** the plug-in's own state. No other plug-in sees it */
  readonly state: Readonly<S>;
  readonly place: Place;
  readonly chosen: string | null;
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  /** ms since 1970, when the command was run. It is in the log, so that a run plays again the same */
  readonly now: number;
  /** one of the plug-in's settings. undefined: it has none of this name */
  setting(name: string): Setting['default'] | undefined;
  /** a thing that is loaded */
  thing(id: string): Thing | null;
  /** all that are loaded. For marks and lines: a command that goes by it depends on what was looked at before */
  things(): Iterable<Thing>;
  /** The map as it is seen now, or null when none is. Look, and ask nothing else of it: it may change with any version. What a command
   * comes to that looked is in the log */
  readonly world: unknown;
}
/** Something that can be done, which may look at all of the above. S: the state of its plug-in. A: what it takes */
type Command<S extends object = object, A = unknown, E = A, I = graph.Schema> = graph.Command<S, A, Context<S>, E, I>;
/** Something that waits. It has the atlas's data */
type Effect<I = unknown, O = unknown> = graph.Effect<I, O, Data>;
```

```ts
// ui/lib/command-graph/index.d.ts: Command, Schema, Call, Done, Later, Answered
/** Something that can be done. `can` and `does` answer at once, change nothing, and ask no clock and no network */
/** S: the state of its part. A: what it takes. C: what it looks at. E: what is given, before the defaults are filled in */
interface Command<S = unknown, A = unknown, C = Context<S>, E = A, I = Schema> {
  /** what it does, as a tip and an agent say it */
  doc: string;
  /** its name on a button and in a list, one or two words: `Export`. Without it, `doc` is shown */
  label?: string;
  /** For what is on or off: whether it is on. Its button is then pressed, and its row has a mark. It answers like `can` */
  pressed?(ctx: C): boolean;
  /** what it takes. Without it, nothing */
  input?: I;
  /** the keys it asks for: `R`, `Mod+Z`. A person's own come first */
  keys?: string | readonly string[];
  /** where a thumb finds it. `inner`: only another command or an effect runs it, and it is in no list */
  touch?: 'bar' | 'more' | 'tap' | 'view' | 'inner';
  /** the command whose place it takes, by its whole name: `cart:add`. Whoever runs that one runs this */
  replaces?: string;
  /** true, or why not, in words. Without it, always */
  can?(ctx: C, args: A): true | string;
  does(ctx: C, args: A): Done<S>;
  // ---- help (`createHelp`). All of it may be left out
  /** what else people call it, for `find` */
  words?: readonly string[];
  /** inputs that show it, each with what it is for. They are checked against `input` */
  examples?: readonly Example<E>[];
  /** what to do first, when `can` says no, so that it can be done */
  needs?(ctx: C, args: A): readonly Call[];
  /** what goes well after it, best first */
  next?(ctx: C, args: A): readonly Hint[];
  /** the commands that this one does a row of at once: whoever repeats one of them hears of this */
  spares?: readonly string[];
  /** it only goes about, and makes nothing: a view, a selection */
  goes?: boolean;
}
/** JSON Schema, as much of it as is read here. One thing is stricter: a name that `properties` does not have is
 * refused, unless `additionalProperties` is true, so that a slip is found. What is left out gets its `default` */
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
/** A command and what it is given. In its own part `add` is enough; from outside it is `cart:add` */
type Call = readonly [command: string, args?: Json];
/** What a command gives back. It is checked, and does all of it or nothing */
interface Done<S = unknown> {
  /** the parts of the part's own state that change */
  set?: Partial<S>;
  /** other commands, in the same step. If one cannot be done, none of it is */
  run?: readonly Call[];
  /** what a person is told */
  say?: string;
  /** what waits: effects to begin once it is done */
  later?: readonly Later[];
  /** how to take it back. A command that changes data must say. Without it, it is not in the history */
  back?: readonly Call[];
}
/** An effect to begin */
interface Later {
  /** its name in the part */
  effect: string;
  input?: Json;
  /** a newer one with the same key cancels this one, and a late answer is dropped */
  key?: string;
  /** the command that takes the answer, as `{ input, answer }` */
  done?: string;
  /** the command that is told of a failure, as `{ input, why }` */
  failed?: string;
}
/** What a command named in `done` is given, and one named in `failed` */
interface Answered<I = Json, O = Json> { input: I; answer: O }
```

```ts
// ui/lib/command-graph/index.d.ts: Failed, Effect, History, LogLine
interface Failed<I = Json> { input: I; why: string }
/** Something that waits: a request, a file. It cannot change anything: its answer goes to a command */
interface Effect<I = unknown, O = unknown, D = unknown> {
  doc: string;
  input?: Schema;
  does(input: I, q: { signal: AbortSignal; data: D }): Promise<O>;
}
/** The history of what was changed. A program that has its own lends it, and then none is kept here */
interface History {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  undo(): void;
  redo(): void;
}
/** A diagnostic log entry. Refused commands are omitted.
 * inner: it was not run from outside. id: which of the effects that were begun, counted from 1. Its line stands where the
 * answer came, and not where it was begun; one that was cancelled has none. did: what it came to, where it went by the world outside */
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
/** Scaled px, a share of the remainder, or a standard toolbar size */
type Track = number | '*' | 'auto';
interface Shell {
  name: string;
  about?: string;
  /** the names of the regions, as in a CSS grid */
  area: readonly string[];
  columns: readonly Track[];
  rows: readonly Track[];
  /** always there */
  regions: Record<string, Region>;
  /** there when a route sends something to them */
  layers?: Record<string, Layer>;
  /** where an opened place goes. The first that fits */
  routes: readonly Route[];
  /** what gives way when there is no room, in this order. When there is room again, all of it comes back */
  narrow?: readonly Narrow[];
}
interface Region {
  /** the id of a place. '' is everything */
  shows?: string;
  /** it shows the chosen thing, or the nearest of this kind that the chosen one is in */
  follows?: { kind: string };
  /** the parts of what it shows, a list, or the parts beside the one that is open in it */
  tabs?: 'children' | 'siblings' | readonly string[];
  /** it is there only while something is open in it. Its row or column is a number */
  opened?: boolean;
  /** 'map', 'list', 'bar', or a plug-in's by its whole name. Without it, the place's own body */
  view?: string;
  head?: boolean;
  /** a person can change its size */
  drag?: boolean;
  folds?: boolean;
  key?: string;
}
interface Layer {
  /** 'window', a region, or several that it covers together */
  over: string | readonly string[];
  size: 'all' | 'half' | 'body';
  /** where it comes from: the thing's own place, or an end */
  from?: 'place' | 'end';
  side?: 'end' | 'bottom';
  shade?: boolean;
  outside?: 'close';
  /** how many at once. The oldest rests */
  holds?: number;
  /** the parts beside the one that is open in it */
  tabs?: 'siblings';
}
interface Route { id?: string; kind?: string; is?: Is; to: string }
/** `under` is px at type 1. It also comes when the bodies cannot have their `least` */
/** What gives way. One of `under` and `lower` is enough */
interface Narrow {
  /** in a window narrower than this, in px at type 1 */
  under?: number;
  /** in a window lower than this, such as a phone on its side */
  lower?: number;
  fold?: readonly string[];
  shell?: string;
}
/** What a person has done to a shell. Each shell keeps its own */
interface ShellNow {
  /** The visible shell after narrow rules. name is the requested shell. */
  readonly effective: string;
  readonly name: string;
  readonly folded: readonly string[];
  readonly sizes: Readonly<Record<string, number>>;
  readonly tabs: Readonly<Record<string, string>>;
}
```

```ts
// types/shell.d.ts: Place, OpenPlace, Question, State, Placed
/** What the address says */
interface Place {
  /** what the eye is on, or what is open in front */
  readonly id: string;
  readonly open: boolean;
  /** the others that are open */
  readonly with: readonly string[];
}
interface OpenPlace {
  readonly id: string;
  /** the open place that opened it */
  readonly by: string | null;
  /** where the focus goes when it closes */
  readonly returnTo: { readonly place: string | null; readonly control: string | null };
}
/** A question that must be answered before anything else */
interface Question { readonly text: string; readonly answers: readonly string[]; readonly safe: string }
/** What is so, whichever shell shows it */
interface State {
  readonly chosen: string | null;
  /** the open place with the focus */
  readonly front: string | null;
  readonly open: readonly OpenPlace[];
  readonly asked: Question | null;
  readonly settings: Readonly<Record<string, Json>>;
  /** what a map shows and how: a scope, a layer, one thing alone. It is the same in every shell, and can be taken back */
  readonly look: Readonly<Record<string, Json>>;
  /** each plug-in's own, by its name */
  readonly plugins: Readonly<Record<string, Json>>;
}
/** A thing as it is on the map now, in px of the window */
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
/** How a kind of thing opens */
interface Open<S extends object = object> {
  /** the size it is best at, in px at type 1 */
  width: number;
  height: number;
  /** Preferred minimum. Triggers narrow rules when space runs out. */
  least?: readonly [width: number, height: number];
  /** what a drag or a wheel moves in it */
  scroll: 'none' | 'x' | 'y' | 'both';
  /** whether it has a scale of its own. A pinch in it then changes that, and not the map */
  zoom?: 'none' | 'x' | 'both';
  /** false: coming near it on a map, or a press there, goes to it like any folder. Only a command opens it */
  near?: boolean;
  /** A panel grows over the map without enlarging the map behind it. */
  panel?: boolean;
  /** Fills the box. It is called once, and the box stays the same element until `close`.
   * A drag that is the body's own calls `preventDefault` in `pointerdown` */
  mount(box: HTMLElement, thing: Thing, ctx: BodyHost<S>, was: { kept: Json | undefined }): Body | void;
}
/** All of it may be left out */
interface Body {
  /** What is done with all of the thing, in the heading beside its name. It stays the same element */
  tools?: HTMLElement;
  /** The thing has other facts, or the plug-in's own state has changed: read `ctx.state` again. A command that this body ran
   * is told of here too, so there is one place that shows what is so */
  update?(thing: Thing): void;
  /** the box has another size. Go by this, never by the window */
  resize?(size: Size): void;
  /** At the start of a pinch. Return 'start' or 'both' to let the map take over. */
  atEdge?(axis: 'zoom'): 'start' | 'end' | 'both' | null;
  /** it is covered: stop every frame. Sound goes on */
  rest?(): void;
  wake?(): void;
  /** what its next `mount` should have, when it is put away */
  keep?(): Json;
  /** undo all that `mount` did */
  close?(): void;
}
interface BodyHost<S extends object = object> extends PluginHost<S> {
  /** Says that this body has work that is not saved. It is not put away until the hold is let go */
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
/** What words, or a line, or a fill is on */
type FillName = 'ground' | 'surface' | 'well' | 'track' | 'accent' | 'good' | 'warn' | 'bad' | 'live' | 'mark';
/** The sorts of words in code. The parts of a file (a function, a class) have the same colors */
type CodeName = 'name' | 'keyword' | 'string' | 'number' | 'comment' | 'method' | 'plain';
type PaintName = FillName | 'ink' | 'soft' | 'edge' | 'focus' | 'line' | 'kind' | `on-${FillName | 'kind'}`
  | `code-${CodeName}` | (string & {});
/** The name of a color, never the color itself. A plug-in's own is `waiting` in it, and `acme/review:waiting` outside */
type Paint = PaintName;
/** What a color is for. It says what it is measured against: words 7 to 1, an edge 3 to 1, and a custom fill is decorative */
type Role = 'word' | 'edge' | 'fill';
interface OwnColor { value: string; role: Role }
```

```ts
// types/theme.d.ts: Colors, TextSize, Weight, Type, Theme, RuleState, Sort
/** Colors are '#rrggbb' */
interface Colors {
  ground?: string; surface?: string; well?: string; track?: string;
  ink?: string; soft?: string; edge?: string; focus?: string;
  accent?: string; good?: string; warn?: string; bad?: string;
  /** a thin line between two rows. It parts, and says nothing, so nothing is asked of it */
  line?: string;
  /** what happens now, and what lies under words that were looked for */
  live?: string; mark?: string;
  /** the words on a fill. The library finds what is not said. `kind`: the second ink, for fills that `ink` is not read on */
  on?: Partial<Record<FillName | 'kind', string>>;
  code?: Partial<Record<CodeName, string>>;
  /** what is done with a color that comes with the data: it is kept, or gets one of `series` instead */
  given?: 'keep' | 'series';
  /** colors for kinds, given out as they are met */
  series?: readonly string[];
  kinds?: Record<string, string>;
  /** your own, by name */
  own?: Record<string, OwnColor>;
}
/** The six steps of `type.steps`, from the least */
type TextSize = 'note' | 'text' | 'name' | 'title' | 'figure' | 'display';
type Weight = 'heading' | 'opens' | 'leaf' | 'note';
interface Type {
  text?: string;
  code?: string;
  /** px, for note, text, name, title, figure and display */
  steps?: readonly [number, number, number, number, number, number];
  line?: number;
  weight?: Partial<Record<Weight, number>>;
  case?: { heading?: 'upper' | 'none' };
  tracking?: { heading?: number };
  /** false: a name on the map is never cut. It is there whole, on one line or more, or its sign stands for it */
  cut?: boolean;
}
interface Theme {
  name: string;
  /** the theme that it changes. `paper` when nothing is said */
  from?: string;
  color?: Colors;
  type?: Type;
  /** pad: round words in a list or a window. target: the least that a finger is given */
  space?: { pad?: number; target?: number };
  /** lift: how dark the shadow of a window is, 0 to 1 */
  shape?: { corner?: number; edge?: number; lift?: number };
  /** at how many px wide a thing shows what is in it */
  open?: { at?: number };
  /** 1 is the usual time, and 0 none */
  motion?: { fly?: number; open?: number };
  /** the last that fits wins */
  rules?: readonly Rule[];
  modes?: Partial<Record<Mode, Omit<Theme, 'name' | 'from' | 'modes' | 'repair'>>>;
  /** what is done with a color that cannot be read: `auto` moves its lightness and tells, `reject` refuses the theme */
  repair?: 'auto' | 'reject';
}
type RuleState = 'chosen' | 'pointed' | 'open' | 'lit' | 'pale' | 'live' | 'changed' | 'loading' | 'failed';
/** What stands for many kinds: a thing with others in it, a file, what a file is made of, a thing with nothing in it, and
 * the box of all that is too small. Any other word is the name of a kind */
type Sort = 'folder' | 'file' | 'part' | 'leaf' | 'bundle';
```

```ts
// types/theme.d.ts: Where, Paints, Geometry, StillRule, LiveRule, Rule, Look
/** `field` is a name in the thing: 'size', 'data.load' */
type Where = { field: string } & ({ is: string | number | boolean | null } | { over: number } | { under: number }
  | { over: number; under: number });
/** What a rule may set by state */
interface Paints {
  fill?: Paint;
  /** how much of the fill, 0 to 1, over what is under it. 1 where a rule says a fill and not this */
  tint?: number;
  /** what is under it. `ground` when nothing is said */
  over?: Paint;
  ink?: Paint;
  edge?: Paint;
  /** how much of the edge's color, 0 to 1, over the thing's own ground. 1 where a rule says an edge and not this */
  edgeTint?: number;
  edgeWidth?: number;
  corner?: number;
  rule?: 'top' | 'none';
  ruleWidth?: number;
}
/** What moves things. Only the kind and the depth may set it, so that the map stays still under a press.
 * opensAt: as `open.at`, for these. layout: the name of the one for what is in these. sign: the name of a kind whose sign they
 * have, or null for none */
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
/** How one thing looks, when every rule has been asked. Colors here are the ones that are really drawn */
interface Look {
  /** '#rrggbb': its ground, the edge round it, and its words */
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
/** How much room a picture has, from the least */
type Level = 'name' | 'glance' | 'face' | 'page' | 'open';
/** The same marks for the same thing, always: no clock, no chance, nothing asked for */
type Draw = (pen: Pen, thing: Thing) => void;
/** How words are set. Without anything: `text`, `leaf` and `ink` */
interface TextLook {
  size?: TextSize;
  weight?: Weight;
  ink?: Paint;
  /** px. What is longer is cut between whole characters, with an ellipsis */
  most?: number;
  /** where the words are in `most`, from x. Without `most`, whether x is their start, their middle or their end */
  align?: 'start' | 'center' | 'centre' | 'end';
}
/** All numbers are px at type 1, from the top left. What is outside `w` and `h` is cut off */
interface Pen {
  readonly w: number;
  readonly h: number;
  rect(x: number, y: number, w: number, h: number,
    o?: { fill?: Paint; edge?: Paint; width?: number; corner?: number }): void;
  /** through x, y, x, y… */
  line(points: readonly number[], o?: { ink?: Paint; width?: number }): void;
  /** one line of words, cut at `most`. y is its top. Gives its width */
  text(words: string, x: number, y: number, o?: TextLook): number;
  /** words in lines, at most `rows` of them. Gives the height */
  wrap(words: string, x: number, y: number, w: number, rows: number, o?: TextLook): number;
  /** a sign that a kind or the library has */
  sign(name: string, x: number, y: number, size: number, ink?: Paint): void;
  /** a picture by its address, whole, in the middle of the box. until: one that is shown there while this one is still loading, such
   * as the same picture smaller */
  image(src: string, x: number, y: number, w: number, h: number, say: string, until?: string): void;
  sheet(sheet: Sheet, x: number, y: number, w: number, h: number): void;
  /** how wide words are */
  measure(words: string, o?: TextLook): number;
  /** the picture of the kind that this one replaces. It counts in this one's budget, and is cut to the same box */
  base(): void;
}
```

</details>

<details>
<summary>Sheet declarations</summary>

```ts
// types/sheet.d.ts: Fact, Sheet, Part, Form
/** a name, its value, and the id of a thing to go to */
type Fact = readonly [name: string, value: string, go?: string];
/** `parts` may be empty when there are facts, or an `about` */
interface Sheet { name: string; about?: string; facts?: readonly Fact[]; parts: readonly Part[] }
/** A part has a name and one form */
type Part = { name: string } & Form;
type Form =
  | { facts: readonly Fact[] }
  | { table: { names: readonly string[]; right?: readonly boolean[]; rows: readonly (readonly string[])[] } }
  | { list: readonly string[] }
  | { text: string }
  /** how deep, name, note */
  | { tree: readonly (readonly [number, string, string?])[] }
  /** name, 0 to 1, what is said of it */
  | { bars: readonly (readonly [string, number, string])[] }
  /** a pattern in time: each row's cells are 0 to 1, `group` of them to a beat */
  | { steps: { group: number; rows: readonly (readonly [string, readonly number[]])[] } }
  | { grid: readonly (readonly [string, readonly string[]])[] }
  /** a line through [x, y], each 0 to 1, and what its ends are called */
  | { curve: { points: readonly (readonly [number, number])[]; from: string; to: string } }
  /** start, pitch, length */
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
/** Every fault says what, where, and how to put it right */
interface Fault {
  /** a short name that never changes, such as `key.twice`, `command.throws` */
  code: string;
  /** the place in what was written: `cart commands.add` */
  at: string;
  found: string;
  wanted: string;
  /** what to write in its place */
  repair: string;
  /** what was thrown, when something was */
  cause?: unknown;
  /** what it happened to, by the program's own id */
  thing?: string;
}
/** What is thrown when an engine cannot be made of what it was given. It has all of the faults */
class FaultError extends Error {
  constructor(faults: readonly Fault[]);
  readonly faults: readonly Fault[];
}
```

```ts
// types/fault.d.ts: Inspection
/** Why a thing looks as it does */
interface Inspection {
  id: string;
  kind: string;
  /** the plug-in that the kind is from, and whether it was named or matched */
  from: { plugin: string; by: 'name' | 'match' | 'nothing' };
  depth: number;
  state: readonly RuleState[];
  level: Level;
  look: Look;
  /** the rules that fit, in order, each with what it set that no later one did */
  rules: readonly { from: string; at: number; rule: Rule; set: readonly string[] }[];
  /** the words in it, on what is really under them */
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
/** `shape`: its names and rules. `reading`: words are 7 to 1 and edges 3 to 1. `kinds`: they can be told apart, by those too
 * who see fewer colors. `targets`: a name has room on a phone. Samples common depths and states in each mode */
function check(theme: Theme | string, o?: { only?: readonly CheckPart[] }): Promise<Report>;
/** A report as text: each part, and each fault with what to write in its place */
function tell(report: Report): string;
```

</details>

<details>
<summary>Core declarations</summary>

```ts
// types/core.d.ts: themes, layouts, Dressed, look, css, Drawn, Drawing, pen
/** the themes that come with it */
const themes: Readonly<Record<'paper' | 'white' | 'black' | 'newspaper' | 'circuit' | 'storybook', Theme>>;
/** the layouts that come with it */
const layouts: Readonly<Record<'treemap' | 'rows' | 'plan' | 'columns' | 'time', Layout>>;
/** A theme made ready for one mode: every color by its name, and what was put right in it */
interface Dressed {
  readonly name: string;
  readonly mode: Mode;
  readonly dark: boolean;
  /** '#rrggbb', by the names of the colors */
  readonly names: Readonly<Record<string, string>>;
  readonly faults: readonly import('./fault.js').Fault[];
  readonly [made]: 'look';
}
function look(theme: Theme | string, mode?: Mode,
  o?: { density?: 'roomy' | 'normal' | 'dense'; rules?: readonly { from: string; at: number; rule: Rule }[] }): Dressed;
/** it as one rule of CSS, for a page that is made before any script has run */
function css(look: Dressed, selector: string): string;
/** One mark that has been drawn. What is in it is not public */
interface Drawn { readonly [made]: 'mark' }
interface Drawing { readonly marks: readonly Drawn[]; readonly w: number; readonly h: number;
  readonly words: readonly string[]; readonly faults: readonly string[] }
/** draws a picture of a thing, for a test or a file. measure: how wide words are at size 1 */
function pen<T>(draw: (pen: Pen, thing: T) => void, thing: T, w: number, h: number,
  o: { measure(text: string, weight: number): number; paint?(name: string, word?: boolean): string; sign?(name: string): string | undefined;
    budget?: number }): Drawing;
```

```ts
// types/core.d.ts: svg, read, laid
/** marks as SVG */
function svg(marks: readonly Drawn[], w: number, h: number, o?: { ground?: string; say?: string; id?: string }): string;
/** Reads a source, a page at a time, for as many as look. It holds what they look at, and lets the rest go */
function read(source: Source, o?: { keep?: number; name?: string }): Data & {
  thing(id: string): import('./data.js').Thing | null;
  watch(tell: (change: SourceChange | { type: 'loaded' }) => void): import('./data.js').Stop;
  close(): void };
/** Lays a source out, as the map does. A chunk is not public, and may change */
function laid(source: Source, o?: { layouts?: Record<string, Layout>; aspect?: number; name?: string }): {
  readonly root: string; chunk(id: string, signal?: AbortSignal): Promise<unknown>; close(): void };
```

</details>
