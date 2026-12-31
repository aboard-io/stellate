// THE SINGER's plan (SingerPlan.h). tools/sing/plan/plan.py and pitch.py are its other half: a change to one is a
// change to both, and tests/s88singer.cpp holds this to the plans in tools/sing/phrases.
#include "SingerPlan.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace singer {
namespace {
constexpr double SHARE = 0.45;      // a vowel keeps this much of its note while its consonants can still be squeezed
constexpr double VOWEL = 0.045;     // s: and never less than this
constexpr double STOP = 0.040;      // s: the silence between two of the same vowel
constexpr double FADED = 0.35;      // s: an edge further off than this is not heard of (tools/sing/learned/sheet.py)
constexpr double DIPS = 6, DIPPED = 0.055; // dB, and s either side: how a plain singer marks a step inside a vowel
constexpr double PI = 3.14159265358979323846;

const char* const NAMES[SOUNDS] = {
    "PAU", "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW",
    "P", "T", "K", "B", "D", "G", "CH", "JH", "F", "TH", "S", "SH", "V", "DH", "Z", "ZH", "HH",
    "M", "N", "NG", "L", "R", "W", "Y" };

double takes(double a, double b) { return 0.025 + 0.030 * std::min(1.0, std::fabs(b - a) / 12); }
double clip(double x) { return std::min(1.0, std::max(0.0, x)); }
} // namespace

const char* nameOf(int sound) { return sound >= 0 && sound < SOUNDS ? NAMES[sound] : "PAU"; }
int soundOfName(const char* n) {
    if (!n || !n[0] || std::strcmp(n, "_") == 0 || std::strcmp(n, "SIL") == 0) return PAU;
    for (int i = 0; i < SOUNDS; ++i) if (std::strcmp(n, NAMES[i]) == 0) return i;
    if (std::strcmp(n, "DX") == 0) return D;
    if (std::strcmp(n, "RR") == 0) return R;
    if (std::strcmp(n, "E") == 0) return EH;
    if (std::strcmp(n, "O") == 0) return AO;
    if (std::strcmp(n, "AX") == 0) return AH;
    if (std::strcmp(n, "H") == 0) return HH;
    if (std::strcmp(n, "J") == 0) return JH;
    if (std::strcmp(n, "OH") == 0) return OW;
    return -1;
}
int soundOf(int ph) { return ph == PH_SIL ? PAU : soundOfName(phoneName(ph)); }

bool syllableOf(const std::vector<SungEvent>& events, Syllable& out) {
    out.nOnset = out.nCore = out.nCoda = 0;
    Said all[3 * Syllable::MOST];
    int n = 0, from = -1, to = -1;
    bool doubled = false;                   // (a small tsu: the sound after it is held)
    for (const SungEvent& e : events) {
        if (e.ph == PH_Q) { doubled = true; continue; }
        const int s = e.ph == PH_SIL ? -1 : soundOf(e.ph);
        if (s < 0 || n == 3 * Syllable::MOST) continue;
        const Part part = e.flags & PF_ONSET ? ONSET : e.flags & PF_CODA ? CODA : NUCLEUS;
        if (part == NUCLEUS) { if (from < 0) from = n; to = n; }
        all[n++] = { uint8_t(s), uint8_t(e.stress > 0), part, doubled || (e.flags & PF_LONG) != 0 };
        doubled = false;
    }
    const auto take = [](auto& a, int& k, Said s) { if (k < int(a.size())) a[size_t(k++)] = s; };
    for (int i = 0; i < n; ++i) {
        if (from < 0 || i > to) take(out.coda, out.nCoda, all[i]);
        else if (i < from) take(out.onset, out.nOnset, all[i]);
        else take(out.core, out.nCore, all[i]);
    }
    if (to - from >= Syllable::MOST) out.core.back() = all[to]; // (too long a word: it still ends on its last vowel)
    return from >= 0;
}

float chanceOf(uint32_t seed, uint32_t what, uint32_t when) {
    uint32_t h = seed ^ (when * 0x9E3779B1u) ^ (what * 0x85EBCA77u);
    const auto next = [&h] { h ^= h >> 15; h *= 0x2C1B3C6Du; h ^= h >> 12; h *= 0x297A2D39u; h ^= h >> 15; return (double(h) + 0.5) / 4294967296.0; };
    const double a = next(), b = next();
    return float(std::sqrt(-2 * s88m::log(a)) * s88m::cos(2 * PI * b));
}

void Planner::reset() {
    count = 0; active = started = false; begun = 0; now = 0; nMoves = nWaves = 0; free = 0; changed = NEVER; lineNo = 0;
    resting = calm = ending = false;
    over = coreEnds = stops = slip = phraseFrom = 0; phrasedFrom = NEVER;
    sung = nScoops = nDrops = nDips = nEndings = nIntakes = 0;
    lean.clear(); loud.clear();
}

