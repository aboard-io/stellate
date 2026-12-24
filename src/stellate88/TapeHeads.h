// BROKEN HEADS for the Tape Table: worn, dirty, crooked, magnetised, loose, cracked and half dead ones, and the bias a
// record or an erase head runs on. One TapeHeadWorks is one head. It knows no engine, reel or path: the host tells it what
// moved and lends it the tape (TapeBed). No memory, no locks; the same tape under the same settings sounds the same again,
// for all its chance comes from the seed and from how far the tape has run.
//
//   HOW IT IS USED (h: a TapeHeadWorks; kind: TW_PLAY, TW_REC or TW_ERASE)
//     h.prepare(sr, seed)                         off the audio thread
//     h.begin(set, kind, microns, tilted)         each block: its settings, how many microns of tape a frame is, and whether
//                                                 any of the tape was recorded on a tilted head (a straight one hears that)
//     if (h.good()) ...                           in good order and at rest: call nothing more, and do as with no TapeHeads
//     h.step(moved, travel)                       each sample, before reading or writing: the frames of tape gone by in it, and in all
//     place += h.stir()                           scrape: how far off its place the tape is (frames), while it is read
//     lift[ch] += h.lift(ch)                      what holds the tape off the head (microns): goes in with the scuffing, by Wallace's law
//     const float* z = h.look(view, bed, i, ch)   the tape round place i as this gap hears it: z[-tapeLook..tapeLook], 1 is full
//     h.air(i, lap, out)                          noise that lies on the tape, added to its hiss
//     h.hear(l, r)                                after the head's own gate (standing still, it is silent) and before its level
//     h.put(bed, from, go, x0, x1, level, keep, salt)   writes, wipes or rubs what passed in this sample
//     h.pass(dirt)                                each patch that goes by (64 frames): what it sheds cakes on
//     h.writes()                                  a playing head that changes the tape (magnetised): call put for it too
//     h.clean()                                   the cotton bud; h.caked(ch), h.cake(ch, microns): what is on it, for a save
//     h.away(), h.oscillator()                    for its picture (ui/os/core/tape-heads.js: off, valve)
//
//   THE LAWS. Spacing: 54.6 dB x distance / wavelength (Wallace 1951). Gap: sin(x)/x with a gap 1.14 times its width
//   (Westmijze 1953). Tilt: the sides hear places apart by spacing x tan, and each averages over its width x tan, one more
//   sin(x)/x. The low bump is where the wave is as long as the face that touches (Westmijze 1953; Bertram 1994).
//   Bias: Preisach's particles (1935) as Schwantke (1961) and Woodward and Della Torre (1960) put them to tape. A particle
//   turns over at its own field c, and its neighbours lean on it by e. With bias B above c it is shaken loose, and freezes
//   where the bias has fallen to c, by when the sound has fallen as much: it follows sound x c / B. With B below c the sound
//   must turn it alone: it moves only if sound + B passes c. Averaged over c and e this is ONE curve, M(sound, B), that has
//   the dead zone at B = 0, the straight middle at the right B, and less level beyond (with the magnetism's own push back, which straightens it). Four depths of oxide have it, each
//   with the field that reaches it (Karlqvist 1954). Where a depth freezes is as wide as its bias is strong, and that
//   width averages short waves away. The deck is lined up for a bias of 1: its treble lift undoes just the loss there.
//
//   WHAT IS SIMPLE HERE. The coating is four sheets; losses in writing are one pole each; the particles have no memory of
//   what was there before (the host's `keep` says how much stays); a constant magnetism is not kept on the tape, only its
//   noise and its bend; a tape written over keeps one tilt, the last.
//   A tilt belongs to the tape: a record head writes each side where its gap stands and tells the bed its tilt, a playing
//   head tilted the same finds the sides together and the highs whole. That needs one number a patch from the host.
#pragma once
#include <cstdint>

