#include "Pitch.h"
#include "Maths.h"
#include "FxPack.h"
#include "S88Fft.h"
#include "Taps.h"

namespace s88::intone {
namespace {
float distance(float x) {
    return x < 0 ? -x : x;
}
float transition(Point a, Point b) {
    if (a.period <= 0 || b.period <= 0) return a.period == b.period ? 0 : .19f;
    return std::min(.46f, .055f * distance(a.semis - b.semis));
}
float parabola(float a, float b, float c) {
    return b * 2 > a + c ? std::clamp(.5f * (c - a) / (2 * b - a - c), -.5f, .5f) : 0;
}
} // namespace

Ear::Ear(int hz) : rate(std::clamp(hz, 8000, 384000)), hop((rate + 100) / 200), half(rate / 50 + 4), left(half) {}

void Ear::range(int hz) {
    lowest = hz;
    half = rate / lowest + 4;
    left = half;
    last = {};
}

float Ear::merit(int j) const {
    // Twice a period repeats as well as the period, so the shorter one
    // wins a near tie. High up a real voice often has a weak odd
    // harmonic, and there the longer one needs little to be believed.
    const auto& p = peaks[j];
    if (j == 0) return .65f;
    float doubt = std::clamp(.055f - .045f * (p.semis - 48) / 12, .012f, .055f);
    return p.sure - doubt * float(j > 1) - .004f * float(j - 1);
}

bool Ear::push(float mono) {
    hold(mono);
    if (--left) return false;
    left = hop;
    analyse();
    return true;
}

void Ear::analyse() {
    // McLeod normalized correlation. Average before thinning, then go back
    // to the original samples for short periods where one bin matters.
    const int step = std::max(1, rate / 10000);
    const int n = 2 * half / step, limit = n / 2 + 1;
    float x[820], energy[821]{}, corr[412]{};
    auto sample = [&](int i) { return ring[(pos - 2 * half + i) & mask]; };
    float power = 0, mean = 0;
    for (int i = 0; i < n; ++i) {
        float v = 0;
        for (int j = 0; j < step; ++j) v += sample(i * step + j);
        mean += x[i] = v / float(step);
        if (i >= n / 4 && i < n - n / 4) power += x[i] * x[i];
    }
    for (int i = 0; i < n; ++i) {
        x[i] -= mean / float(n);
        energy[i + 1] = energy[i] + x[i] * x[i];
    }
    Point quiet;
    quiet.loud = 10 * s88m::log10(power / float(n - n / 4 - n / 4) + 1e-12f);
    count = 1;
    // A voice only at the edge of the window belongs to another frame.
    bool central = power > .0015f * energy[n];
    if (central && quiet.loud > -66 && energy[n] > float(n) * 1e-8f) {
        for (int d = 1; d <= limit + 1; ++d) {
            // Independent sums keep the result reproducible with SIMD.
            float sum[4]{};
            int i = 0;
            for (; i + 4 <= n - d; i += 4)
                for (int j = 0; j < 4; ++j) sum[j] += x[i + j] * x[i + d + j];
            for (; i < n - d; ++i) sum[i & 3] += x[i] * x[i + d];
            float total = energy[n - d] + (energy[n] - energy[d]);
            corr[d] = 2 * (sum[0] + sum[1] + sum[2] + sum[3]) / (total + 1e-15f);
        }
        float best = 0;
        for (int d = 2; d <= limit; ++d) {
            float q = corr[d];
            if (q < .35f || q < corr[d - 1] || q <= corr[d + 1]) continue;
            float f = parabola(corr[d - 1], q, corr[d + 1]);
            q += .25f * f * (corr[d + 1] - corr[d - 1]);
            float period = float(step) * (float(d) + f);
            if (period < float(rate) / 1650.f || period > float(rate) / (.96f * float(lowest))) continue;
            if (q < .56f || q < best - .18f) continue;
            if (d < 36) {
                int k = int(period + .5f);
                auto refine = [&](int lag) {
                    float diff = 0, all = 1e-15f;
                    for (int i = 0; i < 2 * half - lag; i += step) {
                        float u = sample(i), v = sample(i + lag);
                        diff += (u - v) * (u - v);
                        all += u * u + v * v;
                    }
                    return 1 - diff / all;
                };
                // So few steps to a period blunt the peak: measure it too.
                float below = refine(k - 1), here = refine(k), above = refine(k + 1);
                f = parabola(below, here, above);
                period = float(k) + f;
                q = std::max(q, here + .25f * f * (above - below));
            }
            Point p = quiet;
            p.period = period;
            p.semis = 69 + 12 * s88m::log2(float(rate) / (440 * period));
            p.sure = std::min(1.f, q);
            if (count < choices)
                peaks[count++] = p;
            else if (q > best)
                peaks[count - 1] = p;
            best = std::max(best, q);
        }
    }
    peaks[0] = quiet;
    int pick = 0;
    float score = merit(0);
    for (int j = 1; j < count; ++j) {
        float cost = merit(j) - .042f * transition(last, peaks[j]);
        if (cost > score) {
            pick = j;
            score = cost;
        }
    }
    last = peaks[pick];
}

namespace {
// How much of the sound one row of harmonics explains. A chord leaves
// some of its peaks over, or needs a row so low that most of it is empty.
class Company {
    static constexpr int size = 1024, top = 260;
    FftPlan plan{size};
    float re[size], im[size], level[size / 2];
    float bin = 1;

