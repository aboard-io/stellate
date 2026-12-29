# SDK standard

An example, the editor’s signature and a real call should agree. Start a change with a small test that shows what a caller can observe.

## Design the boundary

- Give a kit one job. Export through `index.mjs` and `index.d.ts`. Add a named import to a consumer test and check that old imports still work.
- Name the unit and range of a number. Document rounding, clamping, unbounded values and whether an index starts at zero. Explain who owns a returned buffer and how long it lives.
- Keep a calculation synchronous. Isolate disk, network, workers and the audio device in loaders or injected hosts. Resolve packaged assets relative to `import.meta.url` with `kits/shared/assets.mjs`.
- Validate at the boundary. Use a typed exception for an invalid call, a list of issues when a person can fix several fields at once, and `null` only for documented absence. Keep the cause of an I/O failure.
- Treat caller data as borrowed. Say when a command mutates state. Release subscriptions, workers and host resources when the owner closes. Never allocate, log, wait or read files on an audio callback.

## Reuse a tested implementation

Look in the [kit directory](#/catalog), `ui/lib` and the platform APIs first. For a new dependency, record its license, source, version and reason in [credits](#/credits). Prefer a maintained library with a small public API. Check browser imports, bundle cost and deterministic behavior on the target. Keep generator dependencies in development tools.

## Make types useful

Use strict declarations. Prefer named records, literal unions and generics that preserve the caller’s fields. At unknown boundaries narrow `unknown` before reading. Leave compatibility adapters explicit. Document new logic on the implementation in JSDoc, and editor-facing constraints in TSDoc. Put a long explanation in one place and include it in the guide.

## Review a change

1. Run a normal case, an invalid boundary and a lifecycle or round-trip case where applicable.
2. Run `npm run kits:check` for declaration checking, the dependency graph, browser imports, runtime export parity and template analysis.
3. Exercise a changed host on that host. Use `node --test tests/kits.test.mjs` for SDK integration, including Chromium and WebAssembly.
4. Rebuild the handbook. Read the example, its error path and the link to the source. Check new words in a narrow screen and a right-to-left preview.
