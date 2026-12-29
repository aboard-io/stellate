// The machine's takes (docs/machine/recording.md 44.12; Take.h): put in whole or a piece at a time.
#include "Studio.h"
#include <algorithm>
#include <cmath>

namespace s88 {

long Studio::takesUsed() const {
    long used = sung.bytes();
    for (const auto& kv : med.items) if (kv.second.take && !away(kv.first)) used += kv.second.bytes();
    for (const auto& kv : takesOpen) if (kv.second.second) used += ((kv.second.second->frames() + Take::partFrames - 1) / Take::partFrames) * Take::partFrames * kv.second.second->frameBytes();
    return used;
}
long Studio::takeRoom() const { return std::max(0L, std::min(takeBytesMost - takesUsed(), long(std::min(heap::room(), size_t(1) << 30)))); }

int Studio::addTake(TakePtr take, const std::string& name, double bpm) {
    if (!take || take->n < 1) return -1;
    Media m;
    m.name = name.empty() ? "TAKE" : name.substr(0, 40);
    m.bpm = bpm;
    m.take = std::move(take);
    const int id = med.add(std::move(m));
    ++mediaVer;
    return id;
}

int Studio::importAudioPcm(const float* x, size_t frames, int ch, double rate, const std::string& name) { // (at the file's own rate)
    const long need = long(frames) * 8;
    const size_t partBytes = size_t(Take::partFrames) * 8, want = std::max(size_t(need), partBytes);
    if (frames > 0 && double(frames) <= rate * takeSecsMost && takesUsed() + need <= takeBytesMost && (need > takeRoom() || !heap::fits(want, partBytes))) {
        eng->collectGarbage();
        letGo();
        if (need > takeRoom() || !heap::fits(want, partBytes)) heap::more(want, partBytes);
    }
    if (frames == 0 || !(rate >= 1000) || double(frames) > rate * takeSecsMost || double(need) > double(takeRoom())) { if (frames > 0) lack("take", name); return -1; }
    const size_t dot = name.find_last_of('.');
    TakePtr take = makeTake(x, frames, ch, rate);
    if (!take) lack("take", name);
    return addTake(std::move(take), dot != std::string::npos && dot > 0 ? name.substr(0, dot) : name);
}

void Studio::sungMade(int ticket, const SungStore::Sound& made) {
    if (sung.accept(ticket, made)) publish();
}

void Studio::sungNow(bool now) {
    sung.defer = !now;
    if (now && !sung.state()["making"].items().empty()) publish();
}

int Studio::takePut(int id, const Json& meta, const float* x, size_t frames) {
    if (id < 0 || (x == nullptr && frames > 0)) return -1;
    if (meta["away"].integer(0)) return takeAway(id, meta);
    if (sung.defer && meta.has("ticket")) {
        if (sung.accept(meta["ticket"].integer(0),meta["part"].integer(-1),x,frames)) publish();
        return id;
    }
    const bool more = meta["more"].integer(0) != 0, open = meta["open"].integer(0) != 0;
    if (!more) {
        const double rate = meta["rate"].num(48000);
        if (!(rate >= 1000 && rate <= 384000) || takesOpen.size() >= 16) return -1;
        if (id == 0) { id = med.next++; }
        else med.next = std::max(med.next, id + 1);
        Media m;
        m.id = id;
        m.name = meta["name"].str("TAKE").substr(0, 40);
        m.bpm = std::clamp(meta["bpm"].num(0), 0.0, BPM_MAX);
        takesOpen[id] = { m, std::make_unique<TakeWriter>(int(std::lround(rate)), meta["pack"].integer(0) != 0, meta["mono"].integer(0) != 0) };
    }
    const auto it = takesOpen.find(id);
    if (it == takesOpen.end()) return -1;
    TakeWriter& w = *it->second.second;
    // The open writer's last part is already in takesUsed(). Charge only
    // additional parts, at the stored width (also for mono and packed takes).
    const long spare = (Take::partFrames - w.frames() % Take::partFrames) % Take::partFrames;
    const long parts = (std::max(0L, long(frames) - spare) + Take::partFrames - 1) / Take::partFrames;
    const long partBytes = Take::partFrames * w.frameBytes(), need = parts * partBytes;
    bool ok = w.frames() + long(frames) <= long(w.rate()) * (takeSecsMost + 4);
    if (ok && need > 0) {
        if (need > takeRoom() || !heap::fits(need, partBytes)) {
            eng->collectGarbage();
            letGo();
        }
        ok = need <= takeBytesMost - takesUsed() && heap::more(need, partBytes);
    }
    ok = ok && w.add(x, long(frames));
    if (!ok || (!open && w.frames() < 1)) { if (!ok) lack("take", it->second.first.name); takesOpen.erase(it); return -1; }
    if (open) return id;
    Media m = it->second.first;
    m.take = w.done();
    takesOpen.erase(it);
    med.put(std::move(m));
    ++mediaVer;
    publish();
    // the song's tape, or that tape as worn, come back from storage after the song itself: on the page now
    const Json& tape = doc["tapeTable"]["tape"];
    if (tape.isObject() && (tape["media"].integer(0) == id || tape["worn"].integer(0) == id)) { tapeMedia = tapeWorn = 0; tapeKept = -1; tableFromSong(Json()); }
    return id;
}

} // namespace s88