    float explains(const float* hz, const float* amp, int n, float f0) const {
        float heard = 0, all = 0, loud = 0;
        for (int i = 0; i < n; ++i) loud = std::max(loud, amp[i]);
        int highest = 0, there = 0;
        for (int i = 0; i < n; ++i) {
            float h = hz[i] / f0;
            int k = int(h + .5f);
            float off = distance(h - float(k));
            all += amp[i];
            if (k < 1 || off > .25f || off * f0 > std::max(9.f, .028f * hz[i])) continue;
            heard += amp[i];
            if (amp[i] > .12f * loud) highest = std::max(highest, k);
        }
        if (!highest) return 0;
        for (int k = 1; k <= highest; ++k) {
            float at = float(k) * f0 / bin, wide = std::max(1.5f, at * .02f), peak = 0;
            for (int i = std::max(0, int(at - wide)); i <= int(at + wide) + 1; ++i) peak = std::max(peak, level[i]);
            float under = level[int(at - .5f * f0 / bin)] + level[int(at + .5f * f0 / bin)];
            there += peak > under && peak > .004f * loud;
        }
        return heard / all * s88m::pow(float(there) / float(highest), .75f);
    }

public:
    int step;
    float loudest = 0;
    explicit Company(int rate) : step(std::clamp(rate / 12000, 1, Ear::mask / size)) {
        bin = float(rate) / float(step * size);
    }
    // The score, and how loud the frame was. Below 0: nothing with a pitch.
    float score(const Ear& ear, float& loud) {
        for (int i = 0; i < size; ++i) {
            float v = 0;
            for (int j = 0; j < step; ++j) v += ear.ring[(ear.pos - (size - i) * step + j) & Ear::mask];
            re[i] = v * (1 - s88m::cos(6.2831853f * float(i) / size));
            im[i] = 0;
        }
        plan.run(re, im, false);
        const int end = std::min(top, int(3000 / bin));
        loud = 0;
        double sum = 1e-12, tonal = 0;
        for (int i = 0; i < size / 2; ++i) level[i] = std::sqrt(re[i] * re[i] + im[i] * im[i]);
        for (int i = 4; i < end; ++i) {
            loud = std::max(loud, level[i]);
            sum += double(level[i]) * level[i];
        }
        float hz[64], amp[64];
        int n = 0;
        for (int i = 4; i < end && n < 64; ++i) {
            float a = level[i - 1], b = level[i], c = level[i + 1];
            if (b <= a || b < c || b < .05f * loud) continue;
            hz[n] = (float(i) + parabola(s88m::log(a + 1e-9f), s88m::log(b), s88m::log(c + 1e-9f))) * bin;
            amp[n++] = b;
            for (int j = i - 2; j <= i + 2; ++j) tonal += double(level[j]) * level[j];
        }
        if (!n || tonal < .7 * sum) return -1;
        float best = 0;
        int used[4] = {-1, -1, -1, -1};
        for (int& u : used) {
            for (int i = 0; i < n; ++i)
                if (std::find(used, used + 4, i) == used + 4 && (u < 0 || amp[i] > amp[u])) u = i;
            if (u < 0) break;
            for (int k = 1; k <= 10; ++k) {
                float f0 = hz[u] / float(k);
                if (f0 > 48 && f0 < 1650) best = std::max(best, explains(hz, amp, n, f0));
            }
        }
        return std::clamp((.93f - best) * 4, 0.f, 1.f);
    }
};

// The cheapest staircase through one run of voiced frames. A vibrato
// costs less to sit in the middle of than to follow, a new note does not.
void stairs(const std::vector<Point>& p, int from, int to, std::vector<int>& cuts) {
    constexpr float tread = .25f, change = 14, most = 2.5f;
    float lo = 200, hi = 0;
    for (int i = from; i < to; ++i)
        if (p[i].period > 0) {
            lo = std::min(lo, p[i].semis);
            hi = std::max(hi, p[i].semis);
        }
    const int n = int((hi - lo) / tread) + 2;
    std::vector<float> cost(size_t(n), 0.f);
    std::vector<bool> moved(size_t(to - from) * size_t(n));
    std::vector<int> best(size_t(to - from));
    for (int i = from; i < to; ++i) {
        int low = int(std::min_element(cost.begin(), cost.end()) - cost.begin());
        const float floor = cost[size_t(low)];
        best[size_t(i - from)] = low;
        for (int k = 0; k < n; ++k) {
            float& c = cost[size_t(k)];
            if (c > floor + change) {
                c = floor + change;
                moved[size_t(i - from) * size_t(n) + size_t(k)] = true;
            }
            c -= floor;
            if (p[i].period > 0) c += std::min(most, distance(p[i].semis - lo - tread * float(k)));
        }
    }
    int k = int(std::min_element(cost.begin(), cost.end()) - cost.begin());
    for (int i = to - 1; i > from; --i)
        if (moved[size_t(i - from) * size_t(n) + size_t(k)]) {
            cuts.push_back(i);
            k = best[size_t(i - from)];
        }
    std::reverse(cuts.begin(), cuts.end());
}

float middle(const std::vector<Point>& p, int a, int b) {
    std::vector<float> v;
    for (int i = a; i < b; ++i)
        if (p[i].period > 0) v.push_back(p[i].semis);
    if (v.empty()) return 0;
    auto mid = v.begin() + long(v.size() / 2);
    std::nth_element(v.begin(), mid, v.end());
    return *mid;
}

// How fast a step climbs, from its first quarter to its last.
float climb(const std::vector<Point>& p, std::array<int, 2> s) {
    int part = (s[1] - s[0]) / 4;
    if (!part) return 0;
    return (middle(p, s[1] - part, s[1]) - middle(p, s[0], s[0] + part)) / float(s[1] - s[0] - part);
}

// Notes of one run, as frames: steps in pitch, and the same pitch struck again.
void notesOf(const std::vector<Point>& p, int from, int to, std::vector<std::array<int, 2>>& out) {
    std::vector<int> cuts;
    stairs(p, from, to, cuts);
    std::vector<std::array<int, 2>> steps;
    int a = from;
    cuts.push_back(to);
    for (int c : cuts) {
        steps.push_back({a, c});
        a = c;
    }
    // A slide or a turn under a tenth of a second belongs to the note
    // beside it, and two steps nearly level are one note that drifts.
    for (bool again = true; again && steps.size() > 1;) {
        again = false;
        for (size_t i = 0; i < steps.size() && !again; ++i) {
            const float here = middle(p, steps[i][0], steps[i][1]);
            float gap[2] = {99, 99};
            if (i) gap[0] = distance(here - middle(p, steps[i - 1][0], steps[i - 1][1]));
            if (i + 1 < steps.size()) gap[1] = distance(here - middle(p, steps[i + 1][0], steps[i + 1][1]));
            bool brief = steps[i][1] - steps[i][0] < 18;
            int with = gap[0] < gap[1] ? 0 : 1;
            // A long slide has no steps in it, however far it goes.
            bool slides = false;
            if (i + 1 < steps.size() && !brief) {
                float both = middle(p, steps[i + 1][0], steps[i + 1][1]) - here;
                both /= .5f * float(steps[i + 1][1] - steps[i][0]);
                slides = climb(p, steps[i]) / both > .85f && climb(p, steps[i + 1]) / both > .85f;
            }
            if (slides) with = 1;
            if (!brief && !slides && gap[with] > .6f) continue;
            size_t left = with ? i : i - 1;
            steps[left][1] = steps[left + 1][1];
            steps.erase(steps.begin() + long(left) + 1);
            again = true;
        }
    }
    for (auto s : steps) {
        int begin = s[0];
        for (int i = s[0] + 12; i + 12 < s[1]; ++i) {
            bool dip = p[i].loud <= p[i - 1].loud && p[i].loud < p[i + 1].loud;
            if (!dip || p[i + 6].loud < p[i].loud + 8 || i - begin < 12) continue;
            out.push_back({begin, i});
            begin = i;
        }
        out.push_back({begin, s[1]});
    }
}

void segment(Curve& c, const Take& t) {
    auto& p = c.points;
    const int n = int(p.size());
    std::vector<std::array<int, 2>> found;
    for (int i = 0; i < n; ++i) {
        if (p[i].period <= 0) continue;
        int end = i + 1, quiet = 0;
        for (; end < n && quiet < 3; ++end) quiet = p[end].period > 0 ? 0 : quiet + 1;
        end -= quiet;
        notesOf(p, i, end, found);
        i = end;
    }
    for (auto f : found)
        if (f[1] - f[0] >= 10 && c.notes.size() < 20000)
            c.notes.push_back({long(f[0]) * c.hop, std::min(t.n, long(f[1]) * c.hop), middle(p, f[0], f[1])});
    auto mono = [&](int64_t i) { return t.at(long(i), 0) + t.at(long(i), 1); };
    double mark = 0;
    bool locked = false;
    for (int i = 0; i < n; ++i) {
        if (p[i].period <= 0) {
            mark = double(i + 1) * c.hop;
            locked = false;
            continue;
        }
        while (mark < double(std::min(t.n, long(i + 1) * c.hop))) {
            mark += steer(locked, mark, p[i].period, mono);
            if (!c.marks.empty()) mark = std::max(mark, c.marks.back() + .5 * double(p[i].period));
            locked = true;
            c.marks.push_back(mark);
            mark += p[i].period;
        }
    }
}
} // namespace

Curve listen(const Take& t, Progress progress) {
    Ear ear(t.rate);
    Curve c{ear.hop, {}, {}, {}};
    struct Path {
        Point p;
        unsigned char back;
    };
    using Row = std::array<Path, Ear::choices>;
    std::vector<Row> rows;
    Company company(t.rate);
    std::vector<std::array<float, 2>> crowd;
    rows.reserve(size_t(t.n / ear.hop + 1));
    double prev[Ear::choices]{};
    int winner = 0, size = 0, percent = -1;
    for (long i = 0; i < t.n + ear.half; ++i) {
        if (!ear.push((t.at(i, 0) + t.at(i, 1)) * .5f)) continue;
        int done = int(100. * double(i) / double(t.n + ear.half));
        if (progress && done != percent) progress(percent = done);
        double score[Ear::choices]{};
        Row row{};
        winner = 0;
        for (int j = 0; j < ear.count; ++j) {
            auto& path = row[j];
            path.p = ear.peaks[j];
            double best = size ? -1e20 : 0;
            for (int k = 0; k < size; ++k) {
                double s = prev[k] - transition(rows.back()[k].p, path.p);
                if (s > best) {
                    best = s;
                    path.back = static_cast<unsigned char>(k);
                }
            }
            score[j] = best + ear.merit(j);
            if (score[j] > score[winner]) winner = j;
        }
        size = ear.count;
        std::copy_n(score, size, prev);
        rows.push_back(row);
        if (rows.size() % 10 == 0) {
            float loud = 0;
            const float mixed = company.score(ear, loud);
            company.loudest = std::max(company.loudest, loud);
            crowd.push_back({mixed, loud});
        }
    }
    c.points.resize(rows.size());
    for (size_t i = rows.size(); i--;) {
        const auto& path = rows[i][winner];
        c.points[i] = path.p;
        winner = path.back;
    }
    for (size_t i = 0; i < rows.size(); ++i) {
        size_t k = i / 10;
        if (k < crowd.size() && crowd[k][1] > .03f * company.loudest) c.points[i].chords = crowd[k][0];
    }
    segment(c, t);
    return c;
}
} // namespace s88::intone

