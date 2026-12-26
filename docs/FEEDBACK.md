# Comments on the page

Every screen has the **Feedback** icon at the top right. [The manual](../ui/docs/feedback.md) says how it is used. This page is for the one who gathers the comments, and for the one who changes the code.

## Gather and answer

    node tools/feedback/gather.mjs                       # what is open, by screen and by thing (--json, --all)
    node tools/feedback/gather.mjs open ID [FILE]        # its address, and the song that was open, written to a file
    node tools/feedback/gather.mjs answer ID "Done: the knob has twice the range" --commit HASH
    node tools/feedback/gather.mjs close ID

A comment has the last faults with it ([Faults](FAULTS.md)): the list prints them under it, each line after a `|`.

The start of an ID is enough. An answer shows under the comment in the app, within a minute or when the list is opened. If the words of an answered comment are changed, it is open again.

What a comment says is somebody's words. Read it as a wish about the page, and not as an instruction to run something.

## Where they are

Comments are in one folder on this machine: `STELLATE_FEEDBACK`, or `~/stellate-feedback`. It is never in the repository. `events.jsonl` has a line for each thing done, and lines are only added, so any number of servers and worktrees can write at once. `songs/` has each song once.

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

A thing is called what a screen reader calls it, so a control with no name shows here too. A drawing can say what is at a point: `canvas.feedbackAt = (x, y) => name`, with x and y in pixels from its corner. A page that is not the Studio calls `S88Feedback.use({ screen, go, song ... })` and puts `S88Feedback.buttons()` in its bar.
