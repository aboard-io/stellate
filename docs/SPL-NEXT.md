# What comes next in SPL

The command line and the script editor suggest what usually comes next, learnt from the SPL in this repository. It is a
table of which word followed which one, two or three words. It is not a language model and sends nothing anywhere.

- **The command line** offers it on a line of SPL. A command such as `bpm` keeps its own list.
- **The editor** puts it above its list of names.
- Names you have used in the same script count three times as much.

`node tools/spl_next.mjs` writes the table, `ui/spl/next.json`. Run it after adding a good deal of SPL. A run of words is
kept when three files or more have it.

## Does it help

`node tools/spl_next.mjs --score` learns from nine files in ten and guesses names in the tenth. "Now" is the editor's list
without it. Each cell is how often the right name is first, and in the first five.

| Every kind, 3,342 names | 0 letters typed | 1 | 2 | 3 |
|---|---|---|---|---|
| Now | 1% / 4% | 5% / 10% | 14% / 24% | 31% / 43% |
| With this | 39% / 59% | 44% / 55% | 56% / 68% | 66% / 77% |

| No genres or scores, 1,631 names | 0 letters typed | 1 | 2 | 3 |
|---|---|---|---|---|
| Now | 2% / 6% | 8% / 14% | 16% / 28% | 29% / 47% |
| With this | 36% / 54% | 47% / 55% | 55% / 70% | 63% / 79% |

- These are finished scripts. Lines typed at the command line are shorter, and nobody has measured those yet.
- Many genre files resemble each other, so the second table leaves genres and scores out.

`node tests/spl-next.test.mjs` checks it.
