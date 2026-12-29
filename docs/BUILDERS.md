# Work on a shared branch

Choose one change a caller can observe. Name the kit, the command or the device that owns it. Then find the smallest example that exercises it.

## Find the owner

Start with [the product map](PRODUCTS.md) and [the route from a gesture to a sound](ARCHITECTURE.md). For a public method, read its declaration, implementation and one real call. The [SDK standard](handbook/standard.md) describes what belongs at that boundary.

When two changes touch the same generated file, agree on the source each person will edit. Regenerate after combining the sources. A generated index is a poor place to resolve a conflict by hand.

## Try the change

Install the locked dependencies with `npm ci`. Use `node tools/serve.mjs` for the page. If you change C++, build a private browser engine with `JOBS=4 S88_ENGINE_DIR=build/mine sh wasm/build.sh`. Set `S88_ENGINE_DIR=build/mine` on the matching tests. Leave the checked-in browser engine and its cache tags to the release build.

For an instrument, play one note at several velocities. Record the attack and release as well as the sustained sound. Keep the input, sample rate and listening level fixed when you compare two builds. Distinguish what you measured from what someone heard.

For a control, check the label, keyboard action, touch target and undo behavior together. Repeat the task on a narrow screen and in a right-to-left locale.

## Hand off the work

Include the example, a focused regression test and any source comment the reader needs. List generated files and tests that require hardware or a particular host. Verify that the change still works with the other branch’s public API before merging.
