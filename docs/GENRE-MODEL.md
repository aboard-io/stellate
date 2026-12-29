# The genre model

What a genre holds, how unlike the genres come out, what was changed in December 2026 and what is still weak. How to write one is in [GENRES.md](GENRES.md).

Every figure below is counted from the notes, the tempo and the settings of songs the composer made. None of them says whether a song is good. What a listener made of 132 of them, and a first model of a good song, is in [GOOD-SONG.md](GOOD-SONG.md).

## What it was

516 genres stood in `ui/genres.json`, made from scripts in an older set of words. Measured on that data:

- **What was heard was not what the record said.** The composer laid more over each genre from its name and its style: a colour in 429 genres, a swing in 198, a form in 70, other themes in 27, other changes in 26. A change to a genre's file could be covered over by a rule elsewhere.
- **Few differences between families were data.** No genre used a tempo range, named progressions, named lines, its own sections or a rule about what must happen. The idioms were in lists inside the composer, by name, so a genre you made did not carry them.
- **87 pairs or groups of genres came from the same template** with small changes.
- **503 of 516 were in 4/4.** Two had accents.
- **Eight chant rites shared one writer** that did not read their lines.

What mattered to the sound, in the order that it separated songs: the instruments, the changes, the bass line, the drum pattern. Swing and the mix separated least.

## How it was measured

`node tools/genre_distinct.mjs` makes four songs in every genre (seeds 1, 7, 88 and 301) and takes a fingerprint of each: where the drums fall, tempo, swing, changes, bass, tune, how full it is, form, sounds and mix. The distance between two genres is 0 when all ten are the same and about 1 when nothing is shared. Each genre's nearest neighbour is the figure to watch.

| | Before | Genres reworked | Longer grooves, more changes | Generators, metres, more players |
| --- | --- | --- | --- | --- |
| Nearest neighbour, median | .280 | .293 | .281 | .266 |
| Nearest neighbour, mean | .274 | .296 | .285 | .272 |
| Nearest neighbour, lowest | .007 | .114 | .114 | .114 |
| Genres closer than .10 to another | 21 | 0 | 0 | 0 |
| Genres closer than .15 to another | 33 | 4 | 4 | 6 |
| How far a genre's own songs are apart | .03 | .043 | .059 | .133 |
| Different tempos | 71 | 91 | 91 | 91 |
| Different forms | 33 | 47 | 47 | 47 |
| Different sets of instruments | 370 | 381 | 382 | 383 |

The last step was for how far a genre's own songs are apart. Two songs in one genre used to share a tune and a bass line. Now each seed has its own, and a genre's songs are more than four times as far apart as they were at the start.

Genres are a little nearer each other than before, because one genre's songs now cover more ground and related genres share styles of tune. The gain between genres is at the bottom: those that were nearly another genre are their own.

### The closest pairs

| Before | | Now | |
| --- | --- | --- | --- |
| Sticheron, Chazzanut | .007 | Gregorian, Antiphon | .114 |
| Gregorian, Sequence | .012 | Field Holler, Hohle Fels | .137 |
| Organum, Winchester | .013 | NWOBHM, Power Metal | .144 |
| Hohle Fels, Jiahu | .013 | Country, Neotrad Country | .162 |
| Lyre of Ur, Hurrian Cult | .013 | Power Metal, Symphonic Metal | .163 |
| Abbasid, Qiyan Court | .013 | Classical, Variations | .165 |
| Taqsim, Ottoman | .014 | Symphony, String Quartet | .165 |
| Gregorian, Antiphon | .020 | Opera Seria, Bel Canto | .167 |

Some of these ought to be near. An antiphon is Gregorian chant. Field Holler and a flute from 33,000 BC are near only because both are one line with no metre, and that is a limit of the measure and of the model.

### Results that made no sense

Found by reading the songs, and put right:

- Tempo and metre: UK garage at 150, a jig whose quarter note went at 116, flamenco's twelve counts at 150, and pizzica and Hardanger fiddle tunes in 4/4.
- Swing near a triplet in dance-pop, jangle pop, trot, palm-wine and marches.
- Players out of their time or place: an FM bass in disco, in soul of 1959 and in gospel of 1932; an acid bass under all techno; a synth lead in funk; a string drone under the oldest flute; a steel guitar in a jig of 1600; a tuba in an orchestra of 1750; a piano and a drum kit in a ballad of 1666; an organ under a field holler; a drum kit in tango; a gong as the bass of Peking opera.
- Verses of sea shanties and nursery songs that stayed on one chord.

Left as they were: the concerto of 1725 has a grand piano for its soloist, because a score in the repertoire needs it.

## What it is now

A genre is one small SPL program in [ui/spl/genres](../ui/spl/genres). Its lines, chords, sounds, colour and form are what is played. One thing still comes from its style and not from the script: how the drummer fills, ends and accents. Nothing is chosen by a genre's name.

