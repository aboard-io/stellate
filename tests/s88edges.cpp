// The ends of the keyboard: every model of every kind, on its lowest and highest keys, its knobs at rest and at both ends,
// at 48 and 192 kHz. A filter set above half its rate, a loop shorter than a sample or a step too long for its spring
// shows here as a sound that runs away. And a note let go comes to an end: its voice is given back.
//   build/s88edges          the check
//   build/s88edges --all    prints every sound's loudest sample and how long it took to end
#include "../src/stellate88/Kinds.h"
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
constexpr int BLOCK = 256;
struct Knobs { const char* name; const char* json; };
const Knobs KNOBS[] = {
    { "at rest", "" },
    { "all down", ",\"pos\":0,\"posY\":0,\"posZ\":0,\"damp\":0,\"snap\":0,\"dens\":0,\"cons\":0,\"breath\":0,\"sub\":0" },
    { "all up", ",\"pos\":127,\"posY\":127,\"posZ\":127,\"damp\":100,\"snap\":100,\"dens\":100,\"cons\":100,\"breath\":100,\"sub\":100" }, // (sub: PLAYERS at four, whose all-passes ran away on a low horn, its own rate under twice their corner)
    { "muted", ",\"snap\":80" }, // (a tuba in a harmon mute, a stopped horn)
};

std::string song(const char* kind, int model, const char* knobs) {
    return "{\"v\":3,\"name\":\"E\",\"bpm\":120,\"master\":80,\"tracks\":[{\"name\":\"A\",\"mode\":0,\"level\":80,"
        "\"sends\":[0,0,0],\"follow\":\"OFF\",\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"ops\":[{"
        "\"type\":\"" + std::string(kind) + "\",\"wave\":" + std::to_string(model) + ",\"level\":80,"
        "\"env\":{\"a\":0,\"d\":200,\"s\":100,\"r\":100}" + knobs + "},{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]},"
        "\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[]}]}]}";
}

// a voice that runs away, or begins again and again, sits against its limiter, between these two (a low bell may well be
// louder: it falls). pinned: how much of the held note sits there. died: it ran into the limiter and was dead silent before
// it was let go: what a model does that ran away until it was no number, and gave nothing after
constexpr float CEILING = .4f, OVER = .5f;
struct Heard { float peak = 0; bool finite = true; double ends = -1; float late = 0; double pinned = 0; bool died = false; };
// one key held for a fifth of a second; ends: when its voice was given back
Heard play(const std::string& s, double sr, int key, double most) {
    Studio st;
    st.prepare(sr, BLOCK);
    st.setSong(s);
    std::vector<float> L(BLOCK), R(BLOCK);
    std::vector<std::vector<float>> outs(2 * numTracks, std::vector<float>(BLOCK));
    float* op[2 * numTracks];
    for (int i = 0; i < 2 * numTracks; ++i) op[i] = outs[size_t(i)].data();
    Heard h;
    const int off = int(.2 * sr / BLOCK), last = int(most * sr / BLOCK);
    for (int b = 0; b < last; ++b) {
        MidiEvent m;
        m.status = uint8_t(b == 1 ? 0x90 : 0x80); m.d1 = uint8_t(key); m.d2 = 110;
        const bool now = b == 1 || b == off;
        st.engine().process(L.data(), R.data(), op, BLOCK, now ? &m : nullptr, now);
        float top = 0;
        int high = 0;
        for (float v : outs[0]) {
            high += std::fabs(v) > CEILING && std::fabs(v) < OVER;
            if (!std::isfinite(v)) h.finite = false;
            top = std::max(top, std::fabs(v));
        }
        if (b > 1 && b < off) h.pinned += double(high) / BLOCK / (off - 2);
        h.peak = std::max(h.peak, top);
        if (b == off - 1) h.died = h.pinned > .005 && top < 1e-7f;
        h.late = top;
        if (b > off + 2 && st.engine().status().pool[0] == 0) { h.ends = b * BLOCK / sr; break; }
    }
    return h;
}
} // namespace

int main(int argc, char** argv) {
    const bool all = argc > 1 && !std::strcmp(argv[1], "--all");
    const int one = argc > 3 ? std::atoi(argv[3]) : -1; // (--all KIND KEY: that key alone)
    const std::string only = argc > 2 ? argv[2] : "";
    int bad = 0, count = 0;
    for (int t = OP_PHYS; t < OP_TYPE_COUNT; ++t) {
        const kind::Def* d = kind::defOf(t);
        if (!d || (!only.empty() && only != d->name)) continue;
        for (int m = 0; m < d->nModels; ++m) for (const Knobs& k : KNOBS) {
            const std::string s = song(d->name, m, k.json);
            for (double sr : { 48000., 192000. }) for (int key : { 0, 112, 127 }) {
                if (one >= 0) { if (key) continue; key = one; }
                const Heard h = play(s, sr, key, .5);
                ++count;
                const bool ok = h.finite && h.peak < 4 && h.pinned < .5 && !h.died;
                if (!ok) ++bad;
                if (!ok || all) std::printf("%s %s %d, %s, key %d at %.0f: peak %.3f, %.0f%% at the ceiling%s\n", ok ? "    " : "FAIL",
                    d->name, m, k.name, key, sr, double(h.peak), 100 * h.pinned, !h.finite ? ", not a number" : h.died ? ", then dead" : "");
            }
            // (let go, a sound may ring on; after half a minute it is over or it is silent, and a silent voice is a voice lost)
            const Heard h = play(s, 48000, 60, 30);
            ++count;
            if (h.ends < 0 && h.late < 1e-5f) { ++bad; std::printf("FAIL %s %d, %s: silent, and its voice never ends\n", d->name, m, k.name); }
            else if (all) std::printf("     %s %d, %s: ends at %.1f s\n", d->name, m, k.name, h.ends);
        }
    }
    std::printf("%s the ends of the keyboard: %d sounds, %d bad\n", bad ? "FAIL" : "ok  ", count, bad);
    return bad != 0;
}
