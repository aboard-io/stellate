// Long takes that stay with the page, and are here a few seconds at a time (docs/ARCHITECTURE.md, "Long recordings").
// A page gives such a take its length alone (takePut: "away"). Its parts (Take.h, 65536 frames each) are then pieces like any
// other (Pieces.h), file "take/<id>" and AT the part's number, asked for a few seconds before the song reaches them, and let go a little after.
#include "Engine.h"
#include "Studio.h"
#include "Warp.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
constexpr double AHEAD = 3.0;    // seconds of the song that are asked for before it is there
constexpr int KEEP = 15;         // idle ticks (30 a second) that a part is kept after it was last wanted (half a megabyte each)
constexpr int AGAIN = 30;        // and before one that could not come is asked for again
constexpr long RAMP_FRAMES = 64; // fade-in/fade-out ramp when a streamed part arrives late or resumes after silence

void rampPart(Piece& p, long partLen, bool fadeIn, bool fadeOut) {
    const long ramp = std::min<long>(RAMP_FRAMES, partLen / 2);
    if (ramp < 1) return;
    const float inv = 1.f / float(ramp);
    if (p.part) {
        float* x = p.part.get();
        if (fadeIn) for (long i = 0; i < ramp; ++i) {
            const float g = float(i) * inv;
            x[i * 2] *= g; x[i * 2 + 1] *= g;
        }
        if (fadeOut) for (long i = 0; i < ramp; ++i) {
            const float g = float(i) * inv;
            const long f = partLen - 1 - i;
            x[f * 2] *= g; x[f * 2 + 1] *= g;
        }
    } else if (p.part16) {
        int16_t* x = p.part16.get();
        if (fadeIn) for (long i = 0; i < ramp; ++i) {
            const float g = float(i) * inv;
            x[i * 2] = int16_t(std::lround(float(x[i * 2]) * g));
            x[i * 2 + 1] = int16_t(std::lround(float(x[i * 2 + 1]) * g));
        }
        if (fadeOut) for (long i = 0; i < ramp; ++i) {
            const float g = float(i) * inv;
            const long f = partLen - 1 - i;
            x[f * 2] = int16_t(std::lround(float(x[f * 2]) * g));
            x[f * 2 + 1] = int16_t(std::lround(float(x[f * 2 + 1]) * g));
        }
    }
}
} // namespace

// The frames that clip c reads while the song goes from s0 to s1 (sixteenths): a little more than that, for the windows
void clipReach(const Clip& c, double s0, double s1, double secPerStep, std::vector<TakeSpan>& out) {
    if (c.mute || !c.warp || !c.take) return;
    const ClipWarp& w = *c.warp;
    const double unit = w.freeRun ? secPerStep : 1, all = w.q1 * c.loops;
    auto elapsed = [&](double s) { return w.freeRun && w.tempo ? w.seconds(s) - w.seconds(c.at) : (s - c.at) * unit; };
    const double qa = std::max(0.0, elapsed(s0)), qb = std::min(all, elapsed(s1));
    if (w.q1 <= 0 || qb < 0 || qa >= all) return;
    auto place = [&](double q) { // (the map, within a pass)
        size_t k = 1;
        while (k + 1 < w.map.size() && w.map[k].q <= q) ++k;
        const auto &a = w.map[k - 1], &b = w.map[k];
        return a.v + (q - a.q) * (b.v - a.v) / (b.q - a.q);
    };
    const double margin = c.rate() * 0.6 + 16384 * std::max(1.0, w.pitch);
    int passes = 0;
    for (int p = std::max(0, int(qa / w.q1)); p < c.loops && p * w.q1 <= qb && passes < 16; ++p, ++passes) {
        double va = place(std::clamp(qa - p * w.q1, 0.0, w.q1)), vb = place(std::clamp(qb - p * w.q1, 0.0, w.q1));
        if (w.mode == WM_BEATS) { // (a slice is read at its own speed, from its attack)
            for (const auto& s : w.segs) if (s.v <= va + 1) va = std::min(va, s.v); else { break; }
            double from = 0, to = w.v1;
            for (const auto& s : w.segs) { if (s.v <= va) from = s.v; if (s.v > vb) { to = s.v; break; } }
            va = from; vb = to;
        }
        va -= margin; vb += margin;
        const double base = w.rev ? double(c.from) + w.v1 - 1 : double(c.from);
        const double a = w.rev ? base - vb : base + va, b = w.rev ? base - va : base + vb;
        const long n = c.take->n;
        out.push_back({ c.take.get(), std::clamp(long(a), 0L, n - 1), std::clamp(long(b) + 1, 1L, n) });
    }
}

