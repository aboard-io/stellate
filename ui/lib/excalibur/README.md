# Excalibur

[Excalibur](https://github.com/excaliburjs/Excalibur) 1.0.1, a 2D game engine for the web, BSD-2-Clause ([LICENSE](LICENSE)).

`excalibur.min.js` is `build/esm/excalibur.min.js` of the npm package, untouched. It is a module: a room fetches it with
`import()` when it opens, so nothing else pays for it. [stoats-stage.js](../../stoats-stage.js) is the one user. It draws and
takes touches there, and nothing more: the rules of a game are in [spl-game.js](../../os/core/spl-game.js).

To update it: `npm pack excalibur@VERSION` in an empty folder outside the repo, copy the file and `LICENSE` here, change the
version above, then run `node tests/browser/run.mjs stoats`.
