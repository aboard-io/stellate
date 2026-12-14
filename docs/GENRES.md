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
- **Hiplife** now names the Finger Bass the player actually hears. Try isolating the guitar and programmed drums, then listen to the vocal rhythm. For context see [research on Ghanaian hiplife](https://jlupub.ub.uni-giessen.de/server/api/core/bitstreams/d2bf0234-9ffb-4df2-8092-8e2cb62a06ba/content#page=2).

## Dance scores

Search **repertoire** in Compose. **Play** opens the score as editable scenes. Change a note in a repeated scene to hear the edit on every return. **Another take** changes the tempo, touch and room. The written pitches and entrances stay fixed. Each score also has a listening lesson in the Genres studio. Dates and cities on these entries identify print editions.

| Dance | What to listen for | Edition and encoding |
|---|---|---|
| Mazurka · D minor · 3/4 | In Tchaikovsky's opening, hear the left hand leave beat two empty and land on three. Follow the bass as it climbs. | [Children's Album, Op. 39 No. 10, Jurgenson, 1878, pp. 15–16](https://s9.imslp.org/files/imglnks/usimg/5/5a/IMSLP1052567-PMLP19418-ChildrensAlbum_F.pdf#page=21) · [PDMX 181597, CC0 MusicXML via Piano Soloist](https://pianosoloist.app/songs/tchaikovsky-childrens-album-no10-mazurka) |
| Polonaise · G minor · 3/4 | The dotted entrance pulls toward beat two. The second strain is three times as long as the first. | [Notebook for Anna Magdalena Bach, BWV Anh. 119, 1894, p. 30](https://s9.imslp.org/files/imglnks/usimg/9/97/IMSLP02320-Bach-AnnaMagdalena1725.pdf#page=25) · [Mutopia 1016, public-domain MIDI](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1016) |
| Musette · D major · 2/4 | Listen to the change of drone under the top line. Try muting operator B to remove the higher register. | [Same notebook, BWV Anh. 126, p. 35](https://s9.imslp.org/files/imglnks/usimg/9/97/IMSLP02320-Bach-AnnaMagdalena1725.pdf#page=30) · [Mutopia 79, public-domain MIDI](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=79) |
| Slip Jig · C major · 9/8 | Tap three groups of three. Compare the dotted first group with the even notes that follow. | A. Gunn, Teetotal, [Ryan's Mammoth Collection, 1883, p. 136](https://s9.imslp.org/files/imglnks/usimg/a/a6/IMSLP893209-PMLP1405808-ryans-mammoth-collection.pdf#page=136). Transcribed from print with AABB repeats for playback. |

### Import a score

Use a machine-readable edition with clear reuse terms. Prefer MusicXML for written articulation and staff assignments. Verify the key, opening, repeat order and measure count against the edition. For example, the Mazurka file has a stale “Morning Prayer” title inside, but contains the 52 bars of the Mazurka. SPL supplies the displayed title, dynamics, instrument, sections, repeat order and listening cues.

From the project root, run the following with a local source. The optional importer uses music21 through uv. The app and normal catalogue build need neither.

```sh
uv run tools/import_study.py mazurka.mxl --update ui/spl/repertoire/mazurka.spl
node tools/genres.js
node tests/repertoire.test.mjs
```

Without `--update` the importer prints the bars. Each row is one measure, with events in the order `[start, MIDI pitch, length, staff, optional accent]`. Time is in sixteenths. Ties are joined, staccato shortens gates and fractional onsets use the note offset. Gates round to whole steps. The importer expects a single meter and complete measures. Check pickup bars, ornaments and repeats by ear. A repeat written out in the input should only play once in SPL. The score adaptations use an editorial performance and omit some details of the print.

## Concert Grand

The test measures isolated strikes through the shipped WASM engine at 48 kHz with sends off. It measures the first 200 ms of the left channel and a second window from 1.0 to 1.2 seconds. The four velocities are 32, 64, 96 and 127.

| Key | Old grand attack span | Concert Grand attack span | Concert Grand decay at velocity 127 |
|---|---:|---:|---:|
| A0 | 6.3 dB | 11.3 dB | 6.0 dB |
| C2 | 6.6 dB | 11.7 dB | 9.8 dB |
| C4 | 6.3 dB | 11.3 dB | 14.7 dB |
| C6 | 6.3 dB | 11.1 dB | 41.8 dB |
| C8 | 6.3 dB | 11.3 dB | 50.2 dB |

In **Sound**, **Board** controls four short coupled delay paths. **Strings** controls 88 tuned resonators. Held keys and the undamped treble respond to the sum of the voices. MIDI sustain opens all dampers. The body feeds the desk, where send C adds the room on the dance scores. Compare the opening of Mazurka with both controls at zero, then Board at 32 and Strings at 38, then add send C at 24.

The model shares a body within one track. Separate tracks each have their own body. Each key has one resonant mode. This approximates sympathetic vibration and leaves string partials, multiple strings per key and a measured soundboard response for future work. For background on physical piano models see [Balázs Bank's thesis](https://home.mit.bme.hu/~bank/thesis/thesabs.html).

## Hear the mix change

Start in **Compose** with seed **7**. In the pattern editor, switch the named lane off for one pass, then back on. The notes will stay the same.

| Genre | Where to listen | What moves |
|---|---|---|
| Acid House | Bass during Build | Resonance rises with the cutoff. The high-pass sweep spans both patterns, even in the third slot. The other Acid Box has a separate Diode Clip mix. |
| Electro Body | Soft Pad | The sweep controls the filter after the vocoder and crusher. Moving a device to the front used to leave both filter lanes pointing at the wrong slot. |
| Dub | Melodica | The send to Tape Echo jumps at the end of the phrase. Feedback rises with it. Only the lead controls feedback because the engine adds moves from different tracks. |
| Ambient | FM Pad | The swell controls Cloud, tape delay and hall sends. |
| Synthpop | Drum pads | The kick has a transient shaper. The snare has its own noise gate. |
| Piano Sonata | All three piano parts | The parts share a hall. The two spare effects slots are off. |

The [effects table](GENRE-EFFECTS.tsv) follows the scenes in the arrangement, counts an insert with dry mix when a lane turns it up and reports pad processors separately. It includes active modulation destinations, sends with a source and a return, and DSP cost before Smart Mix. A blank bus means no route was counted. These are routing checks. They cannot tell whether a listener hears a delay tail in a dense mix.

Across the 516 entries at seed 7, track chains use 23 of 58 available insert types, up from 15. In all, 48 entries have processors on played drum pads, including 23 with a noise gate. There are 89 entries with delay-send automation, 16 with feedback, 14 with reverb-send automation, 69 with cutoff and 22 with resonance. Some overlap. Eleven have no pattern automation. Re-run with `node tools/genre-effects.js 7 > docs/GENRE-EFFECTS.tsv`. Add a quoted genre name after the seed for a single entry.

**In SPL**, `motion_insert(2, "CLOUD", 8, 24)` on [Ambient](../ui/spl/genres/ambient.spl) sets the middle part's insert mix to 8% and lets it reach 24%. Members 0–3 are drums, bass, middle and lead. The insert follows the part's cutoff sweep where present, otherwise its level curve. Reverse the percentages to pull the effect back as the part rises. Use `"OFF"` to clear it. Each member can request one built-in processor with its default parameters. The request needs a free slot and DSP headroom. A part without either curve keeps the first mix value.

Mix In follows matching insert types and modes. It disables curves for missing or incompatible targets and retains their values. Check the assignment before re-enabling the lane. The [routing tests](../tests/genre-effects.test.mjs) exercise full chains, layers and rollback. The [signal test](../tests/genre-signal.test.mjs) compares isolated key strikes through the shipped engine with one lane switched on and off.

## What changes with the seed

**Another** compares matching bars of the previous build with the new one. It matches by section role, occurrence and offset. A longer introduction will not make the verse look different. The [seed table](GENRE-SEEDS.tsv) compares all 28 pairs of seeds 1, 2, 7, 8, 87, 88, 9998 and 9999 for each entry. Regenerate it with `node tools/genre-seeds.js > docs/GENRE-SEEDS.tsv`.

The comparison expands SUB patterns and follows the chord track. It measures written events before playback probability, effects and human timing. Drums compare hit positions and pads. Rhythm compares attack positions across the three pitched parts. Bass and lead count attack positions separately. Shape measures the top attack at each position relative to the first pitch in the bar. It needs two attacks in each bar. Harmony compares planned roots, split changes and chord tones. Texture compares which parts play. A blank means there was nothing to compare.

- 406 entries keep the same lead attacks and 175 keep the same relative shape in comparable bars. **166 keep both even as the form changes.** 317 keep the same harmonic plan. Repetition can be the point. Check what varies around a fixed line before changing it.
- 93 entries share a resolved lead theme with another entry. No factory script currently uses the optional variation, custom section or rules-code fields. The default selection of lead patterns is doing much of the work. Review the transformations available to each tradition before adding more random choices.
- Only 226 entries have specific idiom checks. Five raised questions. Jubilee Qt and Spirituals missed the passing diminished check at 9999. Nationalism missed the V–I check at 88. Rocksteady and Ska missed the one-drop check at 9998 and 9999. Review whether those expectations fit the individual entries.
- At seed 7, Piano Sonata uses verse, bridge, chorus, solo and outro. Fugue has no later exact match in another part for the opening five intervals. Serial reaches six distinct pitch classes before repetition at best. Isorhythm has no exact repeating bass pitch or spacing cycle in this test. These probes can miss tonal answers, ornamented returns and cycles split across voices.

## A score you can roll

In **Compose → Waltz**, turn on **1793 Dice Game**. Roll seed 7, choose **Keep A**, then **Another**. A plays twice with different endings. B changes. Try keeping B instead. Turn the game off to return to the regular 3/4 band.

The [score data](../ui/scores/waltz-1793.json) adapts the public-domain [Simrock print of Musikalisches Würfelspiel, Bonn, 1793](https://s9.imslp.org/files/imglnks/usimg/b/bc/IMSLP20432-PMLP47543-mozart_-_dice_waltz.pdf), pp. 2–6, attributed to Mozart. The attribution is uncertain. The table selects from 176 measures by the sum of two dice, with eleven alternative endings for A. The [Humdrum encoding by Craig Stuart Sapp, Daniel Shanahan and Mauricio Rodriguez](https://github.com/craigsapp/Musikalisches-Wuerfelspiel) aided transcription. Measures 123 and 127 follow the print. The playback adaptation uses pitch and duration, omits trills, fixes the velocity per hand and plays 24 bars of 3/8 on Concert Grand at 80 BPM. The rolls for A and B have independent seeds. The SPL declaration is `dice_score("waltz-1793")`.

## How to edit a genre

Edit its file under `ui/spl/genres`. The second argument of `genre` selects a template. Use `tradition` for browsing. The two pitch fields of `key` specify the harmonic mode and melodic collection separately. Keep deliberate differences, including blues melody over dominant harmony. A stationary cycle with follow set to NONE keeps its tonal centre unless the score explicitly changes it. A pitched sound beginning with `PATCH:` selects a factory preset directly and bypasses the automatic instrument substitutions.

Rebuild with `node tools/genres.js`, then refresh the table with `node tools/genre-review.js > docs/GENRES.tsv`. The focused checks are `node tests/genres.test.mjs`, `node tests/genre-review.test.mjs` and `node tests/grand.test.mjs`.

## What to try in Compose

Search for **7/8** and open **Bulgarian**. Count two short groups and a longer one. Compare **Jig** in 6/8 with **Waltz** in 3/4. Both span twelve sixteenths. The Jig grid groups them as six and six. Waltz groups them as four, four and four. Other examples changed to 6/8 for [Barcarolle](https://web.library.yale.edu/printpdf/book/export/html/3248#page=1) and 2/4 for [Polka](https://www.libraryofdance.org/dances/the-polka/). The Bulgarian example uses one possible grouping. [Kirilov on Bulgarian meter](https://journal.iftawm.org/wp-content/uploads/2022/02/Kirilov_AAWM_Vol_9_1.pdf#page=3) gives context for why a single setting cannot describe a whole repertoire.

Try **Khyal** with just the low part and the lead. Listen for the low pitch staying put. Try **Sea Shanty** or **Mbube** with just keys and lead. Each takes alternate bars. **Gamelan** divides existing attacks between alternating eighth-note positions. These are simple exercises in how two parts share time. The machine still uses a generic four-chair ensemble.

In **Genre Design → Rules**, change Tuning or Ensemble. The SPL equivalents are `temperament` and `practice`. Four examples carry tuning presets. Dastgah uses Shur, Tasnif uses Homayun, Organum uses Pythagorean and Pavane uses meantone. They apply to the whole song. They represent editorial choices for these examples. Seventeen entries use explicit ensemble or timing rules. FLEXIBLE shifts onsets slightly around a fixed pulse. It cannot convey a truly unmetered performance.

The editor offers twelve form plans. A personal genre keeps the form its author chose. Classical entries no longer inherit a rondo merely from their production tag. The SPL compiler preserves custom sections, variation rules, notes and tags. Compose finds meter, practice, tuning and aliases such as “string quartet” while keeping the old IDs for saved projects.

## Remaining limits

- **Time.** 503 entries use 4/4, six use 3/4, three use 12/8, two use 6/8, one uses 2/4 and one uses 7/8. Also available in the editor are 3/8, 5/4, 5/8 and 9/8. Arrange still counts 16-step blocks. The engine rounds a section up to complete groups of bars that fit those blocks. Eight bars of 7/8 occupy seven blocks. A request for four bars of 7/8 therefore becomes eight. Independent cycle lengths, other groupings and unmetered phrases remain open.
- **Pitch and players.** Distinguish the tuning of each instrument from the way a player approaches or leaves a pitch. The existing ORN variation adds neighbors. Approach, emphasis and phrase direction need repertoire-specific review. Prioritize mridangam, pakhawaj, guqin and pipa. Check the instrument proxies in the table.
- **Form.** The resolved plans still include 234 SONG and 129 ARC entries. The form column reports the plan before any script changes. For Piano Sonata, compare the material and key at each return. For Fugue, track subject entries and voice independence. Serial and Isorhythm need separate tests of order and recurrence.
- **History.** The year and source columns report the map's reference points. They cannot establish when a tradition began. Distinguish works, recordings, regional scenes and editorial estimates. Review numbered duplicates, truncated names and broad community labels with practitioners.

## Missing repertoire

Compose has 516 band genres and four score studies. The historical game is an option within Waltz. These research priorities concern the band genres.

| Candidate | What to check before adding it |
|---|---|
| [Mazurka](https://tile.loc.gov/storage-services/public/music/musihas-100003699/musihas-100003699.pdf#page=2), polonaise | Compare more examples before generalizing from either of the two keyboard studies. |
| [Candombe](https://ich.unesco.org/en/RL/candombe-and-its-socio-cultural-space-a-community-practice-00182) | Make space for separate drum roles. Identify the community and performance context in Montevideo. |
| [Azerbaijani mugham](https://ich.unesco.org/en/RL/azerbaijani-mugham-00039?RL=00039) | Document the particular mode, performers, instrumental roles and progression through sections. Test flexible time before presenting it as a lesson. |
| Bebop and hard bop | Compare material, harmonic rhythm and the roles of players across the head and solos with the generic Jazz entry. |
| Jungle and dub techno | Compare break editing and changes in the sound over successive repeats with Drum+Bass, Dub and Techno. |
| Chaconne and passacaglia | Trace what repeats and what varies in a particular score. Treat them as forms that can cut across instrument groups. |
| Gnawa and son jarocho | Identify a specific repertoire, ensemble and setting before choosing a template. |

Keep instruments and practices searchable in their own right. For example, [UNESCO's account of mbira/sansi](https://ich.unesco.org/en/RL/art-of-crafting-and-playing-mbirasanza-01541) covers crafting and playing across communities. A patch name alone would be a poor catalogue category.
