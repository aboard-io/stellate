// STELLATE 88.app: the machine (Stellate88.h) in an SDL3 window, or headless.
//
//   "STELLATE 88" [--lores [W [D]]] [floppy.png]     the app: the VDP-88 scaled by whole numbers, the engine on SDL3 audio
//   "STELLATE 88" --headless --script x.s88 [--shot out.png] [--wav out.wav] [--ui dir] [--lores [W [D]]] [--boot [full|short]]
//
// The window shows the framebuffer (HI-RES 1024 x 640, or LO-RES 320 x 200: DMAOS's view.lores switches the mode and
// the framebuffer follows) at the largest whole-number scale that fits (nearest-neighbour, letterboxed, retina-correct:
// scaled in the display's pixels, not its points); a change of mode keeps the window and rescales. Cmd+F (or
// Cmd+Ctrl+F) toggles fullscreen; Cmd+1/2/3 sizes the window to 1x, 2x, 3x pixels of the mode. The menu bar
// (MacHost.mm) runs DMAOS's own commands. --lores starts in LO-RES (view.lores {on: 1} once DMAOS is up); W, its grid's
// width in logical pixels (320, 360, 400 or 433; 320 if left out), D its dots a logical pixel (2, or 1 for the old
// look): the framebuffer is W D x 200 D.
//
// The start-up screen (spec 13.8, ui/os/hires/boot.js) shows in the window as the setting says; a headless run skips it
// unless --boot (then the script starts at the machine's first frame, the start-up screen up, in machine time).
//
// Headless, nothing is opened: the machine runs in machine time (as fast as it can, the same every time), the sound
// chips render exactly the samples that time covers, and a script drives it (see runScript below). Exit status 0
// if every expect held.
#include "Host.h"
#include "Stellate88.h"
#include <SDL3/SDL.h>
#include <SDL3/SDL_main.h>
#include "stb_image_write.h"
#include <atomic>
#include <chrono>
#include <thread>
#include <cmath>
#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <sstream>

using namespace s88m;
namespace fs = std::filesystem;

