#include "Mpe.h"
#include "EngineRt.h"
#include "Json.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

// ---------------------------------------------------------------------- the curves
float NoteExpr::at(int d, float t, int& seg) const {
    const int m = n[d];
    if (m == 0) return d == XD_SLIDE ? SLIDE_REST : 0;
    const float u = t * 64;
    while (seg + 1 < m && float(p[d][seg + 1].t) <= u) ++seg;
    const Pt& a = p[d][seg];
    if (seg + 1 >= m || u <= float(a.t)) return float(a.v) / 100;
    const Pt& b = p[d][seg + 1];
    return (float(a.v) + (float(b.v) - float(a.v)) * (u - float(a.t)) / float(b.t - a.t)) / 100;
}

static constexpr const char* DIM_KEY[XD_COUNT] = { "b", "p", "y" };

bool noteExprFrom(const Json& x, NoteExpr& out) {
    if (!x.isObject()) return false;
    bool any = false;
    for (int d = 0; d < XD_COUNT; ++d) {
        out.n[d] = 0;
        const Json& a = x[DIM_KEY[d]];
        if (!a.isArray()) continue;
        const double lo = d == XD_BEND ? -96 : 0, hi = d == XD_BEND ? 96 : 127;
        for (size_t i = 0; i + 1 < a.size() && out.n[d] < NoteExpr::maxPts; i += 2) {
            const double t = a[i].num(-1), v = a[i + 1].num(0);
            if (!(t >= 0) || !std::isfinite(t) || !std::isfinite(v)) continue;
            const auto ti = uint16_t(std::lround(std::min(t, double(NoteExpr::maxT)) * 64));
            const auto vi = int16_t(std::lround(std::clamp(v, lo, hi) * 100));
            if (out.n[d] > 0 && ti <= out.p[d][out.n[d] - 1].t) { // (points go forward; two at one time: the later's value)
                if (ti == out.p[d][out.n[d] - 1].t) out.p[d][out.n[d] - 1].v = vi;
                continue;
            }
            out.p[d][out.n[d]++] = { ti, vi };
        }
        any = any || out.n[d] > 0;
    }
    return any;
}

using Curve = std::vector<std::pair<float, float>>;

Curve thinCurve(const Curve& in, float tol) {
    if (in.size() < 3) return in;
    for (;; tol *= 1.5f) {
        std::vector<char> keep(in.size(), 0);
        keep.front() = keep.back() = 1;
        std::vector<std::pair<size_t, size_t>> todo { { 0, in.size() - 1 } };
        size_t kept = 2;
        while (!todo.empty()) { // (Ramer, Douglas and Peucker's: the point furthest from the line stays)
            const auto [a, b] = todo.back();
            todo.pop_back();
            float worst = tol;
            size_t at = 0;
            const float dt = in[b].first - in[a].first;
            for (size_t i = a + 1; i < b; ++i) {
                const float f = dt > 0 ? (in[i].first - in[a].first) / dt : 0;
                const float e = std::fabs(in[i].second - (in[a].second + (in[b].second - in[a].second) * f));
                if (e > worst) { worst = e; at = i; }
            }
            if (at == 0) continue;
            keep[at] = 1; ++kept;
            todo.push_back({ a, at }); todo.push_back({ at, b });
        }
        if (kept > size_t(NoteExpr::maxPts)) continue;
        Curve out;
        for (size_t i = 0; i < in.size(); ++i) if (keep[i]) out.push_back(in[i]);
        while (out.size() > 1 && std::fabs(out.back().second - out[out.size() - 2].second) < 1e-4f) out.pop_back(); // (the last is held)
        return out;
    }
}

Json noteExprJson(const Curve* dims) {
    Json x = Json::object();
    bool any = false;
    for (int d = 0; d < XD_COUNT; ++d) {
        const float rest = d == XD_SLIDE ? SLIDE_REST : 0, tol = d == XD_BEND ? 0.02f : 1.f;
        bool moved = false;
        for (const auto& q : dims[d]) moved = moved || std::fabs(q.second - rest) > tol / 2;
        if (!moved) continue;
        Json a = Json::array();
        for (const auto& q : thinCurve(dims[d], tol)) {
            a.push(std::round(double(q.first) * 64) / 64);
            a.push(std::round(double(q.second) * 100) / 100);
        }
        x.set(DIM_KEY[d], a);
        any = true;
    }
    return any ? x : Json();
}

