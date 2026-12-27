// c++ -std=c++17 tests/table/scatter.cpp -o /tmp/room-scatter && /tmp/room-scatter
#include "../../src/stellate88/table/Scatter.h"
#include <cassert>
#include <string_view>

using namespace s88::tabletop;
struct Response { int first = -1; double energy = 0; };

Response impulse(float scale, std::string_view material) {
    Scatter tail;
    tail.prepare(48000);
    RoomIs box;
    box.on = true;
    box.w *= scale; box.d *= scale; box.h *= scale;
    for (int i = 0; i < int(sizeof(WALLS)/sizeof(Wall)); ++i)
        if (WALLS[i].id == material) box.walls = i;
    assert(material == WALLS[box.walls].id);
    const float open = 1 - std::exp(-6.2831853f * WALLS[box.walls].dull / 48000);
    tail.set(box, open);
    Response out;
    for (int i = 0; i < 48000 * 3; ++i) {
        float l = i == 0, r = 0;
        tail.add(l, r);
        if (!i) continue;
        const float power = l*l + r*r;
        assert(std::isfinite(power));
        if (power > 0 && out.first < 0) out.first = i;
        out.energy += power;
        if (i > 48000 * 2) assert(power < 1e-12f);
    }
    float l = 1, r = 1;
    tail.add(l, r);
    tail.reset();
    tail.set(box, open);
    for (int i = 0; i < 4800; ++i) {
        l = r = 0;
        tail.add(l, r);
        assert(l == 0 && r == 0);
    }
    return out;
}

int main() {
    const Response felt = impulse(1, "FELT"), glass = impulse(1, "GLASS"), hall = impulse(2, "GLASS");
    assert(felt.first > 0 && felt.first == glass.first);
    assert(std::abs(hall.first - 2*glass.first) <= 1);
    assert(felt.energy > 0 && glass.energy > 2*felt.energy && glass.energy < 1);
}
