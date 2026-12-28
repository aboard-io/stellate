# Rapier

[Rapier](https://github.com/dimforge/rapier) 0.21.0, a physics engine for solid bodies, Apache-2.0 ([LICENSE](LICENSE)).

`rapier.js` is `dist/rapier.mjs` of the npm package `@dimforge/rapier3d-compat`, untouched but for its name: some servers do not
know `.mjs`. Its WebAssembly is inside it. It is 4.3 MB, 1.65 MB over the wire with gzip. The
[Yard](../../os/core/yard-world.js) loads it on demand. The
[Room](../../../docs/ROOM.md) uses [Box3D](../../../docs/PHYSICS.md).

To update it: `npm pack @dimforge/rapier3d-compat@VERSION` in an empty folder outside the repo, copy the file and `LICENSE`
here, change the version above, then run `node tests/commands/yard.js`.
