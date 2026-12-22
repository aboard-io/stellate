// The machine's takes in floating point (docs/machine/recording.md 44.8; Take.h): put in a piece at a time, recorded.
#include "Studio.h"
#include <algorithm>
#include <cmath>

namespace s88 {

long Studio::takeRoom() const {
    long used = 0;
    for (const auto& kv : med.items) if (kv.second.wave) used += kv.second.bytes();
    for (const auto& kv : takesOpen) if (kv.second.second) used += (kv.second.second->frames() / Take::partFrames + 1) * Take::partFrames * 8;
    return std::max(0L, takeBytesMost - used);
}

int Studio::addWave(std::shared_ptr<const Take> w, const std::string& name, double bpm) {
    if (!w || w->n < 1) return -1;
    Media m;
    m.name = name.empty() ? "TAKE" : name.substr(0, 40);
    m.bpm = bpm;
    m.rate = w->rate;
    m.wave = std::move(w);
    const int id = med.add(std::move(m));
    ++mediaVer;
    return id;
}

int Studio::takePut(int id, const Json& meta, const float* x, size_t frames) {
    if (id < 0 || (x == nullptr && frames > 0)) return -1;
    const bool more = meta["more"].integer(0) != 0, open = meta["open"].integer(0) != 0;
    if (!more) {
        const double rate = meta["rate"].num(48000);
        if (!(rate >= 1000 && rate <= 384000) || takesOpen.size() >= 16) return -1;
        if (id == 0) { id = med.next++; }
        else med.next = std::max(med.next, id + 1);
        Media m;
        m.id = id;
        m.name = meta["name"].str("TAKE").substr(0, 40);
        m.bpm = std::clamp(meta["bpm"].num(0), 0.0, 400.0);
        m.rate = int(std::lround(rate));
        takesOpen[id] = { m, std::make_unique<TakeWriter>(m.rate) };
    }
    const auto it = takesOpen.find(id);
    if (it == takesOpen.end()) return -1;
    TakeWriter& w = *it->second.second;
    const long secs = long(w.frames() + long(frames)) / std::max(1, it->second.first.rate);
    bool ok = secs <= takeSecsMost && long(frames) * 8 <= takeRoom();
    if (ok) try { w.add(x, long(frames)); } catch (const std::bad_alloc&) { ok = false; }
    if (!ok || (!open && w.frames() < 1)) { takesOpen.erase(it); return -1; }
    if (open) return id;
    Media m = it->second.first;
    m.wave = w.done();
    takesOpen.erase(it);
    med.put(std::move(m));
    ++mediaVer;
    publish();
    return id;
}

} // namespace s88
