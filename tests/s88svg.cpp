// Focused C++17 test for Phase 5 Svg88 native SVG rasterizer (src/machine/Svg88.h)
// Verifies rasterizing both an ABC 2.2 engraved staff SVG and a multi-color Stellate icon SVG.
#include "../src/machine/Svg88.h"
#include <cassert>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

int main() {
    // 1. Rasterize an ABC 2.2 staff SVG (5 lines + cubic-Bezier G-clef + tilted noteheads + stems + beam)
    const std::string staffSvg =
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 320 120\">"
        "<line x1=\"16\" y1=\"32\" x2=\"304\" y2=\"32\" stroke=\"#888899\" stroke-width=\"1\"/>"
        "<line x1=\"16\" y1=\"41\" x2=\"304\" y2=\"41\" stroke=\"#888899\" stroke-width=\"1\"/>"
        "<line x1=\"16\" y1=\"50\" x2=\"304\" y2=\"50\" stroke=\"#888899\" stroke-width=\"1\"/>"
        "<line x1=\"16\" y1=\"59\" x2=\"304\" y2=\"59\" stroke=\"#888899\" stroke-width=\"1\"/>"
        "<line x1=\"16\" y1=\"68\" x2=\"304\" y2=\"68\" stroke=\"#888899\" stroke-width=\"1\"/>"
        "<path d=\"M 30,72 C 24,72 24,62 30,60 L 28,24 C 28,18 36,18 38,26 C 40,34 24,46 24,58 C 24,66 36,68 38,58\" stroke=\"#111122\" fill=\"none\" stroke-width=\"1.8\"/>"
        "<ellipse cx=\"90\" cy=\"59\" rx=\"5\" ry=\"3.6\" transform=\"rotate(-20 90 59)\" stroke=\"#111122\" fill=\"#111122\" stroke-width=\"1.2\"/>"
        "<line x1=\"94.5\" y1=\"59\" x2=\"94.5\" y2=\"30\" stroke=\"#111122\" stroke-width=\"1.4\"/>"
        "<ellipse cx=\"130\" cy=\"50\" rx=\"5\" ry=\"3.6\" transform=\"rotate(-20 130 50)\" stroke=\"#e09020\" fill=\"#e09020\" stroke-width=\"1.2\"/>"
        "<line x1=\"134.5\" y1=\"50\" x2=\"134.5\" y2=\"24\" stroke=\"#e09020\" stroke-width=\"1.4\"/>"
        "<line x1=\"94.5\" y1=\"30\" x2=\"134.5\" y2=\"24\" stroke=\"#111122\" stroke-width=\"3.2\"/>"
        "</svg>";

    std::vector<s88m::svg::DrawCmd> layers;
    const bool ok1 = s88m::svg::rasterize(staffSvg, 320, 120, layers);
    assert(ok1 && layers.size() >= 10);
    int drawnPx = 0, aaPx = 0, accentPx = 0;
    for (const auto& cmd : layers) {
        const bool isAmber = cmd.color.set && cmd.color.r > 200 && cmd.color.g > 100 && cmd.color.b < 60;
        for (uint8_t a : cmd.cov) {
            if (a > 0) ++drawnPx;
            if (a > 0 && a < 255) ++aaPx;
            if (isAmber && a > 64) ++accentPx;
        }
    }
    assert(drawnPx > 500 && "staff SVG should draw visible staff lines, clef, noteheads, and beams");
    assert(aaPx > 100 && "staff SVG rasterization should produce smooth antialiased edge coverage");
    assert(accentPx > 20 && "highlighted note should preserve amber accent color");
    std::printf("ok  Svg88 staff: %zu layers, %d drawn px (%d AA edge px, %d amber px)\n", layers.size(), drawnPx, aaPx, accentPx);

    // 2. Rasterize an actual Phase 1 multi-color icon SVG from tools/icons/svg/T_PIANO.svg
    std::ifstream iconF("tools/icons/svg/T_PIANO.svg");
    assert(iconF.good() && "missing tools/icons/svg/T_PIANO.svg");
    std::stringstream ss; ss << iconF.rdbuf();
    std::vector<s88m::svg::DrawCmd> iconLayers;
    const bool ok2 = s88m::svg::rasterize(ss.str(), 48, 48, iconLayers);
    assert(ok2 && !iconLayers.empty());
    int iconPx = 0;
    for (const auto& cmd : iconLayers) for (uint8_t a : cmd.cov) if (a > 32) ++iconPx;
    assert(iconPx > 80 && "T_PIANO.svg should rasterize crisply at 48x48");
    std::printf("ok  Svg88 T_PIANO.svg: %zu layers, %d drawn px @ 48x48\n", iconLayers.size(), iconPx);

    std::printf("ALL SVG-88 TESTS PASSED\n");
    return 0;
}
