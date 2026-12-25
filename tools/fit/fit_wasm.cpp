// The fitter in the browser (wasm/build_fit.sh, ui/fit-worker.js): fit_core behind a C interface. One job at a time in an
// instance. Every worker holds the same job and scores (candidate, note) pairs; one of them also runs the search, and is
// told the others' scores as plain numbers, so nothing is shared between threads.
#include "fit_core.h"
#include <cstring>

using namespace s88;
using namespace s88::fitcore;

namespace {
Job job;
Scratch scratch;
CmaSession session;
std::string text;
std::vector<float> audio;
std::vector<double> flat;
Parts lastHear;
constexpr int NPART = 15; // a note's score in numbers: Parts, in its order, then ok

void pack(const Parts& p, double* o) {
    const double v[NPART] = { p.H, p.T, p.A, p.N, p.B, p.C, p.L, p.D, p.total, p.dCents, p.level, p.cents, p.centroid, p.nhr, p.ok ? 1. : 0. };
    std::copy(v, v + NPART, o);
}
Parts unpack(const double* i) {
    Parts p;
    p.H = i[0]; p.T = i[1]; p.A = i[2]; p.N = i[3]; p.B = i[4]; p.C = i[5]; p.L = i[6]; p.D = i[7]; p.total = i[8];
    p.dCents = i[9]; p.level = i[10]; p.cents = i[11]; p.centroid = i[12]; p.nhr = i[13]; p.ok = i[14] > 0; p.evaluated = true;
    return p;
}
// one candidate's notes, as the workers scored them, made one score
Score gather(const double* in, const std::vector<uint8_t>& mask) {
    Score S;
    S.parts.resize(job.notes.size());
    for (size_t i = 0; i < job.notes.size(); ++i) if (mask[i]) S.parts[i] = unpack(in + i * NPART);
    finish(job, S, &mask);
    return S;
}
Vals values(const double* v) { return Vals(v, v + job.dims.size()); }
} // namespace

extern "C" {
int s88fit_parts() { return NPART; }
int s88fit_open(const char* json) { session = CmaSession(); return parseJobJson(json, job) ? int(job.notes.size()) : -1; }
// The recording of a note, already cut to it. 1: it can be measured.
int s88fit_recording(int note, const float* x, int n) {
    if (note < 0 || size_t(note) >= job.notes.size()) return 0;
    Note& nt = job.notes[size_t(note)];
    nt.ref = features(x, size_t(n), job.sr, nt.f0, scratch, false, true);
    return nt.ref.ok ? 1 : 0;
}
void s88fit_copy_ref(int dst, int src) {
    if (dst < 0 || src < 0 || size_t(dst) >= job.notes.size() || size_t(src) >= job.notes.size()) return;
    job.notes[size_t(dst)].ref = job.notes[size_t(src)].ref;
}
const char* s88fit_features(int note) { text = featJson(job.notes[size_t(note)].ref); return text.c_str(); }
// A worker's part: one candidate against one note.
void s88fit_eval(const double* v, int note, int cheap, double* out) { pack(evalNote(job, values(v), size_t(note), scratch, cheap != 0), out); }
// Noise- and room-robust parts for instrument guessing (detilt=1 removes clamped mic/room tilt in Stage 1).
void s88fit_eval_rank(const double* v, int note, int detilt, double* out) {
    Feat F;
    evalNote(job, values(v), size_t(note), scratch, false, &F);
    pack(rankCompare(job.notes[size_t(note)], job.notes[size_t(note)].ref, F, detilt != 0), out);
}
// The same with what was heard: its audio stays in s88fit_audio, its parts in s88fit_hear_parts.
const char* s88fit_hear(const double* v, int note) {
    Feat F;
    lastHear = evalNote(job, values(v), size_t(note), scratch, false, &F);
    audio = scratch.audio;
    text = featJson(F);
    return text.c_str();
}
void s88fit_hear_parts(double* out) { pack(lastHear, out); }
const float* s88fit_audio() { return audio.data(); }
int s88fit_audio_length() { return int(audio.size()); }
// Every note's parts for one candidate, summed as the search sums them.
const char* s88fit_score(const double* parts) {
    text = scoreJson(job, gather(parts, std::vector<uint8_t>(job.notes.size(), 1)));
    return text.c_str();
}
// The search: begin with the starting model's parts; then ask, tell, and tell again until done.
void s88fit_begin(const double* parts) { session.init(job, gather(parts, std::vector<uint8_t>(job.notes.size(), 1))); }
int s88fit_done() { return session.done(); }
int s88fit_ask() { return int(session.askCheap().size()); }
const double* s88fit_candidate(int k) { flat = session.V[size_t(k)]; return flat.data(); }
int s88fit_wanted(int note, int cheap) { return (cheap ? session.cheapMask : session.fullFitMask)[size_t(note)]; }
int s88fit_fast() { return job.fast; }
// parts: every candidate's every note (only the wanted ones are read); promoted gets which to score in full.
int s88fit_tell_cheap(const double* parts, int* promoted) {
    std::vector<Score> all;
    for (size_t k = 0; k < session.V.size(); ++k) all.push_back(gather(parts + k * job.notes.size() * NPART, session.cheapMask));
    const std::vector<int> p = session.tellCheap(all);
    std::copy(p.begin(), p.end(), promoted);
    return int(p.size());
}
// 1 when it found a better one.
int s88fit_tell_full(const int* which, const double* parts, int n) {
    const double was = session.bestCost;
    std::vector<int> idx(which, which + n);
    std::vector<Score> all;
    for (int k = 0; k < n; ++k) all.push_back(gather(parts + size_t(k) * job.notes.size() * NPART, session.fullFitMask));
    session.tellFull(idx, all);
    return session.bestCost < was;
}
double s88fit_cost() { return session.bestCost; }
int s88fit_evals() { return session.evals; }
const double* s88fit_best() { flat = session.bestVals(); return flat.data(); }
}