// What the clips read in the next seconds: from where the song plays, or from where PLAY would start it. next: the clips of
// the song handed over last, which the engine may not have taken up yet; bar: a place that it has been sent to, and may not
// have heard of either (-1: none)
void Engine::clipsAhead(double secs, int bar, const ClipPlan& next, std::vector<TakeSpan>& out) const {
    const double secPerStep = 60.0 / (std::max(BPM_MIN, bpm) * 4), most = secs / secPerStep * (warpOn ? 2 : 1);
    auto from = [&](double s) {
        const double end = double(next.loop[1]) * 16, back = double(next.loop[0]) * 16;
        double left = most;
        for (int k = 0; k < 32 && left > 1e-6; ++k) {
            const double m = s < end ? std::min(left, end - s) : left;
            for (const auto& x : next.clips) clipReach(x.second, s, s + m, secPerStep, out);
            left -= m; s = back;
            if (end <= back) break;
        }
    };
    if (bar >= 0) from(double(bar) * 16);
    if (!playing || cur == nullptr) { from(double(startBar) * 16 + startStep); return; }
    if (songAt >= 0) from(songTo);
    const Song& S = cur->song;
    for (int t = 0; t < S.nTracks; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        double p = pos16, left = most, wrap = 0;
        for (int k = 0; k < 32 && left > 1e-6; ++k) {
            wrap = 1e18;
            const double s = songSteps(t, p, wrap), m = std::max(1e-3, std::min(left, wrap));
            if (s < 0) break;
            if (tr.mode == MODE_AUDIO) for (const Clip& c : tr.clips) clipReach(c, s, s + m, secPerStep, out);
            for (const auto& x : next.clips) if (x.first == t) clipReach(x.second, s, s + m, secPerStep, out);
            p += m; left -= m;
        }
    }
}

// The takes that a song must have here whole: a sung clip (its pitch is found, and made anew, over all of it), a loop, a tape,
// the free clips
static std::set<int> wholeTakes(const Song* s, const Json& doc) {
    std::set<int> out;
    if (s) for (int t = 0; t < s->nTracks; ++t) {
        for (const auto& f : s->tracks[size_t(t)].freeClips) out.insert(f.media);
        for (const Clip& c : s->tracks[size_t(t)].clips) if (c.sung) out.insert(c.media);
    }
    for (const auto& l : doc["loops"].items()) for (const char* k : { "media", "firstMedia", "latestMedia" }) out.insert(l[k].integer(0));
    for (const char* k : { "media", "worn" }) out.insert(doc["tapeTable"]["tape"][k].integer(0));
    return out;
}

// A take whose sound is with the page: its length, its rate and its name. -1: the song needs it whole
int Studio::takeAway(int id, const Json& meta) {
    const long n = long(meta["frames"].num(0));
    const int rate = int(meta["rate"].integer(48000));
    if (id <= 0 || n < 1 || rate < 1000 || rate > 384000 || double(n) > double(rate) * (takeSecsMost + 4)) return -1;
    if (wholeTakes(last.get(), doc).count(id)) return -1;
    const Media* had = med.find(id);
    std::shared_ptr<Take> t;
    if (had && had->take && had->take->n == n) t = std::const_pointer_cast<Take>(had->take); // (it is kept there now: what is here may go)
    else {
        t = std::make_shared<Take>();
        t->n = n; t->rate = rate;
        const size_t parts = size_t((n + Take::partFrames - 1) >> Take::partBits);
        if (meta["pack"].integer(0)) t->packed.resize(parts); else t->parts.resize(parts);
        Media m;
        m.id = id; m.name = meta["name"].str("TAKE").substr(0, 40); m.bpm = std::clamp(meta["bpm"].num(0), 0.0, BPM_MAX); m.take = t;
        med.put(std::move(m));
        ++mediaVer;
    }
    Stream s;
    s.take = t;
    s.seen.assign(t->count(), ticks);
    s.lost.assign(t->count(), 0);
    streams[id] = std::move(s);
    publish();
    return id;
}

