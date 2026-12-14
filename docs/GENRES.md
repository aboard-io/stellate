# Hearing the genre catalogue

Open [the review table](GENRES.tsv) in a spreadsheet. Each row describes one playable interpretation. Filter by instrument, melody, meter or group. A blank instrument column means the chair is absent. Review flags identify specific limits. A dash means no flag was assigned. It does not certify historical accuracy.

## What changed

All 516 SPL records have a musical grouping. The 87 original templates still drive inheritance. The 124 browse groups can cut across them. For instance, the Carnatic group brings Kriti and Varnam together, while Khyal sits with Hindustani music. Search in Compose also finds actual presets, full scale names and production tags.

The comparison with 3ff63185 found 176 changes of pitched instrumentation and 64 changes of mode or melodic collection after casting and derivation. Thirty-two entries changed on both counts. The other 308 keep their previous combination. These counts compare data and the engine's choices. They say nothing about the quality of a performance.

- Compare **Boogie** with **Boogiewoogie**. The disco entry was inheriting a twelve-bar blues rule from a name match. The two now retain distinct forms.
- Compare **Piano Sonata**, **Ragtime** and **Bossa**. The first uses Concert Grand in all three pitched roles. Ragtime uses Upright Piano. Bossa retains the nylon guitar's strumming controls with the played patch.
- Compare **Jazz**, **Latin Jazz** and **Indo Jazz**. Listen for the differences between the played tenor, trumpet and sitar. The latter two previously doubled the same wind instrument across two roles.
- Compare **Varnam** with **Kriti**. Both use a tanpura patch, violin and voice. The five-note Varnam choice draws on [a Darbar performance in Mohanam](https://player.darbar.org/carnatic-tradition/videos/jyotsna-srikanth-varnam-mohanam). The shared percussion kit cannot reproduce that ensemble. A scale alone cannot teach a raga.
- **Taqsim** uses one possible Hijaz outline. [Maqam World](https://www.maqamworld.com/en/maqam/hijaz.php) describes alternatives above the first jins. The grid cannot capture the full intonation or the unfolding of a maqam.
- **Gamelan** uses the machine's five-note pelog approximation. It has no ensemble-specific tuning. [The Met's slendro saron](https://www.metmuseum.org/art/collection/search/501374) provides a useful counterexample to treating one tuning as universal.

## Concert Grand

The test measures isolated strikes through the shipped WASM engine at 48 kHz with sends off. It measures the first 200 ms of the left channel and a second window from 1.0 to 1.2 seconds. The four velocities are 32, 64, 96 and 127.

| Key | Old grand attack span | Concert Grand attack span | Concert Grand decay at velocity 127 |
|---|---:|---:|---:|
| A0 | 6.3 dB | 11.3 dB | 6.1 dB |
| C2 | 6.6 dB | 11.6 dB | 9.7 dB |
| C4 | 6.3 dB | 11.3 dB | 16.2 dB |
| C6 | 6.3 dB | 11.0 dB | 42.1 dB |
| C8 | 6.3 dB | 11.4 dB | 51.8 dB |

Keep the patch intact. It gives a useful dynamic range and the bass rings longer. At C4 the hardest attack is also about 4 dB louder than the old one. Level-match before judging by ear. Listen next for transitions between sample zones, rapid repeated notes, sustain pedal behavior and treble decay. These measurements do not cover those listening judgments.

## How to edit a genre

Edit its file under `ui/spl/genres`. The second argument of `genre` selects a template. Use `tradition` for browsing. The two pitch fields of `key` specify the harmonic mode and melodic collection separately. Keep deliberate differences, including blues melody over dominant harmony. A stationary cycle with follow set to NONE keeps its tonal centre unless the score explicitly changes it. A pitched sound beginning with `PATCH:` selects a factory preset directly and bypasses the automatic instrument substitutions.

Rebuild with `node tools/genres.js`, then refresh the table with `node tools/genre-review.js > docs/GENRES.tsv`. The focused checks are `node tests/genres.test.mjs`, `node tests/genre-review.test.mjs` and `node tests/grand.test.mjs`.

## Priorities for the next pass

1. **Time**. Of 516 entries, 506 use 4/4, six use 3/4 and four use 12/8. Separate the length of a cycle from beat grouping and accent. Support compound duple time, additive meters and unmetered phrases across the engine, editor and lesson counter.
2. **Pitch practice**. Connect the existing tuning controls to a genre's examples. Distinguish an instrument's tuning, the available pitches, and how a player approaches or leaves a pitch. Allow multiple examples within each tradition.
3. **Ensembles**. Model solo, drone, response and interlocking roles explicitly. A tanpura sample playing a generic bass part still behaves like a bassist. Prioritize mridangam, pakhawaj, guqin and pipa. The current substitutes are identified in the table.
4. **Form**. The six starting plans still dominate. A piano sound cannot turn a repeated song section into a sonata. Evaluate thematic returns, key relationships and independent voices. Serial, Fugue and Isorhythm need technique-specific validation.
5. **History**. Separate dates of works, recordings, regional scenes and editorial reference points. Preserve stable IDs while giving truncated names, numbered duplicates and broad community labels distinct sourced display names. Have practitioners review the examples before presenting them as representative.
