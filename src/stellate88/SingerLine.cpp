// THE SINGER's line (SingerLine.h)
#include "SingerLine.h"
#include "Stage.h"
#include "Tract.h"

namespace s88 {
namespace singer {
namespace {
constexpr double SMALL = 0.15;              // s: a gap between two notes this short is not a rest: she sings on
constexpr double NEEDS = 1.1;               // s: how far ahead of what sounds the plan must reach
constexpr double WARMS = 0.30;              // s: she starts to work so long before a line's first frame
constexpr double BREATHES = 0.55;           // s: the silence before a line that is not her first, for a breath
constexpr double RESTS = 0.6;               // s: phrased, how a note ends hangs on a next one as near as this
constexpr double SLIPS = 0.003;             // s: a clock that is off by less has not changed
constexpr int WINDOW = 40;                  // frames at each end of a rest where the voice may still be on
constexpr double MADE_UP = 7520;            // Hz: her recordings end here
constexpr double HEARD = 7200;              // and the last level under this is still hers

Syllable resting(const Card& card) {
    Syllable s;
    s.core[0] = { card.vowel, 1, NUCLEUS };
    s.nCore = 1;
    return s;
}
// Change only the nuclei. Consonants, stress, the time of a syllable and the
// carry into another note belong to the original word.
void chooseVowel(Syllable& x, float amount) {
    if (amount == 0) return;
    const auto sound = amount < -50 ? IY : amount < 0 ? EH : amount > 50 ? UW : AO;
    for (int i = 0; i < x.nCore; ++i) if (isVowel(x.core[size_t(i)].sound)) x.core[size_t(i)].sound = sound;
}
bool sameSounds(const Syllable& a, const Syllable& b) {
    const auto same = [](const auto& x, int n, const auto& y, int m) {
        if (n != m) return false;
        for (int i = 0; i < n; ++i) if (x[size_t(i)].sound != y[size_t(i)].sound) return false;
        return true;
    };
    return same(a.onset, a.nOnset, b.onset, b.nOnset) && same(a.core, a.nCore, b.core, b.nCore) && same(a.coda, a.nCoda, b.coda, b.nCoda);
}
int frameFrom(double t) { return int(std::ceil(t / HOP - 0.5 - 1e-9)); } // the first frame that is past t
// what her recordings do not have: their last level and band, and how those over them follow from it
struct Top {
    int level = 0, band = 0;
    float fall[BINS] = {}, more[BANDS] = {};
    bool levels[BINS] = {}, bands[BANDS] = {};
    Top() {
        while (levelHz(level + 1) < HEARD) ++level;
        while (edgeHz(band + 2) <= HEARD) ++band;
        for (int i = 0; i < BINS; ++i) {
            levels[i] = levelHz(i) > MADE_UP;
            fall[i] = float(12 * s88m::log2(levelHz(i) / levelHz(level)));
        }
        for (int i = 0; i < BANDS; ++i) {
            bands[i] = edgeHz(i + 1) > 8000;
            more[i] = float(10 * s88m::log10((edgeHz(i + 1) - edgeHz(i)) / (edgeHz(band + 1) - edgeHz(band))));
        }
    }
};
const Top& theTop() { static const Top t; return t; }
} // namespace
void prepareLine() { theTop(); prepareLife(); }

// How long a key takes, and how much work may be done at once when she is behind. The net has to do NET pieces before
// its first frame, and FRAME for each. More singers take smaller shares, so they need longer: that hangs on how many the
// song has and on nothing that changes while it plays, or a song would not be sung alike in blocks of any size
struct Share { int waits, most; };
static Share shareOf(int singers) {
    constexpr int NET = 124, FRAME = 9, SHARED = 12;
    Share s { 6, std::clamp(SHARED / std::max(1, singers), 2, 8) };
    while (s.most * 12 * (s.waits - 1) < NET + FRAME * (s.waits + 1)) ++s.waits;
    return s;
}

void dress(const Card& c, const float* net, const Manners& m, Frame& f) {
    const Top& top = theTop();
    float env[BINS], noise[BANDS];
    pitched(c, f.hz, env, noise);
    for (int i = 0; i < BINS; ++i) f.env[i] = net[i] + env[i] + c.force[size_t(i)] * m.effort;
    for (int i = 0; i < BANDS; ++i) f.noise[i] = net[BINS + i] + noise[i];
    const float air = m.air > 0.001f ? 40 * s88m::log10(std::min(1.f, m.air)) : -120.f;
    for (int i = 0; i < BINS; ++i) if (top.levels[i]) f.env[i] = f.env[top.level] - top.fall[i] + std::max(air, -60.f);
    for (int i = 0; i < BANDS; ++i) if (top.bands[i]) f.noise[i] = f.noise[top.band] + top.more[i] + air;
}

const Person& person(int who) {
    //                                 size   dB   effort cents  dB    place
    static const Person ALL[CHORUS] = { { 1.f,   0,   0,    0,    0,    0 },     { 1.035f, 1.5f, -0.6f, 0.7f,  -0.8f, 0.55f },
                                        { 0.97f, -1,  0.8f, -0.8f, -0.4f, -0.6f }, { 1.06f, 2.5f, -1.f, -0.3f, -1.6f, 1 },
                                        { 0.945f, 1,  0.3f, 0.9f, -1.f, -1 },    { 1.015f, 3, -0.3f, -1.1f, -1.4f, 0.25f },
                                        { 0.985f, -1.5f, 1.f, 0.4f, -1.2f, -0.3f }, { 1.045f, 0.5f, 0.5f, -0.6f, -1.8f, 0.8f } };
    return ALL[std::clamp(who, 0, CHORUS - 1)];
}
Under shared(const float* notes, int count, int singers) {
    Under u {};
    for (int i = 0; i < std::min(singers, CHORUS); ++i) if (count > 0) u[size_t(i)] = notes[std::min(count - 1, singers < count ? i : i * count / singers)] - notes[0];
    return u;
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
    told(line->score.plan, *card, j, near, x, opens);
    line->walk.at(j, *card, x + INPUTS - WAYS, x + INPUTS - MANNERS);
}

void Line::reset() {
    nNotes = nGiven = nKeys = nDone = 0;
    down.reset();
    awake = loose = haveLatest = score.haveVowel = false;
    lines = missed = 0;
    ending = false;
    tailAt = tailEnd = 0;
    score.plan.reset();
}

// ====================================================================== what is asked of her
void Line::sung(const Note& n, const Clock& c) {
    if (nNotes == NOTES) return;
    int i = nNotes++;
    for (; i > nGiven && kept[size_t(i - 1)].note.place > n.place; --i) kept[size_t(i)] = kept[size_t(i - 1)];
    Kept& k = kept[size_t(i)];
    k = Kept();
    k.note = n;
    k.start = c.at(n.place); k.end = c.at(n.place + n.length);
}
void Line::drop(int a, int b) {
    std::copy(kept.begin() + b, kept.begin() + nNotes, kept.begin() + a);
    nNotes -= b - a;
}
void Line::stop() {
    nNotes = nGiven = nKeys = nDone = 0;
    down.reset();
    haveLatest = loose = score.haveVowel = false;
    lines = 0;
    // (what she sings next begins from nothing, so it is the same whatever she was in the middle of)
    ending = awake;
    awake = false;
}
int Line::singsWith() const {
    if (awake) return with;
    if (nDone > 0) return done[0].what == Done::PRESS ? done[0].s.note : with;
    for (int i = 0; i < nNotes; ++i) if (kept[size_t(i)].note.kind != BREATH && !mute(kept[size_t(i)])) return kept[size_t(i)].note.s.note;
    return with;
}
int Line::cues(uint64_t fromSample, int n, const Card* c, Cue* out, int capacity) const {
    if (!awake || score.plan.empty() || capacity <= 0 || rate <= 0) return 0;
    const double blockT0 = (double(fromSample) - origin) / rate;
    const double blockT1 = blockT0 + double(n) / rate;
    const int first = score.plan.first(), count = score.plan.size();
    if (first >= count) return 0;
    const int idx = score.plan.placeOf(blockT0, first);
    int k = 0;
    for (int i = idx; i < count && k < capacity; ++i) {
        const Phone& p = score.plan.phone(i);
        if (p.t0 > blockT1) break;
        if (p.t1 <= blockT0 && i + 1 < count) continue;
        const double s0 = p.t0, s1 = p.t1 >= NEVER ? blockT1 + 1.0 : p.t1;
        const uint8_t flags = uint8_t((p.stress > 0 ? 2 : 0) | (isVowel(p.sound) || isNasal(p.sound) || isNear(p.sound) ? 4 : 0));
        if (p.sound == PAU) {
            double b0 = -1, b1 = -1;
            if (const Planner::Intake* in = score.plan.intakeAt(std::max(blockT0, s0) + 0.001)) {
                b0 = in->start; b1 = in->end;
            } else if (const Planner::Intake* in2 = score.plan.intakeAt(std::min(blockT1, s1) - 0.0005)) {
                b0 = in2->start; b1 = in2->end;
            } else if (c != nullptr && rested && p.t1 < NEVER && p.t1 - p.t0 >= double(c->life.rest)) {
                const double lasts = std::min(p.t1 - p.t0 - 0.02, double(c->life.inhale));
                if (lasts > 0.01) { b0 = p.t1 - lasts; b1 = p.t1; }
            }
            if (b0 >= 0 && b1 > b0 && b1 > blockT0 && b0 < blockT1) {
                if (b0 > blockT0 && b0 > s0 && k < capacity)
                    out[k++] = { PAU, 0, float(s0 - blockT0), float(b0 - blockT0) };
                if (k < capacity)
                    out[k++] = { PAU, 1, float(b0 - blockT0), float(b1 - blockT0) };
                if (b1 < blockT1 && b1 < s1 && k < capacity)
                    out[k++] = { PAU, 0, float(b1 - blockT0), float(s1 - blockT0) };
                continue;
            }
        }
        out[k++] = { p.sound, flags, float(s0 - blockT0), float(s1 - blockT0) };
        if (s1 >= blockT1) break;
    }
    return k;
}

void Line::hush() {
    nKeys = nDone = nGiven = 0;
    down.reset();
    awake = loose = haveLatest = ending = false;
    tailAt = tailEnd = 0;
}
// What is left of this frame and one more, going down to nothing
void Line::fade(const Pulse& c, const Studio& s) {
    ending = false;
    tailAt = tailEnd = 0;
    if (frame < 0 || leader.last.gain <= 0) return;
    const double span = rate * HOP, start = origin + (frame + 1) * span;
    for (; played < held; ++played, ++tailEnd) for (int side = 0; side < 2; ++side) tail[side][size_t(tailEnd)] = samples[side][size_t(played)];
    const int more = std::min(int(span), int(tail[0].size()) - tailEnd);
    for (int who = 0; who < group; ++who) throat(who).sound.next(s, throat(who).last);
    float* const to[2] = { &tail[0][size_t(tailEnd)], &tail[1][size_t(tailEnd)] };
    sings(c, s, wide, to, more, std::max(0.0, std::ceil(start - 1e-6) - start));
    tailEnd += more;
    for (int i = 0; i < tailEnd; ++i) for (auto& side : tail) side[size_t(i)] *= 1 - float(i + 1) / float(tailEnd);
}
void Line::release(const Studio& s, float* left, float* right, int n, float l, float r) {
    if (!ending) stop();
    if (ending) fade(pulse, s);
    for (int i = 0; i < n && tailAt < tailEnd; ++i, ++tailAt) {
        left[i] += tail[0][size_t(tailAt)] * l;
        right[i] += tail[1][size_t(tailAt)] * r;
    }
}
void Line::press(int key, float midi, float loud, Kind kind, const Syllable& s) {
    down.set(size_t(key & 127));
    if (nDone < DONE) done[size_t(nDone++)] = { Done::PRESS, key & 127, midi, loud, kind, s };
}
void Line::lift(int key) {
    if (!down[size_t(key & 127)]) return;   // (a song's own note coming up: nothing to do with a hand)
    down.reset(size_t(key & 127));
    if (nDone < DONE) done[size_t(nDone++)] = { Done::LIFT, key & 127, 60, 1, WORD, Syllable() };
    else loose = true;
}
void Line::letGo() {
    if (down.none()) return;
    down.reset();
    loose = true;
}
void Line::heed(const Clock& c, double now, uint32_t mutes) {
    bool moved = mutes != muted;
    muted = mutes;
    if (!awake) { // (nobody may be asking for her sound: what is over is not kept)
        int over = 0;
        while (over < nNotes && kept[size_t(over)].end <= now) ++over;
        drop(0, over);
    }
    const double slips = SLIPS * rate;
    const auto off = [&](const Kept& k) {
        return (&k != &latest && k.start > now && std::fabs(c.at(k.note.place) - k.start) > slips) || (k.end > now && std::fabs(c.at(k.note.place + k.note.length) - k.end) > slips);
    };
    bool slid = haveLatest && off(latest);
    for (int i = 0; i < nNotes && !slid; ++i) slid = off(kept[size_t(i)]);
    if (slid) {
        const auto set = [&](Kept& k) { k.start = c.at(k.note.place); k.end = c.at(k.note.place + k.note.length); };
        for (int i = 0; i < nNotes; ++i) set(kept[size_t(i)]);
        if (haveLatest) latest.end = c.at(latest.note.place + latest.note.length);
    }
    moved = moved || slid;
    if (moved && awake && nKeys == 0) again();
}
void Line::forget(double step, int track) {
    int to = 0, given = nGiven;
    for (int i = 0; i < nNotes; ++i) {
        const Note& n = kept[size_t(i)].note;
        if (n.step >= step - 1e-6 && (track < 0 || n.track == track)) { nGiven -= i < given; continue; }
        if (to != i) kept[size_t(to)] = kept[size_t(i)];
        ++to;
    }
    nNotes = to;
    bool gone = nGiven < given;
    if (haveLatest && latest.note.step >= step - 1e-6 && (track < 0 || latest.note.track == track)) { // (begun a moment early)
        haveLatest = false;
        gone = true;
    }
    if (awake && gone) again();
}

// ====================================================================== her clock
void Line::wake(double at, const Kept* first) {
    origin = at;
    awake = true;
    score.plan.reset();
    begun = score;
    nGiven = 0;
    haveLatest = false;
    net.reset();
    // her dice are the place's: a line is sung the same whatever came before it, and otherwise the next time round
    uint32_t seed = 0x5106u;
    ++lines;
    if (first == nullptr) seed += uint32_t(lines) * 7919u;
    else {
        seed += uint32_t(std::lround(first->note.step * 48)) * 7919u + uint32_t(first->note.track) * 104729u;
        seed = seed * 31 + uint32_t(first->note.midi * 8);
        with = first->note.s.note;
    }
    rises = 0;
    rested = false;
    for (int i = 0; i < nNotes; ++i) { kept[size_t(i)].heard = false; kept[size_t(i)].off = 0; kept[size_t(i)].soonest = NOT_YET; }
    walk.reset(seed);
    for (int who = 0; who < (others != nullptr ? CHORUS : 1); ++who) seat(who, seed);
    score.plan.lively(chance = seed);
    begun.plan.lively(seed);
    notes = 0;
    ear.near = 0;
    ear.last = -1;
    seam = -1000;
    played = held = 0;
}

// One of them, ready to begin
void Line::seat(int who, uint32_t seed) {
    Throat& t = throat(who);
    const uint32_t dice = seed + uint32_t(who) * 15485863u;
    t.sound.reset(dice);
    t.life.reset(dice);
    t.near = t.behind = 0;
    t.turned = -1;
    t.off = t.level = 0;
    t.last = Frame();
    t.last.voiced = 0;
    for (float& b : t.last.noise) b = FLOOR;
    if (who == 0) return;
    t.life.apart(double(who) * 0.381966, 0.25);
    for (int i = 0; i < BINS; ++i) t.from[size_t(i)] = float(binOf(levelHz(i) / double(person(who).size)));
}
void Line::room(double sampleRate) {
    const size_t span = size_t(std::ceil(sampleRate * HOP)) + 2;
    if (single.size() >= span) return;
    for (auto& x : samples) x.assign(span, 0.f);
    for (auto& x : tail) x.assign(2 * span, 0.f);
    for (auto& x : roomSend) x.assign(span, 0.f);
    spatialLeft.resize(span);
    spatialRight.resize(span);
    spatialFeed.resize(span);
    single.assign(span, 0.f);
}
void Line::company() {
    if (made) return;
    made = std::make_unique<Others>();
    waiting.store(made.get(), std::memory_order_release);
}

void Line::add(const Card& c, const Studio& s, const Manners& m, float* left, float* right, int n, uint64_t clock, int singers, bool begunBefore) {
    rate = s.rate;
    if (others == nullptr && (others = waiting.load(std::memory_order_acquire)) != nullptr) for (int who = 1; who < CHORUS; ++who) seat(who, chance);
    group = others != nullptr ? std::clamp(m.singers, 1, CHORUS) : 1;
    wide = m.wide;
    vowel = m.vowel;
    const Share share = shareOf(singers);
    waits = share.waits; most = share.most;
    score.plan.set(&c.habits, m.lead, m.vibrato);
    begun.plan.set(&c.habits, m.lead, m.vibrato);
    ear.line = this;
    ear.card = &c;
    ear.opens = m.opens;
    const double span = rate * HOP;
    if (clock != heardTo && (awake || fades())) hush(); // (the track was away: the time between is not made up for)
    heardTo = clock + uint64_t(n);
    if (ending) fade(c, s);
    for (int j = 0; j < n && tailAt < tailEnd; ++j, ++tailAt) { left[j] += tail[0][size_t(tailAt)]; right[j] += tail[1][size_t(tailAt)]; }
    int i = 0;
    while (i < n) {
        const double now = double(clock) + i;
        if (!awake) { // when does she start? before the first note, by its consonants and a silence
            if (nDone > 0) { wake(now, nullptr); piece = 0; }
            else {
                int k = 0;
                while (k < nNotes && kept[size_t(k)].end <= now + 2 * waits * span) ++k;
                drop(0, k);
                for (k = 0; k < nNotes && (kept[size_t(k)].note.kind == BREATH || mute(kept[size_t(k)])); ++k) {}
                if (k == nNotes) return;
                const Kept& start = kept[size_t(k)];
                Planner first;
                first.set(&c.habits, m.lead, Vibrato());
                Syllable x = start.note.kind == WORD ? start.note.s : resting(*ear.card);
                chooseVowel(x, vowel);
                x.start = 10; x.end = 11;
                first.push(x);
                const double entry = start.start - ((lines > 0 ? BREATHES : LEAD) + 10 - first.phone(0).t1) * rate, begins = entry - WARMS * rate;
                if (now < begins) { i += int(std::min(double(n - i), std::ceil(begins - now))); continue; }
                const bool time = begunBefore || entry >= now + waits * span;
                wake(time ? entry : now + waits * span, &start);
                rested = time && lines > 1; // (no breath before her first word in the song)
                if (time && entry < now) rises = int(span); // (let in while she sings already)
                piece = long(std::floor(((begunBefore ? std::min(begins, now) : now) - origin) / span * PIECES));
            }
        }
        // the next piece of work, and the sound up to it
        const double next = origin + double(piece) * span / PIECES;
        if (now >= next - 1e-6) {
            if (piece % PIECES == 0) { frame = int(piece / PIECES); tick(c, s, m, now); if (!awake) continue; }
            work(c);
            ++piece;
            continue;
        }
        const int to = std::min(n, i + std::max(1, int(std::ceil(next - now - 1e-6))));
        for (; i < to; ++i) if (played < held) {
            const float x = rises > 0 ? 1 - float(rises--) / float(span) : 1;
            left[i] += samples[0][size_t(played)] * x; right[i] += samples[1][size_t(played)] * x;
            if (sending && m.spatial && m.spatial->roomL && m.spatial->roomR) {
                m.spatial->roomL[i] += roomSend[0][size_t(played)] * x;
                m.spatial->roomR[i] += roomSend[1][size_t(played)] * x;
            }
            ++played;
        }
    }
}

void Line::tick(const Card& c, const Studio& s, const Manners& m, double clock) {
    const double now = frame * HOP;
    if (nDone > 0 || loose) byHand(now, m);
    take(now, c);
    if (score.plan.changed < NEVER) {
        // (what is about to sound stays as it was, while the rest is worked out again)
        net.again(std::max(0, int(score.plan.changed / HOP)), frame + waits);
        for (int who = 0; who < group; ++who) throat(who).turned = -1;
        score.plan.changed = NEVER;
    }
    // nothing more to sing, and the last of it has gone
    if (!score.plan.singing() && nKeys == 0 && now > score.plan.busyUntil() + 0.3 && nNotes == 0) { awake = false; return; }
    for (int who = 0; who < group; ++who) { Throat& t = throat(who); t.last = frameAt(c, m, frame + 1, who); t.sound.next(s, t.last); }
    // the whole frame's samples now, handed on as blocks ask for them: so they are the same in blocks of any size
    const double span = rate * HOP, start = origin + frame * span;
    const int first = int(std::ceil(start - 1e-6) - std::ceil(origin - 1e-6)), end = int(std::ceil(start + span - 1e-6) - std::ceil(origin - 1e-6));
    held = std::min(end - first, int(samples[0].size()));
    played = std::clamp(int(clock - std::ceil(start - 1e-6)), 0, held); // (0, but for a line that should have begun before)
    float* const to[2] = { samples[0].data(), samples[1].data() };
    pulse = c;
    sings(c, s, m.wide, to, held, std::max(0.0, std::ceil(start - 1e-6) - start), m.spatial);
}
// n samples of the frame that sounds, everybody's. One alone is the same on both sides
void Line::sings(const Pulse& c, const Studio& s, float stand, float* const* to, int n, double into, const VoiceSpatial* sp) {
    std::fill_n(to[0], n, 0.f);
    sending = sp != nullptr && sp->stage != nullptr && sp->space != nullptr && sp->places != nullptr && sp->nPlaces > 0;
    if (sending) {
        for (auto& send : roomSend) std::fill_n(send.begin(), n, 0.f);
        std::fill_n(to[1], n, 0.f);
        const float all = group > 1 ? 1.15f / std::sqrt(float(group)) : 1.f;
        float *sL = spatialLeft.data(), *sR = spatialRight.data(), *feed = spatialFeed.data();
        for (int who = 0; who < group; ++who) {
            std::fill_n(single.begin(), n, 0.f);
            throat(who).sound.add(s, c, single.data(), n, into);
            const float gain = who == 0 ? all : all * s88m::pow(10.f, person(who).level / 20);
            for (int i = 0; i < n; ++i) sL[i] = sR[i] = single[size_t(i)] * gain;
            const int slot = who % sp->nPlaces;
            if (slot < int(sp->stage->at.size())) {
                const VoicePlace& vp = sp->places[slot];
                float sx = vp.x, sy = vp.height, sz = vp.depth;
                if (vp.lfo.on()) {
                    float dx, dy, dz; spaceLfoAt(vp.lfo, sp->beats, sp->sec, dx, dy, dz);
                    sx = std::clamp(sx + dx, -100.f, 100.f); sy = std::clamp(sy + dy, -100.f, 100.f); sz = std::clamp(sz + dz, 0.f, 100.f);
                }
                StageSource& src = sp->stage->at[size_t(slot)];
                src.process(*sp->space, sx, sz, true, sL, sR, feed, n, 0, sy);
                if (src.standing()) src.give(feed, 1.f, roomSend[0].data(), roomSend[1].data(), n);
            }
            for (int i = 0; i < n; ++i) { to[0][i] += sL[i]; to[1][i] += sR[i]; }
        }
        return;
    }
    leader.sound.add(s, c, to[0], n, into);
    if (group == 1) { std::copy_n(to[0], n, to[1]); return; }
    const float all = 1.15f / std::sqrt(float(group)); // (they are not in step, so their powers add up)
    for (int i = 0; i < n; ++i) to[0][i] = to[1][i] = to[0][i] * all;
    for (int who = 1; who < group; ++who) {
        const float place = person(who).place * stand, gain = all * s88m::pow(10.f, person(who).level / 20);
        const float l = gain * std::min(1.f, 1 - place), r = gain * std::min(1.f, 1 + place);
        std::fill_n(single.begin(), n, 0.f);
        throat(who).sound.add(s, c, single.data(), n, into);
        for (int i = 0; i < n; ++i) { to[0][i] += single[size_t(i)] * l; to[1][i] += single[size_t(i)] * r; }
    }
}

// ====================================================================== the song's notes, as they come near
void Line::give(Score& to, const Kept& k) const {
    const Note& n = k.note;
    if (n.kind == BREATH || mute(k)) return;                // (a breath is a rest)
    // (`beat` is where the note is written, `start` where she takes it: phrased, the plan is made from both)
    const bool late = when(k) > seconds(k.start) + k.off, phrased = n.s.read.on() && !late;
    const double start = when(k), beat = phrased ? seconds(k.start) : start, end = std::max(seconds(k.end), beat + (k.soonest > NOT_YET ? 0.1 : 0.05));
    Planner& plan = to.plan;
    if (plan.singing()) {
        const Syllable& l = plan.current();
        if (beat < l.beat() + 0.02) return;                 // (a chord: she sings its first note, the highest)
        // a small gap, or two notes over each other: she sings the first until the second
        if (beat - l.end < SMALL) plan.carryTo(beat);
    }
    // (a tune with no words: each phrase of it, and each pattern, is an ah of its own)
    const bool anew = n.s.read.begins() && plan.singing() && plan.current().wordless;
    if (n.kind == CARRY && !anew && plan.singing() && beat - plan.current().end <= GAP) { plan.carry(start, end, n.midi, &n.s); return; }
    Syllable x = n.kind == WORD ? n.s : to.haveVowel ? to.vowel : resting(*ear.card);
    x.start = start; x.late = start - beat; x.read = n.s.read; x.end = end; x.midi = n.midi; x.level = n.level; x.note = n.s.note; x.wordless = n.kind != WORD;
    to.vowel = resting(*ear.card);
    to.vowel.core[0] = x.core[size_t(x.nCore - 1)];
    to.haveVowel = true;
    chooseVowel(x, vowel);
    plan.push(x);
}
// The end of what she sings, once no note is near that would change it, and so much of the plan as the net may ask for
void Line::goOn(double now, bool full) {
    Planner& plan = score.plan;
    if (plan.singing() && !full && now + AHEAD > plan.current().end + (plan.current().read.on() ? RESTS : SMALL) + 0.01) plan.rest();
    plan.provide(now + NEEDS);
}
void Line::take(double now, const Card& card) {
    if (nKeys > 0) { // the hands have her: the song goes by
        int over = 0;
        while (over < nNotes && seconds(kept[size_t(over)].start) <= now) ++over;
        drop(0, over);
        return;
    }
    Planner& plan = score.plan;
    bool full = false;
    for (; nGiven < nNotes; ++nGiven) {
        Kept& k = kept[size_t(nGiven)];
        const double start = seconds(k.start), end = std::max(seconds(k.end), start + 0.05);
        if (start > now + AHEAD) break;
        // no room for more sounds until some have been sung
        full = plan.size() - std::max(leader.near, plan.first()) + 4 * Syllable::MOST > Planner::KEPT;
        if (full) break;
        if (!k.heard && k.note.s.read.on()) { k.off = k.note.s.read.late; k.heard = true; from = start; ++notes; }
        if (!k.heard && k.note.kind != BREATH && !mute(k)) { // a little off the beat, but for a line's first note
            const double least = std::min(notes > 0 ? start - from : end - start, end - start);
            const double reach = std::min(double(card.life.furthest), double(card.life.pace) * least * 2);
            from = start;
            if (notes++ > 0 && reach > 0 && card.habits.steps <= 0)
                k.off = std::max(-reach, std::min(reach, std::min(double(card.life.beat), reach / 2) * double(chanceOf(chance, 99, uint32_t(notes)))));
            k.heard = true;
        }
        if (when(k) < now + waits * HOP) k.soonest = now + waits * HOP;
        give(score, k);
    }
    goOn(now, full);
    int k = 0;
    for (; k < nGiven && when(kept[size_t(k)]) <= now; ++k) {
        if (kept[size_t(k)].note.kind == BREATH || mute(kept[size_t(k)])) continue;
        if (haveLatest) give(begun, latest);
        latest = kept[size_t(k)];
        haveLatest = true;
    }
    drop(0, k);
    nGiven -= k;
}
// The score once more, from what had begun and the notes since
void Line::again() {
    struct Phoned { double t0, t1; uint8_t sound; };
    std::array<Phoned, Planner::KEPT> was;  // (the old plan's phones, to see from where the new one differs)
    const int oldFirst = score.plan.first(), oldSize = score.plan.size();
    const double oldEnd = score.plan.busyUntil(), oldChanged = score.plan.changed;
    for (int i = oldFirst; i < oldSize; ++i) was[size_t(i - oldFirst)] = { score.plan.phone(i).t0, score.plan.phone(i).t1, score.plan.phone(i).sound };
    score = begun;
    if (haveLatest) give(score, latest);
    const double now = frame * HOP;
    for (int i = 0; i < nGiven; ++i) {
        if (when(kept[size_t(i)]) < now) kept[size_t(i)].soonest = now + waits * HOP;
        give(score, kept[size_t(i)]);
    }
    goOn(now); // (as the old one has gone on, or the two would part where it did)
    // the same up to where the two plans part
    const Planner& b = score.plan;
    const auto a = [&](int i) -> const Phoned& { return was[size_t(i - oldFirst)]; };
    const auto same = [&](int i) { return std::fabs(a(i).t1 - b.phone(i).t1) < 1e-6 && a(i).sound == b.phone(i).sound; };
    int i = std::max(oldFirst, b.first());
    while (i < oldSize && i < b.size() && same(i)) ++i;
    const double parts = i < oldSize ? (i < b.size() ? std::min(a(i).t1, b.phone(i).t1) : a(i).t0) : oldEnd;
    score.plan.changed = std::min(oldChanged, parts - 0.1);
}

void Line::byHand(double now, const Manners& m) {
    bool acted = false;
    for (int i = 0; i < nDone; ++i) {
        const Done& d = done[size_t(i)];
        const double t = now + waits * HOP;
        seam = frame + waits;
        int at = 0;
        while (at < nKeys && keys[size_t(at)].key != d.key) ++at;
        if (at < nKeys) { std::copy(keys.begin() + at + 1, keys.begin() + nKeys, keys.begin() + at); --nKeys; }
        else if (d.what == Done::LIFT) continue;
        acted = true;
        if (d.what == Done::LIFT) {
            if (nKeys == 0) score.plan.released(t, true);
            else if (group > 1) chordNow(now + HOP);
            else if (at == nKeys) score.plan.moved(keys[size_t(nKeys - 1)].midi, now + HOP); // (back to the key still held)
            continue;
        }
        const bool legato = nKeys > 0;
        if (nKeys == KEYS) { std::copy(keys.begin() + 1, keys.end(), keys.begin()); --nKeys; }
        keys[size_t(nKeys++)] = { d.key, d.midi, d.s.under };
        // keys struck together are a chord: she takes the highest, and one syllable
        if (legato && score.plan.singing() && score.plan.current().start > now) {
            if (group > 1) { chordNow(now + HOP); continue; }
            if (d.midi > score.plan.current().midi) score.plan.moved(d.midi, now + HOP);
            continue;
        }
        if (d.kind == BREATH) { score.plan.released(t, true); continue; }
        if (d.kind == CARRY && score.plan.singing() && score.plan.current().end >= NEVER) { score.plan.moved(d.midi, now + HOP); continue; }
        Syllable x = d.kind == WORD ? d.s : score.haveVowel ? score.vowel : resting(*ear.card);
        x.midi = d.midi; x.level = d.level;
        x.under = {};
        if (group > 1) x.midi = chordOf(x.under);
        if (m.phrasing > 0) {
            repeats = struck > 0 && d.kind == WORD && sameSounds(x, lastSaid) ? repeats + 1 : 0;
            if (struck++ == 0) tune = d.midi;
            bool stress = false;
            for (int k = 0; k < x.nCore; ++k) stress = stress || x.core[size_t(k)].stress > 0;
            x.read = atOnce(m.style, double(m.phrasing), chance, struck, double(d.midi - tune), stress, repeats);
            tune += (d.midi - tune) * 0.15f;
            lastSaid = x;
        }
        score.vowel = resting(*ear.card);
        score.vowel.core[0] = x.core[size_t(x.nCore - 1)];
        score.haveVowel = true;
        chooseVowel(x, vowel);
        score.plan.pressed(x, t);
    }
    nDone = 0;
    if (loose) { // (more came up than she was told of: the keys say which)
        loose = false;
        const int had = nKeys;
        nKeys = 0;
        for (int i = 0; i < had; ++i) if (down[size_t(keys[size_t(i)].key)]) keys[size_t(nKeys++)] = keys[size_t(i)];
        if (nKeys == 0 && had > 0) { score.plan.released(now + waits * HOP, true); seam = frame + waits; acted = true; }
    }
    if (!acted) return;
    begun = score; // (the song's notes that were planned are not any more, and wait until the hands let go)
    nGiven = 0;
    haveLatest = false;
}

// A group shares the keys that are down. The top one's note, and the others' from it
float Line::chordOf(Under& chord) const {
    if (nKeys == 1) { chord = keys[0].under; return keys[0].midi; }
    std::array<float, KEYS> tones;
    for (int i = 0; i < nKeys; ++i) tones[size_t(i)] = keys[size_t(i)].midi;
    std::sort(tones.begin(), tones.begin() + nKeys, std::greater<float>());
    chord = shared(tones.data(), nKeys, group);
    return tones[0];
}
void Line::chordNow(double when) {
    Under chord;
    const float top = chordOf(chord);
    score.plan.moved(top, when, chord);
}

// ====================================================================== the frames
void Line::work(const Card& c) {
    if (score.plan.empty()) return;
    // a piece of work when all is well; more when what sounds comes near what is ready: a line's start, or a key
    const int ready = net.done() - frame, pieces = std::min(most, ready > 32 ? 1 : ready > 20 ? 2 : ready > 10 ? 4 : 8);
    for (int i = 0; i < pieces; ++i) if (!net.step(c, ear, std::max(1, frame + GOAL))) return;
}

// The frame of the plan that one of a group is at. Everybody comes to a note at a moment of their own, up to 30 ms before
// the first singer and 60 after, another on each note; and goes there no faster than half of the time that passes
int Line::timeOf(const Manners& m, int j, int who) {
    Throat& one = throat(who);
    if (who == 0) return j;
    if ((j + who) % 2 == 0) {
        const int at = score.plan.placeOf((j - one.behind + 0.5) * HOP, score.plan.first());
        const float dice = std::fabs(chanceOf(chance, 97, uint32_t(score.plan.phone(at).note)));
        const float place = float((who * 3 + int(dice * 100)) % (CHORUS - 1)) / (CHORUS - 2); // (no two of seven at one moment)
        const int means = int(std::lround(double(std::min(1.f, 2 * m.scatter) * (18 * place - 6))));
        one.behind += (means > one.behind) - (means < one.behind);
    }
    return std::clamp(j - one.behind, 0, net.done() - 1);
}

// The tenor loses much of his first two formants between short vowels.
// Carry some energy across the voiced constriction, including its edges.
// Only use frames available in the net's ring. Leave the noise and stops alone.
static void linkVowels(const Planner& plan, int near, const Net& net, int j, Frame& f) {
    const Phone& p = plan.phone(near);
    const double t = (j + 0.5) * HOP;
    if (p.sound == AH && !p.stress) {
        const float edge = float(std::clamp(std::min(t - p.t0, p.t1 - t) / 0.06, 0.0, 1.0));
        for (int i = 0; i < BINS; ++i)
            f.env[i] += 5 * edge * std::max(0.f, 1 - std::fabs(float(i) - 22) / 17);
    }
    if (!isNasal(p.sound) && !isVowel(p.sound) && p.sound != DH) return;
    float amount = 0;
    for (int k = std::max(near - 1, plan.first()); k <= std::min(near + 1, plan.size() - 1); ++k) {
        const Phone& q = plan.phone(k);
        if ((!isNasal(q.sound) && q.sound != DH) || q.t1 - q.t0 > 0.18) continue;
        // Only between vowels, with at most two consonants between them.
        const int a = plan.around(k - 1).sound, b = plan.around(k + 1).sound;
        if (!(isVowel(a) || (isNasal(a) && isVowel(plan.around(k - 2).sound)))) continue;
        if (!(isVowel(b) || (b == DH && isVowel(plan.around(k + 2).sound)))) continue;
        const double distance = std::max(q.t0 - t, t - q.t1);
        const float weight = float(std::clamp(0.85 - distance / 0.06, 0.0, 1.0));
        amount = std::max(amount, weight * (q.sound == DH ? 1.15f : b == DH ? 0.85f : 0.55f));
    }
    const int radius = std::min({ 14, j, j + Net::FRAMES - net.done(), net.done() - j - 1 });
    if (amount <= 0 || radius <= 0) return;
    const float* before = net.frame(j - radius);
    const float* after = net.frame(j + radius);
    const float* now = net.frame(j);
    for (int i = 0; i < BINS; ++i) {
        const float carry = std::clamp((before[i] + after[i]) * 0.5f - now[i], 0.f, 18.f);
        f.env[i] += std::clamp((float(i) - 8) / 6, 0.f, 1.f) * amount * carry;
    }
}

Frame Line::frameAt(const Card& c, const Manners& m, int heard, int who) {
    Throat& one = throat(who);
    Frame& last = one.last;
    Life& life = one.life;
    int& near = one.near;
    if (heard < 0 || score.plan.empty()) return last;
    if (net.done() <= heard) { missed += who == 0 && heard > waits + 1; return last; } // (by hand, a line begins with a silence)
    const int j = timeOf(m, heard, who);
    const Person& self = person(who);
    const double leans = who == 0 ? 1 : 0.5 + 0.12 * (who % 4);
    near = score.plan.placeOf((j + 0.5) * HOP, std::min(near, score.plan.size() - 1));
    if (score.plan.phone(near).t0 > (j + 0.5) * HOP) near = score.plan.placeOf((j + 0.5) * HOP, score.plan.first());
    const Phone& p = score.plan.phone(near);
    if (p.note >= 0) with = p.note;
    const int begins = std::max(0, frameFrom(p.t0));
    const int to = p.t1 >= NEVER ? begins + 100000 : frameFrom(p.t1);
    Frame f;
    Vibrato v = m.vibrato;
    v.rate *= 1 + 0.12f * self.tune;      // (a group's vibratos are not one)
    life.next(c, heard, v);
    if (who > 0) { // (in tune as singers are: never quite, and on each sound a little otherwise)
        const float means = m.detune * (0.5f * self.tune + 0.5f * chanceOf(chance + uint32_t(who), 96, c.habits.steps > 0 ? 0 : uint32_t(near)));
        one.off += (means - one.off) * 0.08f;
    }
    f.hz = 440 * s88m::exp2(float((score.plan.pitchAt(j * HOP, &life.swing(), who, leans, m.precise) + double(m.bend + ((m.precise ? 0.f : life.stray(c)) + one.off) / 100) - 69) / 12));
    Manners own = m;
    if (who > 0) own.effort += self.effort * m.unlike;
    if (m.one > 0) own.effort += life.leans(c); // (he presses more, and less, along a held note: it is not one tone)
    dress(c, net.frame(j), own, f);
    f.spread = m.spread;
    if (c.who != SOPRANO) {
        const float low = std::clamp((350.f - f.hz) / 150.f, 0.f, 1.f);
        f.spread += low * (c.who == BASS ? 0.06f : 0.12f);
        // Small timing differences between closures. The oscillator still
        // integrates one continuous pitch for every partial.
        f.hz *= 1 + low * 0.003f * chanceOf(chance, 110 + uint32_t(who), uint32_t(heard));
    }
    if (isVowel(p.sound) || isNasal(p.sound)) f.voiced = 1;
    else {
        const bool rests = to - begins > 2 * WINDOW;          // a long rest: its two ends are judged apart
        const int a = rests && j >= to - WINDOW ? to - WINDOW : begins, b = rests ? std::min(a + WINDOW, to) : to;
        if (j >= b) f.voiced = 0;
        else {
            if (one.turned != near || one.turnedFrom != a) {
                float sure[2 * WINDOW + 1];
                int n = 0;
                const int start = std::max(a, net.done() - Net::SURE);
                while (start + n < std::min(b, net.done()) && n < 2 * WINDOW) { sure[n] = net.sure(start + n); ++n; }
                one.turn = decide(p.sound, sure, n);
                one.turnedFrom = a;
                one.turned = start + n >= b ? near : -1;        // (not all of it was ready: judged again at the next frame)
            }
            f.voiced = one.turn.at(j - a) ? 1.f : 0.f;
        }
    }
    // the same, a little later: a vowel passes into the next as a mouth does
    const int soon = std::min(j + Life::SOON, net.done() - 1);
    const Phone& then = score.plan.phone(score.plan.placeOf((soon + 0.5) * HOP, near));
    Frame later;
    later.hz = 440 * s88m::exp2(float((score.plan.pitchAt(soon * HOP, nullptr, who) + double(m.bend) - 69) / 12));
    dress(c, net.frame(soon), Manners(), later);
    if (m.one > 0 && isVowel(p.sound)) {
        const double edge = std::min(j - begins, to - j) * HOP;
        Life::home(c, p.sound, m.opens, m.one * float(std::min(1.0, std::max(0.0, edge / 0.06))), f);
    }
    life.climbs(c, later.env, then.sound, f);
    if (c.who == TENOR && f.voiced > 0) linkVowels(score.plan, near, net, j, f);
    const bool shaped = m.throat != 1.f || m.open != 0.f || m.tongue != 0.f;
    if (who > 0 || c.throat != 1 || shaped) {
        float as[BINS];
        std::copy_n(f.env, BINS, as);
        const float ratio = c.throat * m.throat;
        for (int i = 0; i < BINS; ++i) {
            float base;
            if (!shaped) base = c.throat == 1 ? float(i) : c.warp[size_t(i)];
            else {
                double hz = levelHz(i) * double(ratio);
                if (m.open != 0.f) {
                    const float d1 = (float(i) - 16.5f) / 5.5f;
                    hz *= double(s88m::exp2(-0.34f * m.open * s88m::exp(-d1 * d1)));
                }
                if (m.tongue != 0.f) {
                    const float d2 = (float(i) - 33.0f) / 6.5f;
                    hz *= double(s88m::exp2(-0.32f * m.tongue * s88m::exp(-d2 * d2)));
                }
                base = float(binOf(hz));
            }
            const float x = who == 0 ? base : base + (one.from[size_t(i)] - float(i)) * m.unlike;
            const int k = std::clamp(int(x), 0, BINS - 2);
            f.env[i] = as[k] + (as[k + 1] - as[k]) * std::min(1.f, std::max(0.f, x - float(k)));
        }
    }
    if (m.nasal > 0.f && f.voiced > 0.f) {
        for (int i = 0; i < BINS; ++i) {
            const float dm = (float(i) - 9.0f) / 3.2f, dn = (float(i) - 25.0f) / 4.0f;
            f.env[i] += m.nasal * (3.5f * s88m::exp(-dm * dm) - 4.5f * s88m::exp(-dn * dn));
        }
    }
    if (m.clean && p.sound == PAU && f.voiced == 0) for (float& b : f.noise) b -= std::min(40.f, 7.f * float(j - begins + 1));
    life.breathe(c, score.plan, near, j, nKeys == 0 && j > seam + 100 && (near > 0 || rested), f);
    for (int i = 0; i < BANDS; ++i) f.noise[i] += (m.breath + self.breath * m.unlike) * f.voiced;
    one.level += (p.level - one.level) * (one.level <= 0 ? 1.f : 0.3f);
    f.gain = one.level;
    // by hand the plan changes under her: the two are joined over four frames
    if (j >= seam && j < seam + 3 && last.voiced > 0 && f.voiced > 0) {
        const float w = float(j - seam + 1) / 4;
        for (int i = 0; i < BINS; ++i) f.env[i] = last.env[i] + (f.env[i] - last.env[i]) * w;
    }
    return f;
}

bool Line::sightNow(const Manners& m, uint8_t& sound, float& voiced, float& f1, float& f2, float* area, float& velum) const {
    if (!awake || score.plan.empty() || leader.last.gain <= 0.005f) return false;
    const int idx = std::clamp(leader.near, score.plan.first(), score.plan.size() - 1);
    const Phone& p = score.plan.phone(idx);
    sound = p.sound;
    voiced = leader.last.voiced;
    // Map ARPAbet phone to Story's (q1, q2) vowel posture + physiological constriction.
    struct TractPosture { float cx = 0.9f, ca = 1.5f, cw = 0.f, cx2 = 0.4f, ca2 = 1.5f, cw2 = 0.f, lips = 0.f, velum = 0.f; };
    TractPosture post;
    int vq = 12; // AX neutral default
    switch (p.sound) {
    case IY: case Y: vq = 0; break;
    case IH: vq = 1; break;
    case EY: vq = 2; break;
    case EH: vq = 3; break;
    case AE: vq = 4; break;
    case AA: case AY: case AW: vq = 5; break;
    case AO: case OY: vq = 6; break;
    case OW: vq = 7; post.lips = 0.45f; break;
    case UH: vq = 8; post.lips = 0.4f; break;
    case UW: case W: vq = 9; post.lips = 0.72f; break;
    case AH: vq = 10; break;
    case ER: case R: vq = 11; break;
    default: vq = 12; break;
    }
    switch (p.sound) {
    case P: case B: post.cx = 0.99f; post.ca = 0.02f; post.cw = 1.f; post.lips = 0.9f; break;
    case M: post.cx = 0.99f; post.ca = 0.02f; post.cw = 1.f; post.lips = 0.9f; post.velum = 1.1f; break;
    case F: case V: post.cx = 0.95f; post.ca = 0.14f; post.cw = 0.9f; break;
    case TH: case DH: post.cx = 0.89f; post.ca = 0.18f; post.cw = 0.85f; break;
    case T: case D: post.cx = 0.83f; post.ca = 0.02f; post.cw = 1.f; break;
    case N: post.cx = 0.83f; post.ca = 0.02f; post.cw = 1.f; post.velum = 1.1f; break;
    case S: case Z: post.cx = 0.84f; post.ca = 0.12f; post.cw = 0.95f; break;
    case SH: case ZH: case CH: case JH: post.cx = 0.76f; post.ca = 0.16f; post.cw = 0.9f; post.lips = 0.35f; break;
    case K: case G: post.cx = 0.54f; post.ca = 0.02f; post.cw = 1.f; break;
    case NG: post.cx = 0.54f; post.ca = 0.02f; post.cw = 1.f; post.velum = 1.1f; break;
    case L: post.cx = 0.82f; post.ca = 0.32f; post.cw = 0.75f; break;
    case R: post.cx = 0.74f; post.ca = 0.40f; post.cw = 0.65f; post.cx2 = 0.30f; post.ca2 = 0.55f; post.cw2 = 0.5f; break;
    default: break;
    }
    float q1 = tract::VOWEL_Q[vq].q1, q2 = tract::VOWEL_Q[vq].q2;
    if (m.open != 0.f || m.tongue != 0.f) {
        float g1 = 0, g2 = 0;
        if (m.open != 0.f) { tract::gradientOf(0, q1, q2, g1, g2); q1 += g1 * m.open * 3.8f; q2 += g2 * m.open * 3.8f; }
        if (m.tongue != 0.f) { tract::gradientOf(1, q1, q2, g1, g2); q1 += g1 * m.tongue * 3.8f; q2 += g2 * m.tongue * 3.8f; }
        q1 = std::clamp(q1, tract::Q1_LO, tract::Q1_HI);
        q2 = std::clamp(q2, tract::Q2_LO, tract::Q2_HI);
    }
    tract::areaFromQ(q1, q2, area);
    tract::constrict(post, area);
    float f6[6];
    tract::formantsAt(q1, q2, f6);
    const float sc = std::max(0.5f, m.throat);
    f1 = f6[0] / sc;
    f2 = f6[1] / sc;
    velum = std::min(2.f, post.velum + m.nasal * 1.2f);
    return true;
}

} // namespace singer
} // namespace s88
