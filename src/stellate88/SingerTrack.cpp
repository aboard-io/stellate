// THE SINGER on a track (docs/SINGER.md, "In the engine"): what the engine gives her line, and where her sound goes.
//
// She is VOICE's seventh engine (Speech.h, SE_SINGER). A track has one of her, however many keys are down: her line
// (SingerLine.h) is sung beside the track's voices and goes into the track before its inserts. The voices still start
// and end as ever, for the operators beside her and for what the screen shows, but her operator is silent in them.
// The patch's filter and envelope do not touch her. A choir, a MANGLE's layer, and an engine without her card sing
// with SUNG instead.
#include "EngineImpl.h"
#include "EngineRt.h"
#include "SingerLine.h"

namespace s88 {

struct Engine::Singers {
    std::array<std::unique_ptr<singer::Line>, numTracks> own;
    std::array<std::atomic<singer::Line*>, numTracks> line {};  // set once made, and kept
    std::array<std::atomic<int>, numTracks> shift {};           // the octaves that bring a track's tune to her
    std::unique_ptr<singer::Studio> made;
    std::vector<std::unique_ptr<singer::Studio>> before;        // (another rate's: a block may still be playing it)
    std::atomic<const singer::Studio*> studio { nullptr };
    singer::Pace pace;                                          // the tempo her notes were given by
    bool paced = false;
};
void Engine::SingersGone::operator()(Singers* s) const { delete s; }

namespace {
constexpr int LOWEST = 55, HIGHEST = 76;    // G3 to E5: where a tune should lie
// what brings her as loud as the engine's other singers, before the card's own gain
constexpr float LEVEL = 1.5f;

const Op* herOp(const Patch& p) {
    for (const Op& o : p.ops) if (isSinger(o)) return &o;
    return nullptr;
}
// Whole octaves, as few as will do: a tune that mostly fits is left alone
int octaves(const Track& t) {
    int most = -1, best = 0;
    for (int o : { 0, 1, -1, 2, -2 }) {
        int fit = 0, all = 0;
        for (const Pattern& p : t.patterns) for (const NoteEv& n : p.notes) { ++all; fit += n.n + 12 * o >= LOWEST && n.n + 12 * o <= HIGHEST; }
        if (all == 0) return 0;
        if (o == 0 && fit * 10 >= all * 8) return 0;
        if (fit > most) { most = fit; best = o; }
    }
    return best;
}
float loudness(int vel, const Op& o) { return s88m::pow(float(std::max(1, vel)) / 100, o.vel / 100); }
singer::Line::Kind kindOf(const Word* w) {
    return w == nullptr || w->kind == 1 ? singer::Line::CARRY : w->kind == 2 ? singer::Line::BREATH : singer::Line::WORD;
}
} // namespace

// ---- made here, off the audio thread, the first time a track asks for her
void Engine::provisionSingers(const Song& s) {
    if (maxBlock <= 0) return;
    for (int t = 0; t < std::min(numTracks, s.nTracks); ++t) {
        const Track& tr = s.tracks[size_t(t)];
        bool wanted = herOp(tr.patch) != nullptr;
        for (const auto& sound : tr.sounds) wanted = wanted || herOp(sound.patch) != nullptr;
        if (!wanted) continue;
        if (!singers) singers.reset(new Singers());
        if (!singers->made || singers->made->rate != sr) {
            if (singers->made) singers->before.push_back(std::move(singers->made));
            singers->made = std::make_unique<singer::Studio>(sr);
            singers->studio.store(singers->made.get(), std::memory_order_release);
        }
        singers->shift[size_t(t)].store(octaves(tr), std::memory_order_relaxed);
        if (singers->own[size_t(t)]) continue;
        singers->own[size_t(t)] = std::make_unique<singer::Line>();
        singers->line[size_t(t)].store(singers->own[size_t(t)].get(), std::memory_order_release);
    }
}

// The line that sings track t, or null: she is not on it, or she has no card
singer::Line* Engine::singerOn(int t) const {
    if (!singers || cur == nullptr || t < 0 || t >= numTracks || singer::card() == nullptr) return nullptr;
    const Track& tr = cur->song.tracks[size_t(t)];
    if (tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO || herOp(tr.sound(tr.soundOk(trk[size_t(t)].snd))) == nullptr) return nullptr;
    return singers->line[size_t(t)].load(std::memory_order_acquire);
}

// How far ahead, in sixteenths, a track is scheduled for her: hers, or one whose words she sings
double Engine::singerAhead(int t, double tempo) const {
    if (!singers) return 0;
    bool hers = singerOn(playsOn[t]) != nullptr;
    for (int u = 0; u < cur->song.nTracks && !hers; ++u) hers = cur->song.tracks[size_t(u)].wordsFrom == t && singerOn(u) != nullptr;
    return hers ? (singer::AHEAD + 0.2) * tempo / 15 : 0;
}

float Engine::singerPitch(int t, int note) const {
    const Track& tr = cur->song.tracks[size_t(t)];
    const Op* o = herOp(tr.sound(tr.soundOk(trk[size_t(t)].snd)));
    const float own = o ? o->singCoarse + o->singFine / 100 : 0;
    // (COARSE at 0: the tune is brought to her by whole octaves. Moved by hand, it is where it is put)
    const int shift = o && o->singCoarse == 0 ? singers->shift[size_t(t)].load(std::memory_order_relaxed) : 0;
    return float(keyPitch(t, note)) + own + float(12 * shift);
}

double Engine::clockOf(double pos) const {
    const double at = warpOn ? double(sampleClock) + double(warpFrame(pos)) : paceNow().clockAt(pos);
    return std::floor(at + 0.501);
}
singer::Pace Engine::paceNow() const {
    singer::Pace p;
    p.clock = double(sampleClock); p.pos = pos16; p.unit = sr * 15;
    p.bpm = bpm; p.goal = bpmGoal;
    p.slope = bpmGoal > bpm ? bpmRate : bpmGoal < bpm ? -bpmRate : 0;
    if (p.slope == 0) p.goal = bpm;
    return p;
}
// Each block, before its notes: a tempo that changed takes with it what she has been given
void Engine::singersPace() {
    if (!singers) return;
    if (warpOn || !playing) { singers->paced = false; return; }
    const singer::Pace is = paceNow(), was = singers->pace;
    const bool same = std::fabs(is.goal - was.goal) < 0.002 * is.goal;
    if (singers->paced && !same && std::fabs(was.posAt(is.clock) - is.pos) < 0.1)
        for (auto& l : singers->line) if (singer::Line* line = l.load(std::memory_order_acquire)) line->paced(is.clock, was, is);
    if (!singers->paced || !same || std::fabs(was.posAt(is.clock) - is.pos) > 0.001) { singers->pace = is; singers->paced = true; }
}

// ---- a song's note, as it is scheduled
void Engine::singerSong(int t, double at, double len, int note, int vel, const Word* w) {
    singer::Line* line = singerOn(t);
    if (line == nullptr) return;
    const Track& tr = cur->song.tracks[size_t(t)];
    const Op& o = *herOp(tr.sound(tr.soundOk(trk[size_t(t)].snd)));
    singer::Syllable s;
    singer::Line::Kind kind = kindOf(w);
    if (w != nullptr && !singer::syllableOf(w->ev, s) && kind == singer::Line::WORD) kind = singer::Line::CARRY;
    line->sung(clockOf(at), clockOf(at + len), singerPitch(t, note), loudness(vel, o), kind, s);
}
// ---- a key: it takes the next syllable. The syllable's number, for the voice that shows it
int Engine::singerPress(int t, int note, int vel) {
    singer::Line* line = singerOn(t);
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    const Op& o = *herOp(tr.sound(tr.soundOk(rt.snd)));
    const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
    const bool together = line->holds() && now - rt.herKeyAt < uint64_t(0.03 * sr); // (a chord: one syllable)
    int u = rt.herWord;
    if (!together) {
        rt.nextU = -2;
        const Word* w = sungWord(t);
        u = w != nullptr ? int(w - tr.words.data()) : -1;
        rt.herWord = u;
    }
    rt.herKeyAt = now;
    const Word* w = u >= 0 ? &tr.words[size_t(u)] : nullptr;
    singer::Syllable s;
    singer::Line::Kind kind = kindOf(w);
    if (w != nullptr && !singer::syllableOf(w->ev, s) && kind == singer::Line::WORD) kind = singer::Line::CARRY;
    line->press(note, singerPitch(t, note), loudness(vel, o), kind, s);
    return u;
}
void Engine::singerLift(int t, int note) {
    if (!singers) return;
    if (singer::Line* line = singers->line[size_t(t)].load(std::memory_order_acquire)) if (line->busy()) line->lift(note);
}
void Engine::singersStop() {
    if (!singers) return;
    for (auto& l : singers->line) if (singer::Line* line = l.load(std::memory_order_acquire)) line->stop();
}
// What was scheduled from `at` on is not to be sung after all: another pattern starts there
void Engine::singerForget(int t, double at) {
    singer::Line* line = singerOn(playsOn[t]);
    if (line == nullptr) return;
    for (int i = 0; i < numPending;) {
        if (pend[i].t == t && pend[i].type == ev::ON && pend[i].pos >= at - 0.5) pend[i] = pend[--numPending];
        else ++i;
    }
    line->forget(clockOf(at) - 1);
}

// ---- her sound
bool Engine::renderSinger(int t, int i0, int i1) {
    if (!singers) return false;
    singer::Line* line = singers->line[size_t(t)].load(std::memory_order_acquire);
    const singer::Card* card = singer::card();
    if (line == nullptr || card == nullptr || !line->busy()) return false;
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    // the patch as the sounding note has it, moved by its lanes and routes
    const Voice* v = rt.lastVoice >= 0 ? &voices[size_t(t * numVoices + rt.lastVoice)] : nullptr;
    const Patch& P = v && v->on && v->layer < 0 ? patchOf(*v) : tr.sound(tr.soundOk(rt.snd));
    const Op* o = herOp(P);
    if (o == nullptr) { line->stop(); o = herOp(tr.patch); }
    static const Op none;
    if (o == nullptr) o = &none;
    singer::Manners m;
    m.breath = (o->breath - 50) * 0.24f;    // 50: as she is; 12 dB either way
    m.effort = (o->effort - 50) / 10;
    m.air = o->singRing / 100;
    m.lead = double(o->cons) / 50;
    m.bend = float(rt.bend);
    m.vibrato = { o->vibRate, P.speech.vib, o->vibDelay / 1000 };
    float left = 1 - clampf(o->pan / 64, -1, 1), right = 2 - left;
    const float gain = s88m::pow(10.f, card->gain / 20) * LEVEL * o->level / 100 * P.level / 100;
    left = std::min(left, 1.f) * gain; right = std::min(right, 1.f) * gain;
    float *L = &trackBuf[size_t(t * 2 * maxBlock)], *R = L + maxBlock;
    float x[256];
    for (int i = i0; i < i1; i += 256) {
        const int n = std::min(256, i1 - i);
        std::fill_n(x, n, 0.f);
        line->add(*card, *singers->studio.load(std::memory_order_acquire), m, x, n, sampleClock + uint64_t(i));
        for (int j = 0; j < n; ++j) {
            L[i + j] += x[j] * left; R[i + j] += x[j] * right;
            peaks[t] = std::max(peaks[t], std::fabs(x[j] * gain));
        }
    }
    return true;
}

} // namespace s88
