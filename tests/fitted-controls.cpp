// Stand in for the model so we can observe the exact Op passed to start().
#include "../src/stellate88/table/Fitted.h"
#include <cassert>

namespace s88::kind {
float received = 0;
const Def* defOf(int) {
    static const Model probe {
        "probe",
        [](Mem, const Ctl& c) { received = c.op->dens; },
        [](Mem, const Ctl&) {},
        [](Mem, float) { return 0.f; }
    };
    static const Def def { "probe", "", 1, 1, &probe, 0, nullptr };
    return &def;
}
}

struct Probe {
    static constexpr int type = s88::OP_PIANO, model = 0;
    struct Row { int note; double ratio, x, y, z, damp, snap, cons, breath, body; };
    static constexpr Row voices[] = { { 0, 1, 64, 64, 64, 50, 50, 100, 0, 73 } };
    static constexpr double env[] = { 2, 400, 80, 300 };
};

int main() {
    static s88::tabletop::World world;
    static s88::tabletop::Fitted<Probe> player;
    player.provision(48000);
    player.key(world, 64, 1);
    assert(s88::kind::received == 73);
}
