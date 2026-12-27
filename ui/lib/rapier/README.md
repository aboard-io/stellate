# Rapier

[Rapier](https://github.com/dimforge/rapier) 0.21.0, a physics engine for solid bodies, Apache-2.0 ([LICENSE](LICENSE)).

`rapier.js` is `dist/rapier.mjs` of the npm package `@dimforge/rapier3d-compat`, untouched but for its name: some servers do not
know `.mjs`. Its WebAssembly is inside it. It is 4.3 MB, 1.65 MB over the wire with gzip. It is a module: the Table fetches it
with `import()` when it opens, so nothing else pays for it. It has three users. [os/core/yard-world.js](../../os/core/yard-world.js) moves all that is in the Yard with it. [table/throw.js](../../table/throw.js) works out what is
thrown at the Table. With [table/hands.js](../../table/hands.js), what the
hand shoves, drops and knocks over on the [Table](../../../docs/TABLE.md) goes as Rapier says. It decides nothing a song keeps:
the places are written down by a command, and that has a rule of its own ([table/solid.js](../../table/solid.js)). It makes no
sound either: the physics that is heard is the engine's (`src/stellate88/table/World.h`).

To update it: `npm pack @dimforge/rapier3d-compat@VERSION` in an empty folder outside the repo, copy the file and `LICENSE`
here, change the version above, then run `node tests/table/hands.test.mjs`.
