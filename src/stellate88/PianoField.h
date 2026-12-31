// What happens around a modelled grand's notes, a track's (docs/PIANO.md 9.9). The voices (Piano.cpp) are the struck
// strings; this is the rest of the instrument, run once on their sum:
//   - the other strings. Each key's unison as up to six partials (fewer up the keyboard, none over 5 kHz) where the
//     model's tables put them (piano::stringMode: B, the stretch, the losses), and a short rear duplex segment behind
//     the bridge from key 40 up, tuned near two octaves over the key and never damped. Driven one way by the struck
//     strings' sum. The dampers hold a string's partials at the damper's loss; the pedal lifts them (half way too:
//     the openness follows the pedal's value from 0.2 to 0.7), and a key held down lifts its own. The top keys (90 up)
//     have no dampers. A key whose voice sounds is left out: its voice is that string
//   - the pedal's own sound: as it goes down the dampers leave every string at once (a breath of noise into the open
//     strings, a little straight out) and the mechanism thumps; as it comes up the felts land (a shorter noise, a
//     softer thump). THE PEDALS (9.12): the thump a rumble low-passed at 60 Hz, the noises low-passed at 500 Hz,
//     levels fitted to SECOND GRAND's pedal noises. The sostenuto's caught keys count as held down
//   - the near field: the lid's reflection (LID: open, bright; shut, darker and closer), the rim and the floor, each
//     channel its own (BodyField.h NearField), a few rim modes, the image as at the bench, bass left
// The strings and the pedal's sounds are scaled by the patch's SYMPATHY (30 the grand as built), the near field is not.
// The bank runs at a third of 48 kHz (BodyField.h ModalBank) and only on the modes that are live
#pragma once
#include "BodyField.h"
#include "Capture.h"
#include "Piano.h"

namespace s88 {

class PianoField {
    static constexpr int KEYS = 88, MAXM = 88 * 6 + 88;
    static constexpr double DUPLEX = 1.0; // (the duplex segments' share in the sound, against a speaking string's)
    // ---- THE PEDALS (docs/PIANO.md 9.12): the pedal's own sound, fitted to SECOND GRAND's pedal noises (as its player
    // mixes them, against a mf C4's first second): down, -28 to -33 dB over 0.3 s, the 63 Hz band loudest, -6 to -9 dB
    // an octave above 500 Hz; up, -37 to -41 dB, flatter. A thump (rumble through a resonant two-pole low-pass at
    // THUMP_HZ) and noise low-passed twice at NOISE_HZ (high-passed at 40 Hz), each with its level and its fall going
    // down and coming up
    static constexpr double NOISE_HZ = 500, THUMP_HZ = 60, THUMP_Q = 1.5, DOWN_S = 0.15, UP_S = 0.12;
    // (THE MERGE, 9.14: all five x 0.43, -7.3 dB. THE STRING made a mf C4's first second 7 dB quieter, and the levels are
    // SECOND GRAND's against that note. x 0.70 since GRAND 3 is the grand played: its mf C4 is the louder, and the noises had
    // fallen to -35 and -46 dB)
    static constexpr float LEVEL = 0.70f;
    static constexpr float DOWN_NOISE = 0.0009f * LEVEL, UP_NOISE = 0.002f * LEVEL, DOWN_RUMBLE = 0.022f * LEVEL, UP_RUMBLE = 0.006f * LEVEL, DOWN_STRINGS = 0.02f * LEVEL;
    // (THE PEDALS: the undamped top strings and the duplex segments driven at this share. THIRD GRAND's releases fall 40 dB in 0.25 s at D5
    // to E5, whose fourth partials sit on D7 to E7 and on their own duplex: at the bank's coupling these held them 0.2 s
    // longer)
    static constexpr float TOP_DRIVE = 0.1f;
    field::ModalBank<MAXM> bank;
    int first[KEYS] = {}, count[KEYS] = {}, dup[KEYS] = {};
    float lossF[MAXM] = {}, lossD[MAXM] = {}, ratio[MAXM] = {}, couple[MAXM] = {};
    float open[KEYS] = {}, pitchAt[KEYS] = {};
    bool excluded[KEYS] = {};
    int modes = 0, D = 3, phase = 0;
    double rate = 48000, brate = 16000;
    float acc = 0;
    // (THE MERGE, 9.14: back to the rate through a polyphase low-pass, not straight lines. Straight lines left images of
    // the bank's 5 kHz modes near -17 dB at 11 kHz. A Kaiser-windowed sinc, FIR_N taps a phase, cut at the bank's
    // Nyquist: under -50 dB from 9.6 kHz, flat to 6.4 kHz, the most the bank tunes. About half a millisecond late)
    static constexpr int FIR_N = 16, MAXD = 12;
    float fir[MAXD * FIR_N] = {}, hist[2][FIR_N] = {};
    int hAt = 0;
    float hpA = 0, hs[2][4] = {};
    eng::Capture fieldPair;
    field::NearField near;
    float lidNow = -1;
    int remaining = 0, tail = 0, liveList[MAXM] = {};
    // the pedal's own sound
    float pedalWas = 0, whoosh = 0, whooshFall = 0, whooshOut = 0, landing = 0, landFall = 0, nlp1 = 0, nlp2 = 0, nlp3 = 0, nlpR = 0, nA1 = 0, nA2 = 0;
    float tA1 = 0, tA2 = 0, tG = 0, ty1 = 0, ty2 = 0;
    uint32_t seed = 0x2545F491u;