// ---------------------------------------------------------------------- the zones
MpeState::MpeState() {
    std::fill_n(range, 17, 2.f);
    clearExpression();
}

void MpeState::clearExpression() {
    for (int c = 0; c < 17; ++c) {
        bend14[c] = 8192; rpn[c][0] = rpn[c][1] = 127;
        ch[c][XD_BEND] = ch[c][XD_PRESS] = 0; ch[c][XD_SLIDE] = SLIDE_REST;
        for (int n = 0; n < 128; ++n) {
            noteExprVal[c][n][XD_BEND] = 0.0f;
            noteExprVal[c][n][XD_PRESS] = 0.0f;
            noteExprVal[c][n][XD_SLIDE] = SLIDE_REST;
            noteVel[c][n] = 0.0f;
            noteActive[c][n] = 0;
        }
    }
}

void MpeState::zone(int masterCh, int members, float bend, float masterBend) {
    members = std::clamp(members, 0, 15);
    if (masterCh == 1) { lower = members; upper = std::min(upper, std::max(0, 14 - members)); }
    else { upper = members; lower = std::min(lower, std::max(0, 14 - members)); }
    for (int c = 1; c <= 16; ++c) {
        const int m = master(c);
        if (m == c && c != masterCh) { if (!((c == 1 && lower > 0) || (c == 16 && upper > 0))) range[c] = 2; }
        else if (c == masterCh) range[c] = members > 0 ? masterBend : 2;
        else if (m == masterCh) range[c] = bend;
        ch[c][XD_BEND] = ch[c][XD_PRESS] = 0; ch[c][XD_SLIDE] = SLIDE_REST;
        bend14[c] = 8192;
        for (int n = 0; n < 128; ++n) {
            noteExprVal[c][n][XD_BEND] = 0.0f;
            noteExprVal[c][n][XD_PRESS] = 0.0f;
            noteExprVal[c][n][XD_SLIDE] = SLIDE_REST;
            noteVel[c][n] = 0.0f;
            noteActive[c][n] = 0;
        }
    }
}

size_t MpeState::feedUmp(const uint32_t* words, size_t wordCount) {
    size_t pos = 0;
    while (pos < wordCount) {
        const size_t pktWords = ump::packetWordCount(words[pos]);
        if (pos + pktWords > wordCount) break;
        ump::UmpMessage msg;
        if (ump::decode(words + pos, wordCount - pos, msg)) {
            const int c = int(msg.channel) + 1; // 1..16
            const int n = int(msg.note) & 127;
            switch (msg.opcode) {
                case ump::Opcode::NoteOn:
                    noteActive[c][n] = 1;
                    noteVel[c][n] = float(ump::unipolar16ToNormalized(msg.velocity16));
                    break;
                case ump::Opcode::NoteOff:
                    noteActive[c][n] = 0;
                    noteVel[c][n] = float(ump::unipolar16ToNormalized(msg.velocity16));
                    break;
                case ump::Opcode::PerNotePitchBend:
                    noteExprVal[c][n][XD_BEND] = ump::pitchBend32ToSemitones(msg.data32, range[c]);
                    break;
                case ump::Opcode::PolyPressure:
                    noteExprVal[c][n][XD_PRESS] = float(ump::unipolar32ToNormalized(msg.data32) * 127.0);
                    break;
                case ump::Opcode::RegisteredPerNoteCtrl:
                case ump::Opcode::AssignablePerNoteCtrl:
                    if (msg.index == ump::kCtrlBrightness) {
                        noteExprVal[c][n][XD_SLIDE] = ump::unipolar32ToMidi127Centered(msg.data32);
                    }
                    break;
                case ump::Opcode::PitchBend: {
                    const float semis = ump::pitchBend32ToSemitones(msg.data32, range[c]);
                    ch[c][XD_BEND] = semis;
                    bend14[c] = uint16_t(msg.data32 >> 18);
                    break;
                }
                case ump::Opcode::ChannelPressure:
                    ch[c][XD_PRESS] = float(ump::unipolar32ToNormalized(msg.data32) * 127.0);
                    break;
                case ump::Opcode::ControlChange: {
                    const int d1 = int(msg.index) & 127;
                    const int d2 = int(msg.data32 >> 25);
                    if (d1 == 101) rpn[c][0] = uint8_t(d2);
                    else if (d1 == 100) rpn[c][1] = uint8_t(d2);
                    else if (d1 == 98 || d1 == 99) rpn[c][0] = rpn[c][1] = 127;
                    else if (d1 == 6 && rpn[c][0] == 0 && rpn[c][1] == 6 && (c == 1 || c == 16)) zone(c, d2);
                    else if ((d1 == 6 || d1 == 38) && rpn[c][0] == 0 && rpn[c][1] == 0) {
                        const float r = d1 == 6 ? float(std::min(d2, 96)) : std::floor(range[c]) + float(std::min(d2, 99)) / 100.0f;
                        const int m = master(c);
                        const bool isMem = m != c;
                        for (int k = 1; k <= 16; ++k) {
                            if (k == c || (isMem && member(k) && master(k) == m)) range[k] = r;
                        }
                    } else if (d1 == ump::kCtrlBrightness) {
                        ch[c][XD_SLIDE] = ump::unipolar32ToMidi127Centered(msg.data32);
                    }
                    break;
                }
                default:
                    break;
            }
        }
        pos += pktWords;
    }
    return pos;
}

