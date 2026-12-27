# Rapier

[Rapier](https://github.com/dimforge/rapier) 0.21.0, a physics engine for solid bodies, Apache-2.0 ([LICENSE](LICENSE)).

`rapier.js` is `dist/rapier.mjs` of the npm package `@dimforge/rapier3d-compat`, untouched but for its name: some servers do not
know `.mjs`. Its WebAssembly is inside it. It is 4.3 MB, 1.65 MB over the wire with gzip. It is a module: the Yard fetches it
with `import()` when it opens, so nothing else pays for it. [os/core/yard-world.js](../../os/core/yard-world.js) moves all that is in the Yard with it. What moves on the
[Table](../../../docs/TABLE.md) is Box3D's (docs/PHYSICS.md).

To update it: `npm pack @dimforge/rapier3d-compat@VERSION` in an empty folder outside the repo, copy the file and `LICENSE`
here, change the version above, then run `node tests/commands/yard.js`.
