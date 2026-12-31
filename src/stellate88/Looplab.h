// Four local stereo loops per insert. The owner provisions all pages before
// handing the slot to the audio thread. No global loop or song buses here.
#pragma once
#include "LossMemory.h"

namespace s88 {
class Looplab {
    // Grow by 32768 stereo frames without relocating a page under a reader.
    static constexpr int chunk = 32768;
    std::atomic<int> ready{0};
    struct Page {
        std::unique_ptr<float[]> blocks[192]; // 16 seconds even at 384 kHz
        float& operator[](int i) const { return blocks[i/(2*chunk)][i%(2*chunk)]; }
        LoopPicture::Ring ring{};
        void trace(int i, int len) {
            const int bin = int(int64_t(i)*ring.size()/len);
            const auto code = [](float v) {
                // Square-root amplitude gives quiet tails room. Both sides
                // retain peaks up to +12 dBFS.
                return int(std::min(255.f, std::sqrt(std::abs(v)*.5f)));
            };
            const int old = ring[bin];
            ring[bin] = uint16_t(std::max(old&255,code((*this)[2*i])) |
                                 (std::max(old>>8,code((*this)[2*i+1]))<<8));
        }
    } pages[16];
    struct Deck {
        // Pages never alias. Keep the pre-dub page by swapping pointers at the seam.
        Page *original, *current, *next, *previous;
        LossMemory::Converter converter;
        int state = 0, requested = -1, len = 0, head = 0, generation = 0;
        int restore = 0, undo = 0, undoGeneration = 0;
        bool added = false, fresh = true, canUndo = false, aging = false;
        // Finite ramps land on the exact target. A new move starts at
        // the current sample, independently of the host's block size.
        struct Ramp {
            float value=0, target=0;
            int left=0;
            void set(float v,bool first) {
                if (first) value=target=v;
                else if (target!=v) { target=v; left=96; }
            }
            float step() {
                if (left && --left) value+=(target-value)/float(left+1);
                else value=target;
                return value;
            }
        } level, balanceL, balanceR;
        float peak = 0, panL = 1, panR = 1;
        float lastL=0, lastR=0, fromL=0, fromR=0;
        int fade=0;
        bool audible=false, restart=false;
        void blend(bool on,float l,float r,float& sumL,float& sumR) {
            if (on!=audible || restart) {
                audible=on; restart=false;
                fade=96; fromL=lastL; fromR=lastR;
            }
            if (fade) {
                const float t=float(--fade)/96;
                l+=t*(fromL-l); r+=t*(fromR-r);
            }
            sumL+=lastL=l; sumR+=lastR=r;
        }
        int capacity = 0;
        void balance(float pan) {
            if (pan == 0) { panL = panR = 1; return; }
            const double angle = (std::clamp(pan,-100.f,100.f)+100.) * .007853981633974483;
            panL = pan >= 100 ? 0 : float(1.4142135623730951*s88m::cos(angle));
            panR = float(1.4142135623730951*s88m::sin(angle));
        }
        void controls(const float* p) {
            const int mode = std::clamp(int(std::round(p[0])), 0, 4);
            if (requested != mode) {
                requested = mode;
                if (!mode) { original->ring = {}; head = len = generation = 0; state = 0; added = canUndo = false; peak = 0; }
                else if (mode == 1 && !len) state = 5; // armed
                else if (len) {
                    if (state == 1) { // Finish early, without reading past the recording.
                        // Reproject the captured prefix. The first traversal
                        // replaces these estimates with exact peaks.
                        const auto before = original->ring;
                        for (size_t i=0;i<before.size();++i) original->ring[i]=before[i*head/len];
                        retrace = true;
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
                    restart=true; generation = head = 0; added = canUndo = false; state = 2;
                } else if (undo != int(p[11]) && canUndo) {
                    restart=true; std::swap(current, previous); added = canUndo = false; state = 2; head = 0;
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
        bool retrace = false;
        static float store(float x) {
            return std::round(x * 32767.f);
        }
        void tick(const float* p, const Clock& clk, double pos, float a, float b, float& left, float& right) {
            if (!state || state == 4 || !clk.running) return;
            if (state == 5) {
                const double bar = std::max(1., clk.grid.bar), at = clk.grid.place(pos);
                if (at - bar * std::floor(at/bar) >= clk.inc16 + 1e-8) return;
                const int frames = int(std::round(std::round(std::clamp(p[1], 1.f, 64.f)) * 15. * clk.sr / std::max(1.,clk.bpm)));
                if (frames > capacity) return; // wait for provisioning or a faster clock
                len = std::max(64,frames);
                original->ring = {};
                retrace = false;
                head = 0; state = 1;
            }
            peak *= .9998f;
            if (state == 1) {
                (*original)[2*head] = store(a); (*original)[2*head+1] = store(b);
                original->trace(head,len);
                peak = std::max({peak,std::abs(a),std::abs(b)});
                if (++head == len) { state = 2; head = 0; }
                return;
            }
            if (!len) return;
            if (!head) { begin(p,clk.sr); next->ring = {}; }
            if (retrace) {
                const auto bin = head*192LL/len;
                if (!head || (head-1)*192LL/len != bin) original->ring[bin] = 0;
                original->trace(head,len);
                if (head+1 == len) retrace = false;
            }
            const auto* src = generation ? current : original;
            const int i = p[6] >= .5f ? len-1-head : head;
            const float gain = level.value;
            // A short ramp on playback only. Never multiply the edge into the next copy.
            const float edge = std::min(1.f, float(std::min(head,len-1-head)) / float(std::min(96,len/4)));
            const float x = (*src)[2*i] / 32768.f, y = (*src)[2*i+1] / 32768.f;
            left = x*gain*edge*balanceL.value; right = y*gain*edge*balanceR.value;
            peak = std::max({peak,std::abs(x),std::abs(y)});
            const bool dub = state == 3;
            LossMotion::Frame mod;
            if (aging && p[9] > 0) {
                const double rate = std::max(1.f,p[10]);
                mod.gain = 1 - .005 * std::clamp(p[9],0.f,100.f) * (1 - s88m::cos(6.283185307179586 * pos / rate));
            }
            for (int ch=0; ch<2; ++ch) {
                const int j = 2*head+ch;

                const auto v = aging ? converter.render<float>(*src,len,head,ch,mod) : (*src)[j];
                (*next)[j] = dub ? store(v / 32768.f * std::clamp(p[4],0.f,100.f)*.01f + (ch ? b : a)) : v;
            }
            next->trace(head,len);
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
    Deck decks[4];
    int engaged=0;
    float hot = 0;
    int hold = 0;
    // A dry overload alone cannot be fixed with deck faders. Measure the
    // wet contribution relative to the room left by the dry signal.
    void watch(float out, float loops, double sr) {
        if (std::abs(out)<1 || out*loops<=0) return;
        const float room=1-std::copysign(1.f,out)*(out-loops);
        if (room<=0) return;
        const float ratio=std::abs(loops)/room;
        if (ratio>=hot) { hot=ratio; hold=int(1.2*sr); }
    }
    static constexpr float knee = .89125094f;
    static float ceiling(float x) {
        const float excess = std::abs(x)-knee;
        if (excess <= 0) return x;
        return std::copysign(1.f - (1-knee)*(1-knee)/(excess+1-knee), x);
    }
public:
    static int chunks(double sr, const Song& song) {
        // A continuous tempo curve can fall between its written marks.
        double bpm = song.curve.on() || song.lilt.on() ? 60. : song.bpm;
        for (auto& change : song.tempo) bpm = std::min(bpm,change.second);
        return std::clamp(int(std::ceil(sr*960./std::max(60.,bpm)/chunk)),1,192);
    }
    static constexpr size_t pageBlock = 2*chunk*sizeof(float);
    int allocated() const { return ready.load(); }
    void provision(int n) {
        const int old = allocated();
        if (n <= old) return;
        for (auto& page : pages) for (int i=old;i<n;++i)
            page.blocks[i] = std::make_unique<float[]>(2*chunk);
        ready.store(n);
    }
    explicit Looplab(int n) {
        provision(n);
        auto* page = pages;
        for (auto& d : decks) {
            d.original = page; d.current = page+1;
            d.next = page+2; d.previous = page+3;
            page += 4;
        }
    }
    void picture(LoopPicture& out) const {
        out.hot = hot;
        for (int i=0;i<4;++i) {
            const auto& d = decks[i];
            const auto& ring = (d.generation ? d.current : d.original)->ring;
            if (out.rings[i] != ring) {
                out.rings[i] = ring;
                ++out.version[i];
            }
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
        const int capacity = allocated()*chunk;
        for (int k=0;k<4;k++) {
            auto& d=decks[k];
            d.balance(s.p[48+k]);
            d.balanceL.set(d.panL,d.fresh);
            d.balanceR.set(d.panR,d.fresh);
            d.level.set(std::clamp(s.p[12*k+5],0.f,150.f)*.01f,d.fresh);
            d.controls(s.p + 12*k);
            d.capacity = capacity;
        }
        hold = std::max(0,hold-n);
        if (!clk.running || !hold) hot = 0;
        for (int i=0;i<n;i++) {
            float l=0,r=0;
            bool playing = false;
            for (int k=0;k<4;k++) {
                auto& d = decks[k];
                // tick may finish recording on this sample.
                const bool on=clk.running && (d.state==2 || d.state==3);
                playing |= on;
                d.level.step(); d.balanceL.step(); d.balanceR.step();
                float x=0,y=0;
                d.tick(s.p + 12*k, clk, clk.pos16 + i*clk.inc16, left[i],right[i],x,y);
                d.blend(on,x,y,l,r);
            }
            wet += slide*(target-wet);
            if (target == 0 && wet<1e-5f) wet=0;
            engaged=std::clamp(engaged+(playing?1:-1),0,96);
            if (wet==0 || !engaged) continue;
            // The deck fades already weight the wet sum. Return the dry
            // path at the same speed, including the last deck stopping.
            const float amount=float(engaged)/96;
            const auto mix=[&](float dry,float loops) {
                const float out=dry+wet*(loops-amount*dry);
                watch(out,loops*wet,clk.sr);
                const float limited=ceiling(out);
                if (engaged==96 && wet>=.01f) return limited;
                // Fade the knee back to the dry waveform. Even during
                // the transition a loop must not introduce a new over.
                const float bound=std::max(1.f,std::abs(dry));
                const float faded=out+amount*std::min(1.f,100*wet)*(limited-out);
                return std::clamp(faded,-bound,bound);
            };
            left[i]=mix(left[i],l); right[i]=mix(right[i],r);
        }
    }
};
} // namespace s88
