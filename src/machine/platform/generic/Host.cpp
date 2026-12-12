// The machine's host where there is no MacHost.mm: plain folders, no dialogs, no menu bar, no MIDI (in or out), WAV only through
// the engine's own import. Enough for the headless runner on Linux.
#include "Host.h"
#include <cstdlib>
#include <filesystem>

namespace s88m::host {

static std::string ensure(const std::string& p) {
    std::error_code ec;
    std::filesystem::create_directories(p, ec);
    return p;
}
static std::string home() { const char* h = std::getenv("HOME"); return h ? h : "."; }
std::string userFolder(const std::string& sub) {
    const char* h = std::getenv("S88_HOME");
    const std::string root = h ? std::string(h) : home() + "/Music/STELLATE 88";
    return ensure(sub.empty() ? root : root + "/" + sub);
}
std::string supportFolder() {
    const char* h = std::getenv("S88_HOME");
    return ensure(h ? std::string(h) + "/Support" : home() + "/.local/share/STELLATE 88");
}
std::string resourcesDir() { return {}; }
bool saveDialog(const std::string&, const std::string&, const std::string&, std::string&) { return false; }
bool openDialog(const std::string&, const std::string&, const std::vector<std::string>&, std::string&) { return false; }
bool decodeAudio(const std::vector<uint8_t>&, double, std::vector<float>&, double&) { return false; }
void installMenu(std::function<void(const std::string&)>) {}
void startMidi(std::function<void(uint8_t, uint8_t, uint8_t)>) {}
std::vector<std::string> midiDestinations() { return {}; }
void midiSend(const std::string&, const uint8_t*, int, int64_t) {}

} // namespace s88m::host