float MpeState::noteBend(int c, int note) const {
    return (c >= 1 && c <= 16) ? noteExprVal[c][note & 127][XD_BEND] : 0.0f;
}

float MpeState::notePressure(int c, int note) const {
    return (c >= 1 && c <= 16) ? noteExprVal[c][note & 127][XD_PRESS] : 0.0f;
}

float MpeState::notePressureNorm(int c, int note) const {
    return notePressure(c, note) / 127.0f;
}

float MpeState::noteTimbre(int c, int note) const {
    return (c >= 1 && c <= 16) ? noteExprVal[c][note & 127][XD_SLIDE] : SLIDE_REST;
}

float MpeState::noteTimbreNorm(int c, int note) const {
    return noteTimbre(c, note) / 127.0f;
}

float MpeState::noteVelocity(int c, int note) const {
    return (c >= 1 && c <= 16) ? noteVel[c][note & 127] : 0.0f;
}

bool MpeState::isNoteActive(int c, int note) const {
    return (c >= 1 && c <= 16) && noteActive[c][note & 127] != 0;
}

void Engine::mpeSetup(int lower, int upper, float bend, float masterBend) {
    for (int c = 1; c <= 16; ++c) for (int k = 0; k < 128; ++k) if (keyRoutes[c][k].n > 0) keyUp(c, k, 64); // (no key is left on a channel that means something else)
    mpe.zone(16, 0);
    mpe.zone(1, lower, bend, masterBend);
    if (upper > 0) mpe.zone(16, upper, bend, masterBend);
    mpeSay();
}

void Engine::mpeSay() {
    const int c = mpe.lower > 0 ? 2 : mpe.upper > 0 ? 15 : 0;
    const int bend = c ? int(std::lround(mpe.range[c])) : 48, mb = c ? int(std::lround(mpe.range[c == 2 ? 1 : 16])) : 2;
    mpeNow.store(uint32_t(mpe.lower | mpe.upper << 4 | (bend & 127) << 8 | (mb & 127) << 16), std::memory_order_relaxed);
}

