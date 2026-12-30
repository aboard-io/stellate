# Stellate 88 homepage

Serve `site/` as a standalone static root. For a local preview, open [site/index.html](../site/index.html) or run this from the checkout.

```sh
python3 -m http.server 8099 --bind 127.0.0.1 --directory site
```

The studio stays at [3.stellate.app](https://3.stellate.app/). Its service worker and the Mac and iOS bundles do not include the film or screenshots. Serve the MP4 with the video/mp4 content type and support byte ranges for seeking.

When the native downloads are published, replace the three availability entries in the downloads section of [index.html](../site/index.html) with anchors pointing to the release URLs. Keep the browser link available on every platform.

## Media

The lead image is an original Blender illustration. The seven gallery images are app captures. The film, *Mozart meets the machines*, is 53 seconds long, 1280 × 720 at 25 fps, with stereo AAC audio. The visible text is part of the film.

The three audio exports use the [included public-domain Mozart score](../ui/spl/scores/mozart-alla-turca.spl) at its original 126 BPM. The Mutopia score credit is under the film. The first passage uses the score's own piano sounds. The second uses Tine piano, model on both hands. The third layers Bell piano, FM and Double harpsichord with Delay Lab on the right hand, plus the original piano. The last cadence comes from the closing bars. Other projects shown during the tour are separate screen recordings.
