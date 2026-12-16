// SVG-88: Lightweight zero-dependency C++17 SVG rasterizer for Vdp88 (Phase 5).
// Rasterizes ABC 2.2 music notation SVGs and semantic multi-color icon SVGs directly
// onto Vdp88 8-bit paletted surfaces with antialiased coverage blending.
// Supports: <svg viewBox>, <line>, <rect>, <circle>, <ellipse>, <polyline>, <polygon>,
// <path d="M/m/L/l/H/h/V/v/C/c/Q/q/Z/z">, fill, stroke, stroke-width, hex colors.
#pragma once
#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <string>
#include <vector>

namespace s88m {
namespace svg {

struct Pt { float x, y; };

struct Color {
    bool set = false;
    bool none = false;
    uint8_t r = 0, g = 0, b = 0;
    uint16_t rgb12() const { return uint16_t(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)); }
};

inline Color parseColor(const std::string& raw) {
    Color c;
    std::string s;
    for (char ch : raw) if (!std::isspace(static_cast<unsigned char>(ch))) s.push_back(char(std::tolower(static_cast<unsigned char>(ch))));
    if (s.empty()) return c;
    if (s == "none" || s == "transparent") { c.set = true; c.none = true; return c; }
    if (s == "black") { c.set = true; return c; }
    if (s == "white") { c.set = true; c.r = c.g = c.b = 255; return c; }
    if (s[0] == '#') {
        auto hex = [](char ch) -> int {
            if (ch >= '0' && ch <= '9') return ch - '0';
            if (ch >= 'a' && ch <= 'f') return 10 + (ch - 'a');
            return 0;
        };
        if (s.size() == 4) {
            c.set = true;
            c.r = uint8_t(hex(s[1]) * 17); c.g = uint8_t(hex(s[2]) * 17); c.b = uint8_t(hex(s[3]) * 17);
            return c;
        }
        if (s.size() >= 7) {
            c.set = true;
            c.r = uint8_t((hex(s[1]) << 4) | hex(s[2]));
            c.g = uint8_t((hex(s[3]) << 4) | hex(s[4]));
            c.b = uint8_t((hex(s[5]) << 4) | hex(s[6]));
            return c;
        }
    }
    // Semantic CSS var(--ink / --accent / --c2..) fallback palette for native icon rendering
    if (s.find("accent") != std::string::npos) { c.set = true; c.r = 224; c.g = 148; c.b = 32; return c; }
    if (s.find("--hi") != std::string::npos) { c.set = true; c.r = 240; c.g = 242; c.b = 245; return c; }
    if (s.find("--shade") != std::string::npos) { c.set = true; c.r = 120; c.g = 128; c.b = 140; return c; }
    if (s.find("--c2") != std::string::npos) { c.set = true; c.r = 68; c.g = 152; c.b = 228; return c; }
    if (s.find("--c3") != std::string::npos) { c.set = true; c.r = 72; c.g = 184; c.b = 112; return c; }
    if (s.find("--c4") != std::string::npos) { c.set = true; c.r = 216; c.g = 96; c.b = 96; return c; }
    if (s.find("--ink") != std::string::npos || s.find("currentcolor") != std::string::npos) {
        c.set = true; c.r = 28; c.g = 32; c.b = 38; return c;
    }
    return c;
}

inline std::string attrOf(const std::string& tag, const std::string& name) {
    size_t pos = 0;
    while ((pos = tag.find(name, pos)) != std::string::npos) {
        const bool startOk = pos == 0 || std::isspace(static_cast<unsigned char>(tag[pos - 1]));
        size_t after = pos + name.size();
        while (after < tag.size() && std::isspace(static_cast<unsigned char>(tag[after]))) ++after;
        if (startOk && after < tag.size() && tag[after] == '=') {
            ++after;
            while (after < tag.size() && std::isspace(static_cast<unsigned char>(tag[after]))) ++after;
            if (after < tag.size() && (tag[after] == '"' || tag[after] == '\'')) {
                const char q = tag[after++];
                const size_t end = tag.find(q, after);
                if (end != std::string::npos) return tag.substr(after, end - after);
            }
        }
        pos += name.size();
    }
    return {};
}

inline float numOf(const std::string& s, float def = 0.f) {
    if (s.empty()) return def;
    char* end = nullptr;
    const float v = std::strtof(s.c_str(), &end);
    return end == s.c_str() ? def : v;
}

inline std::vector<float> parseNums(const std::string& s) {
    std::vector<float> out;
    const char* p = s.c_str();
    while (*p) {
        while (*p && (std::isspace(static_cast<unsigned char>(*p)) || *p == ',')) ++p;
        if (!*p) break;
        char* end = nullptr;
        const float v = std::strtof(p, &end);
        if (end == p) { ++p; continue; }
        out.push_back(v);
        p = end;
    }
    return out;
}

inline std::vector<std::vector<Pt>> flattenPath(const std::string& d) {
    std::vector<std::vector<Pt>> subpaths;
    std::vector<Pt> cur;
    const char* p = d.c_str();
    char cmd = 0;
    float cx = 0, cy = 0, sx = 0, sy = 0;

    auto skipSep = [&]() {
        while (*p && (std::isspace(static_cast<unsigned char>(*p)) || *p == ',')) ++p;
    };
    auto readNum = [&](float& v) -> bool {
        skipSep();
        if (!*p) return false;
        char* end = nullptr;
        v = std::strtof(p, &end);
        if (end == p) return false;
        p = end;
        return true;
    };
    auto flush = [&]() {
        if (!cur.empty()) { subpaths.push_back(cur); cur.clear(); }
    };

    while (*p) {
        skipSep();
        if (!*p) break;
        if (std::isalpha(static_cast<unsigned char>(*p))) {
            cmd = *p++;
        } else if (!cmd) {
            ++p; continue;
        }
        const bool rel = std::islower(static_cast<unsigned char>(cmd)) != 0;
        const char C = char(std::toupper(static_cast<unsigned char>(cmd)));
        if (C == 'Z') {
            if (!cur.empty()) { cur.push_back({ sx, sy }); flush(); }
            cx = sx; cy = sy; cmd = 0;
        } else if (C == 'M') {
            float x, y;
            if (!readNum(x) || !readNum(y)) break;
            if (rel) { x += cx; y += cy; }
            flush();
            cx = sx = x; cy = sy = y;
            cur.push_back({ cx, cy });
            cmd = rel ? 'l' : 'L';
        } else if (C == 'L') {
            float x, y;
            if (!readNum(x) || !readNum(y)) break;
            if (rel) { x += cx; y += cy; }
            cx = x; cy = y;
            cur.push_back({ cx, cy });
        } else if (C == 'H') {
            float x;
            if (!readNum(x)) break;
            cx = rel ? cx + x : x;
            cur.push_back({ cx, cy });
        } else if (C == 'V') {
            float y;
            if (!readNum(y)) break;
            cy = rel ? cy + y : y;
            cur.push_back({ cx, cy });
        } else if (C == 'Q') {
            float x1, y1, x2, y2;
            if (!readNum(x1) || !readNum(y1) || !readNum(x2) || !readNum(y2)) break;
            if (rel) { x1 += cx; y1 += cy; x2 += cx; y2 += cy; }
            constexpr int N = 8;
            for (int k = 1; k <= N; ++k) {
                const float t = float(k) / float(N), mt = 1.f - t;
                cur.push_back({ mt * mt * cx + 2 * mt * t * x1 + t * t * x2,
                                mt * mt * cy + 2 * mt * t * y1 + t * t * y2 });
            }
            cx = x2; cy = y2;
        } else if (C == 'C') {
            float x1, y1, x2, y2, x3, y3;
            if (!readNum(x1) || !readNum(y1) || !readNum(x2) || !readNum(y2) || !readNum(x3) || !readNum(y3)) break;
            if (rel) { x1 += cx; y1 += cy; x2 += cx; y2 += cy; x3 += cx; y3 += cy; }
            constexpr int N = 12;
            for (int k = 1; k <= N; ++k) {
                const float t = float(k) / float(N), mt = 1.f - t;
                const float b0 = mt * mt * mt, b1 = 3 * mt * mt * t, b2 = 3 * mt * t * t, b3 = t * t * t;
                cur.push_back({ b0 * cx + b1 * x1 + b2 * x2 + b3 * x3,
                                b0 * cy + b1 * y1 + b2 * y2 + b3 * y3 });
            }
            cx = x3; cy = y3;
        } else {
            // Skip unsupported path commands gracefully
            float dummy;
            if (!readNum(dummy)) ++p;
        }
    }
    flush();
    return subpaths;
}

// Antialiased thick-stroke capsule rasterizer into coverage buffer [w * h]
inline void rasterStroke(std::vector<uint8_t>& cov, int w, int h, const std::vector<Pt>& pts, float radius) {
    if (pts.size() < 2) return;
    const float r = std::max(0.55f, radius);
    const float pad = r + 1.2f;
    for (size_t i = 0; i + 1 < pts.size(); ++i) {
        const Pt a = pts[i], b = pts[i + 1];
        const float dx = b.x - a.x, dy = b.y - a.y;
        const float len2 = dx * dx + dy * dy;
        const int x0 = std::max(0, int(std::floor(std::min(a.x, b.x) - pad)));
        const int x1 = std::min(w - 1, int(std::ceil(std::max(a.x, b.x) + pad)));
        const int y0 = std::max(0, int(std::floor(std::min(a.y, b.y) - pad)));
        const int y1 = std::min(h - 1, int(std::ceil(std::max(a.y, b.y) + pad)));
        for (int py = y0; py <= y1; ++py) {
            for (int px = x0; px <= x1; ++px) {
                const float qx = float(px) + 0.5f, qy = float(py) + 0.5f;
                const float t = len2 > 1e-6f ? std::clamp(((qx - a.x) * dx + (qy - a.y) * dy) / len2, 0.f, 1.f) : 0.f;
                const float ex = qx - (a.x + t * dx), ey = qy - (a.y + t * dy);
                const float dist = std::sqrt(ex * ex + ey * ey);
                const float alpha = std::clamp(r + 0.5f - dist, 0.f, 1.f);
                const uint8_t a8 = uint8_t(std::lround(alpha * 255.f));
                uint8_t& dst = cov[size_t(py * w + px)];
                if (a8 > dst) dst = a8;
            }
        }
    }
}

// 2x2 supersampled even-odd polygon fill into coverage buffer [w * h]
inline void rasterFill(std::vector<uint8_t>& cov, int w, int h, const std::vector<std::vector<Pt>>& polys) {
    float minY = float(h), maxY = 0;
    for (const auto& poly : polys) for (const auto& pt : poly) { minY = std::min(minY, pt.y); maxY = std::max(maxY, pt.y); }
    const int y0 = std::max(0, int(std::floor(minY)));
    const int y1 = std::min(h - 1, int(std::ceil(maxY)));
    std::vector<float> xs;
    for (int py = y0; py <= y1; ++py) {
        for (int sy = 0; sy < 2; ++sy) {
            const float fy = float(py) + (sy == 0 ? 0.25f : 0.75f);
            xs.clear();
            for (const auto& poly : polys) {
                if (poly.size() < 3) continue;
                for (size_t i = 0; i < poly.size(); ++i) {
                    const Pt a = poly[i], b = poly[(i + 1) % poly.size()];
                    if ((a.y <= fy && b.y > fy) || (b.y <= fy && a.y > fy)) {
                        xs.push_back(a.x + (fy - a.y) * (b.x - a.x) / (b.y - a.y));
                    }
                }
            }
            std::sort(xs.begin(), xs.end());
            for (size_t k = 0; k + 1 < xs.size(); k += 2) {
                const int ix0 = std::max(0, int(std::floor(xs[k])));
                const int ix1 = std::min(w - 1, int(std::ceil(xs[k + 1])));
                for (int px = ix0; px <= ix1; ++px) {
                    int hits = 0;
                    if (float(px) + 0.25f >= xs[k] && float(px) + 0.25f <= xs[k + 1]) ++hits;
                    if (float(px) + 0.75f >= xs[k] && float(px) + 0.75f <= xs[k + 1]) ++hits;
                    if (hits > 0) {
                        uint8_t& dst = cov[size_t(py * w + px)];
                        dst = uint8_t(std::min(255, int(dst) + hits * 64));
                    }
                }
            }
        }
    }
}

struct DrawCmd {
    Color color;
    std::vector<uint8_t> cov; // w * h coverage mask
};

// Parse an SVG string and rasterize all vector shapes into color-keyed coverage layers (size w x h)
inline bool rasterize(const std::string& svg, int w, int h, std::vector<DrawCmd>& layers) {
    if (w <= 0 || h <= 0 || svg.empty()) return false;
    float vx = 0, vy = 0, vw = float(w), vh = float(h);

    size_t pos = 0;
    while ((pos = svg.find('<', pos)) != std::string::npos) {
        const size_t end = svg.find('>', pos + 1);
        if (end == std::string::npos) break;
        const std::string tag = svg.substr(pos + 1, end - pos - 1);
        pos = end + 1;
        if (tag.empty() || tag[0] == '/' || tag[0] == '?' || tag[0] == '!') continue;

        size_t sp = 0;
        while (sp < tag.size() && !std::isspace(static_cast<unsigned char>(tag[sp])) && tag[sp] != '/') ++sp;
        const std::string name = tag.substr(0, sp);

        if (name == "svg") {
            const auto vb = parseNums(attrOf(tag, "viewBox"));
            if (vb.size() >= 4 && vb[2] > 0 && vb[3] > 0) { vx = vb[0]; vy = vb[1]; vw = vb[2]; vh = vb[3]; }
            else {
                const float aw = numOf(attrOf(tag, "width"), 0.f), ah = numOf(attrOf(tag, "height"), 0.f);
                if (aw > 0 && ah > 0) { vw = aw; vh = ah; }
            }
            continue;
        }

        const float sx = float(w) / vw, sy = float(h) / vh;
        const float swScale = 0.5f * (sx + sy);
        auto mapPt = [&](float px, float py) -> Pt { return { (px - vx) * sx, (py - vy) * sy }; };

        std::vector<std::vector<Pt>> polys;
        bool closedShape = false;

        if (name == "line") {
            polys.push_back({ mapPt(numOf(attrOf(tag, "x1")), numOf(attrOf(tag, "y1"))),
                              mapPt(numOf(attrOf(tag, "x2")), numOf(attrOf(tag, "y2"))) });
        } else if (name == "rect") {
            const float rx = numOf(attrOf(tag, "x")), ry = numOf(attrOf(tag, "y"));
            const float rw = numOf(attrOf(tag, "width")), rh = numOf(attrOf(tag, "height"));
            if (rw > 0 && rh > 0) {
                polys.push_back({ mapPt(rx, ry), mapPt(rx + rw, ry), mapPt(rx + rw, ry + rh), mapPt(rx, ry + rh), mapPt(rx, ry) });
                closedShape = true;
            }
        } else if (name == "circle" || name == "ellipse") {
            const float cx = numOf(attrOf(tag, "cx")), cy = numOf(attrOf(tag, "cy"));
            const float rx = name == "circle" ? numOf(attrOf(tag, "r")) : numOf(attrOf(tag, "rx"));
            const float ry = name == "circle" ? rx : numOf(attrOf(tag, "ry"));
            float rotDeg = 0;
            const std::string tr = attrOf(tag, "transform");
            const size_t rp = tr.find("rotate(");
            if (rp != std::string::npos) rotDeg = numOf(tr.substr(rp + 7), 0.f);
            const float ca = std::cos(rotDeg * 3.14159265f / 180.f), sa = std::sin(rotDeg * 3.14159265f / 180.f);
            if (rx > 0 && ry > 0) {
                std::vector<Pt> ring;
                constexpr int N = 24;
                for (int k = 0; k <= N; ++k) {
                    const float a = float(k) * 6.2831853f / float(N);
                    const float lx = rx * std::cos(a), ly = ry * std::sin(a);
                    ring.push_back(mapPt(cx + lx * ca - ly * sa, cy + lx * sa + ly * ca));
                }
                polys.push_back(std::move(ring));
                closedShape = true;
            }
        } else if (name == "polyline" || name == "polygon") {
            const auto ns = parseNums(attrOf(tag, "points"));
            std::vector<Pt> ring;
            for (size_t k = 0; k + 1 < ns.size(); k += 2) ring.push_back(mapPt(ns[k], ns[k + 1]));
            if (name == "polygon" && ring.size() >= 3) { ring.push_back(ring.front()); closedShape = true; }
            if (ring.size() >= 2) polys.push_back(std::move(ring));
        } else if (name == "path") {
            auto raw = flattenPath(attrOf(tag, "d"));
            for (auto& sub : raw) {
                for (auto& pt : sub) pt = mapPt(pt.x, pt.y);
                if (sub.size() >= 2) polys.push_back(std::move(sub));
            }
            closedShape = true;
        } else {
            continue;
        }

        if (polys.empty()) continue;

        Color fillC = parseColor(attrOf(tag, "fill"));
        Color strokeC = parseColor(attrOf(tag, "stroke"));
        const float sw = numOf(attrOf(tag, "stroke-width"), 1.5f) * swScale;

        // Default SVG fill is black on closed primitives unless stroke-only
        if (!fillC.set && closedShape && !strokeC.set) { fillC.set = true; }
        if (fillC.set && !fillC.none && closedShape) {
            DrawCmd cmd; cmd.color = fillC; cmd.cov.assign(size_t(w * h), 0);
            rasterFill(cmd.cov, w, h, polys);
            layers.push_back(std::move(cmd));
        }
        if (strokeC.set && !strokeC.none && sw > 0.f) {
            DrawCmd cmd; cmd.color = strokeC; cmd.cov.assign(size_t(w * h), 0);
            for (const auto& sub : polys) rasterStroke(cmd.cov, w, h, sub, sw * 0.5f);
            layers.push_back(std::move(cmd));
        }
    }
    return !layers.empty();
}

} // namespace svg
} // namespace s88m
