// THE FOURTH HAND (docs/FOURTH-HAND.md): the machine in an insert. The movement is worked out a piece at a time ahead of
// the sound, and each thing that happens is heard on its own sample.
#include "FourthHand.h"
#include "FxPack.h"
#include "Insert.h"
#include "Json.h"
#include "fourth/Steel.h"

namespace s88 {
namespace fourth {

static std::atomic<uint32_t> serials { 0 };

std::shared_ptr<const Spec> read(const std::string& text) {
    bool ok = false;
    const Json all = Json::parse(text, &ok), none = Json::object(), &j = ok && all.isObject() ? all : none;
    const auto n = [](const Json& o, const char* key, double rest, double lo, double hi) {
        const double v = o[key].num(rest);
        return std::isfinite(v) ? std::clamp(v, lo, hi) : rest;
    };
    auto s = std::make_shared<Spec>();
    s->serial = ++serials;
    Works& w = s->works;
    for (int q = 0; q < WHEELS; ++q) {
        const Json& from = j["wheels"][q];
        Wheel& g = w.wheel[q];
        g.teeth = int(n(from, "teeth", 16, 5, 32));
        g.start = float(n(from, "start", 0, 0, 1));
        for (const Json& p : from["pins"].isArray() ? from["pins"].items() : Json::Array {}) {
            if (g.pins >= PINS) break;
            Pin& to = g.pin[g.pins++]; // (one for each in the song, so its place in the list is its place here)
            to.turn = float(n(p, "turn", 0, 0, 1));
            to.high = float(n(p, "high", 0.2, 0.01, 0.4));
            to.lane = p["drum"].num(0) != 0 ? DRUM : int(n(p, "tongue", 0, 0, TONGUES - 1));
        }
    }
    const Json &comb = j["comb"], &drive = j["drive"], &hammer = j["hammer"];
    w.gap = n(comb, "gap", 0.04, 0, 0.3);
    w.stiff = n(comb, "stiff", 2, 0.5, 20);
    w.clamped = comb["held"].num(0) != 0;
    w.direct = drive["direct"].num(0) != 0;
    w.fly = 30 * s88m::pow(6. / 30, n(drive, "fly", 50, 0, 100) / 100); // (heavier is slower: 30 to 6 rad/s)
    w.late = beatError(n(drive, "error", 0, 0, 190));
    w.spring = STOCK_SPRING * n(hammer, "spring", 100, 0, 150) / 100;
    s->low = int(n(j, "low", 60, 24, 84));
    s->felt = float(n(j, "felt", 0, 0, 100) / 100);
    s->board = float(n(j, "board", 50, 0, 100) / 100);
    s->skin = float(n(hammer, "skin", 62, 42, 220));
    s->pad = float(n(hammer, "pad", 20, 0, 100) / 100);
    s->level = float(n(j, "level", 80, 0, 100) / 80);
    return s;
}

struct Unit::State {
    double sr = 48000;
    uint32_t serial = 0, tuned = 0;
    Piece piece[2];                      // the one that is heard, and the one before it (for the picture)
    int now = 0, next = 0;
    double expect = -1, pos = 0, open = 0;
    bool ran = false, gate = false, fresh = true;
    const float* tune = nullptr;
    float tuneWas = -1, lastBoard = 0, stop = 0.99f;
    Tongue steel[WHEELS][TONGUES];
    Board board;
    Skin skin;
    float level = 1, wood = 0.5f, sum = 0;
    int idle = 0;

    // ---- its settings
    void take(const Spec& s, const FxCtx& c) {
        const float key = c.tune ? c.tune[std::clamp(s.low, 0, 127)] + 0.37f * c.tune[std::clamp(s.low + 7, 0, 127)] : -1;
        if (s.serial == tuned && key == tuneWas) return;
        tuned = s.serial;
        tuneWas = key;
        stop = s88m::exp(float(-1 / (0.0035 * sr)));
        for (int q = 0; q < WHEELS; ++q) for (int i = 0; i < TONGUES; ++i) {
            const int note = std::min(127, s.low + i);
            const float at = c.tune ? c.tune[note] : float(note);
            Tongue& t = steel[q][i];
            // (two rows cut from one plate are never quite alike)
            t.make(440 * s88m::exp2((at - 69 + (q ? 0.022f : 0)) / 12), 1 - float(i) / (TONGUES - 1), s.felt, sr);
            const float side = std::clamp((float(i) / (TONGUES - 1) - 0.5f) * 0.5f + (q ? 0.16f : -0.16f), -0.6f, 0.6f);
            t.left = std::sqrt(0.5f * (1 - side));
            t.right = std::sqrt(0.5f * (1 + side));
        }
        skin.make(s.skin, s.pad, sr);
        if (fresh) { board.make(sr); level = s.level; wood = s.board; fresh = false; }
    }

    // ---- its movement
    void have(const Spec& s, long number) {
        Piece& p = piece[now];
        if (p.number == number && p.serial == s.serial) return;
        if (p.number != number) now ^= 1;
        Train::solve(s.works, number, piece[now]);
        piece[now].serial = s.serial;
        next = 0;
    }
    static long pieceAt(double pos) { return long(std::floor(pos / PIECE)); }

