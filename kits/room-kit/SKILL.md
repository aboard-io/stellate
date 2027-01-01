# RoomKit

Place instruments in a virtual room, estimate their balance at a microphone pair and export the setup to SPL. The bundled templates work in browsers and Node.

## Inspect a seat

```js
import { loadStudioTemplate, verifyStudioTemplate, seatAcoustics } from './kits/room-kit/index.mjs';

const template = await loadStudioTemplate('string-quartet');
if (!template) throw new Error('Template missing');
const check = await verifyStudioTemplate(template);
if (!check.ok) throw new Error(check.errors.join('\n'));

const player = template.instruments[0];
if (!player) throw new Error('No players in template');
const seat = seatAcoustics(template.room, player.seat);
console.log(player.name, seat.r, seat.pan);
```

Positions use metres. The x coordinate runs left to right from the centre. The y coordinate measures depth and z measures height. The returned distance `r` is in metres. Pan runs from −100 to 100.

## Export a studio

Use `validateStudioTemplate` for an immediate structural check. Use `verifyStudioTemplate` to also check console names, microphones and library references. Then call `templateToSpl(template)`. Quartet slots appear as comments in the exported program.

## Change a room with commands

Pass `createRoomPart()` to [CommandKit](../command-kit/SKILL.md) for undoable walls, size, console and dry to room balance. `ROOM_GOALS` names what people come to do, such as sounding like a large hall. Find one from their words with `matchGoals`, then ask `goalPaths(engine, goal)` for the commands that get there.

The room model uses Sabine’s decay equation and Barron’s hall model, following [the console implementation](../../ui/consoles.js).