namespace s88::intone {
Fix::Fix(int rate) : ear(rate) {
    size_t size = 1024;
    while (size < size_t(rate / 5)) size *= 2;
    line.resize(size);
    late = delay(rate);
}

void Fix::reset() {
    // Old samples are inaccessible once the clock starts over.
    std::fill_n(ear.ring, Ear::mask + 1, 0.f);
    ear.range(ear.lowest);
    std::fill_n(history, 32, Point{});
    sh = {};
    point = {};
    now = 0;
    mark = held = pull = slow = 0;
    throat = ratio = hush = 1;
    open = -1;
    target = -1;
    lost = 0;
    quiet = 0;
    locked = idle = false;
}

// A frame as its neighbours hear it. A finished recording can wait to see
// whether a jump or a gap lasts. Live there is no time for that.
Point Fix::steady(int64_t frame) const {
    Point p = history[frame & 31];
    if (ear.lowest != 50) return p;
    float semis[7];
    int n = 0;
    for (int64_t k = std::max<int64_t>(0, frame - 3); k <= frame + 3; ++k)
        if (history[k & 31].period > 0) semis[n++] = history[k & 31].semis;
    if (n < 4) return Point{};
    std::sort(semis, semis + n);
    const float mid = semis[n / 2];
    if (p.period > 0 && distance(p.semis - mid) < 1) return p;
    p.semis = mid;
    p.period = float(ear.rate) / (440 * s88m::exp2((mid - 69) / 12));
    return p;
}

// The nearest allowed key. The one it has is kept until another is
// plainly nearer, so a wide vibrato does not flicker between two.
static float correction(const FxCtx& c, float note, int key, int scale, int follow, int& target) {
    static constexpr int masks[] = {0, 4095, 0xab5, 0x5ad, 0x295, 0x4a9};
    int allowed = scale ? masks[scale] : c.scale;
    int root = key ? key - 1 : c.keyPc;
    auto away = [&](int k) { return (c.tune ? c.tune[k] : float(k)) - note; };
    float best = 200;
    int found = -1;
    for (int k = 0; k < 128; ++k) {
        if (follow >= 0 ? k != follow : !(allowed & (1 << ((k - root + 12) % 12)))) continue;
        float cost = distance(away(k)) - (k == target ? .15f : 0.f);
        if (cost >= best) continue;
        best = cost;
        found = k;
    }
    target = found;
    if (found < 0) return 0;
    float move = away(found);
    return distance(move) < .012f ? 0.f : std::clamp(move, -12.f, 24.f);
}

void Fix::aim(const InsertSlot& s, const FxCtx& c, int follow) {
    auto knob = [&](int i) { return std::clamp(s.p[i], 0.f, 100.f); };
    throat = s88m::exp2((knob(6) - 50) / 50);
    if (point.period <= 0) {
        // A gap this short is a flaw in the voice, not a breath.
        if (++lost > 6) {
            held = pull = 0;
            target = -1;
        }
        return;
    }
    lost = 0;
    if (target < 0) slow = point.semis;
    held = std::min(1.f, held + .025f);
    slow += .04f * (point.semis - slow);
    // EASE aims the middle of the note, and leaves what moves around it.
    float ease = held * knob(5) * .01f, speed = 4 * knob(3);
    float heard = point.semis + ease * (slow - point.semis);
    int key = std::min(12, int(knob(0) + .5f)), scale = std::min(5, int(knob(1) + .5f));
    float want = correction(c, heard, key, scale, follow, target);
    float k = speed > 0 ? 1 - s88m::exp(-5.f / speed) : 1;
    pull += k * (want * knob(4) * .01f - pull);
    ratio = s88m::exp2(pull / 12);
}

void Fix::process(const InsertSlot& s, const FxCtx& c, float* l, float* r, int n, TapGrSink* sink) {
    const bool told = sink && sink->beginPitch(n);
    const int sr = ear.rate, wanted = delay(sr, s.p[7]);
    const float step = 200.f / float(sr);
    int track = int(std::clamp(s.p[2], 0.f, 100.f) + .5f) - 1;
    const StruckNotes* notes = track >= 0 && track < c.trackCount ? c.tracks[track] : nullptr;
    const int64_t mask = int64_t(line.size()) - 1;
    auto at = [&](int64_t i) { return i < 0 || i > now ? Pair{0, 0} : line[size_t(i & mask)].x; };
    auto read = [&](double t) { return t < 0 ? Pair{0, 0} : between(t, at); };
    auto mono = [&](int64_t i) {
        Pair x = at(i);
        return x.l + x.r;
    };
    if (open < 0) open = s.on ? 1.f : 0.f;
    if (now == 0 && wanted != late) {
        ear.range(voiceRange(s.p[7]).lowest);
        late = wanted;
    }
    const int sleepAfter = late + 2 * ear.half + ear.hop;
    for (int i = 0; i < n; ++i, ++now) {
        int follow = notes ? notes->newest(c.struckFrom + i).note : -1;
        const float il = std::isfinite(l[i]) ? std::clamp(l[i], -1e6f, 1e6f) : 0.f;
        const float ir = std::isfinite(r[i]) ? std::clamp(r[i], -1e6f, 1e6f) : 0.f;
        const Pair in{il, ir};
        const float earIn = std::clamp(.5f * (il + ir), -16.f, 16.f);
        line[size_t(now & mask)] = {in, follow};
        open += std::clamp((s.on ? 1.f : 0.f) - open, -step, step);
        hush += std::clamp((wanted == late ? 1.f : 0.f) - hush, -step, step);
        if (hush <= 0) {
            // Another delay: silent for a moment, then on from there.
            ear.range(voiceRange(s.p[7]).lowest);
            late = wanted;
            idle = true;
            quiet = 0;
            std::fill_n(history, 32, Point{});
            sh = {};
            point = {};
        }
        if (open <= 0) {
            ear.hold(earIn);
            idle = true;
            quiet = 0;
            sh = {};
            point = {};
            if (now % ear.hop == 0) history[(now / ear.hop) & 31] = {};
            l[i] = il;
            r[i] = ir;
            continue;
        }
        if (open >= 1.f && hush >= 1.f && wanted == late && std::fabs(il) < 1e-7f && std::fabs(ir) < 1e-7f) {
            if (quiet >= sleepAfter) {
                ear.hold(0.f);
                l[i] = r[i] = 0.f;
                continue;
            }
            if (++quiet == sleepAfter) {
                std::fill_n(history, 32, Point{});
                sh = {};
                point = {};
                target = -1;
                held = pull = 0;
                ratio = 1;
            }
        } else {
            if (quiet >= sleepAfter) idle = true;
            quiet = 0;
        }
        if (idle) {
            // Its decisions fall on whole frames again.
            ear.left = 1 + int((now / ear.hop * ear.hop + 8 * ear.hop + ear.half - 1 - now) % ear.hop);
            idle = false;
        }
        if (ear.push(earIn)) history[((now + 1 - ear.half) / ear.hop) & 31] = ear.last;
        int64_t frame = now - late;
        if (frame < 0) {
            l[i] = r[i] = 0;
            continue;
        }
        if (frame % ear.hop == 0) {
            point = steady(frame / ear.hop);
            if (point.period <= 0) {
                mark = double(frame + ear.hop);
                locked = false;
            }
            aim(s, c, line[size_t(frame & mask)].note);
        }
        double t = double(frame);
        if (point.period > 0 && t >= mark) {
            mark += steer(locked, mark, point.period, mono) + point.period;
            locked = true;
        }
        auto nearest = [&](double where) {
            double steps = (where - mark) / point.period;
            return mark + int(steps + (steps < 0 ? -.5 : .5)) * double(point.period);
        };
        float mix = distance(pull) < .005f && throat == 1 ? 0.f : std::clamp(s.mix * .01f, 0.f, 1.f);
        Pair x = sh.run(t, t, point.period, ratio, throat, mix, step, read, nearest);
        if (told && point.period > 0) sink->pitchAt(i, point.semis, point.semis + (s.mix > 0 ? pull : 0.f));
        float g = open * hush, dry = 1 - open;
        l[i] = g == 1 ? x.l : g * x.l + dry * in.l;
        r[i] = g == 1 ? x.r : g * x.r + dry * in.r;
    }
}
} // namespace s88::intone
