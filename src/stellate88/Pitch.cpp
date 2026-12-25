#include "Pitch.h"
#include "Maths.h"
#include "FxPack.h"

namespace s88::pitch {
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

bool Ear::push(float mono) {
    ring[pos] = mono;
    pos = (pos + 1) & mask;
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
        if (i >= n / 2 - n / 16 && i < n / 2 + n / 16) power += x[i] * x[i];
    }
    for (int i = 0; i < n; ++i) {
        x[i] -= mean / float(n);
        energy[i + 1] = energy[i] + x[i] * x[i];
    }
    Point quiet;
    quiet.loud = 10 * s88m::log10(power / float(n / 8) + 1e-12f);
    count = 1;
    if (quiet.loud > -66 && energy[n] > float(n) * 1e-8f) {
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
        float best = 0, early = 0;
        for (int d = 2; d <= limit; ++d) {
            float q = corr[d];
            if (q < .35f || q < corr[d - 1] || q <= corr[d + 1]) continue;
            float f = parabola(corr[d - 1], q, corr[d + 1]);
            q += .25f * f * (corr[d + 1] - corr[d - 1]);
            float period = float(step) * (float(d) + f);
            if (period < float(rate) / 1650.f || period > float(rate) / 48.f) continue;
            if (early == 0) early = period;
            if (q < .56f || q < best - .18f) continue;
            if (d < 36) {
                int k = int(period + .5f);
                auto refine = [&](int lag) {
                    float diff = 0;
                    for (int i = 0; i < 2 * half - lag; i += step) {
                        float e = sample(i) - sample(i + lag);
                        diff += e * e;
                    }
                    return -diff;
                };
                period = float(k) + parabola(refine(k - 1), refine(k), refine(k + 1));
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
        // Two incompatible repeats, or a poor repeat with strong shorter
        // peaks. Noise without a repeat is not evidence of a chord.
        for (int j = 1; j < count; ++j) {
            auto& p = peaks[j];
            float ratio = p.period / early;
            float residual = distance(ratio - float(int(ratio + .5f)));
            p.chords = std::clamp((.94f - best) * 3 + (ratio > 1.4f ? residual * 3 : 0), 0.f, 1.f);
            // Two tones a fifth apart repeat cleanly at a common bass
            // note. Check whether there is any energy at that note.
            if (p.sure < best - .07f || p.chords > .8f || (j > 1 && peaks[1].sure >= best - .055f)) continue;
            double length = double(p.period) / step;
            double w = 6.283185307179586 / length;
            double coeff = 2 * s88m::cos(w), a = 0, b = 0;
            int samples = std::min(n, int(length * int(n / length) + .5));
            for (int k = 0; k < samples; ++k) {
                double v = x[k] + coeff * a - b;
                b = a;
                a = v;
            }
            double fundamental = 2 * (a * a + b * b - coeff * a * b) / (samples * double(energy[samples]) + 1e-20);
            if (fundamental < .012) p.chords = std::max(p.chords, float(.9 - 30 * fundamental));
        }
    }
    peaks[0] = quiet;
    int pick = 0;
    float score = .65f;
    for (int j = 1; j < count; ++j) {
        float cost = peaks[j].sure - .055f * (j > 1) - .008f * float(j - 1) - .042f * transition(last, peaks[j]);
        if (cost > score) {
            pick = j;
            score = cost;
        }
    }
    last = peaks[pick];
}

namespace {
void segment(Curve& c, long length) {
    auto& p = c.points;
    const int n = int(p.size());
    int begin = -1;
    auto finish = [&](int i) {
        if (begin >= 0 && i - begin >= 7 && c.notes.size() < 20000) {
            std::vector<float> values;
            for (int j = begin; j < i; ++j)
                if (p[j].period > 0) values.push_back(p[j].semis);
            auto mid = values.begin() + values.size() / 2;
            std::nth_element(values.begin(), mid, values.end());
            c.notes.push_back({long(begin) * c.hop, std::min(length, long(i) * c.hop), *mid});
        }
        begin = -1;
    };
    double mark = 0;
    for (int i = 0; i < n; ++i) {
        if (p[i].period <= 0) {
            if (i + 2 >= n || (p[i + 1].period <= 0 && p[i + 2].period <= 0)) finish(i);
            mark = double(i + 1) * c.hop;
            continue;
        }
        while (mark < double(std::min(length, long(i + 1) * c.hop))) {
            c.marks.push_back(mark);
            mark += p[i].period;
        }
        if (begin < 0) begin = i;
        if (i - begin < 10 || i + 9 >= n) continue;
        // Require a localized step between two plateaus. A continuous
        // glide moves just as far on its flanks as through the middle.
        auto change = [&](int a, int b) {
            return p[a].period > 0 && p[b].period > 0 ? distance(p[a].semis - p[b].semis) : 0.f;
        };
        float step = change(i - 3, i + 3);
        bool jump = step > .69f && step > 1.65f * std::max(change(i - 9, i - 3), change(i + 3, i + 9)) &&
                    change(i - 9, i + 9) > .8f && step >= change(i - 4, i + 2) && step >= change(i - 2, i + 4);
        bool attack = p[i].loud < p[i - 6].loud - 8 && p[i].loud < p[i + 6].loud - 8 && p[i].loud <= p[i - 1].loud &&
                      p[i].loud < p[i + 1].loud;
        if (attack || jump) {
            finish(i);
            begin = i;
        }
    }
    finish(n);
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
            score[j] = best + (j ? path.p.sure - .055 * (j > 1) - .008 * (j - 1) : .65);
            if (score[j] > score[winner]) winner = j;
        }
        size = ear.count;
        std::copy_n(score, size, prev);
        rows.push_back(row);
    }
    c.points.resize(rows.size());
    for (size_t i = rows.size(); i--;) {
        const auto& path = rows[i][winner];
        c.points[i] = path.p;
        winner = path.back;
    }
    segment(c, t.n);
    return c;
}
} // namespace s88::pitch