    // The song is somewhere else. What would still ring there is made to: each pluck of the last eight pieces, as far
    // on in its ringing as it would be. What a tongue lends its neighbours through the board is left out
    void jump(const Spec& s, double p, double inc) {
        for (auto& row : steel) for (Tongue& t : row) t.still();
        skin.still();
        double at[WHEELS][TONGUES], drumAt = -1e7; // (samples from here)
        for (auto& row : at) std::fill(row, row + TONGUES, -1e7);
        const auto sample = [&](double when) { return std::ceil((when - p) / inc - 1e-5); };
        // (a pin that stands on the first beat may let go a hair before it: it is heard now, not lost)
        Event hair[8];
        int hairs = 0;
        const long here = pieceAt(p);
        const auto on = [&](int q, int i, double to) {
            Tongue& t = steel[q][i];
            for (int m = 0; m < t.used; ++m) {
                t.mode[m].skip(to - at[q][i], sr);
                if (!t.held) continue;
                const float k = s88m::exp(float((at[q][i] - to) / (0.0035 * sr)));
                t.mode[m].re *= k;
                t.mode[m].im *= k;
            }
            at[q][i] = to;
        };
        for (long k = std::max(0L, here - 8); k <= here; ++k) {
            have(s, k);
            const Piece& o = piece[now];
            for (int e = 0; e < o.events; ++e) {
                const Event& v = o.event[e];
                if (v.at >= p) break;
                if (v.meant >= p - 1e-6 && (v.kind == PLUCK || v.kind == STRIKE)) {
                    if (hairs < 8) hair[hairs++] = v;
                    continue;
                }
                if (v.lane == DRUM) {
                    if (v.kind != STRIKE) continue;
                    skin.skip(sample(v.at) - drumAt);
                    drumAt = sample(v.at);
                    act(v);
                } else { on(v.wheel, v.lane, sample(v.at)); act(v); }
            }
        }
        for (int q = 0; q < WHEELS; ++q) for (int i = 0; i < TONGUES; ++i) on(q, i, 0);
        skin.skip(-drumAt);
        next = 0;
        while (next < piece[now].events && piece[now].event[next].at < p) ++next;
        if (gate) for (int k = 0; k < hairs; ++k) act(hair[k]);
    }
    void act(const Event& v) {
        if (v.kind == STRIKE) { skin.strike(v.how, uint32_t(v.meant * 977 + v.pin)); return; }
        if (v.lane == DRUM) return;
        Tongue& t = steel[v.wheel][v.lane];
        if (v.kind == TOUCH) t.touch();
        else if (v.kind == PLUCK) t.pluck(v.how);
        else t.held = false;
    }

    // ---- sound
    void sound(const Spec& s, float* L, float* R, int n) {
        const float glide = 1 - s88m::exp(float(-1 / (0.02 * sr)));
        for (int x = 0; x < n; ++x) {
            level += (s.level - level) * glide;
            wood += (s.board - wood) * glide;
            const float shaken = lastBoard * SYMPATHY * float(48000 / sr);
            float l = 0, r = 0, force = 0;
            for (auto& row : steel) for (Tongue& t : row) {
                const float v = t.run(shaken, stop);
                force += v;
                l += v * t.left;
                r += v * t.right;
            }
            lastBoard = board.run(force);
            const float d = skin.run(), b = lastBoard * wood * 2.4f + d, near = 1.25f - 0.75f * wood;
            l = (l * near + b) * 0.42f * level;
            r = (r * near + b) * 0.42f * level;
            L[x] = std::isfinite(l) ? l / std::sqrt(1 + 0.12f * l * l) : 0;
            R[x] = std::isfinite(r) ? r / std::sqrt(1 + 0.12f * r * r) : 0;
            sum = std::max(std::fabs(L[x]) + std::fabs(R[x]), sum * 0.9997f);
        }
    }
    bool asleep(int n) {
        for (auto& row : steel) for (Tongue& t : row) t.rest();
        idle = sum < 1e-6f && !(ran && gate) ? idle + n : 0;
        return idle > int(sr * 0.2);
    }

