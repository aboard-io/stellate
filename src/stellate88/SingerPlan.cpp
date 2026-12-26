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
constexpr double PI = 3.14159265358979323846;

const char* const NAMES[SOUNDS] = {
    "PAU", "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW",
    "P", "T", "K", "B", "D", "G", "CH", "JH", "F", "TH", "S", "SH", "V", "DH", "Z", "ZH", "HH",
    "M", "N", "NG", "L", "R", "W", "Y" };

int soundOf(int ph) {
    const char* n = phoneName(ph);
    for (int i = 0; i < SOUNDS; ++i) if (std::strcmp(n, NAMES[i]) == 0) return i;
    // the words side has a few sounds more than she learned
    if (std::strcmp(n, "DX") == 0) return D;
    if (std::strcmp(n, "RR") == 0) return R;
    if (std::strcmp(n, "E") == 0) return EH;
    if (std::strcmp(n, "O") == 0) return AO;
    if (std::strcmp(n, "AX") == 0) return AH;
    return -1;
}
double takes(double a, double b) { return 0.025 + 0.030 * std::min(1.0, std::fabs(b - a) / 12); }
double clip(double x) { return std::min(1.0, std::max(0.0, x)); }
} // namespace

const char* nameOf(int sound) { return sound >= 0 && sound < SOUNDS ? NAMES[sound] : "PAU"; }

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
    const auto take = [](std::array<Said, Syllable::MOST>& a, int& k, Said s) { if (k < Syllable::MOST) a[size_t(k++)] = s; };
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
}

