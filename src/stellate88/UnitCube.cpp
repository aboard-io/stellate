// WAVE CUBE (docs/RACKS.md, Whole instruments; docs/CUBE.md): a set of waves in three directions, and a point in it that is heard.
// It is the TABLE operator's reading (Tables.h) as a unit, so the point may be moved by cords, a sample at a time. The key moves
// it across, how hard the key is struck moves it up, a slow fall from the strike moves it in depth, as the cubes of the ROM's
// cards were recorded; WANDER takes it round a closed way through the cube, once in so many beats.
//
// config: { set: the name of a set of waves, as a TABLE operator has it, at: which of the engine's it is }. AT is the engine's
// own word, written where the names of a song are looked up (Model.cpp, resolveTables): a unit is told no more than its config
#include "Unit.h"
#include "Maths.h"
#include "Tables.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

constexpr double TAU = 6.28318530717958647692;
constexpr double KEY = .29 / 24; // (how far across a semitone is, where a card's cube was recorded: Studio.cpp, cubeKey)

struct WaveCube : Unit {
    enum { X, Y, Z_, Tune, Attack, Decay, Sustain, Release, Key, Touch, Fall, Time, Wander, Round, Step, Volume, Count };
    std::shared_ptr<const void> made;
    const WaveSet* set = nullptr;
    double ph = 0, inc = 0, incTo = 0, semis = 0; float vel = 1;
    float env = 0, fall = 1, top = 1, sus = 1; double kA = 1, kD = 0, kR = 0, kF = 0; int stage = 0; // (1 it opens, 2 it settles, 3 it is let go, 0 it is over)
    float off[3] = {}, to[3] = {}, lag = 1, fallTo = 0; bool fresh = true, step = false; float loud = 1, loudTo = 1;
    int cell[3] = { -1, -1, -1 }, level = -1, n[8] = {}; const float* wave[8] = {};
    float last = 0, gap = 0, gapK = .99f, at[3] = {};

    void reset() override { ph = 0; stage = 0; env = 0; fall = 1; fresh = true; last = gap = 0; stoodBefore = false; set = nullptr; cell[0] = -1; for (float& a : at) a = 0; }
    void start(const NoteOn& k) override {
        vel = k.vel;
        if (stage != 0 && stage != 3 && k.slur) return; // (one note into the next: it goes on)
        if (env <= 1e-4f) { ph = 0; fresh = true; last = gap = 0; }
        stage = 1; fall = 1;
    }
    void control(const Block& b) override {
        const float* in = b.in;
        const WaveSet* now = static_cast<const WaveSet*>(b.data ? b.data : made.get());
        if (now != nullptr && (now->frames < 1 || !now->ready())) now = nullptr;
        if (now != set) { set = now; cell[0] = -1; }
        const double hz = b.hz * s88m::exp2(in[Tune] / 12.0);
        incTo = std::min(.45, std::max(0.0, hz / sr)); if (fresh) inc = incTo;
        const int l = set != nullptr ? set->levelFor(incTo) : 0; if (l != level) { level = l; cell[0] = -1; }
        semis = 12 * s88m::log2(std::max(1.0, b.hz) / 261.6255653);
        kA = 1 / (std::max(.0005f, in[Attack]) * sr); kD = 1 - s88m::exp(-4.6 / (std::max(.001f, in[Decay]) * sr)); kR = 1 - s88m::exp(-4.6 / (std::max(.001f, in[Release]) * sr)); sus = in[Sustain];
        kF = 1 - s88m::exp(-4.6 / (std::max(.01f, in[Time]) * sr)); fallTo = in[Fall];
        if (!b.held && stage != 0) stage = 3;
        top = 1 - .5f * (1 - vel); step = in[Step] >= .5f; loudTo = in[Volume];
        // where the key, the strike and the walk put it, beside the knobs and the cords. The walk is by the song's beat: all the
        // notes are at one place in it, and a song sounds the same each time
        const double turn = TAU * (b.song.beat / std::max(.25, double(in[Round]))); const float w = .5f * in[Wander];
        to[0] = float(in[Key] * semis * KEY) + (w > 0 ? w * s88m::sin(float(turn - TAU * std::floor(turn / TAU))) : 0);
        to[1] = in[Touch] * vel; to[2] = 0;
        if (w > 0) { const double t2 = 2 * turn + 1, t3 = 3 * turn + 2; to[1] += w * s88m::sin(float(t2 - TAU * std::floor(t2 / TAU))); to[2] = w * s88m::sin(float(t3 - TAU * std::floor(t3 / TAU))); }
        lag = float(1 - s88m::exp(-1 / (.003 * sr))); gapK = float(s88m::exp(-1 / (.0015 * sr)));
        if (fresh) { for (int a = 0; a < 3; ++a) off[a] = to[a]; loud = loudTo; fresh = false; }
        if (!(std::fabs(gap) < 8)) gap = 0;
    }
    /** the eight waves about cell C */
    void take(const int* c) {
        for (int a = 0; a < 3; ++a) cell[a] = c[a];
        for (int k = 0; k < 8; ++k) {
            int q[3]; for (int a = 0; a < 3; ++a) q[a] = std::min(set->dims[a] - 1, c[a] + ((k >> a) & 1));
            const int f = std::min(set->frames - 1, set->frameAt(q[0], q[1], q[2])), l = set->stored(f, level);
            wave[k] = set->level(f, l); n[k] = set->size(l);
        }
    }
    void end(const float* in, float* out) override {
        if (stage == 1) { env += float(kA); if (env >= 1) { env = 1; stage = 2; } }
        else if (stage == 2) env += (sus - env) * float(kD);
        else if (stage == 3) { env -= env * float(kR); if (env < 1e-5f) { env = 0; stage = 0; } }
        fall -= fall * float(kF); if (fall < 1e-9f) fall = 0;
        loud += (loudTo - loud) * lag;
        for (int a = 0; a < 3; ++a) { off[a] += (to[a] - off[a]) * lag; const float v = in[a] + off[a] + (a == 2 ? fallTo * fall : 0.f); at[a] = std::isfinite(v) ? std::min(1.f, std::max(0.f, v)) : 0.f; }
        inc += (incTo - inc) * .05; ph += inc; if (ph >= 1) ph -= 1;
        float x = 0;
        if (set != nullptr) {
            int c[3]; float f[3];
            for (int a = 0; a < 3; ++a) {
                const int most = std::max(0, set->dims[a] - 1); float p = at[a] * float(most); if (step) p = std::floor(p + .5f);
                c[a] = std::min(std::max(0, most - 1), int(p)); f[a] = most > 0 ? p - float(c[a]) : 0.f; if (most > 0) at[a] = p / float(most);
            }
            // (from one wave to another at once, a step, another set or another level of the same waves: what was there is let down in a millisecond or two)
            const bool other = cell[0] < 0, moved = other || c[0] != cell[0] || c[1] != cell[1] || c[2] != cell[2];
            if (moved) take(c);
            for (int k = 0; k < 8; ++k) {
                const float w = ((k & 1) ? f[0] : 1 - f[0]) * ((k & 2) ? f[1] : 1 - f[1]) * ((k & 4) ? f[2] : 1 - f[2]); if (w <= 0) continue;
                const double q = ph * n[k]; const int i = int(q) & (n[k] - 1); const float a = wave[k][i];
                x += w * (a + (wave[k][(i + 1) & (n[k] - 1)] - a) * float(q - std::floor(q)));
            }
            const int here = step ? (c[0] + int(f[0] + .5f)) + 64 * (c[1] + int(f[1] + .5f)) + 4096 * (c[2] + int(f[2] + .5f)) : -1;
            if ((other || here != stood) && env > 1e-4f && stoodBefore) gap = last - x;
            stood = here; stoodBefore = true;
        }
        last = x + gap; gap *= gapK; if (std::fabs(gap) < 1e-12f) gap = 0;
        out[0] = last * env * top * loud; out[1] = at[0]; out[2] = at[1]; out[3] = at[2];
    }
    int stood = -1; bool stoodBefore = false;
    bool done() const override { return stage == 0; }
};

