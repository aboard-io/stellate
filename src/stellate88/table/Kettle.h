// Chipmunk. The track hands its voice to SingingBody outside SPL.
#pragma once
#include "SingingBody.h"

namespace s88::tabletop {
class Kettle final : public Vessel<dials::kettle> {
    static constexpr SingingProfile shell = {
        { { 584.f, 0.170f, 0.025f, 0.35f },
          { 1230.f, 0.131f, 0.020f, 0.30f },
          { 2170.f, 0.092f, 0.015f, 0.25f } },
        3, 3.0f, 58.f, 0.f, 1900.f, 23.f, 1.f
    };
    const SingingProfile& profile() const override { return shell; }
};
} // namespace s88::tabletop
