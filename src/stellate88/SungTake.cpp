#include "SungTake.h"
#include "Audio.h"
#include "Maths.h"
#include <tuple>

namespace s88 {
namespace {
auto fields(const SungEdit& x) {
    return std::tie(x.a, x.b, x.start, x.end, x.was, x.shift, x.drift, x.vib, x.bend, x.gain, x.throat);
}
// A fixed note reaches this far past its ends, to blend with its neighbour.
long lap(int rate) {
    return long(rate) / 500;
}
long partLength(long n, size_t k) {
    return std::min(Take::partFrames, n - long(k) * Take::partFrames);
}
using Parts = std::map<size_t, std::vector<size_t>>;
Parts touched(const Edits& notes, const Take& t) {
    Parts parts;
    const long reach = lap(t.rate);
    for (size_t i = 0; i < notes.size(); ++i) {
        const auto& e = notes[i];
        auto add = [&](long a, long b) {
            for (long k = a >> Take::partBits; k <= ((b - 1) >> Take::partBits); ++k) {
                auto& v = parts[size_t(k)];
                if (v.empty() || v.back() != i) v.push_back(i);
            }
        };
        add(e.a, e.b);
        add(std::max(0L, e.start - reach), std::min(t.n, e.end + reach));
    }
    return parts;
}
std::shared_ptr<Take> copy(const Take& t) {
    auto out = std::make_shared<Take>(t);
    // A null replacement leaves the original packed loop part in use.
    if (!t.packed.empty()) out->parts.resize(t.count());
    return out;
}
// From 0 at an edge that meets untouched sound to 1 inside.
float envelope(long f, long a, long b, int rate, bool left = true, bool right = true) {
    float ramp = std::max(1.f, float(rate) * .003f), x = 1;
    if (left) x = std::min(x, float(f - a) / ramp);
    if (right) x = std::min(x, float(b - 1 - f) / ramp);
    return std::max(0.f, x);
}
float shift(const SungEdit& e, const intone::Curve& c, size_t i) {
    const float note = c.points[i].semis;
    float sum = 0, count = 0;
    // Averages of a sixth and a fifth of a second, one after the other:
    // between them they leave nothing of a vibrato from 4 to 7 Hz.
    for (size_t j = i > 36 ? i - 36 : 0; j < std::min(c.points.size(), i + 37); ++j) {
        long at = long(j) * c.hop;
        if (at < e.a || at >= e.b || c.points[j].period <= 0) continue;
        float w = std::min(1.f, float(37 - std::abs(long(j) - long(i))) / 33);
        sum += w * c.points[j].semis;
        count += w;
    }
    float slow = count > 0 ? sum / count : note;
    float onset = std::clamp(float(long(i) * c.hop - e.a) / float(24 * c.hop), 0.f, 1.f);
    float keep = e.bend + (e.drift - e.bend) * onset;
    return s88m::exp2((e.shift + (keep - 1) * (slow - e.was) + (e.vib - 1) * (note - slow)) / 12);
}

// Make only requested parts. Warm the grains from the start of each
// affected note so crossing a part boundary cannot change their phase.
bool render(const Take& t, const Edits& edits, const std::set<size_t>& dirty, const intone::Curve* curve, Take& out) {
    std::map<size_t, Take::Part> writes;
    for (size_t k : dirty) {
        long n = partLength(t.n, k);
        auto p = static_cast<float*>(std::calloc(size_t(n) * 2, sizeof(float)));
        if (!p) return false;
        out.parts[k] = writes[k] = Take::Part(p, std::free);
        long start = long(k) * Take::partFrames;
        if (t.packed.empty())
            std::copy_n(t.parts[k].get(), n * 2, p);
        else
            for (long f = 0; f < n; ++f)
                for (int ch = 0; ch < 2; ++ch) p[2 * f + ch] = t.at(start + f, ch);
    }
    auto each = [&](long a, long b, auto fn) {
        for (auto it = writes.lower_bound(size_t(a >> Take::partBits)); it != writes.end(); ++it) {
            long base = long(it->first) * Take::partFrames;
            if (base >= b) break;
            fn(std::max(a, base), std::min(b, base + Take::partFrames), base, it->second.get());
        }
    };
    // Clear the old positions before placing anything, including moves
    // across another edited note's old position.
    auto moved = [](const SungEdit& e) { return e.start != e.a || e.end != e.b; };
    for (size_t i = 0; i < edits.size(); ++i) {
        const auto& e = edits[i];
        bool left = !i || edits[i - 1].b != e.a || !moved(edits[i - 1]);
        bool right = i + 1 == edits.size() || edits[i + 1].a != e.b || !moved(edits[i + 1]);
        if (moved(e))
            each(e.a, e.b, [&](long a, long b, long base, float* p) {
                for (long f = a; f < b; ++f) {
                    float g = 1 - envelope(f, e.a, e.b, t.rate, left, right);
                    for (int ch = 0; ch < 2; ++ch) p[2 * (f - base) + ch] *= g;
                }
            });
    }
    auto read = [&](double at) {
        auto frame = [&](int64_t i) { return intone::Pair{t.at(long(i), 0), t.at(long(i), 1)}; };
        return at < 0 ? intone::Pair{0, 0} : intone::between(at, frame);
    };
    const long reach = lap(t.rate);
    for (size_t n = 0; n < edits.size(); ++n) {
        const auto& e = edits[n];
        // Notes sung in one breath blend straight into each other. Each has
        // grains of its own from just before it starts, whoever is beside
        // it, so a part made alone fits the parts made before.
        bool left = !n || edits[n - 1].end != e.start || edits[n - 1].b != e.a;
        bool right = n + 1 == edits.size() || edits[n + 1].start != e.end || edits[n + 1].a != e.b;
        double stretch = double(e.b - e.a) / double(e.end - e.start);
        bool resynth = stretch != 1 || e.shift != 0 || e.throat != 1 || e.drift != 1 || e.vib != 1 || e.bend != 1;
        intone::Shifter sh;
        long cursor = std::max(0L, e.start - reach);
        size_t last = size_t(-1);
        float ratio = 1;
        each(cursor, std::min(t.n, e.end + reach), [&](long a, long b, long base, float* p) {
            const long hop = curve ? curve->hop : 1;
            const size_t from = size_t((e.a + hop - 1) / hop), to = std::max(from, size_t((e.b - 1) / hop));
            for (long f = cursor; f < b; ++f) {
                double source = std::max(0., double(e.a) + double(f - e.start) * stretch);
                auto x = read(source);
                if (resynth && curve && !curve->marks.empty()) {
                    size_t i = std::min(size_t(source / double(hop)), curve->points.size() - 1);
                    float period = curve->points[i].period;
                    size_t inside = std::min(std::clamp(i, from, to), curve->points.size() - 1);
                    if (inside != last && curve->points[inside].period > 0) {
                        ratio = shift(e, *curve, inside);
                        last = inside;
                    }
                    auto near = [&](double at) {
                        at = source + (at - source) * stretch;
                        auto& marks = curve->marks;
                        auto it = std::lower_bound(marks.begin(), marks.end(), at);
                        if (it == marks.end()) return marks.back();
                        return it != marks.begin() && at - it[-1] < *it - at ? it[-1] : *it;
                    };
                    x = sh.run(double(f), source, period, ratio, e.throat, 1, 250.f / float(t.rate), read, near);
                }
                if (f < a) continue;
                float w = left ? envelope(f, e.start, e.end, t.rate, true, false)
                               : std::min(1.f, float(f - e.start + reach) / float(2 * reach));
                if (right) w = std::min(w, envelope(f, e.start, e.end, t.rate, false, true));
                float* y = p + 2 * (f - base);
                y[0] += w * (x.l * e.gain - y[0]);
                y[1] += w * (x.r * e.gain - y[1]);
            }
            cursor = b;
        });
    }
    return true;
}
bool needsCurve(const Edits& edits) {
    for (const auto& e : edits)
        if (e.shift != 0 || e.throat != 1 || e.drift != 1 || e.vib != 1 || e.bend != 1 || e.end - e.start != e.b - e.a)
            return true;
    return false;
}
} // namespace

bool SungEdit::operator==(const SungEdit& e) const {
    return fields(*this) == fields(e);
}

Edits sungEdits(const Json& j, long length) {
    Edits result;
    if (j["v"].num(0) != 1 || !j["notes"].isArray()) return result;
    long prev = 0, placed = 0;
    size_t n = 0;
    for (const auto& v : j["notes"].items()) {
        if (++n > 20000) break;
        if (!v["a"].isNumber() || !v["b"].isNumber() || !v["was"].isNumber()) continue;
        auto frame = [&](const char* key, long def) {
            return long(std::clamp(v[key].num(double(def)), 0., double(length)));
        };
        long a = frame("a", 0), b = frame("b", 0);
        long start = frame("start", a), end = frame("end", b);
        if (a < prev || b <= a || end <= start) continue;
        // A broken timing edit must not expand thousands of notes to
        // the full take. Keep destination intervals ordered too.
        if (start < placed) continue;
        placed = end;
        prev = b;
        auto get = [&](const char* key, float def, float lo, float hi) {
            return std::clamp(float(v[key].num(def)), lo, hi);
        };
        float was = get("was", 60, 0, 127), delta = get("to", was, 0, 127) - was;
        float d = get("drift", 100, 0, 100), vibrato = get("vib", 100, 0, 200), bend = get("bend", 100, 0, 100);
        float gain = get("gain", 0, -60, 24), throat = get("throat", 0, -12, 12);
        if (start == a && end == b && delta == 0 && d == 100 && vibrato == 100 && bend == 100 && gain == 0 &&
            throat == 0)
            continue;
        result.push_back({a, b, start, end, was, delta, d / 100, vibrato / 100, bend / 100, s88m::pow(10.f, gain / 20),
                          s88m::exp2(throat / 12)});
    }
    return result;
}

const intone::Curve& SungCache::get(const Media& m, intone::Progress progress) {
    for (const auto& h : heard)
        if (h.source.lock() == m.take) return *h.curve;
    const uint32_t hash = mediaHash(m);
    for (auto& h : heard)
        if (h.hash == hash) {
            h.source = m.take;
            return *h.curve;
        }
    if (heard.size() >= 4) heard.erase(heard.begin());
    heard.push_back({m.take, hash, std::make_shared<intone::Curve>(intone::listen(*m.take, progress))});
    return *heard.back().curve;
}

Json sungFind(SungCache& cache, const Media* m, const Json& opts, intone::Progress progress) {
    Json result = Json::object();
    if (!m || !m->take || m->frames() <= 0) {
        result.set("error", "The recording is missing.");
        return result;
    }
    long from = long(std::clamp(opts["from"].num(0), 0., double(m->frames())));
    long len = long(std::clamp(opts["len"].num(0), 0., double(m->frames() - from)));
    long end = len ? from + len : m->frames();
    const auto& c = cache.get(*m, progress);
    Json curve = Json::object(), semis = Json::array(), loud = Json::array(), notes = Json::array();
    double sure = 0, chords = 0;
    int count = 0, judged = 0;
    long first = (from + c.hop - 1) / c.hop;
    for (long i = first; i * c.hop < end && size_t(i) < c.points.size(); ++i) {
        const auto& p = c.points[size_t(i)];
        loud.push(p.loud);
        semis.push(p.period > 0 ? Json(p.semis) : Json());
        if (p.period > 0) {
            sure += p.sure;
            ++count;
        }
        // A chord often has no pitch at all, so it is asked everywhere.
        if (p.chords >= 0) {
            chords += p.chords;
            ++judged;
        }
    }
    for (auto& n : c.notes) {
        if (n.b <= from || n.a >= end) continue;
        Json note = Json::object();
        note.set("a", double(std::max(n.a, from)));
        note.set("b", double(std::min(n.b, end)));
        note.set("was", n.was);
        notes.push(std::move(note));
    }
    curve.set("from", double(first * c.hop));
    curve.set("hop", c.hop);
    curve.set("semis", std::move(semis));
    curve.set("loud", std::move(loud));
    result.set("ok", true);
    result.set("notes", std::move(notes));
    result.set("curve", std::move(curve));
    result.set("sure", sure / std::max(1, count));
    result.set("chords", chords / std::max(1, judged));
    if (progress) progress(100);
    return result;
}

void SungStore::begin(long room) {
    available = room;
    failed = false;
    for (auto& row : entries) row.second.used = false;
}
void SungStore::finish() {
    for (auto it = entries.begin(); it != entries.end();)
        if (!it->second.used)
            it = entries.erase(it);
        else
            ++it;
    // Keep the last checksum across worker uploads. The key holds no audio.
}
long SungStore::bytes() const {
    long total = 0;
    std::set<const float*> counted;
    for (auto& row : entries) {
        const auto& e = row.second;
        for (size_t k = 0; k < e.original->count(); ++k) {
            auto raw = e.original->packed.empty() ? e.original->parts[k].get() : nullptr;
            long charge = partLength(e.original->n, k) * 8;
            for (const auto& s : {e.playing.sound, Sound(e.staging)}) {
                auto part = s ? s->parts[k].get() : raw;
                if (part && part != raw && counted.insert(part).second) total += charge;
            }
            if (e.staging && e.todo.count(k)) total += charge;
        }
    }
    return total;
}

void SungStore::resolve(Clip& clip, const Media& m, int slot) {
    auto edits = sungEdits(*clip.sung, m.frames());
    if (edits.empty() || !m.take->here()) return; // (with the page still: the song is made ready again when it is here)
    Entry& e = entries[slot];
    if (e.original != m.take) {
        e = {};
        e.original = m.take;
    }
    e.used = true;
    e.media = m.id;
    if (e.playing.sound) clip.take = e.playing.sound;
    if (defer && e.ticket && e.next.edits == edits) return;
    // An edit can supersede a worker job before any part has arrived.
    if (e.staging) {
        for (size_t k = 0; k < m.take->count(); ++k) {
            auto raw = m.take->packed.empty() ? m.take->parts[k].get() : nullptr;
            auto old = e.playing.sound ? e.playing.sound->parts[k].get() : raw;
            auto next = e.staging->parts[k].get();
            if ((next != old && next != raw) || e.todo.count(k)) available += partLength(m.frames(), k) * 8;
        }
    }
    e.ticket = 0;
    e.next = {};
    e.staging.reset();
    e.todo.clear();
    if (edits == e.playing.edits) return;
    // Another clip may have it: one that was copied, or moved up a place.
    for (const auto& row : entries) {
        const auto& other = row.second;
        if (other.original != m.take || !other.playing.sound || !(other.playing.edits == edits)) continue;
        e.playing = Version(other.playing);
        clip.take = e.playing.sound;
        return;
    }

    auto old = touched(e.playing.edits, *m.take), changed = touched(edits, *m.take);
    auto out = copy(*m.take);
    long cost = 0;
    for (size_t k = 0; k < m.take->count(); ++k) {
        if (!changed.count(k)) continue;
        const auto& now = changed[k];
        const auto& before = old[k];
        if (e.playing.sound && std::equal(now.begin(), now.end(), before.begin(), before.end(),
                                          [&](size_t i, size_t j) { return edits[i] == e.playing.edits[j]; })) {
            out->parts[k] = e.playing.sound->parts[k];
        } else {
            e.todo.insert(k);
            cost += partLength(m.frames(), k) * 8;
        }
    }
    if (cost > available) {
        failed = true;
        return;
    }
    available -= cost;
    if (defer && !e.todo.empty()) {
        e.staging = out;
        e.next.edits = std::move(edits);
        e.request = *clip.sung;
        e.ticket = ++serial;
        e.sent = false;
        return;
    }
    auto curve = needsCurve(edits) ? &cache.get(m) : nullptr;
    if (!render(*m.take, edits, e.todo, curve, *out)) {
        failed = true;
        return;
    }
    e.playing = {out, std::move(edits)};
    clip.take = out;
}

Json SungStore::job() {
    for (auto& row : entries) {
        auto& e = row.second;
        if (!e.ticket || e.sent) continue;
        e.sent = true;
        Json job = Json::object(), parts = Json::array();
        job.set("ticket", e.ticket);
        job.set("media", e.media);
        job.set("sung", std::move(e.request));
        for (size_t k : e.todo) parts.push(int(k));
        job.set("parts", std::move(parts));
        return job;
    }
    return {};
}
Json SungStore::state() const {
    Json out = Json::object(), making = Json::array();
    std::set<int> ids;
    for (auto& row : entries)
        if (row.second.ticket) ids.insert(row.second.media);
    for (int id : ids) making.push(id);
    out.set("ready", ids.empty() && !failed);
    out.set("making", std::move(making));
    return out;
}
void SungStore::cancel(int ticket) {
    if (!ticket) return;
    for (auto& row : entries) {
        auto& e = row.second;
        if (e.ticket != ticket) continue;
        e.ticket = 0;
        e.staging.reset();
        e.todo.clear();
        e.next = {};
        failed = true;
    }
}
bool SungStore::waits(int ticket) const {
    for (const auto& row : entries)
        if (ticket && row.second.ticket == ticket) return true;
    return false;
}
bool SungStore::accept(int ticket, const Sound& made) {
    for (auto& row : entries) {
        auto& e = row.second;
        if (!ticket || e.ticket != ticket) continue;
        if (!made || made->n != e.original->n) {
            cancel(ticket);
            return false;
        }
        for (size_t k : e.todo) e.staging->parts[k] = made->parts[k];
        e.todo.clear();
        e.playing = {std::move(e.staging), std::move(e.next.edits)};
        e.ticket = 0;
        return true;
    }
    return false;
}
bool SungStore::accept(int ticket, int part, const float* data, size_t frames) {
    for (auto& row : entries) {
        auto& e = row.second;
        if (!ticket || e.ticket != ticket) continue;
        size_t k = size_t(part);
        if (!e.todo.count(k) || frames != size_t(partLength(e.original->n, k))) return false;
        float* p = static_cast<float*>(std::calloc(frames * 2, sizeof(float)));
        if (!p) {
            cancel(ticket);
            return false;
        }
        std::copy_n(data, frames * 2, p);
        e.staging->parts[k] = Take::Part(p, std::free);
        e.todo.erase(k);
        if (!e.todo.empty()) return false;
        e.playing = {std::move(e.staging), std::move(e.next.edits)};
        e.ticket = 0;
        return true;
    }
    return false;
}
SungStore::Sound SungStore::make(SungCache& cache, const Media& m, const Json& job) {
    auto out = copy(*m.take);
    auto edits = sungEdits(job["sung"], m.frames());
    std::set<size_t> dirty;
    for (const auto& v : job["parts"].items()) {
        size_t k = size_t(v.integer(-1));
        if (k < m.take->count()) dirty.insert(k);
    }
    auto curve = needsCurve(edits) ? &cache.get(m) : nullptr;
    return render(*m.take, edits, dirty, curve, *out) ? out : nullptr;
}
} // namespace s88
