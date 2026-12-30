# stellate.app

The website is at `/`, the studio at `/daw/` and the apps at `/apps/`. They are one release, built from one commit.

- **Publish:** `tools/deploy/deploy-site.sh --yes-stellate-app COMMIT` from a clean checkout.
- **Go back a release:** on the machine, `ls -dt /srv/releases/site-*/`, then `ln -sfn NAME /srv/releases/site`.
- **The host:** `nginx-stellate.conf` in this folder is `/etc/nginx/sites-available/stellate`. Run `sudo nginx -t` before `sudo systemctl reload nginx`.
- **Go back to the music box as the site:** install `nginx-musicbox.conf` in its place and reload. `/srv/stellate-nu` is untouched.

What was here before is on the same origin, so songs and settings kept in a browser are still there: the music box at
`/musicbox/`, the star map at `/old/`. Links to a place and a year (`/?at=…`, `/#at=…`) go to the music box. Both run
without a worker. `/sw.js` is `site/retire.js`, which replaces the music box's old worker and removes itself.

3.stellate.app was retired on 30 December 2026. Its front page (`moved/`, served from `/srv/releases/moved`) sends people to
the studio here. A browser with songs saved there is shown them at `3.stellate.app/mine`, the last studio that stood there:
save a song to a file and open it here. Keep `/srv/releases/3` for that. Publish with `deploy-site.sh` alone.
