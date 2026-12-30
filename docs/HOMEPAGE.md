# Stellate 88 homepage

Serve `site/` as a standalone static root. For a local preview, open [site/index.html](../site/index.html) or run this from the checkout.

```sh
python3 -m http.server 8099 --bind 127.0.0.1 --directory site
```

The studio stays at [3.stellate.app](https://3.stellate.app/). Its service worker and the Mac and iOS bundles do not include the film or screenshots. Serve the MP4 with the video/mp4 content type and support byte ranges for seeking.

When the native downloads are published, replace the three availability entries in the downloads section of [index.html](../site/index.html) with anchors pointing to the release URLs. Keep the browser link available on every platform.

## Media

The homepage uses WebGL 2 to rotate the Room instruments. Its 128 General MIDI programs share 80 models according to `ui/table/gm-room.json`. Run `node tools/site-instruments.mjs` after changing models, materials or that mapping. Commit the regenerated `site/models.js`, which contains two mesh resolutions and works from a local file. The transparent `site/media/piano.webp` is the first frame captured from the canvas at double resolution for browsers without WebGL 2 or gzip decompression. Reduced motion starts paused. The ten gallery images are app captures. The film, *Mozart meets the machines*, runs 2 minutes 37 seconds at 1280 × 720, 25 fps with stereo AAC audio. It loads on demand. Titles, the instrument strip and the singer’s lyrics are part of the film.

The melody comes from the [included public-domain Mozart score](../ui/spl/scores/mozart-alla-turca.spl) at 126 BPM. Each of Stellate’s 128 GM card programs takes the right hand for two beats. The left hand stays on piano. The GM card uses FluidR3 by Frank Wen. The Mutopia score credit is under the player.

The Filter Lab and Delay Lab passages use the live output captured during the on-screen adjustments. The first drop introduces an original vocal break. The soprano was rendered by Stellate’s Singer, and the illustrated singer’s mouth follows that recording. The beat, bass, builds, final mix and animation were produced separately for the film. The other studios show separate projects over the soundtrack.

## Keeping the player in sync

The chapter buttons and instrument selector in [index.html](../site/index.html) seek in seconds. Update them and the poster duration if the film changes. The number beside each GM name is the program number, while the counter at the right shows how many programs have played.

For this cut the melody starts at 1.72 seconds. Each successive sound advances 17 places through the 128-program bank, wrapping around. The two eight-bar breaks come after sounds 32 and 48. Program entrance times are rounded to the nearest video frame.

## Rack directory

After changing the library, run `node tools/site-racks.mjs` and commit the refreshed `site/racks.js` and previews in `site/media/racks/`. Run `node tools/site-racks.mjs --check` to detect a stale directory. The generator uses `ui/library-index.json` for membership, including the drum machines, and `ui/spl/racks.json` for cabinet groups and patch descriptions. Handwriting is linked separately as a lab.
