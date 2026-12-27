// SAWMILL by itself, for the page's test and for the ear. Built with the engine (CMakeLists.txt).
//   sawmill_lab sizes                                    how long each repeat of a run is (tests/fixtures/sawmill-sizes.json)
//   sawmill_lab play IN OUT SR BPM PLACE < SETTINGS      a take through it. IN and OUT: raw float32, two channels; PLACE: where in
//                                                        the song it begins, in sixteenths. SETTINGS: a line of them all,
//                                                        then lines of `sixteenth setting value` for what is turned as it plays
#include "Sawmill.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>
using namespace s88;
using namespace s88::sawmill;

int main(int argc, char** argv) {
    const std::string what = argc > 1 ? argv[1] : "";
    if (what == "sizes") {
        const char* between = "[";
        for (int change = 0; change < CHANGES; ++change) for (int after : { 1, 2, 3, 8 }) for (int until : { 0, 1, 4, 7, 13 }) for (int first : { 4, 7, 9, 13 }) for (int span : { 4, 8, 32 }) {
            if (change == SAME && (after > 1 || until)) continue;
            float p[COUNT]; for (int q = 0; q < COUNT; ++q) p[q] = unset(q);
            p[CHANGE] = float(change) * 25; p[AFTER] = float(after - 1) * 100 / 7; p[UNTIL] = float(until) * 100 / 18;
            Sizes s; s.begin(p, size(float(first) * 100 / 18), span); std::printf("%s[%d,%d,%d,%d,%d", between, change, after, until, first, span); between = ",\n";
            double sum = 0; for (int n = 0; sum < span - 1e-6 && n < 4096; ++n) { const double l = std::min(s.now(), span - sum); std::printf(",%.4f", l); sum += l; s.next(); }
            std::printf("]");
        }
        std::printf("]\n"); return 0;
    }
    if (what != "play" || argc < 7) { std::fprintf(stderr, "sizes | play IN OUT SR BPM PLACE\n"); return 2; }
    std::FILE* f = std::fopen(argv[2], "rb"); if (!f) return 1;
    std::vector<float> in; float two[2]; while (std::fread(two, 4, 2, f) == 2) { in.push_back(two[0]); in.push_back(two[1]); } std::fclose(f);
    const double sr = std::atof(argv[4]), bpm = std::atof(argv[5]), place = std::atof(argv[6]);
    float p[COUNT]; std::string l; std::getline(std::cin, l); std::istringstream row(l); for (float& v : p) row >> v;
    struct Turned { double at; int k; float v; }; std::vector<Turned> turned; for (Turned t; std::cin >> t.at >> t.k >> t.v;) turned.push_back(t);
    auto fx = fxl::makeSawmill(); fx->prepare(sr);
    const size_t all = in.size() / 2; std::vector<float> out(in.size()); constexpr size_t B = 128; float a[B], b[B], c[B], d[B];
    for (size_t i = 0; i < all; i += B) {
        const size_t n = std::min(B, all - i); FxCtx x; x.inc16 = bpm / 15 / sr; x.pos16 = place + double(i) * x.inc16; x.bpm = bpm; x.running = true; x.seed = 5;
        for (const Turned& t : turned) if (t.at <= x.pos16 - place) p[t.k] = t.v;
        for (size_t k = 0; k < n; ++k) { a[k] = in[2 * (i + k)]; b[k] = in[2 * (i + k) + 1]; }
        fx->process(p, a, b, c, d, int(n), x);
        for (size_t k = 0; k < n; ++k) { out[2 * (i + k)] = c[k]; out[2 * (i + k) + 1] = d[k]; }
    }
    f = std::fopen(argv[3], "wb"); if (!f) return 1; std::fwrite(out.data(), 4, out.size(), f); std::fclose(f); return 0;
}
