// The DSP-88's microcode, opened up (docs/STELLATE88.md section 49): a small instruction set of DSP primitives, each
// working on a block at a time, run by an interpreter (no JIT: plugin hosts and iOS forbid it), the same C++ in wasm
// and native. A program is data: it reads its inputs and writes its own few words of memory, and nothing else.
//
// Safe by construction, and checked when it loads (verify):
//  - no jumps: a program is straight-line; the only loops are inside the instructions, each over one chunk of at most
//    CHUNK samples, so a program's time is bounded by its length;
//  - fixed memory: NBUF block registers, NK scalar registers, NBQ biquads, NLINE delay lines of at most LINE_SECS in
//    all, made when it loads (off the audio thread), never while it runs;
//  - every operand in range (a register, a biquad, a line), every constant finite, the inputs read-only;
//  - its cost in DSP-88 cycles a sample counted when it loads (as a voice's slots are) and refused over the DSP-88's
//    capacity; the song's budget (dspLoad) counts it like any insert's;
//  - the engine owns the output (the USER insert, Insert.cpp): a NaN or an infinity silenced, the level clamped.
//
// Locking the microcode is part of a release: VERSION is the instruction set's; a program says which it was written
// for, and one newer than the engine is refused. During development the set may change.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
class Json;

namespace mc {

constexpr int VERSION = 4;         // 2: KNOTE (THE RACKS: a voice's gate and velocity); 3: the frame instructions (MicroFrame.h);
                                 // 4 (spec 72): SAMPLE ... END, sixteen knobs, more registers, lines and instructions
constexpr int CHUNK = 64;        // the samples an instruction works on at once (a block is cut into chunks)
constexpr int NBUF = 16;         // block registers B0..B15: B0, B1 are the input (left, right) and, at the end, the output
constexpr int NK = 256;          // scalar registers K0..K255 (version 1: K0..K63, NK1; versions 2 and 3: K0..K127, NK3); inputs read-only
constexpr int NK1 = 64;          //   (version 2 doubled them: a rack's blocks each keep their memory in a run of them)
constexpr int NK3 = 128;         //   (version 4 added K128..K255, the knobs P5..P16 first)
constexpr int KIN = 8;           //   K0..K3 P1..P4 (the slot's first four knobs, 0..1), K4 SR, K5 BPM, K6 1/SR, K7 POS (sixteenths)
constexpr int PIECE = 16;        // samples between two readings of a knob on its way (Prog::turn)
constexpr int NKNOB = 16;        // (version 4) a slot's knobs: P1..P4 in K0..K3, P5..P16 in K128..K139 (KP5)
constexpr int KP5 = 128;
constexpr int NBQ = 16;          // biquads Q0..Q15, two channels each
constexpr int NLINE = 8;         // delay lines L0..L7 (L0..L3 before version 4)
constexpr int NLINE3 = 4;
constexpr double LINE_SECS = 25.6; // the lines' memory, in all (at the engine's rate; 6.4 before version 4)
constexpr double LINE_FREE = 6.4;  //   the first 6.4 seconds come with the program; each LINE_STEP more costs a cycle a sample
constexpr double LINE_STEP = 0.4;
constexpr int MAXCODE = 1024;    // instructions (256 before version 4)
constexpr int MAXCODE3 = 256;
constexpr int MAXTIMED = 512;    // (the times in a program: Prog::timed)
constexpr int MAXLIVE = 512;     // (52, LIVE) a voice's program, run a sample a call: its room reserved for every voice
                                 // (256 until the cabinet racks: a patched cabinet is about 260; each place costs about
                                 // 150 bytes in each of the 128 voices' machines, 5 MB more in the browser for 256 more)
constexpr int REGION_STEP = 2;   // (version 4) an instruction between SAMPLE and END: its price a sample plus this, a scalar one too
constexpr int NNAT = 4;          // native blocks N0..N3: the machine's own inserts, called from the microcode (NATIVE)
constexpr int SCALAR_PER_CYCLE = 8; // scalar instructions run once a chunk: eight of them cost a cycle a sample
constexpr int NTAB = 4;          // tables T0..T3 (TREAD), the program's own data
constexpr int TAB_POINTS = 262144; // their points, in all (a second's sample is 48000 of them)
constexpr int NVEC = 4;          // vector registers V0..V3 (49.4): each up to NLANE lanes of a chunk, a bank's bands
constexpr int NLANE = 32;
constexpr int RMEM = 48;        // (spec 74) the memory of a BUP or BDOWN at a rate but x2: three half-band stages of 13, a queue

// an operand's kind
enum Kind : uint8_t { K_NONE, K_B, K_K, K_KW, K_Q, K_L, K_CH, K_V,
                     K_F }; // (49.6) a frame register, a spectrum: F0..F7 (MicroFrame.h)

enum Op : uint8_t {
    NOP,
    // scalars (once a chunk)
    KSET, KMOV, KADD, KSUB, KMUL, KDIV, KMIN, KMAX, KADDI, KMULI, KPOW, KSIN, KFLOOR, KIFNEG, KLEN, KLAST,
    QLP, QHP, QAP, // a biquad designed: low-pass, high-pass, all-pass (Biquad's own), at the frequency in a K, the Q immediate
    // blocks (each over the chunk)
    BSET, BK, BMOV, BADD, BSUB, BMUL, BADDK, BMULK, BADDI, BMULI, BMIN, BMAX, BCLIP, BABS, BTANH, BSAT, BSIN,
    BPHASE, BGLIDE, BNOISE, BLAG, BQ, DTAP, DWRITE,
    // a native block: the pair B a, B a+1 through block imm (one of the machine's own inserts, its four settings K b..
    // K b+3 as its slot keeps them), into B d, B d+1. An effect not yet ported to microcode runs this way, in its C++
    NATIVE,
    // THE RACKS' blocks (roadmap 6): each a loop over the chunk's samples inside one instruction, its memory and its
    // settings a run of scalar registers from K b (OpInfo::span of them), its other inputs block registers named in
    // imm, a hex digit each. All in doubles with + - x / alone, so the core computes them to the bit.
    BVCO,    // a band-limited oscillator (its steps rounded over four samples: Corner): hard sync, through-zero FM
    BLADDER, // the ladder filter: four one-poles, tanh in the feedback, run twice a sample
    BFOLD,   // the wavefolder: the FOLD wave's triangle fold, averaged over each sample's travel
    BLPG,    // the low-pass gate: a fast rise and a slow, level-dependent fall on a filter and a VCA together
    BFUNC,   // a function generator: rise and fall, fired, cycling or held
    BSH,     // sample and hold
    BSLEW,   // a slew limiter
    BQUANT,  // a quantiser to a scale (octaves in, octaves out)
    BAND, BOR, BGT, // logic: gates are over a half
    BDRIFT,  // a slow random wander, its own for each voice
    // (version 2) a voice's key, read as a control: imm 0 its gate (1 while held, 0 once let go), 1 its velocity (0..1).
    // imm 2 (49.4): the track's newest note (MIDI, -1 none: an insert's; a voice's machine reads -1).
    // A machine not playing a voice reads 1 and 1 (Machine::setNote)
    KNOTE,
    // the second batch (docs/STELLATE88.md 49.5): a sample at a time inside the instruction, as THE RACKS' blocks
    DLOOP,   // a feedback tap: a line read and written a sample at a time (a flanger's feedback, a comb, a plucked string)
    BCOMB,   // the filter library's combs: + (its pitch the cutoff's), - (an octave down, odd harmonics), FLANGE
    BSVF,    // the state-variable filter, zero-delay, its band state softly clipped (or clean): low, band, high, notch, morph
    BDIODE,  // the diode ladder: four coupled poles solved together, a high-pass in its loop
    BUP,     // a rate change around the instructions to BDOWN: imm 0 x2 (a half-band, polyphase), 1 x4, 2 x8 (two and three
             // half-bands in cascade), 3 /2, 4 /4 (decimated: the instructions run on every 2nd or 4th sample; version 4)
    BDOWN,   //   and back to the song's rate (its imm the same as its BUP's)
    TREAD,   // a table read: a wavetable played by its phase and frame, or a sample by its place
    // the factory's inserts in microcode (49.3): what they needed that the set did not have
    BDIV,    // d = a / b (0 where b is 0)
    BFLOOR,  // d = floor a
    BROUND,  // d = a rounded to the nearest whole number (halves away from 0): a quantiser's step
    BSEL,    // d = a where B imm is over a half, else b: a switch
    BFN,     // d = a function of a, imm: 0 log2, 1 2^a, 2 log10, 3 10^a, 4 sin 2 pi a, 5 cos 2 pi a, 6 sqrt, 7 tan pi a
    KFN,     // the same, once a chunk
    BENV,    // an envelope: K b, rising by K b+1 and falling by K b+2 a sample toward a (imm 0); imm 1 a peak: up at once, down x K b+2
    QBP,     // biquad d a band-pass (0 dB at its centre) at a Hz, Q imm
    // the second input, the song's clock, the band bank (49.4)
    BSIDE,   // d = the insert's KEY, mono (imm 0; 0 with none), or imm 1: 1 while it has one, else 0
    BCLOCK,  // d = the phase 0..1 over K b beats, locked to the song; K b+1 the cycles, K b+2 the beats (whole), K b+3 its
             // place (sixteenths). Stopped: imm 0 runs on at the tempo, imm 1 holds, imm 2 outputs -1 (also before zero)
    VBANK,   // V d = B a through imm & 63 band-passes (1..32 lanes) spaced evenly in octaves from K b Hz to K b+1, Q K b+2;
             // imm + 64: each band two band-passes in cascade (steeper)
    VENV,    // V d = each lane of V a's envelope: rising by K b, falling by K b+1 a sample
    VMUL,    // V d = V a x V b, lane by lane
    VROT,    // V d = V a's lanes turned by K b (lane i takes lane i + K b, round): never into itself
    VMIX,    // B d = V a's lanes summed (imm 0); imm 1: B d, d+1 each lane panned by K b+i (-1..1), equal power, 0 dB centred
    VLANE,   // B d = V a's lane imm
    // ---- (version 3, 49.6) the frame instructions: spectra on a hop and convolution (MicroFrame.h). One block, after the vectors: kept together (isFrameOp)
    FFT,     // F d = B a's spectrum, a hop of a quarter frame (Hann)
    IFFT,    // B d = F a put back (Hann, overlap-added): a frame late
    FBAND,   // F d = F a, the bins from K b Hz to K b+1 Hz times K b+2, the rest times K b+3
    FCURVE,  // F d = F a times a curve: B b's chunk spread across the bins (by the fourth root of frequency)
    FFREEZE, // F d = F a, held while K b is over a half: the magnitudes kept, each bin's phase turning on as it was
    FBLUR,   // F d = F a, its magnitudes smoothed over time by K b (0 none .. 0.999)
    FSHIFT,  // F d = F a moved K b bins up (or down), its phases kept in step
    FMORPH,  // F d = F a toward F imm: the magnitudes by K b, the phases by K b+1
    FKEEP,   // F d = F a's K b loudest bins, the rest silent
    FROBOT,  // F d = F a, imm 0 every phase 0 (a robot), 1 every phase at random (a whisper)
    FVOCODE, // F d = F a whitened, then shaped by F imm's envelope (smoothed over K b bins): a spectral vocoder
    CONV,    // B d = B a through impulse imm (the program's irs): 64 points directly, the rest in partitions of 64
    // ---- (version 4, spec 72) a per-sample region: the instructions between SAMPLE and END run a sample at a time, each
    // sample through all of them before the next. Inside, a block register read before the region writes it reads what
    // the region wrote there a sample ago (a one-sample delay: feedback, its start 0); one the region never writes reads
    // its sample from outside. No native block, UP/DOWN, vector, spectrum, KEY or clock inside; a line used inside is used
    // nowhere else. Each instruction inside costs its price plus REGION_STEP a sample, a scalar one too (it runs each sample)
    SAMPLE,
    END,
    QVAR,    // biquad d at K a Hz and K b Q, imm 0 low, 1 high, 2 all, 3 band
    BSLIDE,  // ramp from K a to K b across a whole render call, saving the target in K a
    KCMP, BCMP, // d = a compared to b, imm 0 <, 1 <=, 2 ==, 3 !=
    KSEL,       // d = a if b > 0.5, otherwise keep d
    DCUBIC,     // four-point fractional delay, three samples back or more
    BQGATE,     // process only while the gate is positive, otherwise bypass and freeze history
    BSTEP,      // THE RACKS' sequencer: up to sixteen stages, by its own pace and by pulses, each stage's length its own
    BPICK,      // a knob a stage, read at BSTEP's stage (or gliding to the next); or a gate a stage, or 16 switches in one number
    // (a rack in a slot of a graph: UnitRack.cpp) what comes in from the patch round it, and what goes out to it. A program
    // run any other way reads silence, and sends to nobody
    BRECV,      // d = the rack's input imm, 0..7
    BSEND,      // a to the rack's output imm, 0..7; its AUX OUTs, 8..15
    BPOLES,     // the ladder with its stages mixed: sixteen filters, MORPH between two (POLES, below)
    BPHASER,    // all-pass stages in a row, fed back a sample late
    BRING,      // a short line of the machine's own, fed back: a flanger, a chorus, a plucked string, in a voice too
    BCHASE,     // an oscillator that chases the pitch of what goes in: a phase-locked loop
    BCLEAN,     // a rack's DRIVE, SATURATE, CLIP and FOLD: the curve run four times a sample, averaged, back down
    BSLOPE,     // a slope: a lag that a trigger sends up to 1 and back, deaf while it goes, its times signals; what ends within a sample begins again within it
    BRIDE,      // a car let go on a track of eight posts: gravity, drag, a push, a brake, and a chain from the last post to the first
    OP_COUNT
};

// span: the scalar registers the instruction keeps from K b (all its own to write); immMax: its immediate a whole number
// 0..immMax (0: any finite number); since: the microcode's version that first has it (a program written for an earlier
// version may not use it: verify refuses it, so a song plays the same forever)
struct OpInfo { const char* name; Kind d, a, b; int cost; bool scalar; bool imm; int span = 0; int immMax = 0; int since = 1; };
const OpInfo& info(int op);
int opIndex(const std::string& name); // -1 if none
constexpr int NCLEAN = 48; // (BCLEAN; BLADDER and BPOLES; BVCO) a program's hard curves, its ladders, its oscillators: each has a memory of its own in the machine
constexpr int RING = 4096, NRING = 2; // (BRING) a machine's own line, in samples at 48 kHz: one has all of it, two half each
// that line at HZ samples a second: the same time, and a power of two
inline int ringAtRate(double hz) { int n = RING; while (n < RING * (hz / 48000) && n < RING * 16) n *= 2; return n; }

// (BPOLES) what goes into the ladder and its four stages, how much of each: with L one stage, a high-pass is 1 - L, so
// (1 - L)^4 is four of them, L (1 - L) a band, 1 - 2L + 2L^2 a notch, (1 - 2L)^3 a turn of the phase. A band as loud as a low
constexpr double POLES[16][5] = {
    { 0, 0, 0, 0, 1 }, { 0, 0, 0, 1, 0 }, { 0, 0, 1, 0, 0 }, { 0, 1, 0, 0, 0 },         // low, 24 18 12 6 dB
    { 0, 0, 4, -8, 4 }, { 0, 2, -2, 0, 0 }, { 0, 0, 0, 3, -3 }, { 0, 3, -9, 9, -3 },    // band 24, 12; steep above; steep below
    { 1, -4, 6, -4, 1 }, { 1, -3, 3, -1, 0 }, { 1, -2, 1, 0, 0 }, { 1, -1, 0, 0, 0 },   // high, 24 18 12 6 dB
    { 1, -2, 2, 0, 0 }, { 0, 1, -2, 2, 0 }, { 1, -6, 12, -8, 0 }, { 0, 1, -6, 12, -8 }, // notch; notch and low; phase; phase and low
};

// the scalar registers an instruction keeps from K b: OpInfo's span, BSTEP's and BPICK's by their stages
struct Ins;
int spanOf(const Ins& in);

// one instruction: an opcode, three operands, the float flag (the result rounded to a float, as float arithmetic
// would give it: exact, since a double holds a float's sum or product before its one rounding), an immediate
struct Ins { uint8_t op = NOP, d = 0, a = 0, b = 0, f = 0; double imm = 0; };

struct Prog {
    int version = VERSION;
    static constexpr int STEP = -1; // Take the new knob values immediately at the host block boundary.
    int automation = 0; // USER knob interval in samples. Zero keeps end-of-chunk interpolation.
    unsigned steps = 0; // the knobs that are lists or switches, a bit each: they go at once, not through what lies between (fromJson)
    int turn = 16;      // while a knob moves, the samples it runs between two readings of them (verify)
    std::string name;
    unsigned aux = 0;  // (a voice) the AUX OUTs it writes: a bit each of BSEND's ports 8 to 15 (verify; RackOuts.h)
    bool wide = false; // (a voice: B1 is its right side, wired on purpose; else B0 is both)
    std::vector<Ins> code;
    std::vector<double> lines; // each line's length in seconds
    // what of it is a time, written in samples at 48 kHz (the core's atRate): an instruction's number AT, or the starting
    // value of register -1 - AT. V is what stands there, LOG a LAG's log2 of what it keeps each sample. JSON "timed": [at, kind, log]
    enum : int { T_STEP = 1, T_STEP2, T_SPAN, T_LAG }; // (a step a sample, one squared, a count of samples, a one-pole's coefficient)
    struct Timed { int at = 0, kind = 0; double log = 0, v = 0; };
    std::vector<Timed> timed;
    double init[NK] = {};       // the scalar registers' starting values (the inputs' are ignored)
    std::vector<std::string> natives; // its native blocks: each an insert's name ("PHASER", "FILTER:2"), at most NNAT
    // its tables (TREAD): each frames x points (a wavetable's frames of a cycle each; a sample is one frame), as floats
    struct Table { int frames = 1; std::shared_ptr<const std::vector<float>> data; };
    std::vector<Table> tables;
    // ---- (version 3, 49.6: MicroFrame.h) its spectra's sizes (F0.., 256 to 2048 points), and its impulses: a sample's
    // name or a factory one's ("@HOLLOW ROOM"), the most of it kept (seconds, at most 0.05); a sample's data found off the
    // audio thread (resolveSamples), with its rate
    std::vector<int> frames;
    struct Impulse { std::string name; double secs = 0.05; std::shared_ptr<const std::vector<float>> data; int rate = 0; };
    std::vector<Impulse> irs;
    int latency = 0;            // verify's: the samples it delays the track (an IFFT's frame); CONV adds none
    // (spec 69) the delay it declares, its own on purpose (a look-ahead's line): LATE_MS fixed (k -1: lo), or lo..hi ms
    // along knob k (0: P1 .. 15: P16) as it turns. JSON "late": ms, or { k, lo, hi }. Read by lateSamples, at the rate
    // (74.1) samples: a delay the same in samples at every rate (the half-bands round a faster part), added to it
    struct Late { int k = -1; double lo = 0, hi = 0; bool bad = false; int samples = 0; };
    Late late;
    // verify's
    bool ok = false;
    int cost = 0;               // DSP-88 cycles a sample
    bool vec = false;           // it uses the vector registers (made when it loads)
    bool region = false;        // (version 4) it has a SAMPLE region
    bool rate = false;          // (version 4, spec 74) a BUP at a rate other than x2 (its filters' memory the machine's)
    // live tap bindings declared by SPL `live` or `meter` (register/buffer indices, -1 if none)
    int tapGainK = -1;
    int tapGainB = -1;
    int tapHitK = -1;
    int tapHitB = -1;
    uint64_t hash = 0;
    std::string error;
};

// a native block's price in cycles a sample: the insert's own (INS_COST, Model.cpp), or -1 for a name that is none the
// microcode may call (OFF, USER: a program never calls a program)
int nativeCost(const std::string& name);
// the insert a native block's name is (INS_*), and its mode ("FILTER:2": 2), or -1
int nativeType(const std::string& name, int* mode = nullptr);

/// Number of scalar registers, including read-only inputs. Version 1 has
/// 64, versions 2 and 3 have 128, and version 4 has 256 (`K0` to `K255`).
inline int nkOf(int version) { return version >= 4 ? NK : version >= 2 ? NK3 : NK1; }
/// Maximum number of delay lines. Four before version 4, then eight.
inline int nlineOf(int version) { return version >= 4 ? NLINE : NLINE3; }
/// Total delay storage across all lines, in seconds at the render rate.
inline double lineSecsOf(int version) { return version >= 4 ? LINE_SECS : LINE_FREE; }
/// Instruction limit for an insert. A live voice also has to fit `MAXLIVE`.
inline int maxCodeOf(int version) { return version >= 4 ? MAXCODE : MAXCODE3; }
// (version 4) is scalar register x an input (read-only): P1..P4, SR, BPM, 1/SR, POS, P5..P16
inline bool isInput(int x) { return x < KIN || (x >= KP5 && x < KP5 + NKNOB - 4); }
// the price of a program's line memory, secs in all: nothing for the first LINE_FREE seconds, a cycle each LINE_STEP after
inline int linePrice(double secs) { return secs > LINE_FREE + 1e-9 ? int((secs - LINE_FREE) / LINE_STEP - 1e-9) + 1 : 0; }

/// Identify the patch structure so a held note can take new parameter
/// values without resetting its state. See `Machine::retune`.
uint64_t shapeOf(const Prog& p);
/// Check whether a verified program fits a live voice. Each voice processes
/// one sample per call. It supports x2 oversampling and at most `MAXLIVE`
/// instructions. Delay lines, native blocks, vectors, frames, impulses,
/// SAMPLE regions and other rate changes require a printed wave instead.
inline bool liveOk(const Prog& p) { return p.ok && p.lines.empty() && p.natives.empty() && !p.vec && p.frames.empty() && p.irs.empty() && !p.region && !p.rate && p.code.size() <= size_t(MAXLIVE); }
// a vector instruction's lanes (each instruction's, by verify's count; 0 for the rest), and the words of memory it keeps
int vecLanes(const Prog& p, std::vector<uint8_t>& lanes);
int vecState(const Ins& in, int lanes);

// (version 4) the block registers an instruction reads (rd, up to 5) and writes (wr, up to 1): a region's copies
void blockAccess(const Ins& in, int* rd, int& nr, int* wr, int& nw);

// (spec 69) the samples a program delays the track, all told, at rate sr with the slot's knobs p (0..100): verify's
// frames and its declared delay (late), the knob read as the machine reads it, rounded as the machine would round it
// (((K x (hi - lo)) + lo) x 0.001 x SR + 0.5, floored)
constexpr double LATE_MS = 50;   // the most a program may declare
constexpr int LATE_SAMPLES = 256;
/// Convert the program's declared look-ahead to samples. A fixed delay
/// or a knob range spans 0–50 ms. A separate offset adds 0–256 samples.
/// Round the time component to the nearest frame, with ties rounded up.
/// @param p Verified program. Invalid programs report zero.
/// @param knobs Current settings on a scale from 0 to 100. With no knob
/// array, the delay starts at the low end of the declared range.
/// @param sr Render rate in frames per second.
/// @return Declared delay in samples, excluding spectral frame latency.
inline int lateSamples(const Prog& p, const float* knobs, double sr) {
    if (!p.ok) return 0;
    if (p.late.k < 0 && p.late.lo <= 0) return p.late.samples;
    const double u = p.late.k >= 0 && knobs ? double(std::clamp(knobs[p.late.k], 0.f, 100.f) / 100) : 0;
    const double ms = p.late.k >= 0 ? u * (p.late.hi - p.late.lo) + p.late.lo : p.late.lo;
    return std::max(0, int(std::floor(ms * 0.001 * sr + 0.5))) + p.late.samples;
}

/// Decode a song design and verify the resulting program. Each entry in
/// `code` is `[op, d, a, b, imm, f]`. The final flag requests float rounding.
/// @return A program whose `ok` flag tells the caller whether it can run.
Prog fromJson(const Json& j);
/// Check a program before loading it on the control thread. The verifier
/// counts instructions, checks operands and memory, and prices the program.
/// @param p On success, `ok` is true and `cost`, `hash` and `latency` are valid.
/// @param capacity Budget in DSP-88 cycles per sample. Equality is allowed.
/// @return False on rejection. Read `p.error` for the reason and, where
/// available, the failing instruction number.
bool verify(Prog& p, int capacity = 1536);

} // namespace mc
} // namespace s88
