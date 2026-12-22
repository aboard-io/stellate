# Why the cello still sounds brassy

Stellate 88 research note, December 2026

## Original measurements before coupling

The two delay lines in `src/stellate88/Bowed.cpp` already support the travelling kink of Helmholtz motion. The contact divides a string of constant total length. Pressure, signed speed and contact lanes reach the model. The broad brushstroke of the physics is worth keeping.

I compared contact velocity with eight of [Robert Mores' 2018 G-string measurements](https://doi.org/10.5281/zenodo.1257872) (CC BY 4.0). A player bowed a 68 cm steel G2 string on a monochord. Both transverse displacement and twist were measured. [Mores describes the sensor and integration](https://pub.dega-akustik.de/DAGA_2018/data/articles/000415.pdf). The comparison uses the derivative of transverse displacement only. It measures motion before microphone pickup.

| Distance from bridge | Measured | Model at pressure 114 | Model at pressure 65 |
|---|---:|---:|---:|
| 4 cm | 6.28% | 6.33% | 11.94% |
| 6 cm | 8.96% | 9.20% | 9.23% |
| 8 cm | 11.90% | 12.02% | 12.19% |
| 10 cm | 14.38% | 7.43% | 14.03% |

Percentages describe the fraction of time the dominant velocity excursion exceeds half its typical peak, averaged over the two stroke directions. This is a proxy for slip duration. Multiple slips and rounded edges can change it. The median pitch was within 0.21 Hz of the reference at all four positions. This test cannot identify the cause of perceived brassiness. The player varied speed and pressure. The engine used the preset force and speed magnitudes and a fixed velocity. Engine control units have no calibration to newtons or metres per second. The reference has rigid terminations and no cello body.

Reproduce with Python, NumPy, SciPy and C++17. Download the eight files matching `session_20171120_torsion_zum_steg_{4,6,8,10}_{d,u}.mat` from the linked record. Run `python tools/model_lab/bow_motion.py DIRECTORY`. The probe builds in a temporary directory and observes velocity at the bow. It discards 500 ms of startup, smooths both signals at 48 kHz with a three-sample Gaussian sigma, rejects quiet frames and compares medians over 100 ms windows. The two simulated bow signs are arbitrary relative to the sensor wiring.

## Shared bridge implementation

Each track has one six-mode body. Bowed strings, piano, guitar and the string component of Material Fuse send motion before the microphone stage. The summed force and torque drive alternating modes. Each string receives the translation and its share of the rocking motion after 16 samples. The first enabled string operator selects the family. The bridge estimates playing position from pitch. The frequencies and coupling strengths are approximate. Unison copies still use their separate rendering path.

The bow now receives the moving bridge reflection. Sliding work reduces grip and grip recovers as the contact cools. Player backs off pressure toward the fingerboard unless the pressure lane sets it explicitly. With the preset and both stroke directions, the probe now measures 6.33%, 9.21%, 12.12% and 14.55% at the four distances above. This checks steady motion on one string only.

For cello, `tools/model_lab/cello_radiation.py` fits harmonic corrections against isolated Philharmonia arco notes. These filters follow the initial pitch and affect sound after the feedback loop. Large pitch slides can move away from the fitted bands. The independent microphone controls remain downstream.

Run the command at the top of `tests/string-body.cpp` to check reciprocity, delay, decay and block boundaries. The articulation and string-contact tests exercise lane changes during sustained notes.

## Connected cello strokes

For a same-direction change on the same estimated string, the waveguide maps the two incoming waves to the new speaking length. Transfer is limited to the latest released voice of the same sound with a player gesture gap under about 50 ms and sufficient remaining grip. Simultaneously held notes keep their own waves. A crossing carries bow friction history while the old string rings at its previous contact point. A reversal lets the hair catch again as velocity approaches zero. This is an approximation and course selection still follows pitch.

The radiation fit now accounts for the complex response of all twelve bands together at three tunings. To regenerate the uncorrected probe, temporarily use `out = .86f*s.roll;` in the cello output stage, rebuild and run `tools/model_lab/cello_probe.mjs` with an output directory. Restore the corrected output, generate the include with `tools/model_lab/cello_radiation.py` and rebuild. The fit uses normalized magnitudes from adjacent keys. It cannot reproduce the phase or directionality of a specific instrument.

Run the command in `tests/cello-contact.cpp` for the state transfer, string crossing, late reversal and release checks at 44.1, 48 and 96 kHz.

## Original research priorities

1. **Find the stable region for each string.** The 10 cm mismatch is sensitive to pressure. A fixed pressure reduction also spoils the 4 cm result. [Schoonderwaldt's bowing-machine work](https://dael.euracoustics.org/landing_pages/aaua/64871.html) found bow force was the strongest influence on spectral brightness in those experiments. Distance and speed change which forces work. Fit stable single-slip, double-slip and irregular regions across all three controls using [robotic G2 measurements](https://zenodo.org/records/17782538). Start with the default bow point, approximately 4.16 cm on a 68 cm string. Let Player coordinate the controls while manual lanes retain authority.
2. **Test attacks from rest.** The first catch currently writes a partial travelling wave into both delay lines. This can mask the difference between a clean attack, a slow catch and a scrape. Compare it with starting from rest under a force and acceleration trajectory. Measure cycles until regular motion and inspect extra releases. [Galluzzo's cello D-string apparatus](https://euphonics.org/9-3-2-the-galluzzo-bowing-machine/) and [Guettler analysis](https://euphonics.org/9-5-4-automated-analysis-of-bowed-string-transients/) give a practical benchmark. The G2 measurements above do not validate starts.
3. **Separate bridge loading from sound radiation.** The current bridge reflection is filtered by a pole and a gain. The fitted body modes operate on output and cannot alter the next slip. [Zhang, Woodhouse and Stoppani](https://euphonics.org/wp-content/uploads/2022/03/Ailin_IC_cellobridge.pdf) measured different bridge motion at the four notches. Follow [Maestre and colleagues](https://caml.music.mcgill.ca/lib/exe/fetch.php?media=publications%3Amaestre_jointmodeling_ieeeaslp_2017.pdf) to fit one shared passive modal body. Each physical string drives it from its notch and receives a reflected wave. Each microphone reads a projection of that same body without changing string energy. Validate stability with the bow lifted. This design also applies to plucked strings.
4. **Keep string identity through a phrase.** The current course follows pitch in seven-semitone steps. The open-string test also assumes every pitch matching an open string is open. Allow the same pitch on different strings. Retain string energy through finger changes, let an open string ring when the bow crosses, and transfer contact between neighbors. [Motion capture of violin crossings](https://biblio.ugent.be/publication/3128569) supports independent timing of crossings and reversals. Check the timing on cello before adopting a default.
5. **Evaluate friction and twist separately.** The original instantaneous friction curve has no memory of past sliding. [Woodhouse and Galluzzo](https://link.springer.com/article/10.1007/s11249-025-02062-4) improved transient predictions using contact temperature and sliding speed. [Mansour and colleagues](https://caml.music.mcgill.ca/lib/exe/fetch.php?media=publications%3Amansour_stringmodellingpt2_aauwa_2016.pdf) connect the rounding of the travelling corner with damping, stiffness and torsion. Test each independently. Use the second sensor channel to validate twist. Keep only improvements that survive other strings and gestures.

## Listening checks

Compare the same pitch open and stopped, near the bridge and over the fingerboard, under slow and quick starts. Compare one connected stroke with repeated reversals. Use matched loudness, dry output and blind ordering. Check each change against isolated notes, a reserved performance by a different cellist and the original Bach excerpt. The current reserved Casals movement tests new material by the same performer.

For Capture, [BYU's cello directivity data](https://scholarsarchive.byu.edu/directivity/8/) cover 2,522 directions. Use the angular response for distant listening. Close microphones need separate measurements near the bridge, plates and air openings. The existing frequency split is an approximation. Avoid compensating for faulty bow motion by changing the microphone.