// ====================================================================== the consonants
void Planner::add(Run& r, Said s, int part, double more) const {
    if (r.n >= int(std::size(r.said))) return;
    const Habits::Length& l = habits->length[s.sound][part == CODA ? 1 : 0];
    s.part = uint8_t(part);
    r.said[r.n] = s;
    double full = l.full * more, least = l.least;
    if (seed != 0) {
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
    double solid = 0, weight = 0;
    for (int i = 0; i < line.nCore; ++i) {
        const Said& s = line.core[size_t(i)];
        if (s.part == NUCLEUS) weight += (s.stress ? 2 : 1) * (s.slow ? 1.6 : 1);
        else solid += habits->length[s.sound][0].least;
    }
    const double left = std::max(end - start - solid, 0.5 * (end - start));
    const double squeeze = solid > 0 ? std::min(1.0, (end - start - left) / solid) : 1;
    double t = start;
    for (int i = 0; i < line.nCore; ++i) {
        const Said& s = line.core[size_t(i)];
        const double w = s.part == NUCLEUS ? (s.stress ? 2 : 1) * (s.slow ? 1.6 : 1) : 0;
        t += (s.part == NUCLEUS ? 0 : habits->length[s.sound][0].least) * squeeze + left * w / weight;
        put(s, i == line.nCore - 1 ? end : t, line.note, line.level);
    }
}

// ====================================================================== a song's notes
void Planner::begin(const Syllable& s) {
    line = s;
    active = true;
    begun = 0;
    ++lineNo;
    wave(s.start, s.end);
}

void Planner::push(const Syllable& s) {
    if (count == 0 && !active) {
        Run onset;
        double longs[2 * Syllable::MOST], all = 0, least = 0;
        for (int i = 0; i < s.nOnset; ++i) { add(onset, s.onset[size_t(i)], ONSET); least += onset.least[i]; }
        aim(onset, s.lead);
        // (a line that starts with the song has no time before it: quick consonants, and then a late vowel)
        fit(onset, std::max(least, s.start - 0.01), longs);
        for (int i = 0; i < onset.n; ++i) all += longs[i];
        Syllable first = s;
        first.start = std::max(s.start, 0.01 + all);
        first.end = std::max(s.end, first.start + 0.05);
        put({ PAU, 0, NONE }, first.start - all, -1, s.level);
        for (int i = 0; i < onset.n; ++i) put(onset.said[i], now + longs[i], s.note, s.level);
        now = first.start;
        mark(0, s.midi, 'a');
        begin(first);
        return;
    }
    if (active && s.start - line.end > GAP) rest();
    if (!active) { open(s); return; }
    settle(&s);
    mark(s.start, s.midi, 'b');
    begin(s);
}

// The end of what is being sung: its vowel, its closing consonants and, straight after, the next one's opening
void Planner::settle(const Syllable* after) {
    Run both, onset;
    between(line, after, both, onset);
    const int closing = both.n;
    for (int i = 0; i < onset.n && both.n < int(std::size(both.said)); ++i) {
        both.said[both.n] = onset.said[i];
        both.full[both.n] = onset.full[i];
        both.least[both.n++] = onset.least[i];
    }
    const double until = after ? after->start : line.end, whole = until - line.start;
    int nuclei = 0;
    for (int i = 0; i < line.nCore; ++i) nuclei += line.core[size_t(i)].part == NUCLEUS;
    const double least = VOWEL * nuclei;
    double mouth = 0;
    for (int i = 0; i < both.n; ++i) mouth += both.least[i];
    const double room = std::max(whole - std::max(SHARE * whole, least), std::min(mouth, whole - least));
    double longs[2 * Syllable::MOST], all = 0;
    fit(both, std::max(room, 0.3 * whole), longs);
    for (int i = 0; i < both.n; ++i) all += longs[i];
    vowels(line.start, until - all);
    trimWaves(until - all);
    for (int i = 0; i < both.n; ++i) {
        const Syllable& whose = i < closing || after == nullptr ? line : *after;
        put(both.said[i], now + longs[i], both.said[i].sound == PAU ? -1 : whose.note, whose.level);
    }
    now = until;
}

void Planner::rest() {
    if (!active) return;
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
    if (more) for (int i = 0; i < more->nCoda && line.nCoda < Syllable::MOST; ++i) line.coda[size_t(line.nCoda++)] = more->coda[size_t(i)];
    mark(start, midi, 'm');
    wave(start, end);
}

void Planner::provide(double until) {
    if (!active || begun > 0 || line.start > until) return;
    double end = NEVER;
    if (line.end < NEVER) {
        end = line.end;
        Run coda, none;
        between(line, nullptr, coda, none);
        for (int i = 0; i < coda.n; ++i) end -= coda.full[i];
        end = std::max(end, line.start + 0.5 * (line.end - line.start));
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
    while (nMoves > 0 && moves[size_t(nMoves - 1)].start >= t) latest -= moves[size_t(--nMoves)].by;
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
void Planner::moved(float midi, double t) {
    line.midi = midi;
    mark(t + takes(latest, midi) / 2, midi, 'm');
    trimWaves(t + 0.11);
    wave(t, NEVER);
}

// ====================================================================== the pitch
// how: 'b' there by `when`, 'm' half way there at `when`, 'a' at once
void Planner::mark(double when, float midi, char how) {
    if (!started) { base = latest = midi; started = true; return; }
    if (midi == latest) return;
    const double lasts = how == 'a' ? 0 : takes(latest, midi);
    const double end = how == 'm' ? when + lasts / 2 : when, start = std::max(end - lasts, free);
    if (nMoves == MOVES) { base += moves[0].by; std::copy(moves.begin() + 1, moves.end(), moves.begin()); --nMoves; }
    moves[size_t(nMoves++)] = { start, end, float(midi - latest) };
    free = end;
    latest = midi;
}
void Planner::wave(double start, double end) {
    if (nWaves == WAVES) { std::copy(waves.begin() + 1, waves.end(), waves.begin()); --nWaves; }
    waves[size_t(nWaves++)] = { start, end, vibrato, lineNo };
}
void Planner::trimWaves(double end) {
    for (int i = 0; i < nWaves; ++i) if (waves[size_t(i)].line == lineNo) waves[size_t(i)].end = std::min(waves[size_t(i)].end, end);
}
double Planner::pitchAt(double t, const Swing* alive) {
    int done = 0; // (moves long over become the pitch they moved to)
    while (done < nMoves && moves[size_t(done)].end < t - 4) base += moves[size_t(done++)].by;
    if (done) { std::copy(moves.begin() + done, moves.begin() + nMoves, moves.begin()); nMoves -= done; }
    done = 0;
    while (done < nWaves && waves[size_t(done)].end < t - 4) ++done;
    if (done) { std::copy(waves.begin() + done, waves.begin() + nWaves, waves.begin()); nWaves -= done; }
    double pitch = base;
    for (int i = 0; i < nMoves; ++i) {
        const Move& m = moves[size_t(i)];
        const double w = t >= m.end - 1e-6 ? 1 : clip((t - m.start) / std::max(m.end - m.start, 1e-9));
        pitch += m.by * (1 - s88m::cos(PI * w)) / 2;
    }
    for (int i = 0; i < nWaves; ++i) {
        const Wave& w = waves[size_t(i)];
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
