#pragma once
// Memory that is lent. A sounding voice needs large things only some notes use: a string or a modelled instrument needs
// 18 KB for each operator, a singer more. A set of them in every voice of every track was most of the engine's memory. So they
// are kept here, few, and lent to a voice while it sounds.
//
// room() and trim() are the message thread's: they make the pieces and free them. take() may be called from any audio
// thread (tracks render side by side in the plugin). sweep() is for the thread that starts the notes: it calls in what
// voices that have stopped still hold. Nothing on the audio side allocates, locks or frees.
#include <atomic>
#include <cstdint>

namespace s88 {
template <class T, int MOST> class Lender {
public:
    Lender() = default;
    ~Lender() { for (auto& p : piece) delete p; }
    Lender(const Lender&) = delete;
    Lender& operator=(const Lender&) = delete;

    int made() const { return n; }
    // n pieces at least (never over MOST); ready: what a new one needs before it is lent
    template <class F> void room(int want, F ready) {
        for (int i = 0; i < MOST && n < want; ++i) {
            if (state[i].load(std::memory_order_acquire) != NONE) continue;
            piece[i] = new Piece();
            ready(piece[i]->thing);
            ++n;
            state[i].store(FREE, std::memory_order_release); // (made whole before the audio thread sees it)
        }
    }
    void room(int want) { room(want, [](T&) {}); }
    // no more than want of them, but for those a voice has now
    void trim(int want) {
        for (int i = MOST - 1; i >= 0 && n > want; --i) {
            uint8_t is = FREE;
            if (!state[i].compare_exchange_strong(is, OURS, std::memory_order_acq_rel)) continue;
            delete piece[i];
            piece[i] = nullptr;
            --n;
            state[i].store(NONE, std::memory_order_release);
        }
    }

    // the message thread's: each that nobody has now, for what it need not hold on to. How many are lent
    template <class F> int resting(F each) {
        int lent = 0;
        for (int i = 0; i < MOST; ++i) {
            uint8_t is = FREE;
            if (!state[i].compare_exchange_strong(is, OURS, std::memory_order_acq_rel)) { lent += is == LENT; continue; }
            each(piece[i]->thing);
            state[i].store(FREE, std::memory_order_release);
        }
        return lent;
    }

    // a piece for the voice whose `on` this is, kept at `at`: what it has already, or one that is free. False: there is none.
    // like: the one it would rather have (a machine that has its program already)
    template <class F> bool take(T*& at, const bool& on, F like) {
        if (at != nullptr) return true;
        for (int pass = 0; pass < 2; ++pass)
            for (int i = 0; i < MOST; ++i) {
                uint8_t is = FREE;
                if (state[i].load(std::memory_order_acquire) != FREE || (pass == 0 && !like(piece[i]->thing))) continue;
                if (!state[i].compare_exchange_strong(is, LENT, std::memory_order_acq_rel)) continue;
                piece[i]->at = &at; piece[i]->on = &on;
                at = &piece[i]->thing;
                return true;
            }
        return false;
    }
    bool take(T*& at, const bool& on) { return take(at, on, [](const T&) { return true; }); }
    void give(T*& at) {
        if (at == nullptr) return;
        Piece* p = of(at);
        at = nullptr;
        free(p);
    }
    // from one voice to another (a stolen voice's to the ghost that fades out)
    void move(T*& from, T*& to, const bool& on) {
        to = from; from = nullptr;
        if (to != nullptr) { of(to)->at = &to; of(to)->on = &on; }
    }
    void sweep() {
        for (int i = 0; i < MOST; ++i)
            if (state[i].load(std::memory_order_acquire) == LENT && !*piece[i]->on) { *piece[i]->at = nullptr; free(piece[i]); }
    }
    // (before a block, whose voices may ask while they render: how many are free, up to so few)
    int ready(int few) {
        const auto count = [&] { int is = 0; for (int i = 0; i < MOST && is < few; ++i) is += state[i].load(std::memory_order_acquire) == FREE; return is; };
        const int is = count();
        if (is >= few) return is;
        sweep();
        return count();
    }

private:
    enum : uint8_t { NONE, FREE, LENT, OURS }; // (ours: the message thread is freeing it)
    struct Piece { T thing; T** at = nullptr; const bool* on = nullptr; }; // (thing first: of() is a cast)
    static Piece* of(T* t) { return reinterpret_cast<Piece*>(t); }
    void free(Piece* p) { for (int i = 0; i < MOST; ++i) if (piece[i] == p) { p->at = nullptr; state[i].store(FREE, std::memory_order_release); return; } }
    Piece* piece[MOST] = {};
    std::atomic<uint8_t> state[MOST] = {};
    int n = 0;
};
} // namespace s88
