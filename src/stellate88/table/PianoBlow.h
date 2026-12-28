// WHAT A BLOW ON A PIANO SOUNDS LIKE BESIDE ITS STRINGS: its case, which is a dozen glued layers and has no note of its own; what is
// loose on it, which rattles on; and how much room a blow is given next to the music.
//
//   the wood     its body over 150 Hz (Rough.h), woken once for every touch that the bodies' engine tells of
//   what hangs   the lid, the desk, the prop, the screws: after a hard blow they hop until they lie, and longer the more of it is broken
#pragma once
#include "Rough.h"

namespace s88 {
namespace tabletop {

class PianoBlow {
    Rough<48, 150, 3800> wood_;
    Rough<18, 36, 220> panel_;
    Rough<16, 44, 180> bed_;
    float load = 0;
    float rate = 48000;
    float falls = 0, throughRim = 1;
public:
    void provision(double sr) {
        rate = float(sr);
        falls = float(s88m::exp(-1 / (0.09 * sr)));
        // Maple lid bay, bent rim between legs and keybed between
        // cheeks. The local bay bears on the rim, the rim on the frame.
        const float rim = made(Of::MAPLE_PLY).dense * 1000 * 1.56f * .388f * .106f;
        throughRim = wood_.panel(sr, Of::MAPLE_PLY, .515f, .32f, .02f, rim / 4, true);
        panel_.panel(sr, Of::MAPLE_PLY, 1.56f, .388f, .106f, 480);
        bed_.panel(sr, Of::MAPLE_PLY, 1.46f, .434f, .06f, rim);
        reset();
    }
    void reset() { wood_.reset(); panel_.reset(); bed_.reset(); load = 0; }
    // panelJ: joules allocated to the low rim/soundboard panel from the contact energy budget
    void panel(float panelJ, uint32_t n, int at = 0) {
        if (!(panelJ > 1e-4f)) return;
        const float rootE = std::sqrt(panelJ), weight = std::min(1.f, panelJ / (8.f + panelJ));
        panel_.contact(rootE / (1 + 0.18f * load), 0.50f, 0.18f, weight, n, at);
        load = std::min(8.f, load + std::min(1.f, 0.12f * rootE));
    }
    // Returning weight on felt/keybed: low-velocity contact shifts spectrum into the 44-180 Hz bed modes
    void settles(float bedJ, float speed, uint32_t n, int at) {
        if (!(bedJ > 0.02f) || speed >= 110 || speed < 5) return;
        const float slow = 1 - speed / 110, rootE = std::sqrt(bedJ);
        bed_.contact(rootE * slow / (1 + 0.20f * load), 0.45f, 0.10f, 1, n, at);
        load = std::min(8.f, load + std::min(1.f, 0.15f * rootE));
    }
    // woodJ: joules allocated to the laminated maple case (>150 Hz). Amplitude ~ sqrt(woodJ), normalized over modes
    void wood(float woodJ, float hard, float shaky, uint32_t n, float less = 1, bool buried = false, int at = 0, bool lid = false) {
        if (!(woodJ > 1e-4f)) return;
        hard = std::clamp(hard, 0.f, 1.f);
        // Loose hardware is carried by the whole case. It drops back on
        // the face directly, even when the first blow came through the rim.
        const float over = buried ? 0.f : std::clamp((woodJ - 0.8f) / 16.f, 0.f, 1.f);
        const float loose = over > 0 ? (0.14f + 0.36f * shaky) * (0.4f + 0.6f * over) : 0.f;
        const float faceJ = woodJ * (1 - loose) * (lid ? 1.f : throughRim);
        const float weight = faceJ / (12.f + faceJ);
        wood_.contact(less * std::sqrt(faceJ), 0.85f + 1.4f * hard - 0.55f * weight, hard, weight, n, at);
        if (loose > 0)
            wood_.rattle(less * std::sqrt(woodJ * loose), 0.35f + 0.55f * over + 0.6f * shaky, 2 + int(2.2f * over + 1.9f * shaky), n * 31u + 7u, at + int(rate * 0.02f), true);
    }
    // Keybed impact from multiple keys slammed simultaneously: bedJ in joules
    void bed(float bedJ, int n, uint32_t who, int at = 0) {
        if (!(bedJ > 1e-4f)) return;
        const float how = std::sqrt(bedJ);
        wood_.contact(how * 0.65f, 0.35f, 0.15f, 0.9f, who + 5u, at);
        for (int i = 0; i < std::min(3, n / 4); ++i) wood_.contact(how * 0.28f, 2.5f + 0.4f * float(i), 0.6f, 0.2f, who * 31u + uint32_t(i), at + int(rate * (0.002f + 0.004f * World::some(who + uint32_t(i)))));
    }
    // A corner or frame of the grand lands on the floor: caseJ = vibrating case/rim share of post-fracture energy (J)
    void falls_(uint32_t n, float caseJ, float shaky, float speed, int at = 0) {
        if (!(caseJ > 0.05f)) return;
        // Partition caseJ once: 45% rim/case crunch (>150 Hz), 35% low rim panel (36-220 Hz), 20% keybed (44-180 Hz)
        wood(caseJ * 0.45f, 0.52f, shaky, n, 1.f, false, at);
        panel(caseJ * 0.35f, n + 3u, at);
        // The frame stops under the loose action. At each impact,
        // restitution e leaves e² of the energy in the moving parts.
        // speed is the local velocity change of their support (m/s).
        const float hop = 2 * speed / 9.81f;
        const float e = hop > 0.007f ? 0.8f : 0.f;
        const float bed = std::sqrt(caseJ * 0.20f);
        bed_.contact(bed * std::sqrt(1 - e * e) / (1 + 0.18f * load), 0.40f, 0.12f, 1, n + 11u, at);
        if (e > 0) bed_.bounce(bed * e, hop, e, n + 17u, at);
    }
    void play(float* l, float* r, int n) {
        wood_.play(l, r, n, 1, 0.94f);
        if (!bed_.quiet()) bed_.play(l, r, n, 1, .97f);
        if (!panel_.quiet()) panel_.play(l, r, n, 1, .96f);
        if (load > 0) {
            for (int i = 0; i < n; ++i) load *= falls;
            if (load < 1e-6f) load = 0;
        }
    }
    bool quiet() const { return wood_.quiet() && bed_.quiet() && panel_.quiet(); }
};

} // namespace tabletop
} // namespace s88