std::shared_ptr<const void> read(const Json& c) { return keptSet(c["at"].str("")); }
In knob(const char* n, float lo, float hi, float def, const char* tip, const char* unit = "", Curve c = Curve::Lin, Rate r = Rate::Control) { return { n, unit, lo, hi, def, r, c, tip }; }

} // namespace

const Decl& wavecube() {
    static const Decl d = [] {
        Decl w { "wavecube", "A wave cube: waves in three directions, and the point that is heard. config: set, the name of the waves", {
            knob("x", 0, 1, .5f, "Across the cube", "", Curve::Lin, Rate::Audio), knob("y", 0, 1, .5f, "Up the sheet", "", Curve::Lin, Rate::Audio), knob("z", 0, 1, .5f, "How high the sheet stands", "", Curve::Lin, Rate::Audio),
            knob("tune", -48, 48, 0, "From the note", "semitones"),
            knob("attack", .0005f, 20, .005f, "How soon it is all there", "s", Curve::Log), knob("decay", .001f, 30, .8f, "How soon it settles", "s", Curve::Log), knob("sustain", 0, 1, .8f, "How loud it is while the key is held"), knob("release", .001f, 30, .25f, "How long it goes on when the key is let go", "s", Curve::Log),
            knob("key", -1, 1, 0, "The key moves the point across. All the way, each key is where a card's cube was recorded"), knob("touch", -1, 1, 0, "A harder key moves the point up the sheet"),
            knob("fall", -1, 1, 0, "Where the sheet starts from at the strike, above its place or below"), knob("time", .01f, 30, 2, "How soon the sheet is back at its place", "s", Curve::Log),
            knob("wander", 0, 1, 0, "The point goes round by itself, so far"), knob("round", 1, 64, 16, "How many beats it takes to go once round", "beats", Curve::Log),
            knob("step", 0, 1, 0, "The nearest wave alone, and nothing between two"), knob("volume", 0, 1, .7f, "") },
            { { "out" }, { "at_x", "Where the point is, across" }, { "at_y", "Where the point is, up the sheet" }, { "at_z", "How high the sheet is" } }, {}, { 4, 1, true, true }, Life::Note,
            [](const Decl& D, const Json& c, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<WaveCube>(); u->decl = &D; u->sr = sr; u->made = read(c); u->reset(); return u; } };
        w.shape = [](const Json&) { return std::string(); };
        w.read = read;
        w.regates = true;
        return w;
    }();
    return d;
}
S88_UNIT(wavecube)

} // namespace unit
} // namespace s88
