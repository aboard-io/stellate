// THE FIT core (docs/FIT.md): pure, file-free, thread-free audio features, objective, model renderer and steppable
// CMA-ES search. Compiled into both the native CLI (tools/fit/fit.cpp) and WebAssembly workers without <fstream>,
// <thread>, OS clocks, or stdio.
#pragma once
#include "Kinds.h"
#include "Wood.h"
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <map>
#include <memory>
#include <string>
#include <utility>
#include <vector>

namespace s88 {
namespace fitcore {

constexpr int NEARLY = 5;
constexpr int NEH = 12;
constexpr int NATT = 63;
constexpr int NBAND = 24;
constexpr int NLONG = 60; // points of the whole note's loudness, 50 ms apart
// Version 6 stops a sustained note's fall before its release (features in fit_core.cpp).
constexpr int FEAT_VERSION = 6;
extern const double EARLY_T[NEARLY];

struct Audio {
    double sr = 0;
    std::vector<float> x;
};

struct Feat {
    double wideCents = 0; // wide-range pitch error (cents off f0nom) for retune slot-jump detection
    bool ok = false;
    double f0 = 0, cents = 0, level = -200, nhr = 0, centroid = 0, glide = 0;
    std::vector<double> harm;         // steady harmonics, dB against steady harmonics' power (floor -60)
    double early[NEARLY][NEH] = {};   // early frames' harmonics, dB against steady power (floor -60)
    double att[NATT] = {};            // attack envelope, dB against steady level (floor -40)
    double band[NBAND] = {};          // steady third-octave bands, dB against total (floor -70)
    std::vector<double> fall;         // the whole note's loudness every 50 ms, dB against its loudest (floor -45)
};

struct Dim {
    std::string param;
    int at = -1; // -1 constant, 0 low end of line, 1 high end
    double lo = 0, hi = 1, x0 = 0;
    bool log = false;
};

struct GVal {
    double v = 0;
    std::string param;
    std::vector<std::pair<double, double>> curve;
};

struct Note {
    std::string id, group = "fit";
    int model = 0, wave = -1, key = 60;
    double frac = 0, f0 = 0, weight = 1, dur = 1.5;
    std::string file, modelFile; // modelFile: optional pre-rendered wav for score-wav
    double a = 0, b = 0;
    std::map<std::string, double> op, set;
    double must = NAN;
    int brighterThan = -1;
    double ratio = 0;
    std::map<std::string, double> mask;
    std::map<std::string, GVal> gesture;
    Feat ref;
    std::vector<double> onset;
    // precomputed per-note weights (reused across candidates)
    double wH = 0, wT = 0, wA = 0, wN = 0, wB = 0, wL = 0, wD = 0;
    bool isFit = true, isHeld = false, isMust = false;
};

using Vals = std::vector<double>;
using ParamList = std::vector<std::pair<std::string, double>>;

struct Job {
    std::string kind = "brass"; // brass, wind, synth; or op: any model of Kinds.h, its operator's own settings fitted
    int type = 0;               // op: the operator's type (OP_GUITAR ..), its models the notes' models
    double sr = 44100, budget = 0, sigma0 = 0.2, cDead = 15;
    int threads = 8, seed = 1, gens = 400, maxEvals = 0;
    double pull = 0;  // what a dimension's distance from its start costs (0: nothing)
    int stale = 1;    // restarts that find nothing before the search gives up
    bool fast = true; // cheap-first + skip-good + early-stop during CMA-ES search
    bool drum = false; // struck drums: early attack bands, peak-referenced envelope, absolute pitch & pitch fall
    std::string cache;
    std::map<std::string, double> w { { "H", 1 }, { "T", 0.3 }, { "A", 0.3 }, { "N", 0.3 }, { "B", 0.5 }, { "C", 1 }, { "L", 0.2 } };
    std::vector<Dim> dims;
    std::map<std::string, double> set;
    std::vector<Note> notes;
    std::vector<Vals> batch; // optional candidate list for eval-batch
    // precomputed base params per note (reused across candidates)
    std::vector<ParamList> baseParams;
    std::vector<int> dimParamIdx; // index in dimNames
    std::vector<std::string> dimNames;
    void prepare();
};

struct Parts {
    double H = 0, T = 0, A = 0, N = 0, B = 0, C = 0, L = 0, D = 0, total = 0;
    double dCents = 0, level = 0, cents = 0, centroid = 0, nhr = 0;
    bool ok = false;
    bool evaluated = false;
};

struct Score {
    std::vector<Parts> parts;
    double fit = 0, held = 0, must = 0;
};

// Reusable per-worker scratch (no globals or thread_local required in core; one per worker or thread).
struct Scratch {
    struct Plan;
    alignas(16) float voiceBuf[kind::memLen] = {};
    kind::State voiceSt;
    std::map<int, Plan*> plans;
    std::unique_ptr<wood::Voicing> woods[4]; // the bowed strings' bodies, made when first played
    double woodRate = 0;
    wood::State body;
    std::vector<double> fftBuf, power, amp;
    std::vector<char> lobe;
    std::vector<float> audio;
    ParamList params;
    Scratch() = default;
    ~Scratch();
    Scratch(const Scratch&) = delete;
    Scratch& operator=(const Scratch&) = delete;
};

// ---- in-memory audio, job JSON, features, renderer, objective ----------------------------------------------------
void attackSpectrum(const float* x, size_t len, double sr, Scratch& sc, std::vector<double>& out);
Audio decodeAudio(const uint8_t* bytes, size_t len);
std::vector<uint8_t> encodeWav(const std::vector<float>& x, double sr);
bool parseJobJson(const std::string& jsonText, Job& out, std::string* err = nullptr);

Feat features(const float* x, size_t len, double sr, double f0nom, Scratch& sc, bool cheap = false, bool wantEarly = true, bool drum = false);
void paramsFor(const Job& j, const Vals& v, size_t noteIdx, ParamList& out);
void renderModel(const Job& j, size_t noteIdx, const ParamList& P, Scratch& sc, std::vector<float>& out, double maxDur = 0);

Parts compare(const Job& j, const Note& nt, const Feat& r, const Feat& m, bool cheap = false);
Parts scoreNote(const Job& j, const Note& n, const Feat& m, bool cheap = false);
void finish(const Job& j, Score& S, const std::vector<uint8_t>* mask = nullptr);
Parts evalNote(const Job& j, const Vals& v, size_t noteIdx, Scratch& sc, bool cheap = false, Feat* outFeat = nullptr);
Score scoreOne(const Job& j, const Vals& v, Scratch& sc, const std::vector<uint8_t>* mask = nullptr, bool cheap = false);

// ---- steppable CMA-ES with BIPOP restarts, cheap-first screening, active-note skipping, early stop ---------------
struct Rng {
    uint64_t s;
    double u();
    double g();
};

double toPhys(const Dim& d, double u);
double toUnit(const Dim& d, double v);

struct CmaSession {
    const Job* job = nullptr;
    int n = 0;
    Rng rng { 1 };
    Vals x0;
    std::vector<double> start, best;
    double bestCost = 1e300;
    Score bestScore;
    int evals = 0, cheapEvals = 0, fullEvals = 0, runs = 0, totalGens = 0;
    int lambda0 = 8;
    // current run state
    bool activeRun = false;
    std::vector<double> mean, pc, ps, C, B, D, wts;
    double sigma = 0.2, sigmaInit = 0.2, runBest = 1e300;
    double cc = 0, cs = 0, c1 = 0, cmu = 0, damps = 0, chiN = 0, mueff = 0;
    int lambda = 8, mu = 4, gen = 0, maxGens = 400, since = 0;
    // BIPOP restart accounting
    int large = 0, spentLarge = 0, spentSmall = 0, staleRestarts = 0;
    double beforeRestartBest = 1e300;
    bool finished = false;
    // active-note masks: fullFitMask skips held notes; cheapMask skips held + already-good notes
    std::vector<uint8_t> fullFitMask, cheapMask;
    int gensSinceRefresh = 0;
    // Last pass over whole dial steps for phase-sensitive reed attacks.
    std::vector<double> polishCentre;
    int polishIndex = 0;
    bool polishing() const;
    // pending generation samples
    std::vector<std::vector<double>> X, Z;
    std::vector<Vals> V;
    std::vector<double> cheapCosts;

    void init(const Job& j, const Score& s0);
    bool done() const { return finished; }
    void startRun(const std::vector<double>& m, double sig, int lam, int g);
    void refreshMasks(const Score& fullRef);
    Vals decode(const std::vector<double>& u) const;
    double penalty(const std::vector<double>& u) const;

    // Ask for the generation's candidates (to evaluate with cheapMask and cheap=job->fast).
    const std::vector<Vals>& askCheap();
    // Feed cheap scores; returns indices into V of top candidates to re-evaluate at full fidelity (fullFitMask, cheap=false).
    std::vector<int> tellCheap(const std::vector<Score>& cheapScores);
    // Feed full scores for the promoted indices; updates best, CMA state, restarts, and convergence.
    void tellFull(const std::vector<int>& indices, const std::vector<Score>& fullScores);
    Vals bestVals() const { return decode(best); }
};

// ---- JSON serialisation (pure, no stdio) -------------------------------------------------------------------------
std::string numStr(double v);
std::string featJson(const Feat& F);
std::string scoreJson(const Job& j, const Score& S);
std::string valsJson(const Job& j, const Vals& v);

} // namespace fitcore
} // namespace s88
