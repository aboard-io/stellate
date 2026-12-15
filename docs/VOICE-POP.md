# The singing voice's pop side: references, numbers and a STYLE

The owner, after hearing the plan for fitting the voice to classical singers (docs/VOICE-MEASURED.md): *"Work on pop
too."* This page prepares that pass. It finds what pop singing can be measured against, says what the literature knows
about how contemporary commercial singing differs from classical singing, measures what could be had, and proposes a
STYLE: a profile of the same singer model, with the parts the engine lacks.

**Nothing here was judged by ear.** Every claim is a number from `tools/voice_measure.mjs` or the new
`tools/voice_style.mjs`, a number from the literature (marked by how it was read), or a reading of the code. Listening
is the next step, not this one. No engine, preset or screen file was changed: the classical fit is changing
`Speech.cpp` and its neighbours now, and this is the preparation for the next pass.

Reproduce (the references are outside the repo, in `~/dev/stellate-ref/voice/`):

    node tests/voice-style.test.mjs                                          # the new measures, on synthetic voices
    node tools/voice_style.mjs --wav some.flac --fmin 90 --fmax 1200          # one recording (non-WAV through ffmpeg)
    node ~/dev/stellate-ref/voice/_tools/survey_pop.mjs .                     # (from the repo) 1357 items -> _measured/style.json
    node ~/dev/stellate-ref/voice/_tools/style_table.mjs                      # the phrase and technique tables (section 3, appendix)
    node ~/dev/stellate-ref/voice/_tools/tech_table.mjs                       # VocalSet's techniques by voice_measure (appendix)
    python3 -I ~/dev/stellate-ref/voice/_tools/paired_tech.py                 # each singer's technique against their own straight

## 1. The recordings

All of them live outside the repo, in `~/dev/stellate-ref/voice/`; its `README.txt` has each source's licence,
citation, coverage and oddities, and the scripts are in `_tools/`. They are recordings of real people, used here only as
measurement references, under anonymous ids (VocalSet's f1..f9 and m1..m11; ccMixter's upload ids, cc<number>). Nothing
cut from them goes into the repo, and they are not used to imitate anyone.

### 1.1 Taken

| source | licence | what | size | how clean |
|---|---|---|---|---|
| **VocalSet 1.1** (Wilkins, Seetharaman, Wahl and Pardo, ISMIR 2018; Zenodo 1442513), already on disk | CC BY 4.0 | 20 classically trained singers. Its non-classical techniques, per singer: belt (5 scales and 5 arpeggios, one vowel each), breathy (5 + 5), vocal fry (5 + 5; m1 has 2 scales), straight (5 long tones, 5 + 5, three excerpts), lip trill (5 + 5), inhaled (5 long tones), one spoken excerpt | 2.6 GB (all of it) | rooms and noise differ by singer; exercises, not songs |
| **ccMixter a cappellas**, new: `pop-ccmixter/` | per file, CC BY 3.0 (most) or 2.5, one CC0 1.0; each file's licence read from the site's API, one page checked by hand; attribution (title, handle, link) in `MANIFEST.txt` | 50 songs' lead vocals, 46 home-recorded amateur and semi-professional singers (22 files tagged women, 24 men, 4 untagged: sorted here by their pitch), 152 minutes; pop and ballad, rock, soul and funk, blues and gospel, folk, one country, jazz, electronic-pop vocals; mostly English | 289 MB (15 FLAC, 35 MP3) | dry by the uploaders' word for most; crest factors 13..25 dB (unlimited) for most; two clip and are limited (cc16619, cc35976); five stereo files carry a room, effect or double (L/R correlation under 0.95); many gated; pitch correction cannot be ruled out (one upload that said it was tuned was left out) |

**Which of VocalSet's techniques stand for pop.** They are classical singers' versions of CCM techniques, sung on
exercises, so they are evidence of the mechanism, not of the style:

- **belt**: usable. It is music-theatre belt as classically trained singers produce it: every acoustic sign of belt in
  the literature moves the right way against each singer's own straight scales (table 3.2). Not a rock or soul belt.
- **breathy**: usable for the source (H1-H2, HNR, aspiration), not for an intimate pop voice, which is also quiet and
  close to the microphone; these are sung at a normal distance.
- **vocal fry**: usable for creak itself (its rate and irregularity), not for fry as a pop ornament (a creaky onset or
  offset on a normal note), which is what a pop voice needs.
- **straight**: the classical baseline for "no vibrato", and not always free of it (the README).
- **lip trill, inhaled**: not usable as pop references (a warm-up exercise; singing on the in-breath). Not measured.
- **spoken**: one spoken excerpt a singer: a speech reference for pop's speech-like vowels. Not measured here.
- **excerpts** (three short songs with words, straight and with vibrato): the classical phrase baseline set beside
  the ccMixter songs in section 3.

### 1.2 Waiting on the owner's decision

Not downloaded: each is non-commercial, share-alike, behind a form, login or agreement, or (the first two) open but
unreachable this session. The licence wording is as found on the source's page, or as noted.

