// THE POST OFFICE (docs/POST-OFFICE.md): see PostOffice.h.
#include "PostOffice.h"
#include "Grains.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
using namespace post;

namespace {
constexpr double TAPE = 26, KEEP = 1.5, EPS = 1e-6; // seconds of tape; of the lost letter; a sixteenth's rounding
constexpr float FLOOR = 0.0025f;                    // under this nothing is being posted
constexpr float ROW_PAN[ROWS] = { -0.75f, -0.28f, 0.28f, 0.75f };
constexpr int MOST_TIMES = 10;
inline float u01(float p) { return clampf(p, 0, 100) / 100; }
// MISTAKES, for one of the six: 0 with its switch off
inline float may(const float* p, int id) { return p[SWITCHES + id] >= 0.5f ? u01(p[5]) : 0.f; }
inline int16_t to16(float v) { v = std::clamp(v, -1.99f, 1.99f) * 16383.f; return int16_t(v < 0 ? v - 0.5f : v + 0.5f); }
inline float from16(int16_t v) { return float(v) / 16383.f; }
// a stamp's grit, and its thud: a curve that levels off at 1, a sine of a turn (0..1). Both cheap, for 24 letters at once
inline float level1(float x) { x = std::clamp(x, -3.f, 3.f); return x * (27 + x * x) / (27 + 9 * x * x); }
inline float wave(float ph) { const float x = 2 * ph - 1, y = -4 * x * (1 - std::fabs(x)); return y * (0.775f + 0.225f * std::fabs(y)); }
inline double dbOf(double v) { return 20 * s88m::log10(std::max(1e-9, v)); }
inline float coef(double secs, double sr) { return float(1 - s88m::exp(-1 / (secs * sr))); }
} // namespace

const char* post::mistakeName(int id) {
    static const char* const N[MISTAKES] = { "SAW", "RETURN", "NEXTDOOR", "SNAIL", "CLOSING", "LOST" };
    return id >= 0 && id < MISTAKES ? N[id] : "";
}
int post::mistakeIndex(const char* name) {
    for (int i = 0; i < MISTAKES; ++i) if (std::strcmp(name, mistakeName(i)) == 0) return i;
    return NONE;
}
double post::holeSteps(float round) { return double(1 << std::clamp(int(std::lround(round)), 0, 3)); }
int post::holesFor(double w, float sorting) {
    const int by = w < 0.25 ? 2 : w < 0.45 ? 3 : w < 0.7 ? 4 : 6;
    return int(std::lround(2 + double(by - 2) * double(u01(sorting))));
}

void PostOffice::prepare(double rate) {
    sr = rate;
    today = 0;
    size = int64_t(TAPE * sr);
    tape.assign(size_t(size), 0);
    keep.assign(size_t(KEEP * sr), 0);
    kF = coef(0.0015, sr); kR = coef(0.05, sr); kS = coef(0.04, sr); kSr = coef(0.16, sr); kL = coef(0.006, sr);
    kT = coef(0.012, sr); kH = float(s88m::pow(0.9, 48000 / sr)); gH = float(sr / 48000); // (what is new in the sound, alike at any rate)
    reset();
}

void PostOffice::reset() {
    // (the tape is not wiped: no letter starts before `written`)
    for (Letter& l : letters) l = Letter {};
    for (Delivery& d : out) d = Delivery {};
    written = 0; number = 0; fresh = true; busy = false; next = 1e18; expect = 0;
    fast = slow = hiFast = hiSlow = was = open = 0;
    since = 1 << 28; weighing = weighIn = quietFor = heard = 0; // (`today` stays: PLAY stopped, a day's work is over, and the shutter comes down)
    last = Letter {};
    loud = -20; lowNote = highNote = 60; quietSince = 0;
    for (float& c : credit) c = 0;
    pend = NONE; forced = -1; frith = len = {}; frithFree = lenFree = -1e9; shut = false; bellNote = false;
    sRow = 3; sCol = 0; ate = nMeals = wants = 0; snailBack = -1e9;
    lostState = 0; lostAt = 0; lostDue = 1e18; foundAt = -1e9; lostFrom = kept = keptMost = 0; lostBar = 0;
    for (int k = 0; k < 3; ++k) bellPh[k] = bellAmp[k] = 0;
    rungAt = lastAt = -1e9; bellAsk = lastId = 0; lastWeight = 0;
    askDo = NONE; askPut = askMove[0] = askMove[1] = -1;
    said = Report {};
}