// ====================================================================== the consonants
void Planner::add(Run& r, Said s, int part, double more) const {
    if (r.n >= int(std::size(r.said))) return;
    const Habits::Length& l = habits->length[s.sound][part == CODA ? 1 : 0];
    s.part = uint8_t(part);
    r.said[r.n] = s;
    double full = l.full * more, least = l.least;
    if (seed != 0 && !calm) {
        const double chance = double(chanceOf(seed, uint32_t(r.n * 2 + (part == CODA)), uint32_t(lineNo)));
        full = std::max(least, full * (1 + double(habits->differs) * std::max(-3.5, std::min(3.5, chance))));
    }
    if (s.slow) { full *= 1.6; least *= 1.3; }
    if (stretch < 1) full = least + stretch * (full - least);
    else if (stretch > 1) full *= stretch;
    r.full[r.n] = full;
    r.least[r.n++] = least;
}
// A note may say how long before its beat it begins: its first consonants take that, or the least they can
void Planner::aim(Run& r, double lead) {
    if (lead < 0 || r.n == 0) return;
    double full = 0, least = 0;
    for (int i = 0; i < r.n; ++i) { full += r.full[i]; least += r.least[i]; }
    const double want = std::max(lead, least), w = full > least ? (want - least) / (full - least) : 0;
    for (int i = 0; i < r.n; ++i) r.full[i] = want > full ? r.full[i] * want / full : r.least[i] + w * (r.full[i] - r.least[i]);
}
double Planner::opening(const Syllable& s, double pause) const {
    Run onset;
    double longs[2 * Syllable::MOST], all = 0;
    for (int i = 0; i < s.nOnset; ++i) add(onset, s.onset[size_t(i)], ONSET);
    aim(onset, s.lead);
    fit(onset, std::max(pause - 0.02, 0.5 * pause), longs);
    for (int i = 0; i < onset.n; ++i) all += longs[i];
    return all;
}
double Planner::least(const Syllable& s) const {
    double all = 0;
    for (int i = 0; i < s.nOnset; ++i) all += habits->length[s.onset[size_t(i)].sound][0].least * (s.onset[size_t(i)].slow ? 1.3 : 1);
    return all;
}
// The run's lengths, squeezed alike into `room`
void Planner::fit(const Run& r, double room, double* out) {
    double full = 0, least = 0;
    for (int i = 0; i < r.n; ++i) { full += r.full[i]; least += r.least[i]; }
    const double w = full <= room ? 1 : least <= room ? (room - least) / (full - least) : 0;
    for (int i = 0; i < r.n; ++i)
        out[i] = full <= room ? r.full[i] : least <= room ? r.least[i] + w * (r.full[i] - r.least[i]) : r.least[i] * room / least;
}
void Planner::between(const Syllable& a, const Syllable* b, Run& coda, Run& onset) const {
    // one closing of the mouth serves both: "that time", "bus stop"
    const bool shared = b && a.nCoda && b->nOnset && a.coda[size_t(a.nCoda - 1)].sound == b->onset[0].sound;
    for (int i = 0; i < a.nCoda - (shared ? 1 : 0); ++i) {
        const Habits::Length* l = habits->length[a.coda[size_t(i)].sound];
        const bool ends = b == nullptr && i == a.nCoda - 1;
        add(coda, a.coda[size_t(i)], CODA, ends ? std::max(1.0, double(l[Habits::LAST].full) / double(l[1].full)) : 1);
    }
    if (b == nullptr) return;
    for (int i = 0; i < b->nOnset; ++i) add(onset, b->onset[size_t(i)], ONSET, shared && i == 0 ? 1.3 : 1);
    aim(onset, b->lead);
    if (a.nCoda == 0 && b->nOnset == 0 && a.core[size_t(a.nCore - 1)].sound == b->core[0].sound) {
        onset.said[0] = { PAU, 0, NONE };
        onset.full[0] = onset.least[0] = STOP;
        onset.n = 1;
    }
}

void Planner::put(Said s, double end, int note, float level) {
    Phone& p = at(count++);
    p = Phone();
    p.sound = s.sound; p.stress = s.stress; p.part = s.part;
    p.t0 = now; p.t1 = end;
    p.level = level; p.note = s.sound == PAU && s.part == NONE && note < 0 ? -1 : note;
    now = end;
    if (count > 1) work(count - 2);
}

// The vowels of a syllable, end to end. Two in one note share it, the stressed one twice as much
void Planner::vowels(double start, double end) {
    if (begun > 0) { // (begun before its end was known: only the last one's end is still to choose)
        Phone& p = at(count - 1);
        changed = std::min(changed, std::min(p.t1, end) - FADED);
        p.t1 = end;
        now = end;
        begun = 0;
        return;
    }
    double to[Syllable::MOST];
    shares(end - start, to);
    for (int i = 0; i < line.nCore; ++i) put(line.core[size_t(i)], i == line.nCore - 1 ? end : start + to[i], line.note, line.level);
}
// Where each of them ends, counted from the first one's start
void Planner::shares(double whole, double* to) const {
    double solid = 0, weight = 0, t = 0;
    for (int i = 0; i < line.nCore; ++i) {
        const Said& s = line.core[size_t(i)];
        if (s.part == NUCLEUS) weight += (s.stress ? 2 : 1) * (s.slow ? 1.6 : 1);
        else solid += habits->length[s.sound][0].least;
    }
    const double left = std::max(whole - solid, 0.5 * whole);
    const double squeeze = solid > 0 ? std::min(1.0, (whole - left) / solid) : 1;
    for (int i = 0; i < line.nCore; ++i) {
        const Said& s = line.core[size_t(i)];
        const double w = s.part == NUCLEUS ? (s.stress ? 2 : 1) * (s.slow ? 1.6 : 1) : 0;
        t += (s.part == NUCLEUS ? 0 : habits->length[s.sound][0].least) * squeeze + left * w / weight;
        to[i] = t;
    }
}

// ====================================================================== a song's notes
void Planner::begin(const Syllable& s) {
    line = s;
    active = true;
    begun = 0;
    ++lineNo;
    slip = 0;
    if (!s.read.on()) { wave(s.start, s.end); return; }
    if (phrasedFrom >= NEVER) { phrasedFrom = -1; phraseFrom = s.start; }
    lean.open(); loud.open();
    shake(s.start, NEVER, s.read);
    const double held = heldTo();
    shape(held, held + 0.05, false, line.nCoda);
}

void Planner::push(const Syllable& given) {
    Syllable s = given;
    chord = s.under;
    calm = s.read.on();
    if (count == 0 && !active) {
        Run onset;
        double longs[2 * Syllable::MOST], all = 0, least = 0;
        for (int i = 0; i < s.nOnset; ++i) { add(onset, s.onset[size_t(i)], ONSET); least += onset.least[i]; }
        aim(onset, s.lead);
        // (a line that starts with the song has no time before it: quick consonants, and then a late vowel)
        fit(onset, std::max(least, s.start - 0.01), longs);
        if (calm) wants(onset, longs, 0, onset.n, s, true);
        for (int i = 0; i < onset.n; ++i) all += longs[i];
        Syllable first = s;
        first.start = std::max(s.start, 0.01 + all);
        first.end = std::max(s.end, first.start + 0.05);
        put({ PAU, 0, NONE }, first.start - all, -1, s.level);
        if (calm) {
            const double opens = now;
            putRun(onset, longs, 0, onset.n, 1, s, true);
            loud.put(0, s.read.loud); lean.put(0, 0);
            reach(first, opens);
        } else for (int i = 0; i < onset.n; ++i) put(onset.said[i], now + longs[i], s.note, s.level);
        now = first.start;
        mark(0, s.midi, 'a');
        begin(first);
        return;
    }
    if (s.read.on() && active && line.read.on()) { join(&s); return; }
    if (active && s.beat() - line.end > GAP) rest();
    if (!active) { if (s.read.on() && resting) openPhrased(s); else open(s); return; }
    settle(&s);
    mark(s.start, s.midi, 'b');
    begin(s);
}