namespace {

Paths findPaths(const std::string& uiArg) { // every read-only file through host::resourcePath
    Paths p;
    p.ui = uiArg.empty() ? host::resourcePath("ui") : uiArg;
    p.js = host::resourcePath("js");
    p.store = host::supportFolder() + "/localStorage.json";
    return p;
}

// ---------------------------------------------------------------- keys: SDL3 to the DOM's KeyboardEvent.key and .code
std::string utf8(uint32_t cp) {
    std::string s;
    if (cp < 0x80) s += char(cp);
    else if (cp < 0x800) { s += char(0xC0 | (cp >> 6)); s += char(0x80 | (cp & 0x3F)); }
    else { s += char(0xE0 | (cp >> 12)); s += char(0x80 | ((cp >> 6) & 0x3F)); s += char(0x80 | (cp & 0x3F)); }
    return s;
}

std::string domKey(SDL_Scancode sc, SDL_Keycode k, SDL_Keymod mod) {
    switch (k) {
    case SDLK_RETURN: case SDLK_KP_ENTER: return "Enter";
    case SDLK_ESCAPE: return "Escape";
    case SDLK_BACKSPACE: return "Backspace";
    case SDLK_TAB: return "Tab";
    case SDLK_DELETE: return "Delete";
    case SDLK_LEFT: return "ArrowLeft";
    case SDLK_RIGHT: return "ArrowRight";
    case SDLK_UP: return "ArrowUp";
    case SDLK_DOWN: return "ArrowDown";
    case SDLK_HOME: return "Home";
    case SDLK_END: return "End";
    case SDLK_PAGEUP: return "PageUp";
    case SDLK_PAGEDOWN: return "PageDown";
    case SDLK_LSHIFT: case SDLK_RSHIFT: return "Shift";
    case SDLK_LCTRL: case SDLK_RCTRL: return "Control";
    case SDLK_LALT: case SDLK_RALT: return "Alt";
    case SDLK_LGUI: case SDLK_RGUI: return "Meta";
    case SDLK_CAPSLOCK: return "CapsLock";
    default: break;
    }
    if (k >= SDLK_F1 && k <= SDLK_F12) return "F" + std::to_string(k - SDLK_F1 + 1);
    // a printable key: the character it types with shift (and caps lock) applied, as a browser's key
    const SDL_Keycode typed = SDL_GetKeyFromScancode(sc, SDL_Keymod(mod & (SDL_KMOD_SHIFT | SDL_KMOD_CAPS)), true);
    if (typed >= 0x20 && typed < 0x10000 && !(typed & SDLK_SCANCODE_MASK)) return utf8(uint32_t(typed));
    const char* n = SDL_GetKeyName(k);
    return n ? n : "";
}

std::string domCode(SDL_Scancode sc) {
    if (sc >= SDL_SCANCODE_A && sc <= SDL_SCANCODE_Z) return std::string("Key") + char('A' + (sc - SDL_SCANCODE_A));
    if (sc >= SDL_SCANCODE_1 && sc <= SDL_SCANCODE_9) return std::string("Digit") + char('1' + (sc - SDL_SCANCODE_1));
    if (sc == SDL_SCANCODE_0) return "Digit0";
    if (sc == SDL_SCANCODE_SPACE) return "Space";
    const char* n = SDL_GetScancodeName(sc);
    return n ? n : "";
}

int mods(SDL_Keymod m) {
    return ((m & SDL_KMOD_SHIFT) ? M_SHIFT : 0) | ((m & SDL_KMOD_ALT) ? M_ALT : 0) | ((m & SDL_KMOD_CTRL) ? M_CTRL : 0) | ((m & SDL_KMOD_GUI) ? M_META : 0);
}

// a key name in a script ("space", "cmd+z", "a", "esc", "shift+left") to a DOM key and modifiers
void scriptKey(const std::string& spec, std::string& key, int& m) {
    m = 0;
    std::string s = spec;
    for (;;) {
        const size_t p = s.find('+');
        if (p == std::string::npos || p == 0 || p + 1 >= s.size()) break;
        const std::string mod = s.substr(0, p);
        if (mod == "cmd" || mod == "meta") m |= M_META;
        else if (mod == "ctrl") m |= M_CTRL;
        else if (mod == "shift") m |= M_SHIFT;
        else if (mod == "alt") m |= M_ALT;
        else break;
        s = s.substr(p + 1);
    }
    static const std::pair<const char*, const char*> names[] = { { "space", " " }, { "enter", "Enter" }, { "esc", "Escape" }, { "escape", "Escape" },
        { "tab", "Tab" }, { "backspace", "Backspace" }, { "delete", "Delete" }, { "left", "ArrowLeft" }, { "right", "ArrowRight" }, { "up", "ArrowUp" }, { "down", "ArrowDown" } };
    key = s;
    for (const auto& n : names) if (s == n.first) key = n.second;
}

// ---------------------------------------------------------------- headless: the script
// One command a line ('#' starts a comment):
//   wait MS                 run the machine MS milliseconds of machine time
//   move X Y | down X Y | up X Y | click X Y | drag X0 Y0 X1 Y1      the pointer, in logical pixels
//   tap X Y | pen X Y       a finger or a pencil on glass (touch and pen pointer events)
//   wheel X Y DY            scroll
//   key NAME                a key down and up (space, enter, esc, left, a, cmd+z ...)    type TEXT   types each character
//   text TEXT               text from the input method (UTF-8: é, kana), as the window's SDL text input sends it
//   js CODE                 JavaScript in DMAOS (the result is printed)
//   spl LINE                a line of SPL (53): a command by its id with its arguments (track.select t=2), a SAY ...
//   expect COND             an SPL condition holds (song.name == "RIVER", len(song.tracks) > 4)
//   load SONG               a song of ui/songs (river.json), as the FILES page opens one
//   page KEY                go to a page (arrange, notes, sound, table, mod, sample, voice, mix, perform, band, chords, files)
//   menu ID                 a menu bar item (file.save, edit.undo, file.export ...)
//   open PATH               a floppy PNG, as from the Finder      open-last-export   the one the last export wrote
//   drop PATH...            files dropped on the window together (paths without spaces; @last-export: the floppy the
//                           last export wrote): the first song opens
//   drag-files N            N files held over the window (DROP TO LOAD), not yet dropped
//   shot PATH [K]           the framebuffer at its size (the mode's) as a PNG; K: each pixel K x K (nearest)
//   perf LABEL              how long DMAOS takes to draw a frame (the last, the worst since the last perf)
//   reset-sound             forget the sound so far (the next expect-sound measures from here)
//   expect-screen N         at least N different colours on the screen
//   expect-sound RMS        the sound since the last reset-sound at least this loud (RMS, 0..1)
//   expect-js EXPR          EXPR is true in DMAOS
//   expect-no-errors        DMAOS has reported no errors
//   expect-size W H         the framebuffer is W x H (the video mode: 1024 640 HI-RES, 320 200 LO-RES)
struct Runner {
    Stellate88& m;
    Time t = 0;
    int fails = 0;
    void run(Time ms) {
        const Time end = t + ms * kMs;
        while (t < end) { t = std::min(end, t + Vdp88::kFrame); m.runUntil(t); }
    }
    // a script's pointer is in logical pixels; the framebuffer has the mode's dots a logical pixel (LO-RES: 2)
    void send(InputEvent e) { const float d = std::max(1.0f, float(std::atof(m.cpuA->eval("String(window.S88G ? S88G.D : 1)").c_str()))); e.x *= d; e.y *= d; m.io.post(e); }
    void post(InputEvent::Kind k, float x, float y, int buttons = 0, float dy = 0, int md = 0) {
        InputEvent e;
        e.kind = k; e.t = t; e.x = x; e.y = y; e.buttons = buttons; e.dy = dy; e.mods = md;
        send(e);
    }
    void key(const std::string& spec) {
        InputEvent e;
        scriptKey(spec, e.key, e.mods);
        e.code = e.key.size() == 1 && std::isalpha(static_cast<unsigned char>(e.key[0])) ? std::string("Key") + char(std::toupper(e.key[0])) : e.key;
        e.t = t; e.kind = InputEvent::KeyDown; send(e);
        run(20);
        e.t = t; e.kind = InputEvent::KeyUp; send(e);
        run(20);
    }
    void fail(const std::string& why) { ++fails; std::fprintf(stderr, "FAIL %s\n", why.c_str()); }
    // a string as a quoted literal (JS's and SPL's: backslashes and quotes escaped, a newline as \n); q: with the quotes
    static std::string quoted(const std::string& s, bool q = true) {
        std::string o = q ? "\"" : "";
        for (char c : s) { if (c == '\\' || c == '"') { o += '\\'; o += c; } else if (c == '\n') o += "\\n"; else o += c; }
        return q ? o + "\"" : o;
    }
    // SPL (docs/STELLATE88.md 53): the machine's commands as the page runs them, each one's checks and all (S88Spl.run with
    // the app's host); what it SAYs printed, a line that fails a FAIL. Waits for it, 10 seconds at most
    void spl(const std::string& src, const std::string& what) {
        m.cpuA->eval("window.__splR = null; S88Spl.run(" + quoted(src) + ", S88App.splHost).then(r => { window.__splR = r; }, e => { window.__splR = { ok: false, error: String(e), line: 0, out: [] }; })");
        for (int i = 0; i < 600 && m.cpuA->eval("String(!!window.__splR)") != "true"; ++i) run(17);
        const std::string out = m.cpuA->eval("window.__splR ? window.__splR.out.join('\\n') : ''");
        if (!out.empty()) std::printf("spl> %s\n", out.c_str());
        const std::string err = m.cpuA->eval("!window.__splR ? 'it did not finish' : window.__splR.ok ? '' : 'line ' + window.__splR.line + ': ' + window.__splR.error");
        if (!err.empty()) fail(what + ": " + err);
        run(17);
    }
    bool line(const std::string& raw) {
        std::string l = raw.substr(0, raw.find('#') == 0 ? 0 : raw.size());
        while (!l.empty() && (l.back() == '\r' || l.back() == ' ')) l.pop_back();
        if (l.empty()) return true;
        std::istringstream in(l);
        std::string op;
        in >> op;
        std::string rest;
        std::getline(in >> std::ws, rest);
        std::istringstream a(rest);
        float x = 0, y = 0, x1 = 0, y1 = 0;
        if (op == "wait") { double ms = 0; a >> ms; run(Time(ms)); }
        else if (op == "move") { a >> x >> y; post(InputEvent::PointerMove, x, y); run(17); }
        else if (op == "down") { a >> x >> y; post(InputEvent::PointerMove, x, y); post(InputEvent::PointerDown, x, y, 1); run(17); }
        else if (op == "up") { a >> x >> y; post(InputEvent::PointerUp, x, y); run(17); }
        else if (op == "click") { a >> x >> y; post(InputEvent::PointerMove, x, y); run(17); post(InputEvent::PointerDown, x, y, 1); run(17); post(InputEvent::PointerUp, x, y); run(50); }
        else if (op == "tap" || op == "pen") { // a finger (or a pencil) on glass: down, up, no hover before it
            a >> x >> y;
            InputEvent e;
            e.pointerType = op == "tap" ? InputEvent::Touch : InputEvent::Pen; e.pointerId = op == "tap" ? 2 : 1000; e.x = x; e.y = y; e.buttons = 1; e.pressure = 0.6f;
            e.t = t; e.kind = InputEvent::PointerDown; send(e); run(17);
            e.t = t; e.kind = InputEvent::PointerUp; e.buttons = 0; e.pressure = 0; send(e); run(50);
        }
        else if (op == "swipe") { // a finger dragged on glass: down, eight moves, up (touch events, no hover)
            a >> x >> y >> x1 >> y1;
            InputEvent e;
            e.pointerType = InputEvent::Touch; e.pointerId = 2; e.x = x; e.y = y; e.buttons = 1; e.pressure = 0.6f;
            e.t = t; e.kind = InputEvent::PointerDown; send(e); run(17);
            for (int i = 1; i <= 8; ++i) { e.t = t; e.kind = InputEvent::PointerMove; e.x = x + (x1 - x) * i / 8; e.y = y + (y1 - y) * i / 8; send(e); run(17); }
            e.t = t; e.kind = InputEvent::PointerUp; e.buttons = 0; e.pressure = 0; send(e); run(50);
        }
        else if (op == "drag") {
            a >> x >> y >> x1 >> y1;
            post(InputEvent::PointerMove, x, y); run(17); post(InputEvent::PointerDown, x, y, 1); run(17);
            for (int i = 1; i <= 8; ++i) { post(InputEvent::PointerMove, x + (x1 - x) * i / 8, y + (y1 - y) * i / 8, 1); run(17); }
            post(InputEvent::PointerUp, x1, y1); run(50);
        }
        else if (op == "wheel") { float dy = 0; a >> x >> y >> dy; post(InputEvent::Wheel, x, y, 0, dy); run(17); }
        else if (op == "key") key(rest);
        else if (op == "type") { for (char ch : rest) key(ch == ' ' ? "space" : std::string(1, ch)); }
        else if (op == "text") { InputEvent e; e.kind = InputEvent::Text; e.key = rest; e.t = t; m.io.post(e); run(20); } // an input method's text (UTF-8)
        else if (op == "spl" || op == "expect") spl(op == "spl" ? rest : "if not (" + rest + ")\nfail \"expect " + quoted(rest, false) + "\"\nend", op + " " + rest);
        else if (op == "js") { bool ok; const std::string r = m.cpuA->eval(rest, &ok); std::printf("js> %s\n", r.c_str()); if (!ok) fail("js: " + rest); run(17); }
        else if (op == "load") { m.cpuA->eval("S88L.fetchJSON('songs/" + rest + "').then(j => { if (j) S88V.setSong(j); else console.error('no song " + rest + "'); })"); run(100); }
        else if (op == "page") { m.cpuA->eval("S88V.go('" + rest + "')"); run(50); }
        else if (op == "menu") { m.cpuA->command(rest); run(50); }
        else if (op == "open") { if (!m.openFloppy(rest)) fail("open " + rest); run(300); }
        else if (op == "drop") {
            std::vector<std::string> paths;
            for (std::string p; a >> p;) paths.push_back(p == "@last-export" ? m.fdc.lastExport : p);
            if (m.openFiles(paths) != int(paths.size())) fail("drop " + rest);
            run(300);
        }
        else if (op == "drag-files") { int n = 1; a >> n; m.cpuA->dragOver(n); run(17); }
        else if (op == "open-last-export") { if (m.fdc.lastExport.empty() || !m.openFloppy(m.fdc.lastExport)) fail("no export to open"); run(300); }
        else if (op == "shot") {
            std::string path = rest;
            int k = 1;
            const size_t sp = rest.find_last_of(' ');
            if (sp != std::string::npos && sp + 1 < rest.size() && rest.find_first_not_of("0123456789", sp + 1) == std::string::npos) {
                k = std::atoi(rest.c_str() + sp + 1); path = rest.substr(0, sp);
                while (!path.empty() && path.back() == ' ') path.pop_back();
            }
            if (k < 1 || !m.vdp.savePng(path, k)) fail("shot " + rest);
            else std::printf("shot %s (%dx%d x%d)\n", path.c_str(), m.vdp.width(), m.vdp.height(), k);
        }
        else if (op == "perf") { std::printf("perf %s: last frame %.1f ms, worst %.1f ms\n", rest.c_str(), m.cpuA->lastFrameMs, m.cpuA->worstFrameMs); m.cpuA->worstFrameMs = 0; }
        else if (op == "reset-sound") m.snd.resetStats();
        else if (op == "expect-screen") {
            int n = 0; a >> n;
            const int have = m.vdp.distinctColours();
            std::printf("screen: %d colours\n", have);
            if (have < n) fail("expect-screen: " + std::to_string(have) + " colours < " + std::to_string(n));
        }
        else if (op == "expect-sound") {
            double want = 0; a >> want;
            std::printf("sound: rms %.4f peak %.4f over %.2f s\n", m.snd.rms(), m.snd.peak, double(m.snd.frames) / Snd88::kRate);
            if (!(m.snd.rms() >= want)) fail("expect-sound: rms " + std::to_string(m.snd.rms()) + " < " + std::to_string(want));
        }
        else if (op == "expect-js") { const std::string r = m.cpuA->eval("!!(" + rest + ")"); if (r != "true") fail("expect-js " + rest); }
        else if (op == "expect-size") {
            int w = 0, h = 0; a >> w >> h;
            if (m.vdp.width() != w || m.vdp.height() != h)
                fail("expect-size: the framebuffer is " + std::to_string(m.vdp.width()) + "x" + std::to_string(m.vdp.height()) + ", not " + std::to_string(w) + "x" + std::to_string(h));
        }
        else if (op == "expect-no-errors") { if (m.cpuA->errorCount) fail("DMAOS reported " + std::to_string(m.cpuA->errorCount) + " errors: " + m.cpuA->log.front()); }
        else { fail("unknown script command: " + op); return false; }
        return true;
    }
};

std::string kLoresOn = "S88C.exec('view.lores', { on: 1 })";
// --lores W D: LO-RES's grid (lo-frame.js LO.grid), then on
std::string loresOn(int w, int d) { return "S88V.lo.grid = { w: " + std::to_string(w) + ", d: " + std::to_string(d) + " }; " + kLoresOn; }

int headless(Stellate88& m, const std::string& script, const std::string& shot, const std::string& wav, bool lores, bool boot) {
    Runner r { m };
    if (!wav.empty()) m.snd.recordWav(wav);
    const auto t0 = std::chrono::steady_clock::now();
    r.run(boot ? 17 : 1000); // DMAOS boots: the library, the song, the first frames (--boot: one frame, the script watches it)
    if (lores) r.line(std::string("js ") + kLoresOn);
    if (!script.empty()) {
        std::ifstream f(script);
        if (!f) { std::fprintf(stderr, "can't read %s\n", script.c_str()); return 2; }
        std::string l;
        while (std::getline(f, l)) r.line(l);
    }
    if (!shot.empty()) r.line("shot " + shot);
    m.snd.finishWav();
    const double secs = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    std::printf("machine time %.2f s in %.2f s; %llu frames drawn, worst %.1f ms, last %.1f ms; DMAOS errors %d\n", toMs(r.t) / 1000, secs,
                (unsigned long long)m.cpuA->framesDrawn, m.cpuA->worstFrameMs, m.cpuA->lastFrameMs, m.cpuA->errorCount);
    std::printf("%s\n", r.fails ? "FAILED" : "ok");
    return r.fails ? 1 : 0;
}

// ---------------------------------------------------------------- the window
struct App {
    Stellate88& m;
    SDL_Window* win = nullptr;
    SDL_Renderer* ren = nullptr;
    SDL_Texture* tex = nullptr;
    SDL_FRect dst { 0, 0, 1024, 640 };
    int fw = Vdp88::W, fh = Vdp88::H; // the framebuffer's size (the video mode's) the texture has
    std::vector<uint32_t> rgba = std::vector<uint32_t>(size_t(Vdp88::W * Vdp88::H)); // the largest mode's
    std::vector<std::string> dropped; // files dropped (or opened from the Finder) since the last frame: opened together
    bool ready = false, quit = false, lores = false;
    int buttons = 0;
    SDL_FingerID primaryFinger = 0;
    bool penDown = false;
    float penPressure = 0.5f;
    std::string shot;      // --shot in a window: after 5 s, the framebuffer and what the window shows, then quit
    uint64_t presented = 0;

