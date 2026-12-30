# Box configuration for stellate.exe.xyz

Installed by the workspace deploy tool (`scripts/deploy stellate` on the dev
box), which runs `tools/deploy/deploy-nukernel-prod.sh --yes-prod` to publish
the site and then installs these files. Edit here and deploy.

| file | installed at |
|---|---|
| `nginx-stellate.conf` | `/etc/nginx/sites-available/stellate`: the website, the studio at `/daw/`, and what was here before (SITE.md) |
| `nginx-musicbox.conf` | what that file was until 30 December 2026, to go back to |
| `goatcounter.service` | `/etc/systemd/system/` |
| `stellate-scores.service` | `/etc/systemd/system/` — the score library of `3.stellate.app`: `tools/scores/*.mjs` and `public.sqlite` (made by `tools/scores/public.sql`) in `/srv/scores` |
| `nginx-releases.conf` | `/etc/nginx/sites-available/stellate-releases` — `1.`, `2.`, `3.stellate.app`, roots `/srv/releases/N` (symlinks), filled by `tools/deploy/deploy-release.sh N`; `RELEASES.md` is the runbook |

`TRANSITION.md` is the step-by-step plan for putting the three releases up at 1., 2. and 3.stellate.app (for Claude Code on the devbox); `RELEASES.md` is its reference.

`docs/exe-stellate.nginx.conf` is the vhost as written at migration time; this
copy is what the box runs now.