// The consonants at the end of what is being sung and, straight after, the next one's: how long each is, and where the
// vowel ends, as it is written
Planner::Closing Planner::closings(const Syllable* after) const {
    Closing c;
    Run onset;
    between(line, after, c.both, onset);
    c.closing = c.both.n;
    for (int i = 0; i < onset.n && c.both.n < int(std::size(c.both.said)); ++i) {
        c.both.said[c.both.n] = onset.said[i];
        c.both.full[c.both.n] = onset.full[i];
        c.both.least[c.both.n++] = onset.least[i];
    }
    const double until = after ? after->beat() : line.end, whole = until - line.beat();
    int nuclei = 0;
    for (int i = 0; i < line.nCore; ++i) nuclei += line.core[size_t(i)].part == NUCLEUS;
    const double least = VOWEL * nuclei;
    double mouth = 0, all = 0;
    for (int i = 0; i < c.both.n; ++i) mouth += c.both.least[i];
    const double room = std::max(whole - std::max(SHARE * whole, least), std::min(mouth, whole - least));
    fit(c.both, std::max(room, 0.3 * whole), c.longs);
    for (int i = 0; i < c.both.n; ++i) all += c.longs[i];
    c.coreEnd = until - all;
    return c;
}
void Planner::settle(const Syllable* after) {
    const Closing c = closings(after);
    vowels(line.start, c.coreEnd + line.late);
    trimWaves(c.coreEnd + line.late);
    for (int i = 0; i < c.both.n; ++i) {
        const Syllable& whose = i < c.closing || after == nullptr ? line : *after;
        put(c.both.said[i], now + c.longs[i], c.both.said[i].sound == PAU ? -1 : whose.note, whose.level);
    }
    now = after ? after->start : line.end + line.late;
}

void Planner::rest() {
    if (!active) return;
    calm = line.read.on();
    if (calm) { join(nullptr); return; }
    resting = false;
    settle(nullptr);
    active = false;
    put({ PAU, 0, NONE }, NEVER, -1, line.level);
    now = line.end;
}
void Planner::finish() {
    if (active) rest();
    if (count > 0) at(count - 1).t1 = now + TAIL;
}

// The first consonants after a rest
void Planner::open(const Syllable& s) {
    Run onset;
    double longs[2 * Syllable::MOST], all = 0;
    for (int i = 0; i < s.nOnset; ++i) add(onset, s.onset[size_t(i)], ONSET);
    aim(onset, s.lead);
    const double pause = s.start - now;
    fit(onset, std::max(pause - 0.02, 0.5 * pause), longs);
    for (int i = 0; i < onset.n; ++i) all += longs[i];
    const double middle = (now + s.start - all) / 2;
    Phone& p = at(count - 1);
    p.t1 = now = s.start - all;
    changed = std::min(changed, now - FADED);
    for (int i = 0; i < onset.n; ++i) put(onset.said[i], now + longs[i], s.note, s.level);
    now = s.start;
    mark(middle, s.midi, 'a');
    begin(s);
}

void Planner::carry(double start, double end, float midi, const Syllable* more) {
    line.end = end;
    if (more) chord = more->under;
    if (more) for (int i = 0; i < more->nCoda && line.nCoda < Syllable::EDGE; ++i) line.coda[size_t(line.nCoda++)] = more->coda[size_t(i)];
    if (line.read.on()) {
        start += slip;
        const Reading r = more && more->read.on() ? more->read : line.read;
        // the next pattern goes on with this vowel, and was read as if it began there: it is held for as long again
        if (more && r.begins()) line.read.held = start - line.start + r.held;
        if (nWaves > 0) waves[size_t(nWaves - 1)].end = start;
        if (!stays(midi) && plain()) {
            straight(start, 0, midi, more && more->slides);
            dips[size_t(nDips++ % FEW)] = { start, DIPS };
        } else if (!stays(midi)) {
            Chance c = chanceFor(r.song, K_WAY, r.note);
            const double lasts = habits->join * wayTakes(styleOf(r.style), midi - latest, c, r.strength);
            go(start - lasts / 2, start + lasts / 2, midi);
        }
        line.read.goesOn = r.goesOn;
        shake(start, NEVER, r);
    }
    if (line.read.on()) { const double held = heldTo(); shape(held, held + 0.05, false, line.nCoda); return; }
    mark(start, midi, 'm');
    wave(start, end);
}

void Planner::provide(double until) {
    if (!active || line.start > until) return;
    double end = NEVER;
    if (line.end < NEVER) {
        end = line.end;
        Run coda, none;
        between(line, nullptr, coda, none);
        for (int i = 0; i < coda.n; ++i) end -= coda.full[i];
        end = line.read.on() ? heldTo() : std::max(end, line.start + 0.5 * (line.end - line.start));
    }
    if (begun > 0) { // (a "-" came after the vowel had begun: it lasts longer than was thought)
        Phone& p = at(count - 1);
        if (end < NEVER && p.t1 < end - 1e-6) { changed = std::min(changed, p.t1 - FADED); p.t1 = now = end; }
        return;
    }
    const int was = count;
    if (end < NEVER) vowels(line.start, end);
    else for (int i = 0; i < line.nCore; ++i) { // (a key held: she does not know for how long)
        const Said& s = line.core[size_t(i)];
        const double lasts = s.part != NUCLEUS ? habits->length[s.sound][0].least : s.stress ? 0.2 : 0.13;
        put(s, i == line.nCore - 1 ? NEVER : now + lasts, line.note, line.level);
    }
    begun = count - was;
}

