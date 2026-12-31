// The engine's singing voice (spec sections 2 and 21): one to four singers per voice, each with its own glottis, its
// own pitch (a singer's: an F0 that overshoots and settles, a vibrato that comes in late and wanders) and one of three
// tracts: KLATT (a cascade of formant resonators, the 1980s speech chip), TUBE (a tube-section waveguide of the vocal
// tract's area function, with a nose; Tube.h) or FOF (formant wave functions, a grain per formant per period);
// or CUBE (section 47): the vowels sung from recordings, the SUNG VOWEL CUBE (VocalSet's singers, the VOICES card),
// its register the pitch, its vowel the word's, its effort the singer's, with KLATT's consonants and breath around them.
//
// The phonemes move on a 10 ms frame clock: at each frame a singer's place in the phoneme sequence advances and a new
// target is computed with coarticulation (each parameter moves from the boundary between two segments to the
// segment's target and on to the next boundary); between frames the targets are interpolated. The source and the
// pitch are pitch-synchronous: a singer chooses its period, its Rd and its amplitude at each glottal closure.
#pragma once
#include "Model.h"
#include "PlayerNet.h"
#include "Sung.h"
#include "Tube.h"
#include <algorithm>
#include <cstdint>
#include <memory>

namespace s88 {

struct StyleFit; // (Speech.cpp: a STYLE's values)
struct Reso { // a Klatt resonator (unity gain at DC), or with anti = true its inverse (an antiresonator)
    float a = 1, b = 0, c = 0, z1 = 0, z2 = 0;
    void set(double f, double bw, double sr, bool anti = false);
    float run(float x) { const float y = a * x + b * z1 + c * z2; z2 = z1; z1 = y; return y; }
    float runAnti(float x) { const float y = a * x + b * z1 + c * z2; z2 = z1; z1 = x; return y; }
};
struct Bp { // a two-pole band-pass with unity gain at its centre
    float g = 0, b = 0, c = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void set(double f, double bw, double sr);
    float run(float x) { const float y = g * (x - x2) + b * y1 + c * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
};

enum SingEngine { SE_KLATT, SE_TUBE, SE_FOF, SE_CUBE, SE_VOX_ML, SE_SUNG, SE_SINGER, SE_COUNT };
// STYLE (docs/VOICE-POP.md): how the same singer uses the voice. CLASSICAL is the fit to the classical singers
// (docs/VOICE-MEASURED.md), POP the fit to the pop a cappellas, the rest POP's sub-styles. The character voices ignore it
enum SingStyle { SS_CLASSICAL, SS_POP, SS_INTIMATE, SS_BELT, SS_SOUL, SS_ROCK, SS_TUNED, SS_COUNTRY, SS_FLAT, SS_SPOKEN, SS_COUNT };
// the breath a style takes before a phrase when BREATH SYNC is 0 (its value on BREATH SYNC's scale; the sequencer starts
// the note that much early): the singers breathe before half their phrases
float styleInhale(int style, int voiceType);

struct ChoirFrame {
    float f[5] = { 500, 1500, 2500, 3300, 3850 }, bw[5] = { 70, 100, 150, 250, 200 };
    float av = 0, ah = 0, af = 0, ab = 0, nasal = 0;
    float nzf = 450, nzb = 140; // place-specific nasal antiformant (Hz, bw)
    float fp1 = 5000, bp1 = 800, ap1 = 0, fp2 = 0, bp2 = 0, ap2 = 0;
    // the tube's: the vowel (Story's q1, q2), the consonant's constriction (where along the tract 0 glottis .. 1 lips,
    // its area in cm2, its weight 0..1), a second constriction (R's, L's), the lips' rounding, the velum's opening (cm2)
    // and the glottis held apart (cm2: H, the voiceless sounds)
    float q1 = 0, q2 = 0, cx = 0.9f, ca = 1, cw = 0, cx2 = 0.4f, ca2 = 1, cw2 = 0, lips = 0, velum = 0, abd = 0;
};

// FOF: a formant's grains (a few overlap, one started a period)
struct FofGrain { float re = 0, im = 0, cr = 1, ci = 0, env = 0, decay = 0, att = 1, atS = 0, attC = 1, attS = 0; int age = 0, attN = 1, life = 0; }; // (att, atS: the attack's phasor)
struct FofFormant { FofGrain g[6]; int next = 0; };

struct Singer {
    // where it is in the word: segment, ms into it, and ms still to wait before it starts
    int idx = 0;
    double t = 0, wait = 0;
    bool done = false;
    ChoirFrame from, to;
    int engine = SE_KLATT;
    // the voice: its harmony, detune, tract (formant scale, from TRACT LENGTH and BLEND), Rd and vibrato rate (BLEND)
    float semis = 0, cents = 0, scale = 1, lenK = 1, rdK = 1, vibK = 1, panL = 1, panR = 1;
    // the pitch: a second-order system (semitones re A4) after the target, the SPREAD error it corrects, JUST's pull
    double px = 0, pv = 0;
    float spread0 = 0, spreadT = 0, justC = 0;
    bool pitchOn = false;
    // the vibrato (its phase, the random walks on its rate and depth) and the slow drift
    float vibPh = 0, vibRw = 0, vibDw = 0, drift = 0;
    float wA[2] = {}, wF[2] = { 0.5f, 0.7f }, wP[2] = {}, slope = 0, slopeFrom = 0; // the wander's two swings (semitones, Hz, phase), the drift's slope (semitones a second), where the last legato note's had got to
    float apartK = 0; // a GHOST CHOIR singer's way apart (-1..1 of the type's cents a second)
    float flPh = 0; // FLUTTER's place in its three sines (s): each singer its own
    // the glottis, chosen at each closure: phase in the period, the period, the tables, the amplitude
    double ph = 0, dph = 0;
    int row = 0, mip = 0, len = 64, parity = 0, fryLeft = 0;
    float te0 = 0.6f, te1 = 0.6f, teb = 0.6f; // the rows' excitation instants and the blend's (the read is warped to it)
    double wa0 = 1, wb0 = 1, wa1 = 1, wb1 = 1;  // the warps' slopes, before and after te
    float w = 0, amp = 1, leak = 0, rdNow = 1, hz = 220, gainNow = 1, fryAmp = 1;
    const float* t0 = nullptr;
    const float* t1 = nullptr;
    float tiltA = 0, tiltZ = 0; // EFFORT's spectral tilt: a one-pole low-pass on the source
    float jit = 1, shim = 1;
    uint32_t rng = 1;
    float asp = 0, burst = 0, burstK = 0, click = 0;
    int burstPlace = 1; float burstHz = 2300.f; // 0 labial, 1 alveolar, 2 velar; contextual burst center Hz
    // KLATT
    Reso r[5], npole, nzero;
    Bp p1, p2;
    float fp1 = 5000, bp1 = 800, fp2 = 0, bp2 = 0; // the parallel filters' settings now
    float f1 = 500, f2 = 1500; // for the screen
    float xPrev = 0;
    float airZ[4] = {}; // (the AIR: the voiced source over 3.5 kHz, two high-passes, Speech.cpp AIR_K)
    bool steady = false; // a held sound: the filters are already where they should be
    // legato: the frame the last word was at when this one took over; its first segment glides from there
    bool carryOn = false;
    float pw = 2.66f, agc = 1; // the voiced power followed, and the gain evening the vowels out
    bool voiced = false;       // voiced in the last block
    ChoirFrame carry;
    ChoirFrame now;            // the frame this block (after the singer's own changes), for FOF and the tube
    // FOF
    FofFormant fof[5];
    float fofAmp[5] = {}, fofF[5] = {}, fofBw[5] = {};
    float fofLo1 = 0, fofLo2 = 0, fofLoK = 0; // (FOF: the source below F1, where the grains do not reach: the fundamental)
    bool newPeriod = false;    // a glottal closure since the last sample (FOF starts its grains)
    float tubeLp = 0;          // TUBE: the radiated sound, its highs eased (the tract's and the head's losses above 3 kHz)
    Bp fn[3];                  // FOF's noise: through three band-passes at F1..F3
    // CUBE: the vowel along the arc (0 IY .. 4 UW: the cube's Y), how much a vowel it is (1 - the constriction), and
    // the cube's corners for this block (the register from the pitch, the vowel, the effort)
    float cubeY = 2, cubeV = 1;
    Corners cubeCn;
    // CUBE's grains (TD-PSOLA): at each glottal closure a grain of the cube's frames, read at the frames' own pitch (each
    // register its note) under a Hann window two of their periods long, so the vowel's envelope stays where it is in
    // frequency while the pitch moves under it (the vibrato sweeps the harmonics through the formants)
    struct CubeGrain { int age = 0, len = 0, l0 = 0, l1 = 0, x0 = 0; float g = 0, wc = 1, ws = 0, rc = 1, rs = 0; double ph0 = 0, ph1 = 0, inc0 = 0, inc1 = 0; };
    CubeGrain cg[4];
    float cubeX = 0;  // the register (0..7 along the cube's X) this block
    float cubeAm = 1; // the level the vibrato gives this period
    // WHISTLE's peak
    Bp wh;
    float whG = 0;
    // the singer's way with this note, drawn as it starts from its seed (each note its own, the same note the same every
    // time): how soon its vibrato comes in, how fast it moves between notes, its scoop, its fry's rate
    float vibOnK = 1, scoopK = 0, fryK = 1.4f;
    // a fresh onset: the voicing's swell (how far in, 0..1; this note's length of it, times ONSET_MS) and the pitch's
    // slower settling (ms since it began)
    float onsetU = 1, onsetK = 1, settleT = 1e9f;
    // a move to a new note: the target before it, the preparation (ms left, how far against the move), the speed and the
    // level's dip (ms into it)
    double lastTarget = 0;
    bool haveTarget = false;
    float prepLeft = 0, prepBy = 0, moveWn = 1, dipT = 1e9f;
    float avK = 1; // the voicing this block: the onset's swell and the move's dip
    float vibCyc = 1, vibRc = 1; // this half-cycle of the vibrato's own depth and rate (drawn at each crossing)
    Bp ringR[3];                 // the singer's formant (RING, and a classic singer's own): F3..F5's cluster, excited by the voiced source
    float ring(float x) { return 0.7f * ringR[0].run(x) - ringR[1].run(x) + 0.6f * ringR[2].run(x); }
    float ringG = 0;
    float aspE = 0;  // the breath this block (its engine's)
    float consC = 0; // a voiced consonant's pitch dip now (semitones)
    float spkPert = 0; // consonant-intrinsic F0 perturbation after stop release (Hombert 1978, semitones)
    // STYLE's per-note gestures (docs/VOICE-POP.md 4.4): the vibrato this note (on at all, when, how fast it grows, its
    // envelope now), a scoop into a legato note (semitones, decaying), a fall at the release, a bend in a long note, a
    // fry at the onset and at the release (the creak's rate, ms left), a flip (ms into it, its height), the corrector's
    // offset, the rasp's phase, a double's lag (ms left) and level
    float vibOn = 1, vibAtMs = 0, vibRiseMs = 350, vEnv = 0;
    float gest = 0, gestK = 1, fallSt = 0, bendSt = 0, noteOff = 0;
    float creakHz = 55, fryOnLeft = 0, fryOnLen = 0;
    bool fryOff = false;
    float flipT = 1e9f, flipSt = 0, tuneOff = 0, raspPh = 0, raspRw = 0;
    float lagLeft = 0, lvl = 1, glotLeft = 0, f1Tune = 0;
    double lagTarget = 0;
    bool isDouble = false;
    // VOX-ML: 100 Hz PlayerNet coarticulation state & lightweight Neural-DDSP voice
    struct Net { pnet::Runner pnetRunner; pnet::Vox4Runner vox4Runner; pnet::DdspVoice ddsp; };
    Net* net = nullptr; // (its choir's: Choir::Vox)
    int vox4Idx = 0;
    double vox4T = 0;
    float vox4AmpSm = 0, vox4ApSm = 0.25f, vox4VuvSm = 0;
    float pnetMicroSt = 0;
    bool pnetPrimed = false;
    // SUNG (Sung.h, docs/VOICE.md 2): the harmonics off the measured envelope and the pulsed breath
    SungVoice sung;
    bool sungKlattIdle = false; // (KLATT resting under a pure vowel)
    float sungDev[3] = { 0, 0, 0 }; // (SUNG in a choir: this singer's F1..F3 apart from the type's, a share)
    float sungAvV = 0;
    float sungLvPh = 0, vibDepthNow = 0; int sungType = 1; // (SUNG's level swing: its phase this note; the vibrato's depth now, semitones; the table's type)
    float sungBr = 0; // (SUNG's breathiness now: its vibrato's depth follows)
    bool sungBar = false; // (a voiced stop's closure now)
    float sungBarK = 1;   // (its voice bar's gain, spoken: followed over 3 ms)
    float sungPk = 0, sungTail = 0, sungBurstRise = 0; bool sungArmed = false; // (SUNG's breath after a note, its burst's rise) // (the voicing of the vowel before a sonorant: its drop is the measured murmur's)
};

struct ChoirSetup {
    int singers = 1, voiceType = VT_TENOR;
    ChoirMembers members {}; // what each sings
    const VoiceTypeInfo* voice = nullptr; // the voice's values (the operator's voiceOf); null: voiceType's from the factory
    int note = 60, key = 0;
    const std::vector<int>* scale = nullptr;
    float detune = 12;  // cents of spread between singers
    float rate = 100;   // patch.speech.rate (percent)
    float glide = 35;   // patch.speech.glide: how slow the transitions are (35 = as Klatt)
    uint32_t seed = 1;
    // the choir director's, read as the note starts
    float scatter = 40, spread = 20, blend = 50, inhale = 0, scoop = 15;
    float len = 0;      // cm (0: from the voice type)
    float size = 100;   // patch.speech.size (percent)
    float vel = 0.79f;  // the note's velocity (0..1): EFFORT moves with it
    int engines[4] = { 0, 0, 0, 0 };
    bool phrase = false; // a note after a rest: BREATH SYNC breathes in first
    int style = SS_CLASSICAL; // STYLE (SingStyle)
    float lenMs = 0;     // the note's written length (ms; 0: not known, a live note)
    int stress = -1;     // the syllable's stress (1 primary, 2 secondary, 0 none; -1 not known)
    bool content = true; // its word a content word (a noun, verb, adjective ...), not "the", "of", "to": SPOKEN accents it
};

// what the singers do now: read every control block from the voice's patch (moved by routes and lanes)
struct ChoirCtl {
    float vowelShift = 0;           // the vowel arc, -1 (IY) .. 1 (UW)
    float sqX = 64, sqY = 64, sqPull = 0; // the vowel square (0..127 each) and how far the vowels go to it (0..1)
    double hz = 220;                // the voice's pitch now
    const float* keys = nullptr;    // the track's tuning: each key's pitch as a fractional note (SNAP goes to one), or null
    float tune = 0;                 // COARSE + FINE: semitones over the note (after a character's octave)
    float len = 17.5f, size = 100;  // TRACT LENGTH (cm), speech.size (percent)
    float rd = 0.8f, effort = 50, ring = 0, open = 0, tongue = 0, nasal = 0, breath = 0, growl = 0, fry = 0;
    float vibRate = 5.5f, vibDepth = 0.15f, vibDelay = 250, vibReg = 60; // Hz, semitones, ms, 0..100
    float overshoot = 40, diction = 50, legato = 50;
    float just = 0, spread = 20, blend = 50, stage = 40, whistle = 0, wharm = 8, shape = 50;
    float cons = 1, rate = 100, glide = 35;
    float vel = 0.79f;
    int engines[4] = { 0, 0, 0, 0 };
    int root = -1;                  // the chord's root (pitch class) and its tones (bit i: i semitones above it); -1 none
    int tones = 0;
    const WaveSet* wave = nullptr;  // WAVE GLOTTIS: the glottis reads this table (TABLE ROM) instead of the PULSE tables
    float wavePos = 0;              // 0..127 through its frames
    const WaveSet* cube = nullptr;  // CUBE: the SUNG VOWEL CUBE (null: not in the ROM, or its card out; KLATT sings instead)
};

// The singer's own F0, period by period (ENGINE-REVIEW 5, step 1): the ground truth the pitch tests read, with the
// filter and the vibrato on. ctlHz is the pitch control's (the second-order system, the vibrato, the drift, before the
// period's jitter, growl and fry); hz the period sung. ageMs: since the voice began (a legato word goes on counting),
// to the control block. Tests only: null in the instrument, one pointer compare a period.
struct PeriodInfo { const class Choir* choir; int singer; double hz, ctlHz, ageMs; };
using PeriodTapFn = void (*)(void* ctx, const PeriodInfo& p);
extern PeriodTapFn periodTap;
extern void* periodTapCtx;
// Copy synthesis (tools/voice_copy.cpp, docs/VOICE.md): a tool drives the singers with controls measured from a
// recording, the period's f0 (before the engine's own jitter) and the tract's formants after shapeFrame. Tools only:
// null in the instrument, one pointer compare a period and a block.
struct CopyDrive { void* ctx; double (*hz)(void* ctx, double ageMs); void (*frame)(void* ctx, double ageMs, ChoirFrame& F); };
extern const CopyDrive* copyDrive;

class Choir {
public:
    static constexpr int maxSingers = 4;
    // what only VOX-ML needs, and is 20 times the rest: its networks, and the phrase it has read (v4). An engine lends it, and
    // the TUBE, to the choirs that sing with them (lent); a choir of its own (a test's, a tool's) makes them when it starts
    static constexpr int MAX_VOX4_PH = 256;
    struct Vox4Phone { int segStart = 0, segEnd = 0; float durMs = 70.f; bool isPause = false, isVoiced = false, isStop = false; float burst = 1.f; };
    struct Vox {
        Singer::Net one[maxSingers];
        Vox4Phone ph[MAX_VOX4_PH];
        int segToPh[1024] = {};
        float proj[MAX_VOX4_PH * pnet::VOX5_PROJ_MAX] = {};
    };
    struct Desk { float a[MAX_VOX4_PH * pnet::VOX4_ENC_MAX], b[MAX_VOX4_PH * pnet::VOX4_ENC_MAX]; }; // (where a phrase is read, for as long as start() takes)
    bool lent = false;
    Vox* vox = nullptr;
    Desk* desk = nullptr;
    Tube* throat = nullptr;
    static bool needsVox(const ChoirSetup& s) { return std::any_of(s.engines, s.engines + maxSingers, [](int e) { return e == SE_VOX_ML; }); }
    static bool needsTube(const ChoirSetup& s) { return std::any_of(s.engines, s.engines + maxSingers, [](int e) { return e == SE_TUBE; }); }
    void start(const Seg* segs, int n, int hold, bool released, const ChoirSetup& s, double sr);
    void release(); // (a character with a tail fades its held vowel out first)
    // every control block: the frame clock, the pitch, then the filters for this block
    void control(int n, const ChoirCtl& c);
    // one sample, in stereo (a singer in the middle is in both at full); in: the talking-box input (an operator's
    // modulators)
    void run(float in, float& L, float& R);
    bool finished() const { return fin; }
    bool active() const { return on; }
    const Singer& singer(int i) const { return sg[i]; }
    float each[maxSingers] = {}; // (each singer's own this sample, before the pan: the tests' measure of how alike they are)
    // the tract as singer i shapes it now (44 areas in cm2, glottis to lips; the velum's opening): what the tube sings,
    // and the screen's drawing of it (14.4), whichever engine sings
    void areaNow(int i, float* a, float& velum) const { areaOf(sg[i].now, a); velum = sg[i].now.velum + c.nasal / 100 * 0.25f; }
    int singers() const { return n; }
    int segIndex() const { return sg[0].idx; }
    static float lenOfType(int voiceType); // the tract length (cm) an old voice type has
    const tube::Core<Tube::V>& tubeCore() const { return throat->core; } // (for the tests)

private:
    ChoirFrame eval(const Singer& s, int idx, double t, float shift) const;
    float slopeAt(const Singer& s, float sec) const; // a held note's sag or climb this far into it, semitones
    void advance(Singer& s, double ms);
    void shapeFrame(Singer& s, ChoirFrame& F, float k);
    void coeffs(Singer& s, const ChoirFrame& F);
    void period(Singer& s);
    float glottis(Singer& s, float& flow);
    float klatt(Singer& s, float src, float aspN, float in, float av, float ah, float af, float ab, float k);
    float air(Singer& s, float x) const;
    float airA = 0.37f; // (AIR_HZ's one-pole coefficient at this rate)
    float parallel(Singer& s, float af, float ab, float k);
    float fofRun(Singer& s, float src, float aspN, float av, float ah, float af, float ab, float k);
    float cubeRun(Singer& s, float src, float aspN, float in, float av, float ah, float af, float ab, float k);
    void cubeGrain(Singer& s);
    void cubeAim(Singer& s, const ChoirFrame& F);
    void voxMlFrame(Singer& s, const ChoirFrame& F, bool snap = false);
    float voxMlRun(Singer& s, float src, float flow, float aspN, float av, float ah, float af, float ab, float k);
    void sungAim(Singer& s, const ChoirFrame& F);
    float sungRun(Singer& s, float src, float aspN, float in, float av, float ah, float af, float ab, float k);
    void fofStart(Singer& s, float av);
    void shapeTube(Singer& s, ChoirFrame& F);
    void tubeShape(int i, const ChoirFrame& F);
    void areaOf(const ChoirFrame& F, float* a) const;
    const Seg* segs = nullptr;
    int nsegs = 0, hold = -1;
    bool released = false, fin = true, on = false;
    int n = 1, type = VT_TENOR;
    bool buzz = false, unvoiced = false; // (the voice's: ROBOT's steady buzz, WHISPER's breath unvoiced)
    double sr = 48000, frameLen = 480, frameAt = 0, ageMs = 0, noteMs = 0;
    float sungPkK = 0.99993f, sungTailK = 0.998f, sungBarA = 0.007f; // (SUNG's: the voice's recent level, the breath after a note's decay, a sample)
    float stepMs = 10, transK = 1, cons = 1, breath = 0, jitter = 0.01f, shimmer = 0.06f, gain = 1;
    float vibD = 1, vibR = 1, wobble = 0; // the voice type's vibrato (depth, rate) and wobble
    float press = 0, growlT = 0, whistleT = 0, flip = 0, cubeReg = 0; bool snap = false; // the new voices' (Model.h)
    float sharp = 0, nasalT = 0, round = 0, bounce = 0, apart = 0, cackle = 0; // ... and the doomed workstation's (Model.h)
    float tailMs = 0, fadeLeft = 0, fadeG = 1; // a tail: ms of fade after the key, what is left of it, the gain now
    bool fading = false;
    int keepLo = -1, keepHi = 127, foldOct = 0; // a character's range (keepLo -1: any note) and the octave it sings in
    bool foldSet = false;
    float atkMs = 25, relMs = 30; // the syllable's envelope: in at a word's start, out at its end
    float relAge = 0;             // ms since the key let the word go
    // the voice type's fit to the singers measured (docs/VOICE-MEASURED.md; the classic four, the rest neutral): the
    // singer's formant it rings with of its own, its Rd, how far EFFORT moves Rd, how fast it moves between notes
    uint32_t notesSung = 0; // (each note's own draws)
    bool classicT = false;  // BASS, TENOR, ALTO, SOPRANO (the measured fits; the characters as they were)
    float leadMs = 0;       // the word's consonants before its first vowel, as sung
    bool spoken = false;    // STYLE FLAT or SPOKEN: speech (docs/VOICE.md 6)
    float spkAge = 0;       // (SPOKEN: ms since the phrase began, and this syllable's accent, semitones)
    float spkAcc = 0;
    float ringT = 0, rdT = 1, effRdT = 1.3f, upT = 0.55f, downT = 0.8f, prepT = 1, onsetT = 1, driftT = 1, wanderT = 1, zetaT = 0.7f, swoopNow = 0;
    float agcPw = 0, agcK = 0;
    // STYLE: the profile this note sings with (a classic type's; the characters' CLASSICAL with its gestures off), the
    // note's written length, the key and scale TUNE corrects to, a breath before the phrase by default
    int style = SS_CLASSICAL;
    const StyleFit* sty = nullptr;
    float lenMs = 0, twangT = 0, fallDraw = 0, fryOffDraw = 0;
    int key = 0;
    const std::vector<int>* scale = nullptr;
    ChoirCtl c;                   // this block's
    float effortNow = 50, scoopNow = 0, tiltHz = 0, levelK = 1;
    float inhaleMs = 0, inhaleLen = 0, inhaleAmt = 0; // BREATH SYNC: the breath before the phrase
    Bp inhaleBp;
    uint32_t nrng = 1;
    bool anyTube = false;
    double tubeRate = 0;
    float tubeLpK = 1;
    float tSrc[4] = {}, tFlow[4] = {}, tAsp[4] = {}, tFric[4] = {}, tNoise[4] = {}, tAv[4] = {}, tRing[4] = {};
    std::unique_ptr<Vox> ownVox;
    std::unique_ptr<Desk> ownDesk;
    std::unique_ptr<Tube> ownThroat;
    int vox4Count = 0;
    int vox4Spk = 0;
    Singer sg[maxSingers];
};

} // namespace s88
