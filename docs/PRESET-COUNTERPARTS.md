# Finding sounds from the former Models shelf

Search for the name in the second column. A slash separates a kit from the pad to play. The 24 restored patches are in [registrations.spl](../ui/spl/presets/patches/registrations.spl). They include the individual organ registrations and church bell because a shared oscillator alone does not identify those sounds.

The four basic waves use the Basics wavetable. The twelve fitted instruments run the physical and modal programs 171–182 of [AcousticModels.h](../src/stellate88/AcousticModels.h) through Neural 9 core 0. The two built drums use a mallet and a membrane. None of the restored sounds uses a granular source or neural inference.

## Paired measurements

The old side uses the catalog references and single-operator patch setup from `dcf3d87b7`. The present side uses the library patch or pad with its factory trim. Both use the same 48 kHz engine, MIDI velocity 100 and the indicated key, including each pad’s assigned key. Each probe holds for 1.25 seconds and measures 2.75 seconds with the [Alike ear](../ui/alike-ear.js). The two dB readings measure the loudest weighted 400 ms. A restored patch matched both the level and the full feature vector of the old probe.

Existing counterparts use the same voice family, physical model or drum program. Their tuning, envelope and level can differ. One note cannot establish equivalence over the full range.

| Former sound | Present sound | Location | Key | Former dB | Present dB |
|---|---|---|---:|---:|---:|
| Sine wave | Sine wave | restored | 60 | -27.37 | -27.37 |
| Triangle wave | Triangle wave | restored | 60 | -28.83 | -28.83 |
| Saw wave | Saw wave | restored | 60 | -24.77 | -24.77 |
| Pulse wave | Pulse wave | restored | 60 | -21.29 | -21.29 |
| Violin | Violin, model | existing | 67 | -13.73 | -20.13 |
| Viola | Viola, model | existing | 60 | -24.79 | -22.71 |
| Cello | Cello, model | existing | 60 | -27.10 | -23.07 |
| Double bass | Double bass, model | existing | 60 | -34.12 | -28.41 |
| Oboe | Oboe, model | existing | 72 | -22.34 | -16.40 |
| English horn | English horn, model | existing | 65 | -19.77 | -16.50 |
| Bassoon | Bassoon, model | existing | 60 | -18.18 | -15.74 |
| Contrabassoon | Contrabassoon, model | existing | 36 | -26.75 | -23.75 |
| Clarinet | Clarinet, model | existing | 67 | -22.46 | -19.92 |
| Bass clarinet | Bass clarinet, model | existing | 53 | -19.28 | -15.47 |
| Flute | Flute, model | existing | 76 | -19.47 | -15.89 |
| Piccolo | Piccolo, model | existing | 88 | -18.16 | -17.90 |
| Recorder | Recorder, model | existing | 77 | -19.27 | -18.82 |
| Pan pipes | Pan pipes, model | existing | 74 | -23.38 | -21.96 |
| Shakuhachi | Shakuhachi, model | existing | 72 | -23.36 | -20.33 |
| Ocarina | Ocarina, model | existing | 77 | -23.06 | -16.40 |
| Accordion | Accordion, model | existing | 60 | -20.45 | -22.05 |
| Harmonica | Harmonica, model | existing | 72 | -20.05 | -19.07 |
| Reed organ | Harmonium, model | existing | 60 | -18.27 | -21.61 |
| Melodica | Melodica, model | existing | 72 | -19.11 | -18.14 |
| Pipe organ, flutes | Pipe organ flutes | restored | 60 | -30.96 | -30.96 |
| Pipe organ, principals | Pipe organ, model | existing | 60 | -20.76 | -23.52 |
| Pipe organ, full | Pipe organ full | restored | 60 | -18.39 | -18.39 |
| Tonewheels, ballad | Tonewheels ballad | restored | 60 | -27.56 | -27.56 |
| Tonewheels, jazz | Tonewheels jazz | restored | 60 | -24.33 | -24.33 |
| Tonewheels, shout | Tonewheels shout | restored | 60 | -22.88 | -22.88 |
| Conga | Hand drum kit, model / CONGA | kit pad | 50 | -43.10 | -34.20 |
| Bongo | Hand drum kit, model / BONGO | kit pad | 68 | -36.96 | -25.72 |
| Tabla, dayan | World kit, model / DAYAN | kit pad | 61 | -34.00 | -25.85 |
| Tabla, bayan | World kit, model / BAYAN | kit pad | 40 | -41.79 | -35.11 |
| Djembe | World kit, model / DJEMBE | kit pad | 55 | -35.06 | -43.15 |
| Frame drum | World kit, model / FRAME DRUM | kit pad | 50 | -38.28 | -30.27 |
| Shaker | Hand drum kit, model / SHAKER | kit pad | 60 | -30.68 | -29.13 |
| Tambourine | Hand drum kit, model / TAMBOURINE | kit pad | 60 | -32.39 | -28.78 |
| Church bell | Church bell | restored | 60 | -11.08 | -11.08 |
| Grand piano | Grand piano, model | existing | 60 | -38.87 | -21.42 |
| Nylon guitar | Nylon guitar, model | existing | 52 | -42.49 | -24.46 |
| Steel guitar | Steel guitar, model | existing | 52 | -37.17 | -28.29 |
| Electric guitar | Electric guitar, model | existing | 52 | -30.27 | -19.21 |
| Finger bass | Finger bass, model | existing | 36 | -39.93 | -29.20 |
| Picked bass | Picked bass, model | existing | 36 | -40.69 | -29.93 |
| Upright bass | Upright bass, model | existing | 36 | -41.33 | -29.57 |
| Trumpet | Trumpet, model | existing | 64 | -25.08 | -16.05 |
| Flugelhorn | Flugelhorn, model | existing | 60 | -24.90 | -17.06 |
| Trombone | Trombone, model | existing | 60 | -28.41 | -22.66 |
| French horn | French horn, model | existing | 60 | -40.02 | -20.66 |
| Tuba | Tuba, model | existing | 60 | -43.95 | -28.81 |
| Soprano sax | Soprano sax, model | existing | 67 | -22.60 | -17.98 |
| Alto sax | Alto sax, model | existing | 60 | -25.33 | -19.81 |
| Tenor sax | Tenor sax, model | existing | 60 | -28.14 | -17.88 |
| Baritone sax | Baritone sax, model | existing | 60 | -21.48 | -18.35 |
| Tine piano | Fitted tine piano | restored | 60 | -27.33 | -27.33 |
| Reed piano | Fitted reed piano | restored | 60 | -29.26 | -29.26 |
| Clav | Fitted clav | restored | 60 | -28.72 | -28.72 |
| Cathedral organ | Fitted cathedral organ | restored | 60 | -30.99 | -30.99 |
| Tonewheel organ | Fitted tonewheel organ | restored | 60 | -26.72 | -26.72 |
| Positive organ | Fitted positive organ | restored | 60 | -25.70 | -25.70 |
| Violin, fitted | Fitted violin | restored | 60 | -31.13 | -31.13 |
| Cello, fitted | Fitted cello | restored | 60 | -25.96 | -25.96 |
| Chamber strings | Fitted chamber strings | restored | 60 | -34.04 | -34.04 |
| Flute, fitted | Fitted flute | restored | 60 | -32.09 | -32.09 |
| Marimba | Fitted marimba | restored | 60 | -34.06 | -34.06 |
| Vibraphone | Fitted vibraphone | restored | 60 | -36.86 | -36.86 |
| Jazz kick | Jazz kit, model / JAZZ KICK | kit pad | 60 | -46.07 | -37.47 |
| Room kick | Room kit, model / ROOM KICK | kit pad | 60 | -44.72 | -38.54 |
| Jazz snare | Jazz kit, model / JAZZ SNARE | kit pad | 60 | -35.03 | -28.47 |
| Room snare | Room kit, model / ROOM SNARE | kit pad | 60 | -32.01 | -27.50 |
| Brush snare | Jazz kit, model / BRUSH SNARE | kit pad | 60 | -34.90 | -29.59 |
| Jazz tom | Jazz kit, model / JAZZ TOM | kit pad | 60 | -34.42 | -27.69 |
| Floor tom | Room kit, model / FLOOR TOM | kit pad | 60 | -32.65 | -29.07 |
| Side stick | Jazz kit, model / SIDE STICK | kit pad | 60 | -36.26 | -31.50 |
| Closed hat | Jazz kit, model / JAZZ HAT | kit pad | 60 | -36.61 | -35.03 |
| Open hat | Jazz kit, model / OPEN HAT | kit pad | 60 | -22.07 | -20.36 |
| Jazz ride | Jazz kit, model / JAZZ RIDE | kit pad | 60 | -26.43 | -23.11 |
| Crash | Room kit, model / CRASH | kit pad | 60 | -23.39 | -22.44 |
| Timpani | Timpani, built | restored | 48 | -38.74 | -38.74 |
| Concert bass drum | Concert bass drum, built | restored | 48 | -20.47 | -20.47 |
| Bass singer | Bass, sung | existing | 48 | -9.73 | -19.77 |
| Tenor singer | Tenor, sung | existing | 60 | -10.25 | -8.28 |
| Alto singer | Contralto, sung | existing | 60 | -10.25 | -20.23 |
| Soprano singer | Soprano, sung | existing | 67 | -7.28 | -8.05 |
