# lores: LO-RES, the phone surface

The same pages, one thing at a time, for a finger, at a phone's size. It is built on HI-RES's page registry: `V.lo`
(LO), with `LO.add` for a page, its views, and the commands each view covers. `lo-parity.js` makes sure every command
has a way in on LO-RES, or a reason in `LO.EXCLUDE`. `tests/ui/lores.js` and the touch walk hold it to that.

## The pages

`lo-<page>.js`, one for each HI-RES page, and `lo-more.js` for MORE's cards. `lo-kit.js` holds LO-RES's widgets (on
the toolkit) and `lo-frame.js` its frame, tabs, sheets and number pad.

`LO.opts` and `LO.gets` are copies of commands' choices and values. They move into the commands (`get`, `opts`) as each
page moves to `app/` (MIX's are gone). `LO.icons[cmd]` gives a command's choices LO-RES's pictures (the effects').

## Files

`packages.json` lists every file, in the order they load. The first line of each says what it is.

One `lo-<page>.js` for each page. Those with no tab are cards of MORE: courses, zones, the looper, PLACE, the console, the studios, help and the rooms. `lo-parity.js` loads last.

Uses: everything below it, and hires.
