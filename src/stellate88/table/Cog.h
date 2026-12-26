// A plain gear (ui/table/things/cog). In C++ and not in SPL because there is nothing to say: it makes no sound and keeps nothing:
// how far it goes is worked out with the rest of its train by the page (S88Tabletop.trains). A belt round it turns it too.
#pragma once
#include "Pins.h"

namespace s88 {
namespace tabletop {

class Cog : public Thing {
    pins::Shaft b;
public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void begin(World&) override { b = {}; }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.belt = rev; }
    float turns() const override { return b.rev; }
    void drive(World& w, double& from, double& to) override { b.drive(w, from, to); }
    void step(World& w) override { b.step(w); }
    bool quiet() const override { return b.still(); }
    int tell(float* to) const override { return b.tell(to); }
};

} // namespace tabletop
} // namespace s88
