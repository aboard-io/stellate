// The DSP-88's frame instructions (docs/STELLATE88.md 49.6): spectra on a hop and convolution, beside the microcode's
// block instructions (MicroProg.h). Kept here, apart, so the instruction table grows by one block at its end.
//
// FFT frames: a program declares its spectra (`frames`: F0..F7, each 256, 512, 1024 or 2048 points). FFT F d, B a
// analyses the signal on a hop of a quarter frame (Hann, four times over); the bin instructions change a spectrum as it
// comes; IFFT B d, F a puts it back together (Hann again, overlap-added). A spectrum is new only on its hop: a bin
// instruction does its work then and nothing between. The track comes out a frame late (the frame's size in samples).
//
// Convolution: a program declares its impulses (`irs`: a sample's name, or a factory one's "@HOLLOW ROOM"; the longest
// it keeps, at most 50 ms). CONV B d, B a, imm runs a through impulse imm: its first 64 points directly, the rest in
// partitions of 64 by FFT, uniformly; no latency. Longer impulses (rooms, halls) are the CONVOLVER insert's (Convolver
// below: partitions growing 64, 512, 4096 as the impulse goes on, each hidden behind the smaller ones, no latency).
//
// Everything here is + - x / and sqrt and floor in doubles (the sines and cosines too: a polynomial), so the core's copy
// (ui/os/core/micro-frame.js) computes the same bits, and wasm and native agree.
#pragma once
#include "MicroProg.h"
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

