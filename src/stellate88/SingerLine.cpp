// THE SINGER's line (SingerLine.h)
#include "SingerLine.h"

namespace s88 {
namespace singer {
namespace {
constexpr double WAITS = 0.030;             // s: from a key to what it does
constexpr double SMALL = 0.15;              // s: a gap between two notes this short is not a rest: she sings on
constexpr double NEEDS = 1.1;               // s: how far ahead of what sounds the plan must reach
constexpr double WARMS = 0.10;              // s: she starts to work so long before a line's first frame
constexpr double BREATHES = 0.55;           // s: the silence before a line that is not her first, for a breath
constexpr int GOAL = 64;                    // frames worked out ahead of the one that sounds
constexpr int WINDOW = 40;                  // frames at each end of a rest where the voice may still be on
constexpr double MADE_UP = 7520;            // Hz: her recordings end here
constexpr double HEARD = 7200;              // and the last level under this is still hers

Syllable ah() {
    Syllable s;
    s.core[0] = { AA, 1, NUCLEUS };
    s.nCore = 1;
    return s;
}
int frameFrom(double t) { return int(std::ceil(t / HOP - 0.5 - 1e-9)); } // the first frame that is past t
} // namespace

void dress(const Card& c, const float* net, const Manners& m, Frame& f) {
    struct Top { int level = 0, band = 0; float fall[BINS] = {}, more[BANDS] = {}; bool levels[BINS] = {}, bands[BANDS] = {}; };
    static const Top top = [] {
        Top t;
        while (levelHz(t.level + 1) < HEARD) ++t.level;
        while (edgeHz(t.band + 2) <= HEARD) ++t.band;
        for (int i = 0; i < BINS; ++i) {
            t.levels[i] = levelHz(i) > MADE_UP;
            t.fall[i] = float(12 * s88m::log2(levelHz(i) / levelHz(t.level)));
        }
        for (int i = 0; i < BANDS; ++i) {
            t.bands[i] = edgeHz(i + 1) > 8000;
            t.more[i] = float(10 * s88m::log10((edgeHz(i + 1) - edgeHz(i)) / (edgeHz(t.band + 1) - edgeHz(t.band))));
        }
        return t;
    }();
    float env[BINS], noise[BANDS];
    pitched(c, f.hz, env, noise);
    for (int i = 0; i < BINS; ++i) f.env[i] = net[i] + env[i] + c.force[size_t(i)] * m.effort;
    for (int i = 0; i < BANDS; ++i) f.noise[i] = net[BINS + i] + noise[i];
    const float air = m.air > 0.001f ? 40 * s88m::log10(std::min(1.f, m.air)) : -120.f;
    for (int i = 0; i < BINS; ++i) if (top.levels[i]) f.env[i] = f.env[top.level] - top.fall[i] + std::max(air, -60.f);
    for (int i = 0; i < BANDS; ++i) if (top.bands[i]) f.noise[i] = f.noise[top.band] + top.more[i] + air;
}

double Pace::posAt(double sample) const {
    const double t = sample - clock, glides = slope != 0 ? std::max(0.0, (goal - bpm) / slope) : 0, g = std::min(t, glides);
    return pos + (bpm * g + slope * g * g / 2 + goal * (t - g)) / unit;
}
double Pace::clockAt(double place) const {
    const double beats = (place - pos) * unit, glides = slope != 0 ? std::max(0.0, (goal - bpm) / slope) : 0;
    const double during = (bpm + goal) / 2 * glides;
    if (beats >= during) return clock + glides + (beats - during) / goal;
    return clock + 2 * beats / (bpm + std::sqrt(std::max(0.0, bpm * bpm + 2 * slope * beats)));
}

Turn decide(int sound, const float* sure, int frames) {
    Turn t;
    if (isVowel(sound) || isNasal(sound)) return t;
    double all = 0, soFar = 0, first = 0, then = 0;
    int firstCut = 0, thenCut = 0;
    const auto held = [](float x) { return double(std::max(-6.f, std::min(6.f, x))); };
    for (int i = 0; i < frames; ++i) all += held(sure[i]);
    then = all;
    for (int i = 0; i < frames; ++i) {
        soFar += held(sure[i]);
        if (soFar > first) { first = soFar; firstCut = i + 1; }
        if (all - soFar > then) { then = all - soFar; thenCut = i + 1; }
    }
    t.from = then >= first;
    t.cut = t.from ? thenCut : firstCut;
    return t;
}

void Line::Ear::input(int j, float* x) {
    if (j <= last) near = line->score.plan.first();
    last = j;
    told(line->score.plan, *card, j, near, x);
    line->walk.at(j, *card, x + INPUTS - WAYS, x + INPUTS - MANNERS);
}

void Line::reset() {
    nDue = nKeys = nDone = 0;
    awake = score.haveVowel = false;
    lines = missed = 0;
    score.plan.reset();
}

// ====================================================================== what is asked of her
void Line::sung(double start, double end, float midi, float loud, Kind kind, const Syllable& s) {
    if (nDue == DUE) return;
    int i = nDue++;
    for (; i > 0 && due[size_t(i - 1)].start > start; --i) due[size_t(i)] = due[size_t(i - 1)];
    due[size_t(i)] = { start, end, midi, loud, kind, s };
}
void Line::stop() {
    nDue = nKeys = nDone = 0;
    lines = 0;
    if (awake) { done[0] = Done(); done[0].what = Done::STOP; nDone = 1; }
}
void Line::press(int key, float midi, float loud, Kind kind, const Syllable& s) {
    if (nDone < int(done.size())) done[size_t(nDone++)] = { Done::PRESS, key, midi, loud, kind, s };
}
void Line::lift(int key) {
    if (nKeys == 0 && nDone == 0) return; // (a song's own note coming up: nothing to do with a hand)
    if (nDone < int(done.size())) done[size_t(nDone++)] = { Done::LIFT, key, 60, 1, WORD, Syllable() };
}

// ====================================================================== her clock
void Line::wake(double at) {
    origin = at;
    awake = true;
    score.plan.reset();
    begun = score;
    nGiven = 0;
    net.reset();
    uint32_t seed = 0x5106u + uint32_t(lines++) * 7919u;
    if (nDue > 0) seed = seed * 31 + uint32_t(due[0].midi * 8);
    walk.reset(seed);
    sound.reset(seed);
    life.reset(seed);
    score.plan.lively(chance = seed);
    begun.plan.lively(seed);
    notes = 0;
    ear.near = near = 0;
    ear.last = -1;
    turned = -1;
    seam = -1000;
    last = Frame();
    last.voiced = 0;
    for (float& b : last.noise) b = FLOOR;
    level = 0;
    played = held = 0;
}

void Line::add(const Card& c, const Studio& s, const Manners& m, float* out, int n, uint64_t clock) {
    rate = s.rate;
    score.plan.set(&c.habits, m.lead, m.vibrato);
    begun.plan.set(&c.habits, m.lead, m.vibrato);
    ear.line = this;
    ear.card = &c;
    const double span = rate * HOP;
    int i = 0;
    while (i < n) {
        const double now = double(clock) + i;
        if (!awake) { // when does she start? before the first note, by its consonants and a silence
            if (nDone > 0) { wake(now); piece = 0; }
            else if (nDue > 0) {
                Planner first;
                first.set(&c.habits, m.lead, Vibrato());
                Syllable x = due[0].kind == WORD ? due[0].s : ah();
                x.start = 10; x.end = 11;
                first.push(x);
                const double from = due[0].start - ((lines > 0 ? BREATHES : LEAD) + 10 - first.phone(0).t1) * rate, begins = from - WARMS * rate;
                if (now < begins) { i += int(std::min(double(n - i), std::ceil(begins - now))); continue; }
                wake(std::max(from, now + WAITS * rate));
                piece = long(std::floor((now - origin) / span * PIECES));
            } else return;
        }
        // the next piece of work, and the sound up to it
        const double next = origin + double(piece) * span / PIECES;
        if (now >= next - 1e-6) {
            if (piece % PIECES == 0) { frame = int(piece / PIECES); tick(c, s, m); if (!awake) continue; }
            work(c);
            ++piece;
            continue;
        }
        const int to = std::min(n, i + std::max(1, int(std::ceil(next - now - 1e-6))));
        for (; i < to; ++i) if (played < held) out[i] += samples[size_t(played++)];
    }
}

void Line::tick(const Card& c, const Studio& s, const Manners& m) {
    const double now = frame * HOP;
    if (nDone > 0) byHand(now);
    take(now, c);
    if (score.plan.changed < NEVER) {
        // (what is about to sound stays as it was, while the rest is worked out again)
        net.again(std::max(0, int(score.plan.changed / HOP)), frame + int(WAITS / HOP));
        turned = -1;
        score.plan.changed = NEVER;
    }
    // nothing more to sing, and the last of it has gone
    if (!score.plan.singing() && nKeys == 0 && nDue == 0 && now > score.plan.busyUntil() + 0.3) { awake = false; return; }
    last = frameAt(c, m, frame + 1);
    sound.next(s, last);
    // the whole frame's samples now, handed on as blocks ask for them: so they are the same in blocks of any size
    const double span = rate * HOP, from = origin + frame * span;
    const int first = int(std::ceil(from - 1e-6) - std::ceil(origin - 1e-6)), end = int(std::ceil(from + span - 1e-6) - std::ceil(origin - 1e-6));
    played = 0;
    held = std::min(end - first, int(samples.size()));
    std::fill_n(samples.begin(), held, 0.f);
    sound.add(s, c, samples.data(), held, std::max(0.0, std::ceil(from - 1e-6) - from));
}

// ====================================================================== the song's notes, as they come near
void Line::give(Score& to, const Due& d) const {
    Planner& plan = to.plan;
    if (plan.singing()) {
        const Syllable& l = plan.current();
        if (d.start < l.start + 0.02) return;               // (a chord: she sings its first note, the highest)
        // a small gap, or two notes over each other: she sings the first until the second
        if (d.start - l.end < SMALL) plan.carryTo(d.start);
    }
    if (d.kind == CARRY && plan.singing() && d.start - plan.current().end <= GAP) { plan.carry(d.start, d.end, d.midi, &d.s); return; }
    Syllable x = d.kind == WORD ? d.s : to.haveVowel ? to.vowel : ah();
    x.start = d.start; x.end = d.end; x.midi = d.midi; x.level = d.level; x.note = lines;
    to.vowel = ah();
    to.vowel.core[0] = x.core[size_t(x.nCore - 1)];
    to.haveVowel = true;
    plan.push(x);
}
void Line::take(double now, const Card& card) {
    int k = 0;
    for (; k < nDue; ++k) {
        Due d = due[size_t(k)];
        d.start = seconds(d.start); d.end = std::max(seconds(d.end), d.start + 0.05);
        if (d.start > now + AHEAD || nGiven == DUE) break;
        if (nKeys > 0 || d.kind == BREATH) continue;        // (the hands have her; a breath is a rest)
        if (d.start < now + WAITS) { d.end = std::max(d.end, now + WAITS + 0.1); d.start = now + WAITS; }
        // a little off the beat, but for a line's first note
        const double least = std::min(notes > 0 ? d.start - from : d.end - d.start, d.end - d.start);
        const double most = std::min(double(card.life.furthest), double(card.life.pace) * least * 2);
        from = d.start;
        if (notes++ > 0 && most > 0)
            d.start += std::max(-most, std::min(most, std::min(double(card.life.beat), most / 2) * double(chanceOf(chance, 99, uint32_t(notes)))));
        give(score, d);
        given[size_t(nGiven++)] = d;
    }
    if (k > 0) { std::copy(due.begin() + k, due.begin() + nDue, due.begin()); nDue -= k; }
    Planner& plan = score.plan;
    if (nKeys == 0 && plan.singing() && now + AHEAD > plan.current().end + SMALL + 0.01) plan.rest();
    plan.provide(now + NEEDS);
    for (k = 0; k < nGiven && given[size_t(k)].start <= now; ++k) give(begun, given[size_t(k)]);
    if (k > 0) { std::copy(given.begin() + k, given.begin() + nGiven, given.begin()); nGiven -= k; }
}
void Line::paced(double now, const Pace& was, const Pace& is) {
    const auto moved = [&](double sample) { return sample <= now ? sample : is.clockAt(was.posAt(sample)); };
    for (int i = 0; i < nDue; ++i) { due[size_t(i)].start = moved(due[size_t(i)].start); due[size_t(i)].end = moved(due[size_t(i)].end); }
    if (!awake || nKeys > 0) return;
    const auto there = [&](double t) { return seconds(moved(origin + t * rate)); };
    if (begun.plan.singing()) begun.plan.carryTo(there(begun.plan.current().end));
    for (int i = 0; i < nGiven; ++i) { given[size_t(i)].start = there(given[size_t(i)].start); given[size_t(i)].end = there(given[size_t(i)].end); }
    again(nGiven);
}
void Line::forget(double from) {
    while (nDue > 0 && due[size_t(nDue - 1)].start >= from) --nDue;
    const double t = seconds(from);
    int keep = 0;
    while (keep < nGiven && given[size_t(keep)].start < t) ++keep;
    if (awake && keep < nGiven) again(keep);
}
// The score once more, from what had begun and the first `keep` notes since
void Line::again(int keep) {
    was = score;
    score = begun;
    nGiven = keep;
    for (int i = 0; i < keep; ++i) give(score, given[size_t(i)]);
    // the same up to where the two plans part
    const Planner &a = was.plan, &b = score.plan;
    int i = std::max(a.first(), b.first());
    while (i < a.size() && i < b.size() && std::fabs(a.phone(i).t1 - b.phone(i).t1) < 1e-6) ++i;
    const double parts = i < a.size() ? (i < b.size() ? std::min(a.phone(i).t1, b.phone(i).t1) : a.phone(i).t0) : a.busyUntil();
    score.plan.changed = std::min(was.plan.changed, parts - 0.1);
}

void Line::byHand(double now) {
    for (int i = 0; i < nDone; ++i) {
        const Done& d = done[size_t(i)];
        const double t = now + WAITS;
        seam = frame + int(WAITS / HOP);
        int at = 0;
        while (at < nKeys && keys[size_t(at)].key != d.key) ++at;
        if (d.what == Done::STOP) { score.plan.released(t, false); nKeys = 0; continue; }
        if (at < nKeys) { std::copy(keys.begin() + at + 1, keys.begin() + nKeys, keys.begin() + at); --nKeys; }
        else if (d.what == Done::LIFT) continue;
        if (d.what == Done::LIFT) {
            if (nKeys == 0) score.plan.released(t, true);
            else if (at == nKeys) score.plan.moved(keys[size_t(nKeys - 1)].midi, now + HOP); // (back to the key still held)
            continue;
        }
        const bool legato = nKeys > 0;
        if (nKeys == KEYS) { std::copy(keys.begin() + 1, keys.end(), keys.begin()); --nKeys; }
        keys[size_t(nKeys++)] = { d.key, d.midi };
        // keys struck together are a chord: she takes the highest, and one syllable
        if (legato && score.plan.singing() && score.plan.current().start > now) {
            if (d.midi > score.plan.current().midi) score.plan.moved(d.midi, now + HOP);
            continue;
        }
        if (d.kind == BREATH) { score.plan.released(t, true); continue; }
        if (d.kind == CARRY && score.plan.singing() && score.plan.current().end >= NEVER) { score.plan.moved(d.midi, now + HOP); continue; }
        Syllable x = d.kind == WORD ? d.s : score.haveVowel ? score.vowel : ah();
        x.midi = d.midi; x.level = d.level;
        score.vowel = ah();
        score.vowel.core[0] = x.core[size_t(x.nCore - 1)];
        score.haveVowel = true;
        score.plan.pressed(x, t);
    }
    nDone = 0;
    begun = score;
    nGiven = 0;
}

// ====================================================================== the frames
void Line::work(const Card& c) {
    if (score.plan.empty()) return;
    // a piece of work when all is well; more when what sounds comes near what is ready: a line's start, or a key
    const int ready = net.done() - frame, pieces = ready > 40 ? 1 : ready > 20 ? 2 : ready > 10 ? 4 : 8;
    for (int i = 0; i < pieces; ++i) if (!net.step(c, ear, std::max(1, frame + GOAL))) return;
}

Frame Line::frameAt(const Card& c, const Manners& m, int j) {
    if (j < 0 || score.plan.empty()) return last;
    if (net.done() <= j) { missed += j * HOP > WAITS + HOP; return last; } // (by hand, a line begins with a silence)
    near = score.plan.placeOf((j + 0.5) * HOP, std::min(near, score.plan.size() - 1));
    if (score.plan.phone(near).t0 > (j + 0.5) * HOP) near = score.plan.placeOf((j + 0.5) * HOP, score.plan.first());
    const Phone& p = score.plan.phone(near);
    const int from = std::max(0, frameFrom(p.t0));
    const int to = p.t1 >= NEVER ? from + 100000 : frameFrom(p.t1);
    Frame f;
    life.next(c, j, m.vibrato);
    f.hz = 440 * s88m::exp2(float((score.plan.pitchAt(j * HOP, &life.swing()) + double(m.bend + life.stray(c) / 100) - 69) / 12));
    dress(c, net.frame(j), m, f);
    if (isVowel(p.sound) || isNasal(p.sound)) f.voiced = 1;
    else {
        const bool rests = to - from > 2 * WINDOW;          // a long rest: its two ends are judged apart
        const int a = rests && j >= to - WINDOW ? to - WINDOW : from, b = rests ? std::min(a + WINDOW, to) : to;
        if (j >= b) f.voiced = 0;
        else {
            if (turned != near || turnedFrom != a) {
                float sure[2 * WINDOW + 1];
                int n = 0;
                const int start = std::max(a, net.done() - Net::KEPT + 40);
                while (start + n < std::min(b, net.done()) && n < 2 * WINDOW) { sure[n] = net.frame(start + n)[BINS + BANDS]; ++n; }
                turn = decide(p.sound, sure, n);
                turnedFrom = a;
                turned = start + n >= b ? near : -1;        // (not all of it was ready: judged again at the next frame)
            }
            f.voiced = turn.at(j - a) ? 1.f : 0.f;
        }
    }
    // the same, a little later: a mouth opens on its way to a note
    const int soon = std::min(j + Life::SOON, net.done() - 1);
    const Phone& then = score.plan.phone(score.plan.placeOf((soon + 0.5) * HOP, near));
    Frame later;
    later.hz = 440 * s88m::exp2(float((score.plan.pitchAt(soon * HOP) + double(m.bend) - 69) / 12));
    dress(c, net.frame(soon), m, later);
    life.opens(later.env, isNasal(then.sound), f);
    life.breathe(c, score.plan, near, j, nKeys == 0 && j > seam + 100 && (near > 0 || lines > 1), f);
    for (int i = 0; i < BANDS; ++i) f.noise[i] += m.breath * f.voiced;
    level += (p.level - level) * (level <= 0 ? 1.f : 0.3f);
    f.gain = level;
    // by hand the plan changes under her: the two are joined over four frames
    if (j >= seam && j < seam + 3 && last.voiced > 0 && f.voiced > 0) {
        const float w = float(j - seam + 1) / 4;
        for (int i = 0; i < BINS; ++i) f.env[i] = last.env[i] + (f.env[i] - last.env[i]) * w;
    }
    return f;
}

} // namespace singer
} // namespace s88