// ====================================================================== phrased
// Here and in SingerPhrase.cpp is what tools/sing/phrasing/phrase.py does, with its names: lengths, rebuild, bend,
// begins, moves, pulls, shake, lets_go, swell, air and intake. A syllable's curves are drawn when it begins, by how
// long it is written to be, and once more when its end is known.
namespace {
constexpr double FULL = 0.12;       // s: about how much of a note its consonants take
constexpr double SPARED = 0.35;    // of a vowel's length: what it keeps before a breath
constexpr double SLIDES = 0.28;     // s: a plain singer's written slide, at the most
double smooth(double w) { return (1 - s88m::cos(PI * clip(w))) / 2; }
double nearest(double t) { return std::nearbyint(t / HOP); }
double along(double x, const double* at, const double* v, int n) {
    if (x <= at[0]) return v[0];
    for (int i = 1; i < n; ++i) if (x <= at[i]) return v[i - 1] + (v[i] - v[i - 1]) * (x - at[i - 1]) / (at[i] - at[i - 1]);
    return v[n - 1];
}
// The mean of what f says about frame t, the middle counted most, `far` frames either way
template <class F> double meanOf(int far, double t, F f) {
    double sum = 0;
    for (int k = -far + 1; k < far; ++k) sum += (1 + s88m::cos(PI * k / far)) / 2 * f(t + k * HOP);
    return sum / far;
}
} // namespace

void Planner::wants(Run& r, double* longs, int from, int to, const Syllable& s, bool first) const {
    const Reading& q = s.read;
    Chance c = chanceFor(q.song, first ? K_ONSET : K_CODA, q.note);
    for (int i = from; i < to; ++i) if (r.said[i].sound != PAU) longs[i] = bySound(longs[i], r.said[i].sound, first, q.leans, q.leads, q.lasts, q.style, double(q.strength), c);
}
void Planner::putRun(const Run& r, const double* longs, int from, int to, double scale, const Syllable& s, bool first) {
    const Reading& q = s.read;
    Chance c = chanceFor(q.song, K_PULL, 2 * q.note + !first);
    for (int i = from; i < to; ++i) {
        const int sound = r.said[i].sound;
        put(r.said[i], now + longs[i] * scale, sound == PAU ? -1 : s.note, s.level);
        if (sound == PAU) continue;
        const Consonant& x = consonant(sound);
        Phone& p = at(count - 1);
        if (x.pulls != 0 && !plain()) p.pulls = float(x.pulls * double(q.strength) * std::max(0.3, 1 + 0.5 * c.normal()));
        const double lifts = x.hums > 0 && first && sung > 0 ? -x.hums : q.style == PATTER ? 0.5 * x.bites : 0;
        p.lifts = float(lifts * double(q.strength));
    }
}
// Where the vowel that is sung ends, as far as is known
double Planner::heldTo() const {
    if (line.end >= NEVER) return NEVER;
    if (line.read.goesOn) return line.start + std::max(0.03, line.read.held);
    const double lasts = line.end - line.beat();
    return line.start + std::max(0.03, std::max(0.55 * lasts, lasts - FULL) - line.read.breath);
}