size_t Engine::feedUmp(const uint32_t* words, size_t wordCount) {
    size_t pos = 0;
    while (pos < wordCount) {
        const size_t pktWords = ump::packetWordCount(words[pos]);
        if (pos + pktWords > wordCount) break;
        const uint32_t* pkt = words + pos;
        ump::UmpMessage msg;
        if (ump::decode(pkt, wordCount - pos, msg)) {
            mpe.feedUmp(pkt, pktWords);
            if (cur != nullptr) {
                const int c = int(msg.channel) + 1;
                const int n = int(msg.note) & 127;
                auto applyPerNote = [&](int dim, float v) {
                    const KeyRoute& r = keyRoutes[c][n];
                    for (int i = 0; i < r.n; ++i) {
                        const int t = r.t[i];
                        const int kn = r.note[i];
                        keyExpr(c, t, kn, dim, v);
                        if (dim == XD_PRESS) {
                            trk[size_t(playsOn[t])].polyPressure[kn & 127] = v / 127.0f;
                        }
                        for (Voice& voice : voices) {
                            if (voice.t == t && (voice.pad >= 0 ? voice.pad : voice.note) == kn && voice.x.src == c && voice.x.mode == VoiceExpr::NONE) {
                                voice.x.mode = VoiceExpr::LIVE;
                            }
                        }
                    }
                };
                switch (msg.opcode) {
                    case ump::Opcode::NoteOn: {
                        const uint8_t vel7 = msg.velocity16 == 0 ? 0 : uint8_t(std::clamp(int(std::lround(ump::unipolar16ToNormalized(msg.velocity16) * 126.0 + 1.0)), 1, 127));
                        if (vel7 == 0) keyUp(c, n, 64);
                        else keyDown(c, n, vel7);
                        break;
                    }
                    case ump::Opcode::NoteOff: {
                        const uint8_t rvel7 = uint8_t(std::clamp(int(std::lround(ump::unipolar16ToNormalized(msg.velocity16) * 127.0)), 0, 127));
                        keyUp(c, n, rvel7);
                        break;
                    }
                    case ump::Opcode::PerNotePitchBend:
                        applyPerNote(XD_BEND, mpe.noteBend(c, n));
                        break;
                    case ump::Opcode::PolyPressure:
                        applyPerNote(XD_PRESS, mpe.notePressure(c, n));
                        break;
                    case ump::Opcode::RegisteredPerNoteCtrl:
                    case ump::Opcode::AssignablePerNoteCtrl:
                        if (msg.index == ump::kCtrlBrightness) applyPerNote(XD_SLIDE, mpe.noteTimbre(c, n));
                        break;
                    case ump::Opcode::PitchBend: {
                        if (mpe.member(c)) {
                            const float semis = ump::pitchBend32ToSemitones(msg.data32, mpe.range[c]);
                            for (int k = 0; k < 128; ++k) {
                                const KeyRoute& r = keyRoutes[c][k];
                                for (int i = 0; i < r.n; ++i) keyExpr(c, r.t[i], r.note[i], XD_BEND, semis);
                            }
                        } else {
                            int targets[numTracks];
                            const int nt = channelTracks(c, targets);
                            const float semis = ump::pitchBend32ToSemitones(msg.data32, mpe.range[c]);
                            for (int i = 0; i < nt; ++i) {
                                auto& rt = trk[size_t(playsOn[targets[i]])];
                                rt.clip.bend.reset();
                                rt.bend = semis;
                            }
                        }
                        break;
                    }
                    case ump::Opcode::ChannelPressure: {
                        const float p01 = float(ump::unipolar32ToNormalized(msg.data32));
                        if (mpe.member(c)) {
                            for (int k = 0; k < 128; ++k) {
                                const KeyRoute& r = keyRoutes[c][k];
                                for (int i = 0; i < r.n; ++i) keyExpr(c, r.t[i], r.note[i], XD_PRESS, p01 * 127.0f);
                            }
                        } else {
                            int targets[numTracks];
                            const int nt = channelTracks(c, targets);
                            for (int i = 0; i < nt; ++i) trk[size_t(playsOn[targets[i]])].pressure = p01;
                        }
                        break;
                    }
                    case ump::Opcode::ControlChange: {
                        const int d1 = int(msg.index) & 127;
                        if (d1 == ump::kCtrlBrightness && mpe.member(c)) {
                            const float s = ump::unipolar32ToMidi127Centered(msg.data32);
                            for (int k = 0; k < 128; ++k) {
                                const KeyRoute& r = keyRoutes[c][k];
                                for (int i = 0; i < r.n; ++i) keyExpr(c, r.t[i], r.note[i], XD_SLIDE, s);
                            }
                        } else {
                            const uint8_t d2 = uint8_t(msg.data32 >> 25);
                            mpeMessage(c, 0xB0, d1, d2);
                        }
                        break;
                    }
                    default:
                        break;
                }
            }
        }
        pos += pktWords;
    }
    return pos;
}

