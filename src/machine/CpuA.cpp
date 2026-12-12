#include "CpuA.h"
#include "Fdc88.h"
#include "Files.h"
#include "Fonts88.h"
#include "Host.h"
#include "Io88.h"
#include "Json.h"
#include "Seq88.h"
#include "Vdp88.h"
#include "quickjs.h"
#include "stb_image.h"
#include <zlib.h>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <regex>

namespace s88m {

namespace {

CpuA& cpu(JSContext* c) { return *static_cast<CpuA*>(JS_GetContextOpaque(c)); }
int I(JSContext* c, JSValueConst v) { int32_t r = 0; JS_ToInt32(c, &r, v); return r; }
double D(JSContext* c, JSValueConst v) { double r = 0; JS_ToFloat64(c, &r, v); return r; }
std::string S(JSContext* c, JSValueConst v) {
    size_t n = 0;
    const char* p = JS_ToCStringLen(c, &n, v);
    if (!p) return {};
    std::string s(p, n);
    JS_FreeCString(c, p);
    return s;
}
#define ARG(k) (argc > (k) ? argv[k] : JS_UNDEFINED)
using Fn = JSValue (*)(JSContext*, JSValueConst, int, JSValueConst*);

// ---------------------------------------------------------------- the VDP-88
JSValue n_surface(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { return JS_NewInt32(c, cpu(c).vdp.newSurface(I(c, ARG(0)), I(c, ARG(1)))); }
JSValue n_resize(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).vdp.resizeSurface(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2))); return JS_UNDEFINED; }
JSValue n_free(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).vdp.freeSurface(I(c, ARG(0))); return JS_UNDEFINED; }
JSValue n_colour(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { return JS_NewInt32(c, cpu(c).vdp.nearest(uint16_t(I(c, ARG(0))))); }
JSValue n_palette(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    int64_t n = 0;
    JS_GetLength(c, ARG(0), &n);
    std::vector<uint16_t> p;
    for (int64_t i = 0; i < n && i < 256; ++i) { JSValue v = JS_GetPropertyUint32(c, ARG(0), uint32_t(i)); p.push_back(uint16_t(I(c, v))); JS_FreeValue(c, v); }
    cpu(c).vdp.setPalette(p.data(), int(p.size()));
    return JS_UNDEFINED;
}
JSValue n_clip(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).vdp.setClip(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), I(c, ARG(4))); return JS_UNDEFINED; }
JSValue n_fill(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    cpu(c).vdp.fill(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), I(c, ARG(4)), uint8_t(I(c, ARG(5))), argc > 6 ? I(c, argv[6]) : 255);
    return JS_UNDEFINED;
}
JSValue n_rects(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const int s = I(c, ARG(0));
    const uint8_t ci = uint8_t(I(c, ARG(2)));
    const int a = I(c, ARG(3));
    int64_t n = 0;
    JS_GetLength(c, ARG(1), &n);
    int r[4];
    for (int64_t i = 0; i + 3 < n; i += 4) {
        for (int k = 0; k < 4; ++k) { JSValue v = JS_GetPropertyUint32(c, ARG(1), uint32_t(i + k)); r[k] = I(c, v); JS_FreeValue(c, v); }
        cpu(c).vdp.fill(s, r[0], r[1], r[2], r[3], ci, a);
    }
    return JS_UNDEFINED;
}
JSValue n_clear(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).vdp.clear(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), I(c, ARG(4))); return JS_UNDEFINED; }
JSValue n_pattern(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    cpu(c).vdp.fillPattern(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), I(c, ARG(4)), I(c, ARG(5)), argc > 6 ? I(c, argv[6]) : 255);
    return JS_UNDEFINED;
}
JSValue n_copy(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    cpu(c).vdp.copy(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), I(c, ARG(4)), I(c, ARG(5)), I(c, ARG(6)), I(c, ARG(7)), I(c, ARG(8)), I(c, ARG(9)),
                    argc > 10 ? I(c, argv[10]) : 255);
    return JS_UNDEFINED;
}
JSValue n_line(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    cpu(c).vdp.line(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), I(c, ARG(4)), uint8_t(I(c, ARG(5))), argc > 6 ? I(c, argv[6]) : 1);
    return JS_UNDEFINED;
}
std::vector<double> numbers(JSContext* c, JSValueConst a) {
    int64_t n = 0;
    JS_GetLength(c, a, &n);
    std::vector<double> v(size_t(std::max<int64_t>(0, n)));
    for (int64_t i = 0; i < n; ++i) { JSValue x = JS_GetPropertyUint32(c, a, uint32_t(i)); v[size_t(i)] = D(c, x); JS_FreeValue(c, x); }
    return v;
}
// the pixel rule: lines(s, [x, y, ...], width, close, on, off, ci, a), fillPoly(s, pts, ci, a), disc(s, x, y, r, ci, a),
// ring(s, x, y, r, width, a0, a1, ci, a)
JSValue n_pxLines(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const auto p = numbers(c, ARG(1));
    cpu(c).vdp.pxLines(I(c, ARG(0)), p.data(), int(p.size() / 2), I(c, ARG(2)), JS_ToBool(c, ARG(3)), I(c, ARG(4)), I(c, ARG(5)), uint8_t(I(c, ARG(6))), I(c, ARG(7)));
    return JS_UNDEFINED;
}
JSValue n_pxFillPoly(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const auto p = numbers(c, ARG(1));
    cpu(c).vdp.pxFillPoly(I(c, ARG(0)), p.data(), int(p.size() / 2), uint8_t(I(c, ARG(2))), I(c, ARG(3)));
    return JS_UNDEFINED;
}
JSValue n_pxDisc(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    cpu(c).vdp.pxDisc(I(c, ARG(0)), D(c, ARG(1)), D(c, ARG(2)), D(c, ARG(3)), uint8_t(I(c, ARG(4))), I(c, ARG(5)));
    return JS_UNDEFINED;
}
JSValue n_pxRing(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    cpu(c).vdp.pxRing(I(c, ARG(0)), D(c, ARG(1)), D(c, ARG(2)), D(c, ARG(3)), I(c, ARG(4)), D(c, ARG(5)), D(c, ARG(6)), uint8_t(I(c, ARG(7))), I(c, ARG(8)));
    return JS_UNDEFINED;
}
JSValue n_text(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const double w = cpu(c).vdp.text(I(c, ARG(0)), I(c, ARG(1)), I(c, ARG(2)), I(c, ARG(3)), S(c, ARG(4)), uint8_t(I(c, ARG(5))), argc > 6 ? I(c, argv[6]) : 255);
    return JS_NewFloat64(c, w);
}
JSValue n_measure(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { return JS_NewFloat64(c, measure88(I(c, ARG(0)), S(c, ARG(1)))); }
JSValue n_font(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { return JS_NewInt32(c, fontForCss(S(c, ARG(0)))); }
JSValue n_decodePng(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    size_t n = 0;
    uint8_t* p = JS_GetArrayBuffer(c, &n, ARG(0));
    if (!p) { JS_FreeValue(c, JS_GetException(c)); return JS_NULL; }
    int w = 0, h = 0, ch = 0;
    unsigned char* img = stbi_load_from_memory(p, int(n), &w, &h, &ch, 4);
    if (!img) return JS_NULL;
    Vdp88& v = cpu(c).vdp;
    const int id = v.newSurface(w, h);
    Surface* s = v.surface(id);
    for (int i = 0; i < w * h; ++i) {
        const unsigned char* q = img + 4 * i;
        s->px[size_t(i)] = v.nearest(uint16_t((q[0] * 15 + 127) / 255 << 8 | (q[1] * 15 + 127) / 255 << 4 | (q[2] * 15 + 127) / 255));
        s->mask[size_t(i)] = q[3] >= 128;
    }
    stbi_image_free(img);
    JSValue a = JS_NewArray(c);
    JS_SetPropertyUint32(c, a, 0, JS_NewInt32(c, id));
    JS_SetPropertyUint32(c, a, 1, JS_NewInt32(c, w));
    JS_SetPropertyUint32(c, a, 2, JS_NewInt32(c, h));
    return a;
}

// ---------------------------------------------------------------- the command port
JSValue n_call(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const std::string r = cpu(c).seq.call(S(c, ARG(0)), argc > 1 ? S(c, argv[1]) : "[]");
    return JS_NewStringLen(c, r.data(), r.size());
}
JSValue n_midi(JSContext* c, JSValueConst, int argc, JSValueConst* argv);
JSValue n_sampleRate(JSContext* c, JSValueConst, int, JSValueConst*) { return JS_NewInt32(c, cpu(c).seq.sampleRate); }

// ---------------------------------------------------------------- files, storage, bytes
JSValue n_readFile(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const std::string rel = S(c, ARG(0));
    if (rel.empty() || rel.find("..") != std::string::npos || rel[0] == '/') return JS_NULL;
    std::vector<uint8_t> b;
    if (!Fdc88::readFile(cpu(c).uiDir + "/" + rel, b)) return JS_NULL;
    return JS_NewArrayBufferCopy(c, b.data(), b.size());
}
JSValue n_storeGet(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    auto& st = cpu(c).store;
    auto it = st.find(S(c, ARG(0)));
    return it == st.end() ? JS_NULL : JS_NewStringLen(c, it->second.data(), it->second.size());
}
JSValue n_storeSet(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).store[S(c, ARG(0))] = S(c, ARG(1)); cpu(c).saveStore(); return JS_UNDEFINED; }
JSValue n_storeRemove(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).store.erase(S(c, ARG(0))); cpu(c).saveStore(); return JS_UNDEFINED; }
JSValue n_storeKeys(JSContext* c, JSValueConst, int, JSValueConst*) {
    JSValue a = JS_NewArray(c);
    uint32_t i = 0;
    for (auto& kv : cpu(c).store) JS_SetPropertyUint32(c, a, i++, JS_NewStringLen(c, kv.first.data(), kv.first.size()));
    return a;
}
JSValue n_zlib(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    size_t n = 0;
    uint8_t* p = JS_GetArrayBuffer(c, &n, ARG(0));
    if (!p) { JS_FreeValue(c, JS_GetException(c)); return JS_NULL; }
    const std::string fmt = S(c, ARG(1));
    const bool compress = JS_ToBool(c, ARG(2));
    const int wb = fmt == "deflate-raw" ? -15 : fmt == "gzip" ? 31 : 15;
    z_stream z {};
    std::vector<uint8_t> out;
    uint8_t buf[65536];
    int r;
    if (compress) { if (deflateInit2(&z, 6, Z_DEFLATED, wb, 8, Z_DEFAULT_STRATEGY) != Z_OK) return JS_NULL; }
    else if (inflateInit2(&z, wb) != Z_OK) return JS_NULL;
    z.next_in = p;
    z.avail_in = uInt(n);
    do {
        z.next_out = buf;
        z.avail_out = sizeof buf;
        r = compress ? deflate(&z, Z_FINISH) : inflate(&z, Z_NO_FLUSH);
        out.insert(out.end(), buf, buf + (sizeof buf - z.avail_out));
    } while (r == Z_OK || (r == Z_BUF_ERROR && z.avail_out == 0));
    if (compress) deflateEnd(&z); else inflateEnd(&z);
    if (r != Z_STREAM_END) return JS_NULL;
    return JS_NewArrayBufferCopy(c, out.data(), out.size());
}
JSValue n_utf8Encode(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { const std::string s = S(c, ARG(0)); return JS_NewArrayBufferCopy(c, reinterpret_cast<const uint8_t*>(s.data()), s.size()); }
JSValue n_utf8Decode(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    size_t n = 0;
    uint8_t* p = JS_GetArrayBuffer(c, &n, ARG(0));
    if (!p) { JS_FreeValue(c, JS_GetException(c)); return JS_NewString(c, ""); }
    size_t skip = (n >= 3 && p[0] == 0xEF && p[1] == 0xBB && p[2] == 0xBF) ? 3 : 0; // a BOM, as TextDecoder drops it
    return JS_NewStringLen(c, reinterpret_cast<const char*>(p + skip), n - skip);
}
// a JavaScript string of chars 0..255 <-> bytes (btoa, atob)
bool latin1(JSContext* c, JSValueConst v, std::vector<uint8_t>& out) {
    const std::string s = S(c, v);
    out.clear();
    out.reserve(s.size());
    for (size_t i = 0; i < s.size();) {
        const int cp = nextCodepoint(s, i);
        if (cp > 255) return false;
        out.push_back(uint8_t(cp));
    }
    return true;
}
JSValue latin1Str(JSContext* c, const std::vector<uint8_t>& b) {
    std::string u;
    u.reserve(b.size() + b.size() / 4);
    for (uint8_t x : b) {
        if (x < 0x80) u += char(x);
        else { u += char(0xC0 | (x >> 6)); u += char(0x80 | (x & 0x3F)); }
    }
    return JS_NewStringLen(c, u.data(), u.size());
}
JSValue n_btoa(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    std::vector<uint8_t> b;
    if (!latin1(c, ARG(0), b)) return JS_ThrowTypeError(c, "btoa: a character outside Latin1");
    const std::string r = toBase64(b.data(), b.size());
    return JS_NewStringLen(c, r.data(), r.size());
}
JSValue n_atob(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    std::vector<uint8_t> b;
    if (!s88::decodeBase64(S(c, ARG(0)), b)) return JS_ThrowTypeError(c, "atob: not base64");
    return latin1Str(c, b);
}
JSValue n_fromBase64(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    std::vector<uint8_t> b;
    if (!s88::decodeBase64(S(c, ARG(0)), b)) return JS_NULL;
    return JS_NewArrayBufferCopy(c, b.data(), b.size());
}
JSValue n_clock(JSContext* c, JSValueConst, int, JSValueConst*) { // real time, ms (for profiling; DMAOS sees machine time)
    return JS_NewFloat64(c, std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count());
}
JSValue n_machineLog(JSContext* c, JSValueConst, int, JSValueConst*) { auto& a = cpu(c); const std::string j = a.machineLog ? a.machineLog() : "[]"; return JS_NewStringLen(c, j.data(), j.size()); }
JSValue n_machineLogVersion(JSContext* c, JSValueConst, int, JSValueConst*) { auto& a = cpu(c); return JS_NewInt32(c, a.machineLogVersion ? a.machineLogVersion() : 0); }
JSValue n_bootMode(JSContext* c, JSValueConst, int, JSValueConst*) { return JS_NewString(c, cpu(c).bootMode.c_str()); }
// the keyboard and the clipboard: the host's (the window: SDL's clipboard and text input), else the machine's own copy
JSValue n_clipboardSet(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { auto& a = cpu(c); a.clip = S(c, ARG(0)); if (a.clipboardSet) a.clipboardSet(a.clip); return JS_TRUE; }
JSValue n_clipboardGet(JSContext* c, JSValueConst, int, JSValueConst*) { auto& a = cpu(c); const std::string s = a.clipboardGet ? a.clipboardGet() : a.clip; return JS_NewStringLen(c, s.data(), s.size()); }
JSValue n_textInput(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { auto& a = cpu(c); return JS_NewBool(c, a.textInput ? a.textInput(JS_ToBool(c, ARG(0)) != 0) : false); }
JSValue n_log(JSContext* c, JSValueConst, int argc, JSValueConst* argv) { cpu(c).report(I(c, ARG(0)), S(c, ARG(1))); return JS_UNDEFINED; }
JSValue n_unsupported(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    static std::map<std::string, bool> said;
    const std::string what = S(c, ARG(0));
    if (!said[what]) { said[what] = true; cpu(c).report(1, "the VDP-88 has no " + what + " (draw through gfx.js)"); }
    return JS_UNDEFINED;
}

void promiseRejected(JSContext* c, JSValueConst, JSValueConst reason, bool handled, void*) {
    if (handled) return;
    std::string msg = S(c, reason);
    JSValue st = JS_GetPropertyStr(c, reason, "stack");
    if (JS_IsString(st)) msg += "\n" + S(c, st);
    JS_FreeValue(c, st);
    cpu(c).report(2, "unhandled rejection: " + msg);
}

} // namespace

// MIDI from DMAOS (the on-screen keyboard plays through the engine's commands; this is raw MIDI, as Web MIDI's)
namespace { Io88* gIo = nullptr; }
namespace {
JSValue n_midi(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    if (gIo) gIo->midiIn(uint8_t(I(c, ARG(0))), uint8_t(I(c, ARG(1))), uint8_t(I(c, ARG(2))));
    return JS_UNDEFINED;
}
// MIDI out (spec 60): the computer's destinations, as Web MIDI's outputs ({inputs, outputs: [{id, name}]}, by name;
// the inputs are every source, always in); and each port's destination (a JSON array of four names, '' none)
JSValue n_midiPorts(JSContext* c, JSValueConst, int, JSValueConst*) {
    s88::Json outs = s88::Json::array();
    for (const std::string& d : host::midiDestinations()) { s88::Json o = s88::Json::object(); o.set("id", d); o.set("name", d); outs.push(o); }
    s88::Json r = s88::Json::object();
    r.set("inputs", s88::Json::array());
    r.set("outputs", outs);
    const std::string s = r.dump();
    return JS_NewStringLen(c, s.data(), s.size());
}
JSValue n_midiRoute(JSContext* c, JSValueConst, int argc, JSValueConst* argv) {
    const s88::Json a = s88::Json::parse(S(c, ARG(0)));
    if (gIo && a.isArray()) for (size_t p = 0; p < 4 && p < a.size(); ++p) gIo->out.route(int(p), a[p].isString() ? a[p].str() : std::string());
    return JS_UNDEFINED;
}
} // namespace

CpuA::CpuA(Vdp88& v, Seq88& s, Io88& io, std::string ui, std::string js, std::string storePath)
    : Device("CPU A"), vdp(v), seq(s), uiDir(std::move(ui)), jsDir(std::move(js)), storeFile(std::move(storePath)) {
    gIo = &io;
    rt = JS_NewRuntime();
    JS_SetMaxStackSize(rt, 4 << 20);
    JS_SetHostPromiseRejectionTracker(rt, promiseRejected, nullptr);
    ctx = JS_NewContext(rt);
    JS_SetContextOpaque(ctx, this);
    JSValue glob = JS_GetGlobalObject(ctx);
    JSValue n = JS_NewObject(ctx);
    const std::pair<const char*, Fn> fns[] = {
        { "surface", n_surface }, { "resize", n_resize }, { "free", n_free }, { "colour", n_colour }, { "palette", n_palette },
        { "clip", n_clip }, { "fill", n_fill }, { "rects", n_rects }, { "clear", n_clear }, { "pattern", n_pattern }, { "copy", n_copy },
        { "line", n_line }, { "pxLines", n_pxLines }, { "pxFillPoly", n_pxFillPoly }, { "pxDisc", n_pxDisc }, { "pxRing", n_pxRing }, { "text", n_text }, { "measure", n_measure }, { "font", n_font }, { "decodePng", n_decodePng },
        { "call", n_call }, { "midi", n_midi }, { "midiPorts", n_midiPorts }, { "midiRoute", n_midiRoute }, { "sampleRate", n_sampleRate },
        { "readFile", n_readFile }, { "storeGet", n_storeGet }, { "storeSet", n_storeSet }, { "storeRemove", n_storeRemove }, { "storeKeys", n_storeKeys },
        { "zlib", n_zlib }, { "utf8Encode", n_utf8Encode }, { "utf8Decode", n_utf8Decode }, { "btoa", n_btoa }, { "atob", n_atob },
        { "fromBase64", n_fromBase64 }, { "clock", n_clock }, { "log", n_log }, { "machineLog", n_machineLog }, { "machineLogVersion", n_machineLogVersion }, { "bootMode", n_bootMode }, { "unsupported", n_unsupported },
        { "clipboardSet", n_clipboardSet }, { "clipboardGet", n_clipboardGet }, { "textInput", n_textInput },
    };
    for (const auto& f : fns) JS_SetPropertyStr(ctx, n, f.first, JS_NewCFunction(ctx, f.second, f.first, 0));
    JS_SetPropertyStr(ctx, glob, "__s88", n);
    JS_FreeValue(ctx, glob);
    // localStorage, from its file
    std::vector<uint8_t> b;
    if (Fdc88::readFile(storeFile, b)) {
        bool ok = false;
        const s88::Json j = s88::Json::parse(std::string(b.begin(), b.end()), &ok);
        if (ok && j.isObject()) for (const auto& kv : j.members()) store[kv.first] = kv.second.str("");
    }
}

CpuA::~CpuA() {
    if (ctx) JS_FreeContext(ctx);
    if (rt) JS_FreeRuntime(rt);
    gIo = nullptr;
}

void CpuA::saveStore() {
    if (storeFile.empty()) return;
    s88::Json j = s88::Json::object();
    for (auto& kv : store) j.set(kv.first, kv.second);
    const std::string t = j.dump();
    Fdc88::writeFile(storeFile, std::vector<uint8_t>(t.begin(), t.end()));
}

void CpuA::report(int level, const std::string& msg) {
    if (level >= 2) { ++errorCount; log.push_back(msg); }
    if (verbose || level >= 2) std::fprintf(stderr, "[DMAOS%s] %s\n", level >= 2 ? " ERROR" : level == 1 ? " warn" : "", msg.c_str());
}

void CpuA::checkException() {
    JSValue e = JS_GetException(ctx);
    std::string msg = S(ctx, e);
    JSValue st = JS_GetPropertyStr(ctx, e, "stack");
    if (JS_IsString(st)) msg += "\n" + S(ctx, st);
    JS_FreeValue(ctx, st);
    JS_FreeValue(ctx, e);
    report(2, msg);
}

bool CpuA::load(const std::string& path, const std::string& name) {
    std::vector<uint8_t> b;
    if (!Fdc88::readFile(path, b)) { report(2, "can't read " + path); return false; }
    ++bootFiles; bootBytes += b.size();
    b.push_back(0);
    JSValue r = JS_Eval(ctx, reinterpret_cast<const char*>(b.data()), b.size() - 1, name.c_str(), JS_EVAL_TYPE_GLOBAL);
    const bool ok = !JS_IsException(r);
    if (!ok) checkException();
    JS_FreeValue(ctx, r);
    settle();
    return ok;
}

void CpuA::settle(int rounds) {
    JSContext* c;
    for (int i = 0; i < rounds * 1000; ++i) {
        const int r = JS_ExecutePendingJob(rt, &c);
        if (r == 0) break;
        if (r < 0) checkException();
    }
}

bool CpuA::boot() {
    if (!load(jsDir + "/host.js", "host.js")) return false;
    // the scripts in ui/index.html's order: model.js, (the backend: host.js), bridge.js, then its OS list (the packages
    // of ui/os/packages.json in order; stellate.js, the composer, among them and optional, as OPTIONAL there says)
    std::vector<uint8_t> html;
    Fdc88::readFile(uiDir + "/index.html", html);
    const std::string h(html.begin(), html.end());
    std::smatch m;
    std::vector<std::string> os;
    if (std::regex_search(h, m, std::regex("const OS = \\[([\\s\\S]*?)\\];"))) {
        const std::string list = m[1];
        const std::regex item("'([^']+)'");
        for (auto it = std::sregex_iterator(list.begin(), list.end(), item); it != std::sregex_iterator(); ++it) os.push_back((*it)[1]);
    }
    if (os.empty()) { report(2, "no OS list in ui/index.html"); return false; }
    bool ok = load(uiDir + "/model.js", "model.js") && load(uiDir + "/bridge.js", "bridge.js");
    for (const auto& f : os) {
        if (f == "stellate.js") { load(uiDir + "/" + f, f); continue; } // (optional, as in index.html)
        ok = load(uiDir + "/" + f, f) && ok;
        if (f == "os/toolkit/gfx.js") // DMAOS's palette into the VDP-88's palette registers
            eval("__s88.palette(S88G.PALETTE.map(h => parseInt(h[1] + h[3] + h[5], 16)))");
    }
    return ok;
}

double CpuA::callHost(const char* fn, int argc, void* argvp) {
    auto* argv = static_cast<JSValue*>(argvp);
    JSValue glob = JS_GetGlobalObject(ctx);
    JSValue host = JS_GetPropertyStr(ctx, glob, "__host");
    JSValue f = JS_GetPropertyStr(ctx, host, fn);
    double out = NAN;
    if (JS_IsFunction(ctx, f)) {
        JSValue r = JS_Call(ctx, f, host, argc, argv);
        if (JS_IsException(r)) checkException();
        else if (JS_IsNumber(r)) JS_ToFloat64(ctx, &out, r);
        JS_FreeValue(ctx, r);
    }
    for (int i = 0; i < argc; ++i) JS_FreeValue(ctx, argv[i]);
    JS_FreeValue(ctx, f);
    JS_FreeValue(ctx, host);
    JS_FreeValue(ctx, glob);
    settle();
    return out;
}

void CpuA::runUntil(Time t) {
    const double ms = toMs(t);
    if (statusDue) { statusDue = false; JSValue a[1] = { JS_NewStringLen(ctx, statusPage.data(), statusPage.size()) }; callHost("status", 1, a); }
    if (frameDue) {
        frameDue = false;
        const auto t0 = std::chrono::steady_clock::now();
        JSValue a[1] = { JS_NewFloat64(ctx, ms) };
        nextTimer = callHost("frame", 1, a);
        lastFrameMs = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
        worstFrameMs = std::max(worstFrameMs, lastFrameMs);
        ++framesDrawn;
    } else if (ms >= nextTimer) {
        JSValue a[1] = { JS_NewFloat64(ctx, ms) };
        nextTimer = callHost("tick", 1, a);
    }
    if (std::isnan(nextTimer)) nextTimer = 0;
    clock = t;
}

void CpuA::input(const InputEvent& e) {
    static const char* ptr[] = { "down", "up", "move", "leave" };
    switch (e.kind) {
    case InputEvent::PointerDown: case InputEvent::PointerUp: case InputEvent::PointerMove: case InputEvent::PointerLeave: {
        static const char* kind[] = { "mouse", "touch", "pen" };
        JSValue a[12] = { JS_NewString(ctx, ptr[e.kind]), JS_NewFloat64(ctx, e.x), JS_NewFloat64(ctx, e.y), JS_NewInt32(ctx, e.button), JS_NewInt32(ctx, e.buttons),
                          JS_NewInt32(ctx, e.mods), JS_NewInt32(ctx, e.pointerId), JS_NewString(ctx, kind[e.pointerType]), JS_NewFloat64(ctx, e.pressure),
                          JS_NewFloat64(ctx, e.tiltX), JS_NewFloat64(ctx, e.tiltY), JS_NewBool(ctx, e.primary) };
        callHost("pointer", 12, a);
        break;
    }
    case InputEvent::Wheel: {
        JSValue a[5] = { JS_NewFloat64(ctx, e.x), JS_NewFloat64(ctx, e.y), JS_NewFloat64(ctx, e.dx), JS_NewFloat64(ctx, e.dy), JS_NewInt32(ctx, e.mods) };
        callHost("wheel", 5, a);
        break;
    }
    case InputEvent::KeyDown: case InputEvent::KeyUp: {
        JSValue a[5] = { JS_NewString(ctx, e.kind == InputEvent::KeyDown ? "keydown" : "keyup"), JS_NewStringLen(ctx, e.key.data(), e.key.size()),
                         JS_NewStringLen(ctx, e.code.data(), e.code.size()), JS_NewInt32(ctx, e.mods), JS_NewBool(ctx, e.repeat) };
        callHost("key", 5, a);
        break;
    }
    case InputEvent::Text: { // typed text (an input method's: an accent, a dead key, kana)
        JSValue a[1] = { JS_NewStringLen(ctx, e.key.data(), e.key.size()) };
        callHost("text", 1, a);
        break;
    }
    case InputEvent::Midi: break; // the IO-88 sends MIDI to the sound chips directly
    }
    nextTimer = 0; // an event may have set a timer
}

bool CpuA::command(const std::string& id) {
    JSValue a[1] = { JS_NewStringLen(ctx, id.data(), id.size()) };
    nextTimer = 0;
    return callHost("command", 1, a) == 1;
}

void CpuA::openFloppy(const std::string& name, const std::vector<uint8_t>& bytes) {
    JSValue a[2] = { JS_NewStringLen(ctx, name.data(), name.size()), JS_NewArrayBufferCopy(ctx, bytes.data(), bytes.size()) };
    callHost("openFloppy", 2, a);
    nextTimer = 0;
}

void CpuA::openFiles(const std::vector<std::string>& names, const std::vector<std::vector<uint8_t>>& bytes) {
    JSValue a[2] = { JS_NewArray(ctx), JS_NewArray(ctx) };
    for (size_t i = 0; i < names.size() && i < bytes.size(); ++i) {
        JS_SetPropertyUint32(ctx, a[0], uint32_t(i), JS_NewStringLen(ctx, names[i].data(), names[i].size()));
        JS_SetPropertyUint32(ctx, a[1], uint32_t(i), JS_NewArrayBufferCopy(ctx, bytes[i].data(), bytes[i].size()));
    }
    callHost("openFiles", 2, a);
    nextTimer = 0;
}

void CpuA::dragOver(int n) {
    JSValue a[1] = { JS_NewInt32(ctx, n) };
    callHost("dragOver", 1, a);
}

void CpuA::dragEnd() { callHost("dragEnd", 0, nullptr); }

std::string CpuA::eval(const std::string& js, bool* okOut) {
    JSValue r = JS_Eval(ctx, js.c_str(), js.size(), "<script>", JS_EVAL_TYPE_GLOBAL);
    bool ok = !JS_IsException(r);
    std::string out;
    if (!ok) checkException();
    else if (JS_IsObject(r) && !JS_IsFunction(ctx, r)) {
        JSValue s = JS_JSONStringify(ctx, r, JS_UNDEFINED, JS_UNDEFINED);
        out = S(ctx, s);
        JS_FreeValue(ctx, s);
    } else if (!JS_IsUndefined(r)) out = S(ctx, r);
    JS_FreeValue(ctx, r);
    settle();
    nextTimer = 0;
    if (okOut) *okOut = ok;
    return out;
}

} // namespace s88m