// The end of what is sung, and the beginning of what comes after it, if anything does
void Planner::join(Syllable* after) {
    const Reading& q = line.read;
    const double pause = after ? after->beat() - line.end : 0;
    const bool apart = pause > GAP;
    Closing c = closings(apart ? nullptr : after);
    bool rest = false;
    if (apart) {
        Run onset;
        double longs[2 * Syllable::MOST], all = 0;
        for (int i = 0; i < after->nOnset; ++i) add(onset, after->onset[size_t(i)], ONSET);
        aim(onset, after->lead);
        fit(onset, std::max(pause - 0.02, 0.5 * pause), longs);
        for (int i = 0; i < onset.n; ++i) all += longs[i];
        rest = q.rests || pause - all >= 0.15;
        const auto take = [&](Said s, double lasts) { if (c.both.n < int(std::size(c.both.said))) { c.both.said[c.both.n] = s; c.longs[c.both.n++] = lasts; } };
        if (!rest) take({ PAU, 0, NONE }, pause - all);
        for (int i = 0; i < onset.n; ++i) take(onset.said[i], longs[i]);
    }
    wants(c.both, c.longs, 0, c.closing, line, false);
    if (after) wants(c.both, c.longs, c.closing, c.both.n, *after, true);
    double closing = 0, coming = 0;
    for (int i = 0; i < c.both.n; ++i) (i < c.closing ? closing : coming) += c.longs[i];
    const double breath = after && !rest ? q.breath : 0, late = line.late - slip;
    const bool silent = rest || breath > 0;
    double opening = coming, end = line.end + late;
    if (rest) {
        end = std::min(end, after->start - opening - 0.12);
        if (end < line.start + 0.05) { end = after->start - opening * 0.6 - 0.05; opening *= 0.6; }
    } else if (after) end = after->start - opening - breath;
    // the vowel keeps most of what the plan gave it
    const double old = c.coreEnd - line.beat();
    const double least = std::min(old, std::max(VOWEL * line.nCore, (q.breath > 0 ? SPARED : 0.62) * old));
    double room = end - closing - line.start, squeeze = 1;
    if (room < least) {
        squeeze = std::max(0.35, 1 - (least - room) / std::max(closing + (after && !silent ? opening : 0), 1e-6));
        if (after && !silent) end = after->start - opening * squeeze;
        room = std::max(end - closing * squeeze - line.start, 0.03 * line.nCore);
    }
    if (begun > 0) vowels(line.start, line.start + room);
    else {
        double to[Syllable::MOST];
        shares(old, to);
        const double from = line.start;
        for (int i = 0; i < line.nCore; ++i) put(line.core[size_t(i)], from + (i == line.nCore - 1 ? room : room * to[i] / old), line.note, line.level);
    }
    coreEnds = now;
    putRun(c.both, c.longs, 0, c.closing, squeeze, line, false);
    stops = now;
    shape(coreEnds, stops, true, c.closing);
    ++sung;
    if (after == nullptr) {
        active = false; resting = true; over = line.end;
        put({ PAU, 0, NONE }, NEVER, -1, line.level);
        now = stops;
        return;
    }
    if (silent) put({ PAU, 0, NONE }, after->start - opening, -1, line.level);
    enter(*after, c.both, c.longs, c.closing, c.both.n, silent ? opening / std::max(coming, 1e-9) : squeeze, !silent);
}
void Planner::openPhrased(Syllable& s) {
    Run onset;
    double longs[2 * Syllable::MOST], all = 0;
    const double pause = s.beat() - over;
    for (int i = 0; i < s.nOnset; ++i) add(onset, s.onset[size_t(i)], ONSET);
    aim(onset, s.lead);
    fit(onset, std::max(pause - 0.02, 0.5 * pause), longs);
    wants(onset, longs, 0, onset.n, s, true);
    for (int i = 0; i < onset.n; ++i) all += longs[i];
    const double scale = all > 0 ? std::min(1.0, std::max(0.3, (s.start - stops - 0.05) / all)) : 1;
    Phone& p = at(count - 1);
    p.t1 = now = std::max(s.start - all * scale, stops + 0.01);
    changed = std::min(changed, now - FADED);
    enter(s, onset, longs, 0, onset.n, scale, false);
}
// A syllable begins: straight after another (joined), or after a silence that ends now
void Planner::enter(Syllable& s, const Run& r, const double* longs, int from, int to, double scale, bool joined) {
    const double opens = now;
    putRun(r, longs, from, to, scale, s, true);
    const double moved = now - s.start;
    s.start = now;
    s.late += moved;
    double first = opens;
    for (int i = from; i < to && r.said[i].sound == PAU; ++i) first += longs[i] * scale;
    if (!joined) {
        phraseFrom = s.start;
        if (opens - stops >= 0.16 && s.read.inhale > 0) {
            const double room = opens - stops - 0.05, lasts = std::min(s.read.inhale, 0.9 * room), waits = std::min(s.read.waits, room - lasts);
            intakes[size_t(nIntakes++ % FEW)] = { opens - waits - lasts, opens - waits, s.read.inhaleLoud };
        }
    }
    bend(s, joined, first);
    if (!joined) reach(s, first);
    active = true;
    begin(s);
    slip = moved;
}
// The way to its note. Singers are on it before its vowel: the way is made in the consonants
void Planner::bend(const Syllable& s, bool joined, double first) {
    if (stays(s.midi)) return;
    if (!joined) { go((stops + first) / 2, (stops + first) / 2, s.midi); return; }
    if (plain()) { straight(s.start, s.start - coreEnds, s.midi, s.slides); return; }
    static const double EARLY[] = { 0.0, 0.005, 0.03, 0.06, 0.08 };
    const double strength = double(s.read.strength), hidden = s.start - coreEnds;
    Chance c = chanceFor(s.read.song, K_WAY, s.read.note);
    const double lasts = habits->join * wayTakes(styleOf(s.read.style), double(s.midi) - double(latest), c, strength);
    double end = s.start;
    if (hidden > 0.02) end -= std::min(draw(c, EARLY), 0.7 * hidden) * strength;
    else end += 0.3 * lasts * strength;
    go(std::max(end - lasts, std::min(coreEnds, end) - 0.09), end, s.midi);
}
// A plain singer's way to a note whose vowel begins at `start`: one short move, inside the consonants if they are long
// enough, and half way there on the beat if there are none. A written slide leaves late and is slow, and is there on the
// beat: hold, move, hold
void Planner::straight(double start, double hidden, float midi, bool slides) {
    double lasts = takes(latest, midi);
    if (slides) {
        const double before = start - (nMoves > 0 ? std::max(free, phraseFrom) : phraseFrom);
        lasts = std::max(lasts, std::min(SLIDES, 0.5 * before));
    } else if (hidden > 0.02) lasts = std::min(lasts, std::max(hidden, 0.03));
    const double end = slides || hidden > 0.02 ? start : start + lasts / 2;
    go(end - lasts, end, midi);
}
// A note that starts a phrase, if it is leant on, is sometimes reached from under
void Planner::reach(const Syllable& s, double first) {
    const Style& h = styleOf(s.read.style);
    const double strength = double(s.read.strength);
    bool stress = false;
    for (int i = 0; i < s.nCore; ++i) stress = stress || s.core[size_t(i)].stress > 0;
    if (!stress || s.read.lasts < 0.3 || plain()) return;
    Chance c = chanceFor(s.read.song, K_SCOOP, s.read.note);
    if (c.even() >= h.scoops * strength) return;
    const double under = draw(c, h.scoopUnder, 0.1, 0.6) * (0.4 + 0.5 * strength), lasts = draw(c, h.scoopLasts, 0.4, 0.9);
    scoops[size_t(nScoops++ % FEW)] = { nearest(first) * HOP, s.start, lasts, under };
}
// Vibrato: on some notes and not on others, later on a longer one, quicker at the end, and gone before the note is
void Planner::shake(double start, double end, const Reading& r) {
    wave(start, end);
    if (vibrato.depth > 0 || plain()) return; // (a vibrato that is asked for is the one she has; he has no other)
    static const double LONG[] = { 0.2, 0.35, 0.6, 1.0, 1.6 };
    const Style& h = styleOf(r.style);
    const double strength = double(r.strength);
    Wave& w = waves[size_t(nWaves - 1)];
    w.hers = true;
    w.longOne = r.holds > 0.8;
    int k = -1;
    while (k < 4 && r.holds >= LONG[k + 1]) ++k;
    while (k > 0 && h.shakes[k] < 0) --k;
    const double share = k < 0 ? 0 : h.shakes[k];
    Chance c = chanceFor(r.song, K_SHAKE, r.note);
    const double u = c.even(), depth = draw(c, h.depth, 0.15, 0.85);
    w.rate = draw(c, h.rate, 0.3, 0.7) * habits->rate;
    // (of two long notes one after the other, one shakes early and one late)
    w.delay = std::min(habits->onset * draw(c, r.holds >= 1 ? h.begins : h.beginsShort, r.early ? 0.2 : 0.6, r.early ? 0.5 : 0.95), 0.45 * r.holds);
    w.stops = 0.3 * draw(c, h.stops, 0.2, 0.7);
    if (u > share * std::min(1.0, 0.35 + 0.9 * strength)) return;
    w.depth = depth * (0.25 + 0.75 * strength) * habits->depth;
    w.turn = c.even();
    w.much = draw(c, h.ripple) * std::min(1.0, depth / 0.4) * strength;
    // The measured ripple includes the harmonics moving across the formants.
    // Leave room for that on the cards with their own swell and effort curves.
    if (habits->swell > 0) w.much = 0.72 * s88m::tanh(w.much);
    if (habits->swell > 0 && w.longOne) {
        // On a sustained tone favour the register's width. A small draw and
        // a late start otherwise leave a long vowel almost straight.
        const double hold = clip((r.holds - 0.8) / 1.2);
        w.delay += 0.75 * hold * (0.14 * habits->onset - w.delay);
        w.depth += 0.65 * hold * (0.86 * habits->depth * strength - w.depth);
        w.rate *= 1 - 0.05 * hold;
    }
    w.skew = c.even() - 0.5;
}
// The syllable's own curves, of pitch and of level: every note has a shape, and they run into one another
void Planner::shape(double coreEnd, double stop, bool settled, int closing) {
    const Reading& q = line.read;
    const Style& h = styleOf(q.style);
    const double strength = double(q.strength), from = line.start, lasts = coreEnd - from;
    if (nWaves > 0) waves[size_t(nWaves - 1)].end = coreEnd;
    lean.again(); loud.again();
    Chance c = chanceFor(q.song, K_MOVES, q.note);
    const bool plain = this->plain();
    const double less = plain ? 0 : strength * (q.held < 0.5 ? 1.0 : q.held < 1 ? 0.6 : 0.35);
    const double under = draw(c, h.under, 0.12, 0.88) * less, rises = draw(c, h.rises, 0.12, 0.88) * less;
    lean.put(from, -under - 0.4 * rises);
    lean.put(from + std::min(0.4 * lasts, 0.18), -0.3 * rises);
    if (coreEnd >= NEVER || q.shape == nullptr) { loud.put(from, q.loud); return; }
    lean.put(coreEnd - 0.2 * std::min(lasts, 0.5), 0.5 * rises);
    lean.put(coreEnd, 0.4 * rises);
    c = chanceFor(q.song, K_SHAPE, q.note);
    const double much = strength * (1 + 0.25 * c.normal());
    double level = q.loud;
    // a plain singer's long note: begun, let settle, pressed on through its middle, and let go
    static const double HELD[] = { 1, 0, -1, -1, 0, 1.2, 2, 1.5, -1, -4 };
    const double pressed = plain ? strength * clip((lasts - 0.4) / 0.6) * (1 + 0.3 * c.normal()) : 0;
    for (int i = 0; i < 10; ++i) { // (the ends of the measured shapes are its consonants, which the voice has already)
        const int k = i == 0 ? 1 : i == 9 ? 8 : i;
        double v = std::max(-10.0, std::min(5.0, q.shape[k]));
        if (plain && q.leans && i < 4) v = std::max(v, i < 2 ? 0.5 : -1.0); // (a word that matters is begun, and does not creep in)
        level = q.loud + much * (i == 9 ? std::min(v, 0.0) : v) + pressed * HELD[i];
        if (habits->swell > 0 && lasts > 0.6 && q.holds >= 0.9 * lasts) {
            // A held note grows from piano and returns there. A run on one
            // vowel keeps the phrase's contour instead of one long crescendo.
            const double arch = s88m::sin(PI * (i + 0.5) / 10);
            level += strength * habits->swell * clip((lasts - 0.6) / 3) * (arch * arch - 0.84);
        }
        loud.put(from + (0.05 + 0.1 * i) * lasts, level);
    }
    if (!q.ends || q.goesOn) return;
    loud.put(std::max(stop - draw(c, h.fall, 0.5, 0.95), from + 0.95 * lasts + 0.005), level);
    loud.put(stop, level - strength * (closing > 0 ? 3 : 9));
    if (!ending) { ++nEndings; ending = true; }
    endings[size_t((nEndings - 1) % FEW)] = { phraseFrom, stop, q.strength };
    if (!settled) return;
    ending = false;
    c = chanceFor(q.song, K_END, q.note);
    if (!plain && h.drops > 0 && c.even() < h.drops * strength) drops[size_t(nDrops++ % FEW)] = { std::max(nearest(coreEnd) - 22, 0.0), nearest(stop), h.dropPitch * (0.5 + 0.5 * c.even()) };
}