// a message about a zone, its ranges, or one of its notes: true when that is all it is
bool Engine::mpeMessage(int ch, int type, int d1, int d2) {
    const int m = mpe.master(ch);
    const bool member = m != ch;
    if (type == 0xB0) {
        uint8_t* rpn = mpe.rpn[ch];
        if (d1 == 101) { rpn[0] = uint8_t(d2); return true; }
        if (d1 == 100) { rpn[1] = uint8_t(d2); return true; }
        if (d1 == 98 || d1 == 99) { rpn[0] = rpn[1] = 127; return member; } // (a parameter that is not a registered one)
        if (d1 == 6 && rpn[0] == 0 && rpn[1] == 6 && (ch == 1 || ch == 16)) { // the MPE Configuration Message
            for (int c = 1; c <= 16; ++c) for (int k = 0; k < 128; ++k) if (keyRoutes[c][k].n > 0) keyUp(c, k, 64);
            mpe.zone(ch, d2);
            mpeSay();
            return true;
        }
        if ((d1 == 6 || d1 == 38) && rpn[0] == 0 && rpn[1] == 0) { // the bend range: semitones, then cents; a member's is every member's
            const float r = d1 == 6 ? float(std::min(d2, 96)) : std::floor(mpe.range[ch]) + float(std::min(d2, 99)) / 100;
            for (int c = 1; c <= 16; ++c) if (c == ch || (member && mpe.member(c) && mpe.master(c) == m)) mpe.range[c] = r;
            mpeSay();
            return true;
        }
    }
    if (!member) return false;
    int dim = -1;
    float v = 0;
    if (type == 0xE0) { dim = XD_BEND; v = float((d2 << 7 | d1) - 8192) / 8192.f * mpe.range[ch]; }
    else if (type == 0xD0) { dim = XD_PRESS; v = float(d1); }
    else if (type == 0xB0 && d1 == 74) { dim = XD_SLIDE; v = float(d2); }
    const auto send = [&](int d, float value) {
        mpe.ch[ch][d] = value;
        for (int k = 0; k < 128; ++k) {
            const KeyRoute& r = keyRoutes[ch][k];
            for (int i = 0; i < r.n; ++i) keyExpr(ch, r.t[i], r.note[i], d, value);
        }
    };
    if (dim >= 0) send(dim, v);
    if (type == 0xB0 && d1 == 121) {
        mpe.bend14[ch] = 8192;
        send(XD_BEND, 0);
        send(XD_PRESS, 0);
        send(XD_SLIDE, SLIDE_REST);
    }
    if (type == 0xB0 && (d1 == 120 || d1 == 123)) for (int k = 0; k < 128; ++k) if (keyRoutes[ch][k].n > 0) keyUp(ch, k, 64);
    return true; // (anything else is the master's to say)
}

// a key's own value: to the note it plays and to those the mangles made of it, and into the recording
void Engine::keyExpr(int src, int t, int note, int dim, float v) {
    TrackRt& rt = trk[size_t(t)];
    auto set = [&](int n) { for (int at : { t, int(playsOn[t]) }) { KeyExpr& k = keyExprs.put(at, src, n); k.on = true; k.v[dim] = v; } };
    set(note);
    const uint32_t own = keyStroke(src, note);
    auto made = [&](const LiveRt& L) { for (int q = 0; q < L.nouts[note]; ++q) if (L.outs[note][q].own == own) set(L.outs[note][q].n); };
    made(rt);
    for (const auto& R : rt.lays()) made(R.live);
    if (dim == XD_PRESS) outPolyPressure(playsOn[t], note, int(v));
    recordExpr(src, t, note, dim, v, false);
}

// a note being recorded: its value now, where it has moved enough to matter (the message thread thins the rest)
void Engine::recordExpr(int src, int t, int note, int dim, float v, bool first) {
    TrackRt& rt = trk[size_t(t)];
    TrackRt::Rec* r = rt.recOf(keyStroke(src, note));
    if (r == nullptr || cur == nullptr) return;
    const double at = first ? 0 : (pos16 - r->heard) / DIV_STEPS[cur->song.tracks[size_t(t)].div]; // (a curve runs by the clock from the note's start, exprStep, whatever the swing)
    float& last = r->x[dim];
    if (at < 0 || at > double(NoteExpr::maxT) || (!first && std::fabs(v - last) < (dim == XD_BEND ? 0.01f : 1.f))) return;
    if (records.room() < 1024) return; // (a gesture never takes the place of a note-off)
    last = v;
    RecordEvent e;
    e.t = t; e.pat = r->pat; e.s = r->s; e.n = r->n;
    e.dim = dim; e.x = v; e.at = float(at); e.src = src;
    records.push(e);
}

