# Managing stellate.app

Use one checkout and publish the website and studio as a single release. The homepage at `/` and nine searchable directories are static files. Five standalone SDK examples live at `/apps/`. The website and apps targets share the same browser module collector in `tools/targets/apps.mjs`. The studio at `/daw/` is the existing installable web target with its own manifest and service worker. Its cache, the Mac and iOS bundles, and the standalone `web` target stay independent of the homepage media.

## Build and preview

From a checkout with dependencies installed, run the following. The browser check uses Playwright Chromium.

```sh
node tools/build.mjs website --check
node_modules/.bin/vite preview dist --outDir website --host 127.0.0.1 --port 8110
```

Open [the homepage](http://127.0.0.1:8110/) and [the studio](http://127.0.0.1:8110/daw/). The test opens every directory, filters the results, follows an instrument into the studio, compares its tooltip, reloads the app offline and checks that the homepage has no studio worker. The website build fails on stale directory or language assets. Use the combined preview for the shared Plain stylesheet and video chapter seeking. The media host must support HTTP byte ranges.

For a phone preview on the same Wi-Fi, bind the preview to the Mac’s Wi-Fi address and open that address on the phone. The marketing pages, sound clips, film and SDK gallery run locally. The DAW needs a secure context for AudioWorklet. Links from private, plain-HTTP previews open the hosted studio at `https://3.stellate.app/`. That studio can be an earlier release and uses its own storage. Test changes to the bundled DAW on localhost or serve the preview with trusted HTTPS.

## Editing the content

- Edit the homepage in `site/index.html`. The Find section and the fixed directory shortcuts are generated from the same page list. Change the page definitions, featured apps, synthesis examples, source links and category choices in `tools/site-find.mjs`. Regenerate the nine HTML files with `node tools/site-find.mjs`.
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

## SPL and SDK

The tempo control on the homepage edits the starting value in the displayed SPL. Copy it into Script and run it on a song to create a working control. The website browser test runs this exact example at a different speed, then checks the tempo and the control.

`apps/gallery.mjs` supplies the app order. Each app’s manifest supplies the name and description for the homepage, app directory and standalone gallery. Put a matching screenshot in `site/media/apps/<id>.webp` at 870 × 600. Regenerate the cards with `node tools/site-find.mjs`. The examples use relative URLs under `/kits/` and `/ui/`, so publish the entire output.

## Media

The four buttons under the hero play short, independent excerpts from the film mix. The files in `site/media/listen/` are stereo AAC in M4A containers. Serve them as `audio/mp4`. To recut them, take eight bars each from the piano, jazz, drum and bass, and music box sections starting at 2.52, 10.139, 21.568 and 59.663 seconds. Trim to 7.619 seconds and fade the edges. The page requests each excerpt on first play.

The hero loops from the concert grand to a selection of distinct Room instruments and then the rack gallery. Regenerate the geometry with `node tools/site-instruments.mjs` and commit `site/models.js` when the instruments change. The animation reuses the rack directory previews and stops for reduced motion. The rainbow badge in `site/mark.svg` uses the eight bars of the original [app icon](../tools/icons/app.mjs).

The film opens the [included Mozart score](../ui/spl/scores/mozart-alla-turca.spl) in Stellate. The first eight bars are piano. After that the arrangement changes every four bars. It includes two modular renders, the tune drawn in Handwriting, the singing voices, four bars of silence and the music box. The final collision uses two copies of the Room piano in Blender.

## Keeping the player in sync

The 50 fps master uses smooth camera moves rendered directly in the Room for the jazz trio and music box. Keep the whole 3D canvas in those shots and crop the navigation out of editor close-ups. The screencasts illustrate the instruments and controls over an edited soundtrack.

The chapter buttons in [index.html](../site/index.html) seek in seconds. The 82-second cut starts the music at 2.52 seconds. Four bars at 126 BPM in 2/4 take 480/126 seconds. Each button carries the seek time, action label and destination. Keep the cues in order and set keyframes at cuts for efficient seeking. Update actions, duration, credits and cover together if the edit changes.

## Rack directory

After changing the library, run `node tools/site-racks.mjs` and commit the refreshed `site/racks.js` and previews in `site/media/racks/`. Run `node tools/site-racks.mjs --check` to detect a stale directory. The generator uses `ui/library-index.json` for membership, including the drum machines, and `ui/spl/racks.json` for cabinet groups and titles. Handwriting is linked separately as a lab.