// ---- a hand's: kept until the next block, where the song's place is known
void PostOffice::act(int what, int a, int b) {
    const int holes = COLS * ROWS;
    if (what == BELL) bellAsk = 1;
    else if (what == PUT && a >= 0 && a < holes) askPut = a;
    else if (what == MOVE && a >= 0 && a < holes && b >= 0 && b < holes) { askMove[0] = a; askMove[1] = b; }
    else if (what == PUT_SNAIL && a >= 0 && a < holes) { sRow = a / COLS; sCol = a % COLS; }
    else if (what == DO && a >= 0 && a < MISTAKES) askDo = a;
}

PostOffice::Letter* PostOffice::room() {
    Letter* least = nullptr;
    for (Letter& l : letters) {
        if (l.id == 0) return &l;
        if (l.id != weighing && (!least || l.gain * l.peak < least->gain * least->peak)) least = &l;
    }
    return least; // (a wall that is full: the faintest makes way)
}
PostOffice::Letter* PostOffice::newest() {
    Letter* best = nullptr;
    for (Letter& l : letters) if (l.id != 0 && l.id != weighing && l.due - now > 0.5 && (!best || l.posted > best->posted)) best = &l;
    return best;
}
PostOffice::Delivery* PostOffice::hands() {
    for (Delivery& d : out) if (!d.on) { busy = true; return &d; }
    return nullptr;
}
void PostOffice::soonest() {
    next = lostState == 2 ? lostDue : 1e18;
    for (const Letter& l : letters) if (l.id != 0 && l.id != weighing) next = std::min(next, l.due);
}
double PostOffice::holeDue(int col, double t) const {
    const double round = hole * COLS, base = std::floor(t / round) * round + col * hole;
    return base > t + 0.25 ? base : base + round;
}

void PostOffice::start(int id, double t, double length) {
    const bool his = id == NEXTDOOR || id == CLOSING;
    (his ? len : frith) = { id, t, length };
    (his ? lenFree : frithFree) = t + length + (id == NEXTDOOR ? 48 : 6); // (a breath between two; and it is not funny every bar)
}
// MISTAKES of the causes: at 50 every second one. Whoever it falls to must have finished the last
bool PostOffice::allow(int id, bool his, const float* p, double t) {
    const float mistakes = may(p, id);
    if (mistakes <= 0 || t < (his ? lenFree : frithFree)) return false;
    credit[id] += mistakes;
    if (credit[id] < 0.999f) return false;
    credit[id] -= 1;
    return true;
}
// turned round: it plays backwards and ends at its time. No longer than half its wait, so it is all there to be read
void PostOffice::turn(Letter& l, double t) {
    l.back = true;
    l.span = std::max(0.25, std::min({ 4.0, (l.due - l.posted) / 2, l.due - t - 0.1 }));
    l.due -= l.span;
}
// what was still being written ends here, on the wall and in anybody's hands
void PostOffice::ends(int64_t at) {
    for (Letter& l : letters) if (l.id != 0 && l.to == 0) l.to = std::max(l.from + 1, at);
    for (Delivery& d : out) if (d.on && d.end == 0) d.end = std::max(d.from + 1, at);
    if (last.id != 0 && last.to == 0) last.to = std::max(last.from + 1, at);
}

void PostOffice::begin(double t, const FxCtx& c, int i) {
    if (weighing != 0) return;
    const int64_t pre = int64_t(0.005 * sr);
    ends(written - pre); // (the one before)
    Letter* l = room();
    *l = Letter {};
    l->id = ++number;
    l->from = std::max<int64_t>(0, written - pre);
    l->posted = std::floor(t - double(pre) / sps + 0.5); // (the postmark: to the nearest sixteenth)
    l->began = l->posted;
    l->due = 1e18;
    l->bell = bellNote;
    if (bellNote) l->note = -1;
    else if (c.struck) { const auto& q = c.struck->newest(c.struckFrom + i); l->note = q.note; l->byPost = q.byPost; }
    else l->note = c.note;
    weighing = l->id;
    weighIn = int(0.035 * sr);
    open = 0;
    if (shut) { shut = false; if (len.what == CLOSING) len = {}; }
}