- **It starts from another** (`from`) and says only what differs. `none` takes something away.
- **Ranges and weights.** `tempo: [119, 127]`, two or three sounds with how often each is chosen, several progressions or lines. The seed chooses.
- **Rules in plain words.** `always` and `never` say which steps a drum must or may not play. `form.must` names sections every song has.
- **Blending.** `blend: {SAMBA: 30}` mixes one genre into another, field by field.
- **Longer grooves.** A drum pattern and a line can go round over four bars. 197 genres have a groove of two bars or more and 303 a bass line of two or more. The tabla in Khyal has the bar where the low drum drops out, and the gamelan's gong comes once in four bars.
- **Fuller changes.** A chord can say its kind, and a bar can hold two. 446 genres now have more than one set of changes, 62 stay on one chord because that is right for them, and 8 have one set.
- **No fill where none belongs.** Hand drums, court music and electronic dance music no longer get a snare or tom fill every fourth bar. `steady` does the same for any genre.
- **Generators** write the tune, the bass, the chords, the drummer's part and a rapper's words. A genre names a style and says only what it does differently.
- **Up to six more players** beside the four.
- **Metres as they are counted**, such as `"2+2+2+3/8"`.
- **Dials** say how it is played. They are described below.
- **Returns** say what each player does when a part comes back: [How a part comes back](GENRES.md#how-a-part-comes-back). What was heard of them is in [GOOD-SONG.md](GOOD-SONG.md#stage-two-steps-1-to-4-and-6).

One table of fields, in [genre-spl.js](../ui/genre-spl.js), says how each is written, read, checked, offered as you type and compared with the parent. The Studio's genre page, the source browser, the REPL and the tools all use it. `node tools/genres.js` runs the scripts and writes `ui/genres.json`; `--check` fails if the two differ. The move changed no song at three seeds in 463 genres. 48 changed on purpose, where the swing now comes from the script, and 5 went back to one chord.

About 190 genres were then reworked, the most used first. Later, 440 had their groove, bass line or changes written again. Those patterns are general knowledge and not from a source.

Seven names that told nothing apart were changed: GOTHIC ROC 2 is OCCULT ROCK, LAUTARI 2 is HORA, R&B 2 is CLUB R&B, PSYCH SOUL 2 is HEAVY SOUL, NEW JACK 2 is SLOW JAM, MUSIC-HALL is MUSICHALLPOP and SPY is SPY THEME. No genre was retired, because no two were close enough to be the same.

### The generators

Each is a model of its own in [ui/generators](../ui/generators), and all have the same shape: styles by name, a table of parameters, and one function that makes the music. One can be made better without touching the others or a genre.

| In a genre | Writes | Styles | Genres that use it |
| --- | --- | --- | --- |
| `melody` | The tune: its rhythm, contour, phrases, answers and solo | 143 | 508 |
| `bassline` | The bass | 88 | 499 |
| `comping` | How the chords are struck | 88 | 503 |
| `beat` | What the drummer does with the groove: ghosts, fills, a change in the chorus | 22 | 428 |
| `flow` | The rhythm of a rapper's words | 11 | 24 |

The styles are scripts, a file to a generator, in [ui/spl/styles](../ui/spl/styles). After you change one, run `node tools/content.mjs` ([Content in SPL](SPL-CONTENT.md)).

`melody: {style: "tarab", notes: [4, 9]}` is a whole description of a tune. A new seed gives a new one. The genres that do not use a generator, chants among them, have a writer of their own or keep lines written by hand.

There is no generator for harmony. A genre's sets of changes already differ with the seed.

### The other players

`percussion`, `drone`, `rhythm`, `texture`, `counter` and `voice` can join the four. Each hears what the four wrote: a `voice` that `answers` sings in the lead's rests, and a `counter` moves while the tune holds. 212 genres call in one or more, and most songs now have four to six tracks. A child does not inherit them.

Their levels were measured. Each was played alone for 18 seconds of one song and compared with the four together, and its level was set to sit under them: percussion 11 dB below, drone 13, rhythm 9, texture 12, counter and voice 7. A player who comes in later than that was left as it was. That is a rule for all and not a mix made by ear.

`level` is now in half decibels for every player, as the page always said. Before, it was a straight line and a step meant less the louder a player was.

### Metres

479 genres are in 4/4. The rest are in 3/4, 6/8, 12/8, 2/4, 5/4, 5/8, 7/8, 9/8 or a metre of uneven groups: 2+2+2+3 in Rebetiko and Anadolu Rock, 3+2+2+3 in Ottoman and 3+2+2 in Afghan Pop. Iranian Pop went to 6/8 and Estampie to 3/4. The language also has 2+2+3+2+2, which no genre uses yet.

### Editing

The genre page (`#/open/genre/minuet`) has the script on one side and pictures of it on the other: dials, a drum grid with chances, the swing as a curve, the changes on a circle, the sections and their energy, the band, and a map of genres by likeness where two can be mixed. A picture writes to the script and the script draws the pictures. A change was in the playing song in about a tenth of a second in the test. The page shows the tune, bass and chords a generator wrote and has its style and parameters beside them. The compose and motif pages show the genre's dials on their first step, for that song only. In the REPL, `genre minuet` picks one, and `genre dials.trills 60` changes it.

### Dials

A genre has five to nine dials, of 62 in [genre-dials.js](../ui/genre-dials.js). The minuet has trills, turns, hands (the tune passes to the low part), lilt, rubato, echoes and touch. Techno has layers, dropouts, a cross rhythm and dirt. Each genre's set was chosen for it.

A dial is meant to be predictable, and that is tested:

- It does one thing. The rest of the song, for the same seed, stays.
- At rest (0, or 50 for those that go both ways) it changes nothing.
- More is what there was and more. A dial at 60 keeps every trill it had at 40. The places are put in an order once and a dial takes the first so many.
- The same place in a section that comes back is played the same way.
- Notes stay in the player's range and in the scale. A bend is the one exception.
- `always` and `never` win over a dial.

`node tools/genre_dials.mjs` turns every dial of every genre through its range and measures the distance from rest. All 3,300 pairs of genre and dial pass at one seed. A unit test does one genre for each dial at another seed.

The settings each genre comes with are my judgment, for the most part general knowledge about how the music is played, and not taken from a source. A dial cannot help a player who is silent, so some are of no use where a genre has no drummer; the page still offers them.

## What is still weak

- **Metre.** 450 of 540 genres are in 4/4, where many traditions have cycles of their own. A section may change the metre (19 genres do), and nine have no beat at all, but a beat cannot begin inside a song that has none. Khyal is still in 4/4, though one of its usual cycles has twelve beats.
- **Free time.** Rubato bends the tempo of the whole band. No player is free of the others.
- **Pitch.** An ornament is made of scale notes and half steps. Meend, gamaka and quarter tones are only hinted at by slides.
- **Players.** Ten at most, one to a line. Aka polyphony, a gamelan or a choir in many parts is only suggested. The added players hear only the dials for time and loudness.
- **Stand-ins.** Many folk and court instruments are played by a near relation.
- **Forms.** 229 genres use the song plan and 121 the arc.
- **Tunes.** They differ, stay in key and keep a shape. Whether they are good tunes is a question for [GOOD-SONG.md](GOOD-SONG.md). The styles are general knowledge for the most part.
- **Levels** come from one song of each genre and one rule.
- **The machine's own GENRE DESIGN page** does not show dials and does not see genres written in the Studio. A profile made on the ENERGY page still opens in the older window.
- **Drum steps** come mostly from general knowledge. Scholars seldom print a grid.

## Sources

Used to rework the genres. No text, recording or transcription was copied.

**Read** means the page was read, often through a tool that summarises. **Extract** means that only a search result was seen, which is weaker. Everything else in the genres is general knowledge. These were looked for and not reached, and are not relied on: Butler and Snoman on dance music, Veal on dub, Danielsen on funk, Grove, Hiley on chant, Touma, West, Hagel, Farhat, Sawa and Racy.

Extracts seen later, for Aka polyphony, varnam, funk carioca, dembow and Peking opera:

- Fürniss and Arom on Aka polyphony, [HAL](https://halshs.archives-ouvertes.fr/halshs-03413637v1); Wikipedia, "Pygmy music". Extract.
- Wikipedia, [Varnam](https://en.wikipedia.org/wiki/Varnam); NIOS Carnatic music course, KCM-6. Extract.
- Wikipedia, [Funk carioca](https://en.wikipedia.org/wiki/Funk_carioca); SIMPOM paper 5598, UNIRIO. Extract.
- Berklee, "Dembow Explained"; Wikipedia, [Dembow beat](https://en.wikipedia.org/wiki/Dembow_beat). Extract.
- Open Washington, World Music, on Peking opera; ISMIR 2017, paper 119. Extract. Nothing was found on qinqiang.

Extracts seen for the uneven metres and for a check of some grooves and bass lines:

- Wikipedia, [Zeibekiko](https://en.wikipedia.org/wiki/Zeibekiko) and [Aksak](https://en.wikipedia.org/wiki/Aksak), for nine as 2+2+2+3. A slow zeibekiko is also counted 4+5. Extract.
- Wikipedia, Saz semai; AMAR Foundation, on samai thaqil, for ten as 3+2+2+3. Extract.
- Wikipedia, Estampie, for triple metre. Extract.
- Wikipedia, Anatolian rock, which says the metres are aksak. The grouping here came from a production guide. Extract.
- Wikipedia, Iranian pop music; Melodigging, for 6/8. Weak. Extract.
- Afghan mogholi is in seven. No source was found for 3+2+2, which is a guess.
- [The bass tumbao](https://scalar.usc.edu/works/music-in-global-america/the-bass-tumbao-1), Music in Global America, for salsa's bass, which was already so. The same search gave the danzón its cinquillo over two bars and a bass in half notes. Extract.
- Wikipedia, [Kroncong](https://en.wikipedia.org/wiki/Kroncong), for the interlocking cak and cuk. Extract.
- Audio.com, [What is amapiano](https://audio.com/blog/what-is-amapiano), for one log drum rhythm. Extract.
- On benga and makossa, only that the bass is a soloist. No pattern was found. Benga's bass is now of the same style as soukous, a related music. Extract.
- Nothing was found on dangdut's drum, or on a gqom kick pattern step by step.

### Popular and dance music

- Butler, Mark. 2001. "Turning the Beat Around: Reinterpretation, Metrical Dissonance, and Asymmetry in Electronic Dance Music." Music Theory Online 7.6. <https://www.mtosmt.org/issues/mto.01.7.6/mto.01.7.6.butler_essay.html> Read.
- Ainsworth, Patrick. 2025. Article on microtiming in fourteen early funk grooves (full title not captured). Zeitschrift der Gesellschaft für Musiktheorie. <https://www.gmth.de/zeitschrift/artikel/1224.aspx> Read.
- de Clercq, Trevor, and David Temperley. 2011. "A Corpus Analysis of Rock Harmony." Popular Music, Cambridge University Press. <https://rockcorpus.midside.com/2011_paper/declercq_temperley_2011.pdf> Read.
- Smith, Jeremy W. 2021. "The Functions of Continuous Processes in Contemporary Electronic Dance Music." Music Theory Online 27.2. <https://mtosmt.org/issues/mto.21.27.2/mto.21.27.2.smith.pdf> Read.
- Easley, David B. 2015. "Riff Schemes, Form, and the Genre of Early American Hardcore Punk (1978-83)." Music Theory Online 21.1. <https://mtosmt.org/issues/mto.15.21.1/mto.15.21.1.easley.html> Read.
- Pearson, David. 2019. "Extreme Hardcore Punk and the Analytical Challenges of Rhythm, Riffs, and Timbre in Punk Music." Music Theory Online 25.1. <https://www.mtosmt.org/issues/mto.19.25.1/mto.19.25.1.pearson.html> Read.
- Garza, Jose. 2021. "Transcending Time (Feels): Riff Types, Timekeeping Cymbals, and Time Feels in Contemporary Metal Music." Music Theory Online 27.1. <https://mtosmt.org/issues/mto.21.27.1/mto.21.27.1.garza.html> Read.
- Bougaïeff, N. 2026. "Pivot Mixing: Tempo Modulation in Electronic Dance Music." Popular Music 45(1), 16-37. <https://www.cambridge.org/core/product/0B4FE501A63DF7B5D6B5D01167795990/core-reader> Read.
- Eaby-Lomas, Dion Malcolm. 2025. "'Amapiano to the World': A Movement in Afrodiasporic Space." Athens Journal of Humanities & Arts 12(2), 147-170. <https://www.athensjournals.gr/humanities/2025-12-2-2-Eaby-Lomas.pdf> Read.
- Dekovich, Michael. 2022. Formal Dialectic in Heavy Metal Music. PhD dissertation, University of Oregon. <https://scholarsbank.uoregon.edu//bitstreams/d90dde9b-8445-4f80-b0c4-ab8a8f63ad51/download> Read.
- Marshall, Wayne (site wayneandwax). Undated. "Feel It In The One-Drop: A Roots Riddims Tutorial.". <https://www.wayneandwax.com/org/lessons/roots-riddim-tutorial.html> Read.
- Hein, Ethan. 2025. "Amen Break Listening Guide.". <https://www.ethanhein.com/wp/2025/amen-break-listening-guide/> Read.
- Hein, Ethan. Undated. "Groove Harmony.". <https://ethanhein.substack.com/p/groove-harmony> Read.
- Wikipedia. "2-step garage.". <https://en.wikipedia.org/wiki/2-step_garage> Read.
- Wikipedia. "Twelve-bar blues.". <https://en.wikipedia.org/wiki/Twelve-bar_blues> Read.
- Wikipedia. "One drop rhythm.". <https://en.wikipedia.org/wiki/One_drop_rhythm> Read.
- Wikipedia. "Gqom.". <https://en.wikipedia.org/wiki/Gqom> Read.
- "Swing Rhythm in Classic Drum Breaks From Hip-Hop's Breakbeat Canon." 2017. Music Perception 34(3), 291. doi 10.1525/mp.2017.34.3.291. <https://www.sciencegate.app/document/10.1525/mp.2017.34.3.291> Extract.
- Zeiner-Henriksen, Hans T. 2010. The "PoumTchak" Pattern: Correspondences Between Rhythm, Sound, and Movement in Electronic Dance Music. PhD thesis, University of Oslo. <https://www.duo.uio.no/handle/10852/56756> Extract.
- Soundbrenner. "Disco beat.". <https://www.soundbrenner.com/blogs/articles/disco-beat> Extract.
- Wikipedia. "Disco.". <https://en.wikipedia.org/wiki/Disco> Extract.
- Musical U. "Rhythm: how dubstep works.". <https://www.musical-u.com/learn/rhythm-how-dubstep-works> Extract.
- Modern Drummer, article on dubstep drumming. <https://www.moderndrummer.com/?p=34026> Extract.
- TV Tropes. "Dubstep.". <https://tvtropes.org/pmwiki/pmwiki.php/Main/DubStep> Extract.
- Adams, Kyle. 2009. "Flow in Rap Music" (short title as shown). Music Theory Online 15.5. <https://www.mtosmt.org/issues/mto.09.15.5/mto.09.15.5.adams.pdf> Extract.
- zZounds blog. 2018. "Beat techniques: trap production.". <https://blog.zzounds.com/2018/08/20/beat-techniques-trap-production/> Extract.
- Gomez-Peck. Dissertation, City University of New York. <https://academicworks.cuny.edu/context/gc_etds/article/6650/viewcontent/Gomez_Peck_Dissertation.pdf> Extract.
- Reverb Machine, on how Ambient 1: Music for Airports was made. <https://reverbmachine.com/blog/decons> Extract.
- Oxford University Press blog. 2018. On Brian Eno's Music for Airports. <https://blog.oup.com/2018/12/brian-eno-music-for-airports/> Extract.
- Merlini, Mattia. "More 1980s than the 1980s." University of Milan. <https://riviste.unimi.it/index.php/sss/article/download/14136/19996?inline=1> Extract.
- Commercial guides to synthwave, for example EDMProd, "What is Synthwave?". <https://www.edmprod.com/what-is-synthwave/> Extract.
- Tidal Magazine. "What Makes Trap ... Trap?". <https://tidal.com/magazine/article/what-makes-trap-trap/1-72722> Extract.
- Duinker. On triplet flow. Popular Music (accepted manuscript). <https://escholarship.mcgill.ca/downloads/r207tt637> Extract.
- Lornell, Kip, and Charles Stephenson. The Beat! Go-Go Music from Washington, D.C. American Made Music series. <https://mitpressbookstore.mit.edu/book/9781604732412> Extract.
- Wikipedia. "Go-go," and other pages in the same search result. <https://en.wikipedia.org/wiki/Go-go> Extract.
- Hudson, Stephen. On Drake's loops. Current Musicology. <https://journals.library.columbia.edu/index.php/currentmusicology/article/download/10139/6028/30932> Extract.
- eMastered. "Neo Soul Chord Progressions: A Beginner's Guide.". <https://emastered.com/blog/neo-soul-chord-progressions> Extract.
- Shelley, Braxton. Sermons in Song, dissertation, University of Chicago. <https://knowledge.uchicago.edu/record/1348/> Extract.
- "Harmonic Devices 1," gospel piano handout. <https://www2.slideshare.net/saulogomessaulo/gospel-piano-42688892> Extract.
- Wikipedia. "Thrash metal.". <https://en.wikipedia.org/wiki/Thrash_metal> Extract.
- MusicRadar. "Easy guitar theory: Phrygian mode.". <https://www.musicradar.com/how-to/easy-guitar-theory-phrygian-mode> Extract.
- Isaacs, Dave. "Basic Rhythm Components of the Blues." JamPlay. <https://jamplay.com/weekend-warrior/w/changes-gonna-come-basic-blues-rhythm> Extract.
- Open Music Theory, chapter "Blues Harmony." VIVA Pressbooks. <https://viva.pressbooks.pub/openmusictheory/chapter/blues-harmony/> Extract.
- Teaching pages on country harmony and rhythm, among them eMastered, "Country Chord Progressions: A Beginner's Guide.". <https://emastered.com/blog/country-chord-progressions> Extract.
- Berklee Online, Take Note. <https://online.berklee.edu/takenote/?p=19739> Extract.
- Drum guides on reggae, among them Soundbrenner, "Reggae rhythm," "Rockers rhythm" and "Steppers rhythm.". <https://www.soundbrenner.com/blogs/articles/reggae-rhythm> Extract.
- Audio.com. "What is amapiano.". <https://audio.com/blog/what-is-amapiano> Extract.
- Splice. "What is amapiano music? An in-depth guide with Kooldrink.". <https://splice.com/blog/what-is-amapiano-music/> Extract.

### Early, liturgical and Near Eastern music

- Norton textbook, A History of Western Music, 10th ed. e-book, ch. 3 (Burkholder, Grout, Palisca; authorship [GK]). <https://nerd.wwnorton.com/ebooks/epub/hwm10/EPUB/content/1.3.3-chapter03.xhtml> Read.
- Wikipedia, n.d., Reciting tone. <https://en.wikipedia.org/wiki/Reciting_tone> Read.
- Jewish Music Research Centre, Hebrew University, n.d., Steiger Ahava Rabah. <https://jewish-music.huji.ac.il/en/content/steiger-ahava-rabah> Read.
- Same centre, n.d., Tonality and Motivic Interrelationships in the Performance Practice of Nusach. <https://jewish-music.huji.ac.il/en/content/tonality-and-motivic-interrelationships-performance-practice-nusach> Read.
- Norton, Concise History of Western Music, 5th ed. anthology e-book, ch. 3, Early Organum. <https://nerd.wwnorton.com/ebooks/epub/concisehwm5anth/EPUB/content/1.3.1-chapter03.xhtml> Read.
- Zhang J., Xiao X., Lee Y. K., 2004 (year [GK]; Antiquity 78), The early development of music. Analysis of the Jiahu bone flutes. <https://doi.org/10.1017/S0003598X00113432> Extract.
- Wikipedia, n.d., Hurrian songs. <https://en.wikipedia.org/wiki/Hurrian_songs> Read.
- Wikipedia, n.d., Andalusi nubah. <https://en.wikipedia.org/wiki/Andalusi_nubah> Read.
- Wikipedia, n.d., Usul (music). <https://en.wikipedia.org/wiki/Usul_(music)> Read.
- Wikipedia, n.d., Delphic Hymns (cites Poehlmann and West). <https://en.wikipedia.org/wiki/Delphic_Hymns> Read.
- Wikipedia, n.d., Oxyrhynchus hymn. <https://en.wikipedia.org/wiki/Oxyrhynchus_hymn> Read.
- Authors not seen, 2024, Computational Analysis of Yaredawi YeZema Silt in Ethiopian Orthodox Tewahedo Church Chants. <https://arxiv.org/html/2412.18788v1> Read.
- MaqamWorld, n.d., Vocal Composed Forms. <https://www.maqamworld.com/en/form/vocal_comp.php> Read.
- Wikipedia, n.d., Isorhythm. <https://en.wikipedia.org/wiki/Isorhythm> Read.
- Wikipedia, n.d., Sequence (musical form). <https://en.wikipedia.org/wiki/Sequence_(musical_form)> Read.
- Wikipedia, n.d., Paleolithic flute. <https://en.wikipedia.org/wiki/Paleolithic_flute> Read.
- Author not seen, n.d., An Analysis of Rhythmic Modes in Middle Eastern Music (pre-1600), after Wright 1978, Farmer, Zonis. <https://khafif.pages.dev/rhy/rhyhist.html> Read.
- MaqamWorld, n.d., Arabic rhythms index. <https://www.maqamworld.com/en/iqaa.php> Read.
- Chromatone, n.d., Turkish rhythm. <https://chromatone.center/theory/rhythm/system/turkish/> Read.
- Wikipedia, n.d., Echos; Byzantine music; Sticheron; Papadic Octoechos. <https://en.wikipedia.org/wiki/Echos> Extract.
- Wikipedia, n.d., Orthodox Tewahedo music; Ethiopian chant. <https://en.wikipedia.org/wiki/Orthodox_Tewahedo_music> Extract.
- Authors not seen, n.d., conference paper on zema modes, Zenodo. <https://zenodo.org/record/14877441/files/000082.pdf> Extract.
- Wikipedia, n.d., Nusach (Jewish music). <https://en.wikipedia.org/wiki/Nusach_(Jewish_music)> Extract.
- Wikipedia, n.d., Winchester Troper; Musica enchiriadis; Organum. <https://en.wikipedia.org/wiki/Winchester_Troper> Extract.
- S. Rankin, year not seen, Winchester Polyphony. <https://www.scribd.com/document/252838991/Rankin-Winchester-Polyphony> Extract.
- Wikipedia, n.d., Contenance angloise; John Dunstaple. <https://en.wikipedia.org/wiki/Contenance_angloise> Extract.
- Wikipedia, n.d., Renaissance music; Johannes Ockeghem; Josquin des Prez. <https://en.wikipedia.org/wiki/Renaissance_music> Extract.
- Conard, Malina, Muenzel, 2009, New flutes document the earliest musical tradition in southwestern Germany, Nature 460: 737-740, doi 10.1038/nature08169; with press coverage. <https://www.sciencedaily.com/releases/2009/06/090624213346.htm> Extract.
- Zhang, Harbottle, Wang, Kong, 1999, Oldest playable musical instruments found at Jiahu early Neolithic site in China, Nature 401: 366-368. <https://doi.org/10.1038/43865> Extract.
- Wikipedia, n.d., Lyres of Ur; Bull Headed Lyre of Ur. <https://en.wikipedia.org/wiki/Lyres_of_Ur> Extract.
- Penn Museum, Expedition, author not seen, The Musical Instruments from Ur and Ancient Mesopotamian Music. <https://penn.museum/sites/expedition/the-musical-instruments-from-ur-and-ancient-mesopotamian-music> Extract.
- Iraq (journal), author not seen, New Facts about Musical Instruments from Ur. <https://www.cambridge.org/core/journals/iraq/article/new-facts-about-musical-instruments-from-ur/14DB752A8391BCBC70004A3B8BAD3ED4> Extract.
- S. Hagel, 2005, Is nid qabli Dorian? Title seen as a citation in results for source 7. EXTRACT (title only) Extract.
- Journal of Hellenic Studies, author not seen, Melody and word-accent relationships in ancient Greek musical documents: the pitch height rule. <https://www.cambridge.org/core/journals/journal-of-hellenic-studies/article/melody-and-word-accent-relationships-in-ancient-greek-musical-documents-the-pitch-height-rule/343D08585DE0A7027149ACDD369AAC36> Extract.
- Wikipedia, n.d., Carmen Saeculare; Secular Games. <https://en.wikipedia.org/wiki/Carmen_Saeculare> Extract.
- Classical Quarterly, author not seen, The Carmen Saecvlare of Horace and its Performance, June 3 B.C. 17. <https://www.cambridge.org/core/product/identifier/S0009838800018929/type/journal_article> Extract.
- Encyclopaedia Iranica, n.d., Farabi v (Farabi and music). <https://mail.iranicaonline.org/articles/farabi-v> Extract.
- O. Wright, year not seen, 'Abd al-Qadir al-Maraghi and 'Ali b. Muhammad Bina'i: two fifteenth-century examples of notation, part 1, BSOAS. <https://www.cambridge.org/core/journals/bulletin-of-the-school-of-oriental-and-african-studies/article/abd-al-qdir-al-margh-and-al-b-muammad-bin-two-fifteenth-century-examples-of-notation-part-1-text/45DEE7DC2A0152BE6C484193E8CABB99> Extract.
- Wikipedia, n.d., Qiyan. <https://en.wikipedia.org/wiki/Qiyan> Extract.
- University of Alberta wiki, n.d., North African nawba. <https://www.artsrn.ualberta.ca/ccewiki/index.php/North_African_nawba> Extract.
- A. Shiloah, 1995, paper on the taqsim, title not seen. <https://isamveri.org/pdfdrg/D075135/1995/1995_SHILOAHA10.pdf> Extract.
- Leiden University dissertation, author not seen. <https://scholarlypublications.universiteitleiden.nl/access/item:3247278/view> Extract.
- Wikipedia, n.d., Pesrev. <https://en.wikipedia.org/wiki/Pe%C5%9Frev> Extract.
- Ableton Tuning, n.d., Introduction to Persian Radif. <https://tuning.ableton.com/persian-radif> Extract.
- Encyclopaedia Iranica, n.d., Dastgah. <https://iranicaonline.org/articles/dastgah> Extract.
- Wikipedia, n.d., Takht (music); Firqa. <https://en.wikipedia.org/wiki/Takht_(music)> Extract.
- Wikipedia, n.d., Muwashshah. <https://en.wikipedia.org/wiki/Muwashshah> Extract.

### Jazz, Latin, African and folk music

- John Moore, n.d., "The Flamenco Key: Phrygian Mode, Andalucian Cadence, and Cambios". <https://pages.ucsd.edu/~moore/solbul.pdf> Read.
- Godfried Toussaint, 2005 (file date), "The Euclidean Algorithm Generates Traditional Musical Rhythms". <https://cgm.cs.mcgill.ca/~godfried/publications/banff.pdf> Read.
- George Sioros, 2023, "Polyrhythmic modelling of non-isochronous and microtiming patterns", ISMIR. <https://archives.ismir.net/ismir2023/paper/000016.pdf> Read.
- Chuen-Fung Wong (ed.), 2009, "Listening to Chinese Music", ch. 3 by Yeung Wai-kit. <https://www.edb.gov.hk/attachment/en/curriculum-development/kla/arts-edu/resources/mus-curri/listening-to-chinese-music-e.pdf> Read.
- Wikipedia, "Clave (rhythm)". <https://en.wikipedia.org/wiki/Clave_(rhythm)> Read.
- Wikipedia, "Strathspey (dance)". <https://en.wikipedia.org/wiki/Strathspey_(dance)> Read.
- Wikipedia, "Kunqu". <https://en.wikipedia.org/wiki/Kunqu> Read.
- No author named, n.d., Jiangnan sizhu site, "Musical practices, forms" (cites Witzleben 1987, Thrasher 1985, Roeder 2011). <https://sites.google.com/view/jiangnan-sizhu/musical-practices-forms> Read.
- Marc Thorman, 2024, "Music in Global America", pages on the bass tumbao and on Cuban music 1900-1960. <https://scalar.usc.edu/works/music-in-global-america/the-bass-tumbao-1> Read.
- Wikipedia, "Bossa nova". <https://en.wikipedia.org/wiki/Bossa_nova> Read.
- Datseris, Ziereis, Albrecht, Hagmayer, Priesemann, Geisel, 2019, "Microtiming Deviations and Swing Feel in Jazz", Scientific Reports 9:19824. <https://pmc.ncbi.nlm.nih.gov/articles/PMC6934603> Read.
- KTH, n.d., "Ensemble Swing" (page on Friberg and Sundström's work). <https://www.speech.kth.se/music/performance/Texts/ensemble_swing.htm> Read.
- Wikipedia, "Tumbao" (cites Mauleón 1993, Peñalosa 2009, García 2006). <https://en.wikipedia.org/wiki/Tumbao> Read.
- John Turci-Escobar, 2019, review-essay of Link and Wendland, "Tracing Tangueros", Music Theory Online 25.3. <https://mtosmt.org/issues/mto.19.25.3/mto.19.25.3.turciescobar.php> Read.
- Malin and Shanahan, 2025, "Modes in Klezmer Music: A Corpus Study Based on Beregovski's Jewish Instrumental Folk Music", Music Theory Online 31.3. <https://mtosmt.org/issues/mto.25.31.3/mto.25.31.3.malin.php> Read.
- Godfried Toussaint, 2013 and 2020, "The Geometry of Musical Rhythm". <https://www.routledge.com/products/9780815350385> Extract.
- On fiddle styles: Wikipedia "American fiddle". <https://en.wikipedia.org/wiki/American_fiddle> Extract.
- On old-time and bluegrass: Chris Coyier, 2019, "Bluegrass ≠ Old Time". <https://chriscoyier.net/2019/07/27/bluegrass-old-time/> Extract.
- Scroll.in, series on thumri talas. <https://scroll.in/article/1061381/listen-how-the-14-matra-deepchandi-tall-is-used-for-bol-banaav-thumris> Extract.
- On kriti: Wikipedia, "Kriti (music)". <https://en.wikipedia.org/wiki/Kriti_(music)> Extract.
- On kunqu: article in informahealthcare.com. <https://informahealthcare.com/doi/abs/10.1179/0193777413Z.0000000007> Extract.
- Gouyon, 2007, "Microtiming in 'Samba de Roda': Preliminary experiments". <https://compmus.ime.usp.br/sbcm/2007/papers/sbcm-2007-17.pdf> Extract.
- Haugen, "Rhythmical structures in music and body motion in Afro-Brazilian samba and Norwegian telespringar". <https://bjmh.gold.ac.uk/index.php/sysmus14/article/view/233> Extract.
- University of Illinois dissertation, 2018, on tambora. <https://www.ideals.illinois.edu/items/107608/bitstreams/351177/data.pdf> Extract.
- Leiden University dissertation. <https://scholarlypublications.universiteitleiden.nl/access/item%3A2930760/view> Extract.
- On merengue: Wikipedia, "Merengue típico". <https://en.wikipedia.org/wiki/Merengue_t%C3%ADpico> Extract.
- On afrobeat: Mail & Guardian, 2020. <https://mg.co.za/friday/2020-05-06-a-caress-rather-than-a-beating-the-science-behind-tony-allen-s-style/> Extract.
- On highlife and soukous: Red Bull Music Academy, 2018, "Seben Heaven: The Roots of Soukous". <https://daily.redbullmusicacademy.com/2018/12/the-roots-of-soukous> Extract.
- On compás: Wikipedia, "Bulerías". <https://en.wikipedia.org/wiki/Buler%C3%ADas> Extract.
- On Irish dance music: Wikipedia, "Reel (dance)". <https://en.wikipedia.org/wiki/Reel_(dance)> Extract.
- "Mother Tunes and Music Theory". <https://guzhengalive.squarespace.com/mother-tunes-and-music-theory> Extract.
- On gamelan: Wikipedia, "Colotomy". <https://en.wikipedia.org/wiki/Colotomy> Extract.
- Sokolow, notes on klezmer theory and performance. <https://www.scribd.com/document/414608326/compleat-klezmer-pdf> Extract.
- On ragtime: Yust and Kirlin, 2021, "Multileveled rhythmic structure of ragtime". <https://www.cs.rhodes.edu/~kirlinp/papers/yust21multileveled.pdf> Extract.
