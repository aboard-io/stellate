// A part of the engine made only for a song that uses it: an insert's processor, a send's program, a pad's strips, a
// delay line. The message thread makes it whole for the song it is about to hand over and puts it in `next`; the audio
// thread takes it up when that song is the one it plays, and hands back what stood there, for the message thread to free
// (Engine::takeParts, collectGarbage). A slot the new song has nothing in is emptied in the same way. So the memory is
// the song's, and no song pays for the one before it.
// Where process() and every other call are on one thread (a page's worklet), what a new song has no use for goes before
// the new song's own parts are made: the two are never held at once.
#pragma once
#include <atomic>
#include <memory>

namespace s88 {

// (S88_ONE_THREAD: the same, natively, for a test under an address checker)
#if (defined(__EMSCRIPTEN__) && !defined(__EMSCRIPTEN_PTHREADS__)) || defined(S88_ONE_THREAD)
constexpr bool ONE_THREAD = true;
#else
constexpr bool ONE_THREAD = false;
#endif

template <class T>
class Part {
public:
    Part() = default;
    Part(const Part&) = delete;
    Part& operator=(const Part&) = delete;
    ~Part() { drop(true); }

    T* get() const { return now.load(std::memory_order_acquire); }
    T* operator->() const { return get(); }
    explicit operator bool() const { return get() != nullptr; }

    // ---- the message thread
    int kind() const { return made; }        // what the newest song has here (0: nothing)
    T* newest() const { return last; }       // ... and the part itself, taken up yet or not
    void put(int k, std::unique_ptr<T> t) { made = k; last = t.get(); leave(t.release()); }
    // at once: only where nothing plays meanwhile
    void drop(bool atOnce) {
        made = 0;
        last = nullptr;
        if (!atOnce) { leave(gone()); return; }
        leave(nullptr);
        delete now.exchange(nullptr, std::memory_order_acq_rel);
    }
    template <class F> void each(F f) { if (T* t = get()) f(*t); T* n = next.load(std::memory_order_acquire); if (n != nullptr && n != gone()) f(*n); }

    // ---- the audio thread
    bool due() const { return next.load(std::memory_order_relaxed) != nullptr; }
    bool leaving() const { return next.load(std::memory_order_relaxed) == gone(); }
    T* coming() const { T* n = next.load(std::memory_order_acquire); return n == gone() ? nullptr : n; }
    T* take() { return take([](T&, const T&) {}); } // the new one in; the old one to be freed elsewhere
    template <class F> T* take(F follow) { // FOLLOW(new, old): what goes on from the old one. The new one is claimed first, so nobody frees it meanwhile
        T* n = next.exchange(nullptr, std::memory_order_acq_rel);
        if (n == nullptr) return nullptr;
        if (n != gone()) if (const T* was = get()) follow(*n, *was);
        return now.exchange(n == gone() ? nullptr : n, std::memory_order_acq_rel);
    }

private:
    static T* gone() { return reinterpret_cast<T*>(uintptr_t(1)); } // (in `next`: nothing is wanted here)
    void leave(T* n) { T* old = next.exchange(n, std::memory_order_acq_rel); if (old != gone()) delete old; } // (one never taken up)
    std::atomic<T*> now { nullptr }, next { nullptr };
    T* last = nullptr;
    int made = 0;
};

// what the audio thread hands back to be freed
struct Spent { void* part = nullptr; void (*end)(void*) = nullptr; };

} // namespace s88
