// A bounce owns its transport, buffers, DSP pools and workers. Construct under
// the document lock. Never borrow current(), commands or stems from the player.
#pragma once
#include "Studio.h"

namespace s88 {
class OfflineRender {
    static constexpr int block = 256;
    Studio copy;
    float left[block] {}, right[block] {};
public:
    bool open(const Studio& source, double rate, decltype(Studio::resolvePlugin) resolve = {}) {
        if (!(rate >= 8000 && rate <= 192000) || std::floor(rate) != rate) return false;
        copy.bankForRestore() = source.bank();
        copy.mediaForRestore() = source.media();
        copy.readAsset = source.readAsset;
        copy.resolvePlugin = std::move(resolve);
        copy.prepare(rate, block);
        auto& e = copy.engine();
        e.live(false);
        if (!copy.setSong(source.savedSong(), true)) return false;
        copy.setTransport(1, 0, 0, -1);
        e.process(left, right, nullptr, block); // adopt the document and establish PDC before frame zero
        return e.current() && e.sampleRate() == rate;
    }
    const Song& song() { return copy.engine().current()->song; }
    double rate() { return copy.engine().sampleRate(); }
    int frames() {
        const auto& s = song();
        const double beats = 4.0 * std::max(1, s.loop[1] - s.loop[0]);
        return int(std::ceil(std::min(600., FreeFormEngine::beatsToSeconds(s, beats, 0)) * rate()));
    }

    template<class Output>
    void render(int length, int tail, bool stems, Output output) {
        auto& e = copy.engine();
        std::vector<float> channels(stems ? Engine::stemCount * 2 * block : 0);
        if (stems) e.setStems(channels.data(), block, false);
        e.command({Command::Play});
        const int drop = e.latencySamples();
        for (int at = 0; at < length + tail + drop;) {
            if (at == length) e.command({Command::Stop});
            const int n = std::min(block, (at < length ? length : length + tail + drop) - at);
            e.process(left, right, nullptr, n);
            for (int i = std::max(0, drop - at); i < n; ++i)
                output(at + i - drop, left[i], right[i], [&](int c) { return channels[size_t(c * block + i)]; });
            at += n;
        }
        e.setStems(nullptr, 0, false);
    }
};
} // namespace s88
