// NET: Neural 9's graph (Graph.h) as an operator. The operator carries a patch, or a cube of patches, as text; its knobs X, Y
// and Z are the patch's knob.x, knob.y and knob.z. Everything that takes memory is made here off the audio thread, when the
// song reaches the engine (Engine::setSnapshot): one Pool of voices for each Program and rate, one set of Numbers for each
// text, and for each track that plays an instrument's shared units, one Shared.
//
// A song edited under a sounding note arrives as a new snapshot. An operator whose Program is the same finds the same Pool
// and other Numbers: the row glides. Another Program is another Pool: the voice fades out what the new one lacks (10 ms),
// takes a voice of the new pool, and hands over the units both have. The pool it came from is among the new Use's peers,
// which is what makes looking at it safe.
#pragma once
#include "Graph.h"
#include <memory>

// the shipped patches, in the MODEL row's order (NetKind.cpp has them)
#define S88_NET_MODEL_NAMES(X) X("BOWED STRING") X("REED CELLO") X("CROWD PIANO") X("GROWING DRUM") X("DOUBLE VOICE") X("GONG LION") X("EIGHT CORNERS") X("PLAIN") X("CELLO IN WOOD")

namespace s88 {
struct Song;
struct Op;
namespace graph {

constexpr int maxVoicesNet = 96;

struct Checked { bool ok = false; std::string why; std::shared_ptr<const Program> prog; std::shared_ptr<const Numbers> num;
    std::shared_ptr<const Cube> cube; // (only when an effect in it makes it late: what lateness() reads)
};
Checked check(const std::string& json); // read and compiled (the last few kept by their text)
int lateOf(const Checked&, double sr);
// a new snapshot, before anything is made for it: how late each track's operators and each insert's rack are, and the
// heavy effects of a track or a bus counted. An insert's rack past the most there may be is left out: it passes dry
void look(Song& s, double sr);
const std::string& libraryText(int i);
int libraryCount();
const std::string& textOf(const Op& o);

struct Voice { std::unique_ptr<Runtime> run; uint32_t gen = 0; const void* owner = nullptr; uint64_t used = 0, taken = 0; };
struct Pool {
    std::shared_ptr<const Program> prog; double sr = 48000;
    Voice voice[maxVoicesNet];
    std::atomic<int> n { 0 };
    std::vector<std::unique_ptr<Shared>> shared; // one a track and seat that plays it, when it has any (sized once, filled before the snapshot goes)
    std::atomic<uint64_t> used { 0 };
    uint64_t seenUsed = 0; bool inSong = false; std::chrono::steady_clock::time_point seenAt = std::chrono::steady_clock::now(); // (the message thread's)
    Voice* claim(const void* owner, uint64_t now);
    static constexpr int seats = 4; // (a track's shared instruments: TrackNets::most)
    Shared* sharedOf(int t, int seat) const { return t >= 0 && seat >= 0 && size_t(t * seats + seat) < shared.size() ? shared[size_t(t * seats + seat)].get() : nullptr; }
};
// what an operator of a snapshot holds
struct Use {
    std::shared_ptr<Pool> pool; std::shared_ptr<const Numbers> num;
    std::shared_ptr<const std::vector<std::shared_ptr<Pool>>> peers; // every pool a voice may still be sounding on
    std::shared_ptr<const std::string> text;
    int seat = -1; // which of its track's shared instruments is its own (-1: none, and its effects are silent)
    float level = 1; float knob[15] = {};
    // a knob that a rod in the room turns: its numbers at each place of the knob's way, and as they are now, which only the audio thread writes, before any voice
    std::vector<std::shared_ptr<const Numbers>> turned; std::shared_ptr<Numbers> now; float turnAt = 0;
    void turn(float by); // by: how far the rod has it from where the song has it, -1..1
    const Numbers* numbers() const { return now ? now.get() : num.get(); }
    bool sameAs(const Use& u) const { return u.pool == pool && turned == u.turned && turnAt == u.turnAt && std::fabs(u.level - level) < 1e-6f && std::equal(knob, knob + 15, u.knob) && ((!u.text && !text) || (u.text && text && *u.text == *text)); }
    bool knows(const Pool* p) const { if (peers) for (const auto& q : *peers) if (q.get() == p) return true; return false; }
};
std::shared_ptr<Use> roomUse(const std::string& text, int wave, double sr, int voices);
struct Registry {
    std::vector<std::shared_ptr<Pool>> pools;
    std::vector<std::shared_ptr<Use>> kept; // (a voice's moved copy of its patch may be the last to hold one: it must not be the audio thread that frees it)
    void provision(Song& s, double sr, uint64_t clock); // (clock: the samples made so far)
    std::vector<int> silent; bool fewer = false; // (there was no memory left: the tracks that have no voice or instrument, and whether some have fewer)
    size_t lacked = 0;           // (and what all of those would take)
    void letGo();                // (what only `kept` holds)
    bool others(uint64_t clock); // are there pools still that are in the song no more? (one that is quiet is let go)
};

// a track's shared instruments, one a NET operator that has any (Engine::renderTrackVoices)
struct TrackNets {
    static constexpr int most = Pool::seats;
    struct At { Pool* pool = nullptr; const Pool* next = nullptr; } at[most];
    using List = std::vector<std::shared_ptr<Use>>;
    // one of them plays by itself (Decl::self)
    static bool self(const List& l);
    // before a span's voices: a changed patch's shared units on their way out, or handed over
    void before(const List& l, int t, uint64_t now, int n, const unit::SongClock& song);
    // after them: the instruments' own sound, added to L and R times gain; true while any sounds
    bool after(const List& l, int t, uint64_t now, int n, const unit::SongClock& song, float gain, float* L, float* R);
    // what those that say something of themselves say (Taps.h, TAP_UNITS), and whether they are to measure it; the audio thread's
    void watched(const List& l, int t, bool on);
    int says(const List& l, int t, float* out, int room) const;
    void hear(const List& l, int t, uint32_t mark, const float* in, int n);
    Shared* sounding(const List& l, int t, int seat) const;
    bool looked = false;
    // an envelope laid over the notes that play a shared instrument is over that instrument too: as open as the most open of them (a
    // note says so each span), and with none, as the last left it
    void open(int seat, float env) { if (seat >= 0 && seat < most) asked[seat] = std::max(asked[seat], env); }
    float asked[most] = { -1, -1, -1, -1 }, over[most] = { 1, 1, 1, 1 };
};

} // namespace graph
} // namespace s88
