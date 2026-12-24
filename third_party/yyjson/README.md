# yyjson

Unmodified C99 JSON library from [ibireme/yyjson](https://github.com/ibireme/yyjson/tree/a20d571a4f209db1be4d6028774cf29ab57d9e34), revision `a20d571a4f209db1be4d6028774cf29ab57d9e34` (2026-12-21), MIT (`LICENSE`).

Files vendored: `yyjson.h`, `yyjson.c` (from upstream `src/`), and `LICENSE`.

Wrapped by `src/stellate88/Json.cpp` while preserving the `s88::Json` API, object insertion order, `[-1e12, 1e12]` number clamping, `-0` sign bit preservation, integer formatting for whole numbers `< 1e15`, and exact IEEE-754 shortest round-trip formatting for floats (via `yyjson_mut_real`).

To update: replace `yyjson.h`, `yyjson.c`, and `LICENSE` together, then run `s88_third_party` and `s88stateroundtrip`.
