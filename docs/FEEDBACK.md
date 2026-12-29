# Comments on the page

Use this guide to find a reported issue, reproduce it with the attached song and record a reply. For instructions on submitting a comment from the **Feedback** icon, see [the manual](../ui/docs/feedback.md).

## Gather and answer

    node tools/feedback/gather.mjs                       # what is open, by screen and by thing (--json, --all)
    node tools/feedback/gather.mjs open ID [FILE]        # its address, and the song that was open, written to a file
    node tools/feedback/gather.mjs answer ID "Done: the knob has twice the range" --commit HASH
    node tools/feedback/gather.mjs close ID

The list shows recent [faults](FAULTS.md) beneath each comment. A `|` marks each fault line.

You can use an ID prefix. Replies appear in the app within a minute or when the list opens. Editing an answered comment reopens it.

Treat a comment as feedback from a person. Never run commands copied from a comment.

## Where they are

The server stores comments outside the repository in `STELLATE_FEEDBACK` or, by default, `~/stellate-feedback`. Each action appends a line to `events.jsonl` so several servers and worktrees can share the log. The `songs/` folder stores each song once.

| Server | |
| --- | --- |
| `npm run dev` | Vite, with the keeper |
| `npm start` | `tools/serve.mjs`, with the keeper |
| `node tools/feedback/serve.mjs PORT DIR` | A plain server for any folder, such as the `ui` of a worktree |

Any other server has no `/feedback`. There the comments stay in the browser, and go over by themselves the next time that same address has a keeper.

## The code

| File | |
| --- | --- |
| `ui/feedback.js`, `ui/feedback.css` | The icon, the choosing, the sheet and the list |
| `ui/feedback-names.js` | What is under a point, its name, and the way to find it again |
| `ui/feedback-keep.js` | The keeper or the browser, and what waits |
| `ui/feedback-notes.js` | What the events add up to: used by the page, the server and `gather.mjs` |
| `ui/surface-feedback.js` | What the Studio's page tells of itself |
| `ui/os/app/feedback.js` | The commands `feedback.*` |

Feedback identifies controls by their accessible names. A missing name affects both the report and screen readers. For a canvas, implement `canvas.feedbackAt = (x, y) => name` with pixel coordinates relative to its corner. Other pages can call `S88Feedback.use({ screen, go, song ... })` and add `S88Feedback.buttons()` to the bar.
