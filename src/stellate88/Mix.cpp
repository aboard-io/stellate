#include "OrganConsole.h"
#include "Mix.h"
#include "Kinds.h"
#include "FilterLib.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include "Maths.h"

namespace s88 {

const char* const ROLE_NAMES[ROLE_COUNT] = { "AUTO", "DRUMS", "BASS", "LEAD", "VOICE", "PAD", "KEYS", "OTHER" };

int roleIndex(const std::string& name) {
    for (int i = 0; i < ROLE_COUNT; ++i) if (name == ROLE_NAMES[i]) return i;
    return ROLE_AUTO;
}

int inferRole(const Track& t) {
    if (t.role > ROLE_AUTO && t.role < ROLE_COUNT) return t.role;
    if (t.mode == MODE_DRUMS) return ROLE_DRUMS;
    if (t.mode == MODE_AUDIO) { // (section 44: no notes to go by; its name, else OTHER)
        auto has = [&](const char* w) { return t.name.find(w) != std::string::npos; };
        if (has("VOX") || has("VOC") || has("VOICE") || has("SING")) return ROLE_VOICE;
        if (has("DRUM") || has("BEAT") || has("LOOP") || has("BREAK") || has("PERC")) return ROLE_DRUMS;
        if (has("BASS") || has("SUB")) return ROLE_BASS;
        if (has("LEAD") || has("GTR") || has("GUITAR") || has("SOLO")) return ROLE_LEAD;
        if (has("PAD") || has("STRING") || has("CHOIR")) return ROLE_PAD;
        if (has("KEYS") || has("PIANO")) return ROLE_KEYS;
        return ROLE_OTHER;
    }
    if (trackSings(t)) return ROLE_VOICE; // (a VOICE lifted into a MANGLE's layer sings too)
    auto has = [&](const char* w) { return t.name.find(w) != std::string::npos; };
    if (has("VOICE") || has("VOCAL") || has("SINGER")) return ROLE_VOICE; // (the voice's part, whatever plays it)
    if (has("BASS") || has("SUB")) return ROLE_BASS;
    if (has("RISER") || has("FX") || has("NOISE") || has("SWEEP")) return ROLE_OTHER;
    // the notes: their middle pitch, their mean length
    int hist[128] = {};
    long count = 0;
    double steps = 0;
    for (const Pattern& p : t.patterns)
        for (const NoteEv& n : p.notes) { ++hist[std::clamp(n.n, 0, 127)]; ++count; steps += n.l; }
    int med = 60;
    if (count > 0) for (long acc = 0, k = 0; k < 128; ++k) { acc += hist[k]; if (acc * 2 >= count) { med = int(k); break; } }
    if (count > 0 && med < 48) return ROLE_BASS;
    if (has("LEAD")) return ROLE_LEAD;
    if (has("PAD") || has("CHOIR") || has("STRING") || has("ORGAN")) return ROLE_PAD;
    if (has("KEYS") || has("PIANO") || has("STAB") || has("CHORD") || has("EP")) return ROLE_KEYS;
    if (t.mode != MODE_POLY) return ROLE_LEAD;
    const double meanLen = count > 0 ? steps / double(count) : 1;
    float attack = 0;
    for (const Op& o : t.patch.ops) if (o.type != OP_OFF) attack = std::max(attack, o.env.a);
    for (const OpLayer& L : t.layers) attack = std::max(attack, t.patch.ops[size_t(L.op)].env.a);
    return meanLen >= 4 || attack > 120 ? ROLE_PAD : ROLE_KEYS;
}

// ====================================================================== drive and resonance compensation
namespace {
// dB to add, measured on the voice at C3 (a saw and a sine, cutoff 110 and 70, averaged): see Mix.h
constexpr float DRIVE_DB[6] = { 0, -0.45f, 0.2f, 0.9f, 1.6f, 2.15f };      // drive 0, 20 .. 100
constexpr float CLEAN_DB = 0.6f; // a filter's sound at DRIVE 0 is clean: a full one is 1.3 dB louder than through the curve, a quiet one the same
constexpr float LADDER_RES_DB[5] = { 0, 1.45f, 2.7f, 3.5f, 3.9f };        // the 24 dB ladder, resonance 0, 25 .. 100
constexpr float ACID_RES_DB[5] = { 0, 2.2f, 3.6f, 4.5f, 4.9f };          // ACID 24 (the saturating ladder)
constexpr float SVF_RES_DB[5] = { 0, -0.1f, -0.3f, -0.55f, -0.9f };       // the 12 dB state-variable modes
float lerpTable(const float* t, int n, float x01) {
    const float x = clampf(x01, 0, 1) * float(n - 1);
    const int i = std::min(n - 2, int(x));
    return t[i] + (t[i + 1] - t[i]) * (x - float(i));
}
inline float dbToLin(float db) { return s88m::pow(10.f, db / 20); }
inline float msToDb(float ms) { return ms > 1e-10f ? 10 * s88m::log10(ms) : -100.f; }
} // namespace

float loudnessCompDb(int filter, float drive, float res, int filter2, float res2) {
    float db = lerpTable(DRIVE_DB, 6, drive / 100);
    if (filter + filter2 > 0 && drive < 20) db -= CLEAN_DB * (1 - std::max(0.f, drive) / 20);
    const auto resonance = [](int f, float r) {
        const int loud = isd::filterInfo(f).loud; // (the library's types take the table of the kind they are: FilterLib.h)
        return loud == 1 ? lerpTable(LADDER_RES_DB, 5, r / 100) : loud == 2 ? lerpTable(ACID_RES_DB, 5, r / 100) : f > 0 ? lerpTable(SVF_RES_DB, 5, r / 100) : 0.f;
    };
    return db + resonance(filter, res) + resonance(filter2, res2);
}

// ====================================================================== the trim
void TrackTrim::Svf::set(double hz, double q, double rate) {
    const double gg = s88m::tan(PI * std::min(hz, rate * 0.45) / rate);
    g = float(gg);
    k = float(1 / q);
    a1 = float(1 / (1 + gg * (gg + 1 / q)));
    a2 = float(gg) * a1;
    a3 = float(gg) * a2;
}

namespace {
constexpr int PIECE = 32; // the analysis and the compensation's glide every 32 samples (0.7 ms at 48 kHz)
constexpr double AN_HZ[numBands] = { 120, 280, 1000, 3500, 7500 };
constexpr double AN_Q[numBands] = { 0.7071, 0.8, 0.7, 0.9, 0.7071 };
} // namespace

void TrackTrim::prepare(double rate) {
    sr = rate;
    const double hr = sr / 2; // the analyser runs at half rate
    for (auto& t : ts) {
        for (int b = 0; b < numBands; ++b) {
            Svf f;
            f.set(AN_HZ[b], AN_Q[b], hr);
            t.an.a1[b] = f.a1; t.an.a2[b] = f.a2; t.an.a3[b] = f.a3;
            t.an.m0[b] = b == BAND_AIR ? 1.f : 0.f;                                  // AIR: the high-pass, x - k bp - lp
            t.an.m1[b] = b == BAND_SUB ? 0.f : b == BAND_AIR ? -f.k : f.k;            // the bands between: k bp (unity peak)
            t.an.m2[b] = b == BAND_SUB ? 1.f : b == BAND_AIR ? -1.f : 0.f;            // SUB: the low-pass
        }
    }
    const double piece = PIECE / sr;
    auto k = [&](double secs) { return float(1 - s88m::exp(-piece / secs)); };
    slowK = k(0.25); // what a track usually has in a band (the MIX page's display)
    compK = k(0.05);
    reset();
}

void TrackTrim::reset() {
    for (auto& t : ts) {
        for (int b = 0; b < 8; ++b) t.an.ic1[b] = t.an.ic2[b] = 0;
        for (int b = 0; b < numBands; ++b) t.slow[b] = 0;
        t.comp = 1; t.compTarget = 1; t.half = 0; t.quiet = true;
    }
}

bool stringPatch(const Patch& p) {
    bool any = false;
    for (const Op& o : p.ops) {
        if (o.type == OP_OFF) continue;
        if (o.type != OP_PHYS || kind::woodOf(o.wave) < 0) return false;
        any = true;
    }
    return any;
}

void TrackTrim::process(const Song& S, float* const* L, float* const* R, const float* gain, const float* drive, const float* res, int n, MixStatus& st,
                        const int* snd) {
    const int nt = std::clamp(S.nTracks, 0, numTracks);
    st.organ = false;
    bool continuous[numTracks] = {}, settleSilent[numTracks] = {}, organ[numTracks] = {};
    float settle[numTracks] = {};
    // the tracks' roles, their compensation and whether they sound at all this block
    for (int t = 0; t < nt; ++t) {
        const Track& tr = S.tracks[size_t(t)];
        TrackState& s = ts[t];
        st.role[t] = tr.roleNow;
        // the preset's trim (patch.gain, the leveller's) and the drive/resonance compensation
        float cdb = 0;
        const int pg = snd != nullptr ? snd[t] : 0;
        const auto& patch = tr.sound(pg);
        if (tr.mode != MODE_DRUMS) {
            organ[t] = organPatch(tr, pg);
            settleSilent[t] = organ[t] || sharedReedPatch(patch);
            continuous[t] = settleSilent[t] || stringPatch(patch);
        }
        if (tr.mode == MODE_DRUMS) {
            const auto& kit = tr.kitOf(pg);
            for (const Patch& P : kit) cdb += P.gain + (S.mix.comp ? loudnessCompDb(P.filter, P.drive, P.res, P.filter2, P.res2) : 0.f);
            cdb /= float(std::max<size_t>(1, kit.size()));
        } else cdb = tr.sound(pg).gain + (S.mix.comp ? loudnessCompDb(tr.sound(pg).filter, drive[t], res[t], tr.sound(pg).filter2, tr.sound(pg).res2) : 0.f);
        st.comp[t] = cdb;
        s.compTarget = dbToLin(cdb);
        float pk = 0;
        for (int i = 0; i < n; ++i) pk = std::max(pk, std::fabs(L[t][i]) + std::fabs(R[t][i]));
        s.quiet = pk < 1e-7f;
        if (organ[t] && !s.quiet && gain[t] > 0) st.organ = true;
        // A converter can round a soft attack down to silence. Fade the
        // silent-block trim shortcut too, or the NEXT block jumps in gain
        // when the last trace of the original attack disappears.
        const float wear = patch.age;
        if (wear > 0 && wear < 1 && patch.bits > 12 && !continuous[t]) {
            const float dry = pk / (1 - wear);
            s.quiet = dry < 1e-7f;
            settle[t] = wear * clampf(2 - dry / 1e-5f, 0, 1);
        }
    }
    for (int i0 = 0; i0 < n; i0 += PIECE) {
        const int m = std::min(PIECE, n - i0);
        const float scale = float(m) / PIECE;
        for (int t = 0; t < nt; ++t) {
            TrackState& s = ts[t];
            // analyse: each track's band energies, as the mix hears it (after its fader), for the MIX page
            float acc[numBands] = {}, acc8[8] = {};
            if (!s.quiet && gain[t] > 0) {
                const float gg = gain[t] * 0.5f;
                const float* l = L[t] + i0;
                const float* r = R[t] + i0;
                // the piece at half rate, into a local buffer, and the filters' state in locals (no aliasing with the
                // track's buffers), so the eight lanes run as SIMD
                float hb[PIECE / 2];
                int nh = 0;
                float half = s.half;
                for (int i = 0; i < m; ++i) {
                    const float x = (l[i] + r[i]) * gg;
                    if ((i & 1) == 0) half = x;
                    else hb[nh++] = (x + half) * 0.5f;
                }
                s.half = half;
                const auto& a = s.an;
                float ic1[8], ic2[8];
                for (int b = 0; b < 8; ++b) { ic1[b] = a.ic1[b]; ic2[b] = a.ic2[b]; }
                for (int i = 0; i < nh; ++i) {
                    const float h = hb[i];
                    for (int b = 0; b < 8; ++b) {
                        const float v3 = h - ic2[b], v1 = a.a1[b] * ic1[b] + a.a2[b] * v3, v2 = ic2[b] + a.a2[b] * ic1[b] + a.a3[b] * v3;
                        ic1[b] = 2 * v1 - ic1[b];
                        ic2[b] = 2 * v2 - ic2[b];
                        const float y = a.m0[b] * h + a.m1[b] * v1 + a.m2[b] * v2;
                        acc8[b] += y * y;
                    }
                }
                for (int b = 0; b < 8; ++b) { s.an.ic1[b] = ic1[b]; s.an.ic2[b] = ic2[b]; }
                for (int b = 0; b < numBands; ++b) acc[b] = acc8[b] * 2.f / float(std::max(1, m));
            }
            for (int b = 0; b < numBands; ++b) {
                s.slow[b] += (acc[b] - s.slow[b]) * slowK * scale;
                if (s.slow[b] < 1e-12f) s.slow[b] = 0;
            }
            // the trim and compensation, glided
            // A quiet release can share a block with a landing. Never
            // let the length or peak of that block set the trim.
            if (continuous[t]) {
                for (int i = i0; i < i0 + m; ++i) {
                    // Settle a reed's trim during silent pre-roll, even when
                    // the attack falls in the same callback as the silence.
                    if (settleSilent[t] && L[t][i] == 0 && R[t][i] == 0) {
                        s.comp = s.compTarget;
                        continue;
                    }
                    const float d = s.compTarget - s.comp;
                    const float next = s.comp + d * (compK / PIECE);
                    s.comp = next == s.comp ? s.compTarget : next;
                    L[t][i] *= s.comp;
                    R[t][i] *= s.comp;
                    // Reserve headroom above the single-key range, after
                    // the GM trim. Link the channels to keep the image.
                    if (organ[t]) {
                        const float p = std::max(std::abs(L[t][i]), std::abs(R[t][i]));
                        if (p > .45f) {
                            const float over = p - .45f;
                            const float k = (.45f + over / (1 + 3 * over)) / p;
                            L[t][i] *= k;
                            R[t][i] *= k;
                        }
                    }
                }
                continue;
            }
            const float c0 = s.comp;
            if (s.quiet) s.comp = s.compTarget; // nothing sounds: it can jump
            else s.comp += (s.compTarget - s.comp) * compK * scale;
            if (s.quiet) continue;
            const float dc = (s.comp - c0) / float(m);
            float* l = L[t] + i0;
            float* r = R[t] + i0;
            if (c0 != 1 || dc != 0) for (int i = 0; i < m; ++i) { const float c = c0 + dc * float(i + 1); l[i] *= c; r[i] *= c; }
        }
    }
    for (int t = 0; t < nt; ++t) {
        TrackState& s = ts[t];
        if (settle[t] > 0) s.comp += (s.compTarget - s.comp) * settle[t];
        for (int b = 0; b < numBands; ++b) st.bands[t][b] = msToDb(s.slow[b]);
        for (int b = 0; b < 8; ++b) { if (std::fabs(s.an.ic1[b]) < 1e-20f) s.an.ic1[b] = 0; if (std::fabs(s.an.ic2[b]) < 1e-20f) s.an.ic2[b] = 0; }
    }
    for (int t = nt; t < numTracks; ++t) { st.comp[t] = 0; for (auto& b : st.bands[t]) b = -100; }
}

} // namespace s88