    void layout() {
        int w = 0, h = 0;
        SDL_GetCurrentRenderOutputSize(ren, &w, &h);
        float k = float(std::min(w / fw, h / fh));
        if (k < 1) k = std::min(float(w) / fw, float(h) / fh); // smaller than 1x: fit, still nearest
        dst.w = fw * k; dst.h = fh * k;
        dst.x = std::floor((float(w) - dst.w) / 2); dst.y = std::floor((float(h) - dst.h) / 2);
    }
    // a window point to a logical pixel of the screen
    bool toScreen(float wx, float wy, float& x, float& y) {
        float rx = wx, ry = wy;
        SDL_RenderCoordinatesFromWindow(ren, wx, wy, &rx, &ry);
        x = (rx - dst.x) * fw / dst.w;
        y = (ry - dst.y) * fh / dst.h;
        return x >= 0 && y >= 0 && x < fw && y < fh;
    }
    void scale(int k) {
        if (SDL_GetWindowFlags(win) & SDL_WINDOW_FULLSCREEN) SDL_SetWindowFullscreen(win, false);
        const float d = SDL_GetWindowPixelDensity(win);
        SDL_SetWindowSize(win, int(std::lround(fw * k / (d > 0 ? d : 1))), int(std::lround(fh * k / (d > 0 ? d : 1))));
    }
    // the video mode changed (DMAOS's view.lores): a texture of the new size, the same window, the scale recomputed
    void followMode() {
        if (m.vdp.width() == fw && m.vdp.height() == fh && tex) return;
        fw = m.vdp.width(); fh = m.vdp.height();
        if (tex) SDL_DestroyTexture(tex);
        tex = SDL_CreateTexture(ren, SDL_PIXELFORMAT_RGBA32, SDL_TEXTUREACCESS_STREAMING, fw, fh);
        SDL_SetTextureScaleMode(tex, SDL_SCALEMODE_NEAREST);
        layout();
    }
    void menu(const std::string& id) {
        if (id == "view.fullscreen") { SDL_SetWindowFullscreen(win, !(SDL_GetWindowFlags(win) & SDL_WINDOW_FULLSCREEN)); return; }
        if (id.rfind("view.scale", 0) == 0) { scale(std::atoi(id.c_str() + 10)); return; }
        if (id == "file.openFloppy") {
            std::string path;
            if (host::openDialog("Open Floppy", host::userFolder("Songs"), { "png", "json" }, path)) open(path);
            return;
        }
        m.cpuA->command(id);
    }
    // a file from the Finder, the Open menu or a drop: gathered, and opened together once DMAOS is up (a drop of several
    // files is a DROP_FILE each, in one burst of events; the Finder opening several, one openFile each)
    void open(const std::string& path) { dropped.push_back(path); }
    void openDropped() {
        if (!ready || dropped.empty()) return;
        m.openFiles(dropped);
        dropped.clear();
    }
    void post(InputEvent e) { e.t = m.now(); m.io.post(e); }

