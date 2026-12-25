# Fixture Guide

This small repository exercises folders, JavaScript, C++, CMake, JSON, Markdown, and images.

See the [API Reference](API.md#math-helpers) for function signatures.

## Architecture

The fixture separates browser code in `web/`, shared utilities in `lib/`, and C++ sources in `src/`.

```js
import { clamp, lerp } from '../lib/math.js';
const mid = lerp(0, 100, clamp(0.5, 0, 1));
```

## Data Formats

Structured files live under `data/` and include JSON tables, nested objects, CSV, and TSV.

| File | Shape | Purpose |
| --- | --- | --- |
| `catalog.json` | Table | Uniform list of records |
| `modules.json` | Tree | Keyed map of module definitions |
| `index.json` | Nested list | Document headings index |

### Tables and Trees

- Uniform arrays of objects open as tables.
- Nested maps open as structured trees.
- Malformed JSON falls back to plain text without crashing.