void PostOffice::weigh(const float* p, double t) {
    Letter* l = nullptr;
    for (Letter& o : letters) if (o.id == weighing) l = &o;
    weighing = 0;
    if (!l) return;
    l->peak = std::max(open, 1e-5f);
    const double d = dbOf(double(l->peak));
    if (heard == 0) loud = d;
    l->weight = float(std::clamp(0.5 + (d - loud) / 14, 0.0, 1.0));
    loud += (d - loud) * (heard < 6 ? 0.3 : 0.12);
    // its address: among the pitches there have lately been
    double note = l->note;
    if (note < 0) { // (a recording: how often it crosses nothing)
        int crossings = 0;
        const int64_t a = l->from + int64_t(0.008 * sr);
        for (int64_t i = a + 1; i < written; ++i) if ((tape[size_t(i % size)] >= 0) != (tape[size_t((i - 1) % size)] >= 0)) ++crossings;
        note = 69 + 12 * s88m::log2(std::max(30.0, double(crossings) * sr / (2 * double(std::max<int64_t>(1, written - a)))) / 440);
    }
    if (heard == 0) { lowNote = note - 6; highNote = note + 6; }
    lowNote = std::min(note, lowNote + 0.04 * (note - lowNote));
    highNote = std::max(note, highNote + 0.04 * (note - highNote));
    l->row = ROWS - 1 - std::clamp(int((note - lowNote) / std::max(4.0, highNote - lowNote) * ROWS), 0, ROWS - 1); // (row 0 the top: the high ones)
    ++heard; ++today;
    last = *l;
    lastId = l->id; lastAt = t; lastWeight = l->weight;
    if (forced >= 0) { l->row = forced / COLS; l->due = holeDue(forced % COLS, t); forced = -1; }
    else l->due = l->posted + hole * holesFor(double(l->weight), p[1]);
    if (l->due < t + 0.1) l->due = std::ceil(t + 0.1);
    // ---- LOST: a good heavy one, once there have been a few (never the bell: somebody rang it to hear it come back)
    if (pend == LOST || (lostState == 0 && !l->bell && heard > 4 && l->weight >= 0.5f && may(p, LOST) > 0 && t - foundAt > 32)) {
        if (pend == LOST) pend = NONE;
        lostState = 1; lostAt = l->posted; lostBar = int(std::floor(l->posted / 16)) + 1;
        lostFrom = l->from; kept = 0; keptMost = int64_t(keep.size()); lostGain = 1; lostDue = 1e18;
        *l = Letter {};
        return;
    }
    // ---- RETURN: the hole is taken
    bool taken = false;
    for (const Letter& o : letters) if (o.id != 0 && o.id != l->id && o.row == l->row && !o.back && std::fabs(o.due - l->due) < 0.5) taken = true;
    if (pend == RETURN) { pend = NONE; turn(*l, t); start(RETURN, t, 6); }
    else if (taken && !l->bell && l->due - t > 1.5 && allow(RETURN, false, p, t)) { turn(*l, t); start(RETURN, t, 6); }
    if (pend == SAW) { pend = NONE; l->sawn = true; start(SAW, t, 10); }
    soonest();
}

// the last note again, in a hole somebody chose
void PostOffice::copy(double due, int row) {
    if (last.id == 0 || !still(last)) return;
    Letter* l = room();
    *l = last;
    l->id = ++number; l->due = due; l->row = row; l->posted = now;
    soonest();
}

void PostOffice::close(double t) {
    Letter* order[LETTERS];
    int n = 0;
    for (Letter& l : letters) if (l.id != 0 && l.id != weighing) order[n++] = &l;
    if (n == 0) return;
    std::sort(order, order + n, [](const Letter* a, const Letter* b) { return a->due != b->due ? a->due < b->due : a->id < b->id; });
    const double at = std::ceil((t + 1) / 4) * 4; // (from the next beat)
    for (int k = 0; k < n; ++k) {
        order[k]->last = true;
        order[k]->back = order[k]->door = false;
        if (k < 16) order[k]->due = at + k; else order[k]->id = 0;
    }
    start(CLOSING, t, at - t + std::min(n, 16) + 4);
    soonest();
}