    float noise() { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; return float(seed >> 8) * (1.f / 8388608.f) - 1; }
    static double hash01(int a, int b) {
        uint32_t x = uint32_t(a) * 0x9E3779B9u ^ (uint32_t(b) + 0x632BE5ABu);
        x ^= x >> 16; x *= 0x7FEB352Du; x ^= x >> 15; x *= 0x846CA68Bu; x ^= x >> 16;
        return double(x >> 8) / double(1 << 24);
    }
    // the reflections at the bench, left then right: ms, gain, darkening Hz, the share from its own side. Index 1 is
    // the lid's (LID changes it)
    static constexpr field::NearField::Reflection REFL[2][field::NearField::TAPS] = {
        { { 1.1, 0.20, 7000, 0.8 }, { 2.6, 0.30, 9000, 0.6 }, { 3.9, 0.17, 4000, 0.7 }, { 5.3, 0.20, 3000, 0.5 }, { 7.4, 0.12, 2500, 0.6 } },
        { { 1.4, 0.18, 7000, 0.8 }, { 2.2, 0.32, 9000, 0.6 }, { 4.6, 0.17, 4000, 0.7 }, { 6.1, 0.20, 3000, 0.5 }, { 6.9, 0.12, 2500, 0.6 } } };
    // the rim and case: Hz, Q, gain, left, right (none under 200 Hz)
    static constexpr field::NearField::BodyMode RIM[field::NearField::MODES] = {
        { 205, 10, 0.06, 1.0, 0.6 }, { 330, 14, 0.05, 0.5, 1.0 }, { 470, 16, 0.04, 1.0, 0.7 }, { 720, 18, 0.03, 0.6, 1.0 } };

