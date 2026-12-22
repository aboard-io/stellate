// PLUCK LAB: the acoustic kit's pads (PHYS programs 31 to 42) as the BUILT kind plays them: `old` the voices of
// AcousticModels.h, `new` through the bridge (BuiltKind.cpp). kitprobe old|new id vel secs p1 p2 p3 p4 p5 p6 hz -> float32 on stdout
#include "../../src/stellate88/Built.h"
#include "../../src/stellate88/Model.h"
#include "../../src/stellate88/SynthParts.h"
#include "../../src/stellate88/AcousticModels.h"
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <vector>
using namespace s88;
int main(int c, char** v) {
    if (c < 12) return 1;
    port::PhysParams p; p.id = std::atoi(v[2]); p.vel = float(std::atof(v[3])); const int n = int(48000 * std::atof(v[4]));
    float* q[6] = { &p.p1, &p.p2, &p.p3, &p.p4, &p.p5, &p.p6 }; for (int i = 0; i < 6; ++i) *q[i] = float(std::atof(v[5 + i]));
    p.hz = std::atof(v[11]); std::vector<float> y(size_t(n), 0.f);
    { static Song song; song.nTracks = 0; static built::Registry reg; reg.provision(song, 48000); } // (lays the bridge)
    if (!std::strcmp(v[1], "old")) {
        auto d = std::make_unique<acoustic::AcousticDrumVoice>(); std::memset((void*) d.get(), 0, sizeof *d); d->start(p);
        for (int i = 0; i < n; ++i) { if (i % 128 == 0) d->block(p, 128); y[size_t(i)] = d->done ? 0 : d->tick(); }
    } else {
        auto s = std::make_unique<port::PhysSlot>(); auto& b = port::physBridge(); b.start(*s, p);
        for (int i = 0; i < n; ++i) { if (i % 128 == 0) b.block(*s, p, 128); y[size_t(i)] = b.done(*s) ? 0 : b.tick(*s); }
    }
    std::fwrite(y.data(), 4, y.size(), stdout);
}
