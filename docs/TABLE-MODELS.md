# Where the shapes on the Table come from

Every instrument on the Table is drawn from curves in its own `look.js`: lathed, swept and bent from the measures that its model in the
engine also uses. No model was downloaded, so there is nothing here to credit and nothing to license. Each shape is worked out in the page
as it is first drawn, and adds only its few kilobytes of code.

## What was looked for

Collections that give away scanned or modelled instruments as CC0, in the public domain or CC-BY would have been a start. On 27 December
2026 the machine this was built on could reach none of them. Its network allows a list of sites, and these are not on it:

| Site | Licence of what it has | What would have been looked for |
| --- | --- | --- |
| polyhaven.com | CC0 | string and brass instruments as props, and the wood and metal on them |
| 3d.si.edu | CC0 for what is marked Open Access | the museum's own brass, violins, guitars and drums, scanned |
| sketchfab.com | per model: only CC0 or CC-BY | a slide trombone, a cello, a clarinet with its keys, a snare drum |
| opengameart.org | per model: only CC0 or CC-BY | light instruments, already reduced |
| commons.wikimedia.org | per file: only CC0, public domain or CC-BY | scans (STL) of instruments in museums |

Nobody has looked at what those pages hold today, so this table says where to look, not what is there.

## If you bring one in

1. Take it from the collection itself, under 10 MB, and keep the page that states the licence. CC0, public domain or CC-BY. Nothing else.
2. It is data. Read its points and faces, never run anything that came with it.
3. Reduce it, and bake it into a small file of our own: places, normals, faces.
4. The parts that move have to be parts. A scan is one lump: cut the slide, the keys or the pegs out of it, or draw those.
5. Its measures must agree with the engine's (`src/stellate88/table/NAME.h`), or a finger lands beside what it hits.
6. Add a row here: the file, its source, its author, its licence, its size before and after.

| File | Source | Author | Licence | Size |
| --- | --- | --- | --- | --- |
| none yet | | | | |

## The piano's case

`ui/table/things/piano/case.bin` (192 KB, 13,040 triangles) is cut out of a model that was made to be given away.

| File | Source | Author | Licence | Size |
| --- | --- | --- | --- | --- |
| ui/table/things/piano/case.bin | "Grand piano", 2.7 MB, 29,224 triangles, built by scripts | Grab3D | CC0 1.0, asks for no credit | 192 KB |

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
