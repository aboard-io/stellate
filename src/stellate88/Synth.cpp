// A voice controls four Neural9 slots in one of twelve algorithms, the filter (Filter.h: zero-delay
// feedback in every mode), the DAC (bits and rate), glide and accent. Its parts are in their own files:
// Filter.h, Antialias.h (ADAA drive, 2x FM feedback, the crush's pre-filter, PD's edges), VoiceCard.h (tolerances).
#include <cctype>
#include "VoiceDsp.h"
#include "Vintage.h"
#include "Dests.h"
#include <algorithm>
#include <cstring>
#include <new>
#include "Maths.h"

namespace s88 {
using namespace eng;
using n9::Kernel;

namespace eng {
const SineTable sineTable;
}

// a singer's level into the voice's drive (a tanh), divided by this at DRIVE 0 and given back after it (12 dB): the
// singers' sum stays in the shaper's straight part until DRIVE asks for its bend (docs/VOICE-MEASURED.md section 8)
constexpr float VOICE_HEADROOM = 16.f;

namespace {
double lfoHz(const Lfo& L, float rateAdd, double bpm, Memo& memo) {
    return L.sync ? bpm / 60 / LFO_DIV_BEATS[L.sync] : 0.02 * memo.pow2(clampd(L.rate + rateAdd, L.rate < 0 ? LFO_RATE_LOW : 0, 127) / 127 * 12); // (a rate set under 0: slower than 50 s)
}
// DRAWN's points at P, 0..1 of the turn: the line into the first comes round from the last
float lfoPoints(const Lfo& L, double p) {
    const float x = float(p * 1000);
    int i = 0;
    while (i < L.nPts && float(L.pts[size_t(i)].x) <= x) ++i;
    const LfoPoint &a = L.pts[size_t(i > 0 ? i - 1 : L.nPts - 1)], &b = L.pts[size_t(i < L.nPts ? i : 0)];
    const float x0 = float(a.x) - (i > 0 ? 0.f : 1000.f), x1 = float(b.x) + (i < L.nPts ? 0.f : 1000.f);
    const float f = x1 > x0 ? msegCurve((x - x0) / (x1 - x0), float(b.bend) / 100) : 1.f;
    return (float(a.y) + float(b.y - a.y) * f) / 100;
}
// the throw of an LFO that is shared, for its turn N: the same for whoever asks
float lfoThrow(int64_t n, int k) {
    uint32_t h = uint32_t(n) * 2654435761u ^ (uint32_t(k) + 1) * 0x9E3779B9u;
    h ^= h >> 16; h *= 0x85EBCA6Bu; h ^= h >> 13; h *= 0xC2B2AE35u; h ^= h >> 16;
    return float(h >> 8) / float(1 << 23) - 1;
}
// along: the seconds that a rounded one has gone on (dt, but for a shared one, whose place is set from outside: its dt is 0).
// last: what a rounded one gave last, or null; fresh: it has given nothing yet
float lfoValue(const Lfo& L, double hz, double* ph, float* hold, int k, double lfoT, double dt, uint32_t r, float posAdd, double along, float& last, bool fresh) {
    const bool waits = L.wait > 0 && lfoT * 1000 < L.wait;
    if (waits && (L.retrig || L.once)) dt = 0; // (its turn begins when it does)
    double prev = ph[k];
    double p = ph[k] + hz * dt;
    if (L.once) p = std::min(p, 1 - 1e-9); else p -= std::floor(p);
    ph[k] = p;
    if (L.phase != 0) { const float at = L.phase / 360; prev += at; prev -= std::floor(prev); p += at; p -= std::floor(p); }
    if (p < prev) { hold[k + 2] = hold[k]; hold[k] = float(r >> 8) / float(1 << 23) - 1; }
    if (waits) return 0;
    if (L.skew != 0) { const double c = 0.5 + double(L.skew) / 200 * 0.98; p = p < c ? p / c * 0.5 : 0.5 + (p - c) / (1 - c) * 0.5; }
    float y = 0;
    // a closed-form shape a route to LFO n SHAPE moves is read from LFO SHAPES, from its place (docs/CUBE.md)
    const int place = lfoPlace(L.shape);
    const bool bent = place >= 0 && posAdd != 0.f && L.tab != nullptr;
    switch (bent ? int(LFO_CUBE) : L.shape) {
    case 0: y = fsin(p); break;
    case 1: y = float(p < 0.5 ? 4 * p - 1 : 3 - 4 * p); break;
    case 2: y = float(2 * p - 1); break;
    case 3: y = float(1 - 2 * p); break;
    case 4: y = p < 0.5 ? 1.f : -1.f; break;
    case 5: y = p < 51.0 / 256 ? 1.f : -1.f; break; // (its edge on a frame's sample: 51 of 256, so LFO SHAPES at its place is PULSE exactly)
    case 6: y = hold[k]; break;
    case 7: { const float a = hold[k + 2], b = hold[k], s = float(p * p * (3 - 2 * p)); y = a + (b - a) * s; break; }
    case 8: { static const float st[8] = { -1, 0.33f, -0.33f, 1, 0, -0.66f, 0.66f, -0.2f }; y = st[std::min(7, int(p * 8))]; break; }
    case 9: y = float(std::fabs(s88m::sin(PI * p)) * 2 - 1); break;
    case 10: y = float((s88m::exp(p * 4) - 1) / (s88m::exp(4.0) - 1) * 2 - 1); break;
    case 11:
        if (L.nPts > 0) y = lfoPoints(L, p);
        else if (L.nSteps > 0) { // the drawn steps (section 31), each glided into from the last over GLIDE of a step
            const double x = p * L.nSteps;
            const int i = std::min(L.nSteps - 1, int(x));
            const float cur = L.steps[size_t(i)] / 100, g = L.glide / 100, f = float(x - i);
            y = g > 0 && f < g ? L.steps[size_t((i + L.nSteps - 1) % L.nSteps)] / 100 + (cur - L.steps[size_t((i + L.nSteps - 1) % L.nSteps)] / 100) * (f / g) : cur;
        } else y = table(16)[std::min(255, int(p * 256))];
        break;
    case 12: { const float g = L.glide / 100; y = g > 0 && p < g ? hold[k + 2] + (hold[k] - hold[k + 2]) * float(p / g) : hold[k]; break; } // GLIDE S&H
    case LFO_CUBE: // a wave set's frames as the shape, read where it stands (docs/CUBE.md): as stored, no band-limiting at this rate
        if (L.tab != nullptr && L.tab->raw != nullptr && L.tab->frames > 0) {
            const WaveSet& ws = *L.tab;
            const float x0 = bent ? float(place) * 127.f / 8.f : L.pos, y0 = bent ? 0.f : L.posY;
            const float pt[3] = { clampf((x0 + posAdd) / 127, 0, 1) * float(std::max(1, ws.dims[0]) - 1), clampf(y0 / 127, 0, 1) * float(std::max(1, ws.dims[1]) - 1),
                                  (bent ? 0.f : L.posZ / 127.f) * float(std::max(1, ws.dims[2]) - 1) };
            Corners c;
            cornersOf(ws, pt, c);
            const double x = p * 256;
            const int i = int(x) & 255;
            const float f = float(x - std::floor(x)), *R = ws.raw->data();
            // (a frame's step, as SQUARE's or STEPS', stays a step: two samples a quarter of the range apart are a jump,
            // not a slope, so it is held to the jump and not ramped across it, as the closed-form shape at its place)
            for (int q = 0; q < c.n; ++q) { const float* fr = R + size_t(c.frame[q]) * 256, d = fr[(i + 1) & 255] - fr[i]; y += (std::fabs(d) > 0.25f ? fr[i] : fr[i] + d * f) * c.w[q]; }
        }
        break;
    default: break;
    }
    if (L.glide > 0 && L.shape != LFO_GLIDESH && !(L.shape == LFO_DRAWN && L.nPts == 0)) { // (those two glide from step to step)
        const double g = double(L.glide) / 100;
        last = fresh ? y : last + (y - last) * float(1 - s88m::exp(-along * hz / (0.35 * g * g)));
        y = last;
    } else last = y;
    if (L.uni) y = (y + 1) / 2;
    return y * (L.delay > 0 ? float(clampd((lfoT * 1000 - L.wait) / L.delay, 0, 1)) : 1.f);
}

inline void envStep(OpState& s, const Env& e, int n, float leak, double sr) {
    if (e.m.n > 0) { // an MSEG (section 64)
        s.env = msegStep(s.mg, e.m, s.st == 4, n * 1000.0 / sr, e.r, s.fast);
        if (s.mg.done) { s.env = 0; s.st = 0; s.done = true; }
        return;
    }
    if (s.st == 1) {
        s.env += float(n / std::max(1.0, e.a * sr / 1000));
        if (s.env >= 1) { s.env = 1; s.st = 2; }
    } else if (s.st == 2) {
        const float sus = e.s / 100;
        s.env += (sus - s.env) * float(1 - s.mEnv.exp(-4.6 * n / std::max(1.0, e.d * sr / 1000)));
    } else if (s.st == 4) {
        s.env -= s.env * float(1 - s.mEnv.exp(-4.6 * n / std::max(1.0, double(s.fast ? 12.f : e.ring ? e.r : std::max(e.r, s.ring)) * sr / 1000)));
        if (s.env < 2e-4f + leak) { s.env = 0; s.st = 0; s.done = true; }
    }
}

// an envelope over an instrument that shapes its own notes: is there one, and its step. Key up without a release of its own, it stays
// where it has come to, and the instrument ends the note as it does
inline bool laidOver(const Env& e) { return e.over || e.m.n > 0; }
inline void layOver(OpState& s, const Env& e, int n, float leak, double sr) {
    if (s.st != 4 || e.ring || e.m.n > 0) envStep(s, e, n, leak, sr);
}

const double DAC_RATES[4] = { 0, 32000, 22050, 11025 };
// where a morph is (a point in the set's lattice) t ms after the note: from, then each stage's target in its time;
// loop 0 ONCE (stays at the end), 1 LOOP, 2 BACK AND FORTH
void morphPoint(const WaveSet& ws, float from, const float* fp, float* out) {
    if (from >= 0) ws.latticeOf(int(std::lround(from)), out);
    else for (int a = 0; a < 3; ++a) out[a] = fp[a] / 127 * float(std::max(1, ws.dims[a]) - 1); // 0..127 to the lattice
}
void morphAt(const Op::Morph& M, const WaveSet& ws, double t, double bpm, float* out) {
    double len[8], total = 0;
    for (int i = 0; i < M.n; ++i) {
        const Op::Stage& g = M.st[size_t(i)];
        len[i] = std::max(0.0, g.sync ? SYNC_BEATS[std::clamp(g.sync, 0, 12)] * 60000 / bpm : double(g.time));
        total += len[i];
    }
    auto stagePoint = [&](int i, float* p) { const Op::Stage& g = M.st[size_t(i)]; const float q[3] = { g.x, g.y, g.z }; morphPoint(ws, g.to, q, p); };
    if (!(total > 0) || !std::isfinite(t)) { stagePoint(M.n - 1, out); return; }
    switch (M.loop) {
    case 1: t = std::fmod(t, total); break;
    case 2: { const double u = std::fmod(t, 2 * total); t = u < total ? u : 2 * total - u; break; }
    default: break;
    }
    float a[3], b[3];
    const float fq[3] = { M.fx, M.fy, M.fz };
    morphPoint(ws, M.from, fq, a);
    for (int i = 0; i < M.n; ++i) {
        stagePoint(i, b);
        if (t <= len[i]) {
            const float f = len[i] > 0 ? float(t / len[i]) : 1.f;
            for (int k = 0; k < 3; ++k) out[k] = a[k] + (b[k] - a[k]) * f;
            return;
        }
        t -= len[i];
        for (int k = 0; k < 3; ++k) a[k] = b[k];
    }
    for (int k = 0; k < 3; ++k) out[k] = a[k];
}
} // namespace

// ====================================================================== the music driver (section 24)
// One tick of a voice's driver: each table moves on (a row lasts its t ticks; LOOP goes to a row, END and the table's end
// hold), the per-tick rows add, the vibrato and the portamento step, a folded chord moves to its next tone
static void driverTick(Engine::Voice& v, const Patch& P) {
    DrvState& d = v.drv;
    const Driver& D = P.drv;
    for (int k = 0; k < numDrvTables; ++k) {
        const DrvTable& T = D.tab[size_t(k)];
        DrvTabState& s = d.ts[k];
        if (T.n == 0 || s.done) continue;
        if (s.left <= 0) { // the next row: through LOOPs, to a row or the END
            int r = s.next;
            bool found = false;
            for (int g = 0; g <= drvRows && r >= 0 && r < T.n; ++g) {
                const DrvRow& w = T.rows[size_t(r)];
                if (w.c == DC_LOOP) { r = w.v; continue; }
                found = w.c == DC_ROW;
                break;
            }
            if (!found) { s.done = true; continue; }
            s.cur = r;
            s.next = r + 1;
            s.left = T.rows[size_t(r)].t;
            const DrvRow& w = T.rows[size_t(r)];
            switch (k) {
            case DT_ARP: d.arpRow = float(w.v); d.arpAbs = w.m == 1; break;
            case DT_WAVE: d.wave = w.v; d.flags = w.f; break;
            case DT_PULSE: if (w.m == 0) d.pw = float(std::clamp(int(w.v), 0, 4095)); break;
            default:
                if (w.m == 0) { d.cut = float(w.v) - d.cut0; d.cutOn = true; }
                if (w.r >= 0) d.res = w.r;
                break;
            }
        }
        const DrvRow& w = T.rows[size_t(s.cur)];
        if (w.m == 1 && k == DT_PULSE) { // a sweep: from the operators' own width if nothing set one
            if (d.pw < 0) { int q = 0; while (q < 3 && !((T.ops >> q) & 1)) ++q; d.pw = P.ops[size_t(q)].pw * 40.95f; }
            d.pw = clampf(d.pw + float(w.v), 0, 4095);
        }
        if (w.m == 1 && k == DT_FILTER) { d.cut = clampf(d.cut + float(w.v), -d.cut0 - 64, 191 - d.cut0); d.cutOn = true; }
        --s.left;
    }
    // ARP rows and a folded chord: semitones over the note
    if (d.arpAbs) d.arp = d.arpRow; // (an absolute note: voiceControl takes the note's pitch off)
    else {
        d.arp = d.ts[DT_ARP].cur >= 0 ? d.arpRow : 0.f;
        if (D.chord > 0 && d.nchord > 1) d.arp += float(d.chord[(d.tick / D.chord) % d.nchord] - v.note);
    }
    // the vibrato: a triangle, a step a tick, after its delay
    d.vib = 0;
    if (D.vibDepth > 0 && float(d.tick) >= D.vibDelay) {
        const int sp = std::max(2, int(std::lround(D.vibSpeed)));
        const int ph = (d.tick - int(D.vibDelay)) % sp;
        const float x = float(ph) / float(sp);
        d.vib = D.vibDepth / 100 * (x < 0.25f ? 4 * x : x < 0.75f ? 2 - 4 * x : 4 * x - 4);
    }
    // the portamento: a straight line to the note, porta cents a tick
    if (D.porta > 0 && v.pitch != v.pitchTarget) {
        const double step = D.porta / 100.0, gap = v.pitchTarget - v.pitch;
        v.pitch = std::fabs(gap) <= step ? v.pitchTarget : v.pitch + (gap > 0 ? step : -step);
    }
    ++d.tick;
}

// ====================================================================== notes
// a voice with general destinations starts on its own copy of the patch, moved by what is known as the note starts (its
// velocity and key, the mod wheel, a lane, the global LFO): what a note reads once (glide, accent, the singer's
// rate, size, vibrato, consonants and breath, a sample's start) is moved too; its control blocks go on from there
const Patch& Engine::primeVoice(Voice& v, const Patch& base, int t) {
    const Track& tr = cur->song.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    static_cast<PatchVoice&>(*v.mp) = base; // (not the strip, whose inserts would make memory here)
    v.mpBase = &base;
    v.genStarted = true;
    float gx[Track::maxGen];
    for (int j = 0; j < tr.nGenV; ++j) gx[j] = 0;
    const int lane = rt.laneNow;
    float src[numModSrcs] = {};
    src[4] = glfo; src[5] = v.vel; src[6] = float(reg(v.t, v.note) - 60) / 24; src[7] = std::max(rt.modWheel, modWheelUi); src[10] = lane < 0 ? 0.f : float(lane - 64) / 64;
    exprSources(v, src); // PRESSURE, SLIDE, BEND (RELEASE VEL: 0, its key is down)
    for (int q = 0; q < base.npaths; ++q) for (int a = 0; a < 3; ++a) src[MS_PATH1X + 3 * q + a] = base.paths[size_t(q)].n > 0 ? base.paths[size_t(q)].pl[0].p[a] / 127 : 0.f; // (a path at its first place)
    for (const Route& r : base.mod) if (r.slot >= 0 && r.src && r.amt != 0) gx[r.slot] += r.via ? src[r.src] * r.amt / 100 * src[r.via] : src[r.src] * r.amt / 100;
    for (int j = 0; j < tr.nGenV; ++j) {
        const DestDef& d = dests()[size_t(tr.genV[j])];
        const float ln = rt.glane[size_t(tr.genV[j])];
        v.gxM[j] = v.gxN[j] = gx[j];
        v.glM[j] = v.glN[j] = ln;
        const float val = destApplyVoice(d, *v.mp, base, ln, gx[j]);
        if (d.field == F_LFO_AMOUNT) v.lfoAmt[std::clamp(d.op, 0, 3)] = val;
    }
    v.genInit = true;
    return *v.mp;
}

// what a singing voice reads as a note starts (spec section 21)
// English's function words (articles, pronouns, prepositions, auxiliaries, conjunctions): SPOKEN's tune leaves them
// unaccented, as speech does
static bool functionWord(const std::string& w0) {
    static const char* const FW[] = { "a", "an", "the", "of", "to", "in", "on", "at", "by", "for", "with", "from", "and",
        "or", "but", "as", "is", "am", "are", "was", "were", "be", "been", "has", "have", "had", "do", "does", "did", "will",
        "would", "can", "could", "shall", "should", "may", "might", "must", "i", "me", "my", "you", "your", "he", "him",
        "his", "she", "her", "it", "its", "we", "us", "our", "they", "them", "their", "this", "that", "these", "those",
        "some", "all", "no", "not", "so", "if", "than", "then", "up", "out", "into", "over", "under" };
    char w[sizeof("should")]; // longest entry, plus terminator
    size_t n = 0;
    for (unsigned char ch : w0) if (std::isalpha(ch)) {
        if (n == sizeof(w) - 1) return false;
        w[n++] = char(std::tolower(ch));
    }
    for (const char* f : FW) if (std::string_view(w, n) == f) return true;
    return false;
}

static void choirSetup(ChoirSetup& cs, bool precise, const Op& o, const Patch& P, int note, const Song& song, float vel, bool phrase, float lenMs) {
    cs.singers = std::min(o.choir, Choir::maxSingers);
    cs.harmony = o.harmony;
    cs.voiceType = o.voiceType;
    cs.voice = &voiceOf(o);
    cs.note = note;
    cs.key = song.key;
    cs.scale = &song.steps;
    cs.detune = o.detune;
    cs.rate = P.speech.rate;
    cs.size = P.speech.size;
    cs.glide = P.speech.glide;
    cs.scatter = precise ? 0.f : o.scatter;
    cs.spread = o.spread;
    cs.blend = o.blend;
    cs.inhale = o.inhale;
    cs.scoop = precise ? 0.f : o.scoop;
    cs.len = o.len;
    cs.vel = vel;
    cs.phrase = phrase;
    cs.style = o.vstyle;
    cs.lenMs = lenMs;
    for (int i = 0; i < 4; ++i) cs.engines[i] = std::min(int(SE_SUNG), o.seng[i] >= 0 ? o.seng[i] : o.engine); // (where THE SINGER cannot, SUNG does)
}

// The syllable a note sings (noteOn put it in the track's runtime): its own, or a choir part's from the track whose words
// it sings, or a live note's (the pattern's next in turn). Null: the vowel before, carried on.
const Word* Engine::sungWord(int t) {
    const Song& S = cur->song;
    TrackRt& rt = trk[size_t(t)];
    const Track& tr = S.tracks[size_t(t)];
    if (rt.nextU == -2) {
        const Pattern& P = tr.patterns[size_t(std::clamp(rt.cur, 0, int(tr.patterns.size()) - 1))];
        const bool useTrackLyric = !tr.lyric.empty() && tr.lyricSung.size() > P.sung.size();
        const std::vector<int16_t>& L = (P.sings && !useTrackLyric) ? P.sung : tr.lyricSung;
        if (L.empty()) return nullptr;
        const int k = ((rt.word % int(L.size())) + int(L.size())) % int(L.size());
        rt.word = (k + 1) % int(L.size());
        const int16_t u = L[size_t(k)];
        return u >= 0 && u < int(tr.words.size()) ? &tr.words[size_t(u)] : nullptr;
    }
    const Track& wt = S.tracks[size_t(std::clamp(int(rt.nextUt), 0, numTracks - 1))];
    return rt.nextU >= 0 && rt.nextU < int(wt.words.size()) ? &wt.words[size_t(rt.nextU)] : nullptr;
}

// a note's own lead (ms before the beat, NoteEv::lead): its leading consonants stretched or squeezed to take that long,
// so the vowel still lands on the beat (the sequencer starts it that early)
static void leadInto(Engine::Voice& v, int lead, float rate) {
    if (lead < 0 || !v.segs) return;
    int n = 0;
    float ms = 0;
    while (n < v.nsegs && v.segs[n].kind != 'V' && v.segs[n].kind != 'G') ms += v.segs[n++].dur;
    if (n == 0 || ms <= 0) return;
    const float k = std::clamp(float(lead) * std::max(25.f, rate) / 100.f / ms, 0.25f, 4.f);
    for (int j = 0; j < n; ++j) v.segs[j].dur *= k;
}

// In an unmarked line let a rapid ornament run under one bow.
// Repeated notes and short leaps take their own stroke.
static void chooseStroke(Throw& hand, int key, int previous) {
    if (hand.join != JOIN_ANY || hand.length <= 0 || previous < 0) return;
    const int step = std::abs(key - previous);
    if (hand.length < .32f && (step == 0 || (step > 2 && hand.length > .075f)))
        hand.join = JOIN_STROKE;
}

static void reportWord(Status& status, int track, const char* word) {
    auto& all = status.speechWord;
    auto& one = status.speechWordT[track];
    std::strncpy(all, word, sizeof all - 1);
    all[sizeof all - 1] = 0;
    std::strncpy(one, word, sizeof one - 1);
    one[sizeof one - 1] = 0;
    status.speechT = track;
    ++status.speechN;
    ++status.speechNt[track];
}

void Engine::start(int t, int vi, int note, int vel, const Patch& P0, bool drum, bool sayAll, int flags, double glideFrom, float neck) {
    Voice& v = voiceAt(t, vi);
    const Track& tr = cur->song.tracks[size_t(t)];
    TrackRt& rt = trk[size_t(t)];
    if (playing && mode == 1 && !drum && std::any_of(P0.ops.begin(), P0.ops.end(), rotary)) {
        // Repeat the original key-contact sequence on each full pass.
        const double length = 16. * (cur->song.loop[1] - cur->song.loop[0]);
        const auto now = sampleClock + uint64_t(std::max(0, blockPos));
        const double position = beatAt(now) * 4;
        const double pass = length > 0 ? std::floor(position / length + 1e-9) : 0;
        if (!rt.manualSeed) rt.manualSeed = seeds[size_t(t)];
        if (pass != rt.manualPass) {
            seeds[size_t(t)] = rt.manualSeed;
            // First strike of a new loop, possibly after a silent lead-in.
            if (rt.manualPass >= 0) {
                const double beat = (position - pass * length) * .25;
                const double seconds = FreeFormEngine::beatsToSeconds(cur->song, beat, outsideBpm());
                const auto frames = uint64_t(std::round(std::max(0., seconds) * sr));
                // A host can jump further into the loop than this engine has run.
                rt.manualOrigin = now + 1 - std::min(now + 1, frames);
                rt.manualFrame = frames > now + 1 ? frames - (now + 1) : 0;
            }
            rt.manualPass = pass;
            // On a silent join the rack effect must start with the
            // same input fade as on its first pass. Leave tails alone.
            for (const auto& o : P0.ops) {
                if (!o.netUse || !rotary(o)) continue;
                const int seat = o.netUse->seat;
                auto* fx = o.netUse->pool->sharedOf(t, seat);
                if (fx && !fx->were.held && fx->level == 0) {
                    fx->run.reset();
                    rt.nets.over[seat] = 1;
                }
            }
        }
    }
    const bool layer = vi >= numVoices; // (a MANGLE operator's layer: the track's glide and accents are its own voices')
    insHush[t] = false; busHush = false; // (a note: the track's designs heard again, Engine::hushInserts)
    v.on = true;
    v.placeIndex = vi % numVoices;
    v.by = rt.nextBy >= 0 ? rt.nextBy : t;
    v.pedalWaiting = v.laneCaught = v.posted = false;
    v.says = sayAll;
    owned(v, striking);
    v.byHer = striking.hers && lineOf(t) != nullptr;
    v.held = !drum;
    v.released = false;
    v.note = note;
    v.vel = float(vel) / 127.f;
    // (PIANO, docs/PIANO.md: a modelled grand strikes its own strings and knocks its own case; the board rings the
    // others, open under the pedal, and is not told of this key)
    if (!drum && !layer && P0.sympathy > 0 && rt.board && !std::any_of(P0.ops.begin(), P0.ops.end(), [](const Op& o) { return o.type == OP_PIANO; }))
        rt.board->strike(note, v.vel, P0.hammerNoise);
    v.relVel = 0;
    v.gesture = {};
    v.bowAt = 0;
    // Track gestures even at zero depth so a live control can fade in
    // during a held note without inventing a second note-on.
    if (!drum && !layer && (P0.player>0 || std::any_of(P0.ops.begin(),P0.ops.end(),[](const Op& o){
        return o.type==OP_PIANO || o.type==OP_GUITAR || o.type==OP_STRUCK || o.type==OP_PHYS ||
               o.type==OP_WIND || o.type==OP_BRASS || o.type==OP_BUILT || o.type==OP_HAND;
    })))
    {
        const auto at = sampleClock + uint64_t(std::max(0, blockPos));
        auto hand = throwFor(t, flags);
        hand.reed = sharedReedPatch(P0);
        const bool bows = bowedOnly(P0);
        if (bows && P0.player > 0) chooseStroke(hand, reg(t, note), rt.performer.last);
        const bool slur = bows && rt.performer.flows(at, sr, v.snd, reg(t, note), hand.join);
        const bool piano = std::any_of(P0.ops.begin(), P0.ops.end(),
            [](const Op& o) { return o.type == OP_PIANO; });
        v.gesture = rt.performer.press(at, sr, v.snd, vi, reg(t, note), v.vel, slur, piano, hand);
    }
    v.gesture.neck=neck;
    if (strokeLog != nullptr && strokeLog->size() < strokeLog->capacity()) strokeLog->push_back({ sampleClock + uint64_t(std::max(0, blockPos)), t, note, v.gesture.hit });
    struckNow(v); v.over = false;
    exprStart(v, false);
    // (what the note before borrowed and this one has no use for goes back; what it needs is taken as it comes to it)
    v.flt.xf.lend(nullptr); v.flt2.xf.lend(nullptr);
    for (auto& c : v.combs) lent->mems.give(c);
    for (int k = 0; k < numOps; ++k) {
        OpState& s = v.ops[k];
        const Kernel kernel = n9::program(P0.ops[size_t(k)].type);
        if (kernel != Kernel::String && kernel != Kernel::Model && kernel != Kernel::Graph) lent->mems.give(s.mem);
        s.hold();
        if (s.mic != nullptr) s.mic->ready = false;
        if (!isSingingOp(P0.ops[size_t(k)])) lent->choirs.give(v.choirs[k]);
    }
    v.gen = tr.nGenV > 0 && lend(lent->moveds, v.mp, v.on); // (a general voice destination: its own copy of the patch, from its first control block)
    v.genStarted = false;
    v.genInit = false;
    v.mpBase = nullptr;
    for (int k = 0; k < 4; ++k) v.lfoAmt[k] = P0.lfo[size_t(k)].depth / 100; // (its depth: 1 unless set, section 31)
    const Patch& P = v.gen ? primeVoice(v, P0, t) : P0;
    v.nstack = 1;
    v.stack[0] = note; v.stackOwn[0] = v.own; v.stackBy[0] = int8_t(v.by);
    // (the key's pitch, as a fractional note: the track's tuning, the song's, or the DAW's, 2b.4)
    v.pitchTarget = keyPitch(t, note);
    v.glideMs = glideTime(P, flags); // a slide without a glide time slides as an acid line does
    v.pitch = glideFrom >= 0 && v.glideMs > 0 ? glideFrom : v.pitchTarget; // (glideFrom: a sounding pitch, tuned already)
    v.drv = DrvState(); // ---- the music driver (section 24): its tables from the top, tick 0 on this sample
    if (P.drv.on) {
        v.drv.on = true;
        v.drv.chord[0] = note; v.drv.chordOwn[0] = v.own; v.drv.chordBy[0] = int8_t(v.by);
        v.drv.nchord = 1;
        v.drv.cut0 = P.cut;
    }
    v.chip = ChipState(); // ---- CHIP (section 63): its macros from the top, tick 0 on this sample
    if (P.chip.on) chipNoteOn(v.chip);
    if (v.pitch != v.pitchTarget) { ++rt.glides; rt.slid = vi; rt.slidAt = sampleClock + uint64_t(std::max(0, blockPos)); }
    v.move = {};
    if (!drum && !layer) moveHand(v, P, v.pitch, true);
    if (!drum && !layer) {
        const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
        rt.inChord = rt.lastPitch >= 0 && now - rt.lastStartAt <= uint64_t(0.03 * sr);
        rt.lastPitch = note; rt.lastStartAt = now; rt.lastVoice = vi;
    }
    v.muted = (flags & NOTE_MUTED) != 0;
    v.accent = (flags & NOTE_ACCENT) != 0; v.slid = glideFrom >= 0; v.struck = true; ++v.played;
    if (!layer) rt.accRun = v.accent ? std::min(rt.accRun + 1, 3.f) : 0.f;
    v.accAmt = v.accent ? P.accent / 100 * (1 + 0.3f * (layer ? 0.f : rt.accRun - 1)) : 0.f;
    v.menv = 0;
    v.mst = 1;
    v.mmg = MsegRt();
    // (docs/CUBE.md part two: each path from its first place; a FREE one from where the track's last note had it)
    const int pv = rt.pathVoice;
    if (!layer) rt.pathVoice = vi;
    for (int q = 0; q < numPaths; ++q) {
        const Path& pa = P.paths[size_t(q)];
        if (pa.free && !layer && pv >= 0 && pv < numVoices) {
            if (pv != vi) v.path[q] = voiceAt(t, pv).path[q];
            v.path[q].rel = false;
            v.path[q].seg = std::clamp(v.path[q].seg, 0, std::max(0, pa.n - 1));
        } else pathStart(v.path[q], pa);
    }
    v.rnd = srand(t);
    v.lfoT = 0;
    v.lfoNew = 15;
    v.fresh = true;
    v.lfoAdd[0] = v.lfoAdd[1] = v.lfoAdd[2] = v.lfoAdd[3] = 0;
    v.lfoPosAdd[0] = v.lfoPosAdd[1] = v.lfoPosAdd[2] = v.lfoPosAdd[3] = 0;
    v.dacPh = 1;
    v.dacL = v.dacR = 0;
    v.dacX[0] = v.dacX[1] = v.dacY[0] = v.dacY[1] = 0;
    v.fade = 1; // a slot faded out by a steal starts again at full level
    v.fadeStep = 0;
    v.heard = 1;
    v.player = P0.sampler ? &rt.sampler : nullptr;
    if (P0.sampler) {
        auto& key = v.regionKey;
        key = {};
        key.preview = rt.sampler.preview;
        key.at = sampleClock + uint64_t(std::max(0, blockPos));
        key.note = std::clamp(note, 0, 127);
        key.velocity = std::clamp(vel, 1, 127);
        key.random = float(rnd(t) & 0xffffff) / 16777216.f;
        rt.sampler.event(*P0.sampler, key, v.age, rt.sampler.pedalEvent ? 4 : 0, 0);
        if (rt.sampler.pedalEvent) { v.held = false; v.released = true; }
    }
    v.last[0] = v.last[1] = 0;
    v.stereo = false;
    for (auto& o : v.outv) o = 0;
    v.body = {};
    for (int q = 0; q < 4; ++q) { v.n9Prev[q] = 0; v.n9Env[q] = v.n9InEnv[q] = 0; }
    for (int k = 0; k < 4; ++k) // (LFO 3 and 4 only when routed: a patch without them throws the dice as before)
        if ((P.lfoUsed[k] || (tr.labWaves&(1u<<k))) && (P.lfo[size_t(k)].retrig || P.lfo[size_t(k)].once)) { v.labTurns[k]=v.lfoPh[k] = 0; v.lfoHold[k < 2 ? k : k + 2] = srand(t); }
    const float w = P.width / 100;
    v.panOff = P.panMode == 1 ? (rt.altPan = -rt.altPan) * w * 0.8f : P.panMode == 2 ? srand(t) * w : P.panMode == 3 ? clampf(float(note - 60) / 24, -1, 1) * w : 0;
    const float macroAge = tr.mode == MODE_DRUMS ? tr.patch.age : 0;
    const float ageAmt = clampf((rt.lane[LD_AGE] >= 0 ? rt.lane[LD_AGE] : P.age) + macroAge, 0, 127) / 127;
    const Bank& bank = cur->bank;
    int voiceOp = -1;
    const Algo algo = algoOf(P);
    uint32_t dice = seeds[size_t(t)]; // where the dice would be when LIVE, below, asks how its rack is off true, were a patch here that rack: a throw an operator, its drift, and one a phase
    for (int i = 0; i < numOps; ++i) {
        const Op& o = P.ops[size_t(i)];
        const Kernel k = n9::program(o.type);
        for (int n = k == Kernel::Model || k == Kernel::Graph || o.type == OP_FM || ((o.type == OP_OSC || o.type == OP_TABLE || o.type == OP_PD) && o.unison == 1) ? 1 : 9; n > 0; --n) { dice ^= dice << 13; dice ^= dice >> 17; dice ^= dice << 5; }
    }
    const uint32_t offTrue = hash32(dice, uint32_t(placeOf(v)), 0xD71Fu); // (so a rack in a patch is off true just as it is by itself)
    for (int i = 0; i < numOps; ++i) {
        const Op& o = P.ops[size_t(i)];
        OpState& s = v.ops[i];
        const Kernel program = n9::program(o.type);
        s.st = program == Kernel::Silent ? 0 : 1;
        s.env = 0;
        s.lv = -1;
        s.mg = MsegRt();
        s.done = program == Kernel::Silent;
        s.o1 = s.o2 = 0;
        s.fast = false;
        s.drift = srand(t) * ageAmt * 35;
        const int copies = unisonOf(o);
        const bool apart = o.type == OP_FM && algo.out[i]; // (FM's copies: a carrier's start apart, a modulator's together)
        for (int u = 0; u < 8; ++u) {
            s.ph[u] = (o.type == OP_OSC || o.type == OP_TABLE || o.type == OP_PD) && o.unison == 1 ? 0 : o.type == OP_FM ? (apart ? kind::apart(copies, u) : 0) : frand(t);
            s.prev[u] = s.ph[u];
            s.sm[u] = kind::apart(copies, u);
            s.sp[u] = 0;
            s.fy1[u] = s.fy2[u] = s.fy3[u] = s.fy4[u] = 0;
            s.hb[u].reset();
        }
        s.vary = 1;
        s.gain = 1;
        s.nlp = 0;
        if (o.type == OP_TABLE && o.gen == GEN_NOISE) { oscStart(s, o, uint64_t(v.seed) * 4 + uint64_t(i)); } // (a meta cube's noise: seeded from the note)
        if (o.type == OP_OSC) { if (o.wave >= W_LIB0) oscStart(s, o, uint64_t(v.seed) * 4 + uint64_t(i)); else for (uint8_t& f : s.sflip) f = 0; } // (section 31: seeded from the note, no dice; SUB from the note's start)
        switch (program) {
        case Kernel::PCM: {
            int& rr = rt.rr[std::max(0, v.pad) & (maxPads - 1)][i];
            // a chop the operator carries is of one recording: that sample, no zones or round robins (section 31)
            const bool chopped = o.nsl > 0 && o.slice != -1;
            const int smp = chopped ? o.sample : bank.pick(o.sample, v.pad >= 0 ? note : reg(t, note), vel, o.rrMode, rr, rnd(t));
            s.smp = smp;
            if (o.rrMode == 3) { s.vary = s88m::pow(2.f, srand(t) * 30 / 1200); s.gain = 0.82f + frand(t) * 0.18f; }
            const Sample* sm = smp >= 0 && size_t(smp) < bank.samples.size() ? &bank.samples[size_t(smp)] : nullptr;
            const double len = sm != nullptr ? double(sm->length()) : 0;
            double st0 = std::floor(o.start / 100 * len * 0.95), end = len;
            if (sm != nullptr && !chopped && !sm->slices.empty() && o.slice >= 0) {
                const size_t k = size_t(o.slice) % sm->slices.size();
                st0 = sm->slices[k];
                end = k + 1 < sm->slices.size() ? sm->slices[k + 1] : len;
            } else if (sm != nullptr && (chopped || (o.slice == -2 && !sm->slices.empty()))) {
                // the operator's chop (or the sample's): slice k, or BY KEY the slice under the key, from the ROOT key up
                // (the sample's own root without one); a key past the slices plays nothing
                const int n = chopped ? o.nsl : int(sm->slices.size());
                const int* sl = chopped ? o.sl.data() : sm->slices.data();
                const int k = o.slice >= 0 ? o.slice % n : note - (o.root >= 0 ? o.root : sm->root);
                if (k < 0 || k >= n) st0 = end = 0;
                else {
                    st0 = std::min(double(sl[k]), len);
                    end = k + 1 < n ? std::clamp(double(sl[k + 1]), st0, len) : len;
                }
            }
            // a looping sample plays up to its loop's end, and round it while the note sounds
            if (sm != nullptr && sm->loop >= 0 && sm->loopEnd > sm->loop + 1 && o.slice == -1 && !o.rev) end = std::min(end, double(sm->loopEnd));
            s.end = end;
            s.st0 = st0;
            for (int u = 0; u < 8; ++u) s.sp[u] = o.rev ? end - 1 : st0;
            break;
        }
        case Kernel::Table:
            s.tOn = false;
            s.mt = 0;
            s.mp[0] = s.mp[1] = s.mp[2] = 0;
            if (o.morph.on && o.morph.mode == MORPH_AUTO && o.morph.n > 0 && o.tab != nullptr) morphAt(o.morph, *o.tab, 0, bpm, s.mp);
            s.me = 0;
            s.mst = 1;
            break;
        case Kernel::String: { // the string, excited: a burst of noise one period long, shaped by the excitation
            if (!lendMem(v, s)) { s.done = true; s.st = 0; break; }
            PluckState& pl = s.pl;
            std::fill_n(pl.buf, pluckLen, 0.f);
            s.kind.opType = s.kind.model = -1; s.kind.tick = nullptr; // (the string takes the memory a model had here: that model starts again before it reads it)
            pl.w = 0;
            pl.x1 = pl.apX = pl.apY = pl.dc = pl.dcY = 0;
            const double hz = o.fixed ? o.hz : noteHz(v.pad < 0 && cur->song.tracks[size_t(t)].oct ? keyPitch(t, note) : note) * RATIOS[o.ratio] * s88m::pow(2.0, o.fine / 1200);
            const int N = std::clamp(int(sr / std::max(1.0, hz)), 2, pluckLen - 2);
            if (o.wave != PL_BOWED) {
                const float bright = clampf(o.pos / 127, 0, 1);
                float lp = 0, lp2 = 0;
                const float k = o.wave == PL_SOFT ? 0.04f + bright * 0.3f : 0.15f + bright * 0.85f;
                const float amp = (o.wave == PL_SOFT ? 1.6f : 1.f) * (0.5f + 0.5f * v.vel);
                std::vector<float>* none = nullptr;
                (void)none;
                for (int j = 0; j < N; ++j) {
                    float x = srand(t);
                    lp += (x - lp) * k;
                    lp2 += (lp - lp2) * k;
                    x = o.wave == PL_SOFT ? lp2 * 1.5f : lp;
                    pl.buf[(pluckLen - N + j) & (pluckLen - 1)] = x * amp;
                }
                if (o.wave == PL_PICK) { // the pick's place on the string: a comb on the excitation
                    const int pp = std::max(1, int(float(N) * (0.08f + 0.2f * (1 - bright))));
                    for (int j = N - 1; j >= pp; --j) {
                        const int a = (pluckLen - N + j) & (pluckLen - 1), b = (pluckLen - N + j - pp) & (pluckLen - 1);
                        pl.buf[a] -= pl.buf[b] * 0.9f;
                    }
                }
                // remove the burst's DC, which would otherwise ring as a slow thump
                float m = 0;
                for (int j = 0; j < N; ++j) m += pl.buf[(pluckLen - N + j) & (pluckLen - 1)];
                m /= float(N);
                for (int j = 0; j < N; ++j) pl.buf[(pluckLen - N + j) & (pluckLen - 1)] -= m;
            }
            break;
        }
        case Kernel::Drum: s.dr.start(rnd(t), double(sampleClock - performanceOrigin + uint64_t(std::max(0, blockPos))) / sr); break;
        case Kernel::Choir: if (voiceOp < 0) voiceOp = i; s.mt = 0; break; // (mt: the vowel square's path, from the note)
        case Kernel::Model: case Kernel::Graph:
            if (!lendMem(v, s)) { s.done = true; s.st = 0; break; }
            v.circuit = offTrue ^ uint32_t(i) * 2654435761u;
            kindStart(s, o, v, note, v.vel, rnd(t), sampleClock + uint64_t(std::max(0, blockPos)));
            if (o.builtVoxMask != 0) { if (voiceOp < 0) voiceOp = i; s.mt = 0; }
            break;
        default: break;
        }
    }
    { // (52, LIVE) the first LIVE operator takes this voice's machine, its design bound afresh; the others play their print
        const size_t vix = placeOf(v);
        int want = -1;
        for (const Op& o : P.ops) if (want < 0 && o.liveProg >= 0 && size_t(o.liveProg) < cur->song.waves.size()) want = o.liveProg;
        if (want < 0) lent->racks.give(v.rack);
        else lend(lent->racks, v.rack, v.on, [&](const mc::Machine& m) { return m.has(cur->song.waves[size_t(want)]); }); // (one that played it last has it decoded)
        mc::Machine* mine = v.rack;
        bool taken = false;
        for (int i = 0; i < numOps; ++i) {
            OpState& s = v.ops[i];
            const Op& o = P.ops[size_t(i)];
            s.live = nullptr;
            if (RackOuts::Voice* a = auxVoice(v)) a->on = false; // (its AUX OUTs: from rest)
            if (!taken && o.liveProg >= 0 && size_t(o.liveProg) < cur->song.waves.size() && mine != nullptr && mine->bindLive(cur->song.waves[size_t(o.liveProg)])) {
                s.live = mine;
                // (DRIFT: each note its own wander, from the voice and the track's stream as it stands, read and not
                // drawn from, so nothing else the note throws changes and a render repeats; QUANT: the song's scale)
                s.live->setVoice(hash32(seeds[size_t(t)], uint32_t(vix), 0xD71Fu));
                s.live->setScale(pack::scaleMask(cur->song.steps), cur->song.key);
                { const float none[12] = { 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50 }; s.live->setLive(none, nullptr, bpmSong, 0, 0, playing); } // (its own from the first control block on)
                s.live->setNote(1, v.vel); // (THE RACKS: GATE held, VELOCITY the note's; GATE falls at release)
                s.liveX = s.liveY = 0; s.liveG = -1; s.juice.reset(); s.liveWide = false;
                s.live->setJuice(cur->song.waveJuice[size_t(o.liveProg)], sr, Juice::touch(v.vel));
                taken = true;
            }
        }
    }
    if (!drum && !layer && paraOn(tr)) { // PARAPHONIC (section 65): the key into the shared envelopes
        auto& pa = rt.para;
        int held = 0;
        for (int i = 0; i < numVoices; ++i) { const Voice& o = voiceAt(t, i); held += i != vi && o.on && o.held; }
        if (tr.paraTrig == PT_ANY || held == 0 || !pa.amp.on()) { pa.amp.trigger(); pa.men.trigger(); }
        pa.newest = v.age;
        if (tr.para == PARA_DIVIDE) { // every key divided down from one top octave: its phase locked to its note on the clock
            const double now = double(sampleClock - performanceOrigin + uint64_t(std::max(0, blockPos))) / sr, hz0 = 440.0 * s88m::pow(2.0, (double(v.pitchTarget) - 69) / 12);
            for (int i = 0; i < numOps; ++i) {
                const Op& o = P.ops[size_t(i)];
                OpState& s = v.ops[i];
                s.drift = 0;
                if (o.type != OP_OSC && o.type != OP_TABLE && o.type != OP_PD) continue;
                const double hz = o.fixed ? o.hz : hz0 * RATIOS[o.ratio] * s88m::pow(2.0, o.fine / 1200);
                const double ph = hz * now - std::floor(hz * now);
                const int nu = unisonOf(o);
                for (int u = 0; u < 8; ++u) { // (each copy of a unison from a top octave of its own)
                    const double dm = u >= nu || nu < 2 ? 1 : o.chorus > 0 ? s88m::pow(double(o.chorus), double(u) / (nu - 1)) : s88m::pow(2.0, double(o.detune) * (2.0 * u / (nu - 1) - 1) / 1200);
                    s.ph[u] = s.prev[u] = nu < 2 ? ph : eng::wrap(hz * dm * now + kind::apart(nu, u));
                }
            }
        }
    }
    v.spOn = false;
    v.graceAt = 0;
    v.choirOp = voiceOp;
    for (int i = 0; i < numOps; ++i) { // (THE SINGER's own line sings what is hers)
        const Op& o = P.ops[size_t(i)];
        if (!isSingingOp(o) || hers(v, P, o)) { lent->choirs.give(v.choirs[i]); lent->voxes.give(v.vox[i]); lent->throats.give(v.throats[i]); }
        else if (lend(lent->choirs, v.choirs[i], v.on)) {
            v.choirs[i]->~Choir();
            new (v.choirs[i]) Choir();
        }
    }
    if (voiceOp < 0 || sayAll) lent->words.give(v.word);
    if (voiceOp < 0 || !sayAll) lent->lyrics.give(v.lyric);
    v.segs = nullptr;
    if (voiceOp >= 0 && sayAll && lend(lent->lyrics, v.lyric, v.on)) { v.segs = v.lyric->s; v.maxSegs = allSegs; }
    if (voiceOp >= 0 && !sayAll && lend(lent->words, v.word, v.on)) { v.segs = v.word->s; v.maxSegs = maxSegs; }
    if (voiceOp >= 0 && v.segs) {
        v.nsegs = 0;
        const char* word = "ah";
        const Word* sw = nullptr; // (the syllable sung: its stress and its word, for SPOKEN's tune)
        if (sayAll) {
            for (const auto& g : tr.allSegs) if (v.nsegs < v.maxSegs) v.segs[v.nsegs++] = g;
            word = tr.words.empty() ? "ah" : tr.words[0].word.c_str();
        } else {
            const Word* wd = sungWord(t);
            sw = wd;
            if (wd != nullptr && !wd->segs.empty()) {
                for (const auto& g : wd->segs) if (v.nsegs < v.maxSegs) v.segs[v.nsegs++] = g;
                word = wd->word.c_str();
                if (wd->kind == 0) leadInto(v, rt.nextLead, P.speech.rate);
            } else if (rt.haveVowel) { v.segs[v.nsegs++] = rt.lastVowel; word = "-"; } // the vowel before, on a new voice
        }
        if (v.nsegs == 0) { phoneme("AA", v.segs[0]); v.nsegs = 1; } // (nothing to sing: ah)
        v.hold = -1;
        if (!sayAll) {
            for (int j = 0; j < v.nsegs; ++j) if (v.segs[j].kind == 'V') v.hold = j;
            if (v.hold < 0) for (int j = 0; j < v.nsegs; ++j) if (v.segs[j].kind == 'G' || v.segs[j].kind == 'S' || v.segs[j].kind == 'N') v.hold = j;
            if (v.hold >= 0 && v.segs[v.hold].kind == 'V') { rt.lastVowel = v.segs[v.hold]; rt.haveVowel = true; }
        }
        v.released = sayAll;
        v.spDone = false;
        for (int i = voiceOp; i < numOps; ++i) { // each VOICE / Neural9 VOX operator its own section
            const Op& o = P.ops[size_t(i)];
            if (!isSingingOp(o) || !v.choirs[i] || hers(v, P, o)) continue; // (THE SINGER's own line sings)
            ChoirSetup cs;
            choirSetup(cs, microtonal(v.t), o, P, reg(v.t, note), cur->song, float(vel) / 127.f, (flags & NOTE_PHRASE) != 0, std::max(rt.nextLen, 0.f) * 15 / std::max(1.f, float(bpm)) * 1000);
            cs.seed = rnd(t);
            if (sw != nullptr) { cs.stress = sw->stress; cs.content = !functionWord(sw->whole.empty() ? sw->word : sw->whole); }
            sing(v, i, v.released, cs);
        }
        v.spOn = true;
        reportWord(st, t, word);
    }
}

// operator k's choir starts on the voice's word, with what its engines need besides
void Engine::sing(Voice& v, int k, bool released, const ChoirSetup& cs) {
    Choir& c = *v.choirs[k];
    c.lent = true;
    if (Choir::needsVox(cs)) lend(lent->voxes, v.vox[k], v.on);
    if (Choir::needsTube(cs)) lend(lent->throats, v.throats[k], v.on);
    c.vox = v.vox[k]; c.throat = v.throats[k];
    c.desk = nullptr;
    if (c.vox != nullptr) lent->desks.take(c.desk, v.on);
    c.start(v.segs, v.nsegs, v.hold, released, cs, sr);
    lent->desks.give(c.desk);
}

// The segments a note sings: carried (the last word's closing consonants, sung legato into this one), then the word.
// hold: the last vowel (held for the note's length), else a sound that can be held.
static void wordInto(Engine::Voice& v, const Seg* carried, int nCarried, const Word* wd) {
    if (!v.segs) { v.nsegs = 0; v.hold = -1; return; }
    v.nsegs = 0;
    for (int j = 0; j < nCarried && v.nsegs < v.maxSegs; ++j) v.segs[v.nsegs++] = carried[j];
    if (wd != nullptr) for (const auto& g : wd->segs) if (v.nsegs < v.maxSegs) v.segs[v.nsegs++] = g;
    if (v.nsegs == nCarried && v.nsegs < v.maxSegs) phoneme("AH", v.segs[v.nsegs++]);
    v.hold = -1;
    for (int j = nCarried; j < v.nsegs; ++j) if (v.segs[j].kind == 'V') v.hold = j;
    if (v.hold < 0) for (int j = nCarried; j < v.nsegs; ++j) if (v.segs[j].kind == 'G' || v.segs[j].kind == 'S' || v.segs[j].kind == 'N') v.hold = j;
}

int Engine::keyOf(const Voice& v, const Patch& P) {
    return v.stack[keyAt(v, P)];
}
double Engine::overKey(const Voice& v) {
    int far = 0; for (int j = 0; v.pad < 0 && j < v.nstack; ++j) if (std::abs(v.stack[j] - v.note) > std::abs(far)) far = v.stack[j] - v.note;
    return far;
}
int Engine::keyAt(const Voice& v, const Patch& P) {
    int k = std::max(0, v.nstack - 1);
    if (P.priority != KP_LAST) for (int j = 0; j < v.nstack; ++j) if (P.priority == KP_LOW ? v.stack[j] < v.stack[k] : v.stack[j] > v.stack[k]) k = j;
    return k;
}
// Whether a blown instrument's player goes on with the breath of the last note: it was let go only just now, there is air left in
// it, and the new note asks for no start of its own, by an accent or as a phrase's first. A key struck again while it is held is
// the same breath with the tongue put to it. How that sounds is each instrument's own (OneBreath.h)
bool Engine::breathGoesOn(const Voice& v, const Patch& P, int flags) const {
    const Op* o = blownOf(P);
    const wind::Tonguing* how = o == nullptr ? nullptr : wind::tonguingOf(o->type == OP_BRASS, o->wave);
    if (how == nullptr || !v.on || (flags & (NOTE_ACCENT | NOTE_PHRASE))) return false;
    const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
    const auto since = [&](uint64_t then) { return now > then ? double(now - then) / sr : 0.; };
    if (v.held) return true;
    if (how->soon > 0 && since(trk[size_t(v.t)].lastStartAt) > double(how->soon)) return false;
    const double gap = since(v.liftedAt);
    return gap <= wind::GAP && s88m::exp(-4.6 * gap / wind::breathOut(o->type == OP_BRASS, o->wave, o->env.r)) >= wind::LEFT;
}
bool Engine::keeps(const Voice& v, const Patch& P, int snd, int flags) const {
    if (P.sampler) return false; // a new stroke needs its own selection and heads
    if (!(P.keep || breathGoesOn(v, P, flags)) || !v.on || v.over || v.fadeStep > 0 || v.snd != snd || v.pad >= 0 || v.layer >= 0) return false;
    for (int i = 0; i < numOps; ++i) if (P.ops[size_t(i)].type != OP_OFF && !v.ops[i].done && !v.ops[i].fast) return true;
    return false;
}
// A voice is struck: the newest on its track, with dice of its own. They come from the track and how many notes it has struck
// since PLAY, so a song plays the same each time, at any block size, and whatever the other tracks do.
void Engine::struckNow(Voice& v) {
    TrackRt& rt = trk[size_t(v.t)];
    if (v.player) v.player->stop(v.age);
    v.age = rt.newestAge = ++ageCount;
    v.seed = hash32(uint32_t(v.t) + 1, ++rt.starts, 0xD1CEu) | 1u;
}

// the glide, the keys and the marks are a slur's; the envelopes begin again from where they are
void Engine::strikeAgain(Voice& v, int note, int vel, const Patch& P, int flags, bool glide) {
    retarget(v, note, vel, P, flags, glide);
    v.struck = true; v.fresh = true; v.mst = 1;
    for (int i = 0; i < numOps; ++i) if (P.ops[size_t(i)].type != OP_OFF && !v.ops[i].done && !v.ops[i].fast) v.ops[i].st = 1;
    TrackRt& rt = trk[size_t(v.t)];
    struckNow(v);
    rt.lastVoice = int(placeOf(v)) - v.t * numVoices; rt.lastStartAt = sampleClock + uint64_t(std::max(0, blockPos));
}

// The dice for a gesture. A written note's are its place in the song, so a bar is played the same whether the song was started
// from the top, from that bar or by a host, and differently each time round; a live note's are how many there have been since PLAY.
// (A ninety-sixth of a step apart is another note: finer than that is the arithmetic of finding the place)
uint32_t Engine::diceAt(int t, uint32_t count, uint32_t salt) const {
    const double at = trk[size_t(t)].nextPos;
    return at >= 0 ? hash32(cur->song.seed, uint32_t(t), touch::tick(at + wentBack), salt) : hash32(cur->song.seed ^ 0x11FEu, uint32_t(t), count, salt);
}

void Engine::moveHand(Voice& v, const Patch& P, double from, bool plucked) {
    v.move = {};
    bool open = false;
    const hand::Manner* m = P.drv.on || v.pad >= 0 ? nullptr : hand::mannerOf(P, reg(v.t, v.note), open);
    if (m == nullptr) return;
    TrackRt& rt = trk[size_t(v.t)];
    const uint64_t now = sampleClock + uint64_t(std::max(0, blockPos));
    // two strings that move together are one hand's doing, or one foot's: the same dice
    const bool together = rt.moved && now >= rt.movedAt && double(now - rt.movedAt) <= .03 * sr;
    if (!together) {
        rt.moveSince = rt.moved && now > rt.movedAt ? float(double(now - rt.movedAt) / sr) : 0.f;
        rt.moveSeed = diceAt(v.t, ++rt.moves, 0x51DEu); rt.movedAt = now; rt.moved = true;
    }
    if (v.glideMs <= 0) from = v.pitchTarget;                        // (GLIDE at nothing: the hand is simply there)
    int others = 0;
    for (int i = 0; i < numVoices; ++i) { const Voice& w = voices[size_t(v.t * numVoices + i)]; others += &w != &v && w.on && w.held && w.pad < 0; }
    const hand::Asked a { float(from), float(v.pitchTarget), v.glideMs / 1000, float(std::fabs(rt.nextLen) * 15 / bpm), rt.moveSince, plucked, others > 0 };
    const bool slides = std::fabs(from - v.pitchTarget) > .01;
    if (!slides && plucked && open) return;                          // (an open string: no hand on it)
    v.move = slides ? hand::slide(*m, a, rt.moveSeed) : plucked ? hand::land(*m, a, rt.moveSeed) : hand::Move {};
    if (!slides && !plucked) { v.move.on = true; v.move.from = float(v.pitchTarget); v.move.seed = rt.moveSeed; }
    v.move.t0 = now;
    if (m->shake > 0) hand::rocking(v.move, *m, rt.moveSeed);
    v.pitch = v.move.at(0, v.pitchTarget);
}

void Engine::retarget(Voice& v, int note, int vel, const Patch& P, int flags, bool glide) {
    TrackRt& rt = trk[size_t(v.t)];
    const uint64_t at = sampleClock + uint64_t(std::max(0, blockPos));
    v.bowAt = 0;
    const bool stroke = !v.held && bowedOnly(P); // (a bow back on a string that rings)
    auto hand = throwFor(v.t, flags);
    hand.reed = sharedReedPatch(P);
    if (stroke && P.player > 0) chooseStroke(hand, reg(v.t, note), rt.performer.last);
    const bool flows = stroke && rt.performer.flows(at, sr, v.snd, reg(v.t, note), hand.join);
    const bool turns = v.held && hand.join >= JOIN_STROKE && bowedOnly(P);
    if (v.gesture.slot >= 0)
        v.gesture = rt.performer.press(at, sr, v.snd, v.gesture.slot, reg(v.t, note),
            float(vel) / 127, (v.held && !turns) || flows, v.gesture.hand >= 0, hand);
    v.note = note;
    v.posted = false;
    owned(v, striking);
    v.byHer = striking.hers && lineOf(v.t) != nullptr;
    v.pitchTarget = keyPitch(v.t, note);
    v.glideMs = glideTime(P, flags);
    if (v.drv.nchord > 1) { v.drv.chord[0] = note; v.drv.chordOwn[0] = v.own; v.drv.chordBy[0] = int8_t(v.by); v.drv.nchord = 1; } // (gone on to another key: the chord it was cycling through is over)
    const double was = v.pitch;
    if (!glide || v.glideMs <= 0) v.pitch = v.pitchTarget;
    else if (v.pitch != v.pitchTarget) { ++rt.glides; rt.slid = int(placeOf(v)) - v.t * numVoices; rt.slidAt = at; }
    if (v.layer < 0) moveHand(v, P, v.pitch != v.pitchTarget ? was : v.pitchTarget, false);
    exprStart(v, true);
    v.vel = float(vel) / 127.f;
    v.relVel = 0;
    rt.lastPitch = note;
    // a voice already let go holds no keys: a slide into it (the gate held again, below) starts the stack afresh. Kept,
    // the note let go would be "still held" under this one, its note-off already past: this note's off would fall
    // back to it and the voice would sound on through rests and into the next section (a MONO slide over a bar line)
    if (!v.held) v.nstack = 0;
    if (v.nstack >= 16) { std::memmove(v.stack, v.stack + 1, sizeof(int) * 15); std::memmove(v.stackOwn, v.stackOwn + 1, sizeof(uint32_t) * 15); std::memmove(v.stackBy, v.stackBy + 1, 15); v.nstack = 15; }
    v.stackOwn[v.nstack] = v.own; v.stackBy[v.nstack] = int8_t(v.by); v.stack[v.nstack++] = note;
    v.muted = (flags & NOTE_MUTED) != 0;
    v.accent = (flags & NOTE_ACCENT) != 0; v.slid = glide; v.struck = false; ++v.played;
    rt.accRun = v.accent ? std::min(rt.accRun + 1, 3.f) : 0.f;
    v.accAmt = v.accent ? P.accent / 100 * (1 + 0.3f * (rt.accRun - 1)) : 0.f;
    // a slide holds the gate: a voice the sequencer just let go of carries on where it was
    v.held = true;
    v.released = false;
    for (int i = 0; i < numOps; ++i) {
        OpState& s = v.ops[i];
        if (P.ops[size_t(i)].type == OP_OFF) continue;
        if (s.st == 4 && !s.fast) s.st = stroke && !flows ? 1 : 2;
        if (s.mg.rel && !s.mg.tail && !s.fast) { s.mg.rel = false; } // (an MSEG let go and held again: on as if held)
        else if (s.mg.tail && !s.fast && !s.mg.done) { const float o = s.mg.out; s.mg = MsegRt(); s.mg.from = s.mg.raw = s.mg.out = o; } // (from where it fell to)
    }
    if (v.mst == 3) v.mst = 2;
    for (PathRt& r : v.path) if (r.rel) { r.rel = false; } // (a path let go and held again: on as if held)
    if (v.mmg.rel) { const float o = v.mmg.out; v.mmg = MsegRt(); v.mmg.from = v.mmg.raw = v.mmg.out = o; }
    v.graceAt = 0;
    if (v.spOn && v.segs) { // the next word, sung straight on from this one (legato: one breath, the tract gliding)
        {
            const Word* wd = sungWord(v.t);
            const bool melisma = wd == nullptr || wd->kind == 1;
            // the last word's closing consonants, not sung yet, go on the front of this one ("lis-ten-to": the N
            // carried into "to"), so the vowel sustains to the join and the consonants make the join; on a melisma
            // they go after the vowel carried on (they close its last note)
            Seg carried[16];
            int nc = 0;
            if (!v.spDone && v.hold >= 0 && v.choir() && v.choir()->segIndex() <= v.hold)
                for (int j = v.hold + 1; j < v.nsegs && nc < 16; ++j)
                    if (v.segs[j].kind != 'P' && !(melisma && (v.segs[j].kind == 'V' || v.segs[j].kind == 'G'))) carried[nc++] = v.segs[j];
            if (melisma) {
                const Seg held = v.hold >= 0 && v.hold < v.nsegs ? v.segs[v.hold] : rt.lastVowel;
                v.nsegs = 0;
                v.segs[v.nsegs++] = held;
                if (wd != nullptr) for (const auto& g : wd->segs) if (g.kind != 'V' && g.kind != 'G' && v.nsegs < v.maxSegs) v.segs[v.nsegs++] = g;
                for (int j = 0; j < nc && v.nsegs < v.maxSegs; ++j) v.segs[v.nsegs++] = carried[j];
                v.hold = 0;
            } else {
                wordInto(v, carried, nc, wd);
                if (v.hold >= 0 && v.segs[v.hold].kind == 'V') { rt.lastVowel = v.segs[v.hold]; rt.haveVowel = true; }
            }
            v.spDone = false;
            for (int vo = 0; vo < numOps; ++vo) { // every section sings it
                const Op& o = P.ops[size_t(vo)];
                if (!isSingingOp(o) || !v.choirs[vo] || hers(v, P, o)) continue;
                ChoirSetup cs;
                choirSetup(cs, microtonal(v.t), o, P, reg(v.t, note), cur->song, float(vel) / 127.f, false, std::max(rt.nextLen, 0.f) * 15 / std::max(1.f, float(bpm)) * 1000);
                cs.seed = rnd(v.t);
                if (wd != nullptr && !melisma) { cs.stress = wd->stress; cs.content = !functionWord(wd->whole.empty() ? wd->word : wd->whole); }
                sing(v, vo, false, cs);
            }
            reportWord(st, v.t, wd != nullptr ? wd->word.c_str() : "-");
        }
    }
}

void Engine::release(Voice& v, bool fast) {
    if (cur && basePatchOf(v).sampler && (fast || !v.released)) {
        const auto now = sampleClock + uint64_t(std::max(0, blockPos));
        trk[size_t(v.t)].sampler.event(*basePatchOf(v).sampler, v.regionKey, v.age,
            fast ? 3 : 2, double(now - v.regionKey.at) / sr);
    }
    v.bowAt = 0;
    if (v.gesture.slot>=0 && v.held)
        trk[size_t(v.t)].performer.lift(sampleClock+uint64_t(std::max(0,blockPos)),sr,v.snd,v.gesture.slot);
    if (fast) handsOff(v);
    v.pedalWaiting = v.laneCaught = false;
    v.graceAt = 0;
    if (v.chip.on) chipRelease(v.chip, patchOf(v).chip); // (section 63: the macros go past their release points)
    if (v.held) v.liftedAt = sampleClock + uint64_t(std::max(0, blockPos));
    v.held = false;
    v.released = true;
    // (a voice whose release is its envelope's sings on under it)
    const auto sungOut = [&](int i) { return !fast && cur != nullptr && patchOf(v).ops[size_t(i)].env.ring; };
    for (int i = 0; i < numOps; ++i) if (v.choirs[i] && !sungOut(i)) v.choirs[i]->release();
    const bool singing = v.spOn && !v.spDone && !fast;
    for (int i = 0; i < numOps; ++i) {
        OpState& s = v.ops[i];
        // the choir lets its envelope go when the word's last sounds are sung
        if (singing && cur != nullptr && isSingingOp(patchOf(v).ops[size_t(i)]) && !sungOut(i)) continue;
        if (s.st && s.st < 4) s.st = 4;
        if (fast) s.fast = true;
        // (a bow leaves the string ringing: BowPlayer.h)
        const Patch& P = patchOf(v);
        const Op& o = P.ops[size_t(i)];
        s.ring = 0;
        if (o.type == OP_PHYS && P.player > 0) {
            const float amount = std::min(1.f, P.player / 100);
            if (kind::bowedOf(o.wave) >= 0) s.ring = bow::RING * amount;
            else if (kind::sectionOf(o.wave) && !kind::pluckedSection(o.wave))
                s.ring = 720 * amount;
        }
        if (s.live != nullptr) s.live->setNote(0, v.vel); // (THE RACKS: the key let go, the design's GATE falls)
    }
    v.mst = 3;
}

// ====================================================================== render
float Engine::renderVoice(Voice& v, int i0, int i1, float* place) {
    if (const auto& map = basePatchOf(v).sampler) {
        auto& rt = trk[size_t(v.t)];
        float* l = (place ? place : currentVoiceOut() ? currentVoiceOut() : &trackBuf[size_t(v.t * 2 * maxBlock)]) + i0;
        bool sounding = false;
        const float peak = rt.sampler.render(*map, cur->bank, v.age, sr, rt.sampler.bend, l, l + maxBlock,
            i1 - i0, v.fade, v.fadeStep, sounding, v.last);
        v.heard = peak;
        v.fade -= v.fadeStep * float(i1 - i0);
        if (v.fade <= 0 || (!v.held && !sounding)) v.stop();
        return peak;
    }
    // a sung note let go waits a moment for a next note to join legato; when none comes, it is let go
    if (v.graceAt > 0 && sampleClock + uint64_t(i0) >= v.graceAt) release(v, false);
    float peak = 0;
    VoiceBlock& b = blockScratch();
    // A host boundary can split a step anywhere. Advance patched envelopes
    // per sample so even the short final chunk follows the same curve.
    const int step = cur->song.tracks[size_t(v.t)].seq.patched ? 1 : CTL;
    // Keep a split control step until all its samples have sounded.
    // A short host block must not advance a bow or the bellows twice.
    const Patch& patch = patchOf(v);
    const bool ramp = playing && lanes.manuals &&
        std::any_of(patch.ops.begin(), patch.ops.end(), wheel);
    const bool resume = step == CTL &&
        (sharedReedPatch(patch) || stringPatch(patch) || organPatch(patch) || ramp);
    if (!resume) v.bowAt = 0;
    for (int i = i0; i < i1; i += b.n) {
        b.n = std::min(step - v.bowAt, i1 - i);
        if (v.drv.on) { const int64_t u = v.drv.nextS - v.drv.pos; if (u > 0 && u < b.n) b.n = int(u); } // (a driver's tick starts a block)
        if (v.chip.on) { const int64_t u = v.chip.nextS - v.chip.pos; if (u > 0 && u < b.n) b.n = int(u); } // (and a chip's macro tick, section 63)
        b.bowStep = resume;
        if (!voiceControl(v, i, b)) break;
        if (resume) {
            for (int k = 0; k < numOps; ++k) {
                if (!v.bowAt) v.bowFrom[k] = b.opLv0[k];
                b.opLv0[k] = v.bowFrom[k];
            }
        }
        peak = std::max(peak, renderScalar(v, b, i, place));
        if (resume) v.bowAt = (v.bowAt + b.n) % CTL;
    }
    voiceFlush(v);
    return peak;
}

// one control block of a voice: envelopes, LFOs, routes, glide, the filter's target, the operators' constants.
// False when the voice has ended. It touches only this voice and the engine's dice, so a group of voices can
// have all their blocks worked out before any of their samples (VoiceSimd.cpp), the dice in the same order.
bool Engine::voiceControl(Voice& v, int i, VoiceBlock& b) {
    const int n = b.n;
    const Song& S = cur->song;
    const Track& tr = S.tracks[size_t(v.t)];
    TrackRt& rt = trk[size_t(v.t)];
    if (v.gen) { // its own copy of the patch (again when the song's changed), moved below
        const Patch& base = basePatchOf(v);
        if (v.mpBase != &base) { static_cast<PatchVoice&>(*v.mp) = base; v.mpBase = &base; }
        else if (v.mp->turns != base.turns) followSound(*v.mp, base);
        v.genStarted = true;
    }
    const Patch& P = patchOf(v);
    const Algo A = algoOf(P);
    const Bank& bank = cur->bank;
    // ---- the music driver (section 24): the ticks due at this block's first sample (renderVoice ends blocks on them)
    DrvState& dv = v.drv;
    const bool dOn = dv.on && P.drv.on;
    if (dOn) {
        for (int guard = 0; guard < 64 && dv.pos >= dv.nextS; ++guard) {
            driverTick(v, P);
            dv.next += sr / P.drv.tickHz(bpm);
            dv.nextS = std::max(dv.pos + 1, int64_t(std::llround(dv.next)));
        }
        dv.pos += n;
    }
    // ---- CHIP (section 63): the macro ticks due at this block's first sample (renderVoice ends blocks on them too)
    ChipState& cs = v.chip;
    const bool cOn = cs.on && P.chip.on;
    if (cOn) {
        for (int guard = 0; guard < 64 && cs.pos >= cs.nextS; ++guard) {
            chipTick(cs, P.chip);
            cs.next += sr / P.chip.tickHz(bpm);
            cs.nextS = std::max(cs.pos + 1, int64_t(std::llround(cs.next)));
        }
        cs.pos += n;
    }
    const int lane = rt.laneNow;
    const float* laneValues = rt.lane;
    const bool drums = tr.mode == MODE_DRUMS;
    // on a drum track the track's CUTOFF, RESONANCE and AGE move every pad from where it is
    const float mCut = drums ? tr.patch.cut - 110 : 0, mRes = drums ? tr.patch.res - 10 : 0, mAge = drums ? tr.patch.age : 0;
    float ol[4];
    float* opLv = b.opLv;
    float* opPan = b.opPan;
    double opHz[4] = {};
    // PARAPHONIC (section 65): its carriers gated by the key, its filter and envelopes the track's (DIVIDE: no drift)
    const bool para = paraOn(tr) && v.layer < 0 && v.pad < 0;
    const float slop = para && tr.para == PARA_DIVIDE ? 0.f : clampf(P.slop, 0, 100) / 100;
    const float envK = v.card.envScale(slop);
    const double esr = sr * envK; // the voice card's envelope times: every time is scaled by envK
    const double dt = n / sr;
    v.lfoT += dt;
    // the mod envelope; an accent makes its decay shorter (the acid line's accent)
    const float menvD = P.menv.d * (v.accent ? 1 - 0.6f * clampf(v.accAmt, 0, 1) : 1.f);
    if (P.menv.m.n > 0) v.menv = msegStep(v.mmg, P.menv.m, v.mst == 3, n * 1000.0 / esr, P.menv.r, false); // (an MSEG, section 64)
    else if (v.mst == 1) { v.menv += float(n / std::max(1.0, P.menv.a * esr / 1000)); if (v.menv >= 1) { v.menv = 1; v.mst = 2; } }
    else if (v.mst == 2) v.menv += (P.menv.s / 100 - v.menv) * float(1 - v.mMenv.exp(-4.6 * n / std::max(1.0, menvD * esr / 1000)));
    else v.menv -= v.menv * float(1 - v.mMenv.exp(-4.6 * n / std::max(1.0, P.menv.r * esr / 1000)));
    if (para) v.menv = rt.para.men.v; // (the shared one)
    double pitch = rt.bend + v.card.semis((double(sampleClock - cardOrigin) + i) / sr, slop); // (the cards' drift on the clock since PLAY)
    if (v.x.mode != VoiceExpr::NONE) { exprStep(v, n); pitch += v.x.now[XD_BEND]; } // (the note's own bend: Mpe.h)
    double rpitch = 0; // the voice's PITCH routes alone (an operator's PITCH MOD scales them for it, section 31)
    float cut = 0, res = 0, drv = 0, tpos = 0, tposY = 0, tposZ = 0, fm = 1, pan = 0, vol = 1, bend = 0, det = 0, pw = 0, vowel = 0, ageMod = 0, sstart = 0, vecXMod = 0, vecYMod = 0;
    ol[0] = ol[1] = ol[2] = ol[3] = 1;
    float amp = 0;
    for (int k = 0; k < 4; ++k) if (A.out[k]) amp = std::max(amp, v.ops[k].env);
    const bool horn = P.player > 0 && P.ops[0].type == OP_BRASS && P.ops[0].wave != 5 && v.gesture.slot >= 0 && v.gesture.hit.on;
    const touch::Lipped lipped = horn ? touch::lipped(v.gesture.hit, P.ops[0].wave, P.player * .02f) : touch::Lipped {};
    const auto lfo = [&](int k, float rateAdd) {
        const Lfo& L = P.lfo[size_t(k)];
        double* ph = v.lfoPh + (k & 2);
        float* hold = v.lfoHold + (k & 2) * 2;
        const double hz = lfoHz(L, rateAdd, bpm, v.mLfo[k]);
        const bool shared = L.share && !L.retrig && !L.once && v.layer < 0 && v.pad < 0;
        if (shared) {
            TrackRt::Turns& T = rt.lfoTurns[k];
            const uint64_t now = sampleClock + uint64_t(i + n);
            if (T.from != cardOrigin) { T.turns = 0; T.at = T.from = cardOrigin; }
            const double turns = T.turns + double(int64_t(now - T.at)) / sr * hz;
            if (now > T.at) { T.turns = turns; T.at = now; }
            v.labTurns[k]=turns;
            v.lfoPh[k] = turns - std::floor(turns);
            const int64_t turn = int64_t(std::floor(turns + double(L.phase) / 360));
            hold[k & 1] = lfoThrow(turn, k); hold[(k & 1) + 2] = lfoThrow(turn - 1, k);
        }
        const uint8_t bit = uint8_t(1 << k);
        const double oldPhase=v.lfoPh[k];
        const float y = lfoValue(L, hz, ph, hold, k & 1, v.lfoT, shared ? 0 : dt, throwOf(v), v.lfoPosAdd[k], dt, v.lfoLag[k], v.lfoNew & bit);
        if(!shared) v.labTurns[k]+=v.lfoPh[k]-oldPhase+(v.lfoPh[k]<oldPhase);
        v.labHz[k]=v.lfoPh[k]==oldPhase && !shared?0:hz;
        if (!(L.wait > 0 && v.lfoT * 1000 < L.wait)) v.lfoNew = uint8_t(v.lfoNew & ~bit);
        return y;
    };
    float lv0 = lfo(0, horn ? v.lfoAdd[0] + lipped.rate : v.lfoAdd[0]);
    float lv1 = lfo(1, v.lfoAdd[1]);
    float lv2 = (P.lfoUsed[2] || (tr.labWaves&4)) ? lfo(2, v.lfoAdd[2]) : 0.f;
    float lv3 = (P.lfoUsed[3] || (tr.labWaves&8)) ? lfo(3, v.lfoAdd[3]) : 0.f;
    lv0 *= horn ? v.lfoAmt[0] - lipped.less * P.lfo[0].depth / 100 : v.lfoAmt[0]; lv1 *= v.lfoAmt[1]; lv2 *= v.lfoAmt[2]; lv3 *= v.lfoAmt[3]; // (LFO n AMOUNT, from the last block; its depth, section 31)
    float src[numModSrcs] = { 0, v.menv, lv0, lv1, glfo, v.vel, float(reg(v.t, v.note) - 60) / 24, std::max(rt.modWheel, modWheelUi), v.rnd, amp,
                              lane < 0 ? 0.f : float(lane - 64) / 64, singer, lv2, lv3, v.relVel };
    exprSources(v, src); // PRESSURE, SLIDE, BEND
    // (docs/CUBE.md part two) the paths: on through their places (the voice card's envelope times, as the envelopes'), each
    // a source of three, PATH n X Y Z, 0..1
    for (int q = 0; q < P.npaths; ++q) {
        const Path& pa = P.paths[size_t(q)];
        if (pa.n <= 0) continue;
        pathStep(v.path[q], pa, v.mst == 3, n * 1000.0 / esr, bpm);
        for (int a = 0; a < 3; ++a) src[MS_PATH1X + 3 * q + a] = v.path[q].at[a] / 127;
    }
    float lfoRate[4] = { 0, 0, 0, 0 }, lfoPos[4] = { 0, 0, 0, 0 };
    float gx[Track::maxGen];
    if (v.gen) for (int j = 0; j < tr.nGenV; ++j) gx[j] = 0;
    // the track's destinations are moved by its most recent voice (a global source reads the same from any)
    const bool isNewest = tr.genT && v.age == rt.newestAge;
    if (isNewest) for (const Route& r : P.mod) if (r.dst > 0 && !r.code && r.slot < 0 && rt.hasDest(r.dst)) rt.routed(r.dst) = 0;
    // an old destination's own code (a route's x, or a lane's on one that had none: (value - 64) / 64)
    auto moveByCode = [&](int code, float x) {
        switch (code) {
        case 1: pitch += x * 24; rpitch += x * 24; break;
        case 2: cut += x * 127; break;
        case 3: res += x * 127; break;
        case 4: drv += x * 127; break;
        case 5: tpos += x * 127; break;
        case 6: fm *= std::max(0.f, 1 + x * 2); break;
        case 7: case 8: case 9: case 10: ol[code - 7] *= std::max(0.f, 1 + x * 2); break;
        case 11: pan += x; break;
        case 12: vol *= std::max(0.f, 1 + x); break;
        case 13: bend += x * 127; break;
        case 14: det += x * 50; break;
        case 15: sstart += x; break;
        case 16: lfoRate[0] += x * 64; break;
        case 17: lfoRate[1] += x * 64; break;
        case 18: pw += x * 50; break;
        case 19: vowel += x; break;
        case 20: ageMod += x * 127; break;
        case 21: tposY += x * 127; break;
        case 22: tposZ += x * 127; break;
        case MD_LFO3RATE: lfoRate[2] += x * 64; break;
        case MD_LFO4RATE: lfoRate[3] += x * 64; break;
        case MD_LFO1SHAPE: case MD_LFO1SHAPE + 1: case MD_LFO1SHAPE + 2: case MD_LFO4SHAPE: lfoPos[code - MD_LFO1SHAPE] += x * 127; break;
        case MD_VEC_X: vecXMod += x * 100.f; break;
        case MD_VEC_Y: vecYMod += x * 100.f; break;
        default: break;
        }
    };
    for (const Route& r : P.mod) {
        if (!r.src || !r.dst || r.amt == 0) continue;
        float x = src[r.src] * r.amt / 100;
        if (r.via) x *= src[r.via]; // (section 31: the amount scaled by a second source)
        if (!r.code) { // a general destination: a voice's (its slot), or the track's
            if (r.slot >= 0) { if (v.gen) gx[r.slot] += x; }
            else if (isNewest && rt.hasDest(r.dst)) rt.routed(r.dst) += x;
            continue;
        }
        moveByCode(r.code, x);
    }
    for (int j = 0; j < tr.nCodeLane; ++j) { const float ln = rt.glane[size_t(tr.codeLane[j])]; if (ln >= 0) moveByCode(dests()[size_t(tr.codeLane[j])].code, (ln - 64) / 64); }
    for (int k = 0; k < 4; ++k) { v.lfoAdd[k] = lfoRate[k]; v.lfoPosAdd[k] = lfoPos[k]; v.lfoNow[k] = src[k < 2 ? 2 + k : 10 + k]; }
    unsigned routedRack = 0;
    if (v.gen) { // the general voice destinations: from the song's patch, a lane's value, the routes; glided through two 2 ms lags
        const Patch& base = basePatchOf(v);
        const float g = float(1 - s88m::exp(-double(n) / (0.002 * sr)));
        const auto& D = dests();
        for (int j = 0; j < tr.nGenV; ++j) {
            const DestDef& d = D[size_t(tr.genV[j])];
            const float ln = rt.glane[size_t(tr.genV[j])];
            if (!v.genInit) { v.gxM[j] = v.gxN[j] = gx[j]; v.glM[j] = v.glN[j] = ln; }
            else {
                v.gxM[j] += (gx[j] - v.gxM[j]) * g;
                v.gxN[j] += (v.gxM[j] - v.gxN[j]) * g;
                if (ln < 0 || v.glN[j] < 0) v.glM[j] = v.glN[j] = ln; // (a lane comes and goes at once)
                else { v.glM[j] += (ln - v.glM[j]) * g; v.glN[j] += (v.glM[j] - v.glN[j]) * g; }
            }
            const float val = destApplyVoice(d, *v.mp, base, v.glN[j], v.gxN[j]);
            if (d.field == F_RACK) routedRack |= 1u << d.op;
            if (d.field == F_LFO_AMOUNT) v.lfoAmt[std::clamp(d.op, 0, 3)] = val;
        }
        v.genInit = true;
        if (P.glide != base.glide) v.glideMs = P.glide; // (GLIDE moved: the slide in progress follows)
        if (v.accent && P.accent != base.accent) v.accAmt = P.accent / 100 * (1 + 0.3f * (rt.accRun - 1));
    }
    // the pattern's lane sets its parameter outright
    // a ramp (or the host's automation) on the track's CUTOFF, RES, DRIVE, ENV and AGE glides across the block
    const float behind = 1 - float(i + n) / float(blockLen);
    const float lagCut = (rt.smNow[0] - rt.smPrev[0]) * behind, lagRes = (rt.smNow[1] - rt.smPrev[1]) * behind;
    const float lagDrv = (rt.smNow[2] - rt.smPrev[2]) * behind, lagEnv = (rt.smNow[3] - rt.smPrev[3]) * behind;
    const float lagAge = (rt.smNow[4] - rt.smPrev[4]) * behind;
    const float cardCut = v.card.cutOffset(slop), cardRes = v.card.resOffset(slop);
    float cutBase = P.cut + mCut + cardCut - lagCut, resBase = P.res + mRes + cardRes - lagRes, drvBase = P.drive - lagDrv;
    // the pattern's lanes: a perform parameter's lane writes it (0..127 over its range) and a perform move (or
    // automation) of the track's own shifts it from there; a modulation lane moves it about its own
    float fenvLane = 0;
    bool fenvLaned = false;
    if (laneValues[LD_CUTOFF] >= 0) cutBase = laneValues[LD_CUTOFF] + mCut + cardCut + (drums ? 0.f : tr.patch.cut - lagCut - tr.base[0].cut);
    if (laneValues[LD_RES] >= 0) resBase = laneValues[LD_RES] + mRes + cardRes + (drums ? 0.f : tr.patch.res - lagRes - tr.base[0].res);
    if (laneValues[LD_DRIVE] >= 0) drvBase = laneValues[LD_DRIVE] + (drums ? 0.f : tr.patch.drive - lagDrv - tr.base[0].drive);
    if (laneValues[LD_ENV] >= 0) { fenvLane = TP_MIN[TP_ENV] + (TP_MAX[TP_ENV] - TP_MIN[TP_ENV]) * laneValues[LD_ENV] / 127 + tr.patch.fenv - lagEnv - tr.base[0].fenv; fenvLaned = true; }
    // a TABLE X/Y/Z lane moves the operator's own point (glided with it); the routes move it as they are
    const float tLane[3] = { laneValues[LD_TABLEX] >= 0 ? laneValues[LD_TABLEX] - 64 : 0.f, laneValues[LD_TABLEY] >= 0 ? laneValues[LD_TABLEY] - 64 : 0.f,
                             laneValues[LD_TABLEZ] >= 0 ? laneValues[LD_TABLEZ] - 64 : 0.f };
    const float tRoute[3] = { tpos, tposY, tposZ };
    tpos += tLane[0]; // (the other operators' pos: as before)
    if (laneValues[LD_FM] >= 0) fm *= laneValues[LD_FM] / 64;
    if (laneValues[LD_BEND] >= 0) bend += laneValues[LD_BEND];
    if (laneValues[LD_VOWEL] >= 0) vowel += (laneValues[LD_VOWEL] - 64) / 64;
    const float age = clampf((laneValues[LD_AGE] >= 0 ? laneValues[LD_AGE] : P.age - lagAge) + mAge + ageMod, 0, 127) / 127;
    // glide: an exponential approach in pitch with a fixed time, whatever the interval (the acid line's slide)
    if (v.pitch != v.pitchTarget && !(dOn && P.drv.porta > 0)) { // (a driver's portamento moves it a tick at a time)
        if (v.move.on) {} // (a hand's way there: below)
        else if (v.glideMs > 0) {
            const double g = 1 - s88m::exp(-n / (v.glideMs / 1000.0 / 3 * sr));
            v.pitch += (v.pitchTarget - v.pitch) * g;
            if (std::fabs(v.pitch - v.pitchTarget) < 1e-3) v.pitch = v.pitchTarget;
        } else v.pitch = v.pitchTarget;
    }
    if (v.move.on) {
        // (a note let go half way: the hand goes on to where it was going, under the finger that stops the string)
        const double t = (double(sampleClock + uint64_t(i + n)) - double(v.move.t0)) / sr;
        v.move.pace(t, v.glideMs / 1000);
        v.pitch = v.move.at(t, v.pitchTarget);
        if (v.move.over(t)) { v.move.on = false; v.pitch = v.pitchTarget; }
    }
    if (dOn) pitch += (dv.arpAbs ? keyPitch(v.t, dv.arp) - v.pitch : double(dv.arp)) + double(dv.vib); // the ARP table, the chord, the vibrato
    if (cOn) pitch += (cs.arpAbs ? keyPitch(v.t, cs.arp) - v.pitch : double(cs.arp)) + double(cs.cents) / 100; // (section 63: the ARP and PITCH macros)
    const double pmul = s88m::pow(2.0, pitch / 12);
    const double noteHzNow = 440.0 * v.mNote.pow2((v.pitch - 69) / 12); // noteHz
    const double baseHz = noteHzNow * pmul;
    b.baseHz = baseHz;
    // the filter (Filter.h): its coefficients glide to these across the block, or jump at a note's start
    const bool grit = P.grit || age > 0.35f;
    b.grit = grit;
    // a patch without a filter still answers the track's CUTOFF, RES and ENV (perform, automation): moved from
    // where the song has them, they bring in the 12 dB low-pass, open at first (a drum kit's pads the same)
    int& filt = b.filt;
    filt = P.filter;
    float fenvBase = fenvLaned ? fenvLane + lagEnv : P.fenv; // (fenv takes the lag off below)
    if (filt == 0) {
        const Track::Base& B0 = tr.base[0];
        const float mc = tr.patch.cut - lagCut - (drums ? 110.f : B0.cut), mr = tr.patch.res - lagRes - (drums ? 10.f : B0.res);
        const float me = tr.patch.fenv - lagEnv - B0.fenv;
        if (mc < -0.5f || mr > 0.5f || std::fabs(me) > 0.5f) {
            filt = 1;
            cutBase = 127 + std::min(0.f, mc) + cardCut; // (mc, mr and me have the smoothing's lag in them)
            resBase = std::max(0.f, mr) + cardRes;
            fenvBase = me + lagEnv;      // (fenv takes the lag off below)
        }
    }
    if (dOn) { // the FILTER table: the cutoff moved from the patch's, the resonance set; a patch without a filter gets the 12 dB one
        if (dv.cutOn) cutBase += dv.cut;
        if (dv.res >= 0) resBase += dv.res - P.res;
        if (filt == 0 && P.drv.tab[DT_FILTER].n > 0) filt = 1;
    }
    if (filt) {
        const float fenv = fenvBase - lagEnv + (v.accent ? v.accAmt * 45 : 0.f);
        const double c = clampd(cutBase + cut + fenv * v.menv + P.keytrack / 100 * float(v.pitch - 60), 0, 127);
        double fc = std::min(20 * v.mFc.pow2(c / 127 * 9.8), sr * 0.45);
        if (grit) fc = 20 * s88m::pow(2.0, std::round(s88m::log2(fc / 20) * 8) / 8);
        const double rr = clampd(resBase + res + (v.accent ? v.accAmt * 8 : 0.f), 0, 127) / 127;
        b.fc = fc;
        b.rr = rr;
        b.shape = clampd(P.fshape, 0, 127) / 127;
        b.ramp = v.fresh ? 0 : n;
        v.filtAt[0] = clampf(cutBase + cut, 0, 127); v.filtAt[1] = clampf(resBase + res, 0, 127); v.filtAt[2] = fenvBase - lagEnv;
    }
    // the second filter: its own cutoff, resonance and share of the filter envelope; KEYTRACK, the cards and GRIT as the first's
    b.filt2 = P.filter2;
    if (P.filter2) {
        const double c = clampd(double(P.cut2 + cardCut) + double(P.fenv2 * v.menv) + P.keytrack / 100 * float(v.pitch - 60), 0, 127);
        b.fc2 = std::min(20 * v.mFc2.pow2(c / 127 * 9.8), sr * 0.45);
        if (grit) b.fc2 = 20 * s88m::pow(2.0, std::round(s88m::log2(b.fc2 / 20) * 8) / 8);
        b.rr2 = clampd(P.res2 + cardRes, 0, 127) / 127;
        b.shape2 = clampd(P.fshape2, 0, 127) / 127;
        b.ramp = v.fresh ? 0 : n;
        b.push = s88m::pow(10.f, clampf(P.push, -24, 24) / 20);
        b.lift = 1 / std::sqrt(b.push);
    }
    b.push0 = v.fresh ? b.push : v.push; b.lift0 = v.fresh ? b.lift : v.lift;
    v.push = b.push; v.lift = b.lift;
    v.filtOn = filt != 0;
    // The line has its own clock and stereo history, but follows the same filter targets as this key.
    const bool singingTail = v.byHer && v.layer < 0 && !v.says && rt.lastVoice >= 0 &&
        &v == &voices[size_t(v.t * numVoices + rt.lastVoice)] && singerFilter(v, i, b);
    if (para) { // the newest key's voice sets the shared filter; none runs in a voice
        auto& pa = rt.para;
        if (v.age == pa.newest) { pa.filt2 = b.filt2; if (b.filt2) { pa.fc2 = float(b.fc2); pa.rr2 = float(b.rr2); pa.shape2 = float(b.shape2); } }
        b.filt2 = 0; // (both shared, one after the other: each voice drives before them)
        if (v.age == pa.newest) { pa.filt = filt; if (filt) { pa.fc = float(b.fc); pa.rr = float(b.rr); pa.shape = float(b.shape); } }
        filt = 0;
    }
    const float driven = clampf(drvBase + drv, 0, 127), drive = 1 + driven / 127 * 6;
    b.drive = drive;
    b.curve = std::min(1.f, driven / DRIVE_FULL);
    b.curve0 = v.fresh ? b.curve : v.curve;
    v.curve = b.curve;
    // a singer's headroom into the drive's tanh (which a filter always runs): a choir's sum at forte was driven into it
    // with no DRIVE asked for (crest 14.5 dB clean, 7.8 through it: the "saturated, distorted" choir of pass one,
    // docs/VOICE-MEASURED.md section 8). The level in is lowered and the level out raised by the same: the same gain
    // where it is clean, the saturation only where DRIVE asks for it
    b.hr = 1;
    for (const Op& o : P.ops) if (isSingingOp(o)) { b.hr = std::max(1.f, VOICE_HEADROOM / drive); break; }
    bool rackReady = false;
    bool alive = singingTail; // keep the newest key's control clock through the coda
    const float leak = age * 0.004f;
    for (int k = 0; k < 4; ++k) {
        const Op& o = P.ops[size_t(k)];
        OpState& s = v.ops[k];
        if (s.mem && s.kind.opType == OP_BUILT && o.type != OP_BUILT) kind::dropBuilt(s.kind);
        if (!rackReady && (s.live || o.type == OP_NET)) {
            rackReady = true;
            for (int j = 0; j < 12; ++j) {
                float& now = v.rackNow[j];
                int& left = v.rackLeft[j];
                float goal = P.rack[j];
                for (int controlIndex = 0; controlIndex < tr.controls; ++controlIndex) {
                    const auto& lead = tr.control[controlIndex];
                    if (lead.dial != j || lead.source >= S.nTracks) continue;
                    const auto& source = trk[size_t(lead.source)];
                    if (!source.hasDest(lead.lane)) continue;
                    const float value = source.laneOf(lead.lane);
                    if (value < 0) continue;
                    goal = value * (100.f / 127);
                    routedRack |= 1u << j;
                }
                // Routes and lanes already have their own smoothing above.
                if (v.fresh || (routedRack & (1u << j))) left = 0;
                else if (goal != v.rackGoal[j]) left = int(esr * .05);
                v.rackGoal[j] = goal;
                if (left <= n) { now = goal; left = 0; }
                else { now += (goal - now) * float(n) / float(left); left -= n; }
            }
        }
        if (s.live && o.liveProg >= 0 && size_t(o.liveProg) < S.waves.size()) { s.live->retune(S.waves[size_t(o.liveProg)]); const float hit = Juice::touch(v.vel); s.juice.set(S.waveJuice[size_t(o.liveProg)], float(sr), hit); if (s.liveWide) s.juiceR.set(S.waveJuice[size_t(o.liveProg)], float(sr), hit); s.live->setJuice(s.juice.amount(), sr, hit); } // (a rack's knob turned under the note)
        b.program[k] = n9::compile(o, cOn && P.chip.voice[k] != CV_NONE,
            s.live && o.liveProg >= 0 && size_t(o.liveProg) < S.waveSet.size());
        if (b.program[k] == Kernel::Silent) { opLv[k] = 0; continue; }
        const double ratio = RATIOS[o.ratio] * s.mRatio.pow2((o.fine + s.drift) / 1200);
        opHz[k] = o.fixed ? o.hz * pmul * s.mFixed.pow2(s.drift / 1200) : (o.keytrack ? baseHz : 261.63 * pmul) * ratio;
        if (!o.fixed && o.coarse != 0 && o.type != OP_SAMPLE) opHz[k] *= s88m::exp2(double(o.coarse) / 12.0);
        if (o.pmod != 100 && rpitch != 0) opHz[k] *= s88m::pow(2.0, rpitch * (double(o.pmod) / 100 - 1) / 12); // (PITCH MOD)
        const bool chipK = b.program[k] == Kernel::Chip;
        if (chipK) opHz[k] = chipQuantHz(opHz[k], P.chip.clock, P.chip.voice[k]); // (section 63: on its period register)
        if (o.type == OP_DRUM) {
            // the circuit has its own envelopes; the operator's env.d scales them (above), a fast release fades it
            if (s.fast) s.gain *= float(s88m::exp(-n / (0.008 * sr)));
            const bool laid = laidOver(o.env);
            if (laid) layOver(s, o.env, n, leak, esr);
            else s.env = s.dr.done ? 0.f : std::max(s.dr.amp, 0.05f) * s.gain;
            if (s.dr.done || s.gain < 1e-3f) { s.done = true; s.st = 0; s.env = 0; }
            if (!s.done && A.out[k]) alive = true;
            opLv[k] = s.done ? 0 : o.level / 100 * (1 - o.vel / 100 * (1 - v.vel)) * ol[k] * s.gain * (laid ? s.env : 1.f);
        } else if (o.type >= OP_PHYS && kind::ownsEnvelope(o.type)) {
            // (section 70) the model shapes its own notes: VEL is not applied, and the note lasts until the model has died away; a
            // fast release (a stolen voice) fades it as a drum's. An envelope that a hand has set, or that has points, is laid over it
            if (s.fast) s.gain *= float(s88m::exp(-n / (0.008 * sr)));
            const bool drawn = o.env.m.n > 0, shared = para && A.out[k], builtDrawn = drawn && o.type == OP_BUILT;
            const bool laid = !s.done && (builtDrawn || (!shared && (laidOver(o.env) || (o.env.ring && s.st == 4))));
            if (!laid) s.env = 1.f;
            else if (builtDrawn) envStep(s, o.env, n, leak, esr);
            else layOver(s, o.env, n, leak, esr);
            const bool voxOver = o.type != OP_BUILT || o.builtVoxMask == 0 || v.spDone || !v.spOn;
            const bool kOver = !builtDrawn && ((o.type == OP_BUILT && o.builtVoxMask == 3) || kind::finished(s.kind, s.pl.buf, o.type));
            if (s.st != 0 && ((voxOver && kOver) || s.gain < 1e-3f)) { s.done = true; s.st = 0; }
            if (s.done) {
                s.env = 0;
                if (o.type == OP_BUILT) {
                    kind::dropBuilt(s.kind);
                }
                if (o.type == OP_BUILT || o.type == OP_STRUCK) b.program[k] = Kernel::Silent; // no restart while another operator rings
            }
            if (o.netUse) rt.nets.open(o.netUse->seat, laidOver(o.env) ? s.env : 1.f);
            if (!s.done && A.out[k]) alive = true;
            opLv[k] = s.done ? 0 : o.level / 100 * s.env * ol[k] * s.gain;
        } else {
            if (para && A.out[k]) { // a key's gate: open in 2 ms; let go, shut in 8 ms (the last keys ring on through the shared release)
                if (s.st == 1 || s.st == 2) s.env = std::min(1.f, s.env + float(n / (0.002 * sr)));
                else if (s.st == 4 && (s.fast || rt.para.held > 0 || !rt.para.amp.on())) {
                    s.env -= float(n / (0.008 * sr));
                    if (s.env <= 0) { s.env = 0; s.st = 0; s.done = true; }
                }
            } else if (!v.bowAt) envStep(s, o.env, b.bowStep ? CTL : n, leak, esr);
            if (!s.done && A.out[k]) alive = true;
            opLv[k] = o.level / 100 * std::max(s.env, s.done ? 0 : leak * 4) * (1 - o.vel / 100 * (1 - v.vel)) * ol[k] * s.gain;
            if (chipK) opLv[k] = CHIP_VOL[chipLevelIndex(opLv[k])]; // (section 63: its level on the 4-bit log table)
        }
        // Match the quiet soundboard output to the other Material contacts.
        if (P.body.on && o.type == OP_PIANO) opLv[k] *= 5.f;
        opPan[k] = clampf(o.pan / 64 + pan + v.panOff, -1, 1);
    }
    // 4-Corner Constant-Power Equal-Energy Modulatable Vector XY Pad across Neural9 V1–V4
    {
        const Track& vTr = cur->song.tracks[size_t(v.t)];
        if (!P.body.anchored && !P.body.physical && (P.body.on || vTr.vecOn)) {
            const float tx = clampf(((P.body.on ? P.body.values[material::X] : vTr.vecX) + vecXMod) / 100.f, 0.f, 1.f);
            const float ty = clampf(((P.body.on ? P.body.values[material::Y] : vTr.vecY) + vecYMod) / 100.f, 0.f, 1.f);
            if (v.fresh) { v.vecXCur = tx; v.vecYCur = ty; }
            else {
                const float g = float(1.0 - s88m::exp(-double(n) / (0.008 * sr)));
                v.vecXCur += (tx - v.vecXCur) * g;
                v.vecYCur += (ty - v.vecYCur) * g;
            }
            const float vx = clampf(v.vecXCur, 0.f, 1.f);
            const float vy = clampf(v.vecYCur, 0.f, 1.f);
            const float ce[4] = { (1.f - vx) * (1.f - vy), vx * (1.f - vy), (1.f - vx) * vy, vx * vy };
            float eSum = 0.f;
            int nAct = 0;
            for (int k = 0; k < 4; ++k) if (P.ops[size_t(k)].type != OP_OFF) { eSum += ce[k]; ++nAct; }
            if (nAct >= 2 && eSum > 1e-4f) {
                for (int k = 0; k < 4; ++k) if (P.ops[size_t(k)].type != OP_OFF) opLv[k] *= std::sqrt(ce[k] / eSum);
            }
        }
    }
    if (!alive) {
        if (v.held && v.gesture.slot>=0)
            rt.performer.lift(sampleClock+uint64_t(i),sr,v.snd,v.gesture.slot);
        v.stop();
        return false;
    }
    if (v.fresh) { // SAMPLE START routes move the start point of a new note
        v.fresh = false;
        if (sstart != 0)
            for (int k = 0; k < 4; ++k) {
                OpState& s = v.ops[k];
                if (P.ops[size_t(k)].type != OP_SAMPLE || P.ops[size_t(k)].rev) continue;
                const double off = clampd(sstart, -1, 1) * (s.end - s.st0);
                for (double& p : s.sp) p = clampd(p + off, 0, std::max(0.0, s.end - 2));
            }
        if (v.gen) { // an operator's SAMPLE START moved (OP n SAMPLE START): from there, as the note starts
            const Patch& base = basePatchOf(v);
            for (int k = 0; k < 4; ++k) {
                OpState& s = v.ops[k];
                const float d = P.ops[size_t(k)].start - base.ops[size_t(k)].start;
                if (d == 0 || P.ops[size_t(k)].type != OP_SAMPLE || P.ops[size_t(k)].rev) continue;
                const double off = clampd(d / 100, -1, 1) * (s.end - s.st0);
                for (double& p : s.sp) p = clampd(p + off, 0, std::max(0.0, s.end - 2));
            }
        }
    }
    // the choir: its frame clock and filters, and when its word is over, its envelope goes
    if (v.spOn) {
        bool anyV = false, allDone = true; // (each VOICE operator its own section, under its own controls)
        for (int vo = 0; vo < numOps; ++vo) {
            const Op& o = P.ops[size_t(vo)];
            if (!isSingingOp(o)) continue;
            if (hers(v, P, o)) { // (THE SINGER's line sings: the voice only lasts as long as its note)
                anyV = true;
                opLv[vo] = 0;
                if (!v.released) allDone = false;
                else if (v.ops[vo].st && v.ops[vo].st < 4) v.ops[vo].st = 4;
                continue;
            }
            Choir* chP = v.choirs[vo];
            if (!chP) continue;
            Choir& ch = *chP;
            anyV = true;
            ChoirCtl cc;
            cc.keys = keyTable(v.t);
            cc.vowelShift = clampf(o.vowel / 64 + vowel, -1, 1);
            cc.sqX = (o.type == OP_VOICE) ? clampf(o.pos + tpos, 0, 127) : 64.f;
            cc.sqY = (o.type == OP_VOICE) ? clampf(o.posY + tLane[1] + tposY, 0, 127) : 64.f;
            if (o.type == OP_VOICE && o.morph.on && o.morph.mode == MORPH_AUTO && o.morph.n > 0) { // the vowel square's path (the cube's automorph, on a square of 128 x 128)
                static const WaveSet square = [] { WaveSet w; w.frames = 128 * 128; w.dims[0] = 128; w.dims[1] = 128; w.dims[2] = 1; return w; }();
                OpState& vs = v.ops[vo];
                vs.mt += double(n) / sr * 1000;
                float mp[3];
                morphAt(o.morph, square, vs.mt, bpm, mp);
                cc.sqX = clampf(mp[0] + tpos + tLane[0], 0, 127);
                cc.sqY = clampf(mp[1] + tLane[1] + tposY, 0, 127);
            }
            cc.sqPull = (o.type == OP_VOICE) ? o.vsq / 100 : 0.f;
            cc.hz = baseHz;
            cc.tune = o.singCoarse + o.singFine / 100; // COARSE, FINE (roadmap 14.2)
            cc.len = o.len >= 13 ? o.len : voiceOf(o).len;
            cc.size = P.speech.size;
            cc.rd = o.rd; cc.effort = o.effort; cc.ring = o.singRing; cc.open = o.open; cc.tongue = o.tongue; cc.nasal = o.nasal;
            cc.breath = o.type == OP_BUILT && !ch.vox ? clampf(o.breath / 400.f, 0.f, .25f) : o.breath / 100.f;
            if (P.body.anchored) {
                cc.effort=clampf(cc.effort+60*P.body.delta(material::Force),0,100);
                cc.open=clampf(cc.open+60*P.body.delta(material::Openness),0,100);
                cc.size=clampf(cc.size+30*P.body.delta(material::Length),0,100);
            }
            cc.growl = o.growl; cc.fry = o.fry;
            cc.vibRate = o.vibRate; cc.vibDepth = P.speech.vib / 100 * 0.5f; cc.vibDelay = o.vibDelay; cc.vibReg = o.vibReg;
            cc.overshoot = microtonal(v.t) ? 0.f : o.overshoot; cc.diction = o.diction; cc.legato = o.legato;
            cc.just = o.just; cc.spread = o.spread; cc.blend = o.blend; cc.stage = o.stage; cc.whistle = o.whistle; cc.wharm = o.wharm; cc.shape = o.shape;
            cc.cons = (o.type == OP_BUILT) ? 0.55f : (o.cons / 100.f);
            cc.rate = P.speech.rate; cc.glide = P.speech.glide;
            cc.vel = v.vel;
            cc.root = rt.chordRoot;
            cc.tones = rt.chordTones;
            if (o.glottis == 1) { cc.wave = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0]; cc.wavePos = clampf(o.posZ + tposZ + tLane[2], 0, 127); }
            cc.cube = o.cube;
            ch.control(n, cc);
            // when its word is over, the section's envelope goes
            if (ch.finished() || !ch.active()) { if (!v.spDone && v.ops[vo].st && v.ops[vo].st < 4) v.ops[vo].st = 4; }
            else allDone = false;
            if (vo != v.choirOp) continue;
            const Singer& g0 = ch.singer(0); // (the screen's singer: the first section's)
            auto& pic = picture[v.t];
            pic.ready = true;
            pic.f1 = g0.f1;
            pic.f2 = g0.f2;
            ch.areaNow(0, pic.area, pic.velum);
            pic.voice = g0.now.av;
            const Seg& sg = v.segs ? v.segs[std::clamp(ch.segIndex(), 0, std::max(0, v.nsegs - 1))] : rt.lastVowel;
            std::memcpy(pic.phone, sg.k, sizeof pic.phone);
            singer = clampf((g0.f1 - 250) / 500, 0, 1) * 2 - 1;
        }
        if (anyV && allDone) v.spDone = true;
    }
    const bool circuit = drums && P.ops[0].type == OP_DRUM; // (a drum's circuit is struck harder by an accent: its loudness is its own)
    const float accGain = 1 + (v.accent && !circuit ? 0.6f * clampf(v.accAmt, 0, 1.5f) : 0.f);
    const float vlev = P.level / 100 * vol * accGain * (cOn && P.chip.mac[MAC_VOL].n > 0 ? CHIP_VOL[cs.vol] : 1.f); // (section 63: the VOL macro, 4-bit steps)
    b.vlev = vlev; // the track's level, pan and mute: its strip (Process.cpp)
    // the DAC: bits (and AGE wearing them down) and the rate it runs at
    const int bitsN = age > 0 ? std::min(P.bits, int(std::lround(12 - age * 8))) : P.bits;
    const float bits = bitsN < 16 ? s88m::pow(2.f, float(bitsN - 1)) : 0;
    b.bits = bits;
    // Only the first unit of wear fades from the original converter.
    // The driver's fixed four-bit register takes precedence over wear.
    b.wearMix = 1;
    if (age > 0 && age < 1.f / 127 && P.bits > bitsN && !(dOn && P.drv.digi)) {
        b.wearMix = age * 127;
        b.cleanBits = P.bits < 16 ? s88m::pow(2.f, float(P.bits - 1)) : 0;
    }
    b.law = bits > 0 ? P.law : 0;
    const double dacInc = P.rate > 0 ? DAC_RATES[std::clamp(P.rate, 0, 3)] / sr : 0;
    b.dacInc = dacInc;
    if (dOn && P.drv.digi) { b.bits = 8; b.dacInc = 7812.5 / sr; } // the 4-bit volume register: 16 levels at 7.8 kHz
    const int crush = std::max(P.crush > 0 ? int(clampf(P.crush, 0, 127) / 127 * 40) : 0, int(age * age * 24)); // (CRUSH bounded: an int from a float out of range is undefined)
    b.crush = crush;
    // per-block operator constants
    b.clear();
    b.sr = sr;
    double (&inc)[4][8] = b.inc;
    double (&srate)[4][8] = b.srate;
    int* nus = b.nus;
    float *wp = b.wp, *pwv = b.pwv, *pdAmt = b.pdAmt, *nk = b.nk, *fbScale = b.fbScale;
    int* mip = b.mip;
    Corners* tc = b.tc;
    const Sample** smp = b.smp;
    int* plD = b.plD;
    float *plC = b.plC, *plG = b.plG, *plS = b.plS, *plBow = b.plBow;
    DrumParams* dp = b.dp;
    for (int k = 0; k < 4; ++k) {
        const Op& o = P.ops[size_t(k)];
        OpState& s = v.ops[k];
        if (b.program[k] == Kernel::Silent) continue;
        const int nu = s.live && o.liveProg >= 0 ? 1 : unisonOf(o); // (CHORUS doubles a single voice; a kind's model may take none: 57.2)
        nus[k] = nu;
        wp[k] = clampf(o.bend + bend, 0, 127);
        pwv[k] = clampf(o.pw + pw + (o.lowY ? (tposY + tLane[1]) * 0.75f : 0.f), 2, 98) / 100; // (a cube's shape standing still: its Y is the width)
        // the wave it plays, and the chip tricks: its own, or the driver's WAVE and PULSE tables on the operators they drive
        int wv = o.wave;
        b.syncSrc[k] = o.sync - 1;
        b.ringSrc[k] = o.ring - 1;
        if (dOn) {
            if ((P.drv.tab[DT_WAVE].ops >> k) & 1) {
                if (dv.wave >= 0) wv = o.type == OP_OSC ? oscWave(dv.wave) : o.type == OP_PD ? std::min(int(dv.wave), PD_COUNT - 1) : wv;
                if ((dv.flags & DRV_SYNC) && b.syncSrc[k] < 0) b.syncSrc[k] = (k + 3) % 4; // (the STELLATE 84's: from the operator before)
                if ((dv.flags & DRV_RING) && b.ringSrc[k] < 0) b.ringSrc[k] = (k + 3) % 4;
                b.test[k] = (dv.flags & DRV_TEST) != 0;
                if (dv.flags & DRV_MUTE) opLv[k] = 0;
            }
            if (dv.pw >= 0 && ((P.drv.tab[DT_PULSE].ops >> k) & 1)) pwv[k] = clampf(dv.pw / 40.95f + pw, 2, 98) / 100;
        }
        if (cOn && cs.duty >= 0 && P.chip.voice[k] == CV_NONE) pwv[k] = CHIP_DUTY[cs.duty & 3]; // (section 63: the DUTY macro on an operator's own pulse)
        b.wave[k] = wv;
        if (b.syncSrc[k] >= 0 || b.ringSrc[k] >= 0 || b.test[k]) b.tricks = true;
        fbScale[k] = o.type == OP_FM ? o.fb / 100 * 0.55f : o.fb / 100 * 1.5f;
        if (o.type == OP_SAMPLE) smp[k] = s.smp >= 0 && size_t(s.smp) < bank.samples.size() ? &bank.samples[size_t(s.smp)] : nullptr;
        if (o.type == OP_SAMPLE && o.alt && smp[k] != nullptr) if (const Sample* c = o.alt->find(s.smp)) smp[k] = c; // (section 62: its CODEC and XFADE's copy)
        // ROOT (section 31): the key the operator's own sample plays at its pitch; every zone moves with it (their roots apart as recorded)
        const int rootShift = o.type == OP_SAMPLE && o.root >= 0 ? o.root - (o.sample >= 0 && size_t(o.sample) < bank.samples.size() ? bank.samples[size_t(o.sample)].root : 60) : 0;
        double maxInc = 0;
        b.base[k] = opHz[k] / sr;
        // the unison spread: 2^(detune (2u / (nu - 1) - 1) / 1200), as a lowest ratio and a step (two powers, not nu);
        // CHORUS (57.1): from the note to its ratio, r^(u / (nu - 1)) (DETUNE and its routes have no say)
        const bool byRatio = nu > 1 && o.chorus > 0;
        const double dStep = byRatio ? s.mDetStep.pow2(s88m::log2(double(o.chorus)) / (nu - 1)) : nu > 1 ? s.mDetStep.pow2((o.detune + det) * 2.0 / (nu - 1) / 1200) : 1;
        double dm = byRatio ? 1 : nu > 1 ? s.mDetLow.pow2(-(o.detune + det) / 1200) : 1;
        for (int u = 0; u < nu; ++u, dm *= dStep) {
            const double wm = nu > 1 ? dm * v.card.wander((double(sampleClock - cardOrigin) + i) / sr, slop, k * 8 + u) : dm; // (each copy's own slow walk)
            inc[k][u] = opHz[k] * wm / sr;
            b.umul[k][u] = wm;
            maxInc = std::max(maxInc, inc[k][u]);
            if (o.type == OP_SAMPLE && smp[k] != nullptr) {
                srate[k][u] = smp[k]->rate / sr * (o.keytrack ? opHz[k] / (440.0 * s.mSmpRoot.pow2((double(o.root < 0 ? smp[k]->root : smp[k]->root + rootShift) + double(smp[k]->tune) / 100 - 69) / 12)) : RATIOS[o.ratio] * s88m::pow(2.0, o.fine / 1200)) * wm * s.vary;
                if (o.coarse != 0) srate[k][u] *= s88m::exp2(double(o.coarse) / 12); // COARSE (section 31)
            }
        }
        switch (b.program[k]) {
        case Kernel::Chip: case Kernel::Analog: // NOISE: pos darkens it (every noise kind's TONE, section 31); the library: pos is SHAPE
            nk[k] = wv == W_NOISE || isNoiseWave(wv) ? float(s88m::exp(-clampf(o.pos + tpos, 0, 127) / 127 * 5)) : 1.f;
            b.sub[k] = isNoiseWave(wv) || wv == W_NOISE || wv == W_METAL ? 0.f : clampf(o.sub, 0, 100) / 100;
            if (wv >= W_LIB0) {
                b.shp[k] = clampf((o.pos + tpos) / 127, 0, 1);
                b.dens[k] = clampf(o.dens, 0, 100);
                if (wv <= W_LIB1) mip[k] = OscLib::levelFor(wv == W_ORGAN ? maxInc * 0.5 : maxInc);
                else if (wv == W_ADDITIVE) { // the partials, scaled so their sum is at most full scale
                    float sum = 0;
                    int last = 0;
                    for (int h = 0; h < numPartials; ++h) { sum += o.partials[size_t(h)]; if (o.partials[size_t(h)] > 0) last = h + 1; }
                    const float g = 1 / std::max(100.f, sum);
                    for (int h = 0; h < numPartials; ++h) b.part[k][h] = o.partials[size_t(h)] * g;
                    b.nPart[k] = last;
                } else if (wv == W_SUPERSAW) { // the side saws' level, the whole's (an even loudness), the spread
                    const float d = b.shp[k], sg = 0.15f + 0.55f * d;
                    b.part[k][0] = sg;
                    b.part[k][1] = 1 / std::sqrt(1 + 6 * sg * sg);
                    b.part[k][2] = 0.05f + 0.95f * d * d;
                }
            }
            break;
        case Kernel::PhaseDistortion: { // the DCW, eased off high up as the phase-distortion synths' key follow did, so it does not fold over
            float a = clampf((o.pos + tpos + (o.lowY ? tposY + tLane[1] : 0.f)) / 127, 0, 1);
            if (opHz[k] > 1200) a *= float(1200 / opHz[k]);
            pdAmt[k] = isd::pdLimit(wv, a, opHz[k] / sr); // no edge steeper than two samples
            break;
        }
        case Kernel::LiveTable: case Kernel::Table: {
            const WaveSet* ws = o.tab != nullptr ? o.tab : &builtinTableRom()->sets[0];
            const bool morphing = o.morph.on && o.morph.mode == MORPH_AUTO && o.morph.n > 0;
            if (morphing) { // the morph: a path through the lattice, restarted per note
                s.mt += dt * 1000;
                morphAt(o.morph, *ws, s.mt, bpm, s.mp);
            }
            float envAdd[3] = { 0, 0, 0 };
            if (o.morph.on && o.morph.mode == MORPH_ENV) { // MORPH as an envelope (14.8): an ADSR on one axis, released with the operator
                const Env& e = o.morph.env;
                if (s.st == 4 || s.st == 0) s.me -= s.me * float(1 - s.mMe.exp(-4.6 * n / std::max(1.0, e.r * esr / 1000)));
                else if (s.mst == 1) { s.me += float(n / std::max(1.0, e.a * esr / 1000)); if (s.me >= 1) { s.me = 1; s.mst = 2; } }
                else s.me += (e.s / 100 - s.me) * float(1 - s.mMe.exp(-4.6 * n / std::max(1.0, e.d * esr / 1000)));
                envAdd[std::clamp(o.morph.axis, 0, 2)] = o.morph.depth / 100 * 127 * s.me;
            }
            // the operator's own point (X Y Z and a lane), glided through two 5 ms lags (no corner where a step starts or
            // ends): a step (a slider's new song, a lane's next step) takes ~15 ms; still, it is exactly where it is set.
            // (docs/CUBE.md part two) its origin is added here, glided with it; a path that drives it is its point in place of
            // its own (and its lanes), not glided: the path is already a line
            const PathRt* byPath = o.drive > 0 && o.drive <= P.npaths && P.paths[size_t(o.drive - 1)].n > 0 ? &v.path[o.drive - 1] : nullptr;
            const float own[3] = { (byPath ? 0.f : o.pos + tLane[0]) + o.origin[0], (byPath ? 0.f : o.posY + tLane[1]) + o.origin[1], (byPath ? 0.f : o.posZ + tLane[2]) + o.origin[2] };
            if (!s.tOn) for (int a = 0; a < 3; ++a) s.tmid[a] = s.tbase[a] = own[a];
            else if (own[0] != s.tbase[0] || own[1] != s.tbase[1] || own[2] != s.tbase[2]) {
                const float g = float(1 - s88m::exp(-double(n) / (0.005 * sr)));
                for (int a = 0; a < 3; ++a) {
                    s.tmid[a] += (own[a] - s.tmid[a]) * g;
                    s.tbase[a] += (s.tmid[a] - s.tbase[a]) * g;
                    if (std::fabs(own[a] - s.tbase[a]) < 1e-3f && std::fabs(own[a] - s.tmid[a]) < 1e-3f) s.tmid[a] = s.tbase[a] = own[a];
                }
            }
            // (docs/CUBE.md) a chip's cube registers: X, Y, Z set a tick, at once (no glide: a register has none), over the
            // operator's own place and its origin
            float axis[3];
            for (int a = 0; a < 3; ++a) axis[a] = (cOn && cs.cube[a] >= 0 ? float(cs.cube[a]) + o.origin[a] : (byPath ? byPath->at[a] : 0.f) + s.tbase[a]) + tRoute[a] + envAdd[a];
            // the read rule: STEP (its own, or the chip's STEPPED) stands on a frame. Wrapped axes (b.wrap) go round
            const bool stepped = o.rule == RULE_STEP || (cOn && P.chip.step && !morphing);
            float pt[3];
            for (int a = 0; a < 3; ++a) {
                const int nd = std::max(1, ws->dims[a]);
                const float span = float(nd - 1);
                const bool wr = ((o.wrap >> a) & 1) && nd > 1;
                if (wr) { // a circle: the morph's lattice place and the point added, taken round
                    const float u = (morphing ? s.mp[a] : 0.f) + latticeOf(axis[a], nd, true);
                    pt[a] = u - float(nd) * std::floor(u / float(nd));
                    s.tpos[a] = pt[a] / float(nd) * 128;
                } else {
                    pt[a] = clampf((morphing ? s.mp[a] : 0.f) + axis[a] / 127 * span, 0, span);
                    s.tpos[a] = span > 0 ? pt[a] / span * 127 : 0.f; // (the status: 0..127, as pos)
                }
            }
            if (stepped) { // a stepped read: on a frame. A generated set's Y is a setting (a width), not frames
                pt[0] = std::round(pt[0]);
                if (ws->gen == GEN_NONE || ws->gen == GEN_NOISE) { pt[1] = std::round(pt[1]); pt[2] = std::round(pt[2]); }
            }
            b.gen[k] = ws->gen;
            b.wrap[k] = o.wrap;
            if (ws->gen != GEN_NONE) { // a generated set: X between its shapes (on one, when near); Y is a setting of them, not a frame
                const float y = (o.wrap & 2) && ws->gen != GEN_NOISE ? axis[1] - 128 * std::floor(axis[1] / 128) // (a setting wrapped: round 0..127)
                    : ws->dims[1] > 1 ? pt[1] / float(ws->dims[1] - 1) * 127 : 64.f;
                if (ws->gen == GEN_NOISE) { b.gpd[k][0] = (o.wrap & 2) ? pt[1] : clampf(pt[1], 0, 3); b.gpd[k][1] = (o.wrap & 4) ? pt[2] : clampf(pt[2], 0, 3); } // (a meta cube: where on the colours, where on the waves)
                b.gw[k] = ws->gen == GEN_NOISE ? 0.5f
                    : clampf(genWidth(y) * 100 + pw, 2, 98) / 100; // (and PULSE WIDTH's routes, as an OSC's)
                b.sub[k] = clampf(o.sub, 0, 100) / 100;
                if (ws->gen == GEN_PD) for (int x = 0; x < int(PD_COUNT); ++x) { float a = clampf(y / 127, 0, 1); if (opHz[k] > 1200) a *= float(1200 / opHz[k]); b.gpd[k][x] = isd::pdLimit(x, a, opHz[k] / sr); }
                if (std::fabs(pt[0] - std::round(pt[0])) <= genSnap) pt[0] = std::round(pt[0]);
                pt[1] = pt[2] = 0;
            }
            cornersOf(*ws, pt, tc[k], o.wrap);
            if (s.live) { // (docs/STUDIO-INSTRUMENTS.md: the rack's parameters, its cube's point and the song's clock)
                const float yz[2] = { clampf(axis[1] / 127, 0, 1), clampf(axis[2] / 127, 0, 1) };
                // (TRACK IN: the track named in Neural 9's inputs, as it was mixed a block ago, before its fader and its mute)
                const int from = P.n9Input[size_t(k)].track;
                const float* sd = from >= 0 && i + n <= tapFrames ? &subTapBuf[size_t((numBuses + from) * maxBlock + i)] : nullptr;
                s.live->setLive(v.rackNow, P.rackCube ? yz : nullptr, bpmSong, playing ? spanP0 + i / spanSps : 0, 1 / s16(), playing, sd);
                s.live->setLook(looksAt(v, k));
            }
            s.liveShape = clampf(axis[0] / 127, 0, 1); // (52, LIVE: SHAPE, KNOB 1, from the table's X as the print's frames run)
            mip[k] = ws->levelFor(maxInc);
            VoiceBlock::TableMix& tm = b.tmx[k];
            if (s.tws != ws) s.tOn = false; // (the table changed under the voice: its last level and point are another's)
            if (!s.tOn || (pt[0] == s.tpt[0] && pt[1] == s.tpt[1] && pt[2] == s.tpt[2] && mip[k] == s.tmip)) tm.still = true;
            else { // from the last block's point (and level) to this one's, a weight per frame per sample
                Corners c0;
                cornersOf(*ws, s.tpt, c0, o.wrap);
                tm.still = false;
                tm.n = 0;
                float w0[16], w1[16];
                auto put = [&](int fr, int lv, float a, float z) {
                    for (int q = 0; q < tm.n; ++q) if (tm.frame[q] == fr && tm.lvl[q] == lv) { w0[q] += a; w1[q] += z; return; }
                    if (tm.n == 16) return;
                    tm.frame[tm.n] = fr; tm.lvl[tm.n] = lv; w0[tm.n] = a; w1[tm.n] = z; ++tm.n;
                };
                for (int q = 0; q < c0.n; ++q) put(c0.frame[q], s.tmip, c0.w[q], 0);
                for (int q = 0; q < tc[k].n; ++q) put(tc[k].frame[q], mip[k], 0, tc[k].w[q]);
                for (int q = 0; q < tm.n; ++q)
                    for (int j = 0; j < n; ++j) tm.w[q][j] = w0[q] + (w1[q] - w0[q]) * (float(j + 1) / float(n));
            }
            if (ws->gen == GEN_NONE && b.program[k] == Kernel::Table) {
                if (!tm.still) for (int q = 0; q < tm.n; ++q) b.fr[k][q] = ws->read(tm.frame[q], tm.lvl[q]);
                else for (int q = 0; q < tc[k].n; ++q) b.fr[k][q] = ws->read(tc[k].frame[q], mip[k]);
            }
            s.tOn = true;
            s.tws = ws;
            for (int a = 0; a < 3; ++a) s.tpt[a] = pt[a];
            s.tmip = mip[k];
            break;
        }
        case Kernel::String: {
            if (s.mem == nullptr) { // (the sound changed under the note, to a string)
                if (!lent->mems.take(s.mem, v.on)) { s.done = true; b.program[k] = Kernel::Silent; break; }
                s.hold(); s.kind.opType = 0;
            }
            if (s.kind.opType != -1) { s.pl = PluckState(); s.pl.buf = s.mem->buf; std::fill_n(s.pl.buf, pluckLen, 0.f); s.kind.opType = s.kind.model = -1; s.kind.tick = nullptr; } // (the sound changed under the note: what a model left here is no string)
            const double hz = std::max(sr / (pluckLen - 4), opHz[k]);
            const double per = sr / hz;
            const float bright = clampf((o.pos + tpos) / 127, 0, 1);
            const float sLp = 0.5f * (1 - bright) * (1 - bright) + 0.02f; // the loop filter's delay (and its darkness)
            const double rest = per - sLp;
            int D = int(std::floor(rest - 0.5));
            D = std::clamp(D, 1, pluckLen - 2);
            const double eta = std::clamp(rest - D, 0.1, 1.9);
            plD[k] = D;
            plC[k] = float((1 - eta) / (1 + eta));
            plS[k] = sLp;
            const double t60 = 10 * s88m::pow(0.005, o.damp / 100);
            plG[k] = float(s88m::pow(10.0, -3 / (hz * t60)));
            plBow[k] = o.wave == PL_BOWED ? 0.06f * (0.3f + bright) : 0.f;
            break;
        }
        case Kernel::Drum: {
            DrumParams& d = dp[k];
            d.model = o.wave;
            d.sr = sr;
            const double ref = drums ? P.note : 60;
            d.tune = float((o.keytrack ? s88m::pow(2.0, (v.pitch + pitch - ref) / 12) : pmul) * RATIOS[o.ratio] / RATIOS[3] * s88m::pow(2.0, (o.fine + s.drift) / 1200));
            d.tone = clampf((o.pos + tpos) / 127, 0, 1);
            d.snap = o.snap / 100;
            d.decay = o.env.d / 400 * envK;
            d.bend = o.posY / 127; d.grit = o.posZ / 127;
            d.accent = v.accent ? clampf(v.accAmt, 0, 1) : 0.f;
            if (drums && v.pad >= 0 && tr.genT) { // PAD n TUNE, TONE, SNAP, DECAY: a lane's value or none, and the routes, on top of its own
                const int at = padDrumDest(v.pad);
                float x[4];
                for (int q = 0; q < 4; ++q) {
                    const DestDef& D = dests()[size_t(at + q)];
                    const float ln = rt.glane[size_t(at + q)];
                    x[q] = clampf(destMove(D, ln >= 0 ? destFromLane(D, ln) : 0.f, rt.txN[size_t(at + q)]), D.lo, D.hi);
                }
                if (x[0] != 0) d.tune *= s88m::pow(2.f, x[0] / 12);
                if (x[1] != 0) d.tone = clampf((o.pos + tpos + x[1]) / 127, 0, 1);
                if (x[2] != 0) d.snap = clampf((o.snap + x[2]) / 100, 0, 1);
                if (x[3] != 0) d.decay *= s88m::pow(2.f, x[3] * 3 / 100);
            }
            break;
        }
        case Kernel::VocalGraph: case Kernel::Graph: case Kernel::Model: {
            if (s.mem == nullptr) { // (the same, to a model: it starts there)
                if (!lent->mems.take(s.mem, v.on)) { s.done = true; b.program[k] = Kernel::Silent; break; }
                s.hold();
            }
            const Algo A_ = algoOf(P); // (SPECTRA's CROSS: another operator that sounds goes into this one)
            bool fed = false;
            if (o.type == OP_SPECTRA && !A_.ring[k]) for (int m = 0; m < A_.numMods[k]; ++m) fed |= P.ops[size_t(A_.mods[k][m])].type != OP_OFF;
            if (o.type == OP_WILD) { // (ANSWER and BODY sound only what reaches them: by the algorithm, or by the patch matrix)
                if (!A_.ring[k]) for (int m = 0; m < A_.numMods[k]; ++m) fed |= P.ops[size_t(A_.mods[k][m])].type != OP_OFF;
                if (P.n9MatAny) for (int src_ = 0; src_ < numOps; ++src_) if (src_ != k && P.ops[size_t(src_)].type != OP_OFF) { const int q = P.n9Mat[size_t(src_)][size_t(k)].mode; fed |= q == N9P_FM || q == N9P_EXCITE; }
                fed |= P.n9Input[size_t(k)].track >= 0;
            }
            if (!v.bowAt)
                kindBlock(s, o, v, opHz[k], b.bowStep ? CTL : n,
                    clampf((o.pos + tpos) / 127, 0, 1),
                    clampf((o.posY + tLane[1] + tposY) / 127, 0, 1),
                    clampf((o.posZ + tLane[2] + tposZ) / 127, 0, 1),
                    nu, det, sampleClock + uint64_t(i),
                    o.keytrack || o.fixed ? baseHz : 261.63 * pmul, fed);
            nus[k] = s.kind.nu;
            break;
        }
        default: break;
        }
    }
    b.fm = fm;
    if (cOn) chipBlock(cs, P.chip, P.ops, opHz, sr); // (section 63: the chip voices' constants)
    if (cOn) for (int k = 0; k < 4; ++k) if (b.program[k] == Kernel::Chip) nus[k] = 1; // (a chip voice has no unison)
    // the levels go in a line from the last block's to this one's: a level that stepped each 16 samples would buzz at 3 kHz.
    // A note's first block is there at once, and a chip's volume register steps as the chip's did
    for (int k = 0; k < 4; ++k) {
        OpState& s = v.ops[k];
        unisonOut(b, k, P.width);
        b.opLv0[k] = s.lv < 0 || b.program[k] == Kernel::Chip ? opLv[k] : s.lv;
        s.lv = opLv[k];
    }
    return true;
}

void Engine::voiceFlush(Voice& v) {
    const Patch& P = patchOf(v);
    // keep the filters' states out of denormal territory
    v.flt.flush(); v.flt2.flush();
    v.crushLp.flush();
    for (int k = 0; k < numOps; ++k) {
        OpState& o = v.ops[k];
        if (std::fabs(o.pl.dcY) < 1e-20f) o.pl.dcY = 0;
        if (std::fabs(o.pl.apY) < 1e-20f) o.pl.apY = 0;
        if (std::fabs(o.nlp) < 1e-20f) o.nlp = 0;
        if (P.ops[size_t(k)].type == OP_FM) for (auto& h : o.hb) h.flush();
    }
}

} // namespace s88
