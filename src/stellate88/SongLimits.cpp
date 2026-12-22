// LIMITS: song.limits read, its named starting points, and the output at a limited rate and word length (SongLimits.h)
#include "SongLimits.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88 {

const LimitField LIMIT_FIELDS[numLimitFields] = {
    { "tracks", &Limits::tracks, 1, numTracks, "" },
    { "voices", &Limits::voices, 1, 2 * numTracks * numVoices, "" },
    { "operators", &Limits::operators, 1, operatorsFree, "" },
    { "slots", &Limits::slots, 1, numOps, "" },
    { "effects", &Limits::effects, 1, effectsFree, "cycles" },
    { "rate", &Limits::rate, 1000, 192000, "Hz" },
    { "bits", &Limits::bits, 1, 24, "" },
    { "memory", &Limits::memory, 64, 1048576, "KB" },
};

// (ui/model.js M.LIMIT_PRESETS is the same table: tests/s88limits.cpp --js prints it, tests/ui/limits.js compares)
const LimitPreset LIMIT_PRESETS[] = {
    { "FREE", "No limits", "{}" },
    { "16 BIT 44 KHZ", "The mix at 44.1 kHz in 16 bits. Nothing else is limited", "{\"rate\":44100,\"bits\":16}" },
    { "256 OPERATORS", "256 operators, 1536 cycles of effects, 2 MB: the rules a song had before limits", "{\"operators\":256,\"effects\":1536,\"memory\":2048}" },
    { "32 OPERATORS", "32 operators to share, 16 notes at most", "{\"voices\":16,\"operators\":32}" },
    { "12 BIT 26 KHZ", "Eight tracks, eight notes, 768 KB, 12 bits held at 26 kHz", "{\"tracks\":8,\"voices\":8,\"rate\":26040,\"bits\":12,\"memory\":768,\"converter\":\"LADDER\"}" },
    { "8 BIT 22 KHZ", "Four tracks, four notes, 512 KB, 8 bits held at 22 kHz", "{\"tracks\":4,\"voices\":4,\"rate\":22050,\"bits\":8,\"memory\":512,\"converter\":\"8-BIT\"}" },
    { "3 VOICES", "Three tracks, three notes at once, no room for more", "{\"tracks\":3,\"voices\":3}" },
};
const int numLimitPresets = int(sizeof LIMIT_PRESETS / sizeof *LIMIT_PRESETS);

const LimitPreset* limitPreset(const std::string& name) {
    for (const auto& p : LIMIT_PRESETS) if (name == p.name) return &p;
    return nullptr;
}

Limits limitsFromJson(const Json& j) {
    Limits l;
    if (!j.isObject()) return l;
    l.on = true;
    for (const auto& f : LIMIT_FIELDS) {
        const double v = j[f.key].num(0);
        l.*f.at = std::isfinite(v) && v > 0 ? int(std::lround(std::clamp(v, double(f.lo), double(f.hi)))) : 0;
    }
    if (j["converter"].isString()) l.converter = dacFrom(j["converter"], -1);
    return l;
}

Json limitsClean(const Json& j) {
    Json o = Json::object();
    const Limits l = limitsFromJson(j);
    for (const auto& f : LIMIT_FIELDS) if (l.*f.at > 0) o.set(f.key, l.*f.at);
    if (l.converter >= 0) o.set("converter", dacName(l.converter));
    return o;
}

int operatorPool(const Song& s) {
    if (s.limits.on) return s.limits.operators > 0 ? s.limits.operators : operatorsFree;
    return s.expanded >= 2 ? poolLarge : s.expanded == 1 ? poolMedium : poolSmall;
}

int effectsPool(const Song& s) {
    if (s.limits.on) return s.limits.effects > 0 ? s.limits.effects : effectsFree;
    return dspCapacity * (1 + std::max(0, s.nGroups)); // (and as many again for each group)
}

MemoryRules memoryRules(const Json& doc) {
    const Limits l = limitsFromJson(doc["limits"]);
    if (l.on && l.memory > 0) return { false, long(l.memory) << 10, 0, sampleSecsFree };
    if (l.on) return { false, memoryFree, 0, sampleSecsFree };
    if (doc["machine"]["expanded"].integer(0) != 0) return { true, ramLarge, diskExpanded, sampleSecsLarge };
    return { false, ramSmall, 0, sampleSecsSmall };
}

