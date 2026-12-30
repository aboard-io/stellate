# The three releases, each at its own subdomain

| host | release | source | root on the box |
|---|---|---|---|
| `1.stellate.app` | the star map | `legacy` @ `63edebaf` (tag `v1.0.0`) | `/srv/releases/1` |
| `2.stellate.app` | the music box | `musicbox` @ `19bb23a9`, sw.js v342 (tag `v2.0.0`) | `/srv/releases/2` |
| `3.stellate.app` | retired 30 December 2026: the studio is at `stellate.app/daw/` (SITE.md) | `main` @ `f3d2e7a3` | `/srv/releases/3`, `/srv/releases/moved` |

Since 30 December 2026 `stellate.app` is the new website: SITE.md. When this was written it was unchanged: `nginx-stellate.conf` stays the default
server, and `/old/` still serves the star map from `/srv/stellate`.

The pieces:

- `ops/exe/nginx-releases.conf`: the three server blocks.
- `tools/deploy/deploy-release.sh N`: builds release N from its commit (a Git archive for
  release 3 and detached worktrees for releases 1 and 2), rsyncs it to `/srv/releases/N-<sha>-<stamp>/`, and swaps
  the `/srv/releases/N` symlink onto it.

Run everything from a clean checkout of `main` (the music box lives on
`musicbox`), on the machine that holds the exe.dev key. Each step below works the
way `docs/EXE-MIGRATION.md` says the first move did.

---

## 0 · Before anything

```bash
ssh -i ~/.ssh/id_exe exe.dev doc cnames      # check that one VM may carry several custom domains
ssh stellate.exe.xyz df -h /srv               # see the disk note in §8
```

## 1 · Build all three locally first (this writes nothing remote)

```bash
for n in 1 2 3; do tools/deploy/deploy-release.sh $n --build-only /tmp/rel$n; done
```

Each build has a `release.txt` that names its commit. Sizes: about 25 MB, 24 MB
and 70 MB. Releases 1 and 2 have no `found/` because the box's media is linked
in its place.

## 2 · DNS (at the registrar for stellate.app)

```
1.stellate.app.   CNAME   stellate.exe.xyz.
2.stellate.app.   CNAME   stellate.exe.xyz.
3.stellate.app.   CNAME   stellate.exe.xyz.
```

`.app` is HSTS-preloaded, so these names work only over https, which the edge
provides. Until step 5 registers a name, exe answers it with a `421`.

## 3 · The roots on the box

```bash
ssh stellate.exe.xyz 'sudo install -d -o exedev -g exedev /srv/releases && ls -ld /srv/releases /srv/media/found'
```

`/srv/media/found` must exist, because releases 1 and 2 link it as their
`found/`. If the media is somewhere else on the box, pass `MEDIA=<path>` to
every deploy in §6.

## 4 · The vhost

```bash
scp ops/exe/nginx-releases.conf stellate.exe.xyz:/tmp/
ssh stellate.exe.xyz 'sudo cp /tmp/nginx-releases.conf /etc/nginx/sites-available/stellate-releases \
  && sudo ln -sfn /etc/nginx/sites-available/stellate-releases /etc/nginx/sites-enabled/stellate-releases \
  && sudo nginx -t && sudo systemctl reload nginx'
```

The vhost can go in before the roots are filled: until a deploy lands, the
three names answer 404, and `stellate.app` is not affected.

If Paul approves the proposed `/old/` change, the commented lines in
`nginx-stellate.conf` go into `/etc/nginx/sites-available/stellate` the same way.

## 5 · Register the names with exe.dev (after DNS resolves)

```bash
dig +short 1.stellate.app 2.stellate.app 3.stellate.app     # should show stellate.exe.xyz
ssh -i ~/.ssh/id_exe exe.dev domain add stellate 1.stellate.app
ssh -i ~/.ssh/id_exe exe.dev domain add stellate 2.stellate.app
ssh -i ~/.ssh/id_exe exe.dev domain add stellate 3.stellate.app
```

Certificates are issued automatically. Run each command on its own line: a
bundled outward-facing command can be refused (EXE-MIGRATION.md §2).

## 6 · Deploy

```bash
tools/deploy/deploy-release.sh 1 --yes-release-1
tools/deploy/deploy-release.sh 2 --yes-release-2
tools/deploy/deploy-release.sh 3 --yes-release-3            # origin/main HEAD
```

If step 5 is not done yet, add `--no-smoke`. The smoke test from inside the VM
(`curl -H 'Host: N.stellate.app' 127.0.0.1`) still runs, so the files and the
vhost are checked before DNS exists. Rerun without `--no-smoke` later; that run
needs `--same-version`, because the script refuses to reship a commit the box
already serves.

To redeploy the DAW: `tools/deploy/deploy-release.sh 3 --yes-release-3`
(fetches `origin/main`), or `--ref <sha|branch>`. Releases 1 and 2 are pinned in
the script and do not accept `--ref`.