    void event(const SDL_Event& ev) {
        InputEvent e;
        switch (ev.type) {
        case SDL_EVENT_QUIT: quit = true; break;
        // files dragged over the window (SDL says where they are as they move; macOS keeps saying so while they are
        // held): DROP TO LOAD; dropped, each file a DROP_FILE, then DROP_COMPLETE. The Finder's double-click and a
        // floppy dragged onto the Dock icon come as DROP_FILEs too (SDL's application:openFile:, the document type
        // in Info.plist), before the window has a song if the app was not running
        case SDL_EVENT_DROP_BEGIN: case SDL_EVENT_DROP_POSITION: if (ready) m.cpuA->dragOver(0); break;
        case SDL_EVENT_DROP_FILE: if (ev.drop.data) open(ev.drop.data); break;
        case SDL_EVENT_DROP_COMPLETE: if (ready) m.cpuA->dragEnd(); openDropped(); break;
        // a finger on glass or a pen (an iPad's, a tablet's): pointer events of their own kind; the mouse events SDL
        // makes up from them are dropped below. A trackpad's fingers are not touches (it moves the mouse).
        case SDL_EVENT_FINGER_DOWN: case SDL_EVENT_FINGER_UP: case SDL_EVENT_FINGER_MOTION: {
            if (SDL_GetTouchDeviceType(ev.tfinger.touchID) != SDL_TOUCH_DEVICE_DIRECT) break;
            int ww = 0, wh = 0;
            SDL_GetWindowSize(win, &ww, &wh);
            toScreen(ev.tfinger.x * float(ww), ev.tfinger.y * float(wh), e.x, e.y);
            e.pointerType = InputEvent::Touch;
            e.pointerId = 2 + int(ev.tfinger.fingerID & 0xFFFF);
            if (ev.type == SDL_EVENT_FINGER_DOWN && primaryFinger == 0) primaryFinger = ev.tfinger.fingerID;
            e.primary = ev.tfinger.fingerID == primaryFinger;
            e.pressure = ev.type == SDL_EVENT_FINGER_UP ? 0.f : ev.tfinger.pressure;
            e.kind = ev.type == SDL_EVENT_FINGER_DOWN ? InputEvent::PointerDown : ev.type == SDL_EVENT_FINGER_UP ? InputEvent::PointerUp : InputEvent::PointerMove;
            e.buttons = ev.type == SDL_EVENT_FINGER_UP ? 0 : 1;
            if (ev.type == SDL_EVENT_FINGER_UP && e.primary) primaryFinger = 0;
            post(e);
            break;
        }
        case SDL_EVENT_PEN_DOWN: case SDL_EVENT_PEN_UP: case SDL_EVENT_PEN_MOTION: {
            float px = 0, py = 0;
            if (ev.type == SDL_EVENT_PEN_MOTION) { px = ev.pmotion.x; py = ev.pmotion.y; } else { px = ev.ptouch.x; py = ev.ptouch.y; }
            toScreen(px, py, e.x, e.y);
            e.pointerType = InputEvent::Pen;
            e.pointerId = 1000 + int(ev.ptouch.which & 0xFFFF);
            if (ev.type == SDL_EVENT_PEN_DOWN) penDown = true;
            if (ev.type == SDL_EVENT_PEN_UP) penDown = false;
            e.pressure = penDown ? penPressure : 0.f;
            e.kind = ev.type == SDL_EVENT_PEN_DOWN ? InputEvent::PointerDown : ev.type == SDL_EVENT_PEN_UP ? InputEvent::PointerUp : InputEvent::PointerMove;
            e.buttons = penDown ? 1 : 0;
            post(e);
            break;
        }
        case SDL_EVENT_PEN_AXIS:
            if (ev.paxis.axis == SDL_PEN_AXIS_PRESSURE) penPressure = ev.paxis.value;
            break;
        case SDL_EVENT_MOUSE_MOTION: {
            if (ev.motion.which == SDL_TOUCH_MOUSEID || ev.motion.which == SDL_PEN_MOUSEID) break;
            const bool in = toScreen(ev.motion.x, ev.motion.y, e.x, e.y);
            if (in) SDL_HideCursor(); else SDL_ShowCursor();
            e.kind = InputEvent::PointerMove; e.buttons = buttons; e.mods = mods(SDL_GetModState());
            post(e);
            break;
        }
        case SDL_EVENT_MOUSE_BUTTON_DOWN: case SDL_EVENT_MOUSE_BUTTON_UP: {
            if (ev.button.which == SDL_TOUCH_MOUSEID || ev.button.which == SDL_PEN_MOUSEID) break;
            const bool down = ev.type == SDL_EVENT_MOUSE_BUTTON_DOWN;
            const int b = ev.button.button == SDL_BUTTON_LEFT ? 0 : ev.button.button == SDL_BUTTON_RIGHT ? 2 : 1;
            buttons = down ? (buttons | (1 << b)) : (buttons & ~(1 << b));
            toScreen(ev.button.x, ev.button.y, e.x, e.y);
            e.kind = down ? InputEvent::PointerDown : InputEvent::PointerUp; e.button = b; e.buttons = buttons; e.mods = mods(SDL_GetModState());
            e.pressure = buttons ? 0.5f : 0.f;
            if (down) SDL_CaptureMouse(true); else if (!buttons) SDL_CaptureMouse(false);
            post(e);
            break;
        }
        case SDL_EVENT_MOUSE_WHEEL: {
            float mx, my;
            SDL_GetMouseState(&mx, &my);
            toScreen(mx, my, e.x, e.y);
            // DOM wheel deltas are pixels, down positive; SDL's are lines, up positive (fractions on a trackpad)
            const float k = ev.wheel.direction == SDL_MOUSEWHEEL_FLIPPED ? -1.f : 1.f;
            e.kind = InputEvent::Wheel; e.dx = ev.wheel.x * 16 * k; e.dy = -ev.wheel.y * 16 * k; e.mods = mods(SDL_GetModState());
            post(e);
            break;
        }
        case SDL_EVENT_WINDOW_MOUSE_LEAVE: e.kind = InputEvent::PointerLeave; SDL_ShowCursor(); post(e); break;
        case SDL_EVENT_KEY_DOWN: case SDL_EVENT_KEY_UP: {
            e.kind = ev.type == SDL_EVENT_KEY_DOWN ? InputEvent::KeyDown : InputEvent::KeyUp;
            e.key = domKey(ev.key.scancode, ev.key.key, ev.key.mod);
            e.code = domCode(ev.key.scancode);
            e.mods = mods(ev.key.mod);
            e.repeat = ev.key.repeat;
            if (e.key.empty()) break;
            post(e);
            break;
        }
        // text typed while a text field is open (SDL's text input, on only then): what the input method made of the
        // keys (an accent from option-E then E, kana); the keys that typed it are dropped by host.js
        case SDL_EVENT_TEXT_INPUT:
            if (!ev.text.text || !*ev.text.text) break;
            e.kind = InputEvent::Text; e.key = ev.text.text;
            post(e);
            break;
        case SDL_EVENT_WINDOW_PIXEL_SIZE_CHANGED: case SDL_EVENT_WINDOW_RESIZED: layout(); break;
        default: break;
        }
    }

