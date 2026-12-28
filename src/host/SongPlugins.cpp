#include "SongPlugins.h"
#include "PluginConsent.h"
#include "../stellate88/Files.h"
#include "../stellate88/Model.h"
#include <algorithm>
#include <cmath>
#include <cstdio>

namespace s88::host {
namespace {
std::string slotId(size_t i) { return "t" + std::to_string(i / size_t(maxPluginSlots)) + ".p" + std::to_string(i % size_t(maxPluginSlots)); }
bool same(const PluginSlotSpec& w, const std::string& id, PluginFormat f) { return w.pluginId == id && w.format == f; }

std::string base64(const std::vector<uint8_t>& x) {
    static const char* const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string s;
    s.reserve(x.size() / 3 * 4 + 4);
    for (size_t i = 0; i < x.size(); i += 3) {
        const uint32_t v = uint32_t(x[i]) << 16 | uint32_t(i + 1 < x.size() ? x[i + 1] : 0) << 8 | uint32_t(i + 2 < x.size() ? x[i + 2] : 0);
        s += abc[v >> 18];
        s += abc[(v >> 12) & 63];
        s += i + 1 < x.size() ? abc[(v >> 6) & 63] : '=';
        s += i + 2 < x.size() ? abc[v & 63] : '=';
    }
    return s;
}

std::string hereAs(const PluginSlotSpec& w) { return std::string(pluginFormatName(w.format)) + "\n" + w.pluginId + "\n" + w.name + "\n" + w.vendor; }

size_t bytesIn(const std::string& data) { // (its last few signs may be = and stand for nothing)
    return bytesInBase64(data.size(), size_t(std::count(data.end() - std::ptrdiff_t(std::min<size_t>(data.size(), 2)), data.end(), '=')));
}

const char* const lostState = "What it was set to is not on this Mac";
const char* const refusedState = "It would not take what it was set to";
const char* const unkept = "What it is set to could not be kept";

using Params = std::vector<std::pair<uint32_t, float>>;
const std::pair<uint32_t, float>* find(const Params& in, uint32_t id) {
    for (const auto& p : in) if (p.first == id) return &p;
    return nullptr;
}
bool holds(const Params& all, const Params& some) { // (every one of some is in all, whatever its value)
    return std::all_of(some.begin(), some.end(), [&](const auto& p) { return find(all, p.first) != nullptr; });
}
} // namespace

SongPlugins::SongPlugins(PluginHostManager& manager, StateStore& states) : mgr(manager), store(states) {
    ear->us = this;
    mgr.onState = [ear = ear](uint64_t who, const std::vector<uint8_t>& bytes) {
        const std::lock_guard<std::mutex> lock(ear->mu);
        if (ear->us != nullptr) ear->us->hear(who, bytes);
    };
    mgr.onWindow = [ear = ear](uint64_t who, const PluginWindowNews& n) {
        const std::lock_guard<std::mutex> lock(ear->mu);
        if (ear->us != nullptr) ear->us->hearWindow(who, n);
    };
}

void SongPlugins::hear(uint64_t who, const std::vector<uint8_t>& bytes) {
    {
        const std::lock_guard<std::mutex> lock(mu);
        const auto old = std::find_if(given.begin(), given.end(), [&](const Given& g) { return g.who == who; });
        if (old != given.end()) given.erase(old);
        given.push_back({ who, bytes, externalNow(), front().song });
    }
    due.notify_all();
}

void SongPlugins::hearWindow(uint64_t who, const PluginWindowNews& n) {
    const std::lock_guard<std::mutex> lock(mu);
    if (n.what == PluginWindowNews::Opened || n.what == PluginWindowNews::Closed) { windowed[who] = n.what == PluginWindowNews::Opened ? 0 : externalNow(); return; }
    // (of a setting under a hand only where it is now is of interest; a key counts each time)
    if (n.what == PluginWindowNews::Moved)
        for (auto& w : heard) if (w.first == who && w.second.what == n.what && w.second.id == n.id) { w.second = n; return; }
    if (heard.size() < 64) heard.push_back({ who, n }); // (nobody may be there to be told)
}

SongPlugins::~SongPlugins() {
    {
        const std::lock_guard<std::mutex> lock(mu);
        quitting = true;
    }
    due.notify_all();
    mgr.giveUp();
    for (auto& t : crew) t.join();
    {
        const std::lock_guard<std::mutex> lock(ear->mu);
        ear->us = nullptr;
    }
    mgr.onState = nullptr;
    mgr.onWindow = nullptr;
    if (next) past.push_back(next);
    past.push_back(now);
    for (const auto& x : past) for (size_t i = 0; i < x->at.size(); ++i) if (x->at[i].have.slot) mgr.unloadSlot(idOf(*x, i));
}

std::string SongPlugins::idOf(const Set& s, size_t i) { return slotId(i) + (s.generation > 0 ? "@" + std::to_string(s.generation) : std::string()); }

// ====================================================================== what the song wants
namespace {
// what the song has by hand that the plug-in has not been told. k: the macro it is, or -1
template <class H, class F> void turned(const PluginSlotSpec& w, const H& h, F&& f) {
    for (const auto& q : w.params) if (const auto* was = find(h.params, q.first); was == nullptr || was->second != q.second) f(-1, q.first, q.second);
    for (size_t k = 0; k < w.macroMap.size(); ++k)
        if (const auto& m = w.macroMap[k]; m.on && (w.macros[k] != h.macros[k] || !m.same(h.macroMap[k]))) f(int(k), m.id, m.at(w.macros[k]));
}
template <class H> bool anyTurned(const PluginSlotSpec& w, const H& h) {
    bool any = w.params != h.params;
    turned(w, h, [&](int, uint32_t, float) { any = true; });
    return any;
}
template <class H> void agreed(const PluginSlotSpec& w, H& h) { h.params = w.params; h.macros = w.macros; h.macroMap = w.macroMap; }
template <class H> void toldOne(const PluginSlotSpec& w, H& h, int k, uint32_t id, float v) {
    if (h.slot) h.slot->rest(id, v);
    const auto t = std::find_if(h.when.begin(), h.when.end(), [&](const auto& p) { return p.first == id; });
    if (t != h.when.end()) t->second = externalNow();
    else h.when.emplace_back(id, externalNow());
    if (k >= 0) {
        h.macroWhen[size_t(k)] = externalNow(); h.macros[size_t(k)] = w.macros[size_t(k)]; h.macroMap[size_t(k)] = w.macroMap[size_t(k)]; return; }
    const auto at = std::find_if(h.params.begin(), h.params.end(), [&](const auto& p) { return p.first == id; });
    if (at != h.params.end()) at->second = v;
    else h.params.emplace_back(id, v);
}
constexpr int64_t onItsWay = 250000000; // what the engine was told so lately may not have come to the plug-in yet
// Whether the song W still has something over the state that the plug-in's window has taken back since: a song that has heard
// of that state has it no more. laned: what lines of automation move
template <class H> bool over(const PluginSlotSpec& w, const H& h, const std::vector<uint32_t>& laned) {
    const auto lined = [&](uint32_t id) { return std::find(laned.begin(), laned.end(), id) != laned.end(); };
    for (const auto& [id, v] : h.params) {
        const auto told = std::find_if(h.when.begin(), h.when.end(), [id = id](const auto& x) { return x.first == id; });
        if (told != h.when.end() && told->second > h.heardAt - onItsWay) continue; // (it was turned after)
        if (const auto* const q = find(w.params, id); q != nullptr && q->second == v) return true;
    }
    for (size_t k = 0; k < h.follow.size(); ++k)
        if (h.follow[k] >= 0 && h.macroWhen[k] <= h.readAt - onItsWay && !lined(w.macroMap[k].id) && w.macros[k] == h.macros[k] && std::fabs(h.follow[k] - h.macros[k]) > 1e-4f) return true;
    return false;
}
bool holdsRef(const std::vector<std::string>& all, const std::string& ref) { return std::find(all.begin(), all.end(), ref) != all.end(); }
} // namespace

SongPlugins::Need SongPlugins::need(Place& p) const {
    if (p.busy) return Need::Nothing;
    Held& h = p.have;
    if (p.looking) return Need::Nothing; // (what is there may be the one)
    if (!p.wanted) return h.tried ? Need::Close : Need::Nothing;
    if (p.again || h.foreign || !h.tried || !same(p.want, h.pluginId, h.format)) return Need::Open;
    if (!h.slot || !h.slot->live || h.slot->live->health() != PluginState::Live) return Need::Nothing; // (it is asked for again by hand)
    // (back to how it opened: where that is not known, it is opened again. One that another song still plays is not touched:
    // this song gets one of its own)
    const Need back = h.shared || (p.want.stateRef.empty() && !h.first) ? Need::Open : Need::State;
    bool behind = false; // the song has not heard yet of what was done in its window
    if (p.want.stateRef == h.stateRef) {
        if (h.ahead && !h.before.empty() && over(p.want, h, p.laned)) behind = true; // (it came back to the very state that the song has, which the page is to hear all the same)
        else if (h.ahead) { // (the page has taken it, with where its macros were by then: the plug-in is there already. What the song has besides was turned since)
            h.ahead = false;
            h.params.clear();
            for (size_t k = 0; k < h.follow.size(); ++k) {
                const bool line = std::find(p.laned.begin(), p.laned.end(), p.want.macroMap[k].id) != p.laned.end();
                if (line) h.macros[k] = p.want.macros[k];
                else if (h.follow[k] >= 0 && h.macroWhen[k] <= h.readAt - onItsWay) h.macros[k] = h.follow[k];
            }
        }
    } else if (h.ahead && holdsRef(h.before, p.want.stateRef)) behind = true;
    else return back;
    if (!behind && !holds(p.want.params, h.params)) return back; // (one is set by hand no more: back to what the state has)
    if (anyTurned(p.want, h)) return h.shared ? Need::Open : Need::Params;
    return h.prepared != playing.turn ? Need::Prepare : Need::Nothing;
}

SongPlugins::Need SongPlugins::todo(const Set& s, Place& p) const {
    if (p.looking) return p.busy ? Need::Nothing : Need::Look;
    const Need n = need(p);
    return n == Need::Params && tell && &s == now.get() ? Need::Nothing : n; // (want() tells the engine of those)
}

// The page said what became of a state it was told of. From then on the song that comes is one that has heard of it, so if it has
// an older one after all, somebody went back to that
void SongPlugins::answered(Held& h) {
    if (h.no) h.ahead = false; // (back to what the song has)
    else if (!h.took.empty()) {
        if (h.took == h.stateRef) h.before.clear();
        else if (holdsRef(h.before, h.took)) h.before.erase(h.before.begin(), std::find(h.before.begin(), h.before.end(), h.took));
    }
    h.no = false;
    h.took.clear();
}

void SongPlugins::judge(Set& s) {
    PluginConsent* const c = mgr.consent;
    std::vector<PluginConsent::Wish> wishes;
    bool all = true;
    for (auto& p : s.at) {
        p.looking = false;
        p.word = PluginConsent::Word::Yes;
        if (p.there && c != nullptr) {
            const auto x = here.find(hereAs(p.want));
            p.looking = x == here.end();
            all = all && !p.looking;
            if (!p.looking) {
                wishes.push_back({ p.want.pluginId, p.want.stateRef, p.want.format, x->second });
                p.word = c->of(s.song, wishes.back());
            }
        }
        p.wanted = p.there && !p.looking && p.word == PluginConsent::Word::Yes; // (what may not open is as if the song did not have it, but for what the page is told)
    }
    if (all && !wishes.empty()) c->look(s.song, s.name, wishes); // (one question for the whole song, so it waits until each is found)
}

void SongPlugins::want(const Song& song, Generation g) {
    bool work = false;
    {
        const std::lock_guard<std::mutex> lock(mu);
        if (next && g.playing == next->generation) begin();
        if (front().generation != g.song) another(g.song, g.playing == g.song);
        Set& s = front();
        const bool other = s.song != song.uid; // (another song altogether: what was done to the last one is not for this)
        s.song = song.uid;
        s.name = song.name;
        for (auto& p : s.at) p.there = false;
        if (on) for (int t = 0; t < song.nTracks; ++t) for (const auto& q : song.tracks[size_t(t)].plugins) {
            Place& p = s.at[size_t(t * maxPluginSlots + q.slot)];
            p.there = true;
            p.want = q;
            p.laned.clear();
            for (const auto& l : song.tracks[size_t(t)].pluginLanes) if (l.slot == q.slot) p.laned.push_back(l.macro >= 0 ? q.macroMap[size_t(l.macro)].id : l.id);
        }
        judge(s);
        for (auto& p : s.at) {
            if (other && handled(p.have)) p.have.foreign = true;
            if (!p.busy) { if (other) p.have.ahead = false; answered(p.have); }
        }
        if (next) share(*now);
        moved(s);
        for (size_t i = 0; i < s.at.size(); ++i) {
            Place& p = s.at[i];
            if (tell && &s == now.get() && need(p) == Need::Params) { // (straight to the engine, with the next block)
                const Held was = p.have;
                int room = 32; // (a block has room for so many times four: the rest a thirtieth of a second later)
                turned(p.want, was, [&](int k, uint32_t id, float v) {
                    if (room > 0 && tell(int(i) / maxPluginSlots, int(i) % maxPluginSlots, id, v)) { --room; toldOne(p.want, p.have, k, id, v); }
                    else room = 0;
                });
                if (room > 0) agreed(p.want, p.have);
            }
            work = work || todo(s, p) != Need::Nothing;
        }
        work = work || !past.empty() || !given.empty() || std::any_of(spares.begin(), spares.end(), [t = externalNow()](const Spare& p) { return p.until < t; });
        if (work && crew.empty()) for (int i = 0; i < 3; ++i) crew.emplace_back([this] { this->work(); });
    }
    if (work) due.notify_all();
}

bool SongPlugins::handled(const Held& h) const {
    if (!h.slot || !h.slot->live) return false;
    const auto w = windowed.find(h.slot->live->serial);
    return w != windowed.end() && (w->second == 0 || externalNow() - w->second < 2000000000); // (it is half a second still before it tells)
}

// ---- a song that takes over at a bar
void SongPlugins::another(uint32_t generation, bool begun) {
    if (next) past.push_back(std::move(next)); // (it never played: another took its place)
    next = std::make_shared<Set>();
    next->generation = generation;
    next->song = now->song;
    if (begun) begin();
}

// what it wants just as the one before has it, it has from there
void SongPlugins::share(const Set& from) {
    for (size_t i = 0; i < next->at.size(); ++i) {
        Place& p = next->at[i];
        if (!p.wanted || p.busy || p.have.tried) continue;
        for (size_t n = 0; n < from.at.size(); ++n) {
            const Place& q = from.at[(i + n) % from.at.size()]; // (its own place first)
            const Held& h = q.have;
            if (q.busy || h.ahead || h.lost || (handled(h) && from.song != next->song) || !h.slot || !h.slot->live || !same(p.want, h.pluginId, h.format) || p.want.stateRef != h.stateRef || anyTurned(p.want, h)) continue;
            if (std::any_of(next->at.begin(), next->at.end(), [&](const Place& x) { return x.have.slot == h.slot; })) continue; // (for one place each)
            p.have = h;
            p.have.shared = true;
            mgr.put(idOf(*next, i), h.slot);
            break;
        }
    }
}

void SongPlugins::begin() {
    past.push_back(std::move(now));
    now = std::move(next);
    for (auto& p : now->at) p.have.shared = false;
}

// closes what songs that have gone had open (one that the song that plays has too is only let go of)
bool SongPlugins::sweep(std::unique_lock<std::mutex>& lock) {
    if (const auto old = std::find_if(spares.begin(), spares.end(), [t = externalNow()](const Spare& p) { return p.until < t; }); old != spares.end()) { // (the song never took it)
        const Spare its = std::move(*old);
        spares.erase(old);
        lock.unlock();
        its.h.slot->live->giveUp();
        lock.lock();
        return true;
    }
    const auto x = std::find_if(past.begin(), past.end(), [](const auto& s) { return std::none_of(s->at.begin(), s->at.end(), [](const Place& p) { return p.busy; }); });
    if (x == past.end()) return false;
    auto s = std::move(*x);
    past.erase(x);
    ++keeping;
    lock.unlock();
    for (size_t i = 0; i < s->at.size(); ++i) if (s->at[i].have.slot) mgr.unloadSlot(idOf(*s, i));
    s.reset();
    lock.lock();
    --keeping;
    due.notify_all();
    return true;
}

// Tracks were put in another order, or one went: the plug-ins go along, instead of being closed and opened again
void SongPlugins::moved(Set& s) {
    auto& at = s.at;
    std::vector<size_t> changed;
    const auto right = [](const Place& p) { return p.wanted && same(p.want, p.have.pluginId, p.have.format); };
    const auto suits = [](const PluginSlotSpec& w, const Held& h) { return !h.foreign && same(w, h.pluginId, h.format) && (w.stateRef == h.stateRef || (h.ahead && holdsRef(h.before, w.stateRef))); };
    for (size_t i = 0; i < at.size(); ++i) {
        Place& p = at[i];
        if (!p.wanted || p.busy || right(p)) continue;
        for (size_t j = 0; j < at.size(); ++j) {
            Place& q = at[j];
            if (j == i || q.busy || !q.have.slot || right(q) || !suits(p.want, q.have)) continue;
            std::swap(p.have, q.have);
            for (const size_t k : { i, j }) if (std::find(changed.begin(), changed.end(), k) == changed.end()) changed.push_back(k);
            break;
        }
    }
    if (changed.empty()) return;
    std::vector<std::pair<std::string, std::shared_ptr<ExternalHostSlot>>> to;
    for (const size_t k : changed) to.emplace_back(idOf(s, k), at[k].have.slot);
    mgr.moveSlots(to);
}

void SongPlugins::follow(bool yes) {
    const std::lock_guard<std::mutex> lock(mu);
    on = yes;
    if (yes) begun = true;
}

void SongPlugins::play(double r, int b) {
    const std::lock_guard<std::mutex> lock(mu);
    if (r == playing.rate && b == playing.block) return;
    playing = { r, b, playing.turn + 1 };
    for (const auto& s : { now, next }) if (s) for (auto& p : s->at) if (p.have.slot && p.have.slot->live) p.have.slot->live->hold();
    due.notify_all();
}

void SongPlugins::again(int t, int k) {
    if (t < 0 || t >= numTracks || k < 0 || k >= maxPluginSlots) return;
    const std::lock_guard<std::mutex> lock(mu);
    Place& p = front().at[size_t(t * maxPluginSlots + k)];
    if (p.word == PluginConsent::Word::No && mgr.consent != nullptr) mgr.consent->again(front().song); // (the question, then)
    else p.again = true;
}

void SongPlugins::lookAgain() {
    const std::lock_guard<std::mutex> lock(mu);
    for (auto x = here.begin(); x != here.end();) x = x->second.empty() ? here.erase(x) : std::next(x); // (one that was not here may be. One that was is looked at just before it opens)
    for (auto& p : front().at) if (p.wanted && p.have.tried && (!p.have.slot || p.have.lost)) p.again = true;
}

// ====================================================================== the threads
// Its macros, over the state it was just given. The state may be the newer of the two: somebody turned the setting itself, in the
// plug-in's window. The song's macro was moved along then, as far as its range goes, so one that stands where the setting
// already puts it has nothing to say, and the state is left as it is; one that stands elsewhere was turned since, and is right
void SongPlugins::setMacros(const PluginSlotSpec& want, ExternalPluginInstance& p) {
    for (size_t k = 0; k < want.macroMap.size(); ++k) {
        const PluginMacroMap& m = want.macroMap[k];
        if (!m.on) continue;
        const float now = m.of(p.getParam(m.id));
        if (now >= 0 && std::fabs(now - want.macros[k]) > 1e-4f) p.setParam(m.id, m.at(want.macros[k]));
    }
}

void SongPlugins::learn(const Held& h, const std::vector<uint32_t>& except) {
    for (const auto& p : h.slot->live->parameters()) if (std::find(except.begin(), except.end(), p.id) == except.end()) h.slot->rest(p.id, p.value);
}

// The state the song names, or the one it opened with, and what was set by hand over it. Where the state is not to be had it does
// not stay as it was, which would be the sound of something else: it is as it opened, and says so. The song keeps the name
void SongPlugins::put(const Of& of, const std::string& id, const std::shared_ptr<ExternalHostSlot>& s) {
    const std::lock_guard<std::mutex> lock(mu);
    if (of == now || of == next) mgr.put(id, s); // (else it took too long: another song has its place, and this is closed with its own)
}

void SongPlugins::restore(const Of& of, const std::string& id, const Place& of_, Held& h, const Playing& at) {
    const PluginSlotSpec& want = of_.want;
    ExternalPluginInstance& p = *h.slot->live;
    std::vector<uint8_t> bytes;
    std::string why;
    if (!want.stateRef.empty() && !store.get(want.stateRef, bytes)) why = lostState;
    p.pause(true); // (no block between the state and what goes over it; nor one that moves a setting before it is read)
    if (!bytes.empty() && !p.setState(bytes)) why = refusedState;
    const bool first = want.stateRef.empty() || !why.empty();
    const bool well = !first || (h.first && p.setState(*h.first));
    if (well) {
        for (const auto& [k, v] : want.params) p.setParam(k, v);
        setMacros(want, *h.slot->live);
        learn(h, {});
    }
    p.pause(false);
    if (!well) { // (how it opened is not known: another)
        open(of, id, want, h, false, at);
        return;
    }
    h.why = why;
    h.lost = !why.empty();
    h.stateRef = want.stateRef;
    agreed(want, h);
    h.ahead = false;
    h.setAt = externalNow();
    h.slot->restated();
}

// one that was opened for this (canPlay), with what was turned since
bool SongPlugins::spareFor(const PluginSlotSpec& want, Held& h, const Playing& at) {
    {
        const std::lock_guard<std::mutex> lock(mu);
        const auto x = std::find_if(spares.begin(), spares.end(), [&](const Spare& s) {
            return same(want, s.h.pluginId, s.h.format) && s.h.stateRef == want.stateRef && holds(want.params, s.h.params) && s.h.slot->live->health() == PluginState::Live; });
        if (x == spares.end()) return false;
        h = std::move(x->h);
        spares.erase(x);
    }
    if (h.prepared != at.turn) h.slot->live->prepare(at.rate, at.block);
    h.prepared = at.turn;
    const Held was = h;
    turned(want, was, [&](int k, uint32_t q, float v) { h.slot->live->setParam(q, v); toldOne(want, h, k, q, v); });
    agreed(want, h);
    h.slot->know(h.slot->live->parameters());
    h.setAt = externalNow();
    return true;
}

// Whether it plays, and is not only open: silence is put through it for a moment, block after block, until three in a row came
// back in time, and what came is numbers.
// (Nobody else has it yet, so this thread may do what the audio thread does)
bool SongPlugins::plays(ExternalPluginInstance& p, const Playing& at) {
    const int n = std::clamp(at.block, 1, 4096);
    std::vector<float> none(size_t(n), 0.f), l = none, r = none;
    ExternalBlock b;
    for (auto& x : b.in) x = none.data();
    b.out[0] = l.data();
    b.out[1] = r.data();
    b.frames = n;
    const auto pace = std::chrono::nanoseconds(int64_t(1e9 * n / std::max(at.rate, 8000.0)));
    int first = 4, well = 0; // (the first blocks have nothing to wait for: what comes out is from before them)
    const int64_t began = externalNow(), least = began + 120000000, until = began + 3000000000;
    while (externalNow() < until && p.health() == PluginState::Live) {
        const bool came = p.process(b);
        if (first > 0) --first;
        else well = came ? well + 1 : 0;
        if (well > 0 && !std::all_of(l.begin(), l.end(), [](float x) { return std::isfinite(x); })) return false;
        if (well > 0 && !std::all_of(r.begin(), r.end(), [](float x) { return std::isfinite(x); })) return false;
        if (well >= 3 && externalNow() > least) return p.health() == PluginState::Live;
        std::this_thread::sleep_for(pace);
    }
    return false;
}

Json SongPlugins::canPlay(const Json& plugins) {
    Json out = Json::object(), song = Json::object(), tracks = Json::array(), track = Json::object();
    const auto no = [&](const std::string& why) { out.set("why", why); return out; };
    track.set("extPlugins", plugins);
    tracks.push(track);
    song.set("tracks", tracks);
    const std::unique_ptr<const Song> s(new Song(songFromJson(song))); // (made where it stays: a song is larger than a thread's stack)
    std::vector<PluginSlotSpec> all;
    if (s->nTracks > 0) for (const auto& p : s->tracks[0].plugins) if (!p.bypass) all.push_back(p);
    std::string uid, name;
    Playing at;
    {
        const std::lock_guard<std::mutex> lock(mu);
        uid = front().song;
        name = front().name;
        at = playing;
    }
    if (mgr.consent != nullptr) {
        std::vector<PluginConsent::Wish> wishes;
        for (const auto& w : all) wishes.push_back({ w.pluginId, w.stateRef, w.format, mgr.programsOf(w) });
        if (!mgr.consent->agreed(uid, name, wishes)) return no("You chose not to open it in this song");
    }
    std::vector<Spare> made;
    for (const auto& w : all) {
        const std::string of = (w.name.empty() ? w.pluginId : w.name) + ": ";
        PluginSlotSpec spec;
        const auto is = mgr.find(w, spec);
        if (is != PluginHostManager::Found::Yes) return no(of + (is == PluginHostManager::Found::MayNot ? "It was changed while you were asked" : "It is not on this Mac"));
        Held h;
        if (!make(w, spec, h, {}, false, at)->live || h.lost) return no(of + (h.why.empty() ? "It did not open" : h.why));
        if (!plays(*h.slot->live, at)) return no(of + (h.slot->live->trouble().empty() ? "It opened, but does not play" : h.slot->live->trouble()));
        h.slot->know(h.slot->live->parameters());
        made.push_back({ std::move(h), externalNow() + 20000000000 });
    }
    for (const auto& m : made) if (m.h.slot->live->health() != PluginState::Live) return no(m.h.slot->spec.name + ": " + m.h.slot->live->trouble()); // (while the others were opened)
    {
        const std::lock_guard<std::mutex> lock(mu);
        for (auto& m : made) spares.push_back(std::move(m));
    }
    out.set("ok", 1);
    return out;
}

void SongPlugins::open(const Of& of, const std::string& id, const PluginSlotSpec& want, Held& h, bool again, const Playing& at) {
    const Held was = std::move(h);
    h = {};
    PluginSlotSpec spec;
    if (const auto is = mgr.find(want, spec); is != PluginHostManager::Found::Yes) {
        mgr.unloadSlot(id);
        if (is == PluginHostManager::Found::MayNot) { // (it is another than was agreed to: it is found again as it is now, and asked about)
            const std::lock_guard<std::mutex> lock(mu);
            here.erase(hereAs(want));
            judge(*of);
            return;
        }
        h.tried = true;
        h.pluginId = want.pluginId;
        h.format = want.format;
        h.stateRef = want.stateRef;
        agreed(want, h);
        h.why = "It is not on this Mac";
        return;
    }
    put(of, id, !again && spareFor(want, h, at) ? h.slot : make(want, spec, h, was, again, at));
}

// One as the song wants it. was, again: the same one once more, with the last state it gave, which may be newer than the song's
std::shared_ptr<ExternalHostSlot> SongPlugins::make(const PluginSlotSpec& want, PluginSlotSpec spec, Held& h, const Held& was, bool again, const Playing& at) {
    h.tried = true;
    h.pluginId = want.pluginId;
    h.format = want.format;
    h.stateRef = want.stateRef;
    agreed(want, h);
    const bool same = again && !was.lost && !was.foreign && !was.shared && was.slot && was.slot->live && was.pluginId == want.pluginId && (want.stateRef == was.stateRef || (was.ahead && holdsRef(was.before, want.stateRef)));
    if (same && was.slot->live->getState(spec.stateBlob)) {
        h.stateRef = was.stateRef;
        h.first = was.first;
        h.before = was.before;
        h.ahead = was.ahead;
        h.follow = was.follow;
    } else if (!want.stateRef.empty() && !store.get(want.stateRef, spec.stateBlob)) { h.lost = true; h.why = lostState; }
    spec.params = want.params;
    std::string error;
    bool refused = false;
    auto s = mgr.make(spec, { at.rate, at.block, false, {} }, &error, &refused);
    if (s->live && refused) { // (it may be half way into it: another, as it opens)
        h.lost = true;
        h.why = refusedState;
        h.stateRef = want.stateRef;
        h.ahead = false;
        spec.stateBlob.clear();
        s = mgr.make(spec, { at.rate, at.block, false, {} }, &error);
    }
    if (s->live) {
        if (!h.first && spec.stateBlob.empty() && want.params.empty()) { // (undo may want it)
            auto bytes = std::make_shared<std::vector<uint8_t>>();
            if (s->live->getState(*bytes)) h.first = std::move(bytes);
        }
        h.slot = s;
        setMacros(want, *h.slot->live);
        s->know(s->live->parameters());
        h.prepared = at.turn;
        h.setAt = externalNow();
    } else {
        h.why = error.empty() ? s->spec.lastError : error;
        h.failed = s->spec.state == PluginState::Crashed ? PluginState::Crashed : PluginState::Missing;
    }
    return s;
}

bool SongPlugins::ripe(uint64_t who) const {
    for (const auto& s : { now, next })
        if (s && std::any_of(s->at.begin(), s->at.end(), [&](const Place& p) { return p.busy && (p.opening || (p.have.slot && p.have.slot->live->serial == who)); })) return false;
    return true;
}

// what somebody did in a plug-in's own window: kept, and told to the page
void SongPlugins::keep(const Given& g) {
    std::shared_ptr<ExternalHostSlot> slot;
    std::array<PluginMacroMap, kMaxPluginMacros> maps;
    std::vector<uint32_t> laned, set; // set: what the song has over the state
    std::string plugin;
    PluginFormat format = PluginFormat::None;
    const auto its = [&](const Place& p) { return p.have.slot && p.have.slot->live && p.have.slot->live->serial == g.who; };
    {
        const std::lock_guard<std::mutex> lock(mu);
        if (g.song != front().song) return; // (it was done to another song)
        for (const auto& p : front().at) if (its(p) && !p.have.foreign && g.at > p.have.setAt) { slot = p.have.slot; maps = p.want.macroMap; laned = p.laned; plugin = p.have.pluginId; format = p.have.format; for (const auto& q : p.have.params) set.push_back(q.first); }
    }
    if (!slot) return; // (it is closed by now, or has been given another state since)
    const std::string ref = store.put(g.bytes);
    if (!ref.empty() && mgr.consent != nullptr) mgr.consent->made(plugin, format, ref); // (before the song has it: nobody is asked about their own turn of a knob)
    std::array<float, kMaxPluginMacros> follow; // (asked of the plug-in, which may take a moment: without the lock)
    for (size_t k = 0; k < follow.size(); ++k) follow[k] = maps[k].on ? maps[k].of(slot->live->getParam(maps[k].id)) : -1.f;
    auto list = slot->live->parameters();
    for (const uint32_t id : set) if (std::none_of(list.begin(), list.end(), [id](const auto& p) { return p.id == id; })) { // (one that does not list what it has is asked)
        list.push_back({});
        list.back().id = id;
        list.back().value = slot->live->getParam(id);
    }
    const int64_t read = externalNow();
    for (const auto& p : list) if (std::find(laned.begin(), laned.end(), p.id) == laned.end()) slot->rest(p.id, p.value);
    const std::lock_guard<std::mutex> lock(mu);
    for (auto& p : front().at) {
        Held& h = p.have;
        if (!its(p) || h.foreign) continue;
        if (ref.empty()) { h.why = unkept; continue; } // (it plays on as it is, and the song does not have it: that is said)
        if (h.why == unkept) h.why.clear();
        if (h.lost && ref != h.stateRef) h.why.clear();
        h.heardAt = g.at;
        h.readAt = read;
        // (one that the song turned at about that time, and that is elsewhere now, was turned in the window after: the state has it)
        for (auto& w : h.when) if (w.second > g.at - onItsWay && w.second <= read - onItsWay) {
            const auto* const told_ = find(h.params, w.first);
            const auto is = std::find_if(list.begin(), list.end(), [&](const auto& d) { return d.id == w.first; });
            if (told_ != nullptr && is != list.end() && std::fabs(is->value - told_->second) > (is->steps > 1 ? 0.5f / float(is->steps - 1) : 1e-3f)) w.second = 0;
        }
        h.follow = follow;
        if (ref == h.stateRef) {
            // The state that the song names already, and maybe with settings of the song's over it. One that stands where the song
            // put it, though this state has nothing of it, stays; one that stands elsewhere was put back in the window, and goes
            for (const auto& [id, v] : h.params) {
                const auto is = std::find_if(list.begin(), list.end(), [id = id](const auto& d) { return d.id == id; });
                if (is != list.end() && std::fabs(is->value - v) > (is->steps > 1 ? 0.5f / float(is->steps - 1) : 1e-3f)) continue;
                const auto w = std::find_if(h.when.begin(), h.when.end(), [id = id](const auto& x) { return x.first == id; });
                if (w != h.when.end()) w->second = g.at;
                else h.when.emplace_back(id, g.at);
            }
            if (!h.ahead && !over(p.want, h, p.laned)) continue;
        }
        if (!h.ahead) h.before.clear();
        if (!holdsRef(h.before, h.stateRef)) h.before.push_back(h.stateRef);
        h.stateRef = ref;
        h.ahead = true;
        h.lost = false;
        h.said = 0;
    }
}

void SongPlugins::work() {
    std::unique_lock<std::mutex> lock(mu);
    while (!quitting) {
        const auto g = std::find_if(given.begin(), given.end(), [&](const Given& x) { return ripe(x.who); });
        if (g != given.end() && keeping == 0) { // (one at a time: the last word is the last)
            const Given x = std::move(*g);
            given.erase(g);
            ++keeping;
            lock.unlock();
            keep(x);
            lock.lock();
            --keeping;
            due.notify_all();
            continue;
        }
        if (keeping > 0) { due.wait(lock); continue; }
        std::shared_ptr<Set> of;
        Need n = Need::Nothing;
        size_t i = 0;
        for (const auto& s : { now, next }) {
            if (!s || n != Need::Nothing) continue;
            for (i = 0; i < s->at.size() && (n = todo(*s, s->at[i])) == Need::Nothing;) ++i;
            of = s;
        }
        if (n == Need::Nothing) { if (!sweep(lock)) due.wait(lock); continue; }
        Place& p = of->at[i];
        Place at; // (its own copy: the song may want something else meanwhile)
        at.want = p.want;
        const bool again = p.again;
        const Playing as = playing;
        const std::string id = idOf(*of, i);
        Held h = p.have;
        p.busy = true;
        p.opening = n == Need::Open;
        p.again = p.again && n == Need::Look;
        std::vector<PluginProgram> programs;
        lock.unlock();
        switch (n) {
        case Need::Look: programs = mgr.programsOf(at.want); break;
        case Need::Open: open(of, id, at.want, h, again, as); break;
        case Need::Close: mgr.unloadSlot(id); h = {}; break;
        case Need::State: restore(of, id, at, h, as); break;
        case Need::Params: {
            const Held was = h;
            turned(at.want, was, [&](int k, uint32_t q, float v) { h.slot->live->setParam(q, v); toldOne(at.want, h, k, q, v); });
            agreed(at.want, h);
            break;
        }
        case Need::Prepare:
            h.slot->live->prepare(as.rate, as.block);
            h.prepared = as.turn;
            break;
        case Need::Nothing: break;
        }
        lock.lock();
        h.took = p.have.took; // (what the page said meanwhile)
        h.no = p.have.no;
        h.foreign = h.foreign || (p.have.foreign && n != Need::Open);
        std::swap(p.have, h);
        p.busy = p.opening = false;
        if (n == Need::Look) { here[hereAs(at.want)] = std::move(programs); judge(*of); }
        due.notify_all();
        lock.unlock(); // (the old one may be let go here, and that may take a moment)
        h = {};
        of.reset();
        lock.lock();
    }
}

// ====================================================================== what the page hears
Json SongPlugins::say(size_t i) const {
    const Place& p = front().at[i];
    const Held& h = p.have;
    Json o = Json::object();
    o.set("slotId", slotId(i));
    o.set("t", int(i) / maxPluginSlots);
    o.set("slot", int(i) % maxPluginSlots);
    PluginState s = PluginState::Empty;
    std::string why = h.why;
    if (p.looking) { o.set("state", std::string(pluginStateName(PluginState::Loading))); return o; }
    if (p.word != PluginConsent::Word::Yes) {
        o.set("state", p.word == PluginConsent::Word::No ? "Refused" : "Asked");
        return o;
    }
    if (p.opening || (p.wanted && !h.tried)) { s = PluginState::Loading; why.clear(); }
    else if (h.slot && h.slot->live) {
        s = h.slot->live->health();
        if (const std::string t = h.slot->live->trouble(); !t.empty()) why = t;
        o.set("name", h.slot->spec.name);
        o.set("latencySamples", h.slot->live->latencySamples());
        if (s == PluginState::Live && windowed.count(h.slot->live->serial) != 0 && windowed.at(h.slot->live->serial) == 0) o.set("window", 1);
    } else if (h.tried) s = h.failed;
    o.set("state", std::string(pluginStateName(s)));
    if (!why.empty()) o.set("error", why);
    return o;
}

Json SongPlugins::moveOf(size_t i) const { // a state for the song to take over
    const Held& h = front().at[i].have;
    Json s = Json::object();
    s.set("t", int(i) / maxPluginSlots);
    s.set("slot", int(i) % maxPluginSlots);
    s.set("pluginId", h.pluginId);
    s.set("serial", double(h.slot->live->serial));
    s.set("song", front().song);
    Json before = Json::array();
    for (const auto& b : h.before) before.push(b);
    s.set("before", before);
    s.set("stateRef", h.stateRef);
    Json moved = Json::array();
    for (size_t k = 0; k < h.follow.size(); ++k) {
        if (h.follow[k] < 0) continue;
        Json m = Json::object();
        m.set("index", int(k));
        m.set("value", double(h.macroWhen[k] > h.readAt - onItsWay ? h.macros[k] : h.follow[k]));
        m.set("was", double(h.macros[k]));
        moved.push(m);
    }
    s.set("macros", moved);
    Json params = Json::array();
    for (const auto& [id, v] : h.params) {
        const auto w = std::find_if(h.when.begin(), h.when.end(), [id = id](const auto& x) { return x.first == id; });
        Json one = Json::array();
        one.push(double(id));
        one.push(double(v));
        one.push(w != h.when.end() && w->second > h.heardAt - onItsWay ? 1 : 0);
        params.push(one);
    }
    s.set("params", params);
    return s;
}

Json SongPlugins::all() const {
    const std::lock_guard<std::mutex> lock(mu);
    const auto& at = front().at;
    Json out = Json::object(), slots = Json::array();
    for (size_t i = 0; i < at.size(); ++i) if (at[i].there || at[i].wanted || at[i].have.tried || at[i].word != PluginConsent::Word::Yes) slots.push(say(i));
    out.set("slots", slots);
    Json states = Json::array();
    for (size_t i = 0; i < at.size(); ++i) if (at[i].have.ahead && at[i].wanted && at[i].have.slot) states.push(moveOf(i));
    out.set("states", states);
    return out;
}

Json SongPlugins::collect() {
    std::vector<std::shared_ptr<ExternalHostSlot>> open;
    {
        const std::lock_guard<std::mutex> lock(mu);
        for (const auto& p : front().at) {
            const auto& s = p.have.slot;
            if (p.wanted && s && s->live && s->live->health() == PluginState::Live) open.push_back(s);
        }
    }
    // (an Audio Unit's window says what it did up to a fifth of a second later: JUCE listens to it at that pace)
    const bool late = std::any_of(open.begin(), open.end(), [](const auto& s) { return s->spec.format == PluginFormat::AU; });
    if (late) std::this_thread::sleep_for(std::chrono::milliseconds(250));
    std::string why;
    for (const auto& s : open) if (!s->live->tellNow() && why.empty()) why = s->spec.name + ": it did not say what it is set to";
    {
        std::unique_lock<std::mutex> lock(mu);
        const bool kept = due.wait_for(lock, std::chrono::seconds(30), [&] { return quitting || (given.empty() && keeping == 0); });
        if (!kept && why.empty()) why = "The plug-ins are not ready";
        for (const auto& p : front().at) if (p.wanted && p.have.slot && p.have.why == unkept && why.empty()) why = p.have.slot->spec.name + ": " + unkept;
    }
    Json out = all();
    if (!why.empty()) out.set("why", why);
    return out;
}

Json SongPlugins::news() {
    const std::lock_guard<std::mutex> lock(mu);
    auto& at = front().at;
    Json out = Json::object(), slots = Json::array(), states = Json::array();
    const int64_t t = externalNow();
    for (size_t i = 0; i < at.size(); ++i) {
        Place& p = at[i];
        const bool none = !p.wanted && !p.looking && !p.have.tried && p.word == PluginConsent::Word::Yes; // (one that may not open is told of as well)
        if (none && told[i].empty()) continue;
        const bool gone = none && !p.busy;
        const Json now_ = say(i);
        if (const std::string text = now_.dump(); text != told[i]) { slots.push(now_); told[i] = gone ? std::string() : text; }
        Held& h = p.have;
        if (!h.ahead || p.busy || !p.wanted || !h.slot || !h.took.empty() || h.no || (h.said != 0 && (h.before.empty() || t - h.said < 2000000000))) continue; // (every two seconds until the page has said something)
        h.said = t;
        states.push(moveOf(i));
    }
    Json windows = Json::array();
    for (const auto& [who, n] : heard) for (size_t i = 0; i < at.size(); ++i) {
        if (!at[i].have.slot || !at[i].have.slot->live || at[i].have.slot->live->serial != who) continue;
        Json w = windowToJson(n);
        w.set("slotId", slotId(i));
        windows.push(w);
    }
    heard.clear();
    if (slots.size() == 0 && states.size() == 0 && windows.size() == 0) return Json();
    out.set("slots", slots);
    out.set("states", states);
    if (windows.size() > 0) out.set("windows", windows);
    return out;
}

Json SongPlugins::callBridge(const std::string& cmd, const Json& args, bool& handled) {
    handled = true;
    const Json& a = args[0];
    Json out = Json::object();
    out.set("ok", true);
    if (cmd == "host.follow") {
        follow(a.isObject() ? a["on"].num(1) != 0 : a.num(1) != 0);
        return out;
    }
    if (cmd == "host.slots") return all();
    if (cmd == "host.collectStates") return collect();
    if (cmd == "host.canPlay") return canPlay(a["plugins"]);
    // of an open one: what it has to turn, and where each is now; one of them; and its maker's window
    if (cmd == "host.params" || cmd == "host.param" || cmd == "host.openEditor" || cmd == "host.closeEditor") {
        int t = -1, k = -1;
        std::shared_ptr<ExternalHostSlot> slot;
        if (std::sscanf(a["slotId"].str("").c_str(), "t%d.p%d", &t, &k) == 2 && t >= 0 && t < numTracks && k >= 0 && k < maxPluginSlots) {
            const std::lock_guard<std::mutex> lock(mu);
            slot = front().at[size_t(t * maxPluginSlots + k)].have.slot;
        }
        ExternalPluginInstance* const p = slot && slot->live && slot->live->health() == PluginState::Live ? slot->live.get() : nullptr;
        if (cmd == "host.params") return p != nullptr ? paramsToJson(p->parameters()) : Json::array();
        if (p == nullptr) {
            out.set("ok", false);
            out.set("error", "It is not open");
        } else if (cmd == "host.param") {
            const uint32_t id = uint32_t(a["id"].num(0));
            out.set("value", p->getParam(id));
            out.set("text", p->textOf(id));
        } else if (cmd == "host.closeEditor") p->closeWindow();
        else {
            std::string why;
            out.set("ok", p->openWindow(a["title"].str(""), a["unseen"].num(0) != 0, why));
            if (!why.empty()) out.set("error", why);
        }
        return out;
    }
    if (cmd == "host.tookStates") {
        const std::lock_guard<std::mutex> lock(mu);
        for (const auto& x : a["states"].items()) for (auto& p : front().at) {
            Held& h = p.have;
            if (!h.slot || !h.slot->live || double(h.slot->live->serial) != x["serial"].num(0)) continue;
            if (x["ok"].num(0) != 0) h.took = x["stateRef"].str("");
            else if (x["stateRef"].str("") == h.stateRef) h.no = true;
        }
        return out;
    }
    if (cmd == "host.reloadPlugin") {
        int t = -1, k = -1;
        std::sscanf(a["slotId"].str("").c_str(), "t%d.p%d", &t, &k);
        again(t, k);
        return out;
    }
    if (cmd == "host.statesOut") {
        Json list = Json::array();
        std::vector<uint8_t> bytes;
        size_t all = 0;
        for (const auto& ref : a["refs"].items()) {
            if (!store.get(ref.str(""), bytes) || (all += bytes.size()) > kMaxStates) continue; // (the page says which it did not get)
            Json s = Json::object();
            s.set("ref", ref.str(""));
            s.set("data", base64(bytes));
            list.push(s);
        }
        return list;
    }
    if (cmd == "host.statesHere") {
        Json here = Json::array();
        for (const auto& ref : a["refs"].items()) if (store.has(ref.str(""))) here.push(ref.str(""));
        return here;
    }
    if (cmd == "host.statesIn") {
        Json kept = Json::array(), damaged = Json::array(); // (in neither: it is well, but could not be kept)
        std::vector<uint8_t> bytes;
        for (const auto& s : a["states"].items()) { // (they came with a song: each is only what its name says it is)
            const std::string ref = s["ref"].str(""), data = s["data"].str("");
            const bool well = isStateName(ref) && bytesIn(data) <= kMaxState && decodeBase64(data, bytes) && stateName(bytes) == ref;
            if (!well) damaged.push(ref);
            else if (!store.put(bytes).empty()) kept.push(ref);
        }
        if (kept.size() > 0) lookAgain();
        out.set("kept", kept);
        out.set("damaged", damaged);
        return out;
    }
    handled = false;
    return Json();
}

bool SongPlugins::settled() const {
    const std::lock_guard<std::mutex> lock(mu);
    if (!given.empty() || keeping > 0 || !past.empty()) return false;
    for (const auto& s : { now, next }) if (s && !std::all_of(s->at.begin(), s->at.end(), [&](const Place& p) { Place q = p; return !p.busy && !p.looking && need(q) == Need::Nothing; })) return false;
    return true;
}

} // namespace s88::host
