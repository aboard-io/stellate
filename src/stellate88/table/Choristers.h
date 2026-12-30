// Choir. The track hands its voice to SingingBody outside SPL.
#pragma once
#include "SingingBody.h"

namespace s88::tabletop {
class Choristers final : public Vessel<dials::choristers> {
    static constexpr SingingProfile shell = {
        { { 370.f, 0.310f, 0.025f, 0.35f },
          { 832.f, 0.239f, 0.020f, 0.30f },
          { 1512.f, 0.167f, 0.015f, 0.25f } },
        3, 6.0f, 92.f, 0.f, 9100.f, 151.f, 1.f, 151.f
    };
    const SingingProfile& profile() const override { return shell; }
};
} // namespace s88::tabletop
