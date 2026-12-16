// VDP-88: the STELLATE 88's video chip (spec 13.1). A 1024 x 640 framebuffer, 8 bits a pixel into a palette of 256
// colours chosen from 4,096 (12-bit), and a blitter that does what DMAOS's ui/os/toolkit/gfx.js asks of a canvas and nothing
// else: fill a rectangle (or a run of them), clip, copy a bitmap (icons, pointers, the floppies' pictures), tile a
// pattern (the dither), draw a glyph run from the character ROM (Fonts88), plot lines with the pixel rule, and blend
// a coverage mask for the few antialiased curves. Off-screen surfaces (DMAOS's little canvases) are the same 8-bit
// pixels with a 1-bit mask. Raises vblank at 60 Hz.
#pragma once
#include "Scheduler.h"
#include <array>
#include <functional>
#include <memory>
#include <string>
#include <vector>

namespace s88m {

struct Surface {
    int w = 0, h = 0;
    std::vector<uint8_t> px;   // palette indices
    std::vector<uint8_t> mask; // 1: drawn (off-screen surfaces; the framebuffer is always opaque)
    bool opaque = false;
    int cx0 = 0, cy0 = 0, cx1 = 0, cy1 = 0; // the clip, [x0, x1) x [y0, y1)
    void resetClip() { cx0 = 0; cy0 = 0; cx1 = w; cy1 = h; }
};

class Vdp88 : public Device {
public:
    static constexpr int W = 1024, H = 640;   // HI-RES, the largest mode; LO-RES is 320 x 200 (spec 13.6)
    static constexpr int kLoW = 320, kLoH = 200;
    static constexpr Time kFrame = kSecond / 60;
    Vdp88();

    // ---- registers
    std::array<uint16_t, 256> palette {}; // 0x0RGB
    void setPalette(const uint16_t* rgb12, int n); // and the inverse table the blitter quantises through
    uint8_t nearest(uint16_t rgb12) const { return inverse[rgb12 & 0xFFF]; }

    // ---- surfaces: 0 is the framebuffer
    int newSurface(int w, int h);
    void resizeSurface(int id, int w, int h);
    void freeSurface(int id);
    Surface* surface(int id);
    Surface& fb() { return *surfaces[0]; }
    int width() const { return surfaces[0]->w; }  // the framebuffer's size: the video mode's
    int height() const { return surfaces[0]->h; }

    // ---- the blitter (colour: a palette index; alpha 0..255 blends on the framebuffer, through the palette)
    void setClip(int s, int x0, int y0, int x1, int y1); // x1 < 0: the whole surface
    void fill(int s, int x, int y, int w, int h, uint8_t c, int alpha = 255);
    void clear(int s, int x, int y, int w, int h); // off-screen: transparent; the framebuffer: index 0
    void fillPattern(int s, int x, int y, int w, int h, int pat, int alpha = 255); // pat tiled from the surface's origin
    void copy(int d, int src, int sx, int sy, int sw, int sh, int dx, int dy, int dw, int dh, int alpha = 255); // nearest
    double text(int s, int font, int x, int baseline, const std::string& utf8, uint8_t c, int alpha = 255); // -> advance
    void line(int s, int x0, int y0, int x1, int y1, uint8_t c, int width = 1); // an integer line walk, >= 1 px wide
    void coverage(int s, int x, int y, int w, int h, const uint8_t* cov, uint8_t c); // 0..255 a pixel, blended
    bool drawSvg(int s, int x, int y, int w, int h, const std::string& svg, uint8_t defaultColor = 1); // antialiased SVG vector rasterizer (Svg88.h)
    // the pixel rule in the blitter (ui/os/toolkit/gfx.js's G.poly, G.dots, G.fillPoly, G.disc, G.ring, the same pixels):
    // shapes rasterised onto the grid as a set of whole pixels, each drawn once
    void pxLines(int s, const double* xy, int n, int width, bool close, int on, int off, uint8_t c, int alpha);
    void pxFillPoly(int s, const double* xy, int n, uint8_t c, int alpha);
    void pxDisc(int s, double x, double y, double r, uint8_t c, int alpha);
    void pxRing(int s, double x, double y, double r, int width, double a0, double a1, uint8_t c, int alpha);

    // ---- the screen out
    void toRGBA(uint32_t* out) const; // width()*height() pixels, 0xAABBGGRR (RGBA bytes)
    bool savePng(const std::string& path, int scale = 1) const; // each pixel a scale x scale block (nearest)
    int distinctColours() const;
    uint64_t frames = 0;

    // vblank: 60 times a second of machine time
    std::function<void(Time)> onVblank;
    void runUntil(Time t) override;
    void reset() override;

private:
    void plot(Surface& S, int x, int y, uint8_t c, int alpha);
    void pxFlush(int s, uint8_t c, int alpha);
    std::vector<int64_t> pxSet; // the pixels of the shape being rasterised, as y << 32 | x
    std::vector<std::unique_ptr<Surface>> surfaces;
    std::vector<int> freeIds;
    std::array<uint8_t, 4096> inverse {};
    Time nextVblank = kFrame;
};

} // namespace s88m
