// Lower voices. The track hands its voice to SingingBody outside SPL.
#pragma once
#include "SingingBody.h"

namespace s88::tabletop {
class Baritone final : public Vessel<dials::baritone> {
    static constexpr SingingProfile shell = {
        { { 142.f, 0.105f, 0.025f, 0.35f },
          { 282.f, 0.081f, 0.020f, 0.30f },
          { 638.f, 0.057f, 0.015f, 0.25f } },
        3, 7.0f, 65.f, 0.f, 12500.f, 156.f, 1.f, 156.f
    };
    const SingingProfile& profile() const override { return shell; }
};
} // namespace s88::tabletop