double Planner::leanAt(double t) const {
    if (!phrased(t)) return 0;
    double y = meanOf(4, t, [&](double x) { return lean.at(x); });
    for (int i = near(t) - 2, end = i + 5; i < end; ++i) {
        if (i < first() || i >= count) continue;
        const Phone& p = phone(i);
        if (p.pulls != 0) y += double(p.pulls) * smooth(1 - std::fabs(t - (p.t0 + p.t1) / 2) / ((p.t1 - p.t0) / 2 + 0.015));
    }
    for (int i = 0; i < std::min(nScoops, FEW); ++i) {
        const Scoop& s = scoops[size_t(i)];
        if (t > s.from - HOP / 2 && t < nearest(s.at + s.takes) * HOP - HOP / 2) y -= s.under * (1 - smooth((t - s.at) / s.takes));
    }
    for (int i = 0; i < std::min(nDrops, FEW); ++i) {
        const Drop& d = drops[size_t(i)];
        const double j = nearest(t);
        if (j >= d.from && j < d.to) y -= d.by * s88m::pow((j - d.from) / std::max(1.0, d.to - d.from - 1), 1.6);
        else if (j >= d.to && j < d.to + 10) y -= d.by * (1 - (j - d.to) / 9);
    }
    return y;
}
// How far a phrased vibrato has turned at t; how much of it there is then; and how wide it has grown
double Planner::swings(const Wave& w, double t, const Swing* alive, double& size, double& wide) const {
    const double lasts = w.end - w.start, at = t - w.start;
    size = 0; wide = 0.78;
    if (w.depth <= 0 || at <= w.delay || at >= lasts) return 0;
    static const double ALONG[] = { 0.05, 0.25, 0.6, 0.85, 1 }, WIDE[] = { 0.55, 0.75, 1.0, 1.1, 1.0 };
    const double done = clip(at / lasts), quick = w.longOne ? clip((done - 0.7) / 0.3) : 0;
    size = clip((at - w.delay) / 0.2) * clip((lasts - w.stops - at) / 0.08);
    if (habits->swell > 0 && w.longOne)
        size = smooth((at - w.delay) / 0.35) * smooth((lasts - w.stops - at) / 0.15);
    const double made = at + (quick > 0 ? 0.15 * 0.08 * lasts * quick * quick : 0);
    if (w.longOne) wide = along(done, ALONG, WIDE, 5);
    return 2 * PI * (w.turn + w.rate * (made + (alive ? alive->strays : 0)));
}
// The level before it is smoothed
double Planner::levelAt(double t) const {
    double y = loud.at(t);
    for (int i = 0; i < std::min(nDips, FEW); ++i) {
        const Dip& d = dips[size_t(i)];
        y -= d.by * smooth(1 - std::fabs(t - d.at) / DIPPED);
    }
    for (int i = near(t) - 2, end = i + 5; i < end; ++i) {
        if (i < first() || i >= count) continue;
        const Phone& p = phone(i);
        if (p.lifts != 0) y += double(p.lifts) * clip(((p.t1 - p.t0) / 2 + 0.01 - std::fabs(t - (p.t0 + p.t1) / 2)) / 0.02);
    }
    return y;
}
double Planner::loudAt(double t, const Swing* alive) const {
    if (!phrased(t)) return 0;
    double y = meanOf(4, t, [&](double x) { return levelAt(x); });
    for (int i = 0; i < nWaves; ++i) {
        const Wave& w = waves[size_t(i)];
        double size = 0, wide = 0;
        if (!w.hers || t <= w.start || t >= w.end) continue;
        const double turns = swings(w, t, alive, size, wide);
        y += size * w.much * s88m::sin(turns + PI * w.skew);
    }
    return std::max(-16.0, std::min(9.0, y));
}
// More breath in the voice as it lets go, and in a soft note
double Planner::airyAt(double t) const {
    if (!phrased(t)) return 0;
    return meanOf(6, t, [&](double x) {
        double y = 0.35 * double(line.read.strength) * std::max(0.0, std::min(10.0, -loudAt(x)));
        for (int i = 0; i < std::min(nEndings, FEW); ++i) {
            const Ending& e = endings[size_t(i)];
            if (x >= e.begin && x <= e.stops + 0.021) y += double(e.strength) * (2 + 3 * std::min(1.0, (e.stops - e.begin) / 6)) * s88m::exp(-(e.stops - x) / 0.3);
        }
        return y;
    });
}
const Planner::Intake* Planner::intakeAt(double t) const {
    for (int i = 0; i < std::min(nIntakes, FEW); ++i) if (t > intakes[size_t(i)].start && t < intakes[size_t(i)].end) return &intakes[size_t(i)];
    return nullptr;
}
int Planner::near(double t) const {
    int a = first(), b = count; // the last that has begun by t
    while (a + 1 < b) { const int m = (a + b) / 2; if (phone(m).t0 > t) b = m; else a = m; }
    return a;
}

