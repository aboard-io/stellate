// Upper voices. The track hands its voice to SingingBody outside SPL.
#pragma once
#include "SingingBody.h"

namespace s88::tabletop {
class Singer final : public Vessel<dials::singer> {
    static constexpr SingingProfile shell = {
        { { 210.f, 0.140f, 0.025f, 0.35f },
          { 490.f, 0.108f, 0.020f, 0.30f },
          { 1120.f, 0.076f, 0.015f, 0.25f } },
        3, 5.5f, 65.f, 0.f, 5000.f, 150.f, 1.f, 150.f
    };
    const SingingProfile& profile() const override { return shell; }
};
} // namespace s88::tabletop