void PostOffice::find(double t) {
    lostState = 2;
    lostDue = std::ceil((t + 2) / 4) * 4;
    start(LOST, t, lostDue - t + 12);
    soonest();
}

// what the snail ate, delivered: the tops of its last meals, on eighths
void PostOffice::postSnail(double t) {
    start(SNAIL, t, 16);
    snailBack = t + 16;
    ate = 0;
    const double at = std::ceil((t + 2) / 4) * 4;
    for (int k = 0; k < nMeals; ++k) {
        Delivery* d = hands();
        if (!d || written - meals[k] >= size - int64_t(sr)) continue;
        *d = Delivery {};
        d->on = true; d->from = d->at = meals[k]; d->end = meals[k] + int64_t(0.3 * sr);
        d->due = at + 2 * k; d->most = int(0.3 * sr);
        d->age = -std::max(0, int((d->due - t) * sps));
        const float pan = k % 2 ? 0.6f : -0.6f;
        d->l = 1.8f * std::sqrt(0.5f * (1 - pan)); d->r = 1.8f * std::sqrt(0.5f * (1 + pan));
        d->hk = coef(1 / (2 * 3.14159265358979323846 * 2400), sr);
    }
    nMeals = 0;
    sRow = 3; sCol = 0;
}

void PostOffice::tick(const float* p, double t, const FxCtx& c, int i) {
    const int64_t s16 = int64_t(std::llround(t));
    // ---- SAW: a letter still being written after a beat
    if (weighing == 0) for (Letter& l : letters) if (l.id != 0 && l.to == 0 && !l.sawn && !l.back
        && t - l.began >= 4 && t - l.began < 5 && allow(SAW, false, p, t)) {
        l.sawn = true; start(SAW, t, 10);
        for (Delivery& d : out) if (d.on && d.from == l.from && !d.back) { d.sawn = true; d.most = std::min(d.most, int(8 * sps)); }
    }
    // ---- NEXTDOOR: three in one go, a sixteenth ahead
    int due = 0; Letter* light = nullptr;
    for (Letter& l : letters) if (l.id != 0 && l.id != weighing && !l.last && l.due > t + 0.5 && l.due < t + 1.5) {
        ++due;
        if (!l.back && !l.byPost && (!light || l.gain * l.peak < light->gain * light->peak)) light = &l;
    }
    if (pend == NEXTDOOR && !light) for (Letter& l : letters) if (l.id != 0 && l.id != weighing && !l.back && !l.byPost && l.due > t + 0.5 && (!light || l.due < light->due)) light = &l;
    if (light && (pend == NEXTDOOR || (due >= 3 && allow(NEXTDOOR, true, p, t)))) {
        pend = pend == NEXTDOOR ? int(NONE) : pend;
        light->door = true;
        start(NEXTDOOR, t, std::max(4.0, light->due - t + 3));
        const int to = std::lround(p[6]) > 0 ? int(std::lround(p[6])) - 1 : -1;
        if (to >= 0 && c.next && light->note >= 0) {
            const double steps = std::clamp(light->to > 0 ? double(light->to - light->from) / sps : 2.0, 0.5, 4.0);
            const float loudness = std::clamp(light->gain * (0.5f + 0.5f * light->weight), 0.1f, 1.f);
            c.next->add({ to, light->note, 20 + int(100 * loudness), double(i) + (light->due - t) * sps, steps * sps });
            light->id = 0;
            soonest();
        }
    }
    // ---- the snail: a hole an eighth towards whichever has longest to wait, and a bite each sixteenth it is there
    if (may(p, SNAIL) > 0 && !shut && t >= snailBack) {
        const auto far = [&](const Letter& l) { return std::abs((int(std::floor(l.due / hole)) & (COLS - 1)) - sCol) + std::abs(l.row - sRow); };
        Letter* best = nullptr;
        for (Letter& l : letters) if (l.id == wants && l.id != 0 && l.due - t > 1) best = &l;
        if (!best) { // (the longest wait there is, of those it can be at in time)
            double most = 0;
            for (Letter& l : letters) if (l.id != 0 && l.id != weighing) if (const double left = l.due - t - 2 * far(l); left > most) { most = left; best = &l; }
            wants = best ? best->id : 0;
        }
        if (best && s16 % 2 == 0) {
            const int col = int(std::floor(best->due / hole)) & (COLS - 1);
            if (col != sCol) sCol += col > sCol ? 1 : -1;
            else if (best->row != sRow) sRow += best->row > sRow ? 1 : -1;
        }
        for (Letter& l : letters) {
            if (l.id == 0 || l.id == weighing || l.row != sRow || (int(std::floor(l.due / hole)) & (COLS - 1)) != sCol) continue;
            l.eaten = std::min(1.f, l.eaten + (0.08f + 0.16f * u01(p[4])) * (1 + float(ate) / FULL_SNAIL));
            if (l.bitten) continue;
            l.bitten = true; ++ate;
            if (nMeals == 4) { for (int k = 0; k < 3; ++k) meals[k] = meals[k + 1]; nMeals = 3; }
            meals[nMeals++] = l.from;
        }
        if (ate >= FULL_SNAIL && s16 % 16 == 12 && t >= frithFree) postSnail(t);
    }
    // ---- quiet: the last collection, then the shutter
    int waiting = 0;
    for (const Letter& l : letters) if (l.id != 0 && !l.last) ++waiting;
    const double quiet = t - quietSince;
    if (!shut && quiet >= 16 && quiet < 17 && waiting >= 2 && allow(CLOSING, true, p, t)) close(t);
    if (!shut && today > 0 && quiet > 16 && waiting == 0 && t >= len.since + len.length) {
        bool any = lostState == 2;
        for (const Letter& l : letters) any = any || l.id != 0;
        for (const Delivery& d : out) any = any || d.on;
        if (!any) { shut = true; today = 0; }
    }
    // ---- LOST: found on a bar, a beat's warning, and not into silence
    if (lostState == 1 && may(p, LOST) > 0 && s16 % 16 == 12 && t - lostAt >= LOST_BARS * 16 - 5 && quiet < 64 && t >= frithFree) find(t);
    if (frith.what != NONE && t > frith.since + frith.length) frith = {};
    if (len.what != NONE && t > len.since + len.length) len = {};
}