// The song made ready: which of its takes must be here whole, and where each clip of the others begins (that is kept, so a
// clip is there at once wherever the song is put)
void Studio::streamsOf(const Song& s) {
    plan = {};
    if (streams.empty()) return;
    for (auto it = streams.begin(); it != streams.end();) { const Media* m = med.find(it->first); it = m && m->take == it->second.take ? std::next(it) : streams.erase(it); }
    heads.clear();
    plan.loop[0] = s.loop[0]; plan.loop[1] = s.loop[1];
    const std::set<int> whole = wholeTakes(&s, doc);
    for (int t = 0; t < s.nTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        for (const Clip& c : tr.clips) {
            if (whole.count(c.media)) continue;
            const double steps = c.lock ? c.bpm / 15 : 1 / 0.125; // (sixteenths in a second)
            clipReach(c, c.at, c.at + 0.75 * steps, 0.125, heads);
            if (std::any_of(streams.begin(), streams.end(), [&](const auto& kv) { return kv.second.take == c.take; })) plan.clips.push_back({ t, c });
        }
    }
    for (auto& kv : streams) kv.second.whole = whole.count(kv.first) > 0;
}

// What is wanted now, asked for; what has not been for a while, let go
void Studio::stream() {
    std::vector<TakeSpan> spans = heads;
    eng->clipsAhead(AHEAD, goingAt >= 0 && ticks - goingAt < 10 ? goingTo : -1, plan, spans);
    for (auto& kv : streams) {
        Stream& s = kv.second;
        Take& t = *s.take;
        const size_t frame = t.packed.empty() ? 8 : 4;
        auto want = [&](size_t k) {
            s.seen[k] = ticks;
            if (t.has(k) || (s.lost[k] && ticks - s.lost[k] < AGAIN)) return;
            pieces.want("take/" + std::to_string(kv.first), k, size_t(std::min(Take::partFrames, t.n - long(k) * Take::partFrames)) * frame);
        };
        if (s.whole || ticks < s.until) for (size_t k = 0; k < t.count(); ++k) want(k);
        for (const TakeSpan& x : spans) if (x.take == s.take.get()) for (long k = x.a >> Take::partBits; k <= (x.b - 1) >> Take::partBits; ++k) want(size_t(k));
        for (size_t k = 0; k < t.count(); ++k) if (ticks - s.seen[k] > KEEP) t.drop(k);
    }
}

// A command reads a take from end to end: its parts, if they are away, first (as Studio::have, for a sample)
bool Studio::haveTake(int id) {
    const auto it = streams.find(id);
    if (it == streams.end()) return true;
    it->second.until = ticks + 120;
    if (it->second.take->here()) return true;
    lacked = true;
    return false;
}

// A part has its place here: float, or 16 bits, as the take is
bool Studio::partRoom(Piece& p) {
    const auto it = streams.find(std::atoi(p.file.c_str() + 5));
    if (it == streams.end()) return false;
    if (it->second.take->packed.empty()) p.part = Take::part(); else p.part16 = Take::part16();
    return p.part || p.part16;
}
// True: the song waited for the whole of the take, and this was the last of it
bool Studio::partCame(Piece& p, bool lost) {
    const auto it = streams.find(std::atoi(p.file.c_str() + 5));
    if (it == streams.end()) return false;
    Take& t = *it->second.take;
    const size_t k = p.at;
    if (k >= t.count()) return false;
    const bool wasLost = it->second.lost[k] != 0;
    it->second.lost[k] = lost ? std::max(1, ticks) : 0;
    if (lost) return false;
    if (!it->second.whole && ticks >= it->second.until) {
        bool late = false;
        const bool locating = goingAt >= 0 && ticks - goingAt < 30;
        if (!locating && eng->status().playing) {
            std::vector<TakeSpan> now;
            eng->clipsAhead(0.05, -1, plan, now);
            for (const TakeSpan& x : now)
                if (x.take == it->second.take.get() && long(k) >= (x.a >> Take::partBits) && long(k) <= ((x.b - 1) >> Take::partBits)) {
                    late = true;
                    break;
                }
        }
        if (wasLost || late) {
            const long partLen = std::min(Take::partFrames, t.n - long(k) * Take::partFrames);
            const bool fadeIn = wasLost || late || k == 0 || !t.has(k - 1);
            const bool fadeOut = k + 1 < t.count() && !t.has(k + 1);
            rampPart(p, partLen, fadeIn, fadeOut);
        }
    }
    if (p.part) t.parts[k] = std::move(p.part); else t.packed[k] = std::move(p.part16);
    return it->second.whole && t.here();
}

} // namespace s88
