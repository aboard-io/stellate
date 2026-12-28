// Giant. The track hands its voice to SingingBody outside SPL.
#pragma once
#include "SingingBody.h"

namespace s88::tabletop {
class Giant final : public Vessel<dials::giant> {
    static constexpr SingingProfile shell = {
        { { 97.f, 0.290f, 0.025f, 0.35f },
          { 243.f, 0.223f, 0.020f, 0.30f },
          { 441.f, 0.157f, 0.015f, 0.25f } },
        3, 9.0f, 70.f, 0.f, 27000.f, 87.f, 1.f
    };
    const SingingProfile& profile() const override { return shell; }
};
} // namespace s88::tabletop
