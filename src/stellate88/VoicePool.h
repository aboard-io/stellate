#pragma once
// The engine's voices: numVoices places for each track, and after every track's own, as many for its MANGLE layers'.
// A place is only a number until a note takes it. The voices themselves are few, made off the audio thread in fours
// (room), and a four is seated at a track's places the first time a note there needs one (seat): the notes take the lowest place that
// is free, so a track has as many as it has ever sounded at once. A place with no voice reads as one that rests.
#include "Model.h"
#include <algorithm>
#include <atomic>
#include <memory>

namespace s88 {
template <class V> class VoicePool {
public:
    static constexpr int four = 4, places = 2 * numTracks * numVoices, seats = places / four, MOST = 64; // (256 voices)
    VoicePool() : rest(std::make_unique<V>()) {}
    ~VoicePool() { for (auto& f : fours) delete f.v; }
    VoicePool(const VoicePool&) = delete;
    VoicePool& operator=(const VoicePool&) = delete;

    // the message thread: so many fours at least, or no more than so many but for those that are seated
    void room(int want) {
        for (auto& f : fours) {
            if (n >= std::min(want, MOST)) return;
            if (f.state.load(std::memory_order_acquire) != NONE) continue;
            f.v = new Four();
            ++n;
            f.state.store(FREE, std::memory_order_release); // (made whole before the audio thread sees it)
        }
    }
    void trim(int want) {
        for (auto& f : fours) {
            uint8_t is = FREE;
            if (n <= want || !f.state.compare_exchange_strong(is, OURS, std::memory_order_acq_rel)) continue;
            delete f.v;
            f.v = nullptr;
            --n;
            f.state.store(NONE, std::memory_order_release);
        }
    }
    int made() const { return n; }

    // the audio thread: a voice at this place (false: there are no more). fresh(voice, place) readies each of a new four
    template <class F> bool seat(int place, F fresh) {
        if (at(place / four) != nullptr) return true;
        for (auto& f : fours) {
            uint8_t is = FREE;
            if (f.state.load(std::memory_order_acquire) != FREE || !f.state.compare_exchange_strong(is, SEATED, std::memory_order_acq_rel)) continue;
            f.at = place / four; f.leaving = false;
            for (int i = 0; i < four; ++i) { f.v->v[i] = V(); fresh(f.v->v[i], f.at * four + i); }
            seat_[f.at].store(f.v, std::memory_order_release);
            return true;
        }
        return false;
    }
    // another song: those here now get up as they fall silent (up() sends them off, gone(voice) first; any: whether they were told to leave or not)
    void leave() { for (auto& f : fours) f.leaving = true; }
    bool leaves() const { for (auto& f : fours) if (f.leaving && f.state.load(std::memory_order_acquire) == SEATED) return true; return false; }
    template <class F> void up(bool any, F gone) {
        for (auto& f : fours) {
            if (!(any || f.leaving) || f.state.load(std::memory_order_acquire) != SEATED) continue;
            bool on = false;
            for (const V& v : f.v->v) on = on || v.on;
            if (on) continue;
            for (V& v : f.v->v) gone(v);
            seat_[f.at].store(nullptr, std::memory_order_release);
            f.leaving = false;
            f.state.store(FREE, std::memory_order_release);
        }
    }

    // a track's places, one after another (they are not side by side in memory)
    struct Run { VoicePool& pool; int first; V& operator[](int i) const { return pool[size_t(first + i)]; } };
    Run run(int t) { return { *this, t * numVoices }; }

    size_t size() const { return size_t(places); }
    // the four seated at places s * four and after, or null: nobody there, and each of them rests
    const V* seated(int s) const { const Four* f = at(s); return f ? f->v : nullptr; }
    V& operator[](size_t i) { Four* f = at(int(i) / four); return f ? f->v[i % four] : *rest; }
    const V& operator[](size_t i) const { const Four* f = at(int(i) / four); return f ? f->v[i % four] : *rest; }

    // every voice there is, in the order of the places
    template <class P, class T> struct Walk {
        P* pool; int i;
        void skip() { while (i < places && pool->at(i / four) == nullptr) i += four; }
        T& operator*() const { return (*pool)[size_t(i)]; }
        Walk& operator++() { if (++i % four == 0) skip(); return *this; }
        bool operator!=(const Walk& o) const { return i != o.i; }
        int place() const { return i; }
    };
    Walk<VoicePool, V> begin() { Walk<VoicePool, V> w { this, 0 }; w.skip(); return w; }
    Walk<VoicePool, V> end() { return { this, places }; }
    Walk<const VoicePool, const V> begin() const { Walk<const VoicePool, const V> w { this, 0 }; w.skip(); return w; }
    Walk<const VoicePool, const V> end() const { return { this, places }; }

private:
    enum : uint8_t { NONE, FREE, SEATED, OURS }; // (ours: the message thread is freeing it)
    struct Four { V v[four]; };
    struct Kept { std::atomic<uint8_t> state { NONE }; Four* v = nullptr; int at = 0; bool leaving = false; };
    Four* at(int s) const { return seat_[s].load(std::memory_order_acquire); }
    Kept fours[MOST];
    std::atomic<Four*> seat_[seats] = {};
    std::unique_ptr<V> rest;
    int n = 0;
};
} // namespace s88
