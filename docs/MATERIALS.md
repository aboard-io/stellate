# What the Table's things are made of

One table, `ui/table/materials.json`, says what a material looks like, how it sounds and what becomes of it. `node tools/materials.mjs`
writes it for the page (`ui/tape-stuffs.js`) and for the engine (`src/stellate88/table/Materials.h`).

## For who makes a look

    P.part('bell', 'brassLacquered');                    // a material of the table, in its own colour
    P.part('bell', 'brassLacquered', [0.7, 0.4, 0.1]);   // the same in another colour

The names are those of the table below. The older names (`wood`, `enamel`, `metal`, `steel`, `felt`, `paper`, `skin`, `string`, ...) go on
working: `ui/tape-materials.js` draws them as before.

The grain of wood runs along the longest side of the part and is cut quarter, its rings across the broader of the other two. It is worked
out through the whole part, so a cut end shows the ends of the rings. `how` says where that is not so:

| what | how |
|---|---|
| wood, ply | `[angle]`: the grain runs aslant on the broad face, so many radians |
| wood, ply | `[u, v, 1]`: the wood was bent: the grain follows the shape's own `u`, `u` cm of it, and `v` cm across |
| ply | `[0, 0, 2]`: a round shell: its layers lie one round the other |
| metal, wound | `[smear]`: it shakes too fast to see |
| felt | `[worn, apart, strings]`: grooves worn by so many strings, so many cm apart, on the end of its longest side |
| skins | `[out, across, 1]`: as `skin` |

## In the engine

`stuff::OF[stuff::MAPLE]` has the numbers, `loss`, `speed` and `meets` what follows from them. What a changed part does (`Deeds.h`, `Other`):

| part | what follows from the material |
|---|---|
| a bar, a bell | the same shape sounds as sound runs in it: the square root of stiffness by density. How long it rings: its own loss instead of the usual one's, and less to the air when it is heavier |
| a string | the same note, so another pull: stiffness against pull goes as stiffness by density squared; its loss is of what bends |
| a hammer, a stick | its hardness is the force of the contact, its density what it weighs; the arm behind it is taken as 300 g |
| what falls on the floor | `meets`: how stiff the two are together |

### Finishes and strength

Silver denotes silver plate over nickel silver. Chrome denotes chromium plate over steel. The coating changes the look and surface friction. The substrate supplies bulk density, stiffness and damping. Aluminium uses 6061-T6 as its reference grade. Its 950 MPa indentation hardness is an estimate.
For a fired-clay brick the 0.20 in Matter.h is Poisson’s ratio. The rebound cap is 0.08, including crushing, and Thrown.h takes it from the material.

Room frailty scales damage demand by the dial divided by ten. The 10× setting preserves legacy strength. For tuning pegs the demand is the excess elastic energy above normal tension. The dial is a relative wear control with no absolute calibration at 1×.

## The table