## 7 · Verify by hand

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
curl -sSI https://1.stellate.app/found/found-manifest.json | head -1        # 200, via the media link
```

Then open each site in a **private window**, because a logged-in exe.dev cookie
hides a private-by-default VM. Press play and **reload**, since the reload is
where the scheme bug shows up. In DevTools, `crossOriginIsolated` should be
`true` on all three. Application → Service workers should show one worker per
host: `stellate-app-v97` on 1, `stellate-app-v342` on 2, and `s88-<hash>` on 3.

**Rollback** of one release takes one line, and the previous directories are
still on the box (the newest `KEEP=3` are kept):

```bash
ssh stellate.exe.xyz 'ls -1dt /srv/releases/3-*/'                      # pick the previous one
ssh stellate.exe.xyz 'ln -sfn 3-<sha>-<stamp> /srv/releases/.3.next && mv -Tf /srv/releases/.3.next /srv/releases/3'
```

To take every subdomain down, remove the `sites-enabled/stellate-releases`
link and reload. `stellate.app` never depended on it.

## 8 · Risks, written down before they cost anything

- **Service workers.** Each subdomain is its own origin, so it has its own
  worker and its own CacheStorage. The eviction loop that forced the
  self-unregistering `/old/sw.js` on stellate.app cannot happen across origins.
  Release 1 gets its offline worker back on 1.stellate.app. Releases 1 and 2
  both name their caches `stellate-app-*` and `stellate-media-v1`, which is
  harmless on separate origins. The cost is that a visitor to both
  stellate.app and 2.stellate.app warms the media cache twice (up to about
  100 MB per route warmed).
- **Base paths.** Release 1 was built for a root (absolute `/found/`, `/engine/`,
  `/app/`). At `stellate.app/old/` it worked only because those absolute paths
  fell through to the shared root and `@old`. At `1.stellate.app/` it runs where
  it was written to run, and nothing in it names `/old`. Release 2's only `/old`
  reference is the menu link (`nukernel/ui/eight.js`), which the vhost sends to
  `https://1.stellate.app/`. Release 3 uses relative paths throughout.
- **The file release 2 never had.** `engine/faust/live/*.js` imports
  `node_modules/@grame/faustwasm/dist/esm/index.js` when it plays. The prod
  deploy excludes `node_modules`, so on stellate.app that request falls through
  `try_files … @old` into the archive's copy. On 2.stellate.app nothing would
  catch it, so the build installs it from the commit's lockfile (0.16.5) and
  ships that one file. **Reading the two deploy scripts, the same fallback is
  what keeps stellate.app's own audio working today.** Check it with
  `curl -sI https://stellate.app/engine/faust/node_modules/@grame/faustwasm/dist/esm/index.js`:
  a 301 to `/old/…` confirms it. If `/old/` is ever redirected or removed,
  stellate.app's deploy has to ship this file as well.
- **localStorage moves with the origin.** Settings that star-map visitors saved at
  `stellate.app/old/` are not visible on `1.stellate.app`. For that reason the
  `/old/` → `1.` redirect in `nginx-stellate.conf` is proposed and left
  commented out.
- **The edge must pass the Host header through.** The three server blocks are
  chosen by `server_name`. If exe.dev's edge rewrote Host to
  `stellate.exe.xyz`, all three names would serve stellate.app. The deploy
  smoke test catches this: release.txt over the wire must name the release's
  commit. `doc cnames` (step 0) should confirm it.
- **Disk.** At migration the box had about 4.7 GB free of 9.8 GB. These releases
  add about 25 + 24 + 70 MB, and each later deploy adds only the files that
  changed. With `--checksum --no-times --link-dest`, rsync can share an unchanged
  asset across commits even when the build timestamps differ. Each new release
  has its own directory. Treat deployed files as immutable because editing a
  shared inode would also change the rollback copy. Use `ls -li` to check
  matching inode numbers on a large unchanged asset across two releases.
  The default retention is `KEEP=3`. The 765 MB
  of media is shared through the `found` link and never copied. Builds run on
  the deploying machine, not on the box.
- **Analytics.** The releases answer `/gc/count` with a silent 204, so they are
  not counted. To count them, copy the `location /gc/count` proxy block from
  `nginx-stellate.conf`.
- **Indexing.** Releases 1 and 2 send `X-Robots-Tag: noindex` (1 is an archive,
  and 2 duplicates stellate.app). Release 3 is indexable. A commented line in
  its server block changes that.
- **Caching.** The code of the frozen releases is cached for a day, not
  `immutable`, so a fix-up redeploy reaches visitors. Pages, `sw.js`,
  manifests, JSON and `release.txt` are always `no-cache`, and so are 404s and
  redirects. Media under `found/` is cached for a year with `immutable`, as on
  stellate.app. Release 3 is `no-cache` throughout, and its worker holds the
  bytes. Its 48 MB of `.wav`/`.bin` is deliberately not gzipped (only 17–33%
  smaller, and it would be compressed again for every new visitor).

## 9 · Tags (pushed from Paul's machine; this session cannot push tags)

```bash
git tag -a v1.0.0 63edebaf74e67030e411697fafb8272cc9eed726 -m "STELLATE 1.0: the star map" \
  -m "The first stellate.app, frozen when the music box took the name (2026-09-08). Served at 1.stellate.app."
git tag -a v2.0.0 19bb23a96f34dea00387d32f3766561ade85fa8c -m "STELLATE 2.0: the music box" \
  -m "stellate.app as deployed (service worker v342, 2026-11-23). Served at 2.stellate.app."
git tag -a v3.0.0-alpha.1 <the main sha deployed in §6> -m "STELLATE 3.0, first preview: the DAW" \
  -m "The first build served at 3.stellate.app."
git push origin v1.0.0 v2.0.0 v3.0.0-alpha.1
```

For 3, use a semver prerelease and not a moving `v3.0.0-dev`. A tag should
name one commit and keep naming it. Tag each 3.stellate.app deploy worth
keeping as `-alpha.2`, `-alpha.3` and so on, and tag `v3.0.0` when the DAW
takes `stellate.app`. `release.txt` on the box always names the exact commit,
tagged or not.