    void tuneMode(int m, double hz, float openness) {
        // (part way, the felt brushing the string: the loss between free and damped evenly in its logarithm, so half a
        // pedal leaves a string ringing seconds, not the damper's tenths of one)
        const double loss = lossF[m] * s88m::pow(1 + lossD[m] / lossF[m], double(1 - openness));
        if (hz <= 0 || hz > 0.4 * brate) { bank.pr[m] = bank.pi[m] = 0; bank.clear(m); return; }
        bank.tune(m, hz, loss, brate);
    }
    void tuneKey(int k) {
        const double f1 = 440 * s88m::pow(2.0, (double(pitchAt[k]) - 69) / 12);
        const float o = excluded[k] ? 0.f : open[k];
        for (int j = 0; j < count[k]; ++j) { const int m = first[k] + j; tuneMode(m, f1 * ratio[m], o); bank.g[m] = excluded[k] ? 0.f : field::ModalBank<MAXM>::drive(couple[m], brate) * (k + 21 >= 90 ? TOP_DRIVE : 1.f); }
        if (dup[k] >= 0) tuneMode(dup[k], f1 * ratio[dup[k]], 1); // (the duplex: no damper)
    }

public:
    void prepare(double sr) {
        rate = sr;
        D = std::clamp(int(sr / 16000 + 0.5), 1, MAXD);
        { // (THE MERGE, 9.14: the interpolator's taps. Output phase p, p / D of a bank sample after its newest, takes the
          // bank's samples j = 0.. back, j + p / D bank samples away, less the filter's centre. Kaiser, beta 5)
            const double beta = 5, half = FIR_N / 2.0, PI_ = field::TAU / 2;
            auto i0 = [](double x) { double s = 1, t = 1; for (int k = 1; k < 30; ++k) { t *= (x / (2 * k)) * (x / (2 * k)); s += t; } return s; };
            for (int p = 0; p < D; ++p) {
                double sum = 0;
                for (int j = 0; j < FIR_N; ++j) {
                    const double t = j + double(p) / D - (half - 0.5), u = t / half; // (bank samples from the centre)
                    const double sinc = std::fabs(t) < 1e-9 ? 1 : s88m::sin(PI_ * t) / (PI_ * t), w = std::fabs(u) < 1 ? i0(beta * std::sqrt(1 - u * u)) / i0(beta) : 0;
                    fir[p * FIR_N + j] = float(sinc * w);
                    sum += sinc * w;
                }
                for (int j = 0; j < FIR_N; ++j) fir[p * FIR_N + j] = float(fir[p * FIR_N + j] / sum); // (each phase passes DC whole)
            }
        }
        brate = sr / D;
        modes = 0;
        for (int k = 0; k < KEYS; ++k) {
            const int key = k + 21, np = key < 48 ? 6 : key < 72 ? 4 : key < 90 ? 3 : 2;
            const double pan = std::clamp((key - 64) / 40.0, -1.0, 1.0) * 0.7; // (the bench: bass left, treble right)
            first[k] = modes;
            count[k] = 0;
            for (int n = 1; n <= np; ++n) {
                const piano::StringMode s = piano::stringMode(key, n, profile);
                const int m = modes++;
                ++count[k];
                ratio[m] = float(s.ratio); lossF[m] = float(s.loss); lossD[m] = float(s.damper); couple[m] = float(s.couple);
                const double p = std::clamp(pan + 0.5 * (2 * hash01(key, n) - 1), -1.0, 1.0); // (each partial from its own place on the board)
                bank.gl[m] = float(std::sqrt(0.5 * (1 - p))); bank.gr[m] = float(std::sqrt(0.5 * (1 + p)));
            }
            dup[k] = -1;
            if (key >= 40) { // the rear duplex: about two octaves up, as the scale's maker left it (+-15 cents); short, weakly radiated
                const int m = dup[k] = modes++;
                ratio[m] = float(4 * s88m::pow(2.0, (30 * hash01(key, 99) - 15) / 1200) * piano::stringMode(key, 1, profile).ratio);
                lossF[m] = 4.6f; lossD[m] = 0; couple[m] = 1.5f; // (T60 1.5 s; answers a third of a partial on it)
                const double p = std::clamp(pan + 0.3, -1.0, 1.0);
                bank.gl[m] = float(DUPLEX * std::sqrt(0.5 * (1 - p))); bank.gr[m] = float(DUPLEX * std::sqrt(0.5 * (1 + p)));
                bank.g[m] = field::ModalBank<MAXM>::drive(couple[m], brate) * TOP_DRIVE; // (THE PEDALS: undamped, as the top strings)
            }
            pitchAt[k] = -1000;
        }
        hpA = float(s88m::exp(-field::TAU * 110 / brate)); // (the radiation: a board radiates little of the bass strings' fundamentals)
        whooshFall = float(s88m::exp(-1 / (DOWN_S * sr))); // (THE PEDALS: the noises' falls, filters and thump, fitted)
        landFall = float(s88m::exp(-1 / (UP_S * sr)));
        nA1 = float(1 - s88m::exp(-field::TAU * NOISE_HZ / sr)); nA2 = float(1 - s88m::exp(-field::TAU * 40 / sr));
        {
            const double w = field::TAU * THUMP_HZ / sr, r = s88m::exp(-w / (2 * THUMP_Q));
            tA1 = float(2 * r * s88m::cos(w)); tA2 = float(-r * r); tG = 1 - tA1 - tA2; // (THE PEDALS: a resonant low-pass, its gain at 0 Hz one: a thump, no click)
        }
        near.prepare(sr, REFL, RIM, 300);
        tail = int(sr * 0.5);
        reset();
    }
    // (PROFILES, docs/PIANO.md 9.14: the track's grand. Its strings where that profile's tables put them; nothing new
    // is made, the modes are tuned again as their keys are next heard)
    int profile = 0;
    void setProfile(int p) {
        if (p == profile) return;
        profile = p;
        for (int k = 0; k < KEYS; ++k) {
            for (int j = 0; j < count[k]; ++j) {
                const int m = first[k] + j;
                const piano::StringMode s = piano::stringMode(k + 21, j + 1, profile);
                ratio[m] = float(s.ratio); lossF[m] = float(s.loss); lossD[m] = float(s.damper); couple[m] = float(s.couple);
            }
            if (dup[k] >= 0) ratio[dup[k]] = float(4 * s88m::pow(2.0, (30 * hash01(k + 21, 99) - 15) / 1200) * piano::stringMode(k + 21, 1, profile).ratio);
            pitchAt[k] = -1000;
        }
    }
    void reset() {
        for (int m = 0; m < MAXM; ++m) bank.clear(m);
        bank.nLive = 0;
        for (int k = 0; k < KEYS; ++k) { open[k] = 0; excluded[k] = false; pitchAt[k] = -1000; }
        for (auto& c : hs) for (float& v : c) v = 0;
        acc = 0; for (auto& h : hist) for (float& v : h) v = 0; hAt = 0;
        phase = 0;
        whoosh = whooshOut = landing = nlp1 = nlp2 = nlp3 = nlpR = ty1 = ty2 = 0;
        fieldPair.ready=false;
        near.reset();
        remaining = 0;
        lidNow = -1;
        pedalWas = 0;
        seed = 0x2545F491u;
    }
    void silence() { if (remaining || bank.nLive) reset(); }