namespace s88::pitch {
void Fix::reset() {
    // Old samples are inaccessible once the clock starts over.
    std::fill_n(ear.ring, Ear::mask + 1, 0.f);
    ear.left = ear.half;
    ear.last = {};
    sh = {};
    point = {};
    now = 0;
    mark = held = pull = 0;
    throat = ratio = 1;
}

static float correction(const FxCtx& c, float note, int key, int scale, int follow) {
    static constexpr int masks[] = {0, 4095, 0xab5, 0x5ad, 0x295, 0x4a9};
    int allowed = scale ? masks[scale] : c.scale;
    int root = key ? key - 1 : c.keyPc;
    float best = 200;
    for (int k = 0; k < 128; ++k) {
        if (follow >= 0 ? k != follow : !(allowed & (1 << ((k - root + 12) % 12)))) continue;
        float delta = (c.tune ? c.tune[k] : float(k)) - note;
        if (distance(delta) < distance(best)) best = delta;
    }
    return best == 200 || distance(best) < .012f ? 0.f : std::clamp(best, -12.f, 24.f);
}

void Fix::process(const InsertSlot& s, const FxCtx& c, float* l, float* r, int n) {
    const int sr = ear.rate, late = delay(sr);
    auto knob = [&](int i) { return std::clamp(s.p[i], 0.f, 100.f); };
    int key = std::min(12, int(knob(0) + .5f)), scale = std::min(5, int(knob(1) + .5f));
    int track = int(knob(2) + .5f) - 1;
    const StruckNotes* notes = track >= 0 && track < c.trackCount ? c.tracks[track] : nullptr;
    const int64_t size = int64_t(line.size());
    auto read = [&](double at) {
        if (at < 0 || at > double(now)) return Pair{};
        int64_t i = int64_t(at);
        Pair a = line[size_t(i % size)].x, b = line[size_t((i + 1) % size)].x;
        float u = float(at - double(i));
        return Pair{a.l + u * (b.l - a.l), a.r + u * (b.r - a.r)};
    };
    for (int i = 0; i < n; ++i, ++now) {
        int follow = notes ? notes->newest(c.struckFrom + i).note : -1;
        line[size_t(now % size)] = {{l[i], r[i]}, follow};
        if (ear.push(.5f * (l[i] + r[i]))) history[((now + 1 - ear.half) / ear.hop) & 15] = ear.last;
        int64_t frame = now - late;
        if (frame < 0) {
            l[i] = r[i] = 0;
            continue;
        }
        if (frame % ear.hop == 0) {
            point = history[(frame / ear.hop) & 15];
            if (point.chords > .65f) point.period = 0;
            int target = line[size_t(frame % size)].note;
            float want = correction(c, point.semis, key, scale, target);
            if (point.period <= 0) {
                held = pull = 0;
                mark = double(frame + ear.hop);
            } else {
                held = std::min(1.f, held + .025f);
                float ease = held * knob(5) * .01f;
                float speed = 4 * knob(3);
                float k = speed > 0 ? 1 - s88m::exp(-5.f / (speed * (1 + ease))) : 1;
                pull += k * (want * knob(4) * .01f * (1 - ease) - pull);
            }
            ratio = s88m::exp2(pull / 12);
            throat = s88m::exp2((knob(6) - 50) / 50);
        }
        double t = double(frame);
        if (point.period > 0 && t >= mark) mark += point.period;
        auto nearest = [&](double at) {
            double steps = (at - mark) / point.period;
            return mark + int(steps + (steps < 0 ? -.5 : .5)) * double(point.period);
        };
        float mix = distance(pull) < .005f && throat == 1 ? 0.f : std::clamp(s.mix * .01f, 0.f, 1.f);
        Pair x = sh.run(t, t, point.period, ratio, throat, mix, 200.f / float(sr), read, nearest);
        l[i] = x.l;
        r[i] = x.r;
    }
}
} // namespace s88::pitch
