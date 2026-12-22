# Scales

<!-- reference -->

Lists the scales a song can use, with the steps of each one.

A scale is the set of notes that belong to the key. It guides the note editor, the chord tools and the commands that write parts. The steps count semitones up from the root.

```spl alone
song.key value=2
song.scale value="DORIAN"
say song.scale
```

```result
DORIAN
```

Table: scales

| Name | Steps from the root | On C | Description |
| --- | --- | --- | --- |
| **MAJOR** | 0 2 4 5 7 9 11 | C D E F G A B | Gives the bright scale of most pop and folk songs. |
| **MINOR** | 0 2 3 5 7 8 10 | C D D# F G G# A# | Gives the natural minor scale, darker than major, with low third, sixth and seventh. |
| **DORIAN** | 0 2 3 5 7 9 10 | C D D# F G A A# | Gives a minor scale with a raised sixth, common in funk and jazz. |
| **PHRYGIAN** | 0 1 3 5 7 8 10 | C C# D# F G G# A# | Gives a minor scale with a second one semitone above the root, for a tense, dark sound. |
| **LYDIAN** | 0 2 4 6 7 9 11 | C D E F# G A B | Gives a major scale with a raised fourth, which sounds open and floating. |
| **MIXOLYDIAN** | 0 2 4 5 7 9 10 | C D E F G A A# | Gives a major scale with a lowered seventh, common in rock and blues. |
| **HARMONIC MIN** | 0 2 3 5 7 8 11 | C D D# F G G# B | Gives a minor scale with a raised seventh that pulls up to the root. |
| **PENTA MAJOR** | 0 2 4 7 9 | C D E G A | Gives five notes of the major scale with no semitones between them. |
| **PENTA MINOR** | 0 3 5 7 10 | C D# F G A# | Gives five notes of the minor scale with no semitones between them. Many rock and blues lines use it. |
| **BLUES** | 0 3 5 6 7 10 | C D# F F# G A# | Gives the minor pentatonic with one more note between the fourth and the fifth. |
| **HIJAZ** | 0 1 4 5 7 8 10 | C C# E F G G# A# | Gives a scale with a wide step of three semitones between its second and third notes. It is known from Arabic and Turkish music. |
| **SHUR** | 0 1 3 5 7 8 10 | C C# D# F G G# A# | Gives the Persian scale of Shur in equal semitones. The tuning SHUR adds its quarter tones. |
| **HOMAYUN** | 0 1 4 5 7 8 10 | C C# E F G G# A# | Gives the Persian scale of Homayun in equal semitones, with the same steps as HIJAZ. The tuning HOMAYUN adds its quarter tones. |
| **CHAHARGAH** | 0 1 4 5 7 8 11 | C C# E F G G# B | Gives the Persian scale of Chahargah in equal semitones, with two wide steps. The tuning CHAHARGAH adds its quarter tones. |
| **PELOG** | 0 1 3 7 8 | C C# D# G G# | Gives five notes near those of a Javanese gamelan. The tuning PELOG comes closer. |
| **CHROMATIC** | 0 1 2 3 4 5 6 7 8 9 10 11 | C C# D D# E F F# G G# A A# B | Gives all twelve notes, so nothing is outside the scale. |

## Related topics

- [Tunings and scales](../tunings.md)
- [Chords and voices](../chords.md)
