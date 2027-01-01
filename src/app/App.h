// SPDX-License-Identifier: MIT
// Stellate as an app on a Mac, an iPhone or an iPad, without the parts that are Apple's: one Studio (the engine and its
// song), the sound it makes, the page's calls (the native protocol, ui/bridge.js), the person's files, and the work kept
// from one day to the next. Shell.mm gives it a window, a sound device and MIDI. tests/s88app.cpp runs it with none of them.
#pragma once
#undef FSHIFT // (a macro of the system's headers, and a name in the engine)
#include "MidiQueue.h"
#include "Pdc.h"
#include "Studio.h"
#include <atomic>
#include <condition_variable>
#include <functional>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace s88::app {

using Bytes = std::vector<uint8_t>;

/// One thread writes, one reads, and neither ever waits. What does not fit is refused.
template<class T, size_t N>
class Ring {
public:
    bool push(const T& x) {
        const size_t at = in.load(std::memory_order_relaxed), next = (at + 1) % N;
        if (next == out.load(std::memory_order_acquire)) return false;
        cells[at] = x;
        in.store(next, std::memory_order_release);
        return true;
    }
    bool pop(T& x) {
        const size_t at = out.load(std::memory_order_relaxed);
        if (at == in.load(std::memory_order_acquire)) return false;
        x = cells[at];
        out.store((at + 1) % N, std::memory_order_release);
        return true;
    }
private:
    std::array<T, N> cells {};
    std::atomic<size_t> in {0}, out {0};
};

/// A short MIDI message, and when it is in seconds of the device's clock.
struct Timed { double at = 0; uint8_t port = 0, n = 0, b[3] = {}; };

std::string base64(const uint8_t* bytes, size_t n);

class App final : private Engine::MidiSink {
public:
    /// @param read A file of the page (ui/), by its path there.
    /// @param folder Where the person's songs, presets and exports are.
    App(std::function<bool(const std::string&, Bytes&)> read, std::string folder);
    ~App();

    // ---- the sound. render() is the audio thread's. It takes no lock, and is silent while prepare() works
    void prepare(double rate, int block);
    /// @param now When the device asked for these frames, by the clock that `keys` is told by.
    /// @param heard When the first of them is heard, by the same clock.
    void render(const float* inL, const float* inR, float* L, float* R, int frames, double now, double heard);
    Ring<Timed, 1024> keys;  ///< played on a keyboard. The MIDI thread writes
    Ring<Timed, 4096> notes; ///< for other machines, each with the time it is due. The MIDI thread reads
    void deviceLatency(int frames) { studio.engine().ioLatency.store(frames, std::memory_order_relaxed); }

    // ---- the page. Any thread but the audio's
    /// A call of the page's. handled is false when it is for the shell (a dialog, the clipboard) or nobody.
    Json call(const std::string& cmd, const Json& args, bool& handled);
    /// Sound that has been decoded, its channels interleaved: as a sample, or as a take. Its id, or -1
    int importSample(const std::vector<float>& x, int channels, double rate, const std::string& name);
    int importTake(const std::vector<float>& x, int channels, double rate, const std::string& name);
    /// The notes of a sung take. Slow, and nothing waits for it.
    Json findNotes(const Json& opts, const std::function<void(int percent)>& progress);
    std::string tick();      ///< thirty times a second: the engine's chores, then its status as the page reads it
    bool resting() { const std::lock_guard<std::mutex> l(lock); return studio.resting(); } ///< nothing sounds, and nothing would
    bool taps(Bytes& out);   ///< the meters the page is watching. False: none

    // ---- the work, kept in a folder: work.json, and a file for each sound and take that it names
    bool changed();                        ///< since it was last kept
    bool save(const std::string& dir);
    bool restore(const std::string& dir);  ///< false: none there, or it cannot be read (it is then put aside)

    std::string folder(const char* sub) const;
    static std::string safeName(const std::string&);

private:
    void event(const Engine::MidiOut&) override;
    Json files(const std::string& cmd, const Json& args, bool& handled);
    void askSung();
    void makeSung();
    Json settings();
    std::string mark();

    Studio studio;
    std::string home;
    std::mutex lock; // the studio: the page's thread, and the one that makes sung takes
    // the audio thread's
    std::atomic<bool> preparing {false}, rendering {false};
    std::atomic<double> rate {48000};
    int most = 0;
    MidiEvent events[1024] {};
    PdcLine late { 2 };
    double outAt = 0;
    int portDelay[4] {};
    // the sung takes that an edit asked for
    std::thread sung;
    std::condition_variable sungCame;
    std::vector<Json> sungJobs;
    bool closing = false;
    // what is on the disk already
    struct Piece { std::weak_ptr<const void> of; std::string file; };
    std::mutex saving;
    std::vector<Piece> pieces;
    int serial = 0;
    std::string kept;
};

} // namespace s88::app