| source | licence or terms, as found | size, access | what it would add |
|---|---|---|---|
| vocadito (Zenodo 5578807) | **CC BY 4.0**, open | 58.5 MB | 40 short solo excerpts in 7 languages with f0 and note annotations. **Allowed**: Zenodo refused this network (HTTP 403, "unusual traffic") all session; retry |
| Annotated-VocalSet (Zenodo 7061507) | **CC BY 4.0**, open | 411.5 MB, annotations only | f0, onsets and notes for VocalSet: a check on the trackers. **Allowed**, same block |
| A Dataset for Automatic Vocal Mode Classification (Zenodo 14276415) | CC BY-NC 4.0 | 1.4 GB | sustained vowels in the four CCM vocal modes (neutral, curbing, overdrive, edge): exactly belt and its kin |
| GTSinger | CC BY-NC-SA 4.0 | HuggingFace | 20 professional singers, 9 languages, paired takes with and without mixed voice, falsetto, breathy, vibrato, glissando |
| SingStyle111 (Dai et al. 2023) | a signed data usage pledge, "academic and non-commercial research" only | a form | 8 professional singers in many styles including pop and belt, dry |
| Proutskova phonation modes | CC BY-NC-SA | OSF | one female singer's breathy, neutral, flow and pressed vowels |
| MedleyDB 1.0/2.0 | "non-commercial research use only", CC BY-NC-SA 4.0; restricted files | a request | real pop and rock multitracks: isolated lead vocals, often processed |
| MUSDB18 / MUSDB18-HQ | "educational purposes only ... should not be used for any commercial purpose" | about 22 GB | vocal stems of mixes: processed |
| Cambridge-MT "Mixing Secrets" library | educational use; other uses need the artists' permission | open download | hundreds of raw pop, rock, soul and country lead vocals: the best pop reference if licensed |
| Telefunken "Live From the Lab" | "home studio use and for educational purposes only. No commercial use" | free download | live multitracks |
| Weathervane "Shaking Through" | paid membership; no commercial use | a login | indie multitracks |
| M4Singer | CC BY-NC-SA 4.0 | the repository's terms | 20 Mandarin pop singers |
| Opencpop | CC BY-NC-ND 4.0, and the team's permission | a form | one female Mandarin pop singer, 5.2 h, studio |
| ACE-Opencpop, ACE-KiSing | CC BY-NC 4.0 | HuggingFace | derived from the above |
| OpenSinger | CC BY-NC-SA (read in other papers' tables) | - | 66 Mandarin pop singers |
| PopCS | listed as non-commercial (another paper's table) | - | Mandarin pop |
| Children's Song Dataset | CC BY-NC-SA 4.0, "prohibited to be used for commercial purposes" | Zenodo | one female pop singer, children's songs |
| DAMP (karaoke) | a research data licence, research and education only | a request; the host says it is no longer distributed | amateur karaoke vocals |
| Multi-Accent Mandarin Dry-Vocal | "upon request for research purposes" | a request | dry Mandarin vocals |
| ccmusic acapella; Vocal_Textures | CC BY-NC-ND 4.0; a custom licence based on CC BY-NC 4.0 | HuggingFace | - |
| PJS | "All the data ... licensed with CC BY-SA 4.0" | 0.26 GB, a file host | one Japanese singer; share-alike: the owner's call |
| JVS-MuSiC | research, non-commercial or personal use; "Re-distribution is not permitted"; commercial use through the university | 0.6 GB | 100 Japanese singers |
| NUS-48E | the official corpus needs a request (a separate Zenodo copy says CC BY 4.0 but names no creator) | 1.1 GB | 12 singers, sung and spoken: rights unclear, not relied on |
| NHSS | "to support research activities"; no licence found | - | parallel speech and singing |
| URSing (Zenodo 6404999) | not readable this session; its songs are covers of commercial pop | - | isolated booth vocals: covers, so not usable anyway |
| Open Multitrack Testbed | per-song Creative Commons, some CC BY | the site was down | possibly CC BY vocal stems: retry |
| JamendoLyrics, MTG-Jamendo, Free Music Archive | per-track CC, including NC and SA | - | full mixes, no isolated vocals |
| Freesound | many CC0 and CC BY phrases | a login to download | sung one-shots and phrases |
| Wikimedia Commons | mostly CC BY-SA; its a cappella category holds 4 files, ensembles | - | little |
| Japanese singing-voice databases (Kiritan, Ofuton P, Namine Ritsu, Tohoku Itako, Natsume) | each its own terms; none CC0 or CC BY | agreements | one singer each |

The two to take first, if the owner agrees: **vocadito** and **Annotated-VocalSet** need no decision (CC BY 4.0), only
Zenodo answering. Of the rest, the **Cambridge-MT library** (raw pop lead vocals, educational licence) and
**GTSinger** or the **vocal-mode dataset** (labelled CCM techniques, CC BY-NC) would add the most, and all three are
non-commercial: usable for measuring only if the owner decides that measurement references used to set numbers are
acceptable under those terms.

## 2. What pop singing is, in numbers: the literature

How each source was read is marked: **full** (the full text was read and the numbers taken from it), **abstract**
(the abstract only; most journals' full texts were behind paywalls), **secondary** (quoted by another paper that was
read, or seen only in a search excerpt), **unverified** (from memory; not confirmed from anything read this time).
Where a vibrato extent is given, it says whether it is half the peak-to-peak swing (what `voice_measure.mjs` and this
page report) or the whole of it. "CCM" is contemporary commercial music, the literature's word for pop, rock, soul,
country, jazz and music-theatre singing together.

### 2.1 Vibrato: narrower, later, less regular; the rate hardly differs

| source | styles | rate | extent | onset within the note | read |
|---|---|---|---|---|---|
| Manfredi, Barbagallo, Baracca, Orlandi, Bandini, Dejonckere, "Automatic assessment of acoustic parameters of the singing voice: application to professional Western operatic and jazz singers", J Voice 29(4), 2015 (48 singers, one sustained note) | opera / jazz | men 6.03 / 6.09 Hz, women 5.82 / 6.16 Hz | **whole** swing: men 82 / 67 cents, women 145 / 53 cents | vibrato lasts 2.3..2.6 s of the note in opera, 1.1..1.2 s in jazz | full |
| Kuhlewind, "Vibrato and open quotient in the singing voices of female jazz and classical singers", MA thesis, University of Amsterdam, 2014 (6 women, a song in each style) | classical / jazz | 6.34 / 5.28 Hz (means) | half: 59..79 / 32..37 cents | 0.29..0.49 s / 0.34..0.97 s (one jazz singer to 1.6 s); no vibrato on notes under about 0.5 s in either style | full |
| Larrouy-Maestri, Magis, Morsomme, "Effects of melody and technique on acoustical and musical features of Western operatic singing voices", J Voice 2014 (50 professionals, a popular song and a romantic melody, with and without operatic technique) | without / with operatic technique | 5.75..5.95 Hz in every condition | **whole**: 97..118 / 161..179 cents | - | full |
| Stone, Cleveland, Sundberg, Prokop, J Voice 2003 (one female singer, operatic and Broadway) | operatic / Broadway | 5.7 / 6.1 Hz | +-98 / +-78 cents | - | secondary (quoted in Larrouy-Maestri 2014) |
| de Almeida Bezerra, Cukier-Blaj, Duprat, Camargo, Granato, J Voice 23, 2009 (20 men) | lyric / sertanejo (a Brazilian country style) | 4.55..6.25 / 5.0..6.56 Hz | 0.54..1.66 / 0.54..0.95 semitones; sertanejo irregular | - | abstract |
| Becker and Watson, "The use of vibrato in belt and legit styles of singing in professional female musical-theater performers", J Voice 39, 2025 | legit / belt | belt slightly slower | no clear difference | belt: fewer notes with vibrato, over a shorter part of each | abstract (no numbers) |
| Nestorova, Brandner, Gingras, Herbst, J Voice 2025 (51 commercial recordings) | opera, operetta / Schlager | Schlager faster | Schlager narrower | - | abstract (no numbers) |
| Acosta Martinez, PhD thesis, University of York (Table 4.2); Acosta Martinez and Daffern, J Voice 2026 | opera / jazz and crooners (commercial recordings) | 5.7..6.9 / 5.9..6.8 Hz | **whole**: 115..142 / 127..187 cents | jazz less regular: vibrato shimmer 26..37 % against 21..25 % | full (the thesis) |
| Johnson-Read, Chmiel, Schubert, Wolfe, J Voice 2015 | opera / Lied | about 6.4 Hz both | about 138 / 112 cents | Lied later | secondary |
| Bretos and Sundberg, J Voice 17, 2003 | opera | rises toward the end of a long tone | - | - | abstract |
| Prame, JASA 1994, 1997 | opera | mean about 6 Hz | mean 71 cents (half) | - | secondary |

**Reading.** The rate is not what separates the styles: every study puts both near 5.5..6.5 Hz, and they disagree on
the sign of the difference. The extent is: about half the classical width in jazz, music theatre and pop (half
extents of about 30..40 cents against 60..80), though one study of famous crooners' records found them as wide as
opera's. The clearest difference is **where in the note it is**: later onsets (0.3..1 s, sometimes over 1.5 s), so a
held note is sung straight first; vibrato on a smaller share of the notes and of each note; none on notes under about
half a second; and more variation from note to note and cycle to cycle (jazz vibrato's cycle-to-cycle rate variation
12..16 % against about 7 %, Manfredi 2015). "Straight, then vibrato" at the end of a phrase's long note is a
teaching commonplace of CCM (for example in the music-theatre teaching literature: unverified as a measured norm).

**Read by:** `voice_measure.mjs` reads rate, extent, regularity and onset on one steady note. The new
`voice_style.mjs` reads them note by note through a song: the share of held notes with vibrato, its onset in seconds
and as a share of the note ("late" when after 40 %), the extent and rate where it is on.

### 2.2 No singer's formant; what replaces it

- **Country singers have no singer's formant**, but a "speaker's formant" peak in both their speech and their singing;
  their sung formants match their spoken ones. Cleveland, Sundberg and Stone, J Voice 15, 2001; Stone, Cleveland and
  Sundberg, J Voice 13, 1999. Abstract.
- **Pop singers' long-term average spectra (LTAS) show no singer's formant but a peak near 3.5 kHz.** Zangger Borch and
  Sundberg, "Spectral distribution of solo voice and accompaniment in pop music", TMH-QPSR 43, 2002. Full. (In the
  accompaniments the 3 kHz region sat 25..44 dB under the LTAS maximum.)
- **The speaker's formant** peaks at 3150..3700 Hz, near F4; in professional male voices about 10 dB stronger than in
  ordinary voices at 60 dB, up to 30 dB at 80 dB (Nawka et al., J Voice 11, 1997, abstract). Modelling ties a 3.5 kHz
  peak from F4 and F5 clustering to a narrowed epilarynx and a wide pharynx (Leino, Laukkanen and Radolf, J Voice 25,
  2011, abstract).
- **Music-theatre singers' formants are higher and F3, F4 and F5 do not cluster**; at equal subglottal pressure they
  have a higher maximum flow declination rate (MFDR), pulse amplitude and closed quotient, and a lower H1-H2, than
  opera singers (Bjorkner, "Musical theater and opera singing: why so different?", J Voice 22, 2008; abstract).
- **The singer's formant, defined**: the third formant's level at least 6 dB over what F1 and F2 alone would give
  (Sundberg, "The singer's formant revisited", STL-QPSR 36, 1995; full).
- **Twang**: against a neutral voice, a higher sound level, a greater closed quotient, a weaker fundamental, F1 and F2
  higher, F3 and F5 lower; listeners' "twanginess" followed the formants more than the source (Sundberg and Thalen,
  "What is 'twang'?", J Voice 24, 2010; abstract). A loud twang seen by CT: a megaphone-shaped tract (epilarynx and
  pharynx narrowed, mouth wider), a spectral peak near 3 kHz, the changes mainly below 2 kHz (Saldias et al., J Voice
  35, 2021; abstract). Aryepiglottic narrowing gives a "ringing" quality (Yanagisawa, Estill, Kmucha and Leder, J Voice
  3, 1989; title only).
- **The epilarynx and the ring**: the formants cluster when the epilarynx is about six times narrower than the pharynx
  above it (Sundberg 1974, secondary); a 3-D model found the best pharynx-to-epilarynx area ratio 11.4:1 for [a] and
  25:1 for [i] (Vampola, Horacek and Laukkanen, J Voice 2024, abstract); the epilarynx as "the mouthpiece of a trumpet"
  (Titze and Story, JASA 101, 1997, abstract). An attribution of "under 1/6" to Titze was not found: unverified.

**Reading.** Classical ring and pop brightness are both an epilarynx narrowed, but not the same result. The classical
ring is F3..F5 drawn into one peak at 2.5..3.2 kHz, 6 dB or more above what the vowel would give. Pop has no such
cluster; its brightness is a broader rise at 3..4 kHz (the speaker's formant, F4 and F5), higher F1 and F2 (a wider
mouth, a higher larynx), a weaker fundamental and stronger H2..H4 (twang, belt). The microphone does the rest: no pop
singer needs a peak to be heard over an orchestra.

**Read by:** `voice_measure.mjs`'s singer's formant (the strongest harmonic 2.5..3.5 kHz against the strongest) and
SPR. New in `voice_style.mjs`: the LTAS's band levels (0..1, 1..2, 2..4, 4..8 kHz), its 2..4 kHz peak against its
strongest below 2 kHz, and the frequency of its peak from 2 to 5 kHz: a classical cluster near 2.8 kHz, a pop peak
nearer 3.5 kHz.

### 2.3 Belt

- **Closed quotient (EGG)**: female opera singers about 0.29..0.38 across C4..G5 and three vowels; belters about
  0.44..0.53, highest (0.52..0.53) near G4 (Evans, "Vocal qualities in female singing", PhD thesis, University of York,
  1995, Table 6.1; full). Belt raised CQ above 0.52, "an apparent threshold value for belting" (Bestebreurtje and
  Schutte, J Voice 14, 2000; abstract). Schutte and Miller (J Voice 7, 1993) give an objective definition of belting:
  its terms (CQ over 0.5 with a strong H2) are unverified, from memory.
- **CQ alone does not always separate belt from legit**: in 20 singers, belt had the higher speed quotient, and on /I/
  at A-flat 5 H2 exceeded H1 in 25 % of belt tokens but never in legit (Lebowitz and Baken, J Voice 25, 2011; abstract).
- **R1 on the second harmonic**: female chesty and twangy belt tuned R1 to 2f0 up to C5 (F#4..D5); legit kept it
  lower; CQ, level and energy over 1 kHz greater in chesty belt; "mix" between, each singer her own way (Bourne and
  Garnier, JASA 131, 2012; abstract). Men (about 250..440 Hz) put R1 at 2f0 in all three qualities, belt with higher CQ,
  level and alpha ratio than legit (Bourne, Garnier and Samson, JASA 140, 2016; abstract).
- **The shape**: belters keep H1 and H2 under F1, raising F1 to about 1100..1200 Hz with a high larynx and a wide mouth
  (lip opening 12..31 cm2 against 7..10 cm2 for sopranos); belting works to about 600 Hz (D5..E5), above which belters
  go lighter (Titze, Worley and Story, "Source-vocal tract interaction in female operatic singing and theater belting",
  J Singing 67, 2011; full). Belt reinforces harmonics 2..4 evenly, "brass-like" (Zuim and Titze, Logoped Phoniatr
  Vocol 51, 2026; abstract).
- **The breath**: very high subglottal pressure, high level, high adduction (Sundberg, Gramming and LoVetri, J Voice 7,
  1993; abstract); higher pressures and firmer adduction than a neutral voice (Sundberg and Thalen, J Voice 29, 2015;
  abstract). Belt's substyles (heavy, brassy, ringy, nasal, speech-like) differ mainly in the source; F1 separates them
  all from classical (Sundberg, Thalen and Popeil, J Voice 2012; abstract). Pressures of 40..50 cm H2O against about 20
  operatic: unverified, from memory.
- **Soul against music theatre** (6 singers): music theatre's subglottal pressure 0.84 of soul's yet 3.7 dB louder
  (Leq), so soul uses firmer adduction; MFDR higher in soul; mean tone length 345 ms in soul against 670 ms in music
  theatre (Hallqvist, La and Sundberg, J Voice 31, 2017; full). Its introduction summarises Borch and Sundberg (J Voice
  2011, one male singer): rock high in pressure, f0 and adduction, Swedish dance-band singing low on all three, soul and
  pop between.
- **One singer, four styles**: on a phonation map classical was flow-like, pop and jazz neutral to flow, blues pressed
  (Thalen and Sundberg, Logoped Phoniatr Vocol 26, 2001; abstract; its CQ and pressure numbers unverified). NAQ (the
  normalised amplitude quotient) explains about 73 % of perceived pressedness across classical, pop, jazz and blues
  (Sundberg, Thalen, Alku and Vilkman, J Voice 18, 2004; abstract).
- **Country**: estimated subglottal pressures mostly under 45 cm H2O, up to 59, and lower level than classical singers
  at a given pressure (Cleveland, Stone, Sundberg and Iwarsson, J Voice 11, 1997; abstract); speech and singing share
  their source characteristics (Sundberg et al., J Voice 13, 1999; abstract).

**Read by:** H1-H2 (negative or near 0 in belt), the alpha ratio and tilt (higher), the strongest harmonic (H2..H4),
the centroid; `voice_measure.mjs` has them all. CQ itself needs an EGG; none of the open references has one.

### 2.4 Breathy and intimate singing, close to the microphone

- Open quotient: 0.3..0.8 in M1 (chest), 0.5..0.95 in M2 (head, falsetto) in classically trained singers (Henrich et
  al., JASA 2005; abstract).
- From non-breathy to breathy (two singers, breathiness rated 0..4): EGG open quotient 0.53 to 0.65; CPPS 19.0 to 9.7
  (Angelakis, Kotsani and Georgaki, Sensors 21, 2021; full).
- The microphone's proximity effect, from practitioners (search excerpts, secondary): a cardioid dynamic microphone at
  5 cm lifts about 10 dB near 125 Hz; "up to 16 dB" in one vendor's note. No peer-reviewed number was found.
- H1-H2 and HNR of pop "airy" singing in particular: not found. A breathy H1-H2 of +10 dB or more against 0 or less for
  a pressed voice is unverified, from memory.

**Read by:** H1-H2, HNR (in particular over 2 kHz) and the aspiration's pulsing in `voice_measure.mjs`; the LTAS's
lowest band in `voice_style.mjs` (proximity).

### 2.5 Fry and creak; onsets

- Creak runs about 40..90 Hz, with reported extremes of 11 and 92 Hz (Davidson 2021's review of Hollien and Michel
  1968; secondary).
- Listeners rated a female singer more expressive with fry, a male singer less (Nix and Parrott, ASA 2016; secondary).
  In 168 commercial songs of one Asian pop market, fry is an annotated technique and most instances last under 1 s
  (Yamamoto, Nam and Terasawa, ISMIR 2022; full). A measured prevalence of creaky onsets in Western pop was not found.
- The vocal attack time is sensitive to the onset's type; aspirated onsets give a larger one (Watson, Baken and Roark,
  J Voice 30, 2016; abstract). Typical values of a few ms to 10 ms, negative for a hard glottal attack: unverified.

**Read by:** `voice_style.mjs`'s creak before the tone (a second pitch track for 25..140 Hz where the main track hears
no voice), and `voice_measure.mjs`'s attack and the sound before the tone.

### 2.6 Scoops, falls, bends, blue notes, runs

- **Scoops** (occasional singers, 2145 tones): 58..74 cents at the start of a tone; 57..159 cents at its end, a downward
  end-scoop toward a lower next note averaging 159; both within the first or last 220 ms of a 900 ms tone, exponential
  approaches (rate about 6.8 a second); listeners weight end scoops more (Larrouy-Maestri and Pfordresher, "Pitch
  perception in music: do scoops matter?", J Exp Psychol: Human Perception and Performance, 2018; full).
- **Note transients** in quartets: about 120 ms of quick pitch movement at each note's start and end, a falling
  transient at every note's end (Dai and Dixon, JASA 146, 2019; abstract).
- **Pop technique counts** (168 songs, Yamamoto et al. 2022, full): scooping the commonest technique (at least 29 a
  singer in the annotated sections), then vibrato, bends and drops; a technique lasts 0.4 s on average, mostly 0.1..1 s.
- **Blue notes**: in 15 early blues recordings, pitch clusters at 319, 583 and 1038 cents above the tonic, and a
  "neutral third" (Cutting, Empirical Musicology Review 2019; secondary).
- **Melisma** (gospel, R&B runs): no measurement of note rates was found. Unverified.

**Read by:** `voice_measure.mjs`'s onset scoop and settling (the first note) and transitions; `voice_style.mjs`'s
onsets and ends of every phrase (scoops from below and above, fall-offs of 100 cents and more) and its runs (five or
more notes each under 0.3 s, moving on, in notes a second).

### 2.7 Registers, flips, yodel

- Yodel's upper note shows a drop in EGG contact quotient (a register change); professional yodellers had faster
  transitions and steadier pitches than classical or untrained singers (Echternach and Richter, Logoped Phoniatr Vocol
  35, 2010; abstract: no times given).
- The ventricular folds move in yodel, growl, shout and glides across the registers (Bailly et al., JSLHR 57, 2014;
  abstract).

**Read by:** nothing yet. A register flip shows as a jump in H1-H2 (and the alpha ratio) at a pitch change; a measure
of that is a candidate for `voice_style.mjs`, not written.

### 2.8 Growl, rasp, distortion

- **Rock "dist"** (one singer): 90..96 dB at 0.3 m; subglottal pressure 20..43 cm H2O, doubling it raising the level
  by only 2.3 dB; the aperiodicity a low-frequency modulation of the glottal pulses' amplitude by supraglottal mucosa
  (Borch, Sundberg, Lindestad and Thalen, Logoped Phoniatr Vocol 29, 2004; abstract).
- **Period doubling by the ventricular folds** at exactly f0/2, damping every second pulse (Lindestad et al., J Voice
  2001, on a bass throat-singing style; abstract); its physiology (Bailly, Henrich and Pelorson, JASA 127, 2010;
  abstract).
- **Aryepiglottic trilling** is irregular and largely independent of the glottal f0; its rate rises with constriction
  (Moisik, Esling and Crevier-Buchman, JASA 127, 2010; abstract). Vocal and aryepiglottic folds co-oscillate
  harmonically or at f0/2 in growl (Sakakibara, Fuks, Imagawa and Tayama, ISMA 2004; secondary).
- **The effects, by laryngoscopy**: distortion is the ventricular folds vibrating; growl the arytenoids against the
  epiglottis; rattle the arytenoids against each other (Aaen, McGlashan and Sadolin, J Voice 34, 2020; abstract). They
  change the spectrum in bands from 0 to 3.5 kHz and over 12 kHz, leave the EGG's contact quotient mostly unchanged,
  and change HNR and CPP (Aaen et al., J Voice 38, 2024; abstract).
- **Metal growl**: more airflow, level and pressure than clean phonation, less adduction (Guzman et al., J Voice 33,
  2019; abstract).
- Modulation rates in Hz, other than f0/2: not found.

**Read by:** `voice_style.mjs`'s period-two alternation (the power repeating every two periods, inverted, against the
periodic part; noise cancels out of it) and `voice_measure.mjs`'s HNR, jitter and shimmer.