    // a block in place. input: the voices sounded in it; pedal 0..1 (the sustain's value); held: keys down; voiced: keys
    // whose voice sounds; pitch(key): its pitch as a fractional note; strings: SYMPATHY 0..1 (0.3 as built); lid 0..1
    template <class Pitch>
    bool process(float* left, float* right, int n, bool input, float pedal, const bool* held, const bool* voiced, Pitch pitch, float strings, float lid,
                 const Patch* pair=nullptr, const float* bridge=nullptr) {
        if (input) remaining = tail;
        const bool pedalMoved = (pedal >= 0.5f) != (pedalWas >= 0.5f);
        if (!remaining && !bank.nLive && !pedalMoved && whoosh < 1e-4f && landing < 1e-4f) {
            pedalWas = pedal;
            seed = 0x2545F491u; whoosh = landing = 0; phase = 0; acc = 0; // (quiet: the next sound starts as from silence, the same every time)
            if(pair){fieldPair.ready=false;return false;}
            return near.process(left,right,n);
        }
        const bool upright = profile == piano::profileOfModel(piano::UprightWave);
        // The fixed bench perspective and movable microphones are alternate listeners.
        if (pair) {
            if(!fieldPair.ready)near.reset();
            const int wave = upright ? piano::UprightWave : 0;
            fieldPair.prepare(*pair, OP_PIANO, wave, 60, float(rate));
        } else fieldPair.ready=false;
        // the lid
        if (lid != lidNow) {
            lidNow = lid;
            for (int c = 0; c < 2; ++c) near.set(c, 1, REFL[c][1].gain * (1 + 0.4 * lid), 9000 * s88m::pow(1500 / 9000.0, double(lid)), rate);
        }
        // the dampers: each key's openness moves toward where the pedal and the keys put it, over about 20 ms
        const float po = std::clamp((pedal - 0.2f) / 0.5f, 0.f, 1.f), lift = po * po * (3 - 2 * po);
        const float step = std::min(1.f, float(n / (0.02 * rate)));
        for (int k = 0; k < KEYS; ++k) {
            const float want = k + 21 >= 90 || held[k] ? 1.f : lift;
            const bool ex = voiced[k];
            const float p = float(pitch(k + 21));
            float o = open[k] + std::clamp(want - open[k], -step, step);
            if (std::fabs(o - want) < 1e-3f) o = want;
            if (ex != excluded[k] || p != pitchAt[k] || std::fabs(o - open[k]) > 0) { excluded[k] = ex; pitchAt[k] = p; open[k] = o; tuneKey(k); }
        }
        // the pedal's own sound
        if (pedal >= 0.5f && pedalWas < 0.5f) whoosh = 1;
        if (pedal < 0.5f && pedalWas >= 0.5f) landing = 1;
        pedalWas = pedal;
        // the live modes: the open strings while anything sounds, and whatever still rings
        {
            bank.scatter();
            int c = 0;
            const bool feed = remaining > 0 || whoosh > 1e-4f;
            for (int k = 0; k < KEYS; ++k) {
                const bool on = feed && !excluded[k] && open[k] > 0;
                // (a mode left out is silenced: what it held must not come back when it is next fed)
                for (int j = 0; j < count[k]; ++j) { const int m = first[k] + j; if ((on || !bank.quiet(m, 1e-7f)) && (bank.pr[m] != 0 || bank.pi[m] != 0)) liveList[c++] = m; else bank.clear(m); }
                // Felt braids mute the short lengths behind the upright bridge.
                const int m = dup[k];
                if (m >= 0) {
                    const bool ringing = feed || !bank.quiet(m, 1e-7f);
                    if (!upright && ringing && (bank.pr[m] != 0 || bank.pi[m] != 0))
                        liveList[c++] = m;
                    else bank.clear(m);
                }
            }
            bank.gather(liveList, c);
        }
        const float gain = strings * (1 / 0.3f) * 0.5f, side = strings * (1 / 0.3f);
        const float inv = 1.f / float(D);
        for (int i = 0; i < n; ++i) {
            // the pedal's noises and thump
            float ex = 0, direct = 0, rumble = 0;
            if (whoosh > 1e-4f || landing > 1e-4f) {
                const float z = noise();
                nlpR += nA2 * (z - nlpR);
                rumble = (z - nlpR) * (whoosh * DOWN_RUMBLE + landing * UP_RUMBLE); // (high-passed at 40 Hz: no sound under the bass strings) // (THE PEDALS: the mechanism's rumble, through the thump's low-pass)
                nlp1 += nA1 * (z - nlp1); nlp3 += nA1 * (nlp1 - nlp3); nlp2 += nA2 * (nlp3 - nlp2);
                const float band = nlp3 - nlp2; // (THE PEDALS: low-passed twice at NOISE_HZ, high-passed at 40 Hz)
                ex = band * whoosh * DOWN_STRINGS; // (THE PEDALS: what the dampers leaving the strings give them)
                direct = band * (whoosh * DOWN_NOISE + landing * UP_NOISE);
                whoosh *= whooshFall; landing *= landFall;
            }
            const float th = tG * rumble + tA1 * ty1 + tA2 * ty2; // (THE PEDALS: no click in the recording, a rumble)
            ty2 = ty1; ty1 = th;
            if (std::fabs(ty1) + std::fabs(ty2) < 1e-11f) ty1 = ty2 = 0; // (no float limit cycle)
            acc += (pair && bridge ? bridge[i] : 0.5f*(left[i]+right[i])) + ex;
            if (++phase >= D) {
                phase = 0;
                float l = 0, r = 0;
                if (bank.nLive) bank.tick(acc * inv, l, r);
                acc = 0;
                // (the radiation: two one-pole high-passes at 110 Hz a channel)
                float v[2] = { l, r };
                for (int c = 0; c < 2; ++c) {
                    float* h = hs[c];
                    const float a = hpA * (h[1] + v[c] - h[0]); h[0] = v[c]; h[1] = field::ModalBank<MAXM>::kind_snap(a);
                    const float b = hpA * (h[3] + a - h[2]); h[2] = a; h[3] = field::ModalBank<MAXM>::kind_snap(b);
                    v[c] = b;
                }
                hAt = (hAt + FIR_N - 1) % FIR_N; hist[0][hAt] = v[0]; hist[1][hAt] = v[1];
            }
            float sl = 0, sr = 0; // (back to the rate: the polyphase low-pass, this phase's taps on the bank's last FIR_N)
            {
                const float* h = fir + phase * FIR_N;
                for (int j = 0, q = hAt; j < FIR_N; ++j, q = q + 1 == FIR_N ? 0 : q + 1) { sl += h[j] * hist[0][q]; sr += h[j] * hist[1][q]; }
            }
            if(pair) {
                float a = 0, b = 0;
                fieldPair.tick(.5f*(sl+sr)*gain,(direct*.7f+ty1*.5f)*side,true,a,b);
                left[i]+=a;right[i]+=b;
                continue;
            }
            left[i] += sl * gain + (direct * 0.7f + ty1 * 0.4f) * side; // (the pedal a little right of the bench's middle)
            right[i] += sr * gain + (direct * 0.7f + ty1 * 0.6f) * side;
        }
        if (!input && remaining > 0) remaining = std::max(0, remaining - n);
        // nothing came in and nothing rings: start again from silence (the decimation's phase, the noise), so a note
        // after silence sounds the same whenever it comes
        if (!input && whoosh < 1e-4f && landing < 1e-4f && ty1 == 0 && ty2 == 0) {
            bool still = true;
            for (int j = 0; j < bank.nLive && still; ++j) still = std::fabs(bank.lzr[j]) + std::fabs(bank.lzi[j]) < 1e-7f;
            if (still) {
                for (int j = 0; j < bank.nLive; ++j) bank.lzr[j] = bank.lzi[j] = 0;
                for (auto& c : hs) for (float& v : c) v = 0;
                acc = 0; for (auto& h : hist) for (float& v : h) v = 0; hAt = 0;
                phase = 0;
                seed = 0x2545F491u; whoosh = landing = 0;
            }
        }
        if (!pair) near.process(left,right,n);
        return true;
    }
};

} // namespace s88
