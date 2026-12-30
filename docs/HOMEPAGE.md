# Managing stellate.app

Use one checkout and publish the website and studio as a single release. The homepage at `/` and searchable directories are static files. SPL App Builder and five standalone SDK examples live at `/apps/`. The website and apps targets share the same browser module collector in `tools/targets/apps.mjs`. The studio at `/daw/` is the existing installable web target with its own manifest and service worker. Its cache, the Mac and iOS bundles, and the standalone `web` target stay independent of the homepage media.

## Build and preview

From a checkout with dependencies installed, run the following. The browser check uses Playwright Chromium.

```sh
node tools/build.mjs website --check
node_modules/.bin/vite preview dist --outDir website --host 127.0.0.1 --port 8110
```

Open [the homepage](http://127.0.0.1:8110/) and [the studio](http://127.0.0.1:8110/daw/). The test opens every directory, filters the results, follows an instrument into the studio, compares its tooltip, reloads the app offline and checks that the homepage has no studio worker. The website build fails on stale directory or language assets. Use the combined preview for the shared Plain stylesheet and video chapter seeking. The media host must support HTTP byte ranges.

For a phone preview on the same Wi-Fi, bind the preview to the Mac’s Wi-Fi address and open that address on the phone. The marketing pages, sound clips, film and SDK gallery run locally. The DAW needs a secure context for AudioWorklet. Links from private, plain-HTTP previews open the hosted studio at `https://3.stellate.app/`. That studio can be an earlier release and uses its own storage. Test changes to the bundled DAW on localhost or serve the preview with trusted HTTPS.

## Editing the content

- Edit the homepage in `site/index.html`. The Find section and the fixed directory shortcuts are generated from the same page list. Change the page definitions, featured apps, synthesis examples, source links and category choices in `tools/site-find.mjs`. Regenerate the HTML files with `node tools/site-find.mjs`.
- Write a short English description in `ui/locales/en/library-cards.ftl` for each new item. The stable ID is the library address prefixed by `catalog-card-` with punctuation normalized to hyphens. For example, `rack:orrery` uses `catalog-card-rack-orrery`. Use a sound, musical use or distinctive control. Verify voice counts and circuit claims against the model. Personal items keep their own descriptions.
- After copy edits run `node tools/l10n-build.mjs`, `node tools/site-racks.mjs` and `node tools/site-find.mjs`. Commit the source and generated outputs together. For a new release, build from that commit so the file inventory records its revision.
- Keep the film and its credits together. Replace the studio app availability labels only when release URLs exist.

## Mac plug-ins

The static page and the plug-in search take their names from `plugins/catalog.json`. The catalog describes the instruments. The bank compiler supplies the actual preset counts. After changing the banks or picker art, run these commands on a Mac with the WebP tools installed and keep the generated counts, pictures and pages together.

```sh
JOBS=4 tools/build-plugins.sh
node plugins/installer/catalog.mjs build/native/plugin_data
node plugins/installer/art.mjs
node tools/site-languages.mjs
node tools/site-find.mjs
```

The following commands rehearse the package and stage it locally. The dry run uses this checkout and ends before the release script contacts a remote.

```sh
node tools/package_mac_vsts.mjs --rehearse
node tools/build.mjs website --plugins dist/plugins
tools/deploy/deploy-release.sh 3 --dry-run --plugins dist/plugins
```

The website checks the packer's catalog, counts, date, sizes and SHA-256 hashes. It copies only the versioned disk image, checksum, sources and notices to `downloads/`. Keep the image out of Git. Omit `--plugins` for a website with no installer link. In the numbered release script, `--plugins DIR` implies `--website` for release 3. Without either option it keeps its standalone studio layout.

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

`apps/gallery.mjs` supplies the app order. Each app’s manifest supplies the name and description for the homepage, app directory and standalone gallery. Put a matching screenshot in `site/media/apps/<id>.webp` at 870 × 600. If the screenshot is missing, the generator warns and shows the title and description alone. Regenerate the cards with `node tools/site-find.mjs`. The examples use relative URLs under `/kits/` and `/ui/`, so publish the entire output.

## Media

The four buttons under the hero play short, independent excerpts from the film mix. The files in `site/media/listen/` are stereo AAC in M4A containers. Serve them as `audio/mp4`. Take the piano, guitars, drop and choir from bars 4, 44, 28 and 80 of the film respectively, counting from zero. The piano and guitars last eight bars each, the drop sixteen and the choir twelve. Fade the edges. The page requests each excerpt on first play.

The hero loops from the concert grand to a selection of distinct Room instruments and then the rack gallery. Regenerate the geometry with `node tools/site-instruments.mjs` and commit `site/models.js` when the instruments change. The animation reuses the rack directory previews and stops for reduced motion. The rainbow badge in `site/mark.svg` uses the eight bars of the original [app icon](../tools/icons/app.mjs).

Export [the film song](../site/media/mozart-machines.json) from the start as one stereo mix at 48 kHz with no extra tail. LoopLab records a two-measure snare pattern before its channel fader rises. Keep the audio continuous and align picture to that file.

The film uses Stellate’s [included Mozart score](../ui/spl/scores/mozart-alla-turca.spl). A held chord precedes the arranger. Both robot hands use the second piano pattern. The synth sequence uses Hundred, Acid Box, Taproot, Eurorack, Vespers, West, Walnut and Spindrift. Crossfade adjacent racks over 14 frames centered on each change. The Room’s mechanical singers follow the four vocal parts from bar 80. The final collision uses two copies of the Room piano in Blender. Keep the soundboards and strings parented to each case through impact.

## Keeping the player in sync

The 50 fps cut runs for 112 bars of 2/4 at 126 BPM. The opening chord is bar zero. Compute each cut from its absolute bar with `Math.round(bar * 120 / 126 * 50) / 50` seconds to avoid accumulating rounding errors. The first notes start at bar 4. The filter opens from bar 20 to 28. Kick and bass run from 28 through 43. The racks and the eight Room models switch every measure beginning at bars 52 and 68. Cut from notation to the approaching pianos at bar 106.5. The final chord starts at bar 107 and the collision lands at 107.5.

Keep the chapter buttons in [index.html](../site/index.html) aligned to the cuts. Force a keyframe at each chapter. Update the film URL version, timestamps, audio previews, credits and test together when recutting.

## Rack directory

After changing the library, run `node tools/site-racks.mjs` and commit the refreshed `site/racks.js` and previews in `site/media/racks/`. Run `node tools/site-racks.mjs --check` to detect a stale directory. The generator uses `ui/library-index.json` for membership, including the drum machines, and `ui/spl/racks.json` for cabinet groups and titles. Handwriting is linked separately as a lab.
