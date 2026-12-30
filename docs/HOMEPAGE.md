# Managing stellate.app

Use one checkout and publish the website and studio as a single release. The homepage at `/` and nine searchable directories are static files. The studio at `/daw/` is the existing installable web target with its own manifest and service worker. Its cache, the Mac and iOS bundles, and the standalone `web` target stay independent of the homepage media.

## Build and preview

From a checkout with dependencies installed, run the following. The browser check uses Playwright Chromium.

```sh
node tools/build.mjs website --check
python3 -m http.server 8099 --bind 127.0.0.1 --directory dist/website
```

Open [the homepage](http://127.0.0.1:8099/) and [the studio](http://127.0.0.1:8099/daw/). The test opens every directory, filters the results, follows an instrument into the studio, compares its tooltip, reloads the app offline and checks that the homepage has no studio worker. The website build fails on stale directory or language assets. Opening `site/index.html` from disk previews the design and points to the production studio.

## Editing the content

- Edit the homepage in `site/index.html`. The Find section and GM option descriptions are generated. Change the page definitions, featured apps, synthesis examples, source links and category choices in `tools/site-find.mjs`. Regenerate the nine HTML files with `node tools/site-find.mjs`.
- Write a short English description in `ui/locales/en/library-cards.ftl` for each new item. The stable ID is the library address prefixed by `catalog-card-` with punctuation normalized to hyphens. For example, `rack:orrery` uses `catalog-card-rack-orrery`. Use a sound, musical use or distinctive control. Verify voice counts and circuit claims against the model. Personal items keep their own descriptions.
- After copy edits run `node tools/l10n-build.mjs`, `node tools/site-racks.mjs` and `node tools/site-find.mjs`. Commit the source and generated outputs together. For a new release, build from that commit so the file inventory records its revision.
- Keep the film and its credits together. Replace the Mac, iOS and VST3 availability labels only when release URLs exist.

## Translation workflow

The app and the site use Mozilla Fluent. Item translations go in `ui/locales/<tag>/library-cards.ftl` once for both surfaces. The site uses the English descriptions already in the markup and rack list as fallback. Keep patch names, program numbers, addresses and IDs stable.

1. Run `node tools/site-languages.mjs --template` for a translator's copy of the homepage, navigation, directories and controls in `build/site-en.ftl`. English dynamic labels and plural messages live in `tools/site-locales/en.ftl`. The other English wording comes from the site's markup. Review changes to the template when editing headings, accessible labels or categories.
2. Add translated messages to `tools/site-locales/<tag>.ftl` using the same IDs, variables and plural rules. Use a language with a manifest in `ui/locales/` as described in [Languages](LANGUAGES.md). Translate complete messages and keep links, markup and code outside Fluent. Public source links, score attribution, screenshots and the film itself need separate editorial review for each market.
3. Run `node tools/l10n-build.mjs` for the app, then `node tools/site-languages.mjs` for the small homepage bundles. The site uses browser preferences, the app's saved language and a `?lang=es` override. Partial translations fall back to English. Search uses translated descriptions. Check the layout with `?lang=en-XA` and right-to-left `?lang=ar-XB` before releasing.
4. Check real text on phone and desktop. Verify that a translated instrument has exactly the same hover text when opened in the app, and that search, plural counts, playback controls and the language in deep links work. English is the only published homepage language at present.

## Hosting and first cutover

Publish the contents of `dist/website/` to a new versioned directory. Keep `dist/website.json` outside the document root as the inventory. Switch the host to that directory atomically after staging checks. Keep the previous directory for rollback. Build subsequent releases with the prior output available to preserve the previous studio's named packs for open sessions.

- Redirect `/daw` to `/daw/` while preserving the query. Serve directory indexes and real files. Return 404 on missing assets. Keep the existing origin routes for feedback, scores, atlas, time and shared media. Serve WASM as `application/wasm` and MP4 as `video/mp4` with byte ranges. Revalidate HTML, scripts with stable names and service workers. Use immutable caching only for content-addressed files.
- The current apex serves an older app with a worker at `/sw.js`. Before switching, preserve a route to that release and test a migration in a browser with the old worker installed. Plan an update at the old worker URL that passes navigations to the network and retires only its own registration. Preserve user data and unrelated caches. The new studio worker belongs at `/daw/sw.js` with scope `/daw/`. Test old links and installed shortcuts as well as a fresh visit.
- Keep `3.stellate.app` accessible during migration. Its browser storage is separate from the apex. Give people an export and import path for local songs before considering redirects. Preserve query strings and fragments on studio links. Test bookmarked racks and shared songs. Check existing apex storage for conflicts before switching.
- The numbered-release deploy script safeguards the existing live roots. Leave those safeguards in place. The existing Pages workflow still publishes the standalone web app. Neither one is an apex deploy command. DNS, host configuration, worker migration and publication are separate release work.

## Media

The homepage uses WebGL 2 to rotate the Room instruments. Its 128 General MIDI programs share 80 models according to `ui/table/gm-room.json`. Run `node tools/site-instruments.mjs` after changing models, materials or that mapping. Commit the regenerated `site/models.js`, which contains two mesh resolutions and works from a local file. The transparent `site/media/piano.webp` is the first frame captured from the canvas at double resolution for browsers without WebGL 2 or gzip decompression. Reduced motion starts paused. The ten gallery images are app captures. The film, *Mozart meets the machines*, runs 2 minutes 37 seconds at 1280 × 720, 25 fps with stereo AAC audio. It loads on demand. Titles, the instrument strip and the singer’s lyrics are part of the film.

The melody comes from the [included public-domain Mozart score](../ui/spl/scores/mozart-alla-turca.spl) at 126 BPM. Each of Stellate’s 128 GM card programs takes the right hand for two beats. The left hand stays on piano. The GM card uses FluidR3 by Frank Wen. The Mutopia score credit is under the player.

The Filter Lab and Delay Lab passages use the live output captured during the on-screen adjustments. The first drop introduces an original vocal break. The soprano was rendered by Stellate’s Singer, and the illustrated singer’s mouth follows that recording. The beat, bass, builds, final mix and animation were produced separately for the film. The other studios show separate projects over the soundtrack.

## Keeping the player in sync

The chapter buttons and instrument selector in [index.html](../site/index.html) seek in seconds. Update them and the poster duration if the film changes. The number beside each GM name is the program number, while the counter at the right shows how many programs have played.

For this cut the melody starts at 1.72 seconds. Each successive sound advances 17 places through the 128-program bank, wrapping around. The two eight-bar breaks come after sounds 32 and 48. Program entrance times are rounded to the nearest video frame.

## Rack directory

After changing the library, run `node tools/site-racks.mjs` and commit the refreshed `site/racks.js` and previews in `site/media/racks/`. Run `node tools/site-racks.mjs --check` to detect a stale directory. The generator uses `ui/library-index.json` for membership, including the drum machines, and `ui/spl/racks.json` for cabinet groups and titles. Handwriting is linked separately as a lab.
