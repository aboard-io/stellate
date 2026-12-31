#include "FreeForm.h"
#include "OrganConsole.h"
#include "Model.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdio>

namespace s88 {

namespace {

inline double safeRate(double r) {
    return std::isfinite(r) ? std::clamp(r, 0.0625, 16.0) : 1.0;
}

inline int eventOffset(double t, double t0, double t1, int frames) {
    const double span = t1 - t0;
    if (frames <= 1 || span <= 1e-12) return 0;
    const double frac = (t - t0) / span;
    return std::clamp(int(std::floor(frac * double(frames))), 0, frames - 1);
}

inline bool inSpan(double t, double t0, double t1) {
    return t >= t0 - 1e-12 && t < t1 - 1e-12;
}

// Piecewise-linear monotonic/general lookup along sorted pairs (a -> b).
template <bool Reverse>
double mapPoints(const std::vector<FreeWarpPt>& pts, double x) {
    if (pts.empty()) return x;
    if (pts.size() == 1) {
        const auto& p = pts[0];
        return Reverse ? x + (p.src - p.dst) : x + (p.dst - p.src);
    }
    auto getA = [](const FreeWarpPt& p) { return Reverse ? p.dst : p.src; };
    auto getB = [](const FreeWarpPt& p) { return Reverse ? p.src : p.dst; };
    if (x <= getA(pts.front())) {
        const double a0 = getA(pts[0]), a1 = getA(pts[1]);
        const double b0 = getB(pts[0]), b1 = getB(pts[1]);
        const double da = a1 - a0;
        if (std::fabs(da) < 1e-12) return b0;
        const double slope = std::clamp((b1 - b0) / da, 0.05, 20.0);
        return b0 + (x - a0) * slope;
    }
    for (size_t i = 0; i + 1 < pts.size(); ++i) {
        const double a0 = getA(pts[i]), a1 = getA(pts[i + 1]);
        if (x <= a1 || i + 2 == pts.size()) {
            const double b0 = getB(pts[i]), b1 = getB(pts[i + 1]);
            const double da = a1 - a0;
            if (std::fabs(da) < 1e-12) return b1;
            const double u = (x - a0) / da;
            return b0 + u * (b1 - b0);
        }
    }
    return getB(pts.back());
}

// Playback and controller chase must place each repetition at the same time.
struct MidiTiming {
    const FreeClip& clip;
    double rate, period = 0;
    int repeats = 1;

