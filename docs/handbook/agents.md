# Work with an agent

Start small. Give the agent the user’s goal, the host (browser, Node or native) and one behavior it can check. Ask it to read `AGENTS.md` and `CLAUDE.md` first.

## Find a starting point

After `npm ci` and `npm run docs:build`, search by a symbol or a short phrase. The command reads the local index. It sends no queries to a service.

```sh
npm run --silent docs:search -- "templateToSpl" --json
node tools/kits.mjs inspect room-kit
```

Each hit gives a page ID, heading, file, line and short excerpt. Open one section before requesting the full page.

```sh
node tools/handbook/query.mjs --read room-kit#templatetospl
node tools/handbook/query.mjs --read studio
```

## Choose context

| File in `build/handbook/` | When to use it |
| --- | --- |
| `llms.txt` | Find a Markdown page by subject. |
| `index.json` | Map page IDs to titles and repository paths. |
| `api.json` | Look up signatures and implementation lines without loading a whole chapter. |
| `pages/<id>.md` | Read one guide with its examples and references expanded. |
| `llms-full.txt` | Index the entire collection locally when context size permits. |

Treat examples as text until you have read them. In generated Markdown, `#/room-kit/templatetospl` means page `room-kit`, section `templatetospl`. A `repo:` link points into this checkout.

## Check the change

For a kit, run the relevant named case in `tests/kits.test.mjs` and `npm run kits:check`. For SPL, use `node tools/spl_verify.mjs path/to/file.spl --json`. For the reader, run `npm run docs:test`. Report the changed contract, evidence and anything you could not check.
