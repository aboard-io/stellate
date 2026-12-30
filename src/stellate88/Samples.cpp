#include "Samples.h"
#include "SampleImport.h"
#include "Json.h"
#include "Model.h"
#include "RomNeeds.h"
#include "Vintage.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include <map>
#include <mutex>
#include "Maths.h"

namespace s88 {

// G.711's mu-law: each byte's float
static const float* mulaw() {
    static const std::vector<float> table = [] {
        std::vector<float> t(256);
        for (int c = 0; c < 256; ++c) {
            const int u = ~c & 0xFF, e = (u >> 4) & 7, mm = u & 0x0F, v = (((mm << 3) + 0x84) << e) - 0x84;
            t[size_t(c)] = float(u & 0x80 ? -v : v) / 32768.f;
        }
        return t;
    }();
    return table.data();
}
void Sample::put(std::vector<uint8_t>&& bytes) { data = std::make_shared<Frames>(std::move(bytes), mulaw()); }
void Sample::put(std::vector<int16_t>&& pcm) { data = std::make_shared<Frames>(std::move(pcm), FrameRef::ROM16); }

// an entry of samples.json (or a card's list) as a Sample, its data not yet read
static Sample sampleOf(const Json& m, size_t len) {
    Sample s;
    s.name = m["name"].str("");
    s.group = m["group"].str(s.name);
    s.cat = m["cat"].str("USER");
    s.frames = len;
    s.vel = m["vel"].integer(1);
    s.rr = m["rr"].integer(1);
    s.rate = m["rate"].integer(32000);
    s.root = m["root"].integer(60);
    s.tune = float(m["tune"].num(0)) + float(m["root"].num(60) - s.root) * 100; // cents: a "tune" field, or a fractional root
    const Json& lp = m["loop"]; // a start, or [start, end] (relative to the sample)
    s.loop = lp.isArray() ? lp[0].integer(-1) : lp.isNull() ? -1 : lp.integer(-1);
    s.loopEnd = lp.isArray() ? std::clamp(lp[1].integer(int(len)), 0, int(len)) : -1;
    if (s.loop >= (s.loopEnd > 0 ? s.loopEnd : int(len)) - 1) { s.loop = -1; s.loopEnd = -1; }
    s.lo = std::clamp(m["lo"].integer(0), 0, 127);
    s.hi = std::clamp(m["hi"].integer(127), s.lo, 127);
    s.card = m["card"].str("");
    s.zone = m["zone"].isString() ? m["zone"].str() : m["zone"].isNumber() ? std::to_string(m["zone"].integer(0)) : std::string();
    return s;
}

bool Bank::loadLibrary(const std::string& json, const uint8_t* wav, size_t size) {
    samples.clear();
    bool ok = false;
    const Json meta = Json::parse(json, &ok);
    const uint8_t* data = nullptr;
    size_t bytes = 0;
    int bits = 0, ch = 0, rate = 0;
    const bool listed = wav == nullptr && size > 0; // (the frames are elsewhere: 16 bits each)
    if (listed) { bits = 16; ch = 1; bytes = size; }
    if (ok && meta.isArray() && (listed || wavData(wav, size, data, bytes, bits, ch, rate)) && ch == 1) {
        const size_t width = size_t(bits / 8), total = bytes / width;
        static const std::vector<float> table = [] { // (an 8-bit file's)
            std::vector<float> t(256);
            for (int c = 0; c < 256; ++c) t[size_t(c)] = float(c - 128) / 128.f;
            return t;
        }();
        std::map<size_t, std::shared_ptr<const Frames>> shared; // (entries that share data share it here too)
        romSampleBytes = total * 2; // (the ROM holds the data once, however many entries read it: 16 bits a frame)
        for (const auto& m : meta.items()) {
            const size_t off = size_t(std::max(0, m["offset"].integer(0))), len = size_t(std::max(0, m["len"].integer(0)));
            if (off + len > total || len == 0) continue;
            Sample s = sampleOf(m, len);
            if (!s.card.empty()) romSampleBytes -= std::min(romSampleBytes, len * 2); // (a card's own data, kept apart)
            if (listed) { s.at = long(off * 2); samples.push_back(std::move(s)); continue; }
            auto& d = shared[off];
            if (d && d->size() == len) s.data = d;
            else if (width == 2) {
                const uint8_t* p = data + off * 2;
                std::vector<int16_t> x(len);
                for (size_t i = 0; i < len; ++i) x[i] = int16_t(uint16_t(p[2 * i] | p[2 * i + 1] << 8));
                s.put(std::move(x));
                d = s.data;
            } else d = s.data = std::make_shared<Frames>(std::vector<uint8_t>(data + off, data + off + len), table.data());
            samples.push_back(std::move(s));
        }
    }
    if (samples.empty()) { // as engine.js: a synthetic blip so sample operators still sound
        const int r = 32000;
        std::vector<float> d(size_t(r * 0.3));
        for (size_t i = 0; i < d.size(); ++i) d[i] = float(s88m::sin(2 * 3.141592653589793 * 261.6 * double(i) / r) * s88m::exp(-double(i) / r * 8));
        Sample s;
        s.name = s.group = "BLIP";
        s.cat = "USER";
        s.user = true;
        s.data = std::make_shared<Frames>(std::move(d));
        samples.push_back(std::move(s));
    }
    index();
    return !samples.empty() && !samples[0].user;
}

// A card that holds samples (THE GM CARD, section 58): its list (an object with "samples", entries as samples.json's,
// each with its card) and its data, a byte a frame, mu-law (G.711), kept as it is and decoded where it is read. Its samples
// go after every other (a card put in again replaces its own); dropCard takes them out. Not the ROM's: romSampleBytes
// is the library's alone.
int Bank::loadCard(const std::string& name, const std::string& json, const uint8_t* data, size_t size) {
    bool ok = false;
    const Json meta = Json::parse(json, &ok);
    if (!ok || !meta.isObject() || name.empty()) return 0;
    dropCard(name, false);
    int n = 0;
    std::map<size_t, std::shared_ptr<const Frames>> shared; // (zones that share data share it here too)
    for (const auto& m : meta["samples"].items()) {
        const size_t off = size_t(std::max(0, m["offset"].integer(0))), len = size_t(std::max(0, m["len"].integer(0)));
        if (len == 0 || off + len > size) continue;
        Sample s = sampleOf(m, len);
        s.card = name;
        cardNames.insert(s.group);
        s.stored = 1;
        auto it = shared.find(off);
        if (data == nullptr) s.at = long(off);
        else if (it != shared.end() && it->second->size() == len) s.data = it->second;
        else { s.put(std::vector<uint8_t>(data + off, data + off + len)); shared[off] = s.data; }
        samples.push_back(std::move(s));
        ++n;
    }
    index();
    return n;
}

int Bank::dropCard(const std::string& name, bool reindex) {
    const size_t n0 = samples.size();
    samples.erase(std::remove_if(samples.begin(), samples.end(), [&](const Sample& s) { return s.card == name && s.stored == 1; }), samples.end());
    if (reindex && samples.size() != n0) index();
    return int(n0 - samples.size());
}

bool Bank::hasCard(const std::string& name) const {
    for (const auto& s : samples) if (s.card == name && s.stored == 1) return true;
    return false;
}

bool Bank::loadTables(const std::string& json, const uint8_t* wav, size_t size) {
    tables = loadTableRom(json, wav, size);
    return tables != builtinTableRom();
}

void Bank::index() {
    groups.clear();
    std::map<std::pair<std::string, bool>, int> ids;
    for (size_t i = 0; i < samples.size(); ++i) {
        auto key = std::make_pair(samples[i].group, samples[i].user);
        auto it = ids.find(key);
        if (it == ids.end()) { it = ids.emplace(key, int(groups.size())).first; groups.emplace_back(); }
        samples[i].groupIndex = it->second;
        groups[size_t(it->second)].size++;
    }
    std::vector<std::vector<std::string>> zoneKeys(groups.size());
    for (size_t i = 0; i < samples.size(); ++i) {
        const Sample& s = samples[i];
        SampleGroup& g = groups[size_t(s.groupIndex)];
        auto& keys = zoneKeys[size_t(s.groupIndex)];
        const std::string zk = !s.zone.empty() ? s.zone : std::to_string(s.lo) + ":" + std::to_string(s.hi);
        size_t z = 0;
        while (z < keys.size() && keys[z] != zk) ++z;
        if (z == keys.size()) {
            keys.push_back(zk);
            SampleZone nz;
            nz.lo = s.lo;
            nz.hi = s.hi;
            g.zones.push_back(nz);
        }
        SampleZone& Z = g.zones[z];
        Z.lo = std::min(Z.lo, s.lo);
        Z.hi = std::max(Z.hi, s.hi);
        const int v = s.vel;
        auto at = std::lower_bound(Z.layers.begin(), Z.layers.end(), v);
        if (at == Z.layers.end() || *at != v) {
            const auto k = at - Z.layers.begin();
            Z.layers.insert(at, v);
            Z.cands.insert(Z.cands.begin() + k, std::vector<int>());
        }
        const auto k = size_t(std::lower_bound(Z.layers.begin(), Z.layers.end(), v) - Z.layers.begin());
        Z.cands[k].push_back(int(i));
    }
    for (auto& g : groups) std::sort(g.zones.begin(), g.zones.end(), [](const SampleZone& a, const SampleZone& b) { return a.lo < b.lo; });
}

const SampleZone& SampleGroup::zoneFor(int note) const {
    size_t best = 0;
    int bd = 1 << 30;
    for (size_t z = 0; z < zones.size(); ++z) {
        const SampleZone& Z = zones[z];
        const int d = note < Z.lo ? Z.lo - note : note > Z.hi ? note - Z.hi : 0;
        if (d < bd) { bd = d; best = z; }
        if (d == 0) break;
    }
    return zones[best];
}

int Bank::pick(int smp, int note, int vel, int rrMode, int& rr, uint32_t rnd) const {
    if (smp < 0 || size_t(smp) >= samples.size()) return smp;
    const int gi = samples[size_t(smp)].groupIndex;
    if (gi < 0 || size_t(gi) >= groups.size()) return smp;
    const SampleGroup& g = groups[size_t(gi)];
    if (g.zones.empty()) return smp;
    const bool zoned = g.zones.size() > 1;
    if (!zoned && (rrMode == 0 || g.size <= 1)) return smp;
    const SampleZone& Z = zoned ? g.zoneFor(note) : g.zones[0];
    const int nl = int(Z.layers.size());
    if (nl == 0) return smp;
    const auto& cands = Z.cands[size_t(std::min(nl - 1, int(float(vel) / 128 * float(nl))))];
    if (cands.empty()) return smp;
    if (rrMode == 0) return cands[0];
    if (rrMode == 2) return cands[size_t(rnd % cands.size())];
    rr = (rr + 1) % int(cands.size());
    return cands[size_t(rr)];
}

int Bank::find(const std::string& name) const {
    for (size_t i = 0; i < samples.size(); ++i) if (samples[i].name == name) return int(i);
    return 0;
}

int Bank::findGroup(const std::string& g) const {
    for (size_t i = 0; i < samples.size(); ++i) if (samples[i].group == g && !samples[i].user) return int(i);
    for (size_t i = 0; i < samples.size(); ++i) if (samples[i].name == g || samples[i].group == g) return int(i);
    return -1;
}

void applySampleLoops(const Song& s, Bank& b) {
    if (s.sampleLoops.empty()) return;
    for (auto& sm : b.samples) {
        if (sm.user) continue;
        const auto it = s.sampleLoops.find(sm.name);
        if (it == s.sampleLoops.end()) continue;
        const int len = int(sm.length()), a = it->second[0], e = std::min(it->second[1], len);
        if (a >= 0 && e - a >= 8) { sm.loop = a; sm.loopEnd = e; }
    }
}

// a sample's data by its name, for an impulse (none: empty); the factory's ("@...") are made, not found
static void impulseOf(const Bank& b, const std::string& name, std::shared_ptr<const std::vector<float>>& data, int& rate, RomNeeds* need) {
    // (as floats, for the transform: one copy, which the songs that have it hold. The same recording is the same copy, for
    // a convolver knows its impulse by where it is)
    struct Copy { std::weak_ptr<const Frames> of; std::weak_ptr<const std::vector<float>> made; };
    static std::mutex mu;
    static std::map<const Frames*, Copy> copies;
    data.reset(); rate = 0;
    if (name.empty() || name[0] == '@') return;
    if (need) { need->samples = true; return; }
    const int i = b.findGroup(name);
    if (i < 0) return;
    b.samples[size_t(i)].used = songTurn();
    if (!b.samples[size_t(i)].data) return;
    const auto& of = b.samples[size_t(i)].data;
    rate = b.samples[size_t(i)].rate;
    const std::lock_guard<std::mutex> hold(mu);
    for (auto q = copies.begin(); q != copies.end();) q = q->second.made.expired() ? copies.erase(q) : std::next(q);
    Copy& c = copies[of.get()];
    if (c.of.lock() == of) data = c.made.lock();
    if (!data) { data = std::make_shared<const std::vector<float>>(of->floats()); c = { of, data }; }
}

static void programImpulses(mc::Prog& p, const Bank& b, RomNeeds* need) {
    for (auto& m : p.irs) impulseOf(b, m.name, m.data, m.rate, need);
}
void resolveImpulses(mc::Prog& p, const Bank& b) { programImpulses(p, b, nullptr); }

static void samplePass(Song& s, const Bank& b, RomNeeds* need) {
    auto fix = [&](Op& o) {
        if (o.type == OP_FORMANT && !borrowsSample(o)) return;
        if ((o.type != OP_SAMPLE && o.type < OP_PHYS) || o.sampleName.empty()) return; // (the kinds of section 57 that take a sample name it as a SAMPLE does)
        if (need) { need->samples = true; return; }
        const int i = b.findGroup(o.sampleName);
        o.sample = i >= 0 ? i : o.sampleName.compare(0, 3, "GM ") == 0 || b.cardNames.count(o.sampleName) ? -1 : 0; // (a card's, with the card out: silent)
    };
    for (auto& tr : s.tracks)
        for (int g = 0; g <= int(tr.sounds.size()); ++g) {
            for (auto& o : tr.sound(g).ops) fix(o);
            for (auto& p : tr.kitOf(g)) for (auto& o : p.ops) fix(o);
            for (const auto& L : tr.layersOf(g)) { Op& o = tr.sound(g).ops[size_t(L.op)]; o.type = L.type; fix(o); o.type = OP_OFF; } // (a lifted SAMPLE: OFF in the track's patch)
        }
    for (auto& tr : s.tracks) refreshLayers(tr);
    // (49.6) impulses by name: a CONVOLVER's sample, a program's (CONV); the factory's ("@...") are made, not found
    auto impulse = [&](const std::string& name, std::shared_ptr<const std::vector<float>>& data, int& rate) { impulseOf(b, name, data, rate, need); };
    auto slot = [&](InsertSlot& is) { if ((is.type==INS_VERBLAB && is.p[53]>=90)) impulse(is.ir, is.irData, is.irRate); };
    for (auto& tr : s.tracks) {
        for (auto& is : tr.inserts) slot(is);
        for (int g = 0; g <= int(tr.sounds.size()); ++g) for (auto& p : tr.kitOf(g)) for (auto& is : p.strip.inserts) slot(is);
    }
    for (auto& gb : s.buses) for (auto& is : gb.inserts) slot(is);
    for (auto& is : s.mix.inserts) slot(is);
    for (auto& p : s.micro) programImpulses(p, b, need);
    if (need) return;
    vin::resolveVintage(s, b); // (section 62: the SAMPLE operators' CODEC and XFADE copies)
}

void resolveSamples(Song& s, const Bank& b) { samplePass(s, b, nullptr); }
void sampleNeeds(Song& song, RomNeeds& needs) { samplePass(song, Bank{}, &needs); }

int Bank::numUser() const {
    int n = 0;
    for (const auto& s : samples) n += s.user ? 1 : 0;
    return n;
}

const std::vector<int>& Bank::chop(int si, int how, double gridFrames) {
    static const std::vector<int> none;
    if (si < 0 || size_t(si) >= samples.size() || !samples[size_t(si)].data) return none;
    Sample& s = samples[size_t(si)];
    const size_t size = s.data->size();
    const FrameRef d = s.data->data();
    std::vector<int> out { 0 };
    if (gridFrames > 1) { // BY GRID: a slice every so many frames (a note length at the song's tempo)
        for (double p = gridFrames; p < double(size) - gridFrames * 0.25 && out.size() < size_t(maxSlices); p += gridFrames) out.push_back(int(std::lround(p)));
    } else if (how == 0) { // BY TRANSIENTS: 5 ms windows; an onset where the level jumps 6 dB over the quietest of the 30 ms
        // before it, above -36 dB of the sample's loudest window, at least 60 ms after the last; the slice starts at the
        // window before the jump (so its attack is whole)
        const size_t win = std::max<size_t>(1, size_t(s.rate * 0.005));
        const size_t nw = size / win;
        std::vector<double> e(nw);
        double peak = 0;
        for (size_t w = 0; w < nw; ++w) {
            double a = 0;
            for (size_t j = 0; j < win; ++j) a += double(d[w * win + j]) * d[w * win + j];
            e[w] = std::sqrt(a / double(win));
            peak = std::max(peak, e[w]);
        }
        const double floor = peak * 0.0158; // -36 dB
        const size_t gap = size_t(0.06 * s.rate / double(win)) + 1, back = 6, lead = size_t(0.02 * s.rate / double(win)) + 1;
        size_t last = 0;
        for (size_t w = 1; w < nw && out.size() < size_t(maxSlices); ++w) {
            double lo = e[w - 1];
            for (size_t b = 2; b <= back && b <= w; ++b) lo = std::min(lo, e[w - b]);
            const bool apart = out.size() == 1 ? w >= lead : w - last >= gap; // (not the sample's own start)
            if (apart && e[w] > floor && e[w] > std::max(lo, peak * 1e-3) * 2.0) { out.push_back(int((w - 1) * win)); last = w; }
        }
    } else { // EQUAL: how many even parts
        const int n = std::clamp(how, 2, maxSlices);
        for (int k = 1; k < n; ++k) out.push_back(int(double(size) * k / n));
    }
    s.slices = std::move(out);
    return s.slices;
}

std::string Bank::labelFor(const std::string& base, int n) {
    std::string s = base + " " + std::to_string(n);
    return s.substr(0, 14);
}

int Bank::addSample(const float* src, size_t n, double rate, const std::string& name, size_t maxLen, const float* right) {
    // up to 48 kHz a sound is kept as it came, frame for frame; above that a windowed sinc brings it down to 48, its
    // passband to 0.45 of the new rate
    const double kept = storedRate(rate), step = sourceRate(rate) / kept;
    size_t len = size_t(double(n) / step + 1e-9);
    if (maxLen > 0) len = std::min(len, maxLen);
    auto read = [src, right](size_t at, size_t count, float* out) {
        if (!right) std::copy_n(src + at, count, out);
        else for (size_t k = 0; k < count; ++k) {
            out[2*k] = src[at+k];
            out[2*k+1] = right[at+k];
        }
        return true;
    };
    return storeSample(*this, samplePcm(read, n, rate, len, right != nullptr), kept, name);
}

// Peak normalization needs two passes. Keep only the sinc window across
// reads. Positions and weights use absolute indices even at block edges.
SamplePcm samplePcm(const SampleRead& read, size_t n, double rate, size_t len, bool stereo) {
    const double step = Bank::sourceRate(rate) / Bank::storedRate(rate);
    const double cut = 0.95 / step;
    const int half = int(std::ceil(32 * step));
    const size_t channels = stereo ? 2 : 1;
    std::vector<float> block(8192 * channels);
    SamplePcm pcm;
    float pk = 0;
    for (int pass = 0; pass < 2; ++pass) {
        if (pass) {
            pcm.left.resize(len);
            if (stereo) pcm.right.resize(len);
        }
        size_t start = 0, end = 0;
        for (size_t i = 0; i < len; ++i) {
            const size_t center = size_t(double(i) * step);
            if (end < n && center + (step == 1 ? 0 : half) >= end) {
                const size_t from = step == 1 ? center : center - std::min(center, size_t(half - 1));
                std::memmove(block.data(), block.data() + (from - start) * channels, (end - from) * channels * sizeof(float));
                start = from;
                const size_t next = std::min(n, start + block.size() / channels);
                if (!read(end, next - end, block.data() + (end - start) * channels)) return {};
                end = next;
            }
            float left, right = 0;
            if (step == 1) {
                left = block[(i - start) * channels];
                if (stereo) right = block[(i - start) * channels + 1];
            }
            else {
                const double p = double(i) * step;
                const long at = long(p);
                double sum = 0, other = 0, norm = 0;
                for (long k = at - half + 1; k <= at + half; ++k) {
                    const double d = double(k) - p, w = d / half;
                    if (std::fabs(w) >= 1) continue;
                    const double x = 3.14159265358979323846 * d * cut;
                    const double h = (std::fabs(x) < 1e-9 ? 1 : s88m::sin(x) / x) * (0.42 + 0.5 * s88m::cos(3.14159265358979323846 * w) + 0.08 * s88m::cos(2 * 3.14159265358979323846 * w));
                    norm += h;
                    if (k >= 0 && k < long(n)) {
                        const size_t j = (size_t(k) - start) * channels;
                        sum += h * block[j];
                        if (stereo) other += h * block[j + 1];
                    }
                }
                left = float(sum / norm);
                if (stereo) right = float(other / norm);
            }
            auto put = [&](float v, std::vector<int16_t>& out) {
                if (!pass) pk = std::max(pk, std::fabs(v));
                else out[i] = int16_t(std::round((std::isfinite(v) ? v : 0) / (pk > 0 ? pk : 1) * 0.95f * 32767));
            };
            put(left, pcm.left);
            if (stereo) put(right, pcm.right);
        }
    }
    return pcm;
}

int storeSample(Bank& bank, SamplePcm pcm, double kept, const std::string& name, bool wrap) {
    if (pcm.left.empty() || (!pcm.right.empty() && pcm.right.size() != pcm.left.size())) return -1;
    Sample s;
    s.name = name;
    s.group = "U" + std::to_string(bank.samples.size());
    s.cat = "USER";
    s.user = true;
    s.rate = int(std::lround(kept));
    if (wrap) { s.loop = 0; s.loopEnd = int(pcm.left.size()); }
    s.data = std::make_shared<Frames>(std::move(pcm.left), FrameRef::MADE16);
    if (!pcm.right.empty()) s.right = std::make_shared<Frames>(std::move(pcm.right), FrameRef::MADE16);
    bank.samples.push_back(std::move(s));
    bank.index();
    return int(bank.samples.size()) - 1;
}

} // namespace s88
