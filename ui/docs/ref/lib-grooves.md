# The grooves library

<!-- reference -->

The grooves many genres share (THE LIBRARY's, spec 50), each named after the first genre that plays it: the changes.

```text
use "grooves"
```

Table: Functions of grooves

| Function | What it does |
| --- | --- |
| [`cycle`](#cycle) | ---- the changes: a bar a chord, numerals of the mode. |
| [`drums_bigroom`](#drums-bigroom) | ---- the drum patterns (40), and who plays each BIGROOM, EURODANCE. |
| [`drums_nu_jazz`](#drums-nu-jazz) | Nu jazz, eurodisco, hi-nrg. |
| [`drums_electro_body`](#drums-electro-body) | Electro body, indus rock, indus metal. |
| [`drums_bleep_techno`](#drums-bleep-techno) | Bleep techno, horror synth. |
| [`drums_girl_group`](#drums-girl-group) | Girl group, art punk, emo, deadpan glam, soft folk, trot, electropop, schlager, psych pop, gothsynth, new pop, marabi, enka, rockabilly, stadium prog, sitcom theme, honky-tonk. |
| [`drums_psych_funk`](#drums-psych-funk) | Psych funk, sophisti-pop. |
| [`drums_boom_bap`](#drums-boom-bap) | Boom bap, heavy prog, art rock. |
| [`drums_rock`](#drums-rock) | Rock, boogie rock. |
| [`drums_coastrock`](#drums-coastrock) | Coastrock, gothic roc 2. |
| [`drums_jangle_pop`](#drums-jangle-pop) | Jangle pop, khmerrock, power pop, jam band, blues rock, cape jazz, ccm, shoegaze, tsaba-tsaba, beat group, soft rock, garage, music-hall, g-funk. |
| [`drums_punk`](#drums-punk) | Punk, prog metal, cold wave, garage rock, leeds goth, surf, synthpop, techno-pop. |
| [`drums_death_metal`](#drums-death-metal) | Death metal, hardcore. |
| [`drums_speed_metal`](#drums-speed-metal) | Speed metal, skate punk. |
| [`drums_pop__punk`](#drums-pop-punk) | Pop-punk, heartland, sthn rock, acid rock, symph metal, indus dance, chase theme. |
| [`drums_ska_punk`](#drums-ska-punk) | Ska punk, norteno. |
| [`drums_blues`](#drums-blues) | Blues, gospel, crime jazz, spy score. |
| [`drums_sludge_metal`](#drums-sludge-metal) | Sludge metal, post-rock. |
| [`drums_folk_rock`](#drums-folk-rock) | Folk rock, outlaw ctry, luk thung. |
| [`drums_doom_metal`](#drums-doom-metal) | Doom metal, bleak prog. |
| [`drums_rap_rock`](#drums-rap-rock) | Rap rock, synth prog. |
| [`drums_j_jazz`](#drums-j-jazz) | J jazz, country. |
| [`drums_reggae`](#drums-reggae) | Reggae, dub. |
| [`drums_vaporwave`](#drums-vaporwave) | Vaporwave, space rock. |
| [`drums_dramascore`](#drums-dramascore) | Dramascore, nuevacancion. |
| [`drums_chip`](#drums-chip) | Chip, kraut, dream pop, lo-fi, city pop, trip hop, grunge, prog rock, studio prog, newwave prog, psych. |
| [`drums_bolero`](#drums-bolero) | Bolero, nhac vang. |
| [`drums_filmi`](#drums-filmi) | Filmi, afghan pop. |
| [`drums_mtn_ctry`](#drums-mtn-ctry) | Mtn ctry, spaghetti. |
| [`drums_synth_soul`](#drums-synth-soul) | Synth soul, analogue. |
| [`drums_tango`](#drums-tango) | Tango, grand opera. |
| [`drums_new_wave`](#drums-new-wave) | New wave, kwela. |
| [`drums_shidaiqu`](#drums-shidaiqu) | Shidaiqu, trad jazz. |
| [`drums_west_swing`](#drums-west-swing) | West swing, outrun, territory. |
| [`drums_mandopop`](#drums-mandopop) | Mandopop, jazz fusion. |
| [`drums_fantasyscore`](#drums-fantasyscore) | Fantasyscore, horrorscore. |
| [`drums_ballad`](#drums-ballad) | Ballad, bulgarian. |
| [`drums_breakbeat`](#drums-breakbeat) | Breakbeat, big beat. |
| [`drums_klezmer`](#drums-klezmer) | Klezmer, ballet. |
| [`drums_firqa`](#drums-firqa) | Firqa, tarab. |
| [`drums_kunqu`](#drums-kunqu) | Kunqu, sizhu. |
| [`themes_house`](#themes-house) | ---- the themes (49 sets: the bass's, the third chair's, the lead's), and who plays each HOUSE, BIGROOM, MELODIC, MADCHESTER, ALT DANCE, KWAITO, COUPE-DECALE, FOOTWORK, GQOM, BAGGY, NU JAZZ, TROMSO. |
| [`themes_techno`](#themes-techno) | Techno, electro body, bleep techno, indus, hardcorerave. |
| [`themes_disco`](#themes-disco) | Disco, nthn soul, dance-pop, dance-rock, al jeel, italo disco, girl group, boogie. |
| [`themes_funk`](#themes-funk) | Funk, psych soul 2, conscious, alt hip-hop, jazz rap, prog soul, retrofunkpop, blue-eyed, songwriter, eurodisco, amenbreak, blockparty, psych funk, new orleans, deep funk, jazz-funk, go-go, acid jazz, funk rock. |
| [`themes_boom_bap`](#themes-boom-bap) | Boom bap, crunk, instr hip, sthn hip-hop. |
| [`themes_rock`](#themes-rock) | Rock, sophisti-pop, coastrock, indus rock, gothic roc 2, jangle pop, dangdut, khmerrock, anadolurock, arena funk, worldbeat, power pop. |
| [`themes_punk`](#themes-punk) | Punk, death metal, art punk, emo, screamo, indus metal, grebo, post-punk, nwobhm, thrash metal, speed metal, prog metal, power metal, metalcore, hardcore, deathrock, cold wave, pop-punk, nu metal, black metal, ska punk, skate punk. |
| [`themes_blues`](#themes-blues) | Blues, sludge metal, hambone, rock & roll, jam band, prog folk, folk rock, country rock, heartland, sthn rock, roots rock, heavy prog, rock espanol, zydeco, blues rock, boogie rock, acid rock, glam rock, gothic rock, garage rock, psych rock, englishpsych, proto-punk, deadpan glam, heavy metal, outlaw ctry, slowcore, art pop, doom metal, batcave goth, leeds goth, gothic metal, symph metal, britpop, post-britpop, glam metal, college rock, rap rock, worship. |
| [`themes_jazz`](#themes-jazz) | Jazz, ethio-jazz, balkan brass, modal jazz, latin jazz, cape jazz, indo jazz, j jazz. |
| [`themes_ambient`](#themes-ambient) | Ambient, vaporwave, neoclassical, drone, post-rock, minimal, space rock, yayue, gagaku, zodiak, art rock, dungeonsynth, nordic score, dramascore, tapemusic. |
| [`themes_chip`](#themes-chip) | Chip, news fanfare, news theme. |
| [`themes_country`](#themes-country) | Country, skiffle, folkduo, world folk, alt country, soft folk, son cubano, bolero, mambo, choro, mento, nuevacancion, palm-wine, trot, luk thung, nhac vang, filmi, qawwali, afghan pop, catalan, tappa, thumri, kriti, varnam, carnatic, lundu, habanera, danzon, maxixe, nashville, mtn ctry, descarga, cuban rumba, neotrad ctry, indie folk. |
| [`themes_synthpop`](#themes-synthpop) | Synthpop, synth soul, gospel pop, country pop, fm soul, indus dance, synthduo, fm pop, rai, minneapolis, electro-indu, electropop, hi-nrg, copshowsynth, chase theme, teen pop, ccm, indietronica. |
| [`themes_gospel`](#themes-gospel) | Gospel, psych soul, new jack 2, hip-hop soul, detroit soul, r&b, power ballad, boy band, alt r&b, yacht soul, piano, phillysoul, quiet storm, r&b 2, retro-soul. |
| [`themes_trap`](#themes-trap) | Trap, mahraganat. |
| [`themes_afrobeat`](#themes-afrobeat) | Afrobeat, avant-funk, afrobeats, congorumba, mande guitar, soukous, benga, makossa. |
| [`themes_dub`](#themes-dub) | Dub, vienna, downtempo. |
| [`themes_kraut`](#themes-kraut) | Kraut, motorik. |
| [`themes_dream_pop`](#themes-dream-pop) | Dream pop, shoegaze, ambient pop, balearic. |
| [`themes_waltz`](#themes-waltz) | Waltz, bal-musette. |
| [`themes_ska`](#themes-ska) | Ska, rocksteady. |
| [`themes_cumbia`](#themes-cumbia) | Cumbia, vallenato. |
| [`themes_tango`](#themes-tango) | Tango, pavane, grand opera, contradanza, iskelma. |
| [`themes_polka`](#themes-polka) | Polka, corridos, norteno, banda, pizzica, schlager. |
| [`themes_highlife`](#themes-highlife) | Highlife, hiplife. |
| [`themes_swing`](#themes-swing) | Swing, kwela, shidaiqu, hot swing, sweet band, jump blues, west swing, tsaba-tsaba, crime jazz. |
| [`themes_samba`](#themes-samba) | Samba, kizomba. |
| [`themes_reggaeton`](#themes-reggaeton) | Reggaeton, punjabi pop, soundsystem. |
| [`themes_city_pop`](#themes-city-pop) | City pop, beat group, dusseldorf, merseybeat, psych pop, robot pop, orchpsych, chamber pop, analogue, gothsynth, tropicalia, cantopop, mandopop, manila sound, baroque pop, techno-pop, outrun, retro horror, soft rock, new pop, j-pop, versailles, golden age, suspense, spaghetti, spy score, horror synth, spaceopera, epichybrid, trailer, fantasyscore, west film. |
| [`themes_ballad`](#themes-ballad) | Ballad, bulgarian, sea shanty, appalachian, nordic folk, nursery. |
| [`themes_garage`](#themes-garage) | Garage, dubstep. |
| [`themes_chorale`](#themes-chorale) | Chorale, fugue, gregorian, counterpoint, organum, troubadour, oratorio, requiem, zema, taqsim, guqin, dhrupad, bada khyal, ottoman, sticheron, sequence, winchester, antiphon, sacred conc, field holler, oxyrhynchus, contenance, georgian, seannos, dastgah, khyal, doina, chazzanut. |
| [`themes_bluegrass`](#themes-bluegrass) | Bluegrass, gypsy jazz. |
| [`themes_mariachi`](#themes-mariachi) | Mariachi, nationalism. |
| [`themes_trip_hop`](#themes-trip-hop) | Trip hop, noir-hop, whisper rap, chill-out, torch breaks, bristolsound. |
| [`themes_salsa`](#themes-salsa) | Salsa, latin pop. |
| [`themes_ragtime`](#themes-ragtime) | Ragtime, crooner, christmas, parlour, marabi, enka, tin pan, serial, pipa, opera seria, modinha, neworleans, boogiewoogie, berlinschool, music hall, territory, cologne, hohlefels, jiahu, urlyre, hurrian cult, delphic, carmen, trad jazz. |
| [`themes_big_beat`](#themes-big-beat) | Big beat, electro, funk carioca, miami bass. |
| [`themes_merengue`](#themes-merengue) | Merengue, forro, mbaqanga, bhangra. |
| [`themes_bachata`](#themes-bachata) | Bachata, calypso. |
| [`themes_grunge`](#themes-grunge) | Grunge, music-hall, post-grunge. |
| [`themes_prog_rock`](#themes-prog-rock) | Prog rock, studio prog, bleak prog, rock opera, suite prog, newwave prog, synth prog, modern prog. |
| [`themes_yacht_rock`](#themes-yacht-rock) | Yacht rock, aor, jazz fusion, stadium prog, iranian pop, sitcom theme, sitcom sting, horrorscore, smooth jazz. |
| [`themes_new_jack`](#themes-new-jack) | New jack, newjackband. |
| [`themes_g__funk`](#themes-g-funk) | G-funk, chopped, witch house. |
| [`themes_klezmer`](#themes-klezmer) | Klezmer, ballet, huayno, cajun. |
| [`themes_fado`](#themes-fado) | Fado, continuo, concerto, classical, symphony, string qt, piano sonata, nocturne, etude, character, concert, romantic, variations, symph poem, musikdrama, verismo, impressionis, barcarolle, kroncong, rebetiko, bel canto, andalusi, lied, delta blues, abbasid, operetta, furniture, show tune, honky-tonk, old-time, chanson, photoplay, zajal, qiyan court, hardingfele, tasnif, scotsfiddle. |
| [`themes_gamelan`](#themes-gamelan) | Gamelan, estampie, shaabi, arabesque, irish trad, firqa, nuba, kunqu, hui opera, qinqiang, sizhu, beirut tarab, nordic jazz, lautari 2, tarab, peking opera, muwashshah, lautari. |
| [`themes_barbershop`](#themes-barbershop) | Barbershop, polychoral, hymn, ars nova, mbube, sacred harp, isorhythm, spirituals, franco-flemi, seconda prat, skolion, pygmy, jubilee qt. |

## cycle

```text
cycle(name)
```

---- the changes: a bar a chord, numerals of the mode.

Table: Parameters of cycle

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## drums_bigroom

```text
drums_bigroom()
```

---- the drum patterns (40), and who plays each BIGROOM, EURODANCE.

## drums_nu_jazz

```text
drums_nu_jazz()
```

Nu jazz, eurodisco, hi-nrg.

## drums_electro_body

```text
drums_electro_body()
```

Electro body, indus rock, indus metal.

## drums_bleep_techno

```text
drums_bleep_techno()
```

Bleep techno, horror synth.

## drums_girl_group

```text
drums_girl_group()
```

Girl group, art punk, emo, deadpan glam, soft folk, trot, electropop, schlager, psych pop, gothsynth, new pop, marabi, enka, rockabilly, stadium prog, sitcom theme, honky-tonk.

## drums_psych_funk

```text
drums_psych_funk()
```

Psych funk, sophisti-pop.

## drums_boom_bap

```text
drums_boom_bap()
```

Boom bap, heavy prog, art rock.

## drums_rock

```text
drums_rock()
```

Rock, boogie rock.

## drums_coastrock

```text
drums_coastrock()
```

Coastrock, gothic roc 2.

## drums_jangle_pop

```text
drums_jangle_pop()
```

Jangle pop, khmerrock, power pop, jam band, blues rock, cape jazz, ccm, shoegaze, tsaba-tsaba, beat group, soft rock, garage, music-hall, g-funk.

## drums_punk

```text
drums_punk()
```

Punk, prog metal, cold wave, garage rock, leeds goth, surf, synthpop, techno-pop.

## drums_death_metal

```text
drums_death_metal()
```

Death metal, hardcore.

## drums_speed_metal

```text
drums_speed_metal()
```

Speed metal, skate punk.

## drums_pop__punk

```text
drums_pop__punk()
```

Pop-punk, heartland, sthn rock, acid rock, symph metal, indus dance, chase theme.

## drums_ska_punk

```text
drums_ska_punk()
```

Ska punk, norteno.

## drums_blues

```text
drums_blues()
```

Blues, gospel, crime jazz, spy score.

## drums_sludge_metal

```text
drums_sludge_metal()
```

Sludge metal, post-rock.

## drums_folk_rock

```text
drums_folk_rock()
```

Folk rock, outlaw ctry, luk thung.

## drums_doom_metal

```text
drums_doom_metal()
```

Doom metal, bleak prog.

## drums_rap_rock

```text
drums_rap_rock()
```

Rap rock, synth prog.

## drums_j_jazz

```text
drums_j_jazz()
```

J jazz, country.

## drums_reggae

```text
drums_reggae()
```

Reggae, dub.

## drums_vaporwave

```text
drums_vaporwave()
```

Vaporwave, space rock.

## drums_dramascore

```text
drums_dramascore()
```

Dramascore, nuevacancion.

## drums_chip

```text
drums_chip()
```

Chip, kraut, dream pop, lo-fi, city pop, trip hop, grunge, prog rock, studio prog, newwave prog, psych.

## drums_bolero

```text
drums_bolero()
```

Bolero, nhac vang.

## drums_filmi

```text
drums_filmi()
```

Filmi, afghan pop.

## drums_mtn_ctry

```text
drums_mtn_ctry()
```

Mtn ctry, spaghetti.

## drums_synth_soul

```text
drums_synth_soul()
```

Synth soul, analogue.

## drums_tango

```text
drums_tango()
```

Tango, grand opera.

## drums_new_wave

```text
drums_new_wave()
```

New wave, kwela.

## drums_shidaiqu

```text
drums_shidaiqu()
```

Shidaiqu, trad jazz.

## drums_west_swing

```text
drums_west_swing()
```

West swing, outrun, territory.

## drums_mandopop

```text
drums_mandopop()
```

Mandopop, jazz fusion.

## drums_fantasyscore

```text
drums_fantasyscore()
```

Fantasyscore, horrorscore.

## drums_ballad

```text
drums_ballad()
```

Ballad, bulgarian.

## drums_breakbeat

```text
drums_breakbeat()
```

Breakbeat, big beat.

## drums_klezmer

```text
drums_klezmer()
```

Klezmer, ballet.

## drums_firqa

```text
drums_firqa()
```

Firqa, tarab.

## drums_kunqu

```text
drums_kunqu()
```

Kunqu, sizhu.

## themes_house

```text
themes_house()
```

---- the themes (49 sets: the bass's, the third chair's, the lead's), and who plays each HOUSE, BIGROOM, MELODIC, MADCHESTER, ALT DANCE, KWAITO, COUPE-DECALE, FOOTWORK, GQOM, BAGGY, NU JAZZ, TROMSO.

## themes_techno

```text
themes_techno()
```

Techno, electro body, bleep techno, indus, hardcorerave.

## themes_disco

```text
themes_disco()
```

Disco, nthn soul, dance-pop, dance-rock, al jeel, italo disco, girl group, boogie.

## themes_funk

```text
themes_funk()
```

Funk, psych soul 2, conscious, alt hip-hop, jazz rap, prog soul, retrofunkpop, blue-eyed, songwriter, eurodisco, amenbreak, blockparty, psych funk, new orleans, deep funk, jazz-funk, go-go, acid jazz, funk rock.

## themes_boom_bap

```text
themes_boom_bap()
```

Boom bap, crunk, instr hip, sthn hip-hop.

## themes_rock

```text
themes_rock()
```

Rock, sophisti-pop, coastrock, indus rock, gothic roc 2, jangle pop, dangdut, khmerrock, anadolurock, arena funk, worldbeat, power pop.

## themes_punk

```text
themes_punk()
```

Punk, death metal, art punk, emo, screamo, indus metal, grebo, post-punk, nwobhm, thrash metal, speed metal, prog metal, power metal, metalcore, hardcore, deathrock, cold wave, pop-punk, nu metal, black metal, ska punk, skate punk.

## themes_blues

```text
themes_blues()
```

Blues, sludge metal, hambone, rock & roll, jam band, prog folk, folk rock, country rock, heartland, sthn rock, roots rock, heavy prog, rock espanol, zydeco, blues rock, boogie rock, acid rock, glam rock, gothic rock, garage rock, psych rock, englishpsych, proto-punk, deadpan glam, heavy metal, outlaw ctry, slowcore, art pop, doom metal, batcave goth, leeds goth, gothic metal, symph metal, britpop, post-britpop, glam metal, college rock, rap rock, worship.

## themes_jazz

```text
themes_jazz()
```

Jazz, ethio-jazz, balkan brass, modal jazz, latin jazz, cape jazz, indo jazz, j jazz.

## themes_ambient

```text
themes_ambient()
```

Ambient, vaporwave, neoclassical, drone, post-rock, minimal, space rock, yayue, gagaku, zodiak, art rock, dungeonsynth, nordic score, dramascore, tapemusic.

## themes_chip

```text
themes_chip()
```

Chip, news fanfare, news theme.

## themes_country

```text
themes_country()
```

Country, skiffle, folkduo, world folk, alt country, soft folk, son cubano, bolero, mambo, choro, mento, nuevacancion, palm-wine, trot, luk thung, nhac vang, filmi, qawwali, afghan pop, catalan, tappa, thumri, kriti, varnam, carnatic, lundu, habanera, danzon, maxixe, nashville, mtn ctry, descarga, cuban rumba, neotrad ctry, indie folk.

## themes_synthpop

```text
themes_synthpop()
```

Synthpop, synth soul, gospel pop, country pop, fm soul, indus dance, synthduo, fm pop, rai, minneapolis, electro-indu, electropop, hi-nrg, copshowsynth, chase theme, teen pop, ccm, indietronica.

## themes_gospel

```text
themes_gospel()
```

Gospel, psych soul, new jack 2, hip-hop soul, detroit soul, r&b, power ballad, boy band, alt r&b, yacht soul, piano, phillysoul, quiet storm, r&b 2, retro-soul.

## themes_trap

```text
themes_trap()
```

Trap, mahraganat.

## themes_afrobeat

```text
themes_afrobeat()
```

Afrobeat, avant-funk, afrobeats, congorumba, mande guitar, soukous, benga, makossa.

## themes_dub

```text
themes_dub()
```

Dub, vienna, downtempo.

## themes_kraut

```text
themes_kraut()
```

Kraut, motorik.

## themes_dream_pop

```text
themes_dream_pop()
```

Dream pop, shoegaze, ambient pop, balearic.

## themes_waltz

```text
themes_waltz()
```

Waltz, bal-musette.

## themes_ska

```text
themes_ska()
```

Ska, rocksteady.

## themes_cumbia

```text
themes_cumbia()
```

Cumbia, vallenato.

## themes_tango

```text
themes_tango()
```

Tango, pavane, grand opera, contradanza, iskelma.

## themes_polka

```text
themes_polka()
```

Polka, corridos, norteno, banda, pizzica, schlager.

## themes_highlife

```text
themes_highlife()
```

Highlife, hiplife.

## themes_swing

```text
themes_swing()
```

Swing, kwela, shidaiqu, hot swing, sweet band, jump blues, west swing, tsaba-tsaba, crime jazz.

## themes_samba

```text
themes_samba()
```

Samba, kizomba.

## themes_reggaeton

```text
themes_reggaeton()
```

Reggaeton, punjabi pop, soundsystem.

## themes_city_pop

```text
themes_city_pop()
```

City pop, beat group, dusseldorf, merseybeat, psych pop, robot pop, orchpsych, chamber pop, analogue, gothsynth, tropicalia, cantopop, mandopop, manila sound, baroque pop, techno-pop, outrun, retro horror, soft rock, new pop, j-pop, versailles, golden age, suspense, spaghetti, spy score, horror synth, spaceopera, epichybrid, trailer, fantasyscore, west film.

## themes_ballad

```text
themes_ballad()
```

Ballad, bulgarian, sea shanty, appalachian, nordic folk, nursery.

## themes_garage

```text
themes_garage()
```

Garage, dubstep.

## themes_chorale

```text
themes_chorale()
```

Chorale, fugue, gregorian, counterpoint, organum, troubadour, oratorio, requiem, zema, taqsim, guqin, dhrupad, bada khyal, ottoman, sticheron, sequence, winchester, antiphon, sacred conc, field holler, oxyrhynchus, contenance, georgian, seannos, dastgah, khyal, doina, chazzanut.

## themes_bluegrass

```text
themes_bluegrass()
```

Bluegrass, gypsy jazz.

## themes_mariachi

```text
themes_mariachi()
```

Mariachi, nationalism.

## themes_trip_hop

```text
themes_trip_hop()
```

Trip hop, noir-hop, whisper rap, chill-out, torch breaks, bristolsound.

## themes_salsa

```text
themes_salsa()
```

Salsa, latin pop.

## themes_ragtime

```text
themes_ragtime()
```

Ragtime, crooner, christmas, parlour, marabi, enka, tin pan, serial, pipa, opera seria, modinha, neworleans, boogiewoogie, berlinschool, music hall, territory, cologne, hohlefels, jiahu, urlyre, hurrian cult, delphic, carmen, trad jazz.

## themes_big_beat

```text
themes_big_beat()
```

Big beat, electro, funk carioca, miami bass.

## themes_merengue

```text
themes_merengue()
```

Merengue, forro, mbaqanga, bhangra.

## themes_bachata

```text
themes_bachata()
```

Bachata, calypso.

## themes_grunge

```text
themes_grunge()
```

Grunge, music-hall, post-grunge.

## themes_prog_rock

```text
themes_prog_rock()
```

Prog rock, studio prog, bleak prog, rock opera, suite prog, newwave prog, synth prog, modern prog.

## themes_yacht_rock

```text
themes_yacht_rock()
```

Yacht rock, aor, jazz fusion, stadium prog, iranian pop, sitcom theme, sitcom sting, horrorscore, smooth jazz.

## themes_new_jack

```text
themes_new_jack()
```

New jack, newjackband.

## themes_g__funk

```text
themes_g__funk()
```

G-funk, chopped, witch house.

## themes_klezmer

```text
themes_klezmer()
```

Klezmer, ballet, huayno, cajun.

## themes_fado

```text
themes_fado()
```

Fado, continuo, concerto, classical, symphony, string qt, piano sonata, nocturne, etude, character, concert, romantic, variations, symph poem, musikdrama, verismo, impressionis, barcarolle, kroncong, rebetiko, bel canto, andalusi, lied, delta blues, abbasid, operetta, furniture, show tune, honky-tonk, old-time, chanson, photoplay, zajal, qiyan court, hardingfele, tasnif, scotsfiddle.

## themes_gamelan

```text
themes_gamelan()
```

Gamelan, estampie, shaabi, arabesque, irish trad, firqa, nuba, kunqu, hui opera, qinqiang, sizhu, beirut tarab, nordic jazz, lautari 2, tarab, peking opera, muwashshah, lautari.

## themes_barbershop

```text
themes_barbershop()
```

Barbershop, polychoral, hymn, ars nova, mbube, sacred harp, isorhythm, spirituals, franco-flemi, seconda prat, skolion, pygmy, jubilee qt.