void PostOffice::deliver(Letter& l, const float* p, double t) {
    Delivery* d = still(l) ? hands() : nullptr;
    const double steps = l.last ? 1.8 : 16;
    if (d) {
        *d = Delivery {};
        d->on = true; d->back = l.back; d->sawn = l.sawn && !l.back && !l.last; d->from = l.from; d->due = t;
        d->end = l.to > 0 ? l.to : 0;
        d->at = l.from;
        d->most = int(std::min(steps * sps, 4 * sr));
        if (l.back) { // (it set off early, to end when it was due. A short one waits, and still ends then)
            const int whole = int(l.span * sps), there = int(std::min<int64_t>(whole, (l.to > 0 ? l.to : written) - l.from));
            d->most = std::max(1, there);
            d->at = l.from + d->most - 1;
            d->age = there - whole;
        }
        if (d->sawn) d->most = int(8 * sps);
        float pan = ROW_PAN[ROWS - 1 - l.row];
        double hz = 15500 * s88m::exp2(-1.1 * double(u01(p[4])) * l.times - 5.5 * double(l.eaten));
        float g = l.gain * 1.1f;
        if (l.door) { pan = pan > 0 ? -0.9f : 0.9f; hz = std::min(hz, 700.0); g *= 1.3f; } // (through the wall)
        d->k = hz > 15000 ? 1.f : float(1 - s88m::exp(-2 * 3.14159265358979323846 * std::max(220.0, hz) / sr));
        d->l = g * std::sqrt(0.5f * (1 - pan)) * 1.41421356f;
        d->r = g * std::sqrt(0.5f * (1 + pan)) * 1.41421356f;
        if (l.times > 0 && p[3] > 0) { // (the stamp, as loud as what it is on; the grit leaves a peak where it was)
            d->thud = u01(p[3]) * 0.9f * std::min(0.6f, l.peak);
            d->grit = 1 + 2.5f * u01(p[3]);
            d->level = l.peak / level1(l.peak * d->grit);
            d->fall = 110;
        }
        d->dust = uint32_t(l.id) * 2654435761u | 1u;
    }
    // ---- posted again: lighter, so sooner
    const float gain = l.gain * 0.95f * u01(p[2]);
    const double w = std::clamp(double(l.weight) + dbOf(double(std::max(1e-6f, gain / l.gain))) / 32, 0.0, 1.0);
    const double at = l.back ? t + l.span : l.due, wait = at - t + hole * holesFor(w, p[1]);
    if (!l.last && !l.door && l.times + 1 < MOST_TIMES && gain * l.peak > 0.0035f && still(l, wait)) {
        l.id = ++number; l.gain = gain; l.weight = float(w); ++l.times; l.back = false; l.bitten = false;
        l.posted = at;
        l.due = t + wait;
        l.eaten *= 0.5f; // (it turns the page over)
    } else l.id = 0;
}

