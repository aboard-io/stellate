# Where the shapes on the Table come from

Use this chapter to check model dimensions and asset licenses before changing a 3D instrument. Most Table instruments generate their shapes the first time they appear. Each `look.js` turns, sweeps and bends curves using dimensions shared with the engine. That keeps the drawing code to a few kilobytes. The [piano case](#the-pianos-case) uses an imported mesh.

## Singing figures

The six solo bellows machines and their three-pipe choir are original procedural models under the repository's MIT license. [figures.js](../ui/table/figures.js) builds the walnut runners, leather folds, linkages, brass throats and felt lips from cross sections, tubes and boxes. No scans, traced shapes or external textures were used. Heights range from about 167 to 180 cm. The shared collision shapes allow for breathing and changes of voice. The upper and lower bodies weigh 20.5 and 24.5 kg respectively, and the choir weighs 63.5 kg.

The room batches the cast in one opaque draw. Below 0.89 pixels per centimetre it uses fewer sections around curves and along the bent pipes. Run `node tests/table/singer-figures.test.mjs` to compare the submitted triangles and draws with the grand and check poses and contact points.

## What was looked for

**Research record, 27 December 2026.** The search targeted CC0, public-domain and CC BY instrument scans and models. Network restrictions on the build machine prevented direct inspection of the collections below.

| Site | Licence of what it has | What would have been looked for |
| --- | --- | --- |
| polyhaven.com | CC0 | string and brass instruments as props, and the wood and metal on them |
| 3d.si.edu | CC0 for what is marked Open Access | the museum's own brass, violins, guitars and drums, scanned |
| sketchfab.com | per model: only CC0 or CC-BY | a slide trombone, a cello, a clarinet with its keys, a snare drum |
| opengameart.org | per model: only CC0 or CC-BY | light instruments, already reduced |
| commons.wikimedia.org | per file: only CC0, public domain or CC-BY | scans (STL) of instruments in museums |
| grab3d.com | CC0 for the piano it was read for; the others not read | trombone, clarinet, cello and drum kit as GLB files, each with its licence beside it |

Check each asset and its license on the original site before using it. The table lists candidates for investigation.

## Struck-string electric keyboard measurements

The original review found no suitable open model of this keyboard. It used specifications visible in search results on 27 December 2026. The linked pages were inaccessible from the build machine. Verify the figures against those sources before relying on them.

| What | Taken as | Said by |
| --- | --- | --- |
| Keys | 60, F1 to E6 | [Wikipedia](https://en.wikipedia.org/wiki/Clavinet), [owner's manual](https://www.manualslib.com/manual/742842/Clavinet-D6.html) |
| Case | 120 x 39 x 15 cm, 31 kg | [a collector's page](https://hohner-pianet.blogspot.com/2021/06/clavinet-d6.html). Others say 119 cm, and 38 to 40 cm deep |
| Strings | one a key, the lowest 23 wound | [a paper that measured one](https://www.dafx12.york.ac.uk/papers/dafx12_submission_62.pdf). Sellers have 24 ([1](https://www.vintagevibe.com/products/clavinet-strings)) and fewer |
| Under a key | a rubber tip that pins the string to a metal anvil, its far end in yarn | [Wikipedia](https://en.wikipedia.org/wiki/Clavinet), [a technician](https://www.aetherwellen-musik.de/Hohner-Clavinet-D6) |
| Tuning | a machine head a string, along the front, under the keys | [Wikipedia](https://en.wikipedia.org/wiki/Clavinet) |
| Pickups | two straight bars, one over and one under the strings: 4 cm from the bridge, and 18.5 cm (lowest string) to 6.5 cm (highest) | the same paper, and [its longer one](https://link.springer.com/article/10.1186/1687-6180-2013-103). The longer one and [a guide](https://chicagoelectricpiano.com/clavinet/clavinet-controls-and-settings/) say that the upper is the bridge's. The first says the lower. Taken: the upper |
| Switches | six at the left: four for the tone, two for the pickups. What the last two do is told in different ways | [1](https://till.com/articles/Clavinet/), [2](http://www.workrobot.com/music/clavinet.html), [3](https://www.jupitervintagepianos.com) |
| Mute | a slider at the right | the same |

**Estimated dimensions.** The strings run 74 cm to 14 cm between anvil and bridge. They sit at an angle, nearly parallel, so the longest ones fit. Key travel, lever springs and panel widths are estimates too.

The drawing leaves off the lid and the front strip covering the machine heads. It exaggerates string thickness for visibility. The harp geometry matches `src/stellate88/ClavHarp.h`.

## If you bring one in

1. Download the model from the original collection. Keep the file under 10 MB and save its license page. Accept only CC0, public domain or CC BY.
2. Read the vertex and face data. Leave bundled scripts and executables untouched.
3. Simplify the mesh, then store positions, normals and faces in a compact local file.
4. Separate moving parts such as slides, keys and pegs. If the scan merges them into the body, cut them out or draw them separately.
5. Match the dimensions in `src/stellate88/table/NAME.h` so touches line up with the instrument.
6. Record the file, source, author, license and sizes before and after conversion here.

| File | Source | Author | Licence | Size |
| --- | --- | --- | --- | --- |
| ui/table/things/piano/case.bin | "Grand piano", grab3d.com, 2.7 MB, 29,224 triangles, built by scripts | Grab3D | CC0 1.0, asks for no credit | 192 KB |

## The piano's case

The piano case is a 192 KB mesh with 13,040 triangles in `ui/table/things/piano/case.bin`. The source and conversion details below explain how to reproduce it.

`tools/piano_case.py` does it again from the model's file: its first lines say how. Kept: the case with its arms, legs, lyre and rods, the
wood inside the rim, the soundboard, the plate's rim, the lid in its two leaves, the prop, the board over the keys, the desk's shelf, one
pedal (drawn three times) and the brass.

What is changed:

- **Its length.** The model is a baby grand of 181 cm. The strings that are heard are those of a concert grand (the longest is 201 cm), so the
  piano is one: 274 cm by 156. It is not stretched. The outline behind the action is a new one, and each piece of the rim, the plate, the
  board and the lid is swept along it as thick as it was. Legs, wheels and hinges are moved and keep their shape.
- **Its front** is 8 cm lower than its sides, as a real one is, or whoever plays could not see the strings.
- **Its colours.** Only the shapes are taken. The red felt and the pale gold are not.

What is not taken, because it could not move or did not fit the strings: the keys and their felt, the dampers, the strings and their pins, the
bridges, the bars, the plate over the pins, the music desk and the bench. `ui/table/things/piano/look.js` makes those from a concert grand's
measures, and `tools/piano-scale.mjs` gives the engine the same ones.

## The measures the shapes are drawn to

In centimetres, beside what makers and museums publish for a real one. Where no published figure was found it says so.

| Instrument | Here | A real one | From |
| --- | --- | --- | --- |
| Trombone | bell 21.6; tube 1.48 outside; 274 long, with the slide in | bell 21.6 to 22; large bore 1.39 inside; no published length found | [bore](https://usa.yamaha.com/products/musical_instruments/winds/trombones/ysl-610_630/specs.html), [bell](https://usa.yamaha.com/products/musical_instruments/winds/trombones/ysl-881/specs.html) |
| Clarinet | 66 from the tip to the bell; bore 1.4 | 66 to 67.5; bore 1.45 | [length](https://www.vsl.co.at/academy/woodwinds/clarinet); the 67.5 and the bore from one in the National Music Museum, its page not identified |
| Alto saxophone | 63 from the top of the neck to the bow; bell 12; 117 along the middle from the tip of the reed; 20 pads | 64; bell 11.7 to 11.9 (11.2 to 14 in old ones); sounding length about 104; 21 holes with one on the neck, a cone in two parts with a bow | [an alto](https://emuseum.nmmusd.org/objects/13496) and [another](https://emuseum.nmmusd.org/objects/13495) in the National Music Museum, [the bell](https://www.mdpi.com/2624-599x/7/1/15) |
| Cello | body 75; 35.5, 24.2 and 44.9 wide; ribs 12; string 69; bow 70 | body 75.4; 35.5, 24.1 and 44.9; ribs 12; string 69 to 69.5; bow 71.5 (one doubtful source) | [body](https://norge.thomann.de/scala_vilagio_scuola_italiana_cello_testore.htm), [ribs and string](https://www.hansjohannsson.com/resources/mescello.html) |
| Guitar | body 49, 28 and 37 wide, 9.2 deep; string 65 | body 49, 28.9 and 37.1; 9.4 to 10; string 65 | [body](https://usa.yamaha.com/musical-instruments/guitars-basses-amps/products/classical-nylon-guitars/c-cx/specs.html), [widths](https://reverb.com/item/37240597-teton-stc105nt-cedar-top-classical-free-shipping) |
| Snare drum | 35.6 across, 14 deep, 8 lugs | not looked up: 14 inches is the usual size | |
| Marimba, C3 to C6 | 128 long; bars 5.2 to 4 wide | 137 long; bars 5.2 to 4 | a maker's list of a three octave model, as a search gave it; the page itself was not read |

**A saxophone to use was not found.** The search was for one under CC0, in the public domain or under CC-BY. It gave one: a
[low-poly saxophone](https://sketchfab.com/3d-models/saxo-low-poly-56297e11e09c4d95a626b6fb657a242d), said to be CC-BY. The site cannot be reached from where this was
made, so neither its licence nor its shape was read. The others were for sale. So the saxophone is drawn from curves, to the measures above, with no maker's name on it.

These figures come from search results that quote the pages. The pages themselves were not opened.