    void run(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
        take(s, c);
        const bool runs = clk.running && clk.inc16 > 0;
        const int struck = c.struck ? c.struck->n : 0;
        // the crank: a note under 12, held. It stays through the gap between one note and the next
        for (int k = 0; k < struck; ++k) if (c.struck->now[k].note >= 0 && c.struck->now[k].note < CRANK) gate = true;
        if (!gate && c.held && c.note >= 0 && c.note < CRANK) gate = true;
        if (c.held) open = 0.3; else if ((open -= clk.inc16 * n) <= 0) gate = false;
        if (runs) {
            const long here = pieceAt(clk.pos16);
            const bool jumped = !ran || std::fabs(clk.pos16 - expect) > 0.01;
            const bool changed = piece[now].serial != s.serial;
            if (jumped) jump(s, clk.pos16, clk.inc16);
            else if (changed || piece[now].number != here) {
                have(s, here);
                while (next < piece[now].events && piece[now].event[next].at < clk.pos16 - 1e-9) ++next;
            }
            expect = clk.pos16 + clk.inc16 * n;
        }
        if (!runs && ran) for (auto& row : steel) for (Tongue& t : row) t.held = false;
        ran = runs;
        pos = clk.pos16;
        const bool rests = asleep(n) && struck == 0;
        if (rests) { std::fill_n(L, n, 0.f); std::fill_n(R, n, 0.f); return; }
        for (int i = 0; i < n;) {
            int to = n;
            for (int k = 0; k < struck; ++k) { // by hand
                const auto& q = c.struck->now[k];
                const int at = q.at - c.struckFrom;
                if (at == i && q.note >= CRANK) {
                    int lane = q.note - s.low;
                    while (lane < 0) lane += 12;
                    while (lane >= TONGUES) lane -= 12;
                    steel[0][lane].pluck(0.05f + 0.28f * std::clamp(c.velocity, 0.f, 1.f));
                } else if (at > i) to = std::min(to, at);
            }
            if (runs) {
                double here = clk.pos16 + clk.inc16 * i;
                if (here >= double(piece[now].number + 1) * PIECE - 1e-9) have(s, piece[now].number + 1);
                Piece* p = &piece[now];
                while (next < p->events) {
                    const int at = int(std::ceil((p->event[next].at - clk.pos16) / clk.inc16 - 1e-5));
                    if (at > i) { to = std::min(to, at); break; }
                    if (gate) act(p->event[next]);
                    ++next;
                }
                const int end = int(std::ceil((double(p->number + 1) * PIECE - clk.pos16) / clk.inc16 - 1e-5));
                if (end > i) to = std::min(to, end);
            }
            sound(s, L + i, R + i, to - i);
            i = to;
        }
        pos = clk.pos16 + clk.inc16 * n;
    }
    static constexpr int CRANK = 12;
    // what the board lends each tongue back. The longest to ring multiplies it 20000 times: it must stay well under 1 there
    static constexpr float SYMPATHY = 0.00001f;
};

Unit::Unit() = default;
Unit::~Unit() { delete state.exchange(nullptr); }
void Unit::provision(const Spec&, double sr) {
    if (state.load(std::memory_order_acquire)) return;
    State* t = new State();
    t->sr = sr;
    state.store(t, std::memory_order_release);
}
void Unit::process(const Spec& s, float* L, float* R, int n, const Clock& clk, const FxCtx& c) {
    if (State* t = state.load(std::memory_order_acquire)) t->run(s, L, R, n, clk, c);
}
void Unit::reset() {
    State* t = state.load(std::memory_order_acquire);
    if (!t) return;
    for (auto& row : t->steel) for (Tongue& q : row) q.still();
    t->skin.still();
    for (Mode& m : t->board.mode) m.re = m.im = 0;
    t->ran = t->gate = false;
    t->sum = t->lastBoard = 0;
}
void Unit::report(Report& r) const {
    const State* t = state.load(std::memory_order_acquire);
    r.on = t != nullptr && t->tuned != 0;
    if (!r.on) return;
    r.turning = t->ran && t->gate;
    r.pos16 = t->pos;
    r.out = t->sum;
    r.drum = std::sqrt(t->skin.power());
    for (int q = 0; q < WHEELS; ++q) for (int i = 0; i < TONGUES; ++i) r.ring[q * TONGUES + i] = std::sqrt(t->steel[q][i].power());
    r.frames = r.events = 0;
    if (!t->ran) return;
    const Piece &is = t->piece[t->now], &was = t->piece[t->now ^ 1];
    const bool two = was.number == is.number - 1;
    const long last = long(std::floor(t->pos * SEEN / PIECE)), first = last - Report::FRAMES + 1;
    r.from16 = double(first) * PIECE / SEEN;
    for (long k = first; k <= last; ++k) {
        const long in = k - is.number * SEEN;
        const Frame none, &f = in >= 0 ? is.frame[std::min(long(SEEN), in)] : two && in >= -SEEN ? was.frame[in + SEEN] : none;
        r.frame[r.frames++] = f;
    }
    const auto add = [&](const Event& e) {
        if (e.kind == TOUCH || e.kind == LIFTED) return;
        if (r.events == Report::EVENTS) { std::copy(r.event + 1, r.event + Report::EVENTS, r.event); --r.events; }
        r.event[r.events++] = e;
    };
    if (two) for (int k = 0; k < was.events; ++k) add(was.event[k]);
    for (int k = 0; k < t->next && k < is.events; ++k) add(is.event[k]);
}

std::vector<Event> happens(const Spec& s, double from16, double to16) {
    std::vector<Event> out;
    const auto p = std::make_unique<Piece>();
    for (long k = long(std::floor(from16 / PIECE)); double(k * PIECE) < to16 && out.size() < 40000; ++k) {
        Train::solve(s.works, k, *p);
        for (int i = 0; i < p->events; ++i) {
            const Event& e = p->event[i];
            if (e.at >= from16 && e.at < to16) out.push_back(e);
        }
    }
    return out;
}

} // namespace fourth
} // namespace s88