void PostOffice::say(double t) {
    Report& r = said;
    r.on = true; r.shut = shut; r.lost = lostState == 1; r.now = t; r.hole = hole;
    r.n = 0;
    for (const Letter& l : letters) if (l.id != 0 && l.id != weighing) {
        Report::Item& q = r.items[r.n++];
        q.id = l.id; q.due = l.due; q.row = int8_t(l.row); q.times = int8_t(l.times); q.weight = l.weight; q.eaten = l.eaten;
        q.flags = int8_t((l.back ? 1 : 0) | (l.sawn ? 2 : 0) | (l.door ? 4 : 0) | (l.bell ? 8 : 0));
    }
    r.snailRow = sRow; r.snailCol = sCol; r.ate = ate; r.snailSize = float(ate) / FULL_SNAIL; r.snailOut = t >= snailBack;
    r.frith = frith; r.len = len;
    r.weighed = lastId; r.weighedAt = lastAt; r.weight = lastWeight; r.rungAt = rungAt; r.bar = lostBar; r.quiet = t - quietSince;
}

void PostOffice::process(const float* p, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) {
    double inc = c.inc16 > 0 ? c.inc16 : c.bpm / 15 / sr, quick = 1;
    while (inc > 0 && COLS / inc > double(size) - 2 * sr) { inc *= 2; quick *= 2; } // (under 5 BPM the shortest round is longer than the tape: half of it, a quarter)
    sps = 1 / inc;
    // ---- the song's place. A jump (PLAY, a loop) takes the letters with it, put back on the grid
    const double at = c.pos16 * quick, before = hole;
    hole = holeSteps(p[0]);
    while (hole > 1 && hole * COLS * sps > double(size) - 2 * sr) hole /= 2; // (a round no longer than the tape: 4 BARS from 40 bpm)
    if (fresh) { fresh = false; lastTick = int64_t(std::floor(at + EPS)); quietSince = at; }
    else if (std::fabs(at - expect) > 0.05) {
        const double by = at - expect;
        for (Letter& l : letters) if (l.id != 0) { l.posted += by; l.began += by; if (l.id != weighing) l.due = std::max(std::ceil(at - EPS), std::round(l.due + by)); }
        for (Delivery& d : out) d.due += by;
        for (double* q : { &quietSince, &frithFree, &lenFree, &frith.since, &len.since, &snailBack, &lostAt, &foundAt, &lastAt, &rungAt }) *q += by;
        if (lostState == 2) lostDue = std::max(std::ceil(at - EPS), std::round(lostDue + by));
        lastTick = int64_t(std::ceil(at - EPS)) - 1; // (one that begins on this sample is still to come)
        soonest();
    }
    if (std::fabs(before - hole) > 0.5) { // (ROUND moved: each letter keeps its hole's count)
        for (Letter& l : letters) if (l.id != 0 && l.id != weighing) l.due = std::max(std::ceil(at + 0.01), std::round(at + (l.due - at) * hole / before));
        soonest();
    }
    now = at;
    // ---- what a hand asked for
    if (bellAsk || (askPut >= 0 && (last.id == 0 || !still(last, holeDue(askPut % COLS, at) - at)))) {
        const int rootKey = 84 + ((c.keyPc % 12) + 12) % 12 - (c.keyPc > 6 ? 12 : 0);
        const double root = 440 * s88m::exp2(((c.tune ? double(c.tune[rootKey]) : double(rootKey)) - 69) / 12.0);
        const double part[3] = { 1, 2.76, 5.4 }, amp[3] = { 0.26, 0.13, 0.07 }, secs[3] = { 0.5, 0.2, 0.08 };
        for (int k = 0; k < 3; ++k) { bellPh[k] = 0; bellInc[k] = float(std::min(root * part[k] / sr, 0.45)); bellAmp[k] = float(amp[k]); bellK[k] = float(s88m::exp(-1 / (secs[k] * sr))); }
        rungAt = at; bellAsk = 0;
        if (askPut >= 0) { forced = askPut; askPut = -1; }
        // (the letter is begun by hand: a bell in a loud room is still posted)
        if (weighing != 0) weigh(p, at);
        bellNote = true; begin(at + 0.005 * sr / sps, c, 0); bellNote = false;
        since = 0;
        for (Letter& l : letters) if (l.id == weighing) l.from = written;
        quietSince = at; quietFor = 0;
    }
    if (askPut >= 0) { copy(holeDue(askPut % COLS, at), askPut / COLS); askPut = -1; }
    if (askMove[0] >= 0) {
        Letter* from = nullptr;
        for (Letter& l : letters) if (l.id != 0 && l.id != weighing && l.row == askMove[0] / COLS && (int(std::floor(l.due / hole)) & (COLS - 1)) == askMove[0] % COLS && (!from || l.due < from->due)) from = &l;
        if (from && still(*from, holeDue(askMove[1] % COLS, at) - at)) { from->row = askMove[1] / COLS; from->due = holeDue(askMove[1] % COLS, at); from->back = false; soonest(); }
        askMove[0] = askMove[1] = -1;
    }
    if (askDo != NONE) {
        const int id = askDo; askDo = NONE;
        Letter* l = newest();
        if (id == SAW && l) { l->sawn = true; start(SAW, at, 10); }
        else if (id == RETURN && l && !l->back && l->due - at > 1.5) {
            turn(*l, at); start(RETURN, at, 6); soonest();
        }
        else if (id == CLOSING) close(at);
        else if (id == SNAIL) { if (at >= snailBack) postSnail(at); }
        else if (id == LOST && lostState == 1 && kept >= keptMost / 4) find(at);
        else pend = id;
    }
    const float edge = float(1 / (0.003 * sr));
    const int tail = int(0.012 * sr), dusty = int(0.004 * sr);
    const float second = float(1 / sr);
    const double eighth = inc / 2;
    int64_t head = written % size; // (where on the tape `written` is: a letter's place is counted back from it)
    for (int i = 0; i < n; ++i) {
        const double t = at + inc * i;
        now = t;
        // ---- the bell, then what comes in, onto the tape
        float bell = 0;
        if (bellAmp[0] > 1e-5f) for (int k = 0; k < 3; ++k) {
            bell += bellAmp[k] * float(s88m::sin(6.283185307f * bellPh[k]));
            bellPh[k] += bellInc[k]; if (bellPh[k] >= 1) bellPh[k] -= 1;
            bellAmp[k] *= bellK[k];
        }
        float x = 0.5f * (xl[i] + xr[i]) + bell;
        if (!std::isfinite(x)) x = 0; // (one bad number would deafen the ear until a reset)
        xl[i] += bell; xr[i] += bell;
        tape[size_t(head)] = to16(x);
        ++written; if (++head == size) head = 0;
        // ---- the ear: a quick level against a slow one, of the whole and of what is new in it
        const float a = std::fabs(x), h = std::fabs(x - kH * was) * gH;
        was = x;
        fast += (a - fast) * (a > fast ? kF : kR);
        slow += (a - slow) * (a > slow ? kS : kSr);
        hiFast += (h - hiFast) * (h > hiFast ? kF : kR);
        hiSlow += (h - hiSlow) * (h > hiSlow ? kS : kSr);
        if (since < (1 << 28)) ++since;
        if (fast > FLOOR) { quietSince = t; quietFor = 0; } else if (quietFor < (1 << 28)) ++quietFor;
        if (weighing != 0) { open = std::max(open, a); if (--weighIn <= 0) weigh(p, t); }
        else if (since > int(0.06 * sr) && fast > FLOOR * 1.6f && (fast > 2.1f * slow + FLOOR || hiFast > 2.6f * hiSlow + FLOOR)) { since = 0; begin(t, c, i); }
        else if (open > 0 && since > int(0.08 * sr) && fast < std::max(FLOOR * 0.6f, open * 0.012f)) { // (it has died away: its end)
            ends(written);
            open = 0;
        }
        if (lostState >= 1 && kept < keptMost && lostFrom + kept < written) { keep[size_t(kept)] = tape[size_t((lostFrom + kept) % size)]; ++kept; }
        // ---- the song's sixteenths, and what is due
        if (const int64_t q = int64_t(std::floor(t + EPS)); q != lastTick) { lastTick = q; tick(p, double(q), c, i); }
        if (t + EPS >= next) {
            for (Letter& l : letters) if (l.id != 0 && l.id != weighing && l.due <= t + EPS) deliver(l, p, l.due);
            if (lostState == 2 && lostDue <= t + EPS) {
                if (Delivery* d = hands()) {
                    *d = Delivery {};
                    d->on = d->kept = true; d->end = kept; d->most = int(kept); d->due = t;
                    d->l = d->r = 0.95f;
                    d->k = float(1 - s88m::exp(-2 * 3.14159265358979323846 * 3200 / sr));
                }
                lostState = 0; foundAt = t; lostDue = 1e18;
            }
            soonest();
        }
        // ---- the deliveries
        float l = 0, r = 0;
        if (busy) { busy = false; for (Delivery& d : out) {
            if (!d.on) continue;
            busy = true;
            if (d.age < 0) { ++d.age; continue; } // (a scrap that has not set off)
            const int64_t last_ = d.end > 0 ? d.end : written;
            if (!d.fade && ((!d.back && d.at + tail >= last_ && d.end > 0) || d.age + tail >= d.most)) d.fade = tail;
            float v = 0;
            if (d.kept) v = d.at < kept ? from16(keep[size_t(d.at)]) : 0.f;
            else if (d.at >= 0 && d.at < last_ && written - d.at < size) { const int64_t q = head - (written - d.at); v = from16(tape[size_t(q < 0 ? q + size : q)]); }
            d.at += d.back ? -1 : 1;
            float e = d.back ? std::min(1.f, float(d.age) / float(std::max(1, d.most)) * 1.6f) : std::min(1.f, float(d.age + 1) * edge);
            if (d.fade > 0) { e *= float(d.fade) / float(tail); if (--d.fade == 0) d.on = false; }
            if (d.sawn) { // (four pieces, on eighths, with daylight between)
                const double q = double(d.age) * eighth;
                d.saw += ((q - double(int(q)) < 0.6 ? 1.f : 0.f) - d.saw) * kL * 3;
                e *= d.saw;
            }
            ++d.age;
            if (d.hk > 0) { d.hp += (v - d.hp) * d.hk; v -= d.hp; }
            if (d.k < 1) { d.lp[0] += (v - d.lp[0]) * d.k; d.lp[1] += (d.lp[0] - d.lp[1]) * d.k; v = d.lp[1]; }
            if (d.grit > 1) v = level1(v * d.grit) * d.level;
            v *= e;
            if (d.thud > 1e-4f) { // (the stamp)
                d.thudPh += (62 + d.fall) * second;
                d.fall -= d.fall * kT;
                if (d.thudPh >= 1) d.thudPh -= 1;
                float s = wave(d.thudPh);
                if (d.age < dusty) { d.dust = d.dust * 1664525u + 1013904223u; s += 0.5f * float(int32_t(d.dust)) / 2147483648.f; }
                v += s * d.thud;
                d.thud *= 1 - kR * 1.4f;
            }
            l += v * d.l; r += v * d.r;
        } }
        yl[i] = grain::bound(l) + bell; yr[i] = grain::bound(r) + bell;
    }
    expect = at + inc * n;
    say(expect);
}

std::unique_ptr<fxl::Fx> fxl::makePost() { return std::unique_ptr<Fx>(new PostOffice()); }

} // namespace s88