// ====================================================================== by hand
void Planner::cut(double t) {
    while (count > first() + 1 && at(count - 1).t0 >= t) --count;
    if (count == 0) return;
    Phone& p = at(count - 1);
    if (p.t1 > t) p.t1 = t;
    p.known = false;
    now = p.t1;
    begun = 0;
    changed = std::min(changed, t - 0.02);
    // nor does the pitch go where it was going to
    while (nMoves > 0 && moves[size_t(nMoves - 1)].start >= t) {
        const Move& m = moves[size_t(--nMoves)];
        latest -= m.by;
        for (size_t i = 0; i < CHORUS; ++i) sungUnder[i] -= m.under[i];
    }
    free = nMoves > 0 ? moves[size_t(nMoves - 1)].end : 0;
    while (nWaves > 0 && waves[size_t(nWaves - 1)].start >= t) --nWaves;
    if (nWaves > 0) waves[size_t(nWaves - 1)].end = std::min(waves[size_t(nWaves - 1)].end, t + 0.11);
}
void Planner::released(double t, bool closes) {
    if (!active || line.start > t) { // (nothing sung yet, or nothing any more: what was planned goes)
        active = false;
        if (count == 0) return;
        cut(t);
        line.end = now;
        put({ PAU, 0, NONE }, NEVER, -1, line.level);
        now = line.end;
        return;
    }
    provide(t);
    Run coda, none;
    if (closes) between(line, nullptr, coda, none);
    cut(std::max(t, line.start + 0.06));
    active = false;
    for (int i = 0; i < coda.n; ++i) put(coda.said[i], now + coda.full[i], line.note, line.level);
    line.end = now;
    put({ PAU, 0, NONE }, NEVER, -1, line.level);
    now = line.end;
}
void Planner::pressed(Syllable s, double t) {
    Run coda, onset;
    chord = s.under;
    if (active && line.start > t) active = false;
    if (active) {
        provide(t);
        between(line, &s, coda, onset);
        t = std::max(t, line.start + 0.06);
        // a vowel cut off in the middle of a glide is given a moment to end it
        cut(t);
        for (int i = 0; i < coda.n; ++i) put(coda.said[i], now + coda.least[i], line.note, line.level);
    } else {
        for (int i = 0; i < s.nOnset; ++i) add(onset, s.onset[size_t(i)], ONSET);
        if (count > 0) cut(t);
    }
    if (count == 0) put({ PAU, 0, NONE }, t, -1, s.level);
    const double start = now;
    for (int i = 0; i < onset.n; ++i) put(onset.said[i], now + onset.least[i], s.note, s.level);
    if (!started) mark(0, s.midi, 'a');
    else if (active) mark(std::max(now, start + takes(latest, s.midi)), s.midi, 'b');
    else mark(start, s.midi, 'a');
    s.start = now;
    s.end = NEVER;
    begin(s);
    provide(NEVER);
}
void Planner::moved(float midi, double t, const Under& under) {
    line.midi = midi;
    chord = under;
    mark(t + takes(latest, midi) / 2, midi, 'm');
    trimWaves(t + 0.11);
    wave(t, NEVER);
}

