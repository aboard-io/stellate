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

## What to try in Compose

Search for **7/8** and open **Bulgarian**. Count two short groups and a longer one. Compare **Jig** in 6/8 with **Waltz** in 3/4. Both span twelve sixteenths. The Jig grid groups them as six and six. Waltz groups them as four, four and four. Other examples changed to 6/8 for [Barcarolle](https://web.library.yale.edu/printpdf/book/export/html/3248#page=1) and 2/4 for [Polka](https://www.libraryofdance.org/dances/the-polka/). The Bulgarian example uses one possible grouping. [Kirilov on Bulgarian meter](https://journal.iftawm.org/wp-content/uploads/2022/02/Kirilov_AAWM_Vol_9_1.pdf#page=3) gives context for why a single setting cannot describe a whole repertoire.

Try **Khyal** with just the low part and the lead. Listen for the low pitch staying put. Try **Sea Shanty** or **Mbube** with just keys and lead. Each takes alternate bars. **Gamelan** divides existing attacks between alternating eighth-note positions. These are simple exercises in how two parts share time. The machine still uses a generic four-chair ensemble.

In **Genre Design → Rules**, change Tuning or Ensemble. The SPL equivalents are `temperament` and `practice`. Four examples carry tuning presets. Dastgah uses Shur, Tasnif uses Homayun, Organum uses Pythagorean and Pavane uses meantone. They apply to the whole song. They represent editorial choices for these examples. Seventeen entries use explicit ensemble or timing rules. FLEXIBLE shifts onsets slightly around a fixed pulse. It cannot convey a truly unmetered performance.

The editor offers twelve form plans. A personal genre keeps the form its author chose. Classical entries no longer inherit a rondo merely from their production tag. The SPL compiler preserves custom sections, variation rules, notes and tags. Compose finds meter, practice, tuning and aliases such as “string quartet” while keeping the old IDs for saved projects.

## Remaining limits

- **Time.** 503 entries use 4/4, six use 3/4, three use 12/8, two use 6/8, one uses 2/4 and one uses 7/8. Also available in the editor are 5/4, 5/8 and 9/8. Arrange still counts 16-step blocks. The engine rounds a section up to complete groups of bars that fit those blocks. Eight bars of 7/8 occupy seven blocks. A request for four bars of 7/8 therefore becomes eight. Independent cycle lengths, other groupings and unmetered phrases remain open.
- **Pitch and players.** Distinguish the tuning of each instrument from the way a player approaches or leaves a pitch. The existing ORN variation adds neighbors. Approach, emphasis and phrase direction need repertoire-specific review. Prioritize mridangam, pakhawaj, guqin and pipa. Check the instrument proxies in the table.
- **Form.** The resolved plans still include 234 SONG and 129 ARC entries. The form column reports the plan before any script changes. For Piano Sonata, compare the material and key at each return. For Fugue, track subject entries and voice independence. Serial and Isorhythm need separate tests of order and recurrence.
- **History.** The year and source columns report the map's reference points. They cannot establish when a tradition began. Distinguish works, recordings, regional scenes and editorial estimates. Review numbered duplicates, truncated names and broad community labels with practitioners.

## Missing repertoire

These are gaps in the 516 named entries. They are research priorities. No new songs or entries were added in this pass.

| Candidate | What to check before adding it |
|---|---|
| [Mazurka](https://tile.loc.gov/storage-services/public/music/musihas-100003699/musihas-100003699.pdf#page=2), polonaise | Compare accent placement and phrasing with the current Waltz and Minuet. Use dated editions and identify the particular dance or concert example. |
| [Candombe](https://ich.unesco.org/en/RL/candombe-and-its-socio-cultural-space-a-community-practice-00182) | Make space for separate drum roles. Identify the community and performance context in Montevideo. |
| [Azerbaijani mugham](https://ich.unesco.org/en/RL/azerbaijani-mugham-00039?RL=00039) | Document the particular mode, performers, instrumental roles and progression through sections. Test flexible time before presenting it as a lesson. |
| Bebop and hard bop | Compare material, harmonic rhythm and the roles of players across the head and solos with the generic Jazz entry. |
| Jungle and dub techno | Compare break editing and changes in the sound over successive repeats with Drum+Bass, Dub and Techno. |
| Chaconne and passacaglia | Trace what repeats and what varies in a particular score. Treat them as forms that can cut across instrument groups. |
| Gnawa and son jarocho | Identify a specific repertoire, ensemble and setting before choosing a template. |

Keep instruments and practices searchable in their own right. For example, [UNESCO's account of mbira/sansi](https://ich.unesco.org/en/RL/art-of-crafting-and-playing-mbirasanza-01541) covers crafting and playing across communities. A patch name alone would be a poor catalogue category.
