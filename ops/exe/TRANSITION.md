# The transition: three releases at 1., 2. and 3.stellate.app

This guide is meant to be handed to Claude Code running on Paul's exe.dev devbox, the machine that holds the exe.dev
key and the workspace deploy tool. It is written to be followed in order, with a checkpoint at every step that
changes something other people can see. `RELEASES.md` beside this file is the reference for each command. This file
is the plan, the order, and where to stop and ask.

## The start: paste this into Claude Code on the devbox

> Read `ops/exe/TRANSITION.md` in aboard-io/stellate (branch `ops/releases`) and carry it out, phase by phase. Stop
> and ask me before every step marked **ASK**. Run each outward-facing command on its own: never chain two in one
> shell line. If a check fails, stop, tell me what you saw, and do not try a workaround that touches `stellate.app`,
> `/srv/stellate`, `/srv/stellate-nu` or `/srv/media`.

## What is being done, and why

STELLATE has had two releases and is about to get a third:

| | release | source | today | after |
|---|---|---|---|---|
| 1 | the star map | `legacy` @ `63edebaf74e67030e411697fafb8272cc9eed726` | stellate.app/old/ (the easter egg) | **1.stellate.app** too |
| 2 | the music box | `main` @ `19bb23a96f34dea00387d32f3766561ade85fa8c` (sw.js v342) | stellate.app | stellate.app, and **2.stellate.app** |
| 3 | the DAW (STELLATE 88) | `daw` (the emuvst repository's working branch, pushed here) | nowhere | **3.stellate.app** |

In the long run the DAW becomes stellate.app itself (in the browser, as a signed desktop and mobile app, with plugin
installers, documentation and a Discord). The `emuvst` branch here is emuvst's `main`, which becomes a plugin
released through stellate. Nothing in this guide changes stellate.app: the three subdomains are added beside it,
and the old site and its `/old/` archive keep running exactly as they are.

Each release on its own origin also ends a known problem: two service workers on one origin evicted each other's
caches, which is why `/old/` runs without one. On its own subdomain, each release gets its offline worker back.

## Phase 0: the checkout and a look at the box (nothing changes)

```bash
git clone https://github.com/aboard-io/stellate.git ~/stellate-releases 2>/dev/null || git -C ~/stellate-releases fetch --all
cd ~/stellate-releases && git checkout ops/releases && git pull --ff-only
git status --short                                  # must be empty: the deploy refuses a dirty tree
ssh -i ~/.ssh/id_exe exe.dev ls                     # the VM is `stellate`
ssh -i ~/.ssh/id_exe exe.dev doc cnames             # read it: several custom domains on one VM? Host passed through?
ssh stellate.exe.xyz 'df -h /srv; ls -ld /srv/media/found /srv/stellate /srv/stellate-nu; nginx -v'
dig +short NS stellate.app                          # who serves the zone, to tell Paul where the DNS records go
```

Check, and report to Paul:
- `doc cnames` says one VM may carry more than one custom domain, and the edge passes the `Host` header through. If
  either is false, **stop**: the plan depends on both (see "If the edge rewrites Host" below).
- At least 500 MB is free on `/srv`.
- `/srv/media/found` exists. If the media is elsewhere, note the path and pass `MEDIA=<path>` to every deploy.
- Which DNS provider serves `stellate.app`.

Also confirm a fact found while preparing this (it bears on stellate.app's own audio, not on this plan):

```bash
curl -sI https://stellate.app/engine/faust/node_modules/@grame/faustwasm/dist/esm/index.js | grep -iE '^HTTP|^location'
```

A `301` to `/old/…` means stellate.app's audio library is served from the archive's copy by fallback, because the
prod deploy never ships `node_modules`. Report it, and don't fix it here. The consequence is that `/old/` must not be
removed or redirected until stellate.app's deploy ships that file itself.

## Phase 1: build all three locally (nothing remote is written)

```bash
for n in 1 2 3; do tools/deploy/deploy-release.sh $n --build-only /tmp/rel$n || break; done
for n in 1 2 3; do echo "== $n"; cat /tmp/rel$n/release.txt; du -sh /tmp/rel$n; done
```

Expect about 25 MB, 24 MB and 70 MB, and a `release.txt` that names `63edebaf`, `19bb23a9` and the current
`origin/daw` commit. Release 2's build installs `@grame/faustwasm` 0.16.5 from its own lockfile and ships that one
file, which is the file described above. If a build fails, stop and report.

Optional, if a browser is at hand: serve `/tmp/relN` with the COOP/COEP headers and load it at a root path. It was
checked before this guide was written (releases 1 and 3 with no console errors; release 2 failed only on media
files missing from the sandbox).

## Phase 2: DNS. **ASK** Paul first

Records to add at the provider found in Phase 0:

```
1.stellate.app.   CNAME   stellate.exe.xyz.
2.stellate.app.   CNAME   stellate.exe.xyz.
3.stellate.app.   CNAME   stellate.exe.xyz.
```

If the provider has an API and a token on the devbox, propose the exact calls and wait for a yes. Otherwise give
Paul the three records to enter. Then wait until they resolve:

```bash
until [ "$(dig +short 3.stellate.app | head -1)" = "stellate.exe.xyz." ]; do sleep 30; done; dig +short 1.stellate.app 2.stellate.app 3.stellate.app
```

## Phase 3: roots and the vhost on the box. **ASK** Paul first (it reloads stellate.app's nginx)

```bash
ssh stellate.exe.xyz 'sudo install -d -o exedev -g exedev /srv/releases && ls -ld /srv/releases'
scp ops/exe/nginx-releases.conf stellate.exe.xyz:/tmp/
ssh stellate.exe.xyz 'sudo cp /tmp/nginx-releases.conf /etc/nginx/sites-available/stellate-releases'
ssh stellate.exe.xyz 'sudo ln -sfn /etc/nginx/sites-available/stellate-releases /etc/nginx/sites-enabled/stellate-releases'
ssh stellate.exe.xyz 'sudo nginx -t'
```

Reload only if `nginx -t` passes, and check stellate.app straight after:

```bash
ssh stellate.exe.xyz 'sudo systemctl reload nginx'
curl -sSI https://stellate.app/ | head -1                      # still 200
curl -sSI https://stellate.app/old/ | head -1                  # still 200
```

If either is not 200: `ssh stellate.exe.xyz 'sudo rm /etc/nginx/sites-enabled/stellate-releases && sudo systemctl reload nginx'`,
check stellate.app again, and report.

Do **not** apply the commented `/old/` → `1.stellate.app` lines in `nginx-stellate.conf`. Paul hasn't decided, and
both the faustwasm fallback and visitors' saved settings depend on `/old/` staying.

## Phase 4: register the names with exe.dev. **ASK** Paul first

One command each, after the DNS resolves:

```bash
ssh -i ~/.ssh/id_exe exe.dev domain add stellate 1.stellate.app
```
```bash
ssh -i ~/.ssh/id_exe exe.dev domain add stellate 2.stellate.app
```
```bash
ssh -i ~/.ssh/id_exe exe.dev domain add stellate 3.stellate.app
```

Certificates come automatically. Until a name is added, exe answers it with `421`. Until its deploy lands (Phase 5),
the vhost answers `404`.

## Phase 5: deploy. **ASK** Paul first, once for all three

```bash
tools/deploy/deploy-release.sh 1 --yes-release-1
```
```bash
tools/deploy/deploy-release.sh 2 --yes-release-2
```
```bash
tools/deploy/deploy-release.sh 3 --yes-release-3
```

Each one builds from its pinned commit (3 from `origin/daw`, or `--ref <sha>`), rsyncs to
`/srv/releases/N-<sha>-<stamp>/`, swaps the `/srv/releases/N` symlink, and runs a smoke test inside the VM and then
over the wire. If Phase 4 isn't done yet, add `--no-smoke`, and afterwards run again with `--same-version`.

The script refuses on its own, and that's correct, if: the tree is dirty, the typed `--yes-release-N` doesn't match N,
the box already serves that commit (pass `--same-version` to reship), or the target resolves into any of
`/srv/stellate`, `/srv/stellate-nu`, `/srv/stellate-test` or `/srv/media`. Never edit the script to get past a guard.

## Phase 6: verify, then report to Paul

```bash
for n in 1 2 3; do
  echo "== $n"; curl -sS https://$n.stellate.app/release.txt
  curl -sSI https://$n.stellate.app/ | grep -iE '^HTTP|cross-origin|cache-control|robots'
done
# Use the asset list of the release being checked.
wasm=$(curl -fsS https://3.stellate.app/sw.js | sed -n '/^const ASSETS = /p' | grep -oE 's88engine-[0-9a-f]{16}[.]wasm')
test -n "$wasm" && curl -fsSI "https://3.stellate.app/$wasm" | grep -i content-type  # application/wasm
curl -sSI https://2.stellate.app/old/ | grep -i location                     # https://1.stellate.app/
curl -sSI https://2.stellate.app/engine/faust/node_modules/@grame/faustwasm/dist/esm/index.js | head -1   # 200
curl -sSI https://1.stellate.app/found/found-manifest.json | head -1        # 200
curl -sSI https://stellate.app/ | head -1; curl -sSI https://stellate.app/old/ | head -1                    # unchanged
```

All three `release.txt` files must name their own commits. If all three name the same one, the edge has rewritten
`Host` (see below).

If a browser is available (Playwright, headless Chromium), load each site in a fresh profile. A logged-in exe.dev
cookie hides a private VM, so never use a profile that's signed in to exe.dev. Check that `crossOriginIsolated` is
`true`, the page renders, and the console has no errors, then **reload**: a reload is where a scheme bug shows. Take
a screenshot of each for Paul.

Then Paul listens to each by hand in a private window: press play, reload, and play again.

## Phase 7: tags. **ASK** Paul first (it publishes)

```bash
git tag -a v1.0.0 63edebaf74e67030e411697fafb8272cc9eed726 -m "STELLATE 1.0: the star map" -m "The first stellate.app (2026-09-08). Served at 1.stellate.app."
git tag -a v2.0.0 19bb23a96f34dea00387d32f3766561ade85fa8c -m "STELLATE 2.0: the music box" -m "stellate.app, service worker v342 (2026-11-23). Served at 2.stellate.app."
git tag -a v3.0.0-alpha.1 <the commit in 3.stellate.app/release.txt> -m "STELLATE 3.0, first preview: the DAW" -m "The first build at 3.stellate.app."
git push origin v1.0.0 v2.0.0 v3.0.0-alpha.1
```

Optionally, GitHub releases for each (`gh release create v1.0.0 --title "STELLATE 1.0: the star map" --notes "…"`,
with `--prerelease` for 3), linking to the subdomain. Each later deploy of 3 worth keeping gets `-alpha.2`,
`-alpha.3`, and so on. `v3.0.0` comes when the DAW takes stellate.app, which is a separate, later decision.

Finally, merge `ops/releases` into `main` with a PR, so the vhost and script live where the README says the box's
configuration lives. **ASK** before merging.

## Rollback, at any phase

- One release to its previous build: `ssh stellate.exe.xyz 'ls -1dt /srv/releases/3-*/'`, then
  `ssh stellate.exe.xyz 'ln -sfn <previous dir name> /srv/releases/.3.next && mv -Tf /srv/releases/.3.next /srv/releases/3'`.
- All three subdomains off: remove `/etc/nginx/sites-enabled/stellate-releases`, then `nginx -t` and a reload.
  stellate.app never depended on it.
- DNS records can stay. With the vhost gone, the names fall back to the default server, which is stellate.app.

## If the edge rewrites Host

Every name would then serve the default server, which is stellate.app. Don't work around it on the box (for example
by making a release the default server): that would replace stellate.app. Stop, report it, and suggest the
alternative that needs no Host routing. That alternative is one exe.dev VM per release (`exe.dev new stellate-1` and
so on), each with a single-site version of `nginx-releases.conf` as its default server and its own `domain add`.
Paul decides.

## After this guide: keeping 3.stellate.app current

The DAW is developed in the emuvst repository, and its working branch is pushed here as `daw`. To publish a new build:

```bash
cd ~/stellate-releases && git fetch origin && tools/deploy/deploy-release.sh 3 --yes-release-3
```

Releases 1 and 2 are frozen: the script pins them and doesn't accept `--ref` for them.