    int run(const std::vector<std::string>& files) {
        SDL_SetHint(SDL_HINT_MAC_SCROLL_MOMENTUM, "1");
        SDL_SetAppMetadata("STELLATE 88", "1.0", "com.emuvst.stellate88");
        if (!SDL_Init(SDL_INIT_VIDEO | SDL_INIT_AUDIO)) { std::fprintf(stderr, "SDL: %s\n", SDL_GetError()); return 1; }
        // the window: the largest whole-number scale of the screen that fits the display, in its pixels
        float d = 2;
        int k = 2;
        SDL_Rect usable { 0, 0, 1440, 900 };
        if (SDL_DisplayID disp = SDL_GetPrimaryDisplay()) {
            SDL_GetDisplayUsableBounds(disp, &usable);
            d = SDL_GetDisplayContentScale(disp);
            if (d <= 0) d = 1;
            k = std::max(1, std::min(int(usable.w * d) / Vdp88::W, int((usable.h - 60) * d) / Vdp88::H));
        }
        win = SDL_CreateWindow("STELLATE 88", int(std::lround(Vdp88::W * k / d)), int(std::lround(Vdp88::H * k / d)), SDL_WINDOW_RESIZABLE | SDL_WINDOW_HIGH_PIXEL_DENSITY);
        if (!win) { std::fprintf(stderr, "SDL: %s\n", SDL_GetError()); return 1; }
        SDL_SetWindowMinimumSize(win, 320, 200); // LO-RES at 1x (in points)
        ren = SDL_CreateRenderer(win, nullptr);
        if (!ren) { std::fprintf(stderr, "SDL: %s\n", SDL_GetError()); return 1; }
        SDL_SetRenderVSync(ren, 1);
        followMode();
        host::installMenu([this](const std::string& id) { menu(id); });
        // the keyboard and the clipboard: SDL's clipboard; its text input on while a DMAOS text field is open
        m.cpuA->clipboardSet = [](const std::string& s) { SDL_SetClipboardText(s.c_str()); };
        m.cpuA->clipboardGet = [this]() {
            std::string s = m.cpuA->clip;
            if (SDL_HasClipboardText()) if (char* t = SDL_GetClipboardText()) { s = t; SDL_free(t); }
            return s;
        };
        m.cpuA->textInput = [this](bool on) { return on ? SDL_StartTextInput(win) : (SDL_StopTextInput(win), false); };
        host::startMidi([this](uint8_t s, uint8_t a, uint8_t b) { m.io.midiIn(s, a, b); });
        // MIDI out (spec 60): the IO-88's messages to their destinations, a millisecond at a time, each stamped with
        // the time its frame is heard (the host schedules it)
        std::atomic<bool> outRun { true };
        std::thread midiOut([this, &outRun] {
            while (outRun.load(std::memory_order_relaxed)) {
                m.io.out.drain([](const std::string& d, const uint8_t* b, int n, int64_t ns) { host::midiSend(d, b, n, ns); });
                std::this_thread::sleep_for(std::chrono::milliseconds(1));
            }
        });
        m.audioOpened(m.snd.openLive()); // (a line of the start-up screen's)
        for (const auto& f : files) open(f);

        // machine time follows the wall clock; after a stall (a dialog) it skips ahead rather than racing to catch up
        auto t0 = std::chrono::steady_clock::now();
        Time base = 0;
        Uint64 lastPresent = 0;
        while (!quit) {
            SDL_Event ev;
            while (SDL_PollEvent(&ev)) event(ev);
            openDropped();
            Time wall = base + Time(std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() * kSecond);
            if (wall - m.now() > 100 * kMs) { base -= wall - m.now() - 20 * kMs; wall = m.now() + 20 * kMs; }
            m.runUntil(wall);
            if (!ready && m.now() > 500 * kMs && m.cpuA->eval("!!(window.STELLATE88_UI && window.S88 && S88.song && S88.libraryLoaded)") == "true") {
                ready = true;
                if (lores) m.cpuA->eval(kLoresOn);
                openDropped(); // (files the Finder opened the app with)
            }
            followMode();
            m.vdp.toRGBA(rgba.data());
            SDL_UpdateTexture(tex, nullptr, rgba.data(), fw * 4);
            SDL_SetRenderDrawColor(ren, 0, 0, 0, 255);
            SDL_RenderClear(ren);
            SDL_RenderTexture(ren, tex, nullptr, &dst);
            if (!shot.empty() && m.now() > 5 * kSecond) {
                m.vdp.savePng(shot);
                if (SDL_Surface* got = SDL_RenderReadPixels(ren, nullptr)) {
                    SDL_Surface* rgba32 = SDL_ConvertSurface(got, SDL_PIXELFORMAT_RGBA32);
                    if (rgba32) { stbi_write_png((shot + ".window.png").c_str(), rgba32->w, rgba32->h, 4, rgba32->pixels, rgba32->pitch); SDL_DestroySurface(rgba32); }
                    SDL_DestroySurface(got);
                }
                int pw = 0, ph = 0;
                SDL_GetCurrentRenderOutputSize(ren, &pw, &ph);
                std::printf("window %dx%d px (density %.1f), screen at %.0fx%.0f+%.0f+%.0f; %llu presents in %.1f s; DMAOS %llu frames, worst %.1f ms; audio %s\n", pw, ph,
                            SDL_GetWindowPixelDensity(win), dst.w, dst.h, dst.x, dst.y, (unsigned long long)presented, toMs(m.now()) / 1000,
                            (unsigned long long)m.cpuA->framesDrawn, m.cpuA->worstFrameMs, m.snd.live() ? "live" : "none");
                quit = true;
            }
            SDL_RenderPresent(ren); // waits for the display's vsync
            ++presented;
            // a hidden or occluded window gets no vsync: never spin faster than 120 Hz
            const Uint64 nowNs = SDL_GetTicksNS();
            if (nowNs - lastPresent < 8333333) SDL_DelayNS(8333333 - (nowNs - lastPresent));
            lastPresent = SDL_GetTicksNS();
        }
        m.snd.closeLive();
        outRun = false;
        midiOut.join();
        SDL_Quit();
        return 0;
    }
};

} // namespace

