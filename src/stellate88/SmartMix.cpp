// SMART MIX: each part's level, EQ and dynamics from its notes and its role; nothing rendered, measured or simulated
// (SmartMix.h).
#include "MixConst.h"
#include "SmartMix.h"
#include "SmartListen.h"
#include "Dests.h"
#include "Mangles.h"
#include "Mix.h"
#include "Insert.h"
#include "Fx.h"
#include "Audio.h"
#include <algorithm>
#include <cmath>
#include <map>
#include <memory>
#include <tuple>
#include "Maths.h"

namespace s88 {
namespace smart {

// ---- the effects pack (section 37): what each does to a level. The constants are measured (tests/s88fxpack.cpp prints
// each against what the DSP does to a chord at -18 dBFS); the parameters' parts are the programs' own arithmetic.
PackLevel packLevel(int type, const float* p) {
    auto u = [&](int q) { return std::clamp(double(p[q]), 0.0, 100.0) / 100; };
    auto pk = [&](int q, int n) { return std::clamp(int(std::lround(p[q])), 0, n - 1); };
    auto db = [](double d) { return s88m::pow(10.0, d / 10); };
    PackLevel r;
    r.known = true;
    switch (type) {
    case INS_HARMONIZER: {
        const double sp = u(3);
        if (pk(1, 3) == 2) r.wet = 0.62 * 0.62 * (1 + (1 - sp) * (1 - sp)); // (two voices, nearly alike)
        else r.wet = 0.8 * (1 + (1 - sp) * (1 - sp)) / 2; // (the windows' crossfades lose a little)
        r.correlated = false;
        break;
    }
    case INS_VOCODER: r.wet = db(0); r.correlated = false; break;
    case INS_SPRING: r.wet = db(-3 + 6 * (u(1) - 0.5)); r.correlated = false; break;
    case INS_ROTARY: r.wet = db(0.5); r.correlated = false; break;
    case INS_WAH: r.wet = db(-4); break;
    case INS_TREMOLO: {
        const double d = u(2);
        r.wet = pk(0, 3) == 2 ? 1 : (1 - d / 2) * (1 - d / 2) + d * d / 8 * 1.25; // (the mean of the gain's square: an optical cell's squared sine)
        break;
    }
    case INS_EXCITER: r.wet = db(0.4 * u(2) * (1 + u(1))); break;
    case INS_FORMANT: r.wet = db(-7.5); break;
    case INS_DEESSER: r.wet = pk(3, 2) ? db(-30) : 1; r.correlated = !pk(3, 2); break;
    case INS_RINGMOD: r.wet = 0.5 + 0.45 * u(3); r.correlated = false; break;
    case INS_SPACE: r.wet = db(0.7 * u(1)); break;
    case INS_TAPE: r.wet = 1; break;
    case INS_RESONATOR: r.wet = db(8); r.correlated = false; break; // (a part in tune with it rings: more than noise would)
    case INS_VINYL: r.wet = 1; break;
    case INS_LOFI: { static const double M[3] = { 2, 0.5, -2 }; r.wet = db(M[pk(0, 3)]); r.correlated = false; break; }
    // the doomed workstation's (section 37.1): the dry is in them, the repeats add their power (each repeat's gain
    // squared, a side's share), the rest what they do to a held part
    case INS_PINGPONG2: {
        const double d = 0.55 + 0.4 * u(2), side = (1 + (1 - u(3)) * (1 - u(3))) / 2;
        double e = 0;
        if (pk(0, 3) == 0) for (int k = 0; k < 16; ++k) e += s88m::pow(d, k);
        else for (int k = 0; k < 12; ++k) e += s88m::pow(d, 2 * (k + 1));
        r.wet = 1 + e * side * (pk(0, 3) == 2 ? 0.85 : 1);
        break;
    }
    case INS_MAILECHO: {
        const double fb = 0.3 + 0.6 * u(1);
        double e = 0;
        for (int g = 1; g <= 6; ++g) e += s88m::pow(fb, 2 * g);
        r.wet = 1 + e * 0.8;
        break;
    }
    case INS_WIDER: r.wet = pk(2, 2) ? 1 - 0.95 * u(0) : 1 - 0.95 * u(0) * 0.15; break;
    case INS_SPONSOR: {
        static const double EVERY[4] = { 16, 32, 64, 128 }, LEN[3] = { 4, 8, 16 };
        const double f = std::min(1.0, LEN[pk(2, 3)] / EVERY[pk(0, 4)]);
        r.wet = 1 - f + f * s88m::pow(10.0, -3 * u(1));
        break;
    }
    case INS_LAUGH: r.wet = 1; break; // (the audience now and then: not the part's level)
    case INS_FIRECHO: { // (section 62) the dry, and the repeats' power: LEVEL's square over the feedback's 1 - fb^2
        const double fb = 0.99 * u(1);
        r.wet = 1 + u(2) * u(2) * 0.7 / (1 - fb * fb);
        r.correlated = false;
        break;
    }
    case INS_BBD: { // (section 66) the dry and the line (Bbd.cpp), its mode not seen here: a chorus, 0.7 of the line each
        // side, its regeneration's repeats over 1 - g^2 (the line's own loss, its filters, taken as 0.7)
        const double g = u(3) * 0.4 * 0.7;
        r.wet = 1 + 0.49 / (1 - g * g);
        r.correlated = false;
        break;
    }
    case INS_VHS: r.wet = db(-0.5); break;
    case INS_AUTOTALENT: r.wet = 0.8; r.correlated = false; break;
    case INS_SHOEBOX: { // the hall as Insert.cpp sets it, swelled after each note (Doomed::swell): the swell holds it at the
        // note's peak times RISE times the swell's shape. Fitted in s88doomed, on a part with a note every 0.75 s: the shape's
        // mean square over 0.75 s, RISE's dB once (not twice: the gain's glide and its limits take the rest), +12.3 dB
        const float h[4] = { 60 + 0.4f * float(std::clamp(double(p[0]), 0.0, 100.0)), 0, p[3], 80 };
        r = packLevel(INS_HALL, h);
        const double secs = 0.2 + 2.8 * u(1), T = 0.75;
        double ms = 0;
        for (int i = 0; i < 64; ++i) {
            const double x = (i + 0.5) / 64 * T / secs, sh = x < 1 ? x * x * (3 - 2 * x) : s88m::exp(-(x - 1) * 1.5);
            ms += sh * sh / 64;
        }
        r.wet = std::max(r.wet, db(1.2 * u(2) * 10 + 12.3) * ms);
        break;
    }
    default: {
        const int fx = insertSendFx(type);
        if (fx == FX_OFF) { r.known = false; r.wet = 1; break; }
        FxSlot x; x.type = fx;
        for (int q = 0; q < 4; ++q) x.p[q] = p[q];
        r.correlated = false;
        if (isReverbFx(fx)) { // (what each program gives back of what it is sent, as a manual's table: a PLATE and a GATED
            // room all of it, a HALL or a SHIMMER a quarter (its tail spread thin), a ROOM a twelfth, a SPRING and REVERSE more)
            const double back = fx == FX_HALL || fx == FX_SHIMMER ? -6 : fx == FX_ROOM ? -11 : fx == FX_SPRING ? 2 : fx == FX_REVERSE ? 3.7 : 0;
            r.wet = RETURN_GAIN * RETURN_GAIN * db(back);
        }
        else if (fx == FX_ECHO || fx == FX_PINGPONG || fx == FX_TAPE) { const double fb = u(1) * (fx == FX_TAPE ? TAPE_FB_SCALE : ECHO_FB_SCALE); r.wet = RETURN_GAIN * RETURN_GAIN * 2.0 / (1 - fb * fb); } // (a held part's repeats add to it)
        else if (fx == FX_ENSEMBLE) r.wet = db(0);
        else { r.wet = db(0); r.correlated = true; } // FLANGER, PHASER: the dry and the swept copy, at half
        break;
    }
    }
    return r;
}
double insertLevelDb(const InsertSlot& in) {
    const PackLevel r = packLevel(in.type, in.p);
    if (!r.known) return 0;
    const double m = std::clamp(double(in.mix), 0.0, 100.0) / 100;
    const double pw = r.correlated ? s88m::pow((1 - m) + m * std::sqrt(r.wet), 2) : (1 - m) * (1 - m) + m * m * r.wet;
    return 10 * s88m::log10(std::max(1e-12, pw));
}
double packSendDb(const FxSlot& x) {
    float p[4] = { x.p[0], x.p[1], x.p[2], x.p[3] };
    switch (x.type) {
    case FX_SPRING: return 10 * s88m::log10(packLevel(INS_SPRING, p).wet);
    case FX_HARMONIZER: return 10 * s88m::log10(packLevel(INS_HARMONIZER, p).wet);
    case FX_ROTARY: return 10 * s88m::log10(packLevel(INS_ROTARY, p).wet);
    case FX_SPACE: return 3; // (it carries the dry)
    case FX_RESONATOR: return 0;
    default: return 0;
    }
}


// ============================================================================================ the notes
namespace {
inline double db10(double p) { return p > 1e-30 ? 10 * s88m::log10(p) : -300; }
inline double fromDb10(double d) { return s88m::pow(10.0, d / 10); }
// the q-th percentile of v (sorted here)
double pct(std::vector<double> v, double q) {
    if (v.empty()) return 0;
    std::sort(v.begin(), v.end());
    return v[std::min(v.size() - 1, size_t(q / 100 * double(v.size() - 1) + 0.5))];
}
bool hasWord(const std::string& s, std::initializer_list<const char*> ws) {
    std::string u = s;
    for (char& c : u) c = char(std::toupper(static_cast<unsigned char>(c)));
    for (const char* w : ws) if (u.find(w) != std::string::npos) return true;
    return false;
}
// semitones a patch sounds under the key it is played at: a tone of it an octave or two down (a sub oscillator, a
// ratio of 0.5, a sample's coarse), only the ones loud enough to be heard as the bottom (level 50 or more)
int patchShift(const Patch& P) {
    int sh = 0;
    for (const Op& o : P.ops) {
        if (o.type == OP_OFF || o.type == OP_DRUM || o.type == OP_MANGLE || o.level < 50 || o.fixed) continue;
        int k = 0;
        if (o.type == OP_SAMPLE) k = o.coarse;
        else { const double r = RATIOS[std::clamp(o.ratio, 0, 19)]; if (r > 0) k = int(std::lround(12 * s88m::log2(r))); }
        sh = std::min(sh, std::clamp(k, -24, 0));
    }
    return sh;
}
// a kit with a kick: a pad's drum model, Neural9 analog kick circuit (147/148), or a pad, sample or name that says so
bool kitHasKick(const Track& tr) {
    for (const Patch& P : tr.kit) {
        if (hasWord(P.name, { "KICK", "BD ", "BASS DRUM", "BOOM SUB" }) || P.name == "BD") return true;
        for (const Op& o : P.ops) {
            if (o.type == OP_DRUM && (o.wave == DR_KICK808 || o.wave == DR_KICK909)) return true;
            if (o.type == OP_SAMPLE && hasWord(o.sampleName, { "KICK", "BD" })) return true;
            if (o.type == OP_BUILT && !o.inst.empty()) {
                bool ok = false;
                const Json ji = Json::parse(o.inst, &ok);
                if (ok && ji["parts"].isArray()) {
                    for (const Json& pt : ji["parts"].items()) {
                        if (pt["kind"].str("") != "ddsp") continue;
                        const Json& st = pt["set"].isObject() ? pt["set"] : pt["params"];
                        const int ca = int(std::lround(st["coreA"].num(0)));
                        const int pa = int(std::lround(st["program"].num(0)));
                        if (ca == 0 && (pa == 147 || pa == 148)) return true;
                    }
                }
            }
        }
    }
    return false;
}
} // namespace

double together(const Part& a, const Part& b) {
    size_t ai = 0, both = 0;
    for (size_t k = 0; k < a.beats.size() && k < b.beats.size(); ++k) if (a.beats[k]) { ++ai; both += b.beats[k] != 0; }
    return ai ? double(both) / double(ai) : 0.0;
}

Parts analyze(const Song& s, double maxSecs) {
    Parts out;
    const double B = 60 / std::max(BPM_MIN, s.bpm); // a beat
    // the song: its sections in order, repeats included, at most 512 bars
    struct Sec { int scene, bars; double at; };
    std::vector<Sec> secs;
    double at = 0;
    for (const Section& x : s.sections) for (int r = 0; r < std::max(1, x.repeat); ++r) {
        if (at / (4 * B) >= 512) break;
        secs.push_back({ x.scene, std::max(1, x.bars), at });
        at += double(std::max(1, x.bars)) * 4 * B;
    }
    if (secs.empty() && !s.scenes.empty()) { secs.push_back({ 0, 8, 0 }); at = 32 * B; }
    if (maxSecs > 0 && at > maxSecs) at = maxSecs;
    const size_t nb = std::max<size_t>(1, size_t(std::ceil(at / B)));
    out.beats = double(nb);
    out.seconds = at;
    out.tracks.resize(size_t(s.nTracks));
    for (int t = 0; t < s.nTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        Part& pt = out.tracks[size_t(t)];
        pt.role = inferRole(tr);
        pt.drums = tr.mode == MODE_DRUMS;
        pt.beats.assign(nb, 0);
        // PLAYS INTO: an instrument's part is all its hands' notes; a track that plays into it has no sound to place
        if (tr.into >= 0) continue;
        std::vector<int> hands;
        for (int h = 0; h < s.nTracks; ++h) if ((h == t || s.tracks[size_t(h)].into == t) && !s.tracks[size_t(h)].mute) hands.push_back(h);
        if (hands.empty()) continue;
        auto mark = [&](double a0, double a1) {
            if (a0 >= at) return;
            const size_t b0 = size_t(std::max(0.0, a0 / B)), b1 = std::min(nb, size_t(std::max(0.0, std::min(a1, at) / B)) + 1);
            for (size_t b = b0; b < b1; ++b) pt.beats[b] = 1;
        };
        double gainDb = 0; // (the strip's inserts as a manual prints them; an AUDIO clip's own gain)
        for (int q = 0; q < tr.nInserts; ++q) if (tr.inserts[size_t(q)].on) gainDb += insertLevelDb(tr.inserts[size_t(q)]);
        if (tr.mode == MODE_AUDIO) { // (section 44: no notes; it plays where its clips are)
            const double sps = B / 4;
            double g = 0, n = 0;
            for (const Clip& c : tr.clips) { if (c.frames() <= 0) continue; mark(c.at * sps, (c.at + clipSteps(c, sps)) * sps); g += c.gain; ++n; }
            if (n > 0) gainDb += g / n;
        }
        std::vector<double> pitches, vels, onsets;
        double noteSecs = 0, hits = 0, laneSum = 0, laneN = 0;
        std::vector<std::pair<double, double>> spans; // (pitched: each note's start and end, for what sounds at once)
        std::map<std::tuple<int, int, int, int, int>, std::pair<Json, int>> rendered;
        const int nsrc = pt.drums || tr.mode == MODE_AUDIO ? 0 : int(tr.layers.size());
        for (int src = tr.mode == MODE_AUDIO ? 0 : -1; src < nsrc; ++src) { // the track's notes, then each layer's (a MANGLE's own sound)
            const Patch& SP = src < 0 ? tr.patch : tr.layers[size_t(src)].patch;
            const int shift = pt.drums ? 0 : patchShift(SP);
            for (int h : hands) for (const Sec& x : secs) {
                if (h != t && src >= 0) continue; // (the layers are the instrument's track's)
                const Track& ht = s.tracks[size_t(h)];
                const double stepSec = DIV_STEPS[std::clamp(ht.div, 0, 4)] * B / 4;
                if (x.at >= at || x.scene < 0 || x.scene >= int(s.scenes.size())) continue;
                const int p = s.scenes[size_t(x.scene)].pats[h];
                if (p < 0 || p >= int(ht.patterns.size())) continue;
                const int bars = std::min(x.bars, ht.patterns[size_t(p)].subs.empty() ? 32 : 128);
                auto key = std::make_tuple(h, x.scene, p, bars, src);
                auto it = rendered.find(key);
                if (it == rendered.end()) { int len = 16; Json notes = renderPattern(s, h, p, bars, x.scene, len, src); it = rendered.emplace(key, std::make_pair(std::move(notes), len)).first; }
                const Json& notes = it->second.first;
                const Pattern& pat = ht.patterns[size_t(p)];
                const LaneDef* lvlL = nullptr;
                if (h == t) for (const LaneDef& l : pat.lanes) if (l.on && l.dst == LD_LEVEL) lvlL = &l;
                const double span = double(bars) * 4 * B, secEnd = std::min(at, x.at + double(x.bars) * 4 * B);
                // the pads that do not play here (Sequencer.cpp): muted live, dropped by the scene, or by a PAD n MUTE lane
                const int padOff = pt.drums ? livePadMask(tr) | s.scenes[size_t(x.scene)].padMute[h] : 0;
                const LaneDef* padL[maxPads] = {};
                if (pt.drums) for (const LaneDef& l : pat.lanes) if (l.on && l.dst == LD_DEST && padMutePad(l.dest) >= 0) padL[padMutePad(l.dest)] = &l;
                const int plen = std::max(1, pat.len), barK = std::max(1, int(std::lround(16 / DIV_STEPS[std::clamp(ht.div, 0, 4)])));
                auto padLaneMuted = [&](int pad, long k) {
                    if (!padL[pad]) return false;
                    for (long j = k; j >= 0 && j > k - 2L * plen - 1; --j) { const int v = laneValue(*padL[pad], int(j % plen), int(j / plen), plen); if (v >= 0) return v >= 64; }
                    return false;
                };
                bool arp = false;
                for (const MangleDef& m : pat.mangles) arp = arp || (m.on && m.type == MG_ARP);
                for (int rep = 0; rep * bars < x.bars; ++rep) {
                    const double t0 = x.at + double(rep) * span;
                    std::vector<std::tuple<double, int, int, double>> ns; // start, note, velocity, length
                    for (const auto& n : notes.items()) {
                        if (n["c"].integer(0) == 4) continue; // a FILL step (no fill held)
                        const double st = t0 + (double(n["s"].integer(0)) + double(n["o"].num(0)) / 100) * stepSec;
                        if (st >= secEnd) continue;
                        if (pt.drums) {
                            const int pad = tr.padOf(int(n["n"].integer(0)));
                            if ((padOff >> pad) & 1 || padLaneMuted(pad, long(n["s"].integer(0)) + long(rep) * bars * barK)) continue;
                        }
                        int vel = int(std::clamp<long>(n["v"].integer(100), 1, 127));
                        if (lvlL && src < 0) { // (a LEVEL lane: the strip's level is the lane's value while it holds one)
                            const int lv = laneValue(*lvlL, int(n["s"].integer(0)) % plen, rep, plen);
                            if (lv >= 0 && tr.level > 0) { laneSum += s88m::pow(lv / 127.0 * 100 / double(tr.level), 2); laneN += 1; }
                            else if (tr.level > 0) { laneSum += 1; laneN += 1; }
                            pt.laned = true;
                        }
                        ns.emplace_back(st, int(n["n"].integer(60)), vel, double(std::max<long>(1, n["l"].integer(1))) * stepSec);
                    }
                    std::sort(ns.begin(), ns.end());
                    // a driver that folds a chord onto one voice (section 24), or an ARP: notes struck within 30 ms sound as one
                    if (!pt.drums && ((SP.drv.on && SP.drv.chord > 0) || arp) && ns.size() > 1) {
                        size_t w = 1;
                        for (size_t i = 1; i < ns.size(); ++i) if (std::get<0>(ns[i]) - std::get<0>(ns[w - 1]) > 0.03) ns[w++] = ns[i];
                        ns.resize(w);
                    }
                    for (size_t i = 0; i < ns.size(); ++i) {
                        auto [st, note, vel, len] = ns[i];
                        vels.push_back(vel);
                        onsets.push_back(st);
                        if (pt.drums) { hits += 1; mark(st, st + 0.05); continue; }
                        // MONO: a note ends where the next begins
                        if (tr.mode == MODE_MONO && i + 1 < ns.size()) len = std::min(len, std::get<0>(ns[i + 1]) - st);
                        const double end = std::min(secEnd, st + std::max(0.01, len));
                        pitches.push_back(std::clamp(note + shift, 0, 127));
                        spans.emplace_back(st, end);
                        noteSecs += end - st;
                        mark(st, end);
                    }
                }
            }
        }
        size_t active = 0;
        for (char b : pt.beats) active += b != 0;
        pt.activity = double(active) / double(nb);
        pt.sounds = active > 0;
        if (!pt.sounds) continue;
        if (!pitches.empty()) {
            pt.lo = int(pct(pitches, 0)); pt.p10 = int(pct(pitches, 10)); pt.med = int(pct(pitches, 50)); pt.p90 = int(pct(pitches, 90)); pt.hi = int(pct(pitches, 100));
            pt.lowHz = 440 * s88m::pow(2.0, (pt.lo - 69) / 12.0);
            // what sounds at once: the notes' time over the time any note sounds
            std::sort(spans.begin(), spans.end());
            double cover = 0, ce = -1e9, cs = 0;
            for (const auto& sp : spans) { if (sp.first > ce) { if (ce > cs) cover += ce - cs; cs = sp.first; ce = sp.second; } else ce = std::max(ce, sp.second); }
            if (ce > cs) cover += ce - cs;
            pt.poly = cover > 0 ? noteSecs / cover : 1;
        }
        if (pt.drums) pt.poly = hits / std::max(1.0, double(active));
        if (pt.drums) pt.kick = kitHasKick(tr);
        if (!vels.empty()) {
            double m = 0; for (double v : vels) m += v;
            pt.velMean = m / double(vels.size()); pt.velLo = pct(vels, 10); pt.velHi = pct(vels, 90);
        }
        if (onsets.size() > 1) {
            std::sort(onsets.begin(), onsets.end());
            std::vector<double> d;
            for (size_t i = 1; i < onsets.size(); ++i) if (onsets[i] - onsets[i - 1] > 0.001) d.push_back(onsets[i] - onsets[i - 1]);
            pt.ioi = pct(d, 50);
        }
        if (laneN > 0) pt.laneDb = db10(laneSum / laneN);
        // the rule: the fader (and its LEVEL lanes), the group it goes through, the velocities, what sounds at once,
        // the register, the inserts' gain
        double lvl = 0;
        if (tr.mode != MODE_AUDIO) lvl += std::clamp(20 * s88m::log10(std::max(1.0, pt.velMean) / 100), -12.0, 3.0);
        if (pt.drums) lvl += CHORD_DB * s88m::log2(std::max(0.25, pt.poly) / KIT_HITS);
        else if (pt.med >= 0) {
            lvl += CHORD_DB * s88m::log2(std::max(1.0, pt.poly));
            if (pt.med < 36) lvl -= LOW_REGISTER_DB * (36 - pt.med) / 12.0;
        }
        pt.inDb = REF_LUFS + lvl;
        lvl += 20 * s88m::log10(std::max(1e-3, double(tr.level) / 100)) + pt.laneDb + gainDb;
        if (const int o = s.outOf(tr); o > 0) {
            const GroupBus& g = s.groups[size_t(o - 1)];
            lvl += g.mute ? -100 : 20 * s88m::log10(std::max(1e-3, double(g.level) / 100));
        }
        pt.ruleDb = REF_LUFS + lvl;
    }
    return out;
}

// ============================================================================================ the mix
namespace {
Json setOp(Json path, Json value) { Json op = Json::object(); op.set("op", "set"); op.set("path", std::move(path)); op.set("value", std::move(value)); return op; }
const char* const NOTE_NAMES[12] = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };
std::string noteName(int n) { return std::string(NOTE_NAMES[((n % 12) + 12) % 12]) + std::to_string(n / 12 - 1); }
} // namespace

Json smartMix(const Song& s, const Json& doc, const Json& opts) {
    const double secs = opts["seconds"].num(0);
    Parts parts = analyze(s, secs);
    // what was heard (SmartListen.h) in place of the rule: a part's loudness at its strip, then its group's fader
    const Heard heard = Heard::from(opts["heard"]);
    if (heard.ok) for (size_t t = 0; t < parts.tracks.size() && t < heard.tracks.size(); ++t) {
        Part& x = parts.tracks[t];
        if (heard.tracks[t] < -60) { x.sounds = false; continue; } // (notes, but nothing comes out)
        if (!x.sounds) continue;
        double got = heard.tracks[t];
        if (const int o = s.outOf(s.tracks[t]); o > 0) {
            const GroupBus& g = s.groups[size_t(o - 1)];
            got += g.mute ? -100 : 20 * s88m::log10(std::max(1e-3, double(g.level) / 100));
        }
        x.inDb += got - x.ruleDb;
        x.ruleDb = got;
    }
    // where each role sits in the mix (LU, relative): PLACE_DB (SmartMix.h), or a genre's profile
    // (opts.profile = {roleTargets: {DRUMS, BASS, LEAD, PAD, KEYS, VOX, PERC, FX: dB}, drums: dB more for the drums and
    // the percussion}; a role it leaves out keeps the leveller's)
    double tgt[ROLE_COUNT];
    for (int r = 0; r < ROLE_COUNT; ++r) tgt[r] = PLACE_DB[r];
    // who carries the tune: the voice, else the lead. Beside a singer, a lead steps back, and so does a choir (more than
    // one note at once, or called one)
    std::vector<char> behind(size_t(s.nTracks), 0);
    {
        auto choir = [&](size_t t) { return parts.tracks[t].poly >= 1.5 || hasWord(s.tracks[t].name, { "CHOIR", "BACK", "HARMON", "BVOX" }); };
        bool singer = false;
        for (size_t t = 0; t < behind.size(); ++t) singer = singer || (parts.tracks[t].sounds && parts.tracks[t].role == ROLE_VOICE && !choir(t));
        for (size_t t = 0; singer && t < behind.size(); ++t) behind[t] = parts.tracks[t].role == ROLE_LEAD || (parts.tracks[t].role == ROLE_VOICE && choir(t));
    }
    double perc = 0;
    const Json& prof = opts["profile"];
    if (prof.isObject()) {
        // roleTargets: the places themselves; roleTargetsDb (or roleDb, the band's genre profiles: ui/stellate.js
        // B.MIX_PROFILES): offsets on the leveller's places. Names either case: DRUMS BASS LEAD PAD KEYS VOX|VOICE PERC FX|OTHER
        const Json& rt = prof["roleTargets"];
        const Json& ro = prof["roleTargetsDb"].isObject() ? prof["roleTargetsDb"] : prof["roleDb"];
        double percOff = 0;
        bool percSet = false;
        auto take = [&](std::initializer_list<const char*> names, double& to, bool* set = nullptr) {
            for (const char* k : names) {
                std::string lo = k;
                for (char& ch : lo) ch = char(std::tolower(static_cast<unsigned char>(ch)));
                if (rt[k].isNumber()) { to = rt[k].num(); if (set) *set = true; }
                else if (rt[lo].isNumber()) { to = rt[lo].num(); if (set) *set = true; }
                if (ro[k].isNumber()) to += ro[k].num(); else if (ro[lo].isNumber()) to += ro[lo].num();
            }
        };
        take({ "DRUMS" }, tgt[ROLE_DRUMS]); take({ "BASS" }, tgt[ROLE_BASS]); take({ "LEAD" }, tgt[ROLE_LEAD]); take({ "PAD" }, tgt[ROLE_PAD]);
        take({ "KEYS" }, tgt[ROLE_KEYS]); take({ "VOX", "VOICE" }, tgt[ROLE_VOICE]); take({ "FX", "OTHER" }, tgt[ROLE_OTHER]);
        perc = tgt[ROLE_DRUMS];
        take({ "PERC" }, percOff, &percSet);
        if (percSet) perc = percOff;
        const double dr = prof["drums"].isNumber() ? prof["drums"].num() : 0;
        tgt[ROLE_DRUMS] += dr; perc += dr;
    } else perc = tgt[ROLE_DRUMS];
    // the arrangement (an engineer's rule of thumb): with fewer parts nothing masks the supporting ones, so the keys, the pads
    // and the rest come forward, half a dB a part under six, at most 1.5. opts.arrangement 0: off
    int nParts = 0;
    for (int t = 0; t < s.nTracks; ++t) nParts += parts.tracks[size_t(t)].sounds;
    const double sparse = opts["arrangement"].isNumber() && opts["arrangement"].num() == 0 ? 0 : std::clamp(0.5 * (6 - nParts), 0.0, 1.5);
    for (int r : { ROLE_PAD, ROLE_KEYS, ROLE_OTHER }) tgt[r] += sparse;
    // a drum track named PERC (or a second drum track) takes the PERC target
    int firstDrums = -1;
    for (int t = 0; t < s.nTracks; ++t) if (parts.tracks[size_t(t)].role == ROLE_DRUMS && parts.tracks[size_t(t)].sounds && !hasWord(s.tracks[size_t(t)].name, { "PERC" })) { firstDrums = t; break; }
    // (opts.places: each part's own, in dB against each other, in place of its role's: a console's, ui/consoles.js)
    const Json& places = opts["places"];
    auto placeOf = [&](int t) {
        if (places[size_t(t)].isNumber()) return places[size_t(t)].num();
        const int role = parts.tracks[size_t(t)].role;
        if (role == ROLE_DRUMS && (hasWord(s.tracks[size_t(t)].name, { "PERC" }) || (firstDrums >= 0 && t != firstDrums))) return perc;
        if ((role == ROLE_KEYS || role == ROLE_PAD) && hasWord(s.tracks[size_t(t)].name, { "GUITAR", "GTR" })) return tgt[role] + GUITAR_DB - PLACE_DB[role] - sparse;
        return tgt[std::clamp(role, 0, ROLE_COUNT - 1)] - (!behind[size_t(t)] ? 0.0 : role == ROLE_VOICE ? CHOIR_BACK_DB : LEAD_BACK_DB);
    };
    // (opts.raise: dB over its place for a part that would be lost there: SmartClear.h)
    // (opts.words {t, db}: where the words of the one who sings them are followed, from her place: SmartClear.h)
    const Json& words = opts["words"];
    auto offsetOf = [&](int t) { return placeOf(t) + std::clamp(opts["raise"][size_t(t)].num(0), 0.0, 3.0) + (words["t"].integer(-1) == t ? words["db"].num(0) : 0); };
    const auto on = [&](const char* k) { return !(opts[k].isNumber() && opts[k].num() == 0); };
    Json ops = Json::array();
    std::vector<Json> perTrack(size_t(s.nTracks), Json::object());
    Json eqNotes = Json::object();
    const auto copy = std::unique_ptr<Song>(new Song(s)); // (a big thing for a browser's stack)
    Song& after = *copy;
    {
        PlanIn in { s, doc, parts, prof, {} };
        for (int t = 0; t < s.nTracks; ++t) in.offsetDb.push_back(offsetOf(t));
        if (on("inserts")) dynPlan(in, after, ops, perTrack);
        if (on("eq")) eqPlan(in, after, ops, perTrack, eqNotes);
    }
    const bool levels = on("levels");
    // the anchor: the parts' middle against their places; a part that should come up but is at the top of its fader
    // brings the others down instead (the master's trim brings the song back)
    std::vector<double> anchors;
    for (int t = 0; t < s.nTracks; ++t) if (parts.tracks[size_t(t)].sounds) anchors.push_back(parts.tracks[size_t(t)].ruleDb - offsetOf(t));
    double A = pct(anchors, 50);
    auto laneTopOf = [&](int t) {
        int top = 0;
        if (parts.tracks[size_t(t)].laned) for (const Pattern& pt : s.tracks[size_t(t)].patterns) for (const LaneDef& l : pt.lanes) if (l.on && l.dst == LD_LEVEL) for (int v : l.vals) top = std::max(top, v);
        return top;
    };
    double shortfall = 0;
    for (int t = 0; t < s.nTracks; ++t) {
        const Part& x = parts.tracks[size_t(t)];
        if (!x.sounds) continue;
        const int top = laneTopOf(t);
        const double up = (A + offsetOf(t)) - x.ruleDb - (heard.ok ? 0.0 : 1.0), room = top > 0 ? 20 * s88m::log10(127.0 / top) : 20 * s88m::log10(100 / std::max(1.0, double(s.tracks[size_t(t)].level)));
        if (up > 0.5) shortfall = std::max(shortfall, up - room);
    }
    A -= std::min(24.0, shortfall);
    // heard: the faders are set, not nudged, so they do not depend on where they stood. The highest goes to 90 (a LEVEL
    // lane's top to 114 of its 127), and the master's trim, the first thing in its chain, makes up what is left
    // (opts.near: dB within which a part is where it belongs. The others are brought to the middle of the parts as they
    // stand, those near it stay, and the whole is set only if it is off too: a mix that is right already is left as it is)
    const double near = heard.ok ? opts["near"].num(0) : 0;
    double all = 0; // (dB that every fader goes down by, where one has no room to come up: the master's trim makes it up)
    if (near > 0) {
        A = pct(anchors, 50);
        for (int t = 0; t < s.nTracks; ++t) {
            const Part& x = parts.tracks[size_t(t)];
            if (!x.sounds || s.tracks[size_t(t)].level <= 0) continue;
            const int top = laneTopOf(t);
            const double up = A + offsetOf(t) - x.ruleDb, room = 20 * s88m::log10(top > 0 ? 127.0 / top : 100 / double(s.tracks[size_t(t)].level));
            if (up > near) all = std::max(all, up - room);
        }
    }
    if (heard.ok && near <= 0) {
        A = 1e9;
        for (int t = 0; t < s.nTracks; ++t) {
            const Part& x = parts.tracks[size_t(t)];
            if (!x.sounds || s.tracks[size_t(t)].level <= 0) continue;
            const int top = laneTopOf(t);
            const double room = 20 * s88m::log10(top > 0 ? 114.0 / top : 90 / double(s.tracks[size_t(t)].level));
            A = std::min(A, x.ruleDb + room - offsetOf(t));
        }
        if (A > 1e8) A = pct(anchors, 50);
    }
    Json tracks = Json::array();
    double sumP = 0, sumP0 = 0, anyAct = 0; // (the master: the parts' power while they play, by the share of the song each plays)
    std::vector<char> any(size_t(parts.beats), 0);
    for (int t = 0; t < s.nTracks; ++t) {
        const Track& tr = s.tracks[size_t(t)];
        const Part& x = parts.tracks[size_t(t)];
        double delta = 0;
        std::string why = tr.mute ? "muted" : !x.sounds ? "silent" : "within";
        if (x.sounds && levels) {
            const double off = x.ruleDb - (A + offsetOf(t));
            if (heard.ok) { if (std::fabs(off) > std::max(0.25, near)) { delta = -off; why = off > 0 ? "down" : "up"; } } // (heard, not reckoned: all the way)
            else if (std::fabs(off) > 1.5) { delta = -deadBandMove(off); why = off > 0 ? "down" : "up"; }
            delta -= all;
        }
        // a track with LEVEL lanes plays at their values where they hold (Process.cpp): they move with the fader, by as
        // much (at most to 127, the fader's 100)
        const int laneTop = laneTopOf(t);
        double g = s88m::pow(10.0, delta / 20);
        if (laneTop > 0 && laneTop * g > 127) { g = std::max(1.0, 127.0 / laneTop); if (why == "up") why = "at the top"; }
        double lv = double(tr.level) * g;
        if (lv > 100 && lv > double(tr.level)) { lv = std::max(double(tr.level), 100.0); if (why == "up") why = "at the top"; } // (never pushed past 100; one there already may come down)
        lv = std::round(std::clamp(lv, 0.0, 200.0) * 10) / 10;
        if (std::fabs(lv - double(tr.level)) >= 0.05) {
            Json path = Json::array(); path.push("tracks"); path.push(t); path.push("level");
            ops.push(setOp(path, lv));
            after.tracks[size_t(t)].level = float(lv);
        }
        if (!x.laned) g = lv / std::max(1e-3, double(tr.level));
        if (x.laned && std::fabs(20 * s88m::log10(g)) >= 0.05) {
            const Json& pats = doc["tracks"][size_t(t)]["patterns"];
            for (size_t pi = 0; pi < pats.size(); ++pi) {
                const Json& lanes = pats[pi]["lanes"];
                for (size_t li = 0; li < lanes.size(); ++li) {
                    const Json& ln = lanes[li];
                    if (!(ln["dst"].str("") == "LEVEL" || (ln["dst"].isNumber() && ln["dst"].integer(0) == LD_LEVEL)) || !ln["vals"].isArray()) continue;
                    Json vals = Json::array();
                    for (const auto& v : ln["vals"].items()) { const long q = v.integer(-1); vals.push(q < 0 ? Json(int(q)) : Json(int(std::clamp(std::lround(double(q) * g), 0L, 127L)))); }
                    Json path = Json::array(); path.push("tracks"); path.push(t); path.push("patterns"); path.push(int(pi)); path.push("lanes"); path.push(int(li)); path.push("vals");
                    ops.push(setOp(path, vals));
                }
            }
        }
        const double moved = 20 * s88m::log10(std::max(1e-3, g));
        if (x.sounds) {
            sumP += x.activity * fromDb10(x.ruleDb + moved); sumP0 += x.activity * fromDb10(x.ruleDb);
            for (size_t b = 0; b < any.size() && b < x.beats.size(); ++b) any[b] |= x.beats[b];
        }
        const double now = double(tr.level) * s88m::pow(10.0, x.laneDb / 20);
        Json r = Json::object();
        r.set("t", t); r.set("name", tr.name); r.set("role", ROLE_NAMES[x.role]);
        r.set("levelBefore", double(tr.level)); r.set("levelAfter", lv); r.set("moved", std::round(moved * 10) / 10);
        r.set("levelNow", std::round(now * 10) / 10); r.set("levelWant", std::round(now * g * 10) / 10);
        if (x.laned) r.set("lanes", true);
        if (x.sounds) {
            r.set("loudness", std::round(x.ruleDb * 10) / 10); r.set("loudnessAfter", std::round((x.ruleDb + moved) * 10) / 10);
            r.set("target", std::round((A + offsetOf(t)) * 10) / 10);
            if (x.lo >= 0) { r.set("range", noteName(x.p10) + "-" + noteName(x.p90)); r.set("lowest", noteName(x.lo)); }
            r.set("poly", std::round(x.poly * 10) / 10);
        }
        if (behind[size_t(t)]) r.set("behind", true);
        r.set("activity", std::round(x.activity * 100) / 100);
        r.set("velLo", x.velLo); r.set("velHi", x.velHi);
        r.set("why", why);
        for (const auto& kv : perTrack[size_t(t)].members()) r.set(kv.first, kv.second); // (the EQ's and the inserts')
        tracks.push(r);
    }
    // the song's trim: the master at the target, from the parts' sum while anything plays, through the MASTER fader
    for (char b : any) anyAct += b != 0;
    anyAct /= std::max(1.0, double(any.size()));
    const double target = opts["target"].num(-14), levelDb = 20 * s88m::log10(std::max(1e-3, double(s.master) / 100 * MASTER_GAIN));
    const double g0 = s.mix.gain, sum = sumP > 0 && anyAct > 0 ? db10(sumP / anyAct) + levelDb : -100;
    double g = g0;
    if (sum > -90 && levels) g = std::round(std::clamp(target - sum, -24.0, 24.0) * 100) / 100;
    // heard: the output is where it is, and the faders move the mix by what they do to its sum
    if (heard.ok && heard.master > -60 && levels && sumP > 0 && sumP0 > 0) g = std::round(std::clamp(g0 - db10(sumP / sumP0) + (target - heard.master) / opts["heard"]["slope"].num(1), -24.0, 24.0) * 100) / 100;
    if (near > 0 && std::fabs(target - heard.master) <= near / 2 && std::fabs(g - g0) <= near / 2) g = g0;
    if (std::fabs(g - g0) >= 0.01) {
        Json path = Json::array();
        path.push("mix");
        if (doc["mix"].isObject()) { path.push("gain"); ops.push(setOp(path, g)); }
        else { Json m = Json::object(); m.set("gain", g); ops.push(setOp(path, m)); }
    }
    Json master = Json::object();
    const double before = sumP0 > 0 && anyAct > 0 ? db10(sumP0 / anyAct) + levelDb + g0 : -100;
    master.set("before", std::round(before * 10) / 10);
    master.set("after", std::round((sum + g) * 10) / 10);
    master.set("gainBefore", g0); master.set("gainAfter", g);
    master.set("limited", false);
    master.set("target", target);
    Json report = Json::object();
    report.set("tracks", tracks);
    report.set("master", master);
    report.set("seconds", std::round(parts.seconds));
    if (eqNotes.size() > 0) report.set("eq", eqNotes);
    Json res = Json::object();
    res.set("ops", ops);
    res.set("report", report);
    return res;
}

} // namespace smart
} // namespace s88
