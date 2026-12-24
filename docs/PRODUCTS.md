# The products

STELLATE is seven products that work together, on six shared parts. Each can be opened, tested and improved without the others. SPL is what passes between them: whatever one product makes, it can write as SPL, and any other can run it.

The list of who owns what is [products/products.json](../products/products.json). Every tracked file has one home there.

| Product | What you do there |
| --- | --- |
| Composer | Pick a genre, turn the dials, get a song |
| Studio | Arrange, edit notes, record, mix, export. Video belongs here |
| Modeler | Build an instrument and play it: NEURON, cubes, the physical models, joints |
| Rack | Patch cables: the 2500, the System 55, the Buchla, a Eurorack of your own |
| Voice | Type words, get a singer or a speaker |
| SPL | Music as code: the language, the command line, notebooks, the manual, courses |
| Play | Pick it up and make a noise: STELLATE 85, Drone Lab, Acid Line, tape and loop toys |

| Shared part | What it is |
| --- | --- |
| Design system | Controls, colours, type, icons, windows, and the page that shows them all (`ui/components.html`) |
| Song | The song file: its schema, its edits, its SPL form, notes and scores |
| Presets and sounds | One library, by name |
| Engine | The sound, native and in the browser |
| The repository | Building, checking, publishing |
| The song's commands | Every edit and action by name, with no screen: `ui/os`. Listed as `machine` in `products.json`. [The graph](GRAPH.md) says how to build on them |

A product can also be built to run elsewhere: as an app, a plug-in or a command. [TARGETS.md](TARGETS.md) has the plan.

## Rules

1. A product may use the shared parts, SPL, and what its `uses` names. Only the Studio opens other products.
2. A shared part never uses a product.
3. What passes between products is SPL, or a song.
4. A fault is fixed in the product that owns it, with a test there.

`node tools/products.mjs --check` holds the first two. The reaches that broke them on the day it was written are in `products/reaches.json`. That list may only get shorter: a new reach fails, and so does one that has gone and is still listed.

## Testing

    node tools/test.mjs rack        one product's own tests: unit, engine, screen, browser
    node tools/test.mjs together    the products with each other
    node tools/products.mjs --check every file has a home, and no new reaches

`tests/together/spl.test.mjs` has each product make something, writes it as SPL, runs that, checks that the song is the same, and plays it in the browser's engine. Then one song holds a track from each.

## The order of the work

1. **Homes and tests.** Done with this page.
2. **The design system stands alone.** Most of `ui/kit` was parts of other products, and now has its home with them. What is left still reaches out: the knobs and sliders into the song, and the component library, which runs the whole Studio to draw its examples.
3. **The Studio's one large file.** `ui/spl-ui.js` is 21,000 lines, and holds the parts of every product's page. Each product takes its own.
4. **A page each.** Every product opens at its own address and loads only its own files and the shared parts.
5. **Folders.** `products/NAME/` holds a product's page code, SPL, docs and tests. The files move once their reaches are gone, so that a move changes no code.
6. **Hardening.** For each product: its own fuzzer or random walk, its failures shown in words, a phone width check, and a time and memory budget.

## What each product needs first

- **Play:** a STELLATE 85 script makes a piece, which only its own page can turn into a song. It needs an SPL step that does it.
- **Song:** the commands in `ui/os` move into it.

## The song's commands

The first interface, drawn on a canvas, is gone, with its phone screens and the native app. The Studio is the only interface.

What stays is `ui/os`: the song's commands and the logic under them. Songs whose scripts do more than put a song run there, in a hidden page (`ui/song-runner.js`, `ui/kernel.js`). So do lessons, the loop studios and pictures. [The guide](../ui/os/README.md) lists its packages. They belong with Song, and have not moved yet.
