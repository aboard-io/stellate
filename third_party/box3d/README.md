# Box3D

[Box3D](https://github.com/erincatto/box3d) 0.1.0 (June 2026), a physics engine in C17, MIT ([LICENSE](LICENSE)). What moves, falls,
touches and breaks on the Table goes by it: [docs/PHYSICS.md](../../docs/PHYSICS.md) says why and how.

`include` and `src` are the release's own, without its build files, `mover.c` (walking figures) and `recording_replay.c`. What we changed is marked `S88`:

Two lines of
`src/contact_solver.c`: `totalNormalImpulse` is added up once in a sub-step. As it came it was added in both passes of one, so
a blow of 88 N s was told as 150 (the engine's own picture of forces halves it for that reason).
And at the end of `src/physics_world.c`, `s88_b3World` gives the world's own struct, which is not in memory we hand out: a picture of the table needs that too.
`s88_b3Scratch` says where the memory is that a step uses for its own length, and `s88_b3Shapes` how many shapes there are.

No lock in `src/physics_world.h` (manifolds): a world of ours has one worker and is stepped on the audio thread.

So many contacts and no more, `S88_MOST_CONTACTS` in `src/contact.c`, and the scratch taken whole at the start, `S88_SCRATCH` in `src/physics_world.c`:
then the most memory a step can ask for is known. Both numbers are in `include/box3d/constants.h`.

Built with `-ffp-contract=off -DNDEBUG`, as the rest of the engine, so that every build moves to the same bits.
To update: copy the two folders again, make the changes again, and run `tools/physics-trial`.