<!-- the table: tools/materials.mjs -->
| | density kg/m³ | along GPa | across GPa | loss at 1 kHz | hard MPa | stiffness left wet | what becomes of it | from |
|---|---|---|---|---|---|---|---|---|
| spruce | 460 | 15 | 1.17 | 0.007? | 17? | 0.7? | dents, cracks | modalys, wood-handbook, haines, wood-database, wood-handbook-rows |
| maple | 705? | 12.6? | 1.66 | 0.012? | 64? | 0.7? | dents, cracks | wood-handbook-rows, wood-handbook, haines |
| beech | 710? | 14.3? | 2.2? | 0.013? | 64? | 0.65? | dents, cracks | wood-database, ashby, haines |
| birch | 690? | 13.9? | 1.08 | 0.012? | 56? | 0.7? | dents, cracks | wood-handbook-rows, wood-handbook, haines |
| walnut | 610? | 11.6? | 1.23? | 0.012? | 45? | 0.7? | dents, cracks | wood-handbook-rows, haines |
| cedar | 470? | 9.1? | 0.7? | 0.01? | 26? | 0.7? | dents, cracks | wood-database, ashby, haines |
| rosewood | 835? | 13.9? | 1.7? | 0.006? | 124 | 0.8? | dents, cracks | wood-database, janka, ashby, haines |
| grenadilla | 1280 | 16.4 | 2.6? | 0.006? | 163 | 0.85? | cracks | prota, janka, wood-database, ashby, haines |
| ebony | 1120 | 16.9? | 2.4? | 0.008? | 141 | 0.8? | cracks | janka, wood-database, ashby, haines |
| birchPly | 680? | 10.5? | 7? | 0.02 | 50? | 0.6? | dents, cracks | plywood, sea |
| maplePly | 720? | 12.6? | 1.7? | 0.014? | 64? | 0.7? | dents, cracks | wood-handbook-rows, haines |
| cane | 700 | 10.5 | 0.8 | 0.02? | 25? | 0.6 | cracks | cane-weight, cane, estimated |
| castIron | 7300 | 110 | 110 | 0.01 | 1960? | 1? | cracks, rusts | nptel, calculla, asm |
| springSteel | 7800 | 210 | 210 | 0.0006 | 5900? | 1? | rusts | nptel, cremer, asm |
| iron | 7800 | 200 | 200 | 0.0006 | 1200? | 1? | dents, rusts | nptel, cremer, asm |
| copper | 8940? | 117 | 117 | 0.002 | 490? | 1? | dents, tarnishes | moduli, cremer, asm |
| brass | 8500 | 104 | 104 | 0.001 | 1080? | 1? | dents, tarnishes | nptel, cremer, asm |
| brassLacquered | 8500 | 104 | 104 | 0.001 | 1080? | 1? | dents, tarnishes | nptel, cremer, asm |
| brassTarnished | 8500 | 104 | 104 | 0.001 | 1080? | 1? | dents, tarnishes | nptel, cremer, asm |
| nickelSilver | 8700? | 128 | 128 | 0.001? | 1200? | 1? | dents, tarnishes | calculla, asm, estimated |
| silver | 8700? | 128 | 128 | 0.001? | 1200? | 1? | dents, tarnishes | calculla, asm, estimated |
| bronze | 8800 | 116 | 116 | 0.001? | 1500? | 1? | cracks, tarnishes | moduli, modalys, asm, estimated |
| aluminium | 2700 | 69 | 69 | 0.0005 | 950? | 1? | dents | modalys, moduli, cremer, asm |
| chrome | 7800 | 210 | 210 | 0.0006 | 1200? | 1? | rusts | nptel, cremer, asm |
| glass | 2500? | 70? | 70? | 0.0015 | 5500? | 1? | cracks | ashby, sea |
| hammerFelt | 500 | 0.0006 | 0.0006 | 0.3? | 0.6 | 0.5? | wears | stulov, russell, estimated |
| damperFelt | 200? | 0.0001? | 0.0001? | 0.4? | 0.05? | 0.5? | wears | stulov, estimated |
| redFelt | 200? | 0.0001? | 0.0001? | 0.4? | 0.05? | 0.5? | wears | stulov, estimated |
| yarn | 350? | 0.0003? | 0.0003? | 0.35? | 0.15? | 0.6? | wears | estimated |
| leather | 900? | 0.05? | 0.03? | 0.1? | 8? | 0.4? | wears | ashby, estimated |
| cork | 180? | 0.02? | 0.013? | 0.15? | 1? | 0.9? | dents | gibson, estimated |
| gut | 1320 | 6 | 2? | 0.024? | 60? | 0.4 | tears | woodhouse, gut, estimated |
| nylon | 1070 | 5.5 | 2? | 0.02? | 100? | 0.7? | tears | woodhouse, ashby, estimated |
| polyester | 1390 | 4.3 | 4.3 | 0.015? | 120? | 1? | dents, tears | film, ashby, estimated |
| calfskin | 1200? | 0.7? | 0.7? | 0.04? | 40? | 0.3? | tears | estimated |
| rubber | 1100? | 0.005? | 0.005? | 0.1 | 3? | 1? | wears | ashby, sea, estimated |
| celluloid | 1380? | 2.1? | 2.1? | 0.03? | 100? | 1? | cracks | ashby, estimated |
| ivorySubstitute | 1190? | 3.1? | 3.1? | 0.05? | 190? | 1? | cracks | ashby, estimated |
| bone | 1900? | 18? | 11? | 0.015? | 400? | 0.8? | cracks | ashby, estimated |
| horsehair | 1300? | 6? | 2? | 0.05? | 40? | 0.5? | tears | ashby, estimated |
| blackLacquer | 1200? | 3.5? | 3.5? | 0.04? | 180? | 1? | cracks, dents | ashby, estimated |
| shellac | 1150? | 4? | 4? | 0.05? | 150? | 0.6? | cracks | estimated |
| card | 750? | 4? | 2? | 0.03? | 5? | 0.1? | tears | ashby, estimated |
| tissue | 500? | 2? | 1? | 0.04? | 2? | 0.05? | tears | estimated |

