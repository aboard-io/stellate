// Plain test body for singing robots (docs/SINGING-ROBOTS.md). In C++ and not in SPL because it builds on SingingBody.h
// to speak its standing track's voice into the Room with smoothed mouth articulators, chest ring, damage, and blows.
#pragma once
#include "SingingBody.h"

namespace s88 {
namespace tabletop {

class Singer : public SingingBody {
    using D = dials::singer;
    static constexpr SingingProfile PROFILE = {
        { { 210.f, 0.14f, 0.025f, 0.35f },
          { 490.f, 0.10f, 0.020f, 0.30f },
          { 1120.f, 0.07f, 0.015f, 0.25f } },
        3,
        5.5f, 65.f, 0.f,
        5000.f, 68.f, 1.f
    };
protected:
    const SingingProfile& profile() const override { return PROFILE; }
    float levelDial(const World& w) const override { return w.dial(D::LEVEL); }
    float ringDial(const World& w) const override { return w.dial(D::CHEST); }
    float wearDial(const World& w) const override { return w.dial(D::WEAR); }
};

} // namespace tabletop
} // namespace s88
