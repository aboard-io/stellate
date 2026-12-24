# host: what the core asks of the page that uses it

The core never calls a dialog or the DOM. It calls `S88Host`, and each page puts in its own services.
Until a page does, the host is headless: it keeps what was said (`said`), answers every question no, and its clock is
the system's. `tests/core.test.mjs` runs on it.

## Public API: `S88Host`

| call | what it does |
|---|---|
| `say(text)` | Shows a short message to the person: a toast, a live region, a banner. |
| `now()` | Returns the time in ms, the clock the core times things by. |
| `confirm({title, text, ok}, yes)` | Asks before an action, and calls `yes()` if the person agrees. |
| `prompt({title, text, value, max, upper}, answer)` | Asks for a line of text, and calls `answer(text)` with it. |
| `frame()` | Returns a value that changes on each redraw. Anything kept for one frame is keyed on it. |
| `go(page)` | Asks for a page by name. `app/pages.js` keeps it as the page in front (`U.page`). Headless, it is kept in `shown`. |
| `gesture()` | Returns the drag going on (a string), or null. Its many edits undo as one. |
| `pickFile(exts)` | Returns a promise of `{name, bytes}` or null: a file the person picks. |
| `download(name, bytes, mime)` | Returns a bool: a file handed to the person. |
| `encoder({w, h, fps, rate, scale})` | Returns a promise of a film's encoder, or `{why}` where there is none (spec 43.30). |
| `use(impl)` | Puts in a page's own calls, over the ones already in. Returns the ones replaced. |
| `headless()` | Goes back to the headless host. |
| `nextFrame()` | Advances a headless run's frame. |
| `clamp(v, a, b)` | Small arithmetic the core shares. |

## Who puts in what

- `browser.js`: wherever there is a page, the browser's file picker and download.
- `encoder.js`: wherever there is WebCodecs, the film encoder RENDER KARAOKE uses: VP9, VP8, AV1 or H.264 with Opus or
  AAC. Where there is none, it says which is missing.
- [lesson-room.js](../../lesson-room.js) and [loop-studio.js](../../loop-studio.js): `say`, as a line on their own page.
- `ui/script.html` and `tests/headless.js` put in nothing of their own: a script that asks a question gets no.

## Public API: `S88Mkv`

A film's container, pure (no browser, no codec): `mux({video, audio, chunks, ms})` writes a WebM (or a Matroska file,
with H.264 or AAC) from coded frames; `read(bytes)` reads one back (its tracks, blocks, clusters and cues);
`webm(video, audio)`; `opusHead(channels, rate, preskip)`. The protocol is at the head of `mkv.js`.
`tests/render.test.mjs` checks it, with ffprobe where there is one.

## Public API: `S88GpuAudio`

Zero-dependency WebGPU compute audio accelerator for **offline** synthesis and processing, with an exact JS CPU fallback when `navigator.gpu` is unavailable:
- `isAvailable()` / `info()`: reports WebGPU availability and active backend (`'webgpu'` or `'cpu'`).
- `wgslModalShader(workgroupSize?)` / `wgslConvolveShader(workgroupSize?)`: returns the WGSL compute shaders for inspection and testing.
- `renderModalBank({ modes, frames, sampleRate?, channels?, stereo?, preferGpu?, workgroupSize? })`: renders 512–2,048+ damped resonant sine modes in parallel (mono or equal-power stereo).
- `convolve(signal, ir, { preferGpu?, outputLength?, workgroupSize? })`: parallel linear convolution for mono or stereo buffers.

## Files

- `host.js`
- `browser.js`
- `mkv.js`
- `encoder.js`
- `gpu-audio.js`

Uses nothing. Every other package may use it.
