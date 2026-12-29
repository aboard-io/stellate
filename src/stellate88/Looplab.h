// Four local stereo loops per insert. The owner provisions all pages before
// handing the slot to the audio thread. No global loop or song buses here.
#pragma once
#include "LossMemory.h"

namespace s88 {
class Looplab {
    static constexpr int capacity = 384000; // eight seconds at 48 kHz
    struct Deck {
        // Pages never alias. Keep the pre-dub page by swapping pointers at the seam.
        int16_t *original, *current, *next, *previous;
        LossMemory::Converter converter;
        int state = 0, requested = -1, len = 0, head = 0, generation = 0;
        int restore = 0, undo = 0, undoGeneration = 0;
        bool added = false, fresh = true, canUndo = false, aging = false;
        float peak = 0;
        void controls(const float* p) {
            const int mode = std::clamp(int(std::round(p[0])), 0, 4);
            if (requested != mode) {
                requested = mode;
                if (!mode) { head = len = generation = 0; state = 0; added = canUndo = false; peak = 0; }
                else if (mode == 1 && !len) state = 5; // armed
                else if (len) {
                    if (state == 1) { // Finish early, without reading past the recording.
                        len = head; head = 0;
                        if (len < 64) len = 0;
                    }
                    state = len ? mode == 1 ? 2 : mode : 0;
                    if (state == 3) { canUndo = false; }
                } else state = 0;
            }
            if (len && state != 1 && !fresh) {
                if (restore != int(p[8])) {
                    // Read the original until the next pass has been built.
                    generation = head = 0; added = canUndo = false; state = 2;
                } else if (undo != int(p[11]) && canUndo) {
                    std::swap(current, previous); added = canUndo = false; state = 2; head = 0;
                    generation = undoGeneration;
                }
            }
            fresh = false; restore = int(p[8]); undo = int(p[11]);
        }
        void begin(const float* p, double sr) {
            const int medium = std::clamp(int(p[2]), 0, 5);
            aging = medium && p[7] < .5f;
            if (!aging) return;
            const int wear = std::clamp(int(p[3]), 0, 100);
            CopySettings s;
            s.medium = medium - 1;
            s.bits = 16 - wear * 13 / 100;
            s.hz = int(sr / (1 + wear * .08));
            s.tape.wear = wear; s.tape.wow = wear / 2; s.tape.dropout = wear / 5;
            s.tape.hiss = wear / 8; s.tape.speed = wear > 45 ? 375 : 750;
            s.room.reflections = wear; s.room.damping = 20 + wear / 2;
            s.film.grain = wear; s.film.weave = wear / 2; s.film.dust = wear / 4;
            s.disc.groove = wear; s.disc.scratch = wear / 4; s.disc.eccentric = wear / 2;
            converter.prepare(s, len, sr, generation);
        }
        static int16_t store(float x) {
            return int16_t(std::lround(std::clamp(x, -1.f, 1.f) * 32767.f));
        }
        void tick(const float* p, const Clock& clk, double pos, float a, float b, float& left, float& right) {
            if (!state || state == 4 || !clk.running) return;
            if (state == 5) {
                const double bar = std::max(1., clk.grid.bar), at = clk.grid.place(pos);
                if (at - bar * std::floor(at/bar) >= clk.inc16 + 1e-8) return;
                len = std::clamp(int(std::round(std::clamp(p[1], 1.f, 64.f) * 15. * clk.sr / std::max(1.,clk.bpm))), 64, capacity);
                head = 0; state = 1;
            }
            peak *= .9998f;
            if (state == 1) {
                original[2*head] = store(a); original[2*head+1] = store(b);
                peak = std::max({peak,std::abs(a),std::abs(b)});
                if (++head == len) { state = 2; head = 0; }
                return;
            }
            if (!len) return;
            if (!head) begin(p,clk.sr);
            const auto* src = generation ? current : original;
            const int i = p[6] >= .5f ? len-1-head : head;
            const float gain = std::clamp(p[5],0.f,150.f) * .01f;
            // A short ramp on playback only. Never multiply the edge into the next copy.
            const float edge = std::min(1.f, float(std::min(head,len-1-head)) / float(std::min(96,len/4)));
            const float x = src[2*i] / 32768.f, y = src[2*i+1] / 32768.f;
            left += x*gain*edge; right += y*gain*edge;
            peak = std::max({peak,std::abs(x),std::abs(y)});
            const bool dub = state == 3;
            LossMotion::Frame mod;
            if (aging && p[9] > 0) {
                const double rate = std::max(1.f,p[10]);
                mod.gain = 1 - .005 * std::clamp(p[9],0.f,100.f) * (1 - s88m::cos(6.283185307179586 * pos / rate));
            }
            for (int ch=0; ch<2; ++ch) {
                const int j = 2*head+ch;

                const auto v = aging ? converter.render(src,len,head,ch,mod) : src[j];
                next[j] = dub ? store(v / 32768.f * std::clamp(p[4],0.f,100.f)*.01f + (ch ? b : a)) : v;
            }
            added |= dub;
            if (++head == len) {
                head = 0;
                if (added && !canUndo) {
                    undoGeneration = generation;
                    std::swap(previous,current);
                    canUndo = true;
                }
                if (aging || added) {
                    added = false;
                    std::swap(current,next);
                    ++generation;
                }
            }
        }
    };
    std::vector<int16_t> pages[16];
    Deck decks[4];
public:
    Looplab() {
        for (auto& page : pages) page.resize(2*capacity);
        auto* page = pages;
        for (auto& d : decks) {
            d.original = page[0].data(); d.current = page[1].data();
            d.next = page[2].data(); d.previous = page[3].data();
            page += 4;
        }
    }
    void meters(float* out) const {
        for (auto& d : decks) {
            *out++ = float(d.state + (d.canUndo ? 10 : 0));
            *out++ = d.len ? float(1000. * d.head / d.len) : 0;
            *out++ = float(d.generation); *out++ = 100.f * d.peak;
        }
    }
    void process(const InsertSlot& s, const Clock& clk, float* left, float* right, int n, float& wet) {
        const float target = std::clamp(s.mix*.01f,0.f,1.f);
        const float slide = float(1 - s88m::exp(-1./(.01*clk.sr)));
        for (int k=0;k<4;k++) decks[k].controls(s.p + 12*k);
        for (int i=0;i<n;i++) {
            float l=0,r=0;
            bool playing = false;
            for (int k=0;k<4;k++) {
                auto& d = decks[k];
                playing |= d.state == 2 || d.state == 3;
                d.tick(s.p + 12*k, clk, clk.pos16 + i*clk.inc16, left[i],right[i],l,r);
            }
            wet += slide*(target-wet);
            if (playing && clk.running) {
                left[i] += wet*(l-left[i]); right[i] += wet*(r-right[i]);
            }
        }
    }
};
} // namespace s88