namespace s88 {

constexpr int tapeLook = 32; // (the reach of the host's own filter)

enum TapeWorkKind { TW_PLAY, TW_REC, TW_ERASE };

// Every one is a float; as they stand here, a head is good.
struct TapeHeadSet {
    // any head
    float worn = 0;      // 0..1    a groove in its face and a wider gap (to 24 microns)
    float dirt = 0;      // 0..1    oxide caked on before (to 24 microns)
    float cakes = 0;     // 0..1    how readily more of it sticks, of what the tape sheds
    float tilt = 0;      // -2..2   degrees out of line
    float magnet = 0;    // 0..1    the head itself magnetised
    float loose = 0;     // 0..1    its screws
    float crack = 0;     // 0..1    contact that opens
    float left = 1, right = 1; // 0..1 the strength of each side
    float hum = 0;       // 0..1    a bad earth
    float mains = 60;    // 50 or 60
    float cross = 0;     // 0..1    each side heard in the other
    // record and erase
    float bias = 1;      // 0..2    1: as the deck is lined up. 0: none
    float dc = 0;        // 0..1    how much of it is a constant field (an erase head: a permanent magnet)
    float unsteady = 0;  // 0..1    its oscillator comes and goes
    float drive = 0;     // 0..24   dB more into the tape
};
struct TapeHeadPreset { const char* name; int kind; TapeHeadSet set; };
extern const TapeHeadPreset tapeHeadPresets[]; // starting points; ends with a null name. (ui/os/core/tape-heads.js has the same)

// The tape as a head meets it. Places are whole frames; the head may ask past either end, so the bed takes them round.
struct TapeBed {
    long n = 0; // its length, frames
    virtual void read(long from, int count, int ch, float* to) = 0; // 1 is full
    virtual float slant(long place) = 0;             // the tilt it was recorded with, degrees
    virtual void slant(long place, float degrees) = 0;
    virtual int16_t* write(long place) = 0;          // both sides there, ready to be written (null: no memory)
protected:
    ~TapeBed() = default;
};

struct TapeHeadView { // one for each reader of a head. A reader begun anew begins with a new one
    long at = -1;
    float z[2][2 * tapeLook + 1] = {};
};

class TapeHeadWorks {
public:
    void prepare(double sr, uint32_t seed);
    void begin(const TapeHeadSet& s, int kind, double microns, bool tiltedTape = false);
    bool good() const { return idle; }
    bool writes() const { return kind == TW_PLAY && now.v.magnet > 0; }
    void step(double moved, double travel);
    double stir() const { return kind == TW_PLAY ? scrape : 0; }
    float lift(int ch) const { return kind == TW_PLAY ? off[ch & 1] : 0; }
    const float* look(TapeHeadView& v, TapeBed& bed, long i, int ch);
    void air(long i, uint32_t lap, float out[2]) const;
    void hear(float& l, float& r);
    // the tape ran from place `from` by `go` frames in this sample, and the sound went from x0 to x1
    void put(TapeBed& bed, double from, double go, const float x0[2], const float x1[2], float level, float keep, uint32_t salt, bool mirrored = false); // (mirrored: the bed is turned end for end, as the tape runs backwards)
    void pass(float dirt);
    void clean() { cakedOn[0] = cakedOn[1] = 0; }
    float caked(int ch) const { return cakedOn[ch & 1]; }
    void cake(int ch, float microns) { cakedOn[ch & 1] = microns < 0 ? 0 : microns > 40 ? 40 : microns; }
    float away() const { return gapZ < 25 ? gapZ / 25 : 1; } // (for a picture: how far a loose one is off the tape, 0..1)
    float oscillator() const { return osc; }                  // (and what is left of its bias just now)
    // the curve itself, for whoever draws it: what is left on the tape of a steady sound x at this bias (1: lined up)
    static float curve(float x, float bias, float dc = 0);

    static constexpr int layers = 4, half = 64, most = 2 * half + 1;
private:
    static constexpr int count = int(sizeof(TapeHeadSet) / sizeof(float)), every = 32;
    union Glide { TapeHeadSet v; float f[count]; Glide() : v() {} };
    struct Kernel { int reach = 0; long base = 0; float t[most] = {}; double gap = -1, wide = -1, by = 0; };
    struct Side { float ref[layers] = {}, out[layers] = {}, coarse = 0, was = 0; double edge = 0; }; // (writing)

    double sr = 48000, um = 3.97, travel = 0;
    uint32_t seed = 88, chance = 1;
    int kind = TW_PLAY, tick = 0, fade = 0;
    bool idle = true, crooked = false;
    Glide now, to;
    float quick = 0, slowly = 0;
    long grid = 0;
    float off[2] = {}, cakedOn[2] = {}, stuck[2] = {};
    double scrape = 0;
    float gapZ = 0, gapV = 0, ring[2] = {}, knock = 0, rub[2] = {}, shut = 1, want = 1; int open = 0;
    float osc = 1;
    Kernel old[2], cur[2];
    float slanted = 0;
    // hearing
    float lowS[2][2] = {}, dipS[2][2] = {}, square[2] = {}, thin[2] = {}, near_[2] = {};
    double humS = 0, humC = 1;
    float speed = 0;
    // writing
    Side side[2];
    float refP[layers] = {}, refA[layers] = {}, refSum = 1, awake = 0;
    double endAt = -1;
    float rubWas[2] = {};
    long rubAt = -1;

    void build(int ch, double gap, double wide, double by);
    void kernels();
    double sideways(int ch) const; // how far along the tape side ch stands (frames)
    float take(TapeBed& bed, long place, int ch) const;
    void lineUp();
    bool atRest() const;
};

} // namespace s88
