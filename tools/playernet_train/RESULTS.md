# Learned instruments · 29 December 2026

The page loads all 20 cards. Sub Organ Brass and Neural Reed Synth use breath, pitch and brightness. Bow adds contact and vibrato in custom role-3 patches. Universal GM and Neural9 use harmonic and noise bands from family ⌊program/8⌋, including family 6 for Glass Choir Pluck and 8 for Neural Reed Synth. `ddsp-gm` backs up missing families. No direct use turned up in 34 bundled songs. Standard GM routes to 96 models and 32 synths.

[Sources](sources.json) are Iowa MIS (I), TinySOL, Ircam (T), FluidR3 (F) and VocalSet cycles (V). Each row compares old → new mean absolute errors for a .bin file. Attack covers 100 ms. Level covers the full peak-normalized curve. [Band distances](README.md) use 24 DDSP outputs or three estimated player bands before filtering. Each .card.json gives individual bands.

| File | Fit | Notes | dB/band | Attack | Level |
|---|---|---:|---:|---:|---:|
| player-bow | I,T | 56 | 5.49→4.46 | 0.163→0.128 | 0.193→0.144 |
| player-brass | I | 30 | 12.44→7.26 | 0.626→0.221 | 0.773→0.108 |
| player-wind | I | 30 | 10.66→8.64 | 0.555→0.149 | 0.752→0.085 |
| ddsp-gm | F,V | 135 | 8.12→7.62 | 0.212→0.204 | 0.211→0.190 |
| ddsp-fam-0 | F | 8 | 7.63→6.62 | 0.161→0.149 | 0.184→0.136 |
| ddsp-fam-1 | F | 8 | 10.23→8.93 | 0.173→0.101 | 0.198→0.110 |
| ddsp-fam-2 | F | 8 | 8.41→8.03 | 0.194→0.157 | 0.186→0.141 |
| ddsp-fam-3 | F | 8 | 9.44→7.82 | 0.146→0.125 | 0.160→0.145 |
| ddsp-fam-4 | F | 8 | 9.63→6.39 | 0.206→0.102 | 0.209→0.088 |
| ddsp-fam-5 | F | 7 | 6.41→5.64 | 0.182→0.175 | 0.141→0.137 |
| ddsp-fam-6 | F,V | 8 | 11.82→6.13 | 0.427→0.211 | 0.423→0.161 |
| ddsp-fam-7 | F | 8 | 5.14→4.60 | 0.133→0.090 | 0.134→0.122 |
| ddsp-fam-8 | F | 8 | 4.99→4.55 | 0.148→0.125 | 0.099→0.093 |
| ddsp-fam-9 | F | 8 | 10.15→5.95 | 0.188→0.180 | 0.296→0.216 |
| ddsp-fam-10 | F | 9 | 16.29→6.58 | 0.288→0.104 | 0.305→0.112 |
| ddsp-fam-11 | F | 8 | 11.46→6.16 | 0.236→0.165 | 0.222→0.171 |
| ddsp-fam-12 | F | 8 | 8.85→8.11 | 0.227→0.206 | 0.210→0.196 |
| ddsp-fam-13 | F | 8 | 7.91→7.02 | 0.146→0.090 | 0.152→0.093 |
| ddsp-fam-14 | F | 7 | 12.61→10.98 | 0.183→0.132 | 0.113→0.069 |
| ddsp-fam-15 | F | 16 | 3.07→2.68 | 0.140→0.095 | 0.139→0.111 |

**GestureFit.h** · I,T · 2,528 training notes and 641 reserved notes. Eight-point onset MAE fell from 0.178 to 0.135. Soft oboe (0.170→0.187) and firm horn (0.209→0.210) slipped.

**Limits** · Players held out viola, horn and oboe. DDSP reserved high zones. Family 15 has only one take per effect, so its test shifts playback pitch ±3 semitones. Validation informed retries, including a string-family restart. Percussion has the largest band error. 94 of 417 individual bands worsened despite lower means. The 27 WAV pairs in `build/listen` share gain within each pair. Solo brass and wind rose 14.5 and 13.3 dB RMS.