### 2.9 Rhythm, consonants, vowels

- Classical: accompanists most often align with the singer's vowel onset, not the consonant (Sundberg and
  Bauer-Huppmann, "When does a sung tone start?", J Voice 21, 2007; abstract).
- Pop: in 88,357 separated vocal stems (1965..2010), singers outside rap anticipate the beat, especially on beats 1 and
  3; rap is late; the anticipation shrank over the decades (Georgieva et al., TISMIR 9, 2026; abstract level, no ms).
- Soul's tones are half as long as music theatre's (345 against 670 ms; Hallqvist et al. 2017, above).
- Country's sung formants match the singers' speech (Stone et al. 1999, above).
- Diphthong timing and vowel formants in pop against classical: no study found.

**Read by:** `voice_style.mjs`'s notes a second, note lengths, voiced share and gaps; `voice_measure.mjs`'s words
(gaps, F2 into the vowel).

### 2.10 Compression and the close microphone

All from practitioners (search excerpts; secondary): crest factor of whole mixes 12..15 dB in sparse sections, 9..12 in
dense ones, about 5 (even 3) in modern loud pop; vocal compression 2:1 to 4:1 for control, higher for an upfront sound;
attacks under 2 ms flatten consonants; about 1 dB of the vocal's dynamics left with heavy compression, 4 dB with light.
No peer-reviewed measurement of a compressed lead vocal's crest factor was found.

**Read by:** `voice_style.mjs`'s crest factor, loudness range (400 ms levels, 10th to 95th percentile) and the notes'
level spread.

### 2.11 Doubles, harmonies, ad-libs

- Singing duos: mean absolute asynchrony about 56..60 ms (SD within a performance 38..42 ms); the first note 52 ms with
  sight of each other, 83 without; string quartets' SD 24..28 ms (D'Amario, Daffern and Bailes, Frontiers in Psychology
  9, 2018; full).
- Unison pitch scatter: listeners tolerate about 14 cents SD and prefer 0..5 (Ternstrom, J Voice 7, 1993; abstract).
- Practitioners (secondary): artificial double tracking 20..40 ms late, detuned +-2..6 cents; a double mixed 3..10 dB
  under the lead.

**Read by:** nothing on a single voice. A double shows in a stereo file as a low L/R correlation (the ccMixter
manifest lists it) and on a mono one as a raised HNR floor and a comb in the LTAS; not measured.

### 2.12 Pitch correction as a style

- The best-known commercial corrector's manual (read in full): the retune time is in ms; 0 gives instant changes and
  removes vibrato and every deviation; 10..50 ms is "typical for more natural sounding pitch correction"; a "humanize"
  control slows the retune only on the sustained part of long notes. One of its products' knob steps are 3, 20, 100
  and 400 ms (secondary).
- Detecting it: a network on mel spectrograms flagged a heavily processed track in about 89 % of segments and an
  acoustic one in about 0 % (Gohari, Bestagini, Benini and Adami, "Spectrogram-based detection of auto-tuned vocals",
  arXiv 2403.05380, WIFS 2024; secondary). Its authors knew of no earlier work.

**Read by:** `voice_style.mjs`'s tuning: the held notes' distance from an equal-tempered grid at the singer's own
offset, the share of their frames within 10 cents of it, the pitch's SD about a line through each note (a hard-tuned
note has under 2 cents; its synthetic test 0), and the note-to-note time.

### 2.13 Intonation, perturbation

- Unaccompanied singing, 24 singers: median note error 19 cents; median drift 11 cents over about 50 s (Mauch, Frieler
  and Dixon, JASA 136, 2014; abstract).
- Professionals sang a popular song more accurately than occasional singers, except when they used operatic technique
  (Larrouy-Maestri and Morsomme, Logoped Phoniatr Vocol 39, 2014; abstract); without operatic technique, jitter
  0.27..0.31 % against 0.38..0.43 % with it, shimmer about 2.0 against 2.8 %, SNR 24.8..27.3 against 21.4..21.8 dB
  (Larrouy-Maestri et al. 2014, full).
- In CCM, the alpha ratio, F1, F2, shimmer and the amplitude vibrato's rate carried emotion independently of f0 and
  level; the alpha ratio varied less in classical style (Hakanpaa, Waaramaa and Laukkanen, J Voice 35, 2021; abstract).

## 3. Classical, pop and the engine, measure by measure

**What was measured.**
- *Classical phrases*: VocalSet's three sung excerpts, straight and with vibrato, by all 19 singers (the
  countertenor out): 114 recordings.
- *Pop phrases*: the 50 ccMixter lead vocals, whole songs (23 by women, 27 by men, the four untagged sorted by
  pitch).
- *Techniques*: VocalSet's straight, belt, breathy and fry scales and arpeggios, 800 recordings, by both tools.
- *The engine*: the diagnosis's own renders, re-rendered through the wasm in `ui/` (VOX LEAD with each engine and
  type): its sung phrase, straight and with vibrato, and its straight, belt, breathy and fry scales and arpeggios. 384
  renders.

Each singer's median comes first (a ccMixter file counts as its own singer), then the median over singers, with the
interquartile range. The full tables, with ranges and counts, are in the appendix.

### 3.1 The headline: what separates the pop singers from the classical ones

Marks: **m** measured here; **c** cited (section 2); **m+c** both agree. Women and men are given apart where they
differ.

