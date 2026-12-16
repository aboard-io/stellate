#include "Vdp88.h"
#include "Fonts88.h"
#include "Svg88.h"
#include "stb_image_write.h"
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <unordered_set>

namespace s88m {

Vdp88::Vdp88() : Device("VDP-88") {
    // the power-on palette: a 6x6x6 cube and a grey ramp (DMAOS loads its own, G.PALETTE, as it starts)
    std::vector<uint16_t> p;
    for (int r = 0; r < 6; ++r)
        for (int g = 0; g < 6; ++g)
            for (int b = 0; b < 6; ++b) p.push_back(uint16_t((r * 3) << 8 | (g * 3) << 4 | (b * 3)));
    for (int i = 0; p.size() < 256; ++i) p.push_back(uint16_t((i & 15) * 0x111));
    setPalette(p.data(), int(p.size()));
    surfaces.emplace_back(new Surface());
    surfaces[0]->opaque = true;
    resizeSurface(0, W, H);
}

void Vdp88::reset() {
    Device::reset();
    nextVblank = kFrame;
    frames = 0;
}

void Vdp88::setPalette(const uint16_t* rgb, int n) {
    for (int i = 0; i < 256; ++i) palette[size_t(i)] = i < n ? uint16_t(rgb[i] & 0xFFF) : 0;
    for (int c = 0; c < 4096; ++c) {
        const int r = c >> 8, g = (c >> 4) & 15, b = c & 15;
        int best = 0, bd = 1 << 30;
        for (int i = 0; i < std::min(n, 256); ++i) {
            const int pr = palette[size_t(i)] >> 8, pg = (palette[size_t(i)] >> 4) & 15, pb = palette[size_t(i)] & 15;
            const int d = 3 * (r - pr) * (r - pr) + 4 * (g - pg) * (g - pg) + 2 * (b - pb) * (b - pb);
            if (d < bd) { bd = d; best = i; if (!d) break; }
        }
        inverse[size_t(c)] = uint8_t(best);
    }
}

int Vdp88::newSurface(int w, int h) {
    int id;
    if (!freeIds.empty()) { id = freeIds.back(); freeIds.pop_back(); surfaces[size_t(id)].reset(new Surface()); }
    else { id = int(surfaces.size()); surfaces.emplace_back(new Surface()); }
    resizeSurface(id, w, h);
    return id;
}
void Vdp88::resizeSurface(int id, int w, int h) {
    Surface* s = surface(id);
    if (!s) return;
    if (id == 0) { s->w = std::clamp(w, 1, W); s->h = std::clamp(h, 1, H); } // the framebuffer: the mode's size, HI-RES at most
    else { s->w = std::clamp(w, 0, 4096); s->h = std::clamp(h, 0, 4096); }
    s->px.assign(size_t(s->w * s->h), 0);
    s->mask.assign(s->opaque ? 0 : size_t(s->w * s->h), 0);
    s->resetClip();
}
void Vdp88::freeSurface(int id) {
    if (id <= 0 || id >= int(surfaces.size()) || !surfaces[size_t(id)]) return;
    surfaces[size_t(id)].reset();
    freeIds.push_back(id);
}
Surface* Vdp88::surface(int id) { return (id >= 0 && id < int(surfaces.size())) ? surfaces[size_t(id)].get() : nullptr; }

void Vdp88::setClip(int s, int x0, int y0, int x1, int y1) {
    Surface* S = surface(s);
    if (!S) return;
    if (x1 < 0) { S->resetClip(); return; }
    S->cx0 = std::clamp(x0, 0, S->w); S->cy0 = std::clamp(y0, 0, S->h);
    S->cx1 = std::clamp(x1, S->cx0, S->w); S->cy1 = std::clamp(y1, S->cy0, S->h);
}

inline void Vdp88::plot(Surface& S, int x, int y, uint8_t c, int alpha) {
    if (x < S.cx0 || y < S.cy0 || x >= S.cx1 || y >= S.cy1) return;
    const size_t i = size_t(y * S.w + x);
    if (alpha >= 255 || (!S.opaque && !S.mask[i])) { S.px[i] = c; if (!S.opaque) S.mask[i] = 1; return; }
    if (alpha <= 0) return;
    const uint16_t a = palette[S.px[i]], b = palette[c];
    auto mix = [&](int sh) { const int u = (a >> sh) & 15, v = (b >> sh) & 15; return (u * (255 - alpha) + v * alpha + 127) / 255; };
    S.px[i] = nearest(uint16_t(mix(8) << 8 | mix(4) << 4 | mix(0)));
}

void Vdp88::fill(int s, int x, int y, int w, int h, uint8_t c, int alpha) {
    Surface* S = surface(s);
    if (!S || w <= 0 || h <= 0) return;
    const int x0 = std::max(x, S->cx0), y0 = std::max(y, S->cy0), x1 = std::min(x + w, S->cx1), y1 = std::min(y + h, S->cy1);
    if (x0 >= x1 || y0 >= y1) return;
    if (alpha >= 255) {
        for (int yy = y0; yy < y1; ++yy) {
            std::fill(S->px.begin() + (yy * S->w + x0), S->px.begin() + (yy * S->w + x1), c);
            if (!S->opaque) std::fill(S->mask.begin() + (yy * S->w + x0), S->mask.begin() + (yy * S->w + x1), uint8_t(1));
        }
        return;
    }
    for (int yy = y0; yy < y1; ++yy)
        for (int xx = x0; xx < x1; ++xx) plot(*S, xx, yy, c, alpha);
}

void Vdp88::clear(int s, int x, int y, int w, int h) {
    Surface* S = surface(s);
    if (!S) return;
    const int x0 = std::max(x, S->cx0), y0 = std::max(y, S->cy0), x1 = std::min(x + w, S->cx1), y1 = std::min(y + h, S->cy1);
    for (int yy = y0; yy < y1; ++yy)
        for (int xx = x0; xx < x1; ++xx) { S->px[size_t(yy * S->w + xx)] = 0; if (!S->opaque) S->mask[size_t(yy * S->w + xx)] = 0; }
}

void Vdp88::fillPattern(int s, int x, int y, int w, int h, int pat, int alpha) {
    Surface* S = surface(s);
    Surface* P = surface(pat);
    if (!S || !P || P->w <= 0 || P->h <= 0) return;
    const int x0 = std::max(x, S->cx0), y0 = std::max(y, S->cy0), x1 = std::min(x + w, S->cx1), y1 = std::min(y + h, S->cy1);
    for (int yy = y0; yy < y1; ++yy)
        for (int xx = x0; xx < x1; ++xx) {
            const size_t k = size_t((yy % P->h) * P->w + (xx % P->w));
            if (P->opaque || P->mask[k]) plot(*S, xx, yy, P->px[k], alpha);
        }
}

void Vdp88::copy(int d, int src, int sx, int sy, int sw, int sh, int dx, int dy, int dw, int dh, int alpha) {
    Surface* D = surface(d);
    Surface* S = surface(src);
    if (!D || !S || sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return;
    const int x0 = std::max(dx, D->cx0), y0 = std::max(dy, D->cy0), x1 = std::min(dx + dw, D->cx1), y1 = std::min(dy + dh, D->cy1);
    for (int yy = y0; yy < y1; ++yy) {
        const int v = sy + int((int64_t(yy - dy) * sh) / dh);
        if (v < 0 || v >= S->h) continue;
        for (int xx = x0; xx < x1; ++xx) {
            const int u = sx + int((int64_t(xx - dx) * sw) / dw);
            if (u < 0 || u >= S->w) continue;
            const size_t k = size_t(v * S->w + u);
            if (S->opaque || S->mask[k]) plot(*D, xx, yy, S->px[k], alpha);
        }
    }
}

double Vdp88::text(int s, int font, int x, int baseline, const std::string& str, uint8_t c, int alpha) {
    Surface* S = surface(s);
    int pen64 = 0;
    for (size_t i = 0; i < str.size();) {
        const BakedFont88* f;
        const Glyph88* g = glyph88(font, nextCodepoint(str, i), &f);
        if (!g) continue;
        if (S && g->w > 0) {
            const int gx = x + (pen64 + 32) / 64 + g->left, gy = baseline + g->top, rowBytes = (g->w + 7) / 8;
            const unsigned char* bits = f->bits + g->off;
            for (int r = 0; r < g->h; ++r)
                for (int k = 0; k < g->w; ++k)
                    if (bits[r * rowBytes + k / 8] & (0x80 >> (k & 7))) plot(*S, gx + k, gy + r, c, alpha);
        }
        pen64 += g->adv64;
    }
    return pen64 / 64.0;
}

void Vdp88::line(int s, int x0, int y0, int x1, int y1, uint8_t c, int width) {
    Surface* S = surface(s);
    if (!S) return;
    width = std::max(1, width);
    const int o = (width - 1) >> 1;
    const int dx = std::abs(x1 - x0), dy = -std::abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    int err = dx + dy;
    for (int guard = 0; guard < 20000; ++guard) {
        for (int j = 0; j < width; ++j)
            for (int i = 0; i < width; ++i) plot(*S, x0 - o + i, y0 - o + j, c, 255);
        if (x0 == x1 && y0 == y1) break;
        const int e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
    }
}

void Vdp88::coverage(int s, int x, int y, int w, int h, const uint8_t* cov, uint8_t c) {
    Surface* S = surface(s);
    if (!S) return;
    for (int j = 0; j < h; ++j)
        for (int i = 0; i < w; ++i) plot(*S, x + i, y + j, c, cov[j * w + i]);
}

bool Vdp88::drawSvg(int s, int x, int y, int w, int h, const std::string& svgText, uint8_t defaultColor) {
    if (!surface(s) || w <= 0 || h <= 0) return false;
    std::vector<svg::DrawCmd> layers;
    if (!svg::rasterize(svgText, w, h, layers)) return false;
    for (const auto& cmd : layers) {
        const uint8_t c = cmd.color.set ? nearest(cmd.color.rgb12()) : defaultColor;
        coverage(s, x, y, w, h, cmd.cov.data(), c);
    }
    return true;
}

// ---- the pixel rule (as ui/os/toolkit/gfx.js: pxBrush, pxLine, the scanline fill, the midpoint disc and ring)
namespace {
inline int ip(double v) { return int(std::floor(v + 1e-6)); }
}
#define PX_SET(X, Y) pxSet.push_back(int64_t(Y) << 32 | uint32_t(X))
void Vdp88::pxFlush(int s, uint8_t c, int alpha) {
    Surface* S = surface(s);
    if (S) {
        std::sort(pxSet.begin(), pxSet.end());
        pxSet.erase(std::unique(pxSet.begin(), pxSet.end()), pxSet.end());
        for (int64_t k : pxSet) plot(*S, int32_t(uint32_t(k)), int32_t(k >> 32), c, alpha);
    }
    pxSet.clear();
}

void Vdp88::pxLines(int s, const double* xy, int n, int wd, bool close, int on, int off, uint8_t c, int alpha) {
    if (n < 2) return;
    wd = std::max(1, wd);
    const bool dash = on > 0 || off > 0;
    long k = 0;
    auto brush = [&](int x, int y) {
        if (wd <= 1) { PX_SET(x, y); return; }
        const int o = (wd - 1) >> 1;
        for (int j = 0; j < wd; ++j) for (int i = 0; i < wd; ++i) PX_SET(x - o + i, y - o + j);
    };
    auto seg = [&](int x0, int y0, int x1, int y1) {
        const int dx = std::abs(x1 - x0), dy = -std::abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        int err = dx + dy, x = x0, y = y0;
        for (int guard = 0; guard < 20000; ++guard) {
            if (!dash || (k % (on + off)) < on) brush(x, y);
            k++;
            if (x == x1 && y == y1) break;
            const int e2 = 2 * err;
            if (e2 >= dy) { err += dy; x += sx; }
            if (e2 <= dx) { err += dx; y += sy; }
        }
    };
    for (int i = 1; i < n; ++i) {
        seg(ip(xy[2 * i - 2]), ip(xy[2 * i - 1]), ip(xy[2 * i]), ip(xy[2 * i + 1]));
        if (dash) k -= 1; // a dotted path carries its phase on from the shared point
    }
    if (close) seg(ip(xy[2 * n - 2]), ip(xy[2 * n - 1]), ip(xy[0]), ip(xy[1]));
    pxFlush(s, c, alpha);
}

void Vdp88::pxFillPoly(int s, const double* p, int n, uint8_t c, int alpha) {
    if (n < 3) return;
    double y0 = INFINITY, y1 = -INFINITY;
    for (int i = 0; i < n; ++i) { y0 = std::min(y0, p[2 * i + 1]); y1 = std::max(y1, p[2 * i + 1]); }
    std::vector<double> xs;
    for (int y = ip(y0); y <= ip(y1); ++y) {
        const double cy = y + 0.5;
        xs.clear();
        for (int i = 0; i < n; ++i) {
            const double ax = p[2 * i], ay = p[2 * i + 1], bx = p[2 * ((i + 1) % n)], by = p[2 * ((i + 1) % n) + 1];
            if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push_back(ax + (cy - ay) / (by - ay) * (bx - ax));
        }
        std::sort(xs.begin(), xs.end());
        for (size_t k = 0; k + 1 < xs.size(); k += 2)
            for (int x = int(std::ceil(xs[k] - 0.5)); x + 0.5 < xs[k + 1]; ++x) PX_SET(x, y);
    }
    pxFlush(s, c, alpha);
}

void Vdp88::pxDisc(int s, double x, double y, double r, uint8_t c, int alpha) {
    const double R = std::max(0.5, r);
    for (int py = ip(y - R - 1); py <= ip(y + R + 1); ++py)
        for (int px = ip(x - R - 1); px <= ip(x + R + 1); ++px)
            if (std::hypot(px + 0.5 - x, py + 0.5 - y) <= R + 0.05) PX_SET(px, py);
    pxFlush(s, c, alpha);
}

void Vdp88::pxRing(int s, double x, double y, double r, int wd, double a0, double a1, uint8_t c, int alpha) {
    wd = std::max(1, wd);
    const double TAU = M_PI * 2;
    const bool full = a1 - a0 >= TAU - 1e-6;
    const double span = std::fmod(std::fmod(a1 - a0, TAU) + TAU, TAU), half = wd / 2.0 + 0.05;
    for (int py = ip(y - r - wd - 1); py <= ip(y + r + wd + 1); ++py)
        for (int px = ip(x - r - wd - 1); px <= ip(x + r + wd + 1); ++px) {
            const double dx = px + 0.5 - x, dy = py + 0.5 - y, d = std::hypot(dx, dy);
            if (std::abs(d - r) > half) continue;
            if (!full) { const double a = std::fmod(std::fmod(std::atan2(dy, dx) - a0, TAU) + TAU, TAU); if (a > span) continue; }
            PX_SET(px, py);
        }
    pxFlush(s, c, alpha);
}

void Vdp88::toRGBA(uint32_t* out) const {
    uint32_t lut[256];
    for (int i = 0; i < 256; ++i) {
        const uint32_t p = palette[size_t(i)], r = ((p >> 8) & 15) * 17, g = ((p >> 4) & 15) * 17, b = (p & 15) * 17;
        lut[i] = 0xFF000000u | (b << 16) | (g << 8) | r;
    }
    const Surface& F = *surfaces[0];
    for (size_t i = 0; i < F.px.size(); ++i) out[i] = lut[F.px[i]];
}

bool Vdp88::savePng(const std::string& path, int scale) const {
    const int w = width(), h = height(), k = std::clamp(scale, 1, 16);
    if (w <= 0 || h <= 0) return false;
    std::vector<uint32_t> rgba(size_t(w * h));
    toRGBA(rgba.data());
    if (k == 1) return stbi_write_png(path.c_str(), w, h, 4, rgba.data(), w * 4) != 0;
    std::vector<uint32_t> big(size_t(w * k) * size_t(h * k));
    for (int y = 0; y < h * k; ++y)
        for (int x = 0; x < w * k; ++x) big[size_t(y) * size_t(w * k) + size_t(x)] = rgba[size_t(y / k) * size_t(w) + size_t(x / k)];
    return stbi_write_png(path.c_str(), w * k, h * k, 4, big.data(), w * k * 4) != 0;
}

int Vdp88::distinctColours() const {
    std::unordered_set<int> seen;
    for (uint8_t v : surfaces[0]->px) seen.insert(v);
    return int(seen.size());
}

void Vdp88::runUntil(Time t) {
    while (nextVblank <= t) {
        ++frames;
        if (onVblank) onVblank(nextVblank);
        nextVblank += kFrame;
    }
    clock = t;
}

} // namespace s88m