Json limitsBefore(const Json& doc) {
    Json o = Json::object();
    if (doc["limits"].isObject()) return limitsClean(doc["limits"]);
    const int ex = std::clamp(int(doc["machine"]["expanded"].integer(0)), 0, 2);
    o.set("operators", ex >= 2 ? poolLarge : ex == 1 ? poolMedium : poolSmall);
    o.set("effects", dspCapacity * (1 + std::min(numGroups, int(doc["groups"].size()))));
    o.set("memory", int((ex ? ramLarge + diskExpanded : ramSmall) >> 10));
    return o;
}

void OutputLimit::reset() {
    phase = 0; seed = 1;
    for (int c = 0; c < 2; ++c) { last[c] = held[c] = pend[c] = 0; for (auto& s : z[c]) s[0] = s[1] = 0; }
}

void OutputLimit::process(float* L, float* R, int n, int rateHz, int wordBits, bool dither, bool clean) {
    if (rateHz <= 0 || double(rateHz) >= sr) rateHz = 0; // (the engine's own rate is the lower: nothing to do)
    if (rateHz != rate || clean != wasClean) {
        rate = rateHz; wasClean = clean;
        reset();
        // sixteen poles, Butterworth, at 0.45 of the rate: 28 dB down where a hold's first image lands (0.55)
        static constexpr double Q[poles / 2] = { 0.50241929, 0.52249862, 0.56694403, 0.64682178, 0.78815462, 1.06067769, 1.72244710, 5.10114862 };
        if (rate > 0) for (int k = 0; k < poles / 2; ++k) {
            const double K = s88m::tan(3.14159265358979323846 * std::min(0.45 * rate, 0.49 * sr) / sr), K2 = K * K, nm = 1 / (1 + K / Q[k] + K2);
            bq[k] = { float(K2 * nm), float(2 * K2 * nm), float(K2 * nm), float(2 * (K2 - 1) * nm), float((1 - K / Q[k] + K2) * nm) };
        }
    }
    bits = wordBits > 0 && wordBits < 24 ? wordBits : 0; // (24 is a float's own word)
    const float lsb = bits > 0 ? std::ldexp(1.f, 1 - bits) : 0.f;
    auto word = [&](float x) {
        if (bits == 0) return x;
        x = std::clamp(x, -1.f, 1.f);
        float d = 0;
        if (dither) { // TPDF: two uniform numbers' difference, one word either way
            seed = seed * 1664525u + 1013904223u; const float a = float(seed >> 8);
            seed = seed * 1664525u + 1013904223u; d = (a - float(seed >> 8)) * (1.f / 16777216.f);
        }
        return std::clamp(std::floor(x / lsb + d + 0.5f) * lsb, -1.f, 1.f);
    };
    const double step = rate > 0 ? rate / sr : 0;
    for (int i = 0; i < n; ++i) {
        float x[2] = { L[i], R[i] };
        if (rate > 0) for (int c = 0; c < 2; ++c) for (int k = 0; k < poles / 2; ++k) {
            const Biquad& b = bq[k];
            const float y = b.b0 * x[c] + z[c][k][0];
            z[c][k][0] = b.b1 * x[c] - b.a1 * y + z[c][k][1];
            z[c][k][1] = b.b2 * x[c] - b.a2 * y;
            x[c] = y;
        }
        if (rate > 0 && !clean) { // held at the rate; each step band-limited over two samples (so a sample late)
            phase += step;
            const bool tick = phase >= 1;
            if (tick) phase -= 1;
            const float t = tick ? float(phase / step) : 0.f; // how long since the tick, in samples
            for (int c = 0; c < 2; ++c) {
                float now = held[c], before = pend[c];
                if (tick) {
                    const float v = word(x[c] + (last[c] - x[c]) * t), d = v - held[c];
                    before += d * t * t * 0.5f;
                    now = v - d * (1 - t) * (1 - t) * 0.5f;
                    held[c] = v;
                }
                last[c] = x[c];
                pend[c] = now;
                x[c] = before;
            }
        } else for (float& v : x) v = word(v);
        L[i] = x[0]; R[i] = x[1];
    }
    if (rate > 0) for (auto& ch : z) for (auto& s : ch) for (float& v : s) if (std::fabs(v) < 1e-15f) v = 0;
}

} // namespace s88