// ---------------------------------------------------------------------- the voices
// a note starts (or a MONO voice goes on to it): its curves, or the key's expression, there from its first sample
void Engine::exprStart(Voice& v, bool legato) {
    TrackRt& rt = trk[size_t(v.t)];
    VoiceExpr& x = v.x;
    const VoiceExpr was = x;
    x = VoiceExpr();
    x.src = striking.src;
    if (rt.nextBy >= 0) v.by = rt.nextBy;
    const auto& all = cur->song.tracks[size_t(v.by)].exprs; // (a note's curves are its own track's)
    if (rt.nextX >= 0 && size_t(rt.nextX) < all.size() && lend(lent->curves, v.xc, v.on)) { x.mode = VoiceExpr::CURVE; *v.xc = all[size_t(rt.nextX)]; }
    else if (rt.nextU == -2 && keyExprs.get(v.t, x.src, v.pad >= 0 ? v.pad : v.note).on) x.mode = VoiceExpr::LIVE;
    if (legato && was.mode != VoiceExpr::NONE && x.mode != VoiceExpr::NONE) std::copy(was.now, was.now + XD_COUNT, x.now);
    else { x.fresh = true; exprStep(v, 0); }
}

void Engine::exprStep(Voice& v, int n) {
    VoiceExpr& x = v.x;
    if (!v.held && !x.fresh && v.pad < 0) return; // let go: as it was (its channel is another note's now)
    float to[XD_COUNT];
    if (x.mode == VoiceExpr::CURVE) {
        for (int d = 0; d < XD_COUNT; ++d) to[d] = v.xc->at(d, x.t, x.seg[d]);
        x.t += float(n / (s16() * DIV_STEPS[cur->song.tracks[size_t(v.by)].div]));
    } else { const KeyExpr& k = keyExprs.get(v.t, x.src, v.pad >= 0 ? v.pad : v.note); std::copy(k.v, k.v + XD_COUNT, to); }
    const float g = x.fresh ? 1.f : float(1 - s88m::exp(-double(n) / (0.004 * sr)));
    x.fresh = false;
    for (int d = 0; d < XD_COUNT; ++d) x.now[d] += (to[d] - x.now[d]) * g;
}

// PRESSURE (the loudest of the channel's, the key's and the note's), SLIDE (-1..1 about its rest) and BEND (octaves)
void Engine::exprSources(const Voice& v, float* src) const {
    const TrackRt& rt = trk[size_t(v.t)];
    const bool on = v.x.mode != VoiceExpr::NONE;
    src[MS_PRESSURE] = std::max(rt.pressure, rt.polyPressure[v.note & 127]);
    if (on) src[MS_PRESSURE] = std::max(src[MS_PRESSURE], v.x.now[XD_PRESS] / 127);
    src[MS_SLIDE] = clampf(rt.slide + (on ? (v.x.now[XD_SLIDE] - SLIDE_REST) / 63 : 0.f), -1, 1);
    src[MS_BEND] = clampf((rt.bend + (on ? v.x.now[XD_BEND] : 0.f)) / 12, -4, 4);
    src[MS_ROD] = rod[v.t]; // (the Fourth Hand's: FourthHand.h)
}

// the note's values as a player and a model read them (Expr.h): the channel's and the note's own together. Their rates are
// the reader's to take (Expr::feed)
ExprValues Engine::noteValues(const Voice& v) const {
    ExprValues x;
    if (v.t < 0 || v.t >= numTracks) return x;
    float src[numModSrcs] = {};
    exprSources(v, src);
    x.bend = trk[size_t(v.t)].bend + (v.x.mode != VoiceExpr::NONE ? v.x.now[XD_BEND] : 0.f); // (semitones, and not held to BEND's four octaves)
    x.press = src[MS_PRESSURE];
    x.slide = 0.5f + src[MS_SLIDE] / 2;
    x.lift = v.held ? 0.f : v.relVel;
    return Expr::clean(x);
}

ExprValues Engine::newestNote(int t) const {
    const Voice* best = nullptr;
    for (const Voice& v : voices) if (v.t == t && v.layer < 0 && (best == nullptr || v.age > best->age)) best = &v;
    return best ? noteValues(*best) : ExprValues();
}

} // namespace s88
