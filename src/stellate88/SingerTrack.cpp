// THE SINGER on a track (docs/SINGER.md, "In the engine"): what the engine gives her line, and where her sound goes.
//
// She is VOICE's seventh engine (Speech.h, SE_SINGER). A track has one of her, however many keys are down: her line
// (SingerLine.h) is sung beside the track's voices and goes into the track before its inserts. The voices still start
// and end as ever, for the operators beside her and for what the screen shows, but her operator is silent in them.
// The patch's filter and envelope do not touch her. A choir, a second SINGER in a patch, a MANGLE's layer, SAY IT, and
// an engine without her card sing with SUNG instead (singerOf in Model.h; `singer` in Commands.cpp says which it is).
#include "EngineImpl.h"
#include "EngineRt.h"
#include "SingerLine.h"
#include <mutex>

namespace s88 {

struct Engine::Singers {
    std::array<std::unique_ptr<singer::Line>, numTracks> own;
    std::array<std::atomic<singer::Line*>, numTracks> line {};  // set once made, and kept
    std::atomic<const singer::Studio*> studio { nullptr };
    const Op plain;                                             // what she sings by when her patch has gone
    int most = 8;                                               // the pieces of work each line may do at once, this block
    uint64_t shared = ~0ull;                                    // (the block it was worked out for)
    void share(uint64_t now);
};
void Engine::SingersGone::operator()(Singers* s) const { delete s; }
// All the singers there can be may do about so much work in one block when they are behind: 12 pieces a frame are
// 2.4 a millisecond, and so many times that. A share each, and never less than twice what keeps up
void Engine::Singers::share(uint64_t now) {
    constexpr int HURRY = 10;
    if (shared == now) return;
    shared = now;
    int behind = 0;
    for (auto& l : line) if (const singer::Line* one = l.load(std::memory_order_acquire)) behind += one->hurried(double(now));
    most = std::clamp(HURRY / std::max(1, behind), 2, 8);
}
std::unique_ptr<Engine::Singers, Engine::SingersGone> Engine::makeSingers() { return std::unique_ptr<Singers, SingersGone>(new Singers()); }

namespace {
constexpr int LOWEST = 55, HIGHEST = 76;    // G3 to E5: where a tune should lie
// what brings her as loud as the engine's other singers, before the card's own gain
constexpr float LEVEL = 1.5f;

// What every singer at one rate shares is made once for all the engines there are, and kept
const singer::Studio* studioFor(double rate) {
    static std::mutex one;
    static std::vector<std::unique_ptr<const singer::Studio>> all;
    const std::lock_guard<std::mutex> lock(one);
    for (const auto& s : all) if (s->rate == rate) return s.get();
    all.push_back(std::make_unique<const singer::Studio>(rate));
    return all.back().get();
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
// How she phrases a track's patterns, each a song of its own: HER_TAKES readings of it, so that a pattern that comes
// round is not sung the same. All of it is worked out here, off the audio thread
constexpr int HER_TAKES = 4;
constexpr double QUICK = 0.22;              // s: words that go by as fast as this are patter, in any style
constexpr double PATTER_LESS = 0.5;         // and patter wants half as much
void readTrack(const Song& s, Track& t, const Op& o) {
    t.her.clear();
    if (o.phrasing <= 0 || t.words.empty()) return;
    t.her.resize(t.words.size() * size_t(HER_TAKES));
    const double step = DIV_STEPS[t.div] * 15 / std::max(20.0, double(s.bpm));
    for (const Pattern& p : t.patterns) {
        std::vector<singer::Heard> notes;
        std::vector<singer::Syllable> said(p.sung.size());
        std::vector<std::pair<int, int>> whose;     // its word, and the step it stands at
        for (const int16_t u : p.sung) {
            const NoteEv* top = nullptr;
            for (const NoteEv& n : p.notes) if (n.u == u && (top == nullptr || n.n > top->n)) top = &n;
            const Word& w = t.words[size_t(u)];
            if (top == nullptr || w.kind == 2) continue;
            singer::Heard h;
            singer::Syllable& x = said[whose.size()];
            h.start = (top->s + double(top->o) / 100) * step;
            h.end = h.start + std::max(0.05, double(top->l) * step);
            h.midi = top->n;
            h.carries = !singer::syllableOf(w.ev, x) || w.kind == 1;
            h.word = w.whole.empty() ? w.word : w.whole;
            h.said = &x;
            if (!notes.empty() && h.start < notes.back().start + 0.02) continue;
            if (!notes.empty() && h.start - notes.back().end < 0.15) notes.back().end = h.start; // (Line::give)
            notes.push_back(h);
            whose.push_back({ u, top->s });
        }
        if (notes.empty()) continue;
        std::vector<double> long_;
        for (size_t i = 0; i < notes.size(); ++i) if (!notes[i].carries) long_.push_back(notes[i].end - notes[i].start);
        std::nth_element(long_.begin(), long_.begin() + long(long_.size() / 2), long_.end());
        const bool quick = !long_.empty() && long_[long_.size() / 2] < QUICK;
        const int style = quick ? singer::PATTER : o.phraseAs;
        const double strength = double(o.phrasing) / 100 * (style == singer::PATTER ? PATTER_LESS : 1);
        const bool over = p.len * step - notes.back().end + notes[0].start > 0.3; // (else it runs on into the next)
        singer::Chance words(2166136261u);
        for (const singer::Heard& h : notes) words.words(h.word + " " + std::to_string(int(h.midi)) + " ");
        for (int take = 0; take < HER_TAKES; ++take) {
            singer::Chance chance = words;
            chance.words("take " + std::to_string(take) + " ");
            const auto read = singer::readSong(notes, singer::card()->habits, double(o.cons) / 50, style, strength, chance.s, over);
            for (size_t i = 0; i < read.size(); ++i) {
                singer::Reading& r = t.her[size_t(take) * t.words.size() + size_t(whose[i].first)];
                r = read[i];
                r.step = whose[i].second; r.round = p.len;
            }
        }
    }
}
float loudness(int vel, const Op& o) { return s88m::pow(float(std::max(1, vel)) / 100, o.vel / 100); }
singer::Line::Kind kindOf(const Word* w) {
    return w == nullptr || w->kind == 1 ? singer::Line::CARRY : w->kind == 2 ? singer::Line::BREATH : singer::Line::WORD;
}
} // namespace

// ---- made here, off the audio thread: what all share when the engine or the card is new, a line the first time a track
// asks for her. Without a card there is nothing to make
void Engine::prepareSingers() {
    if (singer::card() == nullptr || maxBlock <= 0) return;
    singer::prepareLine();
    singers->studio.store(studioFor(sr), std::memory_order_release);
}
void Engine::provisionSingers(Song& s) {
    for (int t = 0; t < std::min(numTracks, s.nTracks); ++t) {
        Track& tr = s.tracks[size_t(t)];
        const Op* wanted = singerOf(tr.patch);
        for (const auto& sound : tr.sounds) if (wanted == nullptr) wanted = singerOf(sound.patch);
        if (wanted == nullptr) continue;
        tr.herOctaves = octaves(tr);
        if (singers->studio.load(std::memory_order_acquire) == nullptr) prepareSingers();
        if (singers->studio.load(std::memory_order_acquire) == nullptr) continue;
        readTrack(s, tr, *wanted);
        if (singers->own[size_t(t)]) continue;
        singers->own[size_t(t)] = std::make_unique<singer::Line>();
        singers->line[size_t(t)].store(singers->own[size_t(t)].get(), std::memory_order_release);
    }
}

// The line made for track t, or null: she has no card, or the track has no notes for her
singer::Line* Engine::lineOf(int t) const {
    if (cur == nullptr || t < 0 || t >= numTracks || singer::card() == nullptr || singers->studio.load(std::memory_order_acquire) == nullptr) return nullptr;
    const Track& tr = cur->song.tracks[size_t(t)];
    return tr.mode == MODE_DRUMS || tr.mode == MODE_AUDIO ? nullptr : singers->line[size_t(t)].load(std::memory_order_acquire);
}
// The line that sings what is played on track t now
singer::Line* Engine::singerOn(int t) const {
    singer::Line* line = lineOf(t);
    return line != nullptr && singerOf(cur->song.tracks[size_t(t)].sound(cur->song.tracks[size_t(t)].soundOk(trk[size_t(t)].snd))) != nullptr ? line : nullptr;
}
// Is this operator of a voice's patch hers, and so silent in the voice?
bool Engine::hers(const Voice& v, const Patch& P, const Op& o) const {
    return isSinger(o) && v.layer < 0 && !v.says && singerOf(P) == &o && lineOf(v.t) != nullptr;
}

// How far ahead, in sixteenths, a track is scheduled for her: hers, with any of its sounds, or one whose words she sings
double Engine::singerAhead(int t, double tempo) const {
    const auto sings = [this](int u) {
        const Track& tr = cur->song.tracks[size_t(u)];
        bool any = singerOf(tr.patch) != nullptr;
        for (const auto& sound : tr.sounds) any = any || singerOf(sound.patch) != nullptr;
        return any && lineOf(u) != nullptr;
    };
    bool on = sings(playsOn[t]);
    for (int u = 0; u < cur->song.nTracks && !on; ++u) on = cur->song.tracks[size_t(u)].wordsFrom == t && sings(playsOn[u]);
    return on ? (singer::AHEAD + 0.2) * tempo / 15 : 0;
}

// (COARSE and FINE are added as she sings. COARSE at 0: the tune is brought to her by whole octaves. Moved by hand, it is
// where it is put)
float Engine::singerPitch(int t, int note, const Op& o) const {
    return float(keyPitch(t, note)) + float(o.singCoarse == 0 ? 12 * cur->song.tracks[size_t(t)].herOctaves : 0);
}

double Engine::clockOf(double pos) const {
    if (warpOn) return std::floor(double(sampleClock) + double(warpFrame(pos)) + 0.501);
    singer::Pace p;
    p.clock = double(sampleClock); p.pos = pos16; p.unit = sr * 15;
    p.bpm = bpm; p.goal = bpmGoal;
    p.slope = bpmGoal > bpm ? bpmRate : bpmGoal < bpm ? -bpmRate : 0;
    if (p.slope == 0) p.goal = bpm;
    return std::floor(p.clockAt(pos) + 0.501);
}
struct Engine::SongClock : singer::Clock {
    explicit SongClock(const Engine& e) : engine(e) {}
    double at(double place) const override { return engine.clockOf(place); }
    const Engine& engine;
};
// Each block, before its notes: where the song is and which hands are muted
void Engine::singersHeed() {
    uint32_t muted = 0;
    for (int t = 0; t < cur->song.nTracks; ++t) if (shared(t) && handMuted(t)) muted |= 1u << t;
    const SongClock clock(*this);
    for (auto& l : singers->line) {
        singer::Line* line = l.load(std::memory_order_acquire);
        if (line != nullptr && line->busy() && playing) line->heed(clock, double(sampleClock), muted);
    }
}

// ---- a song's note, as it is scheduled: track `from`'s, for `snd` of the track t it plays on
void Engine::singerSong(int t, int from, int snd, double at, double step, double len, double D, int note, int vel, int lead, const Word* w) {
    singer::Line* line = lineOf(t);
    const Track& tr = cur->song.tracks[size_t(t)];
    if (line == nullptr || (tr.midiPort >= 1 && !tr.midiLocal)) return; // (LOCAL OFF: other gear sings it)
    const int g = tr.soundOk(snd >= 0 ? snd : trk[size_t(t)].snd);
    const Op* o = singerOf(tr.sound(g));
    if (o == nullptr) return;
    singer::Line::Note n;
    n.place = at; n.step = step; n.length = len; n.track = from;
    n.midi = singerPitch(t, note, *o);
    n.level = loudness(vel, *o);
    n.kind = kindOf(w);
    if (w != nullptr && !singer::syllableOf(w->ev, n.s) && n.kind == singer::Line::WORD) n.kind = singer::Line::CARRY;
    if (const Track& own = cur->song.tracks[size_t(from)]; w != nullptr && &own == &tr && !tr.her.empty() && w >= tr.words.data() && w < tr.words.data() + tr.words.size()) {
        const size_t u = size_t(w - tr.words.data());
        const singer::Reading& first = tr.her[u];
        const long round = first.round > 0 ? long(std::floor((step / D - first.step) / first.round + 1e-6)) : 0;
        n.s.read = tr.her[size_t(((round % HER_TAKES) + HER_TAKES) % HER_TAKES) * tr.words.size() + u];
    }
    n.s.note = g;
    if (lead >= 0) n.s.lead = lead / 1000.0;
    line->sung(n, SongClock(*this));
}
// ---- a key: it takes the next syllable. The syllable's number, for the voice that shows it
int Engine::singerPress(int t, int note, int vel) {
    singer::Line* line = singerOn(t);
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    const int g = tr.soundOk(rt.snd);
    const Op& o = *singerOf(tr.sound(g));
    const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
    const bool together = line->holds() && now - rt.herKeyAt < uint64_t(0.03 * sr); // (a chord: one syllable)
    if (!together) {
        rt.nextU = -2;
        const Word* w = sungWord(t);
        rt.herWord = w != nullptr ? int(w - tr.words.data()) : -1;
        rt.herKeyAt = now;
    }
    const int u = rt.herWord < int(tr.words.size()) ? rt.herWord : -1; // (the words may have changed since)
    const Word* w = u >= 0 ? &tr.words[size_t(u)] : nullptr;
    singer::Syllable s;
    singer::Line::Kind kind = kindOf(w);
    if (w != nullptr && !singer::syllableOf(w->ev, s) && kind == singer::Line::WORD) kind = singer::Line::CARRY;
    s.note = g;
    line->press(note, singerPitch(t, note, o), loudness(vel, o), kind, s);
    return u;
}
void Engine::singerLift(int t, int note) {
    if (singer::Line* line = singers->line[size_t(t)].load(std::memory_order_acquire)) line->lift(note);
}
// Every key of a track comes up (now: all sound off, and she is silent at once)
void Engine::singerRelease(int t, bool now) {
    singer::Line* line = singers->line[size_t(t)].load(std::memory_order_acquire);
    if (line == nullptr) return;
    if (now) line->hush(); else line->letGo();
}
void Engine::singersStop() {
    for (auto& l : singers->line) if (singer::Line* line = l.load(std::memory_order_acquire)) line->stop();
}
// What a track (-1: all) had scheduled from `step` on is not to be played after all: another pattern or song starts there.
// (A note that is down already, by its consonants or a loose hand, keeps its end)
void Engine::unschedule(int t, double step) {
    for (int i = 0; i < numPending;) {
        const int type = pend[i].type & 7;
        const bool note = type == ev::ON || type == ev::OFF || type == ev::HR || type == ev::STEP;
        if (note && (t < 0 || pend[i].t == t) && pend[i].step >= step - 1e-6 && (type != ev::OFF || pend[i].from >= pos16)) pend[i] = pend[--numPending];
        else ++i;
    }
    for (int u = 0; u < numTracks; ++u)
        if (singer::Line* line = singers->line[size_t(u)].load(std::memory_order_acquire); line != nullptr && (t < 0 || playsOn[t] == u)) line->forget(step, t);
}

// ---- her sound
bool Engine::renderSinger(int t, int i0, int i1) {
    singer::Line* line = lineOf(t);
    if (line == nullptr || !line->busy()) return false;
    const singer::Card* card = singer::card();
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = cur->song.tracks[size_t(t)];
    // the patch she sings by: as the sounding note has it, moved by its lanes and routes
    const Voice* v = rt.lastVoice >= 0 ? &voices[size_t(t * numVoices + rt.lastVoice)] : nullptr;
    const int snd = tr.soundOk(line->singsWith());
    const Patch& P = v && v->on && v->layer < 0 && v->snd == snd && !v->says ? patchOf(*v) : tr.sound(snd);
    const Op* o = singerOf(P);
    if (o == nullptr) { // (she was taken out of the patch: what she had to sing with it is over, not another sound's)
        bool other = singerOf(tr.patch) != nullptr;
        for (const auto& sound : tr.sounds) other = other || singerOf(sound.patch) != nullptr;
        if (!other) line->stop();
        o = &singers->plain;
    }
    singers->share(sampleClock);
    singer::Manners m;
    m.breath = (o->breath - 50) * 0.24f;    // 50: as she is; 12 dB either way
    m.effort = (o->effort - 50) / 10;
    m.air = o->singRing / 100;
    m.lead = double(o->cons) / 50;
    m.bend = float(rt.bend) + o->singCoarse + o->singFine / 100;
    m.vibrato = { o->vibRate, P.speech.vib / 2, o->vibDelay / 1000 }; // (100: half a semitone either way)
    m.style = o->phraseAs;
    m.phrasing = o->phrasing / 100 * (m.style == singer::PATTER ? float(PATTER_LESS) : 1.f);
    float left = 1 - clampf(o->pan / 64, -1, 1), right = 2 - left;
    const float gain = s88m::pow(10.f, card->gain / 20) * LEVEL * o->level / 100 * P.level / 100;
    left = std::min(left, 1.f) * gain; right = std::min(right, 1.f) * gain;
    float *L = &trackBuf[size_t(t * 2 * maxBlock)], *R = L + maxBlock;
    float x[256];
    for (int i = i0; i < i1; i += 256) {
        const int n = std::min(256, i1 - i);
        std::fill_n(x, n, 0.f);
        line->add(*card, *singers->studio.load(std::memory_order_acquire), m, x, n, sampleClock + uint64_t(i), singers->most);
        for (int j = 0; j < n; ++j) {
            L[i + j] += x[j] * left; R[i + j] += x[j] * right;
            peaks[t] = std::max(peaks[t], std::fabs(x[j] * gain));
        }
    }
    return true;
}

} // namespace s88
