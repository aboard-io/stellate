#include "NetInsert.h"
#include "FxPack.h"
#include "Insert.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

struct NetInsert::Host {
    std::shared_ptr<const graph::Program> prog;
    graph::Runtime run; std::unique_ptr<graph::Shared> shared;
    int note = -1; bool begun = false, held = false; float rise = 0; uint64_t now = 0;
};

NetInsert::NetInsert() = default;
void NetInsert::forget() { delete old.exchange(nullptr, std::memory_order_acq_rel); }
NetInsert::~NetInsert() { delete made.exchange(nullptr); delete old.exchange(nullptr); }

void NetInsert::provision(InsertSlot& s, double sr) {
    if (!s.net || s.net->empty()) return;
    const graph::Checked c = graph::check(*s.net);
    if (!c.ok) return; // (net.check says why)
    s.netNum = c.num; s.netKey = std::hash<std::string>()(c.prog->key);
    if (key == c.prog->key && std::fabs(rate - sr) < 1e-9) return;
    delete old.exchange(nullptr, std::memory_order_acq_rel);
    auto h = std::make_unique<Host>(); h->prog = c.prog;
    std::string why;
    if (!h->run.build(*h->prog, sr, false, &why)) return;
    h->run.always = true; h->run.reset();
    if (h->prog->anyShared) { h->shared = std::make_unique<graph::Shared>(); if (!h->shared->build(*h->prog, sr, &why)) return; h->run.attach(h->shared.get()); }
    key = c.prog->key; rate = sr;
    delete made.exchange(h.release(), std::memory_order_acq_rel);
}

bool NetInsert::process(const InsertSlot& s, const float* L, const float* R, float* OL, float* OR, int n, const Clock& clk, const FxCtx& c) {
    if (Host* h = made.load(std::memory_order_acquire)) // (taken up when the last one can be handed back)
        if (old.load(std::memory_order_acquire) == nullptr && made.compare_exchange_strong(h, nullptr, std::memory_order_acq_rel)) { old.store(host.release(), std::memory_order_release); host.reset(h); }
    if (!host) return false;
    Host& h = *host;
    const bool mine = s.netNum && int(s.netNum->row[0].size()) == h.prog->nums && s.netNum->data.size() == h.prog->slots.size() && std::hash<std::string>()(h.prog->key) == s.netKey;
    if (!h.begun && !mine) return false;
    const int note = c.note >= 0 ? c.note : h.begun ? h.note : 60;
    graph::Context k; k.num = mine ? s.netNum.get() : nullptr;
    k.key = note; const double pitch = c.tune != nullptr && note >= 0 && note < 128 ? double(c.tune[note]) : double(note);
    k.hz = 440 * s88m::pow(2.0, (pitch - 69) / 12);
    k.held = c.note < 0 || c.held; k.vel = c.note < 0 ? 1.f : std::min(1.f, std::max(0.f, c.velocity));
    for (int i = 0; i < 3; ++i) k.knob[i] = std::min(1.f, std::max(0.f, s.p[i] / 100));
    for (int i = 0; i < 12; ++i) k.knob[3 + i] = std::min(1.f, std::max(0.f, s.p[4 + i] / 100));
    k.song.grid=clk.grid;
    k.song.tune=c.tune;
    k.song.bpm = clk.bpm; k.song.step = clk.inc16 / 4; k.song.running = clk.running;
    const float up = float(1 / (.01 * rate));
    for (int i = 0; i < n; i += 16) {
        const int m = std::min(16, n - i);
        k.n = m; k.now = h.now; k.song.beat = (clk.pos16 + clk.inc16 * i) / 4; k.track = c.side ? c.side + i : nullptr;
        if (!h.begun || note != h.note || (k.held && !h.held)) { // (a new note: what is a player's goes on)
            unit::NoteOn on; on.hz = k.hz; on.key = note; on.vel = k.vel; on.seed = c.seed; on.slur = h.begun;
            h.run.start(on, k); h.begun = true; h.note = note;
        }
        h.held = k.held;
        h.run.control(k);
        for (int j = i; j < i + m; ++j) { float l = 0, r = 0; h.run.tick((L[j] + R[j]) * .5f, l, r); h.rise = std::min(1.f, h.rise + up); OL[j] = l * h.rise; OR[j] = r * h.rise; }
        if (h.shared) { float a[16] = {}, b[16] = {}; h.shared->render(k, a, b, m); for (int j = 0; j < m; ++j) { OL[i + j] += a[j] * h.rise; OR[i + j] += b[j] * h.rise; } }
        h.now += uint64_t(m);
    }
    return true;
}

} // namespace s88
