// A bounce owns its transport, buffers, DSP pools and workers. Snapshot under
// the document lock, then render off the message thread. Never borrow current(),
// commands or stems from the player.
#pragma once
#include "Studio.h"
#include <algorithm>
#include <cstdlib>

namespace s88 {
class OfflineRender {
    static constexpr int block = 256;
    Studio copy;
    float left[block] {}, right[block] {};
public:
    struct BounceRange {
        int fromBar = 0;
        int toBar = 1;
    };

    bool openSnapshot(const Bank& bank, const MediaStore& media,
                      decltype(Studio::readAsset) readAsset, const Json& songDoc,
                      double rate, decltype(Studio::resolvePlugin) resolve = {}) {
        if (!(rate >= 8000 && rate <= 192000) || std::floor(rate) != rate) return false;
        copy.bankForRestore() = bank;
        copy.mediaForRestore() = media;
        copy.readAsset = std::move(readAsset);
        copy.resolvePlugin = std::move(resolve);
        copy.prepare(rate, block);
        auto& e = copy.engine();
        e.live(false);
        if (!copy.setSong(songDoc, true)) return false;
        copy.setTransport(1, 0, 0, -1);
        e.process(left, right, nullptr, block); // adopt the document and establish PDC before frame zero
        return e.current() && e.sampleRate() == rate;
    }

    bool open(const Studio& source, double rate, decltype(Studio::resolvePlugin) resolve = {}) {
        return openSnapshot(source.bank(), source.media(), source.readAsset, source.savedSong(), rate, std::move(resolve));
    }

    Engine& engine() { return copy.engine(); }
    const Song& song() { return copy.engine().current()->song; }
    double rate() { return copy.engine().sampleRate(); }

    int totalBars() {
        const auto& s = song();
        if (!s.sectionStart.empty()) return std::max(1, s.sectionStart.back());
        return std::max(1, s.loop[1] - s.loop[0]);
    }

    BounceRange resolveRange(const Json& req) {
        const auto& s = song();
        const int all = totalBars();
        int from = 0, to = all;
        if (req.isObject()) {
            if (req.has("fromBar") || req.has("toBar")) {
                from = req["fromBar"].integer(0);
                to = req["toBar"].integer(all);
            } else {
                const std::string kind = req["range"].str("song");
                if (kind == "bars") {
                    from = req["from"].integer(1) - 1;
                    to = req["to"].integer(all);
                } else if (kind.rfind("section", 0) == 0) {
                    const int secIdx = kind.size() > 8 ? std::atoi(kind.c_str() + 8) - 1 : -1;
                    if (secIdx >= 0 && size_t(secIdx + 1) < s.sectionStart.size()) {
                        from = s.sectionStart[size_t(secIdx)];
                        to = s.sectionStart[size_t(secIdx + 1)];
                    }
                } else if (kind == "loop") {
                    from = s.loop[0];
                    to = s.loop[1];
                }
            }
        }
        from = std::clamp(from, 0, std::max(0, all - 1));
        to = std::clamp(to, from + 1, all);
        return { from, to };
    }

    int framesForRange(int fromBar, int toBar) {
        const auto& s = song();
        const double t0 = FreeFormEngine::beatsToSeconds(s, 4.0 * std::max(0, fromBar), 0);
        const double t1 = FreeFormEngine::beatsToSeconds(s, 4.0 * std::max(fromBar + 1, toBar), 0);
        return int(std::ceil(std::min(3600., std::max(0., t1 - t0)) * rate()));
    }

    int frames() {
        const auto& s = song();
        return framesForRange(s.loop[0], s.loop[1]);
    }

    template<class OnMix, class OnStem, class CheckStop, class OnProgress>
    bool renderRange(int fromBar, int toBar, int length, int tail, bool stems,
                     OnMix onMix, OnStem onStem, CheckStop checkStop, OnProgress onProgress,
                     int extraDrop = 0) {
        auto& e = copy.engine();
        std::vector<float> channels(stems ? Engine::stemCount * 2 * block : 0);
        if (stems) e.setStems(channels.data(), block, false);
        e.command({ Command::Locate, fromBar, 0, 0 });
        e.command({ Command::Play, std::max(1, toBar - fromBar) * 16, fromBar > 0 ? 1 : 0 });
        const int mixDrop = e.latencySamples();
        const int stemDrop = e.pdcDelay();
        const int maxDrop = std::max({ mixDrop, stemDrop, std::max(0, extraDrop) });
        const int produced = length + tail;
        const int total = produced + maxDrop;
        bool ok = true;
        for (int at = 0; at < total;) {
            if (checkStop()) { ok = false; break; }
            if (tail > 0 && at == length) e.command({ Command::Stop });
            const int stopTarget = (tail > 0 && at < length) ? length : total;
            const int n = std::min(block, stopTarget - at);
            e.process(left, right, nullptr, n);
            if (checkStop()) { ok = false; break; }
            for (int i = 0; i < n; ++i) {
                const int mixIdx = at + i - mixDrop;
                if (mixIdx >= 0 && mixIdx < produced) onMix(mixIdx, left[i], right[i]);
                if (stems) {
                    const int stemIdx = at + i - stemDrop;
                    if (stemIdx >= 0 && stemIdx < produced) {
                        onStem(stemIdx, [&](int c) { return channels[size_t(c * block + i)]; });
                    }
                }
            }
            at += n;
            onProgress(double(at) / double(std::max(1, total)));
        }
        e.setStems(nullptr, 0, false);
        return ok;
    }

    template<class Output>
    void render(int length, int tail, bool stems, Output output) {
        auto& e = copy.engine();
        std::vector<float> channels(stems ? Engine::stemCount * 2 * block : 0);
        if (stems) e.setStems(channels.data(), block, false);
        const auto& s = song();
        e.command({ Command::Locate, s.loop[0], 0, 0 });
        e.command({ Command::Play, std::max(1, s.loop[1] - s.loop[0]) * 16, s.loop[0] > 0 ? 1 : 0 });
        const int drop = e.latencySamples();
        const int total = length + tail + drop;
        for (int at = 0; at < total;) {
            if (tail > 0 && at == length) e.command({ Command::Stop });
            const int stopTarget = (tail > 0 && at < length) ? length : total;
            const int n = std::min(block, stopTarget - at);
            e.process(left, right, nullptr, n);
            for (int i = std::max(0, drop - at); i < n; ++i)
                output(at + i - drop, left[i], right[i], [&](int c) { return channels[size_t(c * block + i)]; });
            at += n;
        }
        e.setStems(nullptr, 0, false);
    }
};
} // namespace s88
