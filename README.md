# Stellate 88

A synthesizer and a place to write songs, in a web page. Everything in it is made with small scripts you can open and change: the songs, the genres, the effects and the pictures.

[Homepage and film](site/index.html) · [Preview and release notes for the site](docs/HOMEPAGE.md)

## Use the SDK

Start with the [kit guide](docs/KITS.md) or [a working MusicKit example](kits/music-kit/SKILL.md). With Node 24 and Python 3 installed, run `npm ci`, `npm run docs:build` and `npm run docs:serve`. Open <http://127.0.0.1:4173/> to search the handbook, the playable manual’s text and the native and SPL references.

## Play it

You need Python 3 and a recent browser. From this folder:

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
```

Open <http://127.0.0.1:8088/>. A song called RIVER is loaded. Press Play.

Then make your own. [A first song in five minutes](http://127.0.0.1:8088/#manual.first-song/in) is a page in the app with boxes to press RUN on. The same text is [here](ui/docs/first-song.md).

| To | Go to |
| --- | --- |
| Look around | **Map**, at the top right: everything there is, to zoom into. **Library** is the same as a list |
| Play without a plan | [Dub Cartridge](http://127.0.0.1:8088/#studio:dub-cartridge/in) or [an acid line](http://127.0.0.1:8088/#studio:acid/in) |
| Write or read a script | [Scripts](http://127.0.0.1:8088/#room:script/in) |
| Use a phone | [On a phone](docs/IPHONE.md) |

## Write a song as a script

Save this as `build/hello.spl`:

```spl
song.init
song.bpm value=100
track.select track=1
note.add notes=[[0, "D2", 4], [8, "A2", 2, 90]]
say f"{song.tracks[1].name} has {len(song.tracks[1].patterns[0].notes)} notes"
```

Run it with Node. You get a song file and no window opens:

```sh
node tools/spl.js build/hello.spl build/hello.json
```

[The language guide](ui/spl/README.md) starts from here.

## Change it

The page in `ui/` is served as it is. There is nothing to build until you change the C++ engine.

```sh
npm ci
npm run spl:check
node tests/spl.test.mjs
```

`npm ci` fetches the packages the checks use, and was the one command here not run for this page. [How it is built](docs/ARCHITECTURE.md) says where things are and what to run after a change. [Sending in a script](ui/spl/CONTRIBUTING.md) is the easiest first change.

## Read more

[All the documents](docs/README.md), by what you want to do. [What it is for](docs/VISION.md). [What is broken](docs/ISSUES.md). [What is planned](docs/ROADMAP.md).

The code is under the [MIT license](LICENSE). The parts it borrows keep their own licences ([credits](ui/CREDITS.txt)). The 27 native parts share one processor. CLAP, clap-wrapper and the VST3 SDK use the MIT licence. AudioUnitSDK uses Apache-2.0. See [plug-in builds](docs/TARGETS.md#plug-ins).
