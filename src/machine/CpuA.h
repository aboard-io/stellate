// CPU A, "the DMAOS processor" (spec 13.1): in stage 1, DMAOS's JavaScript (ui/, unmodified) in QuickJS-ng, with
// src/machine/js/host.js giving it the little of a browser it uses. Its "bus" is the natives on __s88: the VDP-88's
// blitter, the command port (SEQ-88), the files of ui/ and localStorage (FDC-88's host side). Its interrupts are the
// VDP-88's vblank (requestAnimationFrame), the status page from SEQ-88 and the IO-88's input events.
// Stage 3 replaces this device with a 68000 running DMAOS as a ROM; nothing else changes.
#pragma once
#include "Io88.h"
#include "Scheduler.h"
#include <deque>
#include <functional>
#include <map>
#include <string>
#include <vector>

struct JSRuntime;
struct JSContext;

namespace s88m {

class Vdp88;
class Seq88;
class Fdc88;

class CpuA : public Device {
public:
    CpuA(Vdp88& v, Seq88& s, Io88& io, std::string uiDir, std::string jsDir, std::string storeFile);
    ~CpuA() override;
    bool boot(); // host.js, then the scripts ui/machine.html loads (ui/os/packages.json), in order
    void runUntil(Time t) override;

    // interrupts
    void vblank(Time t) { (void)t; frameDue = true; }
    void status(std::string json) { statusPage = std::move(json); statusDue = true; }
    void input(const InputEvent& e);

    // the machine's own calls in: the menu bar, a floppy from the Finder, a headless script's JavaScript
    bool command(const std::string& id);
    void openFloppy(const std::string& name, const std::vector<uint8_t>& bytes);
    // files dropped on the window or opened from the Finder, together: the first song among them opens (V.openFiles)
    void openFiles(const std::vector<std::string>& names, const std::vector<std::vector<uint8_t>>& bytes);
    void dragOver(int n); // files held over the window: DROP TO LOAD
    void dragEnd();
    std::string eval(const std::string& js, bool* ok = nullptr); // the result as a string (JSON for objects)
    void settle(int rounds = 50); // run pending promise jobs

    std::vector<std::string> log; // errors, for the tests and the console
    int errorCount = 0;
    double lastFrameMs = 0, worstFrameMs = 0; // how long DMAOS took to draw
    uint64_t framesDrawn = 0;
    bool verbose = true;
    // the start-up screen (spec 13.8): the machine's own log of its devices (JSON) and how many lines it has; the
    // screen's mode the host asks for ("off" in a headless run unless --boot; "" for the setting's); what boot() loaded
    std::function<std::string()> machineLog;
    std::function<int()> machineLogVersion;
    std::string bootMode;
    // the keyboard and the clipboard: the host's (the window sets them: SDL's clipboard, and its text input turned on
    // while a text field is open, true when text events will come); a headless run has none (the machine's own copy)
    std::function<void(const std::string&)> clipboardSet;
    std::function<std::string()> clipboardGet;
    std::function<bool(bool)> textInput;
    std::string clip;
    int bootFiles = 0;
    size_t bootBytes = 0;

    // for the natives
    Vdp88& vdp;
    Seq88& seq;
    std::string uiDir, jsDir, storeFile;
    std::map<std::string, std::string> store;
    void saveStore();
    void report(int level, const std::string& msg);

private:
    bool load(const std::string& path, const std::string& name); // (counts bootFiles and bootBytes)
    double callHost(const char* fn, int argc, void* argv); // -> a number result (NaN otherwise)
    void checkException();
    JSRuntime* rt = nullptr;
    JSContext* ctx = nullptr;
    bool frameDue = false, statusDue = false;
    std::string statusPage;
    double nextTimer = 0;
};

} // namespace s88m