int main(int argc, char** argv) {
    bool isHeadless = false, lores = false, boot = false;
    int loW = 320, loD = 2;
    std::string bootMode;
    std::string script, shot, wav, ui;
    std::vector<std::string> files;
    for (int i = 1; i < argc; ++i) {
        const std::string a = argv[i];
        auto next = [&] { return i + 1 < argc ? std::string(argv[++i]) : std::string(); };
        if (a == "--headless") isHeadless = true;
        else if (a == "--script") script = next();
        else if (a == "--shot") shot = next();
        else if (a == "--wav") wav = next();
        else if (a == "--ui") ui = next();
        else if (a == "--lores") { lores = true; // (then maybe its width and its density)
            auto num = [&] { return i + 1 < argc && std::isdigit(static_cast<unsigned char>(argv[i + 1][0])) ? std::atoi(argv[++i]) : 0; };
            if (const int w = num()) { loW = w; if (const int d = num()) loD = d; } }
        else if (a == "--boot") { boot = true; bootMode = (i + 1 < argc && (std::string(argv[i + 1]) == "full" || std::string(argv[i + 1]) == "short")) ? next() : "full"; }
        else if (a.rfind("-psn_", 0) == 0) {} // old Finder launches
        else if (a.size() > 4 && a[0] != '-') files.push_back(a);
    }
    Stellate88 m(findPaths(ui), isHeadless);
    m.cpuA->verbose = std::getenv("S88_VERBOSE") != nullptr || !isHeadless;
    m.cpuA->bootMode = isHeadless ? (boot ? bootMode : "off") : bootMode; // (the window: the setting, unless --boot names one)
    if (!m.powerOn()) std::fprintf(stderr, "STELLATE 88: DMAOS did not boot cleanly (see above)\n");
    kLoresOn = loresOn(loW, loD);
    if (isHeadless) return headless(m, script, shot, wav, lores, boot);
    App app { m };
    app.shot = shot;
    app.lores = lores;
    return app.run(files);
}