// ====================================================================== the pitch
// how: 'b' there by `when`, 'm' half way there at `when`, 'a' at once
void Planner::mark(double when, float midi, char how) {
    if (!started) { base = latest = midi; baseUnder = sungUnder = chord; started = true; return; }
    if (stays(midi)) return;
    const double lasts = how == 'a' ? 0 : takes(latest, midi), end = how == 'm' ? when + lasts / 2 : when;
    go(end - lasts, end, midi);
}
void Planner::go(double start, double end, float midi) {
    if (!plain()) start = std::max(start, free); // (his next move does not wait for the last one: both end when they should)
    if (nMoves == MOVES) { arrived(moves[0]); std::copy(moves.begin() + 1, moves.end(), moves.begin()); --nMoves; }
    Move& m = moves[size_t(nMoves++)];
    m = { start, end, float(midi - latest), {} };
    for (size_t i = 0; i < CHORUS; ++i) m.under[i] = chord[i] - sungUnder[i];
    free = end;
    latest = midi;
    sungUnder = chord;
}
// A move that is long over becomes the pitch it moved to
void Planner::arrived(const Move& m) {
    base += m.by;
    for (size_t i = 0; i < CHORUS; ++i) baseUnder[i] += m.under[i];
}
void Planner::wave(double start, double end) {
    if (nWaves == WAVES) { std::copy(waves.begin() + 1, waves.end(), waves.begin()); --nWaves; }
    waves[size_t(nWaves++)] = { start, end, vibrato, lineNo };
}
void Planner::trimWaves(double end) {
    for (int i = 0; i < nWaves; ++i) if (waves[size_t(i)].line == lineNo) waves[size_t(i)].end = std::min(waves[size_t(i)].end, end);
}
double Planner::pitchAt(double t, const Swing* alive, int who, double leans, bool precise) {
    int done = 0;
    while (done < nMoves && moves[size_t(done)].end < t - 4) arrived(moves[size_t(done++)]);
    if (done) { std::copy(moves.begin() + done, moves.begin() + nMoves, moves.begin()); nMoves -= done; }
    done = 0;
    while (done < nWaves && waves[size_t(done)].end < t - 4) ++done;
    if (done) { std::copy(waves.begin() + done, waves.begin() + nWaves, waves.begin()); nWaves -= done; }
    double pitch = base + double(baseUnder[size_t(who)]) + (precise ? 0.0 : leans * leanAt(t));
    for (int i = 0; i < nMoves; ++i) {
        const Move& m = moves[size_t(i)];
        const double w = t >= m.end - 1e-6 ? 1 : clip((t - m.start) / std::max(m.end - m.start, 1e-9));
        pitch += (double(m.by) + double(m.under[size_t(who)])) * (1 - s88m::cos(PI * w)) / 2;
    }
    for (int i = 0; i < nWaves; ++i) {
        const Wave& w = waves[size_t(i)];
        if (w.hers) {
            double size = 0, wide = 0;
            if (t <= w.start || t >= w.end) continue;
            const double turns = swings(w, t, alive, size, wide);
            pitch += (precise ? 0.2 : 1.0) * size * wide * w.depth * std::max(0.0, 1 + (alive ? alive->wider : 0)) * s88m::sin(turns);
            continue;
        }
        const double since = t - w.start - w.v.delay;
        const double swell = clip(since / 0.25) * clip((w.end - 0.06 - t) / 0.08);
        if (swell <= 0) continue;
        if (alive) pitch += swell * (alive->grows + (1 - alive->grows) * clip(since / alive->grown)) * alive->depth / 100 * s88m::sin(2 * PI * alive->turns);
        else pitch += swell * double(w.v.depth) / 100 * s88m::sin(2 * PI * double(w.v.rate) * HOP * std::ceil(since / HOP - 1e-6)); // (whole frames, as pitch.py counts them)
    }
    return pitch;
}

// ====================================================================== the phones
Phone Planner::around(int i) const {
    if (i >= first() && i < count) return phone(i);
    Phone p;
    p.t1 = 0.25; // (she learned that a line has a quarter of a second of silence either side)
    if (i < count) return p;
    if (begun > 0 && i - count < line.nCoda) {
        const Said& s = line.coda[size_t(i - count)];
        p.sound = s.sound; p.stress = s.stress; p.part = CODA;
    }
    return p;
}
int Planner::placeOf(double t, int from) const {
    int i = std::max(from, first());
    while (i < count - 1 && phone(i).t1 <= t) ++i;
    return i;
}

// ---- where a stop bursts: at a time learned for its own place (tools/sing/learned/phones.py, stop_places)
int Planner::kindOf(const Phone& after, const Phone& stop) const {
    return after.part == NUCLEUS ? 0 : after.sound == PAU ? 1 : isNear(after.sound) && stop.part == ONSET ? 2
         : isBursting(after.sound) || isNasal(after.sound) ? 3 : 4;
}
void Planner::work(int i) {
    Phone& p = at(i);
    p.known = true;
    p.burst = -1;
    if (!isBursting(p.sound)) return;
    const Phone before = around(i - 1), after = around(i + 1);
    const int k = p.sound - P, part = p.part == ONSET ? 0 : 1, kind = kindOf(after, p);
    const int hissed = i > 0 && before.sound == S && p.part == ONSET;
    const Habits::Burst* found[4] = {
        &habits->burst[k][part][kind][p.stress > 0][hissed], &habits->burst[k][part][kind][2][hissed],
        &habits->place[k][kind], &habits->any[k] };
    const Habits::Burst* b = found[3];
    for (const Habits::Burst* f : found) if (f->often >= 0) { b = f; break; }
    if (kind == 3 && b->often < 0.5f) return; // (another stop, or a hum, shuts the mouth: this one stays unheard)
    const double lasts = p.t1 - p.t0;
    // the mouth has to be shut before it can burst: 25 ms, or half of a short stop
    const double late = std::max(std::min(double(b->late), lasts - std::min(0.025, 0.5 * lasts)), 2 * HOP);
    p.burst = std::nearbyint((p.t1 - late) / HOP) * HOP;
}

} // namespace singer
} // namespace s88