**The sources.** `?` in the table marks a number whose source was not opened while the table was made.

- `wood-handbook` Wood Handbook, FPL-GTR-190 and 282, chapter 5: table 5-1, how stiff across against along <https://www.fpl.fs.usda.gov/documnts/fplgtr/fplgtr190/chapter_05.pdf>
- `wood-handbook-rows` (?) Wood Handbook, chapters 4 and 5: weight, stiffness and side hardness at 12 %, and how much a wood shrinks <https://research.fs.usda.gov/download/treesearch/62244.pdf>
- `modalys` IRCAM, Modalys: properties of materials and of woods <https://support.ircam.fr/docs/Modalys/3.6/Objects/ObjectProperties/object_properties_wood.html>
- `prota` PROTA: Dalbergia melanoxylon <https://plantuse.plantnet.org/en/Dalbergia_melanoxylon_(PROTA)>
- `janka` A table of side hardness of woods <https://www.precisebits.com/reference/relative_hardness_table.htm>
- `wood-database` (?) The Wood Database, the page of that wood <https://www.wood-database.com/>
- `haines` (?) D. W. Haines, On musical instrument wood, Catgut Acoust. Soc. Newsletter 31 (1979), 23-32: loss along the grain
- `plywood` (?) Handbook of Finnish plywood: birch
- `cane` Theoretical and experimental studies about single cane reeds: a review, Acta Acustica 2024 <https://acta-acustica.edpsciences.org/articles/aacus/full_html/2024/01/aacus240040/aacus240040.html>
- `cane-weight` US patent 4337683: the weight of reed cane <https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/4337683>
- `cremer` Loss factors after Cremer and Heckl, as a guide to damping gives them <https://automotive.sika.com/dam/dms/global-industry/r/damping-of-structure-bornenoiseinautomobiles.pdf>
- `sea` Statistical energy analysis: loss factors of glass, plywood and rubber <https://en.wikipedia.org/wiki/Statistical_energy_analysis>
- `nptel` NPTEL, Noise control, lecture 9: weight, stiffness and loss of metals <https://archive.nptel.ac.in/content/storage2/courses/112104040/lecture9/9_6.htm>
- `moduli` Young's modulus of metals and alloys <https://www.engineeringtoolbox.com/young-modulus-d_417.html>
- `calculla` Young's modulus of various materials <https://calculla.com/young_modulus_of_materials>
- `asm` (?) ASM Metals Handbook: weight and hardness of that metal as it is used here
- `stulov` A. Stulov, piano hammer felt: weight, the modulus at rest, waves in felt <https://www.ioc.ee/~stulov/acta_mech2014.pdf>
- `russell` D. Russell, The piano hammer as a nonlinear spring: the exponent of its force <https://www.acs.psu.edu/drussell/piano/nonlinearhammer.html>
- `woodhouse` J. Woodhouse and N. Lynch-Aird, Choosing strings for plucked musical instruments, Acta Acustica 105 (2019) <https://pdfs.semanticscholar.org/282c/188c65c0dcfdcc3e1c1dc57a6072a6268639.pdf>
- `gut` Comparison of mechanical properties of natural gut and synthetic polymer harp strings (2018): damp air <https://pmc.ncbi.nlm.nih.gov/articles/PMC6266393/>
- `film` Data sheet of a polyester film <https://media.easycomposites.co.uk/datasheets/Mylar_A_50_to_125mic.pdf>
- `gibson` (?) L. Gibson, M. Ashby, Cellular Solids: cork
- `ashby` (?) M. Ashby, Materials Selection in Mechanical Design: the tables at its end
- `estimated` (?) No measurement was found: estimated here, between its neighbours
<!-- end of the table -->

## What is guessed, and what it costs

A `?` in the table is a number that was not read at its source, or is of a like material. By judgement alone: the arm behind a stick (300 g),
the wall of a wooden bell (4 mm). What falls on the floor is the only contact that comes from the table by itself; the blows on the instruments
(`Rung::softOf`), what lies on the piano's strings, and the mutes are still as they were tuned by ear.

A frame with the piano near, drawn without a graphics card, before and after: 2.7 and 2.6 s at 1440, 1.9 and 2.0 s at 390 (the quickest of
several runs, which differ by 15%). It has not been measured on a telephone. The skin of a casting is the dearest: two looks at the noise, not six.