    explicit MidiTiming(const FreeClip& c) : clip(c), rate(safeRate(c.rate)) {
        if (!c.loop) return;
        for (const auto& n : c.notes) period = std::max(period, n.t + n.dur);
        for (const auto& k : c.cc) period = std::max(period, k.t);
        if (period <= .001) period = c.dur * rate;
        if (period > .001)
            repeats = int(std::clamp(std::ceil((c.dur * rate + c.offset) / period) + 1, 1., 256.));
    }
    double destination(double src) const {
        const double scaled = (src - clip.offset) / rate;
        return clip.warpPts.empty() ? scaled : FreeFormEngine::warpSrcToDst(clip.warpPts, scaled);
    }
};

} // namespace

int freeKindFrom(const Json& j) {
    if (j.isString()) {
        const std::string s = j.str("");
        if (s == "AUDIO" || s == "audio") return FREE_AUDIO;
        return FREE_MIDI;
    }
    return j.integer(0) ? FREE_AUDIO : FREE_MIDI;
}

int timeBaseFrom(const Json& j) {
    if (j.isString()) {
        const std::string s = j.str("");
        if (s == "BEATS" || s == "beats") return TB_BEATS;
        if (s == "SMPTE" || s == "smpte") return TB_SMPTE;
        return TB_SECONDS;
    }
    return std::clamp(int(j.integer(0)), 0, 2);
}

int autoModeFrom(const Json& j) {
    if (j.isString()) {
        const std::string s = j.str("");
        if (s == "TOUCH" || s == "touch") return AUTO_TOUCH;
        if (s == "LATCH" || s == "latch") return AUTO_LATCH;
        if (s == "WRITE" || s == "write") return AUTO_WRITE;
        return AUTO_READ;
    }
    return std::clamp(int(j.integer(0)), 0, 3);
}

int fadeCurveFrom(const Json& j) {
    if (j.isString()) {
        const std::string s = j.str("");
        if (s == "LINEAR" || s == "linear") return FADE_LINEAR;
        if (s == "SCURVE" || s == "scurve") return FADE_SCURVE;
        if (s == "EXP" || s == "exp") return FADE_EXP;
        return FADE_EQUAL;
    }
    return std::clamp(int(j.integer(FADE_EQUAL)), 0, 3);
}

void freeClipsFromJson(Track& tr, const Json& j) {
    tr.freeClips.clear();
    tr.rotorMoves.clear();
    bool rotary = false;
    for (int pg = 0; pg <= int(tr.sounds.size()); ++pg)
        if (manual(tr, pg)) { rotary = true; break; }
    if (!j.isArray()) return;
    for (const auto& cj : j.items()) {
        if (!cj.isObject() || tr.freeClips.size() >= 512) continue;
        FreeClip c;
        c.id = cj["id"].str("");
        c.name = cj["name"].str("");
        c.color = cj["color"].str("");
        c.start = std::max(0.0, cj["start"].num(0.0));
        c.dur = std::max(0.001, cj["dur"].num(4.0));
        c.offset = std::max(0.0, cj["offset"].num(0.0));
        c.rate = safeRate(cj["rate"].num(1.0));
        c.pitchSemi = clampf(float(cj["pitchSemi"].num(0.0)), -48.0f, 48.0f);
        c.gainDb = clampf(float(cj["gainDb"].num(0.0)), -60.0f, 24.0f);
        c.fadeIn = std::max(0.0, cj["fadeIn"].num(0.0));
        c.fadeOut = std::max(0.0, cj["fadeOut"].num(0.0));
        c.fadeCurve = fadeCurveFrom(cj["fadeCurve"]);
        c.loop = cj["loop"].integer(0) ? 1 : 0;
        c.mute = cj["mute"].integer(0) ? 1 : 0;
        c.media = int(cj["media"].integer(-1));
        if (cj["warpPts"].isArray()) {
            for (const auto& wp : cj["warpPts"].items()) {
                if (!wp.isArray() || wp.size() < 2 || c.warpPts.size() >= 256) continue;
                c.warpPts.push_back({ std::max(0.0, wp[0].num(0.0)), std::max(0.0, wp[1].num(0.0)) });
            }
            std::sort(c.warpPts.begin(), c.warpPts.end(), [](const FreeWarpPt& a, const FreeWarpPt& b) {
                return a.src < b.src || (a.src == b.src && a.dst < b.dst);
            });
        }
        if (cj["notes"].isArray()) {
            for (const auto& nj : cj["notes"].items()) {
                if (!nj.isObject() || c.notes.size() >= 8192) continue;
                FreeNote n;
                n.t = std::max(0.0, nj["t"].num(0.0));
                n.dur = std::max(0.001, nj["dur"].num(0.25));
                n.pitch = std::clamp(int(nj["pitch"].integer(60)), 0, 127);
                n.vel = std::clamp(int(nj["vel"].integer(100)), 1, 127);
                n.chan = std::clamp(int(nj["chan"].integer(0)), 0, 15);
                n.bend = clampf(float(nj["bend"].num(0.0)), -8192.0f, 8191.0f);
                c.notes.push_back(n);
            }
        }
        if (cj["cc"].isArray()) {
            for (const auto& kj : cj["cc"].items()) {
                if (!kj.isObject() || c.cc.size() >= 8192) continue;
                FreeCc e;
                e.t = std::max(0.0, kj["t"].num(0.0));
                e.cc = std::clamp(int(kj["cc"].integer(1)), 0, 127);
                e.val = std::clamp(int(kj["val"].integer(0)), 0, 127);
                c.cc.push_back(e);
            }
        }
        if (rotary && !c.mute && tr.free && tr.freeKind == FREE_MIDI) {
            const MidiTiming timing(c);
            for (int rep = 0; rep < timing.repeats; ++rep) {
                for (const auto& k : c.cc) {
                    if (k.cc != 1 && k.cc != 121) continue;
                    const double dst = timing.destination(rep * timing.period + k.t);
                    if (dst >= 0 && dst < c.dur)
                        tr.rotorMoves.emplace_back(c.start + dst, k.cc == 121 ? 0.f : float(k.val) / 127);
                }
            }
        }
        tr.freeClips.push_back(std::move(c));
    }
    std::stable_sort(tr.rotorMoves.begin(), tr.rotorMoves.end(),
        [](auto a, auto b) { return a.first < b.first; });
}

void markersFromJson(Song& s, const Json& j) {
    s.markers.clear();
    if (!j.isArray()) return;
    for (const auto& mj : j.items()) {
        if (!mj.isObject() || s.markers.size() >= 512) continue;
        Marker m;
        m.id = mj["id"].str("");
        m.name = mj["name"].str("MARKER");
        m.color = mj["color"].str("");
        m.timeBase = timeBaseFrom(mj["timeBase"]);
        m.at = std::max(0.0, mj["at"].num(0.0));
        s.markers.push_back(std::move(m));
    }
}

double FreeFormEngine::warpSrcToDst(const std::vector<FreeWarpPt>& pts, double src) {
    return mapPoints<false>(pts, src);
}

double FreeFormEngine::warpDstToSrc(const std::vector<FreeWarpPt>& pts, double dst) {
    return mapPoints<true>(pts, dst);
}

float FreeFormEngine::fadeGain(double t, double dur, double fadeIn, double fadeOut, int curve) {
    if (dur <= 0.0) return 1.0f;
    auto shape = [curve](double u) -> float {
        u = std::clamp(u, 0.0, 1.0);
        switch (curve) {
        case FADE_LINEAR: return float(u);
        case FADE_EQUAL:  return float(s88m::sin(u * (PI * 0.5)));
        case FADE_SCURVE: return float(u * u * (3.0 - 2.0 * u));
        case FADE_EXP:    return float(u * u);
        default:          return float(s88m::sin(u * (PI * 0.5)));
        }
    };
    float g = 1.0f;
    if (fadeIn > 1e-9 && t < fadeIn) g *= shape(t / fadeIn);
    if (fadeOut > 1e-9 && dur - t < fadeOut) g *= shape((dur - t) / fadeOut);
    return g;
}

double FreeFormEngine::secondsToBeats(const Song& s, double sec, double outside) {
    if (sec <= 0.0) return 0.0;
    if (outside > 0) return sec * outside / 60;
    if (s.curve.on()) {
        return s.curve.place(s.curve.perBpm() ? sec * s.bpm : sec) / 4.0;
    }
    if (!s.tempo.empty()) {
        double rem = sec;
        double beats = 0.0;
        for (size_t i = 0; i < s.tempo.size(); ++i) {
            const double curBpm = bpmIn(s.tempo[i].second);
            const double barStart = double(s.tempo[i].first) * 4.0;
            if (i == 0 && barStart > beats) {
                const double leadBeats = barStart - beats;
                const double leadSec = leadBeats * 60.0 / bpmIn(s.bpm);
                if (rem <= leadSec) return beats + rem * bpmIn(s.bpm) / 60.0;
                rem -= leadSec;
                beats = barStart;
            }
            if (i + 1 < s.tempo.size()) {
                const double nextBeat = double(s.tempo[i + 1].first) * 4.0;
                const double segBeats = std::max(0.0, nextBeat - beats);
                const double segSec = segBeats * 60.0 / curBpm;
                if (rem <= segSec) return beats + rem * curBpm / 60.0;
                rem -= segSec;
                beats = nextBeat;
            } else {
                return beats + rem * curBpm / 60.0;
            }
        }
    }
    return sec * bpmIn(s.bpm) / 60.0;
}

double FreeFormEngine::beatsToSeconds(const Song& s, double beats, double outside) {
    if (beats <= 0.0) return 0.0;
    if (outside > 0) return beats * 60 / outside;
    if (s.curve.on()) {
        return s.curve.at(beats * 4.0) / (s.curve.perBpm() ? s.bpm : 1);
    }
    if (!s.tempo.empty()) {
        double rem = beats;
        double curBeat = 0.0;
        double sec = 0.0;
        for (size_t i = 0; i < s.tempo.size(); ++i) {
            const double curBpm = bpmIn(s.tempo[i].second);
            const double barStart = double(s.tempo[i].first) * 4.0;
            if (i == 0 && barStart > curBeat) {
                const double step = std::min(rem, barStart - curBeat);
                sec += step * 60.0 / bpmIn(s.bpm);
                rem -= step;
                curBeat += step;
                if (rem <= 1e-12) return sec;
            }
            if (i + 1 < s.tempo.size()) {
                const double nextBeat = double(s.tempo[i + 1].first) * 4.0;
                const double step = std::min(rem, std::max(0.0, nextBeat - curBeat));
                sec += step * 60.0 / curBpm;
                rem -= step;
                curBeat += step;
                if (rem <= 1e-12) return sec;
            } else {
                return sec + rem * 60.0 / curBpm;
            }
        }
    }
    return beats * 60.0 / bpmIn(s.bpm);
}

std::string FreeFormEngine::formatSmpte(double sec, double fps) {
    if (!(fps > 0.0)) fps = 30.0;
    const double s = std::max(0.0, sec);
    const double totalFrames = std::floor(s * fps + 1e-6);
    const int fpsInt = std::max(1, int(std::round(fps)));
    const int ff = int(std::fmod(totalFrames, double(fpsInt)));
    const long totalSec = long(std::floor(s + 1e-9));
    const int ss = int(totalSec % 60);
    const int mm = int((totalSec / 60) % 60);
    const int hh = int(totalSec / 3600);
    char buf[32];
    std::snprintf(buf, sizeof buf, "%02d:%02d:%02d:%02d", hh, mm, ss, ff);
    return buf;
}

void FreeFormEngine::reset() {
    playSec = 0.0;
    playBeats = 0.0;
    for (auto& a : active) a = ActiveNote {};
    trackBend.fill(0.0f);
}

void FreeFormEngine::seek(double sec, double beats) {
    playSec = std::max(0.0, sec);
    playBeats = std::max(0.0, beats);
}

// Chase only the controller, without replaying notes or filling the event buffer.
// A value holds past the clip end. Events on the boundary play in the next block.
int16_t FreeFormEngine::expressionAt(const Track& tr) const {
    const double until = tr.timeBase == TB_BEATS ? playBeats : playSec;
    if (!tr.free || tr.freeKind != FREE_MIDI || until <= 0) return 0;
    int16_t value = 0;
    double latest = -1;
    for (const auto& clip : tr.freeClips) {
        if (clip.mute || clip.start >= until || clip.cc.empty()) continue;
        const MidiTiming timing(clip);
        for (const auto& k : clip.cc) {
            if (k.cc != 11 && k.cc != 121) continue;
            for (int rep = 0; rep < timing.repeats; ++rep) {
                const double dst = timing.destination(rep * timing.period + k.t);
                if (dst < 0 || dst >= clip.dur) continue;
                const double at = clip.start + dst;
                if (at < latest || !inSpan(at, 0, until)) continue;
                latest = at;
                value = k.cc == 11 ? int16_t(k.val + 1) : 0;
            }
        }
    }
    return value;
}

FreeFormEngine::ActiveNote* FreeFormEngine::freeNote() {
    for (auto& a : active) if (!a.active) return &a;
    return nullptr;
}

int FreeFormEngine::flushActiveNotes(FreeMidiEvent* out, int maxOut) {
    int count = 0;
    for (auto& a : active) {
        if (!a.active) continue;
        if (count < maxOut) {
            FreeMidiEvent e;
            e.offset = 0;
            e.kind = FreeMidiEvent::NoteOff;
            e.track = a.track;
            e.note = a.note;
            e.value = 64;
            e.own = a.own;
            out[count++] = e;
        }
        a.active = 0;
        a.track = -1;
    }
    trackBend.fill(0.0f);
    return count;
}

int FreeFormEngine::collectMidi(const Song& s, double sec0, double sec1, double beat0, double beat1,
                                int blockFrames, FreeMidiEvent* out, int maxOut, double outside) {
    int count = 0;
    if (!out || maxOut <= 0 || blockFrames <= 0) return 0;

    for (int t = 0; t < s.nTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        if (!tr.free || tr.freeKind != FREE_MIDI || tr.freeClips.empty()) continue;

        const bool useBeats = (tr.timeBase == TB_BEATS);
        const double t0 = useBeats ? beat0 : sec0;
        const double t1 = useBeats ? beat1 : sec1;
        if (t1 <= t0) continue;

        for (const FreeClip& clip : tr.freeClips) {
            if (clip.mute || clip.dur <= 0.0) continue;
            const double cStart = clip.start;
            const double cEnd = clip.start + clip.dur;
            if (cEnd <= t0 - 1e-9 || cStart >= t1 + 1e-9) continue;

            const MidiTiming timing(clip);
            for (int rep = 0; rep < timing.repeats; ++rep) {
                const double repShift = double(rep) * timing.period;

                for (const FreeNote& n : clip.notes) {
                    const double dst0 = timing.destination(repShift + n.t);
                    const double dst1 = timing.destination(repShift + n.t + n.dur);
                    if (dst1 <= 0.0 || dst0 >= clip.dur) continue;

                    const double onT = cStart + std::max(0.0, dst0);
                    const double offT = cStart + std::min(clip.dur, dst1);
                    if (offT <= onT) continue;

                    if (inSpan(onT, t0, t1) && count < maxOut) {
                        const int off = eventOffset(onT, t0, t1, blockFrames);
                        if (std::fabs(n.bend) > 0.01f && count < maxOut) {
                            FreeMidiEvent b;
                            b.offset = off;
                            b.kind = FreeMidiEvent::Bend;
                            b.track = t;
                            b.chan = n.chan;
                            b.bend = (n.bend / 8192.0f) * 2.0f;
                            out[count++] = b;
                            if (t < 32) trackBend[size_t(t)] = b.bend;
                        }
                        // (no place to remember its end by: it does not start)
                        if (ActiveNote* a = count < maxOut ? freeNote() : nullptr) {
                            FreeMidiEvent e;
                            e.offset = off;
                            e.kind = FreeMidiEvent::NoteOn;
                            e.track = t;
                            e.note = std::clamp(n.pitch, 0, 127);
                            e.value = std::clamp(n.vel, 1, 127);
                            e.chan = n.chan;
                            strokes = (strokes + 1) % 0x3FFFFFFFu;
                            e.own = STROKE + strokes;
                            const auto place = [&](double x) { return (useBeats ? x : secondsToBeats(s, x, outside)) * 4; };
                            e.at = place(onT); e.len = float(place(offT) - e.at);
                            out[count++] = e;
                            *a = { t, uint8_t(e.note), 1, useBeats, n.chan, onT, offT, e.own };
                        }
                    }
                }

                for (const FreeCc& k : clip.cc) {
                    const double dst = timing.destination(repShift + k.t);
                    if (dst < 0.0 || dst >= clip.dur) continue;
                    const double atT = cStart + dst;
                    if (inSpan(atT, t0, t1) && count < maxOut) {
                        FreeMidiEvent e;
                        e.offset = eventOffset(atT, t0, t1, blockFrames);
                        e.kind = FreeMidiEvent::Cc;
                        e.track = t;
                        e.note = std::clamp(k.cc, 0, 127);
                        e.value = std::clamp(k.val, 0, 127);
                        out[count++] = e;
                    }
                }
            }
        }
    }

    // the ends, each by the note it was started for: whatever has become of its clip since, and of others on its key
    for (auto& a : active) {
        const double t0 = a.beats ? beat0 : sec0, t1 = a.beats ? beat1 : sec1;
        if (!a.active || a.end >= t1 || t1 <= t0 || count >= maxOut) continue;
        FreeMidiEvent e;
        e.offset = eventOffset(std::max(a.end, t0), t0, t1, blockFrames);
        e.kind = FreeMidiEvent::NoteOff;
        e.track = a.track;
        e.note = a.note;
        e.value = 64;
        e.chan = a.chan;
        e.own = a.own;
        e.brief = a.start >= t0 && eventOffset(a.start, t0, t1, blockFrames) == e.offset;
        out[count++] = e;
        a = ActiveNote {};
    }

    if (count > 1) {
        std::sort(out, out + count, [](const FreeMidiEvent& a, const FreeMidiEvent& b) {
            if (a.offset != b.offset) return a.offset < b.offset;
            // the keys let go first (not one that is struck on this very sample), then a bend and the controllers, then the chord from the bottom up
            static constexpr int RANK[] = { 3, 0, 2, 1 };
            const auto rank = [](const FreeMidiEvent& e) { return e.kind == FreeMidiEvent::NoteOff && e.brief ? 4 : RANK[e.kind]; };
            if (rank(a) != rank(b)) return rank(a) < rank(b);
            return a.track != b.track ? a.track < b.track : a.note != b.note ? a.note < b.note : a.own < b.own;
        });
    }
    return count;
}

void FreeFormEngine::renderAudioTrack(const Song& s, const Track& tr, float* L, float* R, int frames, double sr,
                                      double sec0, double sec1, double beat0, double beat1) const {
    if (!tr.free || tr.freeKind != FREE_AUDIO || tr.freeClips.empty() || frames <= 0 || sr <= 0.0) return;

    const bool useBeats = (tr.timeBase == TB_BEATS);
    const double t0 = useBeats ? beat0 : sec0;
    const double t1 = useBeats ? beat1 : sec1;
    const double span = t1 - t0;
    if (span <= 0.0) return;

    const double dtPerSample = span / double(frames);
    const double refSecPerBeat = 60.0 / bpmIn(s.bpm);

    for (const FreeClip& clip : tr.freeClips) {
        if (clip.mute || clip.dur <= 0.0 || !clip.take || clip.take->n <= 0) continue;
        const double cStart = clip.start;
        const double cEnd = clip.start + clip.dur;
        if (cEnd <= t0 || cStart >= t1) continue;

        const Take& take = *clip.take;
        const double takeRate = take.rate > 0 ? double(take.rate) : sr;
        const double takeDurSec = double(take.n) / takeRate;
        const double clipGain = s88m::pow(10.0, double(clampf(clip.gainDb, -60.0f, 24.0f)) / 20.0);
        const double rate = safeRate(clip.rate) * s88m::pow(2.0, double(clip.pitchSemi) / 12.0);
        const bool hasWarp = !clip.warpPts.empty();
        // Keep BEATS-locked audio strictly monotonic across tempo ramps (base tempo sec/beat).
        const double unitToSec = useBeats ? refSecPerBeat : 1.0;

        for (int i = 0; i < frames; ++i) {
            const double curT = t0 + (double(i) + 0.5) * dtPerSample;
            if (curT < cStart || curT >= cEnd) continue;

            const double dstLocal = curT - cStart;
            const double srcLocal = hasWarp ? warpDstToSrc(clip.warpPts, dstLocal) : dstLocal;
            double srcSec = clip.offset + srcLocal * rate * unitToSec;
            if (srcSec < 0.0) continue;
            if (clip.loop) {
                if (takeDurSec > 1e-6) {
                    srcSec = std::fmod(srcSec, takeDurSec);
                    if (srcSec < 0.0) srcSec += takeDurSec;
                }
            } else if (srcSec >= takeDurSec) {
                continue;
            }

            const double fpos = srcSec * takeRate;
            const long iPos = long(std::floor(fpos));
            if (iPos < 0 || iPos >= take.n) continue;
            const float frac = float(fpos - double(iPos));
            const long iNext = (iPos + 1 < take.n) ? (iPos + 1) : (clip.loop ? 0 : iPos);

            const float sL0 = take.at(iPos, 0), sL1 = take.at(iNext, 0);
            const float sR0 = take.at(iPos, 1), sR1 = take.at(iNext, 1);
            const float g = float(clipGain) * fadeGain(dstLocal, clip.dur, clip.fadeIn, clip.fadeOut, clip.fadeCurve);

            L[i] += (sL0 + (sL1 - sL0) * frac) * g;
            R[i] += (sR0 + (sR1 - sR0) * frac) * g;
        }
    }
}

} // namespace s88