| measure | classical | pop | engine today | |
|---|---|---|---|---|
| **vibrato extent**, half p-p, where on | 72 cents (women), 57 (men) | 35 (women), 30 (men); jazz 32..37, Broadway +-78 against operatic +-98 | 37..41 | m+c |
| **vibrato onset** in a held note | 0.00..0.04 s (on from the start, carried through legato) | 0.39 s, a third of the note (women); 0.20 s, a fifth (men); jazz 0.34..0.97 s, up to 1.6 | 0.00 (on from the word's start, carried through legato) | m+c |
| **late vibrato**: held notes whose vibrato starts after 40 % of them | 0.00..0.02 | 0.29..0.32 (by file, from 0 to all) | 0 | m |
| held notes (0.8 s+) with any vibrato | 0.67 (women), 0.91 (men) | 0.57, 0.67; belt: fewer notes and less of each | all or none (the patch's VIB) | m+c |
| share of a held note with vibrato on | 0.56..0.78 | 0.40..0.57; jazz vibrato lasts 1.1 of a note's 2.3..2.6 s against opera's | 0.5 (straight phrase 0, vibrato phrase all) | m+c |
| **vibrato rate** | 5.5 Hz (women), 5.2 (men) | 5.3 (women), 4.8 (men); literature: no consistent difference (5.3..6.2 either way) | 5.9..6.0 | m+c |
| vibrato regularity | cycle-to-cycle rate CV about 7 % (opera) | 12..16 % (jazz) | 4.0..4.4 % (the diagnosis) | c |
| **onset scoop**, its size either way | 53 cents (women), 65 (men) | 90 (women), 110 (men); occasional singers 58..74 at a tone's start | 10..14 | m+c |
| onsets from 50+ cents below / above | 0.27..0.34 / 0.20..0.28 | 0.42..0.44 / 0.24..0.29 | KLATT, FOF, CUBE 0.25..0.29 below, none above; TUBE the reverse | m |
| the onset settles within 20 cents | 83..110 ms | 100..115 ms; scoops within 220 ms | 10..47 ms | m+c |
| **fall-offs**: phrase ends 100+ cents down | 0.27 (women), 0.16 (men) | 0.23 (women), 0.49 (men; median end -97 cents); end scoops 57..159 cents | 0.13..0.38 (the release's tail, not a gesture) | m+c |
| runs (five or more fast notes) a minute | 1.4..2.5 | 3.5 (women), 8.2 (men), at about 8 notes a second | none | m |
| **note length**, median | 520..544 ms | 210..278 ms; soul's tones 345 ms against music theatre's 670 | 500..630 (the same excerpt) | m+c |
| notes of 1 s or more | 0.17 | 0.01..0.05 | 0.17..0.26 | m |
| voiced share of the sounding time | 0.95..0.96 | 0.80..0.82 | 0.95..0.96 | m |
| held notes within 10 cents of the semitone grid (share of frames) | 0.25..0.31 | 0.22..0.31 (no sign of hard pitch correction in these takes) | 0.54..0.58 | m |
| held notes off the grid, abs | 13..17 cents | 14..20; unaccompanied singers' median note error 19 cents | 8..16 | m+c |
| in-note pitch SD about a line (vibrato included) | 34..36 cents | 19..27 | 15 | m |
| **singer's formant** (strongest harmonic 2.5..3.5 kHz against the strongest), frame median | -19 dB (women), -15 (men) | -28 for both; no singer's formant in pop and country LTAS | -32..-39 | m+c |
| SPR (strongest 2..4 kHz against the strongest under 2 kHz) | -18 (women), -11 (men) | -26, -25 | -30..-35 | m |
| alpha ratio, frame median | -5.9, -4.9 dB | -14.4, -14.5 | -12.6..-15.0 | m |
| LTAS peak, 2..5 kHz | 2.5 kHz | 2.0..2.3 kHz: no peak (the LTAS falls from 2 kHz); the literature's pop peak near 3.5 kHz did not show in these takes | 2.2..2.9 kHz | m (c disagrees) |
| LTAS 0..1 kHz against all | -1.6..-2.1 dB | -0.5 (more of the energy low: a close microphone's proximity, and softer singing) | -0.2..-0.6 | m |
| H1-H2, frame median | +5.0 (women), -2.8 (men) | +7.6, +2.6 | KLATT, TUBE, FOF 16.5..18.0; CUBE 8.3 | m |
| centroid | 770..864 Hz | 428..458 Hz | 602..668 | m |
| crest factor | 17..18 dB | 18 (13..25 by file): these takes are not compressed; a released pop vocal is (practitioners: about 1..4 dB of dynamics left) | 12.6..15.0 | m (c: production) |
| loudness range (400 ms levels, 10th to 95th percentile) | 14..16 dB | 18..19 | 3.7..6.4 | m |
| period-two alternation: frames over -12 dB | 0.08..0.19 | 0.05..0.14: no more rasp than the classical singers (none of the takes is a rock scream) | 0.02..0.09 | m |
| creak before a phrase's tone (share of onsets) | 0.18..0.23 (the detector's floor: section 6) | 0.33 (women), 0.18 (men) | 0..0.06 | m |
| closed quotient (EGG) | 0.29..0.38 (female opera) | belt 0.44..0.53, over 0.52 its threshold | - | c |

**Reading.** The pop singers differ from the classical ones most in **time**, not in timbre: notes half as long, a
fifth of the sounding time unvoiced (consonants and breaths), vibrato half as wide, arriving later in the note (a third
of the way in for the women) and missing from more notes, scoops nearly twice as large and more often from below, more
fall-offs at phrase ends (the men's every other phrase), and more short runs. Their timbre is **darker and breathier
than the classical singers'**, not brighter: no singer's formant (-28 dB against -15..-19), 9..10 dB less alpha ratio,
H1-H2 higher, centroid near half. That is what the literature says of the ring, but not of pop's brightness: the
literature's pop peak near 3.5 kHz did not appear, and these are amateurs singing softly into a close microphone at
home, not belters. Their dynamics are wide (they are dry takes); a released pop vocal is compressed afterwards.

**The engine today** sits nearer pop than classical on brightness (its singer's formant and alpha ratio are as low as
or lower than the pop singers'), but it does none of pop's **time** things: its vibrato is on from the word's start
and carried through legato notes, at one width, on every note or none; its scoops are a fifth to a tenth of either
group's and settle at once; it has no runs or gestures of its own; its notes sit twice as often on the semitone grid
as any singer's; its level hardly moves (a loudness range of 4..6 dB against 14..19). Its H1-H2 (16..18 dB for KLATT,
TUBE, FOF) is far over both groups'.

### 3.2 Belt, breathy and fry: VocalSet's techniques against each singer's own straight singing

Each singer's technique minus their own straight scales and arpeggios (`voice_measure.mjs`; 19 singers; median [IQR],
and how many of the 19 moved that way):

| measure | belt - straight | breathy - straight | fry - straight |
|---|---|---|---|
| H1-H2 | -1.0 dB [-5.6, 0.8]; down in 13 | +6.7 [2.4, 9.1]; up in 16 | +0.5 [-7.4, 6.6] |
| alpha ratio | **+6.7 dB** [3.6, 12.2]; up in 18 | -6.3 [-12.8, -2.2]; down in 16 | +1.5 [-5.0, 4.3] |
| tilt to 5 kHz | +3.5 dB/oct [2.1, 4.9]; up in 19 | -1.6 [-2.6, 0.2] | +0.2 |
| singer's formant | +7.5 dB [1.3, 12.8]; up in 18 | -14.1 [-20.1, -2.8]; down in 18 | -6.5 [-9.9, 2.6] |
| SPR | +5.8 dB [0.5, 13.4]; up in 16 | -11.5 [-16.7, -4.0] | -3.6 |
| centroid | **+473 Hz** [249, 561]; up in 19 | -249 [-346, -100]; down in 18 | +27 |
| strongest harmonic | +1 (H2..H4); up in 15 | -0.5 (H1); down or level in 19 | 0 |
| HNR | -6.4 dB [-10.6, -4.9]; down in 18 | -0.4 [-6.1, 4.0] | -5.5 [-12.3, -2.8]; down in 17 |
| jitter, local | +0.17 % | -0.02 | +0.70 [0.17, 1.08]; up in 18 |
| note-to-note 20..80 % | +30 ms | +22 ms | -8 |

The belt numbers are the literature's belt: a weaker fundamental, H2..H4 strongest, a much brighter, flatter spectrum;
and the 2..5 kHz LTAS peak moves up, to 3.06 kHz against straight's 2.85 (the appendix's technique table), the
direction of the literature's pop and twang peak. These classical singers' belt keeps a wide vibrato (present on
nearly every held note, 56..62 cents), which the literature says music-theatre belters use less.

**The engine's belt** (EFFORT 100, RD 0.45) already lands on the real belt's spectrum: alpha ratio -4.7..-2.3
against -2.3, singer's formant -19.7..-14.4 against -13.6, centroid 846..1202 against 1172 Hz. Its **breathy** does
not: H1-H2 4..24 dB against 6.3 (KLATT and FOF hoot, as the diagnosis found), and its **fry** falls apart (voiced
share 0.2..0.4 against 0.84; in-note pitch SD 31..292 cents against 18).

## 4. STYLE: a profile of the same singer

### 4.1 The idea

A style is not another voice. The singer model is one (a glottis, a tract, a pitch with its dynamics); a style is how
that singer uses it: where the vibrato goes, how notes start and end, how long the vowels are against the consonants,
how pressed the source is, whether the tract rings, and the production after the voice. The voice type (TRACT LENGTH,
range) stays apart: a pop alto and a classical alto have the same tract.

The repo already has the mechanism. The composer's vocal styles in `ui/cast.json` (section 27 of the spec) each set
the VOICE operator's section 21 keys by name (`sing`), the vibrato's depth (`speech.vib`) and the operator's breath and
consonants (`op`); `castVoice` in `ui/stellate.js` writes them. So the proposal is:

1. a **CLASSICAL** profile, which the classical fit now under way defines (the diagnosis's targets);
2. a **POP** profile, written as its differences from CLASSICAL (4.2), so that it moves with the fit;
3. **sub-style** profiles as differences from POP (4.3), which the casting styles then build on (each style keeps its
   own colour: range, tract length, nasal, the choir behind);
4. the **new parts** (4.4), without which several of the differences cannot be set at all.

Today's casting styles lean the wrong way on two points the measurements and literature agree on: the pop styles set
RING high (POP 50, DIVA 60, ARENA 60, BELT 65), which is the classical singer's formant that pop singers lack (3.1:
-28 dB against -15..-19; 2.2), and COUNTRY's twang is NASAL 45, which the twang literature does not find (2.2: twang is
the epilarynx and the formants, F1 and F2 up). Their vibratos are all one shape (a delay of 250..500 ms from the word,
then on).

### 4.2 POP against CLASSICAL

Today's values are `M.SING_DEFAULTS` (`ui/model.js`) and VOX LEAD's `speech.vib` 80. The CLASSICAL column is the
direction the diagnosis set for the classical fit (docs/VOICE-MEASURED.md section 3), stated as the measured targets;
POP is stated as measured targets too, with today's parameter where it can reach them. A target of "measured X" is to
be fitted with `voice_style.mjs` and `voice_measure.mjs`, not set by hand.

| key (range) | today | CLASSICAL (target) | POP (target) | source |
|---|---|---|---|---|
| `speech.vib` (0..100; today about 0.48 cents of half extent a unit, VOX LEAD's 80 measuring 37..41) | 80 | half extent about 68 cents (women 72, men 57): over today's range, which the classical fit rescales | **about half of CLASSICAL**: 30..35 cents, `vib` about 65 on today's scale | 3.1 m; Kuhlewind 2014, Manfredi 2015, Stone et al. 2003 |
| `vibRate` (3..9 Hz) | 5.5 (measures 5.9..6.0) | about 5.1..5.5 measured | **the same as CLASSICAL** (5.3 women; literature: no consistent difference) | 3.1 m; 2.1 |
| `vibDelay` (0..2 s) | 250 ms from the word | about 100 ms at a fresh onset; carried through legato notes (as today) | 300..400 ms, and **VIB LATE** about 35 (new, 4.4.1): onset a third of the note, restarted on each note | 3.1 m: onset 0.20..0.39 s, 0.19..0.33 of the note; jazz 0.34..0.97 s |
| VIB CHANCE (new, share of held notes with vibrato) | 1 (all) | about 0.9 | **about 0.6** | 3.1 m: 0.57..0.67 against 0.67..0.91; belt fewer (Becker and Watson) |
| `vibReg` (0..100) | 60 | 20..30 | **about 20** (as irregular or more) | jazz cycle CV 12..16 % against 7 % (Manfredi 2015) |
| `scoop` (0..100: 2.5 semitones at 100) | 15 (measures 10..14 cents) | measured 53..65 cents either way | **measured 90..110 cents**, about 45 % of onsets from below and 25 % from above (the direction needs 4.4.2) | 3.1 m; Larrouy-Maestri and Pfordresher 2018 |
| onset settling (the scoop's approach) | 10..47 ms | 83..110 ms | **100..115 ms** (a slower approach than today's: an exponential near 6.8 a second) | 3.1 m; Larrouy-Maestri and Pfordresher 2018 |
| FALL (new, 4.4.2: share of phrase ends falling 100+ cents) | none as a gesture | 0.15..0.25 | **0.25 (women)..0.5 (men)**, about a semitone; end scoops 57..159 cents | 3.1 m; 2.6 |
| `legato` (0..100) | 50 | 70..85 (long, joined notes) | **35..45**: notes half as long (210..280 ms against 520..540) | 3.1 m; Hallqvist et al. 2017: 345 against 670 ms |
| `diction` (0..100) | 50 | 40..50 | **70..80**: a fifth of the sounding time unvoiced (0.80 voiced against 0.95) | 3.1 m |
| `singRing` (0..100) | 15 | high: singer's formant -15..-19 dB | **0..10**: singer's formant -28 dB; TWANG (new) for any brightness | 3.1 m; Borch and Sundberg 2002; Cleveland et al. 2001 |
| `rd` (0.3..2.7) | 0.8 | by type (the fit) | **0.9..1.0**: H1-H2 about 3..5 dB over CLASSICAL's | 3.1 m: +7.6 / +2.6 against +5.0 / -2.8 |
| `effort` (0..100) | 50 | 50..75 | **45..60** (softer: alpha ratio 9..10 dB under CLASSICAL's) | 3.1 m |
| `breath` (operator, 0..100) | VOX LEAD 26 | 5..10 | **15..20** | 3.1 m (H1-H2, the darker spectrum); 2.4 |
| FRY ON (new, 4.4.3) | none | none | **on 10..15 % of phrase onsets, 40..80 ms** (women) | 3.1 m: creak before the tone 0.33 against the classical floor of 0.18..0.23 |
| DOUBLE (new, 4.4.7) | equal singers | none (a soloist) | **one double at -6 dB, 20..40 ms late, +-5 cents** (where the arrangement wants it) | 2.11, practitioners |
| level range | 4..6 dB (the AGC) | 14..16 dB loudness range | the voice **as wide as a dry take** (18 dB), then a **COMPRESSOR insert** (3:1..4:1, attack 5..10 ms) down to about 6..8 dB | 3.1 m; 2.10 practitioners |
| `just`, `blend`, `scatter`, `spread` | 0, 50, 40, 20 | the choir's business | unchanged (a pop lead is one singer) | - |

### 4.3 The sub-styles

Each as its differences from POP (an empty cell: as POP). The casting styles of `ui/cast.json` that would build on
each are named in the first row. Values are proposals to fit, not settings that were heard.

| | INTIMATE | BELT | SOUL | ROCK | TUNED | COUNTRY |
|---|---|---|---|---|---|---|
| casting styles on it | SMOOTH, AIRY, SMOKY, WHISPERED, CROONER | BELT, DIVA, ARENA | SOUL, GOSPEL, BLUES, FALSETTO | ROCK, GRUNGE, PUNK, METAL TENOR | TUNED, IDOL | COUNTRY, OUTLAW, FOLK |
| what it is | breathy, close, quiet | chest voice, loud, H2 strong | scoops, runs, grit, a wide late vibrato | pushed, rasp, fry edges | hard pitch correction | speech-like, twang, the cry |
| `rd`, `effort` | rd 1.3..1.6, effort 25..35 | rd 0.45..0.55, effort 90..100 | rd 0.6, effort 75..85 | rd 0.5..0.6, effort 80..90 | | rd 0.7, effort 60 |
| `breath` | 40..55 | 5..10 | 10..15 | 15..25 | 10 | 15 |
| `open` (F1) | | +30..+50 (F1 up to 2 f0 and 1.1..1.2 kHz, the mouth wide) | +10..+20 | +10..+20 | | |
| `singRing` / TWANG (new) | 0 / 0 | 10..20 / 40..60 | 10..20 / 30 | 10..20 / 40 | 10 / 20 | 0..10 / 50..70 (and `nasal` 10..15, not 45) |
| vibrato depth, VIB LATE, CHANCE | 15..25 cents, 50, 0.4 | 30..40 cents, 50, 0.5 | 40..55 cents, 40, 0.8 | 15..30 cents, 60, 0.4 | 0 | 25..30 cents, 40, 0.6 |
| scoop (measured, either way) | 60..90 | 60..90 | 120..200, mostly from below | 80..120 | 0 | 90..130 |
| FALL (share of phrase ends) | 0.3 (into breath) | 0.2 | 0.5 | 0.5 | 0 | 0.4 |
| RASP (new) / `growl` | 0 / 0 | 0 / 0 | 10..20 on loud notes / 10..15 | 30..60 (f0/2 or free) / 10..20 | 0 / 0 | 0 / 0 |
| FRY ON / OFF (new) | some onsets and ends, 60..120 ms | none | some onsets, 50 ms | onsets, 50..100 ms | none | some ends |
| TUNE / RETUNE (new) | 0 | 0 | 0 | 0 | 100 / 0..10 ms | 0 |
| FLIP (new) | | | on some leaps | | | on some leaps (the cry) |
| `legato`, `diction` | 60, 60 | 45, 85..90 | 50, 75 | 30, 85 | 100, 80 | 40, 80 |
| DOUBLE | -8 dB, 20..40 ms (into the wash) | none | none (the choir behind) | -6 dB on choruses | -3 dB, 10..20 ms | none |
| the chain | a low shelf for proximity (+6..10 dB near 120 Hz), compressor 4:1 | compressor 3:1 | compressor 3:1 | drive (`patch.drive`), compressor 4:1 | compressor 4:1 | compressor 3:1 |
| sources | 2.4: OQ 0.53 to 0.65, CPPS 19 to 10; 3.2 breathy: H1-H2 +6.7, alpha -6.3 | 2.3; 3.2 belt: alpha +6.7, centroid +473 Hz, H1-H2 -1, H2..H4 strongest; Titze et al. 2011: F1 1.1..1.2 kHz; Becker and Watson: less vibrato | 2.3: firmer adduction, 345 ms tones; 3.1 m: scoops, runs (8 a second); 2.6 | 2.8: dist, ventricular f0/2, aryepiglottic irregular | 2.12: retune 0 ms the effect | 2.2: twang F1, F2 up, no singer's formant, sung formants as spoken; 2.7: yodel, flips |

**What this cannot yet say.** No measured rock, soul, belt-pop or tuned reference was obtained (1.2), so those
columns rest on the literature and on VocalSet's classical-singer belt; their numbers are where to start a fit, not
where to end. INTIMATE and POP rest on the ccMixter takes, which are mostly of this kind.

### 4.4 New parts

What no setting of today's parameters can do. Each is sketched against the code as it is at this commit; the classical
fit now changing `Speech.cpp` will move line numbers but not the functions named. CPU is per singer, against a singer's
present cost (a TUBE singer is the dearest: a waveguide of about 48 sections at 96 kHz; KLATT and FOF a few
resonators).

**4.4.1 Late vibrato, placed in the note** (2.1: onsets of 0.3..1 s, vibrato on a smaller share of each note, none under
about 0.5 s; "straight, then vibrato").
- Today: `Choir::period` opens the vibrato with `smoothstep((ageMs - c.vibDelay) / 350)`: a fixed delay from the
  word's start, the same for every note, and `ageMs` carries on through legato words (`Choir::start`), so the
  vibrato, once in, stays in through a legato line: measured, the engine's held notes have it from their first
  window (3.1). VIB DELAY of 600 ms already gives "straight, then vibrato" on a long note sung fresh and none on a short
  one; what it cannot do is place the vibrato by the note's length, restart it on a legato note, vary it, or leave it
  off some notes.
- The part: **VIB LATE** (0..100), the onset as a share of the note's length, `onset = max(vibDelay, late/100 x
  noteLen)`, and a per-note random spread of the onset (about +-20 %, from the singer's own generator), with the rise
  time (now 350 ms) proportional to what is left of the note. `noteMs` (not `ageMs`) drives it so a legato note
  restarts it. The note's length is known when the sequencer plays it (the pattern's `l`, passed in `ChoirSetup`
  beside `note`); played live, no length is known, and VIB LATE falls back to VIB DELAY. **VIB CHANCE** (0..100):
  the share of held notes given vibrato at all, drawn per note (pop 0.57..0.67 against classical 0.67..0.91, 3.1).
- CPU: none (per period).

**4.4.2 Gestures chosen per note: scoop up or down, fall-off, bend** (2.6: scoops of 58..74 cents at a tone's start and
57..159 at its end, within 220 ms; the commonest technique in pop; fall-offs at phrase ends).
- Today: SCOOP starts every fresh note `scoop x 2.5 / 100` semitones below (`Choir::start`, `scoopNow`), legato notes
  none; the release (`Choir::release`) fades the level and leaves the pitch.
- The part: a gesture per note from three numbers of the style (how often, how big, which way) and a per-note draw:
  a scoop from below or above, a **FALL** at the release (the pitch target lowered by 1..5 semitones over 100..300 ms
  as the level fades: in `release()`, a `fallSemis` the second-order system follows), and a **BEND** (a slow rise of
  20..50 cents into a long note's middle: the blue-note inflection, 2.6). The sequencer's notes may also carry one (a
  step flag beside `g`, the slide): a written fall wins over the drawn one.
- CPU: none.

**4.4.3 Fry and breath at the edges** (2.5: creak is 40..90 Hz and steady, a pop ornament at onsets and phrase ends,
mostly under a second).
- Today: FRY (`Choir::period`) draws every period at random from f0 / (1 + fry x (1.2..3)) for the whole note; the
  diagnosis already found it falls apart into noise (voiced share 0.13..0.42 against 0.84 real).
- The part: **a creak rate** (45..70 Hz, set per note from the singer's seed, jittered a few % a period) used for a
  **FRY ON** time at a phrase's onset (0..150 ms, then the period glides up to the note over about 40 ms) and a **FRY
  OFF** time at its release (the level falling, the period stretching to the creak rate). The same rate serves FRY
  held. In `period()`: `f0 = fryMs > 0 ? fryHz x (1 + 0.05 rnd) : f0`, Rd toward 0.35.
- CPU: none.

**4.4.4 TWANG: the epilarynx narrowed, the pop way** (2.2: no singer's-formant cluster; a broad 3..4 kHz rise, F1 and F2
higher, a weaker fundamental).
- Today: RING (`singRing`) does the classical thing: `Choir::areaOf` narrows the first five tube sections to 40 % and
  widens the pharynx; `Choir::shapeFrame` draws F3, F4, F5 to 2650, 2950, 3300 Hz and narrows their bandwidths. The
  pop styles in `ui/cast.json` reach for RING (POP 50, DIVA 60, ARENA 60) and for NASAL (COUNTRY 45), neither of which
  is what the literature finds in pop.
- The part: **TWANG** (0..100). In the tube (`areaOf`): the epilarynx narrowed (to about a sixth of the pharynx, as
  RING) and also the lower pharynx narrowed and the mouth widened (the megaphone shape of Saldias et al. 2021), F1 up
  through OPEN's gradient. In RESON and FOF (`shapeFrame`): F1 x 1.1, F2 x 1.08 (Sundberg and Thalen 2010: both up),
  F4 and F5 drawn toward 3.4 and 3.9 kHz with wider bandwidths than RING's (a broad lift, not a peak), and Rd x 0.85
  (a greater closed quotient). RING stays the classical ring; a pop profile sets RING low and TWANG up.
- CPU: none (the frame's formants or the tube's areas, already recomputed when they move).

**4.4.5 RASP: a source above the glottis** (2.8: ventricular folds at f0 / 2 in distortion, aryepiglottic folds
irregular and independent of f0 in growl and rattle; HNR down, energy changed from 0 to 3.5 kHz).
- Today: GROWL makes every other period 10 % longer, 55 % weaker and laxer (`period()`); it is the ventricular
  doubling only, and strictly periodic. FRY's random periods and `patch.drive` (a waveshaper after the voice) do the
  rest of today's rasp.
- The part: **RASP** (0..100) with a **RASP RATE** choice (f0 / 2 locked, or free at 40..120 Hz): a second valve
  above the glottis that modulates the glottal flow and the aspiration multiplicatively, per sample, in `Choir::run`:
  `src x (1 - d (1 + sin phi) / 2)`, `aspN x (1 + 2 d (1 + sin phi) / 2)`, phi advanced at the rate with a random walk
  (irregular: the aryepiglottic case), d = RASP / 100; plus turbulence noise gated by the same valve (its closing
  edges), high-passed at 1 kHz. In the tube the valve is better as an area: the epilarynx's first section narrowed and
  opened by `d (1 + sin phi) / 2` each block, so the tube makes its own noise (its jet over the critical velocity).
- CPU: one sine (a table read), a random number and two multiplies per sample: a few % of a KLATT singer, under 1 %
  of a TUBE singer. In the tube, the area's change per block re-runs the junctions' coefficients for one section.

**4.4.6 TUNE: pitch correction with a retune time** (2.12: 0 ms is the effect, 10..50 ms natural correction; vibrato
removed at 0).
- Today: SNAP exists only as a character's flag (a character voice type in `Model.cpp`): the target snapped to the
  semitone before the pitch's dynamics (`Choir::control`), the vibrato turned off, OVERSHOOT and LEGATO zeroed. It
  cannot be partial, keeps no key, and cannot be chosen for an ordinary singer.
- The part: **TUNE** (0..100, the amount) and **RETUNE** (0..400 ms) on the singer, applied to the pitch the singer
  actually sings (after vibrato, drift and scoop), per period in `period()`: `err = nearest(semis) - semis` (the
  nearest note of `ChoirSetup`'s `key` and `scale`, chromatic when none), `s.tuneOff += (err - s.tuneOff) x (1 -
  exp(-T / retune))`, `semis += tune / 100 x s.tuneOff`. At RETUNE 0 the output steps to each note and the vibrato
  vanishes, the jump at a note change audible as the effect; at 20..50 ms it corrects drift and keeps the vibrato.
  A HUMANIZE amount slows the retune on the held part of long notes (the manual's own control).
- CPU: none (per period).

**4.4.7 DOUBLE: a second take, not a second singer of a choir** (2.11: doubles 20..40 ms late, +-2..6 cents, 3..10 dB
under; duos 56..60 ms apart).
- Today: a VOICE operator sings one to four singers sharing its controls; SCATTER spreads their onsets (median 10 + 50
  x SCATTER / 100 ms), SPREAD their onset pitch, BLEND how alike they are, STAGE their pan. POP in `ui/cast.json`
  says "doubled" and gets BLEND 80; the singers are equal in level.
- The part: little. A **DOUBLE** level (the second and later singers' gain against the first, 0..-12 dB) and a
  **DOUBLE TIME** (a lag drawn per note, 15..45 ms, the second singer's onsets and its word timing late by it). Each
  double keeps its own drift and vibrato phase, which the choir already does. Stacked harmonies are the existing
  HARMONY; ad-libs are the composer's, not the voice's.
- CPU: one more singer each (a TUBE lane is already there when the operator sings two to four).

**4.4.8 A FLIP: the register broken on purpose** (2.7: yodel and the country "cry": a quick change of register at a
pitch change).
- Today: FLIP exists as a character's (two quick turns up and back in the note's first 240 ms, `Choir::control`); the
  register itself (Rd, H1) changes only smoothly with pitch (the head factor in `period()`).
- The part: on a note change across a set pitch (or on a flagged note), Rd jumps to the falsetto side (x 1.8) and back
  over 30..60 ms, with a pitch overshoot of 50..150 cents and a level dip of 3..6 dB: the crack heard as a "cry".
- CPU: none.

**Not a new part.** Compression and the close microphone: the machine has a COMPRESSOR insert (section 17) and EQ;
a pop vocal chain is a preset (a 3:1..4:1 compressor with an attack of 5..10 ms and a release near 100 ms, a low shelf
for proximity in the intimate style), checked by `voice_style.mjs`'s crest factor and loudness range against table
3.1. Runs and riffs: the notes are the sequencer's (WORDS' melisma sings several notes on a syllable); the voice
needs only to move fast enough between them, which LEGATO already sets (the measured 20..80 % time is about 48 ms).

### 4.5 The parts, in short

| part | what it adds | where | CPU per singer |
|---|---|---|---|
| 4.4.1 VIB LATE, VIB CHANCE | vibrato placed by the note's length, per note, on some notes only | `Choir::period` (the envelope), `ChoirSetup` (the note's length) | none |
| 4.4.2 gestures: scoop either way, FALL, BEND | per-note pitch gestures at the onset, the release and the middle | `Choir::start` (`scoopNow`), `Choir::release`, `Choir::control` | none |
| 4.4.3 FRY ON / OFF, a creak rate | creak at a phrase's edges; a steady fry | `Choir::period` | none |
| 4.4.4 TWANG | the pop brightness: epilarynx and lower pharynx narrowed, mouth wide, F1 and F2 up, a broad 3..4 kHz lift | `Choir::areaOf` (TUBE), `Choir::shapeFrame` (RESON, FOF), Rd | none |
| 4.4.5 RASP | a valve above the glottis, at f0 / 2 or free and irregular, with its noise | `Choir::run` (per sample); TUBE: the epilarynx's area per block | a sine, a random number and a few multiplies a sample |
| 4.4.6 TUNE, RETUNE, HUMANIZE | pitch correction from natural (20..50 ms) to the effect (0 ms), to the key | `Choir::period` (after vibrato and drift) | none |
| 4.4.7 DOUBLE level and time | a second take under the lead | `Choir::start` (the singers' gains and onsets) | one more singer |
| 4.4.8 FLIP (the register) | a deliberate crack: Rd to falsetto and back, an overshoot, a dip | `Choir::control`, `Choir::period` | none |

Everything else in 4.2 and 4.3 is a fit of existing keys (`speech.vib`, `vibRate`, `vibDelay`, `vibReg`, `scoop`,
`legato`, `diction`, `singRing`, `rd`, `effort`, `open`, `nasal`, `growl`, breath) and the existing COMPRESSOR insert.
The new parts need new keys on the VOICE operator (Model.h and M.SING_DEFAULTS, a destination each in Dests.cpp and
M.DESTS, a field on the expanded card): screen and model work for the pass that builds them, not for this one.

## 5. A pop test phrase for listening

**The line**: *"Silver kites above the harbour, stay."* Written for this page; it was not searched against every song
ever released, so check it before it ships in a preset or a demo. Nine sung syllables and a held word. What each part
tests:

| syllable | what it tests |
|---|---|
| *Sil-* | a sibilant onset: the consonant's timing against the beat (pop puts it early, 2.9) |
| *-ver* | an unstressed, short vowel: pop shortens it, classical sustains it |
| *kites* | a hard /k/ onset (a glottal-like attack against a soft one) and a diphthong /ai/: when the glide happens |
| *a-bove the* | quick, speech-like syllables: diction, the voiced share |
| *har-* | an open vowel on a run (four notes, about six a second: 2.6) |
| *-bour,* | a phrase end: a fall-off or a clean stop |
| *stay* | a held note of 2.5 s on a diphthong /ei/: straight, then late vibrato (2.1), the glide at the very end; and room for a fry or breathy offset |

**The melody** (a woman's key; a man's an octave down, or a fourth down for a baritone). In MIDI notes and sixteenths
at 92 bpm (a sixteenth about 163 ms):

| syllable | Sil | ver | kites | a | bove | the | har (a run) | bour | (rest) | stay |
|---|---|---|---|---|---|---|---|---|---|---|
| notes | 64 | 67 | 69 | 67 | 64 | 62 | 64 67 69 67 | 62 | | 60 |
| length (16ths) | 1 | 1 | 3 | 1 | 2 | 1 | 1 each (4 notes, about 6 a second) | 2 | 2 | 16 |

Sung the same notes in every style; only the profile changes. As each style performs it:

| style | how *"Silver kites above the harbour, stay"* is sung |
|---|---|
| CLASSICAL (the reference) | legato, every vowel full; the run sung clean and even; *stay* held on /e/ with vibrato from about 0.2 s, the glide to /i/ left out or at the last moment; a soft, balanced onset; no fall-off |
| POP (the base) | speech-like: *ver*, *a*, *the* short; *kites* with a firm /k/; the run light and quick; *bour* clipped with a small fall; *stay* straight for about a second, then a narrow vibrato (about 30 cents) in its second half, the /i/ glide earlier than classical; close and bright |
| INTIMATE | breathy throughout (rd high, breath up); the onset of *Sil* aspirated; *stay* almost straight, ending in breath or a little creak; quiet and close (proximity: more low end) |
| BELT | *kites* and *stay* in chest, loud, H2 strong (F1 on 2f0), bright; the vowel of *stay* opened toward /e/-/a/; straight, then vibrato late in the held note; a firm onset |
| SOUL | a scoop of a semitone or more into *kites* and *stay*; the run on *har* turned into a longer run (six to eight notes) if the arrangement allows; a fall of a third or more off *bour*; a little grit on *stay* and a wide, late vibrato |
| ROCK | *kites* and *stay* pushed with rasp (period-two alternation, supraglottal noise) on the loud notes; a fry onset on *Sil*; little vibrato; a fall-off at the end of *stay* |
| TUNED | every note snapped to the grid with a 0..10 ms retune: no scoops, no vibrato; the run as steps with the corrector's warble at each change; the held *stay* perfectly flat |
| COUNTRY | twang (a narrowed epilarynx, a bright 3..4 kHz) and the vowels of speech; a flip (a quick break up into head voice and back) on *stay*'s start, a little cry; a light vibrato late in the held note |

Render each with the same notes and words through `voice_measure.mjs --sing` (and the sequencer path, `seq: true`, for
the word timing), measure with `voice_style.mjs`, and only then listen: a style that does not move its own numbers
toward its targets (section 4.3) is not worth a listening test.

## 6. What was not measured or verified

- **Nothing was judged by ear.** Every number is from `voice_measure.mjs` or `voice_style.mjs`, from a source read as
  marked in section 2, or from reading the code. The profiles of section 4 are proposals to be fitted and then heard,
  not settings that were heard.
- **The pop references are amateurs and semi-professionals at home**, 46 of them, not professional session singers,
  and their songs are not all pop (folk, jazz, blues and a hymn are among them). Their styles were taken from the
  uploaders' tags and not checked. A professional pop reference (dry studio lead vocals) is the largest gap; every
  candidate found is non-commercial or behind a form (1.2).
- **Processing.** The ccMixter files are dry by their uploaders' word; a few are limited, reverberant or doubled
  (1.1), and pitch correction cannot be ruled out in any. The measures that a compressor or a corrector would change
  (crest factor, loudness range, the tuning measures) are read as an upper bound on how natural the pop singers are,
  not as their unprocessed voices. 35 of the 50 are MP3: the spectrum above about 16 kHz and the HNR are not trusted
  for them (no measure here goes above 8 kHz).
- **VocalSet's pop-like techniques are classical singers'.** Their belt is music-theatre belt by trained classical
  voices on exercises; their fry is fry held through a scale, not a pop ornament.
- **The phrase measures are new**, proved on synthetic signals only (`tests/voice-style.test.mjs`): the late vibrato's
  onset to 0.15 s, the extent to 15 %, the scoop's direction, the run detector against a wide vibrato, the tuning
  signature, period-two alternation to 2 dB, the loudness range to 2 dB, the LTAS's alpha ratio to 1 dB, a creak before
  the tone. On real voices:
  - the **creak-before-the-tone** detector reads about 0.1..0.2 on classical singers who use no creak (a soft onset's
    first periods, missed by the main pitch track, found by the low one); read it against the classical baseline,
    not as an absolute share; and it misses a creak exactly an octave or two under the note;
  - the **run detector** needs four note changes of 75 cents or more, each under 0.3 s apart, moving on; a run of
    semitone steps or a turn around one note is missed, and a wide trill-like vibrato is excluded by design;
  - **period-two alternation** cannot tell a doubling from a voice that is simply an octave lower when the subharmonic
    is as strong as the voice (it then reads the lower pitch as the voice: a growl of more than about -2 dB reads low);
  - the **onset scoop** is the first 15 ms voiced against the note 100..250 ms in, which is also where a fast second
    note may begin; phrases with very short first notes mix the two.
- **Literature gaps** (section 2): melisma note rates, yodel and flip times, fry prevalence in Western pop, growl
  modulation rates other than f0 / 2, diphthong timing and vowel formants in pop against classical, and any
  peer-reviewed measurement of a compressed vocal's crest factor were not found. Many key papers were read as
  abstracts only (Bjorkner 2008, Borch and Sundberg 2011, Thalen and Sundberg 2001, Bourne and Garnier 2012, Sundberg,
  Thalen and Popeil 2012, Sundberg, Gramming and LoVetri 1993, Aaen et al. 2020 and 2024, Sakakibara 2004), so their
  numbers (CQ, subglottal pressures, NAQ by style) are not given, and some figures above are marked unverified.
- **The engine measured is the wasm in `ui/` on this branch** (last rebuilt in commit 15f29cf4), before the classical
  fit now under way. Its numbers will move when that fit lands; the profiles here are written as differences from the
  classical profile so that they move with it. The engine's phrase is the excerpt the diagnosis rendered (VOX LEAD with
  each engine and type), not a pop phrase; the styles of `ui/cast.json` were not rendered.
- **Not run**: the wasm was not rebuilt; the gate, the full UI suite and the walks were not run; nothing was pushed.

## 7. Built (pass two, 2026-12-15)

What section 4 proposed and what pass two built. Nobody has listened to it yet: every judgement below is a measure.

**STYLE.** One key on the VOICE operator, `style` (Model.h `vstyle`, JSON `"style"`, 0..7: CLASSICAL, POP, INTIMATE,
BELT, SOUL, ROCK, TUNED, COUNTRY). Each is a row of `STYLES` in `Speech.cpp` (`StyleFit`: 32 numbers): CLASSICAL holds
pass one's fit unchanged, POP its differences from it (4.2), the six its differences from POP (4.3), as values,
not new controls. On the card STYLE replaces VIB DELAY (HI-RES's singer panel, LO-RES's SINGER view): the style now
decides when the vibrato comes (VIB DELAY stays as a key, a destination and a floor). Missing, a song's singer is
CLASSICAL, so every old song sings as it did. VOX LEAD is POP; the casting (`ui/cast.json`) sets a style on every
voice: LEAD and the pop, rock, soul and dance voices POP or a sub-style, the opera, choral, sacred and art-music voices
CLASSICAL. A new song's lead is therefore POP unless its genre casts a classical or choral voice. The character
voices (GHOST, GOBLIN ...) keep their own behaviour (a CLASSICAL with every vibrato on and no style breath).

| part (4.4) | built | how |
|---|---|---|
| 4.4.1 VIB LATE, VIB CHANCE | yes | from the note's written length (the sequencer passes it to the singer): the vibrato starts at vibLate of the note (±20 %), rises over 350 ms, on vibChance of the notes; a note without a length (played live) as before |
| 4.4.2 scoop, FALL, BEND | yes | the scoop's size and side by style (POP 1.9x, 35 % from above); a legato note's scoop on scoopLeg of them; FALL at a phrase's end (the release) on `fall` of them, fallSt semitones; a BEND hump in notes over 900 ms |
| 4.4.3 FRY ON / OFF, creak rate | yes | creak at a fresh note's onset (fryOn of them, fryOnMs long) and at a phrase's end; the creak at a singer's own rate (48 Hz men, 62 women, ±) |
| 4.4.4 TWANG | yes | RESON and FOF: F1 x1.1, F2 x1.08, F4 and F5 drawn down to 3.25 and 3.6 kHz, wider; TUBE: the epilarynx narrowed, the mouth wider; Rd 0.85x; the ring's bands broader and on at TWANG_RING of it. COUNTRY's twang is its style's, its NASAL 12 (was 45) |
| 4.4.5 RASP | yes | a valve on the glottal flow at f0 / 2 (ROCK half free and irregular near 70 Hz), on loud notes (EFFORT over 35), its noise on the pinch |
| 4.4.6 TUNE, RETUNE | yes (TUNED) | each period's pitch pulled to the song's key and scale, in retuneMs (5 ms); HUMANIZE not separate |
| 4.4.7 DOUBLE | yes | a second singer under a solo at dblDb (INTIMATE -8, ROCK -9, TUNED -4), dblMs late, its own pitch and timing, panned by STAGE |
| 4.4.8 FLIP | yes | on some leaps up (SOUL 0.15, COUNTRY 0.3): Rd to falsetto, a quick pitch turn, a level dip, 55 ms |
| onsets | yes | onset swell times onsetK (POP 0.4 of CLASSICAL's 400 ms); a glottal onset (pressed first 35 ms) on `glottal` of the notes |
| diphthongs | yes | a diphthong's glide begins inside a long note (POP at 0.8 of it), not only at the release |
| breath | yes | BREATH SYNC 0 is the style's own breath before a phrase (CLASSICAL 22 ... INTIMATE 30) at 0.75 |
| sub-styles' ring | yes | ringK by style (POP 0.35, CLASSICAL 1); the cast's pop voices' RING at most 30 (were 50 to 75) |

**Measured** (`tools/voice_style.mjs` on pop.wav: the test phrase, a man and a woman, POP and the six, CUBE;
against the pop a cappellas' medians, section 3 and A.1): late vibrato 0.43 of held notes (pop 0.29 to 0.32; at
aebc5590 0), vibrato onset at 0.39 of the note (0.19 to 0.33; was 0), extent 33 cents (30 to 35; was 69), creak
before 0.26 of onsets (0.18 to 0.33; was 0.14), fall-offs 0.26 of ends (0.23 to 0.49; was 0.17), LTAS 4-8 kHz -24.5
dB (-24.6 to -25.1; was -30.7). Still off: the onset scoops 33 cents either way (90 to 110), the held notes 8 cents
off the grid (14 to 20; TUNED pulls the pooled figure down), the in-note pitch SD 9 cents (19 to 27), LTAS 2-4 kHz
-10.7 dB (-15.6 to -17.5: too bright now, the AIR and BELT's and ROCK's ring), SPR -16.4 (-25 to -26).

**Not built**: the sub-styles as presets of their own (they are values of STYLE); HUMANIZE apart from TUNE; legato
repeats of one pitch (pass one's fault 6); any new destination for STYLE (it is chosen, not modulated).

## Appendix: the tables

Median over singers [interquartile range] (singers). The engine's columns: each engine's median over its types, given
as KLATT / TUBE / FOF / CUBE or as the range over the four.

### A.1 Phrases (`voice_style.mjs`)

| measure | classical, women | classical, men | pop, women | pop, men | engine phrases (KLATT / TUBE / FOF / CUBE, all types) |
|---|---|---|---|---|---|
| notes a second (sounding time) | 1.36 [1.29, 1.46] (9) | 1.31 [1.26, 1.44] (10) | 1.67 [1.30, 2.13] (23) | 2.04 [1.83, 2.34] (27) | 1.25 / 1.23 / 1.29 / 1.07 |
| note length, median (ms) | 544 [514, 573] (9) | 520 [459, 564] (10) | 278 [232, 359] (23) | 210 [175, 242] (27) | 543 / 501 / 516 / 627 |
| notes of 1 s or more (share) | 0.17 [0.16, 0.18] (9) | 0.17 [0.16, 0.18] (10) | 0.05 [0.02, 0.14] (23) | 0.01 [0.00, 0.02] (27) | 0.18 / 0.18 / 0.17 / 0.26 |
| held notes (0.8 s+) with vibrato (share) | 0.67 [0.60, 0.75] (9) | 0.91 [0.69, 0.93] (10) | 0.57 [0.34, 0.75] (22) | 0.67 [0.33, 1.00] (23) | 0.50 / 0.50 / 0.50 / 0.50 |
| vibrato on, share of each held note | 0.56 [0.52, 0.62] (9) | 0.78 [0.55, 0.95] (10) | 0.40 [0.16, 0.55] (22) | 0.57 [0.18, 0.83] (23) | 0.50 / 0.50 / 0.50 / 0.50 |
| vibrato onset (s) | 0.00 [0.00, 0.15] (9) | 0.04 [0.00, 0.14] (10) | 0.39 [0.22, 0.46] (20) | 0.20 [0.00, 0.40] (21) | 0.00 / 0.00 / 0.00 / 0.00 |
| vibrato onset (share of the note) | 0.00 [0.00, 0.09] (9) | 0.04 [0.00, 0.09] (10) | 0.33 [0.11, 0.42] (20) | 0.19 [0.00, 0.40] (21) | 0.00 / 0.00 / 0.00 / 0.00 |
| late vibrato (onset after 40 % of the note; share) | 0.00 [0.00, 0.04] (9) | 0.02 [0.00, 0.16] (10) | 0.32 [0.16, 0.50] (20) | 0.29 [0.10, 0.50] (21) | 0.00 / 0.00 / 0.00 / 0.00 |
| vibrato extent, half p-p (cents) | 72.2 [57.5, 82.0] (9) | 57.4 [46.5, 65.2] (10) | 35.0 [26.1, 47.0] (20) | 30.3 [23.9, 41.3] (21) | 39.3 / 39.0 / 40.4 / 37.9 |
| vibrato rate (Hz) | 5.50 [5.10, 5.75] (9) | 5.21 [4.98, 5.39] (10) | 5.32 [4.99, 5.90] (20) | 4.75 [4.10, 5.20] (21) | 5.97 / 5.95 / 6.00 / 5.95 |
| onset: first 15 ms against the note (cents) | -4.75 [-22.9, 12.8] (9) | -1.75 [-25.3, 8.85] (10) | -21.3 [-64.1, 2.85] (23) | -25.6 [-71.2, -5.00] (27) | -1.05 / 9.88 / 4.67 / -6.60 |
| onset: its size either way (cents) | 53.2 [45.5, 55.4] (9) | 65.2 [63.0, 78.1] (10) | 90.4 [74.0, 107] (23) | 110 [98.3, 142] (27) | 10.1 / 14.4 / 14.0 / 10.2 |
| onsets from 50+ cents below (share) | 0.27 [0.23, 0.30] (9) | 0.34 [0.27, 0.36] (10) | 0.42 [0.34, 0.53] (23) | 0.44 [0.34, 0.52] (27) | 0.29 / 0.00 / 0.25 / 0.25 |
| onsets from 50+ cents above (share) | 0.20 [0.14, 0.32] (9) | 0.28 [0.23, 0.30] (10) | 0.24 [0.18, 0.31] (23) | 0.29 [0.24, 0.35] (27) | 0.00 / 0.23 / 0.00 / 0.00 |
| onset settles within 20 cents (ms) | 82.5 [80.0, 86.5] (9) | 110 [104, 119] (10) | 100 [85.0, 107] (23) | 115 [105, 120] (27) | 9.50 / 47.0 / 24.5 / 27.0 |
| creak before the tone (share of onsets) | 0.23 [0.20, 0.25] (9) | 0.18 [0.17, 0.19] (10) | 0.33 [0.29, 0.38] (23) | 0.18 [0.07, 0.28] (27) | 0.00 / 0.00 / 0.00 / 0.06 |
| phrase end: pitch against the note (cents) | -26.5 [-58.8, -11.4] (9) | -3.35 [-12.8, 3.41] (10) | -27.7 [-55.5, -6.00] (23) | -96.5 [-157, -36.4] (27) | -10.2 / 39.3 / -48.8 / 10.1 |
| fall-offs of 100+ cents (share of ends) | 0.27 [0.22, 0.35] (9) | 0.16 [0.11, 0.20] (10) | 0.23 [0.18, 0.38] (23) | 0.49 [0.33, 0.63] (27) | 0.31 / 0.13 / 0.38 / 0.25 |
| runs (5+ fast notes) a minute | 1.44 [0.00, 4.00] (9) | 2.50 [1.80, 3.64] (10) | 3.52 [2.29, 5.38] (23) | 8.17 [3.57, 13.3] (27) | 0.00 / 0.00 / 0.00 / 0.00 |
| run rate (notes a second) | 9.40 [8.71, 9.47] (9) | 8.73 [7.79, 10.2] (10) | 8.46 [7.68, 8.97] (22) | 8.11 [7.71, 8.46] (24) | 8.20 / - / - / - |
| held notes: off the grid (cents, abs) | 13.4 [12.8, 13.8] (9) | 16.8 [14.9, 19.7] (10) | 13.9 [9.35, 19.8] (23) | 19.7 [15.6, 22.1] (27) | 9.10 / 16.4 / 7.80 / 10.1 |
| held-note frames within 10 cents of the grid (share) | 0.31 [0.29, 0.33] (9) | 0.25 [0.23, 0.26] (10) | 0.31 [0.26, 0.38] (23) | 0.22 [0.21, 0.29] (27) | 0.54 / 0.55 / 0.56 / 0.58 |
| in-note pitch SD about a line (cents) | 35.9 [26.3, 41.6] (9) | 34.2 [28.7, 38.1] (10) | 18.9 [15.8, 26.6] (23) | 27.3 [16.6, 36.6] (27) | 14.8 / 15.8 / 14.9 / 14.8 |
| note-to-note 20..80 % (ms) | 50.5 [47.7, 61.5] (9) | 45.9 [43.2, 52.1] (10) | 58.2 [47.3, 71.8] (23) | 56.4 [45.3, 68.1] (27) | 75.4 / 64.3 / 52.5 / 103 |
| LTAS 0..1 kHz (dB re all) | -2.10 [-2.50, -1.80] (9) | -1.60 [-2.63, -0.82] (10) | -0.50 [-1.50, -0.25] (23) | -0.50 [-0.95, -0.20] (27) | -0.48 / -0.55 / -0.48 / -0.23 |
| LTAS 1..2 kHz | -4.80 [-6.10, -3.80] (9) | -8.75 [-10.1, -6.67] (10) | -10.9 [-12.4, -7.95] (23) | -11.7 [-15.1, -8.60] (27) | -13.0 / -12.1 / -11.6 / -13.9 |
| LTAS 2..4 kHz | -14.4 [-15.3, -12.1] (9) | -9.68 [-12.8, -6.77] (10) | -15.6 [-21.0, -11.8] (23) | -17.5 [-22.6, -14.1] (27) | -17.8 / -20.1 / -22.2 / -19.6 |
| LTAS 4..8 kHz | -27.1 [-28.3, -26.4] (9) | -31.0 [-32.8, -29.4] (10) | -24.6 [-27.8, -20.9] (23) | -25.1 [-29.8, -21.4] (27) | -42.2 / -31.6 / -39.0 / -35.3 |
| alpha ratio of the LTAS (dB) | -2.20 [-3.10, -1.05] (9) | -3.57 [-6.97, -0.86] (10) | -9.10 [-11.8, -3.75] (23) | -10.0 [-13.7, -6.10] (27) | -11.2 / -11.0 / -10.8 / -12.6 |
| LTAS peak 2..4 kHz against peak under 2 kHz (dB) | -16.4 [-16.6, -12.1] (9) | -9.45 [-13.8, -5.82] (10) | -15.9 [-23.6, -12.7] (23) | -17.8 [-25.4, -15.4] (27) | -19.5 / -21.6 / -22.5 / -19.8 |
| LTAS peak frequency 2..5 kHz (Hz) | 2498 [2067, 2563] (9) | 2455 [2231, 2764] (10) | 2046 [2003, 2754] (23) | 2347 [2010, 2628] (27) | 2936 / 2719 / 2496 / 2168 |
| H1-H2, frames (dB) | 5.00 [1.60, 5.40] (9) | -2.78 [-3.64, -1.00] (10) | 7.60 [4.20, 11.8] (23) | 2.60 [0.00, 5.00] (27) | 16.5 / 17.3 / 18.0 / 8.30 |
| alpha ratio, frames (dB) | -5.90 [-8.35, -5.65] (9) | -4.85 [-8.26, -1.98] (10) | -14.4 [-17.1, -11.8] (23) | -14.5 [-18.2, -10.5] (27) | -12.6 / -12.7 / -14.8 / -15.0 |
| singer's formant, frames (dB) | -19.3 [-21.1, -18.4] (9) | -14.9 [-20.5, -11.8] (10) | -28.2 [-33.5, -24.4] (23) | -28.1 [-35.8, -24.5] (27) | -38.1 / -34.3 / -39.3 / -32.0 |
| SPR, frames (dB) | -17.8 [-19.3, -17.3] (9) | -11.0 [-17.1, -9.14] (10) | -26.0 [-30.8, -21.8] (23) | -25.0 [-31.0, -20.6] (27) | -33.6 / -31.4 / -34.7 / -29.9 |
| centroid (Hz) | 769 [756, 834] (9) | 864 [662, 1002] (10) | 458 [417, 599] (23) | 428 [350, 538] (27) | 634 / 651 / 668 / 602 |
| period-two alternation (dB) | -40.0 [-40.0, -40.0] (9) | -40.0 [-40.0, -40.0] (10) | -40.0 [-40.0, -40.0] (23) | -40.0 [-40.0, -40.0] (27) | -40.0 / -40.0 / -40.0 / -40.0 |
| frames with alternation over -12 dB (share) | 0.08 [0.07, 0.13] (9) | 0.19 [0.13, 0.22] (10) | 0.05 [0.02, 0.09] (23) | 0.14 [0.07, 0.18] (27) | 0.03 / 0.03 / 0.09 / 0.02 |
| crest factor (dB) | 18.3 [17.6, 18.4] (9) | 17.2 [16.6, 18.0] (10) | 18.4 [16.6, 20.4] (23) | 17.9 [15.3, 18.9] (27) | 12.8 / 15.0 / 12.6 / 14.4 |
| loudness range, 400 ms, 10..95 % (dB) | 15.8 [14.2, 16.5] (9) | 14.4 [12.7, 15.1] (10) | 18.3 [15.1, 22.6] (23) | 18.6 [13.3, 22.1] (27) | 5.47 / 6.20 / 6.35 / 3.70 |
| notes' level SD (dB) | 4.85 [4.50, 5.00] (9) | 4.60 [4.41, 5.04] (10) | 4.90 [3.60, 5.20] (23) | 4.60 [4.10, 6.45] (27) | 4.22 / 4.72 / 4.05 / 3.00 |
| voiced share of the sounding time | 0.96 [0.95, 0.97] (9) | 0.95 [0.94, 0.95] (10) | 0.82 [0.76, 0.89] (23) | 0.80 [0.73, 0.85] (27) | 0.96 / 0.95 / 0.96 / 0.95 |
| gaps between voiced runs (ms) | 108 [100, 122] (9) | 84.0 [80.0, 89.5] (10) | 125 [105, 160] (23) | 115 [108, 127] (27) | 108 / 112 / 120 / 115 |

### A.2 Techniques by `voice_style.mjs` (VocalSet scales and arpeggios; women and men pooled)

| measure | real straight | real belt | real breathy | real vocal_fry | engine straight | engine belt | engine breathy | engine vocal_fry |
|---|---|---|---|---|---|---|---|---|
| onset: first 15 ms against the note (cents) | 11.4 [-10.8, 43.5] (19) | -11.9 [-50.5, 0.47] (19) | -8.70 [-32.9, 12.2] (19) | -23.4 [-33.7, -7.93] (19) | -19.0..-12.2 | -26.2..-14.1 | -18.6..-3.15 | 17.8..46.8 |
| onset: its size either way (cents) | 59.5 [45.1, 76.9] (19) | 59.2 [47.7, 68.4] (19) | 67.5 [52.6, 79.6] (19) | 62.4 [54.5, 89.7] (19) | 12.2..19.0 | 14.9..26.2 | 6.35..18.6 | 27.8..76.3 |
| creak before the tone (share of onsets) | 0.00 [0.00, 0.00] (19) | 0.00 [0.00, 0.00] (19) | 0.00 [0.00, 0.00] (19) | 0.00 [0.00, 0.00] (19) | 0.00..0.00 | 0.00..0.00 | 0.00..0.00 | 0.00..0.00 |
| in-note pitch SD about a line (cents) | 10.2 [7.88, 13.2] (19) | 15.9 [10.6, 25.8] (19) | 12.5 [8.63, 18.6] (19) | 18.2 [14.8, 21.7] (19) | 3.48..3.72 | 3.43..3.55 | 3.65..5.45 | 31.1..292 |
| note-to-note 20..80 % (ms) | 52.6 [47.2, 61.6] (19) | 54.2 [48.7, 62.2] (19) | 64.3 [55.5, 78.8] (19) | 61.8 [45.8, 70.1] (19) | 47.8..48.8 | 48.0..48.8 | 48.0..49.0 | 17.7..70.4 |
| LTAS 0..1 kHz (dB re all) | -1.15 [-1.90, -0.50] (19) | -2.80 [-4.20, -2.17] (19) | -0.30 [-0.47, -0.18] (19) | -0.50 [-0.75, -0.28] (19) | -0.30..-0.20 | -2.25..-1.82 | -0.75..-0.03 | -0.30..-0.17 |
| LTAS 1..2 kHz | -10.0 [-13.5, -7.20] (19) | -7.25 [-7.80, -4.70] (19) | -13.1 [-17.2, -11.3] (19) | -12.3 [-15.3, -10.9] (19) | -16.1..-13.5 | -14.4..-8.55 | -32.3..-9.00 | -25.5..-16.0 |
| LTAS 2..4 kHz | -15.9 [-20.4, -12.2] (19) | -8.80 [-13.5, -6.33] (19) | -23.3 [-26.1, -19.3] (19) | -18.6 [-19.7, -16.7] (19) | -34.1..-22.3 | -17.1..-9.38 | -37.4..-18.7 | -31.8..-21.5 |
| LTAS 4..8 kHz | -31.6 [-33.9, -29.5] (19) | -24.3 [-27.4, -20.0] (19) | -32.5 [-35.9, -30.0] (19) | -30.9 [-34.7, -26.3] (19) | -67.0..-31.8 | -47.9..-18.6 | -66.4..-31.7 | -65.4..-36.2 |
| alpha ratio of the LTAS (dB) | -5.55 [-9.20, -2.72] (19) | -0.55 [-2.05, 2.05] (19) | -11.7 [-14.1, -9.68] (19) | -9.50 [-12.1, -7.50] (19) | -14.6..-12.9 | -3.52..-2.15 | -25.7..-7.35 | -17.7..-14.5 |
| LTAS peak 2..4 kHz against peak under 2 kHz (dB) | -16.4 [-21.3, -12.2] (19) | -9.00 [-13.8, -6.02] (19) | -24.6 [-27.9, -20.5] (19) | -20.0 [-21.4, -17.4] (19) | -33.9..-23.6 | -16.7..-10.2 | -41.6..-20.3 | -32.9..-25.3 |
| LTAS peak frequency 2..5 kHz (Hz) | 2854 [2525, 3090] (19) | 3058 [2681, 3155] (19) | 2627 [2401, 3090] (19) | 2660 [2385, 2885] (19) | 2373..2619 | 2332..2871 | 2326..2883 | 2245..2555 |
| H1-H2, frames (dB) | 0.10 [-2.95, 3.22] (19) | -3.90 [-5.33, -2.40] (19) | 6.30 [2.13, 8.38] (19) | -0.60 [-3.40, 3.45] (19) | 1.83..9.07 | -2.77..3.38 | 4.13..23.9 | 0.53..4.82 |
| alpha ratio, frames (dB) | -10.3 [-11.8, -7.05] (19) | -2.30 [-3.20, -0.60] (19) | -15.1 [-17.3, -12.5] (19) | -10.3 [-12.3, -8.67] (19) | -16.3..-14.8 | -4.73..-2.27 | -28.5..-9.00 | -18.7..-14.5 |
| singer's formant, frames (dB) | -19.1 [-25.0, -15.4] (19) | -13.6 [-15.9, -8.22] (19) | -29.4 [-34.5, -27.3] (19) | -26.8 [-28.5, -22.5] (19) | -37.8..-28.5 | -19.7..-14.4 | -47.8..-25.6 | -38.2..-32.9 |
| SPR, frames (dB) | -18.0 [-23.0, -13.3] (19) | -10.7 [-14.3, -7.40] (19) | -26.6 [-30.1, -23.7] (19) | -23.3 [-24.7, -20.0] (19) | -36.8..-25.7 | -18.8..-9.32 | -45.9..-22.0 | -36.6..-28.1 |
| centroid (Hz) | 702 [601, 774] (19) | 1172 [1087, 1252] (19) | 443 [396, 501] (19) | 613 [547, 683] (19) | 489..607 | 846..1202 | 340..642 | 345..484 |
| period-two alternation (dB) | -40.0 [-40.0, -40.0] (19) | -40.0 [-40.0, -40.0] (19) | -40.0 [-40.0, -40.0] (19) | -40.0 [-40.0, -40.0] (19) | -40.0..-29.3 | -40.0..-30.8 | -40.0..-40.0 | -40.0..-40.0 |
| frames with alternation over -12 dB (share) | 0.12 [0.04, 0.23] (19) | 0.17 [0.11, 0.23] (19) | 0.01 [0.00, 0.09] (19) | 0.15 [0.13, 0.19] (19) | 0.00..0.27 | 0.14..0.28 | 0.00..0.05 | 0.10..0.19 |
| crest factor (dB) | 14.0 [12.2, 14.8] (19) | 14.2 [13.6, 14.9] (19) | 13.2 [12.4, 13.9] (19) | 14.1 [13.3, 14.7] (19) | 10.7..11.7 | 12.2..12.9 | 9.03..11.8 | 12.4..14.6 |
| voiced share of the sounding time | 0.99 [0.98, 1.00] (19) | 1.00 [0.98, 1.00] (19) | 0.94 [0.91, 0.99] (19) | 0.84 [0.77, 0.92] (19) | 1.00..1.00 | 1.00..1.00 | 1.00..1.00 | 0.20..0.41 |


### A.3 Techniques by `voice_measure.mjs` (VocalSet scales and arpeggios; the steadiest note; women and men apart)

| measure | sex | real straight | real belt | real breathy | real vocal_fry | engine straight | engine belt | engine breathy | engine vocal_fry |
|---|---|---|---|---|---|---|---|---|---|
| H1-H2 (dB) | F | 5.30 [3.55, 9.95] (9) | 1.00 [0.20, 2.25] (9) | 9.60 [9.40, 14.3] (9) | 1.60 [-2.90, 7.45] (9) | -2.28..0.65 | -8.05..4.72 | 5.15..25.9 | 8.10..25.5 |
| H1-H2 (dB) | M | -2.42 [-4.85, -1.97] (10) | -2.98 [-5.32, -1.56] (10) | 3.38 [2.02, 4.79] (10) | -0.57 [-3.17, 2.86] (10) | -1.83..5.80 | -6.45..-0.58 | 0.73..17.9 | -1.80..-1.80 |
| alpha ratio (dB) | F | -10.3 [-13.3, -9.55] (9) | -3.40 [-4.30, -0.25] (9) | -17.6 [-18.7, -14.0] (9) | -8.65 [-11.3, -6.45] (9) | -16.5..-9.02 | -4.15..-0.15 | -27.8..-8.07 | -22.1..-13.1 |
| alpha ratio (dB) | M | -8.18 [-12.9, -5.99] (10) | -2.85 [-6.06, -1.10] (10) | -17.4 [-20.2, -14.0] (10) | -11.7 [-14.3, -9.00] (10) | -26.1..-15.7 | -10.6..-4.50 | -30.1..-8.90 | -13.7..-13.7 |
| tilt to 5 kHz (dB/oct) | F | -11.6 [-11.9, -11.1] (9) | -6.60 [-7.65, -5.85] (9) | -13.9 [-14.1, -11.8] (9) | -10.6 [-12.4, -9.80] (9) | -16.6..-10.5 | -9.43..-3.33 | -14.2..-9.35 | -13.2..-7.63 |
| tilt to 5 kHz (dB/oct) | M | -11.1 [-12.5, -8.99] (10) | -8.25 [-9.11, -7.56] (10) | -11.3 [-12.0, -10.4] (10) | -9.82 [-10.4, -9.49] (10) | -22.6..-10.5 | -15.3..-4.75 | -18.7..-8.43 | -20.1..-20.1 |
| singer's formant (dB) | F | -24.2 [-27.5, -17.0] (9) | -15.7 [-16.1, -15.1] (9) | -35.5 [-38.2, -30.7] (9) | -26.1 [-26.9, -23.1] (9) | -34.8..-28.6 | -19.8..-11.6 | -46.2..-24.1 | -31.1..-27.3 |
| singer's formant (dB) | M | -18.2 [-25.8, -13.2] (10) | -12.2 [-17.0, -9.22] (10) | -31.6 [-34.8, -28.9] (10) | -25.7 [-28.5, -19.7] (10) | -48.3..-26.1 | -31.4..-13.7 | -46.0..-25.6 | -44.4..-44.4 |
| SPR (dB) | F | -21.9 [-26.1, -16.6] (9) | -14.6 [-15.7, -12.6] (9) | -32.8 [-33.9, -30.7] (9) | -24.6 [-25.6, -20.3] (9) | -34.8..-27.6 | -19.8..-6.70 | -46.1..-22.5 | -31.1..-25.6 |
| SPR (dB) | M | -15.6 [-19.6, -11.7] (10) | -11.1 [-14.4, -8.97] (10) | -24.6 [-30.0, -22.9] (10) | -20.6 [-23.8, -17.6] (10) | -38.8..-24.4 | -26.1..-12.4 | -44.5..-23.7 | -39.5..-39.5 |
| centroid (Hz) | F | 545 [491, 579] (9) | 1061 [964, 1167] (9) | 396 [333, 446] (9) | 700 [647, 738] (9) | 556..631 | 992..1420 | 328..749 | 328..614 |
| centroid (Hz) | M | 688 [564, 808] (10) | 1062 [881, 1221] (10) | 346 [288, 393] (10) | 573 [493, 630] (10) | 425..469 | 616..977 | 169..620 | 517..517 |
| strongest harmonic | F | 1.00 [1.00, 1.50] (9) | 2.00 [2.00, 3.00] (9) | 1.00 [1.00, 1.00] (9) | 1.00 [1.00, 2.00] (9) | 1.50..2.00 | 1.50..2.50 | 1.00..1.50 | 1.00..1.50 |
| strongest harmonic | M | 3.00 [2.00, 3.50] (10) | 4.00 [3.63, 4.50] (10) | 1.00 [1.00, 1.88] (10) | 2.75 [2.00, 4.88] (10) | 2.00..3.75 | 2.25..3.00 | 1.00..3.00 | 16.0..16.0 |
| HNR (dB) | F | 30.1 [28.5, 33.4] (9) | 24.5 [21.4, 26.7] (9) | 23.6 [22.3, 26.1] (9) | 21.9 [18.2, 26.2] (9) | 21.4..27.6 | 20.5..25.3 | 11.5..27.6 | -0.10..10.3 |
| HNR (dB) | M | 16.3 [13.2, 18.6] (10) | 9.50 [7.26, 11.2] (10) | 18.8 [17.2, 20.5] (10) | 11.5 [6.16, 17.2] (10) | 26.2..27.3 | 21.8..24.8 | 12.7..26.8 | - |
| HNR over 2 kHz (dB) | F | 14.8 [12.2, 17.1] (9) | 16.1 [13.1, 17.9] (9) | 2.90 [1.30, 6.40] (9) | 7.90 [5.95, 13.8] (9) | 14.3..20.5 | 14.8..20.6 | -2.65..5.58 | -5.90..-5.58 |
| HNR over 2 kHz (dB) | M | 2.15 [-0.35, 4.01] (10) | 1.02 [-1.63, 3.85] (10) | -0.22 [-2.89, 4.72] (10) | -3.88 [-4.90, 1.76] (10) | 11.4..18.6 | 13.4..20.7 | -5.55..3.17 | - |
| aspiration pulse ratio | F | 1.69 [1.60, 1.75] (9) | 2.18 [2.07, 2.25] (9) | 1.58 [1.52, 1.73] (9) | 1.75 [1.52, 1.86] (9) | 1.84..3.03 | 2.15..2.77 | 1.49..1.65 | 1.40..2.28 |
| aspiration pulse ratio | M | 2.41 [2.26, 2.57] (10) | 2.41 [2.28, 2.58] (10) | 1.85 [1.76, 2.10] (10) | 2.30 [1.90, 2.55] (10) | 2.27..3.23 | 2.17..3.23 | 1.62..1.75 | - |
| jitter, local (%) | F | 0.23 [0.15, 0.29] (9) | 0.40 [0.30, 0.43] (9) | 0.39 [0.24, 0.46] (9) | 0.61 [0.39, 1.30] (9) | 0.34..0.80 | 0.49..0.77 | 0.41..1.38 | 9.64..12.6 |
| jitter, local (%) | M | 1.99 [1.45, 2.25] (10) | 2.11 [1.60, 2.28] (10) | 1.46 [0.86, 2.12] (10) | 2.84 [1.83, 3.40] (10) | 0.34..0.52 | 0.49..0.86 | 0.45..1.26 | 0.71..0.71 |
| shimmer, local (dB) | F | 0.08 [0.07, 0.11] (9) | 0.14 [0.10, 0.16] (9) | 0.17 [0.12, 0.21] (9) | 0.18 [0.12, 0.32] (9) | 0.18..0.37 | 0.18..0.24 | 0.23..0.76 | 2.25..3.14 |
| shimmer, local (dB) | M | 0.19 [0.13, 0.22] (10) | 0.29 [0.20, 0.34] (10) | 0.22 [0.20, 0.29] (10) | 0.30 [0.19, 0.39] (10) | 0.19..0.29 | 0.19..0.45 | 0.28..0.57 | - |
| vibrato present (share) | F | 0.00 [0.00, 1.00] (9) | 1.00 [0.50, 1.00] (9) | 0.00 [0.00, 0.00] (9) | 0.00 [0.00, 0.00] (9) | 0.00..0.00 | 0.00..0.00 | 0.00..0.00 | 0.00..0.50 |
| vibrato present (share) | M | 0.00 [0.00, 0.00] (10) | 1.00 [0.50, 1.00] (10) | 0.50 [0.00, 1.00] (10) | 0.00 [0.00, 0.00] (10) | 0.00..0.00 | 0.00..0.00 | 0.00..0.00 | 0.00..0.00 |
| vibrato extent (where present) (cents) | F | 20.1 [15.7, 29.4] (8) | 55.8 [37.9, 72.6] (9) | 20.3 [17.3, 25.6] (9) | 21.0 [15.1, 31.1] (5) | - | - | - | 13.1..52.6 |
| vibrato extent (where present) (cents) | M | 33.1 [24.3, 38.2] (9) | 61.5 [52.4, 63.0] (9) | 34.3 [19.8, 55.5] (10) | 35.1 [31.2, 39.7] (8) | - | - | - | - |
| transition 20..80 % (ms) | F | 59.1 [49.1, 115] (9) | 102 [81.8, 109] (9) | 61.0 [58.4, 96.8] (9) | 67.9 [49.6, 94.3] (9) | 47.9..49.0 | 48.2..49.0 | 48.0..49.0 | 4.50..80.3 |
| transition 20..80 % (ms) | M | 67.1 [46.3, 76.1] (10) | 111 [86.6, 126] (10) | 111 [88.4, 122] (10) | 69.3 [55.0, 73.0] (10) | 47.4..48.6 | 47.6..48.8 | 48.0..49.2 | 32.5..175 |
| overshoot (cents) | F | 20.6 [19.0, 22.7] (9) | 32.7 [31.2, 38.2] (9) | 21.4 [17.0, 27.1] (9) | 47.8 [36.4, 54.4] (9) | 7.78..11.8 | 10.3..12.2 | 11.7..16.4 | 261..1322 |
| overshoot (cents) | M | 30.3 [20.5, 39.0] (10) | 22.2 [18.8, 45.9] (8) | 35.4 [19.3, 49.2] (9) | 50.3 [43.1, 60.0] (10) | 8.00..11.9 | 10.3..12.0 | 12.3..14.1 | 168..185 |
| onset scoop, either way (cents) | F | 48.6 [36.3, 50.7] (9) | 59.3 [54.8, 91.5] (9) | 47.2 [38.0, 59.1] (9) | 41.2 [23.4, 47.2] (9) | 13.2..17.5 | 16.7..25.8 | 6.40..20.3 | 12.2..101 |
| onset scoop, either way (cents) | M | 62.0 [48.5, 68.1] (10) | 53.2 [49.6, 59.4] (10) | 54.0 [41.3, 62.5] (10) | 41.2 [34.3, 53.9] (10) | 10.8..23.6 | 10.9..26.9 | 4.19..14.6 | 61.9..99.1 |
| attack 10..90 % (ms) | F | 147 [68.8, 193] (9) | 104 [97.8, 139] (9) | 205 [137, 232] (9) | 360 [219, 409] (9) | 23.0..213 | 122..135 | 9.50..45.5 | 147..308 |
| attack 10..90 % (ms) | M | 191 [180, 214] (10) | 166 [152, 201] (10) | 187 [122, 223] (10) | 433 [400, 472] (10) | 17.0..175 | 45.0..172 | 11.0..92.0 | 61.0..180 |
| voiced share | F | 1.00 [0.99, 1.00] (9) | 1.00 [1.00, 1.00] (9) | 0.98 [0.91, 0.99] (9) | 0.83 [0.79, 0.95] (9) | 1.00..1.00 | 1.00..1.00 | 1.00..1.00 | 0.13..0.41 |
| voiced share | M | 0.98 [0.98, 0.99] (10) | 0.98 [0.97, 0.98] (10) | 0.94 [0.92, 0.95] (10) | 0.87 [0.77, 0.91] (10) | 1.00..1.00 | 1.00..1.00 | 1.00..1.00 | 0.26..0.42 |