namespace s88 {
class Json;
namespace mc {

constexpr int NF = 8;              // frame registers F0..F7
constexpr int FRAME_MIN = 256, FRAME_MAX = 2048;
constexpr int NIR = 2;             // impulses a program may hold
constexpr double IR_SECS = 0.05;   // a program's impulse at most (CONV: inside the cap)
constexpr int CONV_HEAD = 64;      // CONV's direct part, and its partition
constexpr double CONVOLVER_SECS = 8; // the CONVOLVER insert's impulse at most

// the factory's impulses, made here by technique (no recordings): their names, and one made at a rate (channel 0 left,
// 1 right), cut to maxSecs, its energy 1 a channel
constexpr int NIMPULSE = 5;
extern const char* const IMPULSE_NAMES[NIMPULSE]; // HOLLOW ROOM, SHEET, COIL, BOX 1X12, BOX 4X12
int impulseIndex(const std::string& name);         // "HOLLOW ROOM" or "@HOLLOW ROOM": its place, else -1
double impulseSecs(int which);                     // its length
std::vector<float> factoryImpulse(int which, int channel, double sr, double maxSecs);
// a sample (at its rate) as an impulse at sr: resampled (linearly), cut to maxSecs, its energy 1
std::vector<float> sampleImpulse(const float* x, size_t n, double rate, double sr, double maxSecs);

// sin and cos of 2 pi k / n by + - x / alone (a quarter turn's Taylor series): the same bits in the core
void sincos2pi(long k, long n, double& s, double& c);

// a complex FFT of a power of two, its tables made once (off the audio thread)
struct Fft {
    int n = 0;
    std::vector<int> rev;
    std::vector<double> c, s; // cos, sin of 2 pi k / n, k < n/2
    void init(int size);
    void run(double* re, double* im, bool inverse) const; // (no 1/n)
};

// ---- the verifier's and the loader's (Micro.cpp calls these)
bool isFrameOp(int op);
void framesFromJson(Prog& p, const Json& j);            // `frames` and `irs`
std::string verifyFrames(const Prog& p);                // the declarations: "" if fine
int frameCost(const Prog& p, size_t at, std::string& err); // an instruction's checks and price (-1 refused, err why)
int frameLatency(const Prog& p);                        // the samples the program delays the track (its frames')
uint64_t frameHash(const Prog& p, uint64_t h);
uint64_t impulseKey(const Prog& p);                     // which samples its impulses are (a new one: a new machine)

// a program's frames and convolutions, made when it loads
struct FrameMem;
struct FrameFree { void operator()(FrameMem* f) const; };
std::unique_ptr<FrameMem, FrameFree> makeFrames(const Prog& p, double sr);
void resetFrames(FrameMem& f);
void frameChunk(FrameMem& f);                       // a chunk begins: last chunk's spectra are no longer new
void frameRun(FrameMem& f, size_t at, const Ins& in, double (*B)[CHUNK], double* K, int m);
// (MicroRest.h) all the spectra hold is under MOST; made nothing; and N samples gone by asleep, their hops counted
bool framesQuiet(const FrameMem& f, double most);
void framesCalm(FrameMem& f);
void framesSkip(FrameMem& f, const Prog& p, int n);
// (for the tests) an impulse as the machine holds it, and its convolution's latency
const std::vector<float>* frameImpulse(const FrameMem& f, int k);

// ---- a convolution partitioned so its latency is hidden: its first 64 points directly, then uniform partitions of
// sizes that grow as the impulse goes on, each starting where its own block's delay is covered. Channels of the signal
// and of the impulse (one or two: a mono impulse on both sides). Made off the audio thread; run() allocates nothing.
// the CONVOLVER insert's partitions: 64 (from 64, after the direct part), 512 from 1024, 4096 from 8192
inline const std::vector<int>& convolverSizes() { static const std::vector<int> s { 64, 512, 4096 }; return s; }
inline const std::vector<int>& convolverUntil() { static const std::vector<int> u { 1024, 8192, 1 << 30 }; return u; }
// what the insert's takes, for an impulse of so many samples (Reckon.h); piece: the largest of it
size_t insertConvolverBytes(long samples, int irChannels, int channels, size_t& piece);
// Store: what it keeps the impulse's spectra and the sound's in. A program's CONV keeps doubles, as the core (micro-frame.js) does;
// the CONVOLVER insert keeps floats, half the memory, and is 140 dB or more under that (tests/s88micro.cpp). The sums are doubles in both
template <class Store> class ConvolverOf {
public:
    // sizes: the partitions (each a power of two, at least 64; the first covers from 64), up to where the next begins
    void build(const std::vector<std::vector<float>>& ir, int channels, const std::vector<int>& sizes, const std::vector<int>& until);
    void reset();
    // one sample of each channel in, one out (the wet alone)
    void tick(const double* x, double* y);
    // the decay trim: a gain for each partition by its start (in samples), 1 for none; cheap, so each block may set it
    void setDecay(double perSample, double end = 0); // gain e^(-perSample x t), computed as a power of 2 a partition
    // (an impulse that runs backwards is loudest at its end: given that, in samples, it fades with the distance to it)
    int length() const { return len; }
    double macsPerSample() const;     // its work, for its price
private:
    struct Level {
        int P = 0, O = 0, K = 0; // the partition, where it starts in the impulse, how many
        Fft fft;
        std::vector<Store> H;   // [ir channel][k][bin][2]
        std::vector<Store> X;   // [channel][k][bin][2]: the input's spectra, newest at slot `at`
        std::vector<Store> in;  // [channel][2P]: the last two blocks
        std::vector<double> wr, wi, ar, ai, br, bi; // scratch
        std::vector<double> gain; // [k]
        int at = 0, fill = 0;
    };
    std::vector<Level> lv;
    std::vector<double> head;    // [ir channel][CONV_HEAD]
    std::vector<double> hist;    // [channel][2 x CONV_HEAD]: the input, written twice (a window without wrapping)
    std::vector<Store> ring;    // [channel][R]: what the partitions add, read as time reaches it
    int ch = 2, irCh = 1, R = 0, hp = 0, len = 0;
    long t = 0;
};
using Convolver = ConvolverOf<double>;
using InsertConvolver = ConvolverOf<float>;
extern template class ConvolverOf<double>;
extern template class ConvolverOf<float>;

} // namespace mc
} // namespace s88
