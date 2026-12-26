#pragma once
// The engine's voices, a run of numVoices for each track: its own, and after every track's own, its MANGLE layers'.
// A run is made the first time a song has that track (or a layer on it), by Engine::setSnapshot, off the audio
// thread, and is kept. What was never made reads as one voice that rests, so a song pays only for what it has.
#include "Model.h"
#include <atomic>
#include <memory>
#include <vector>

namespace s88 {
template <class V> class VoicePool {
public:
    VoicePool() : runs(size_t(2 * numTracks)), rest(std::make_unique<V>()) {}
    ~VoicePool() { for (auto& r : runs) delete[] r.load(); }
    VoicePool(const VoicePool&) = delete;
    VoicePool& operator=(const VoicePool&) = delete;

    bool made(int run) const { return at(size_t(run)) != nullptr; }
    void put(int run, std::unique_ptr<V[]> voices) { runs[size_t(run)].store(voices.release(), std::memory_order_release); }

    // (the voices of one run stand side by side: &pool[t * numVoices] is a track's, once it is made)
    size_t size() const { return runs.size() * size_t(numVoices); }
    V& operator[](size_t i) { V* r = at(i / size_t(numVoices)); return r ? r[i % size_t(numVoices)] : *rest; }
    const V& operator[](size_t i) const { const V* r = at(i / size_t(numVoices)); return r ? r[i % size_t(numVoices)] : *rest; }

    // every voice there is, in order
    template <class P, class T> struct Walk {
        P* pool; size_t i;
        void skip() { while (i < pool->size() && pool->at(i / size_t(numVoices)) == nullptr) i += size_t(numVoices); }
        T& operator*() const { return (*pool)[i]; }
        Walk& operator++() { if (++i % size_t(numVoices) == 0) skip(); return *this; }
        bool operator!=(const Walk& o) const { return i != o.i; }
    };
    Walk<VoicePool, V> begin() { Walk<VoicePool, V> w { this, 0 }; w.skip(); return w; }
    Walk<VoicePool, V> end() { return { this, size() }; }
    Walk<const VoicePool, const V> begin() const { Walk<const VoicePool, const V> w { this, 0 }; w.skip(); return w; }
    Walk<const VoicePool, const V> end() const { return { this, size() }; }

private:
    V* at(size_t run) const { return runs[run].load(std::memory_order_acquire); }
    std::vector<std::atomic<V*>> runs;
    std::unique_ptr<V> rest;
};
} // namespace s88
