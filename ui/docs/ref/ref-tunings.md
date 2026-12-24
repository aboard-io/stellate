# Tunings

<!-- reference -->

Lists the tunings a song or a track can use: how high each key sounds.

A tuning is measured from the key of the song in cents, with 100 cents to a semitone of a piano. Tunings with twelve notes keep the layout of the keyboard. The others say how they place their notes on the keys.

```spl alone
song.tuning value=1
say song.tuning.name
```

```result
JUST
```

Table: tunings

| Name | Notes | Description |
| --- | --- | --- |
| **EQUAL** | 12 | Divides the octave into twelve equal steps of 100 cents, as a piano does. Every key sounds the same. |
| **JUST** | 12 | Tunes the notes in simple ratios from the key, so the main chords do not beat. Chords far from the key sound rough. |
| **PYTHAGOREAN** | 12 | Tunes the notes by pure fifths from the key. Fifths are still, and thirds are wide and bright. |
| **MEANTONE** | 12 | Tunes the fifths a little narrow to give pure thirds. Chords near the key sound calm, and far ones sound sour. |
| **19 EQUAL** | 19 | Divides the octave into 19 equal steps, one step a key from middle C. An octave then takes 19 keys. |
| **24 EQUAL** | 24 | Divides the octave into 24 quarter tones, one step a key. An octave then takes 24 keys. |
| **31 EQUAL** | 31 | Divides the octave into 31 equal steps, one step a key. Its thirds are close to pure, and an octave takes 31 keys. |
| **BOHLEN-PIERCE** | 13 | Divides an octave and a fifth into 13 steps, one step a key. It has no octaves. |
| **RAST** | 12 | Tunes the third and the seventh a quarter tone low, as in the Arabic maqam Rast. |
| **BAYATI** | 12 | Puts the second three quarters of a tone above the key, as in the Arabic maqam Bayati. |
| **SHUR** | 12 | Puts the second three quarters of a tone above the key, as in the Persian dastgah Shur. |
| **HOMAYUN** | 12 | Tunes the second as in the Persian dastgah Homayun, to use with a major third above it. |
| **CHAHARGAH** | 12 | Raises both the low second and the low sixth by a quarter tone, as in the Persian dastgah Chahargah. |
| **SLENDRO** | 5 | Divides the octave into five equal steps of 240 cents, near those of a Javanese gamelan. Each key plays the nearest one. |
| **PELOG** | 7 | Puts the seven uneven steps of a Javanese gamelan on the white keys. |

## Related topics

- [Tunings and scales](../tunings.md)
