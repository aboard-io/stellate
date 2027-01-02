// A band in the room (docs/ROOM.md): what is between the things on the Table once each has a player of its own. Tabletop.cpp has the rest.
//
//   the players   each a track of the song that stands at one thing (Stand). Its keys go down and come up on their sample, and it has its own
//                 pedals, bend and breath (World::Player). The Table's own track plays the chosen thing, if nobody else stands there
//   the near      microphone of a player is 30 cm from the thing and turned to it. What it hears goes into that track, before its effects
//   a synth       (Synth.h) sounds as its track does: that is taken to its loudspeaker, and the track keeps what the near microphone hears of it
//   the walls     four, ceiling and floor: each source is heard by the pair once more from every one of them, from where it would stand behind it
//   the bodies    listen through World::heard at their own surfaces. Never inject a second copy at the stand.
//
// All of it reads what the air has kept (Air), after everybody has put in what they play, so whose turn is first is not heard. What is
// too soft at a place for anybody to hear is not worked out. That is decided at the beginning of a step, by the samples alone, so a take is
// the same in blocks of any size.
#pragma once
#include "Room.h"
#include "Scatter.h"
#include "World.h"
#include "../FxPack.h"

namespace s88 {
namespace tabletop {

class Band {
public:
    static constexpr float NEAR = 30, BESIDE = 0.5f; // cm to its own instrument; what a microphone that is turned away takes in
    static constexpr float LEAST = 3e-5f;            // -90 dB: under it nothing is worked out
    static constexpr int SIDES = 6;

    void provision(double sr_) { sr = sr_; scatter.prepare(sr); fall = float(s88m::exp(-1 / (0.05 * sr))); }
    void clearWalls() { // (what the room still holds rings out: `rings`)
        paths = 0; enclosure.on = false;
        lastRoomOn = false; lastWalls = -1; lastMix = -1; lastCloth = -1;
        floorLow[0] = floorLow[1] = low[0] = low[1] = 0;
        for (auto& a : wall) for (auto& b : a) for (Ear& e : b) e.fresh = true;
    }
    void rest() {
        // A seek can follow sit() in the same block. Keep those bindings
        // through the downbeat, reset only the history of the crossfade.
        for (auto& a : seat) {
            a.ready = a.model = a.releasing = false;
            a.blend = a.dry = a.wet = 0;
            a.match = a.atten = 1;
        }
        std::fill_n(seatDist, MOST_THINGS, 0.f);
        for (auto& a : ear) for (Ear& e : a) e.fresh = true;
        clearWalls(); scatter.reset();
        ambience = 0;
        std::fill_n(top, MOST_THINGS, 0.f); fresh = true;
    }

    // Slot indices can be reused. Never glide a replacement from the former
    // body's bearing, or let the old filtered sample into the new attack.
    void forget(int i) {
        top[i] = 0;
        seatDist[i] = 0;
        seat[i] = {};
        for (int j = 0; j < MOST_THINGS; ++j) ear[i][j].fresh = ear[j][i].fresh = true;
        for (auto& side : wall[i]) for (Ear& e : side) e.fresh = true;
    }

    // ---- the players. Before a block's first sample
    void sit(World& w, const Stand* list, int n) {
        many = std::min(n, int(MOST_THINGS));
        w.band = many > 0;
        for (auto& p : w.player) p.on = false;
        for (auto& a : seat) a.strip = nullptr;
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k] = list[k];
            World::Player& p = w.player[s.slot];
            if (!p.on && !p.was) std::copy_n(s.notes->down, 4, p.keys);
            p.on = true; p.pedal = s.pedal; p.soft = s.soft; p.sostenuto = s.sostenuto; p.bend = s.bend; p.breath = s.breath;
            p.mute = s.mute; p.l = p.r = nullptr; p.cues = s.cues;
            voiced[k] = (w.put[s.slot].sized || (w.thing[s.slot] && w.thing[s.slot]->voices())) && s.L;
            if (voiced[k]) { p.l = s.L; p.r = s.R; }
            if (s.track && s.L) {
                Seat& a = seat[s.slot];
                a.strip = &s;
                a.cabinet = voiced[k];
                const Put& instrument = w.put[s.slot];
                if (!a.ready) {
                    a.speaker = instrument.sized || !std::strcmp(instrument.kind->id, "speaker");
                    for (int d = 0; d < instrument.kind->many; ++d) {
                        const Dial& dial = instrument.kind->dials[d];
                        if (!std::strcmp(dial.id,"LOUD") || !std::strcmp(dial.id,"LEVEL")) {
                            a.dial = d;
                            a.unity = meant(dial, 50);
                            break;
                        }
                    }
                    a.fader = s.fader;
                }
            }
            if (s.mute) for (uint32_t& d : p.keys) d = 0;
            on[k] = up[k] = 0;
        }
        for (auto& p : w.player) { if (!p.on) p = World::Player(); p.was = p.on; }
        for (int k = 0; k < many; ++k) tell(w, stand[k].slot);
        w.turn(w.self);
    }
    // the keys that go down or come up at sample i of the block, and how many samples there are to the next. whom: who played
    int play(World& w, int from, int i, int most, Some& whom) {
        int next = most;
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k];
            const StruckNotes& q = *s.notes;
            World::Player& p = w.player[s.slot];
            bool moved = false;
            for (;;) {
                const bool lifts = up[k] < q.ups && q.up[up[k]].after <= on[k];
                if (!lifts && on[k] >= q.n) break;
                const int at = (lifts ? q.up[up[k]].at : q.now[on[k]].at) - from - i;
                if (at > 0) { next = std::min(next, at); break; }
                const int note = lifts ? q.up[up[k]++].note : q.now[on[k]++].note;
                if (at < 0 || s.mute || note < 0 || note > 127) continue;
                if (lifts) { if (Thing* t = w.thing[s.slot]) t->keyUp(note, q.up[up[k] - 1].speed); p.keys[note >> 5] &= ~(1u << (note & 31)); moved = true; continue; }
                p.note = note; p.keys[note >> 5] |= 1u << (note & 31); moved = true;
                w.turn(s.slot); whom |= tabletop::some(s.slot);
                // The silent catch-up path moves the mechanism without
                // starting a second voice. Physical blows use the normal path.
                const bool silent = w.silent;
                w.picture = !silent && picture(s.slot);
                w.silent |= w.picture;
                w.plays(s.slot, note, q.now[on[k] - 1].vel);
                w.picture = false;
                w.silent = silent;
            }
            if (moved) tell(w, s.slot);
        }
        return next;
    }
    // is one of its keys down that was not struck at this very sample
    Some holds(const World& w, int from, int i) const {
        Some to = 0;
        for (int k = 0; k < many; ++k) {
            const StruckNotes& q = *stand[k].notes;
            bool now = false;
            for (int j = 0; j < q.n; ++j) now = now || q.now[j].at == from + i;
            if (!now && w.player[stand[k].slot].held()) to |= tabletop::some(stand[k].slot);
        }
        return to;
    }
    // after a block's last sample: as the track has them (more may have been struck in it than it could tell of)
    void settle(World& w) { for (int k = 0; k < many; ++k) if (!stand[k].mute) std::copy_n(stand[k].notes->down, 4, w.player[stand[k].slot].keys); }
    int players() const { return many; }
    // the synths and singing bodies whose tracks sound somewhere in these samples of the block
    Some sounds(int at, int n) const {
        Some who = 0;
        for (int k = 0; k < many; ++k) if (voiced[k] || stand[k].track) {
            const VoiceCues& c = stand[k].cues;
            if (c.active && c.n > 0 && (c.n > 1 || c.span[0].sound != 0 || (c.span[0].flags & 1))) { who |= tabletop::some(stand[k].slot); continue; }
            for (int x = at; x < at + n; ++x) if (std::fabs(stand[k].L[x]) + std::fabs(stand[k].R[x]) >= 1e-6f) { who |= tabletop::some(stand[k].slot); break; }
        }
        return who;
    }

    // A seat has just one source for its notes. Changing the material or
    // loading the strings gives the notes to the body until it is restored.
    void source(World& w, int i) {
        Seat& a = seat[i];
        if (!a.strip || a.cabinet) return;
        const Put& p = w.put[i];
        const bool model = p.laid || p.mades || p.wears || p.rested || p.roll.many ||
            (w.bodies && (w.bodies->thrownFrame(i) || w.bodies->level(i) >= BROKEN));
        if (model && !a.model && a.ready) {
            // Give the new action any keys that were already held.
            const auto& player = w.player[i];
            for (int key = 0; key < 128; ++key)
                if (player.keys[key >> 5] >> (key & 31) & 1) w.plays(i, key, .65f);
        }
        if (model != a.model) {
            a.releasing = !model;
            a.dry = a.wet = 0;
        }
        a.model = model;
    }
    bool picture(int i) const {
        const Seat& a = seat[i];
        return a.strip && !a.cabinet && !a.model;
    }
    Some pictures() const {
        Some mask = 0;
        for (int k = 0; k < many; ++k) if (picture(stand[k].slot)) mask |= some(stand[k].slot);
        return mask;
    }
    // Keep the stereo close feed on its own strip, with no round trip
    // through a delay line. Only the acoustic copy sees the player's fader.
    void radiate(World& w, int i, Sound& out, int n, const RoomIs& room, float air, float target) {
        Seat& a = seat[i];
        if (!a.strip) return;
        const Stand& s = *a.strip;
        if (a.releasing && a.blend == 0 && w.thing[i]->quiet()) a.releasing = false;
        const float trim = a.dial < 0 ? 1 : w.dial(a.dial) / a.unity;
        // Song strips keep their stereo image even at full room. Allow
        // headroom for the diffuse return without fading out the player.
        const float mix = room.on ? room.mix * .01f : 0;
        const float seatAtten = room.on ? room.seatGain(seatDist[i]) : 1.f;
        const float nearGain = (1 - .035f * mix * mix) * seatAtten;
        const float direction = room.on ? a.spot * mix : 0;
        const float want = a.model ? 1.f : 0.f;
        if (!a.ready) { a.ready = true; a.blend = want; a.trim = trim; a.close = nearGain; a.atten = seatAtten; a.direction = direction; a.fader = s.fader; }
        const float step = float(1 / (.035 * sr));
        for (int x = 0; x < n; ++x) {
            float& l = s.L[w.block + x];
            float& r = s.R[w.block + x];
            float& bodyL = out.l[0][x];
            float& bodyR = out.r[0][x];
            a.trim += (trim - a.trim) * .002f;
            a.fader += (s.fader - a.fader) * .002f;
            a.blend += std::clamp(want - a.blend, -step, step);
            if (a.blend > 0) {
                // Match sustained energy, retaining the model's attack
                // and its decay after the track has gone quiet.
                a.dry += (l*l + r*r - a.dry) * .0005f;
                a.wet += (bodyL*bodyL + bodyR*bodyR - a.wet) * .0005f;
                if (a.dry > 1e-7f && a.wet > 1e-7f && !((w.next + x) & 7))
                    a.match += (std::clamp(std::sqrt(a.dry/a.wet)*trim, .08f, 6.f) - a.match)*.025f;
            }
            a.close += (nearGain - a.close) * .002f;
            air += std::clamp(target - air, -.001f, .001f);
            const float close = 1 + air * (a.close - 1);
            const float dry = a.trim * (1 - a.blend);
            const float bodyGain = (a.model || a.releasing) ? a.match*a.blend : 1;
            float left = dry*l + bodyGain*bodyL, right = dry*r + bodyGain*bodyR;
            if (a.cabinet) {
                // The cabinet already contains the patch. Keep the speaker's
                // close preamp, or put the stereo sides back around a singer.
                const float preamp = a.speaker ? 1 / std::max(a.trim, .1f) : 1;
                const float side = a.speaker ? 0 : .5f * (l - r) * a.trim;
                left = bodyL * preamp + side;
                right = bodyR * preamp - side;
            }
            bodyL = a.fader * (a.cabinet ? bodyL : left);
            bodyR = a.fader * (a.cabinet ? bodyR : right);
            if (room.on && w.air[i].open) {
                // Feed the room's diffuse field in stereo. The directional
                // paths below use the mono radiator and its actual position.
                send[0][x] += bodyL * (1 - a.spot);
                send[1][x] += bodyR * (1 - a.spot);
            }
            // When the pair is close enough to be the strip microphones,
            // move its two pickup angles onto the strip itself. Mixing a
            // second delayed copy here would comb-filter a held vowel.
            a.direction += (direction - a.direction) * .002f;
            if (a.direction > .00001f) {
                left += a.direction * (a.pickup[0].filter(left) - left);
                right += a.direction * (a.pickup[1].filter(right) - right);
            }
            if (air > 0) {
                l += air * (left - l);
                r += air * (right - r);
                l *= close; r *= close;
            }
        }
    }

    float pairGain(const RoomIs& room, int i, float cm) const {
        const float seatGain = room.on ? room.seatGain(seatDist[i]) : 1.f;
        if (!seat[i].strip) return Air::level(cm) * seatGain;
        const float spot = seat[i].spot;
        return (1 - spot) * (room.on ? room.mix * .005f : .18f) * Air::level(cm,150) * seatGain;
    }

    // ---- the sound. At the beginning of a step: what can be heard where
    void look(World& w, const RoomIs& room, const Vec* mic) {
        // Fit once, on load or an explicit room resize. A moving source
        // changes its own delays, never the other instruments' walls.
        if (room.on && (!enclosure.on || enclosure.w!=room.w || enclosure.d!=room.d || enclosure.h!=room.h)) {
            enclosure = box = room;
            auto include = [&](Vec q) {
                box.w = std::max(box.w, 2 * (std::fabs(q.x) + 10));
                box.d = std::max(box.d, 2 * (std::fabs(q.y) + 10));
                box.h = std::max(box.h, q.z + 10);
            };
            include(mic[0]); include(mic[1]);
            for (int j=0;j<w.things;++j) if (w.air[j].open) include(w.source(j));
        }
        box.walls = room.walls;
        Some audible = 0, returning = 0, stands = 0;
        for (int j=0;j<w.things;++j) {
            const Air& a=w.air[j];
            if (w.player[j].on) stands |= some(j);
            if (a.open && top[j]>=LEAST) audible |= some(j);
            // Even a quiet impulse must traverse the longest image path.
            if (room.on && a.open && a.valid && a.still<a.valid && a.still<=uint32_t(.27*sr)+STEP) returning |= some(j);
        }
        // What a player plays is its own sound: its track has the near microphone there,
        // unless that instrument has a track of its own.
        bool same = true;
        Some miked = 0;
        for (int k = 0; k < many; ++k) if (stand[k].L) miked |= some(stand[k].slot);
        for (int i=0;i<w.things;++i) {
            const int j = w.player[i].on && w.thing[i] ? w.thing[i]->playing() : -1;
            const int now = j>=0 && j<w.things && j!=i && !(miked >> j & 1) ? j + 1 : 0;
            if (now != plays[i]) { plays[i] = now; same = false; }
        }
        if (same && paths==w.paths && heard==audible && reflected==returning && seated==stands
            && lastRoomOn==room.on && lastWalls==room.walls && lastMix==room.mix && lastCloth==w.cloth) return;
        paths=w.paths; heard=audible; reflected=returning; seated=stands;
        lastRoomOn=room.on; lastWalls=room.walls; lastMix=room.mix; lastCloth=w.cloth;
        const float micFrontY = 0.5f * (mic[0].y + mic[1].y);
        for (int i = 0; i < w.things; ++i) {
            reach[i] = audible & ~some(i); aloud[i] = (audible >> i) & 1;
            if (w.put[i].kind) seatDist[i] = room.on ? std::fabs(micFrontY - w.source(i).y) : 0.f;
            if (!w.player[i].on || !w.put[i].kind) continue;
            // Bringing both microphones right up to a source turns the
            // pair into its close microphones, including off-axis colour.
            const Vec source = w.source(i);
            const float farthest = std::max(length(source-mic[0]), length(source-mic[1]));
            for (int m = 0; m < 2; ++m) {
                Radiation& r = seat[i].pickup[m];
                r.aim(w.put[i], w.ray(i, mic[m]-source), length(mic[m]-source), sr);
                if (!seat[i].ready) r.reset();
            }
            seat[i].spot = room.on ? std::clamp((90 - farthest) / 55, 0.f, 1.f) : 0;
            const Put& p = w.put[i];
            const Vec spot = p.place(p.mouth().on ? p.mouth().at : Vec { 0, 0, p.high() * .6f });
            const bool away = !hasHolder(*p.kind) && w.bodies && (w.bodies->waiting(i) || w.bodies->flying(i));
            const Vec me = away ? spot : w.source(i);
            const float own = away ? std::max(NEAR, length(spot - w.source(i))) : NEAR;
            gain[i][i] = Air::level(own);
            far[i][i] = w.air[i].delay(own, sr);
            for (int j = 0; j < w.things; ++j) if (reach[i] >> j & 1) {
                const Vec from = w.source(j);
                const float cm = length(from - me);
                gain[i][j] = Air::level(cm)*w.pass(from,me);
                far[i][j] = w.air[j].delay(cm,sr);
                if (j + 1 == plays[i] && !(w.bodies && (w.bodies->waiting(j) || w.bodies->flying(j)))) {
                    gain[i][j] = Air::level(NEAR); far[i][j] = w.air[j].delay(NEAR,sr);
                }
                ear[i][j].radiation.aim(w.put[j], w.ray(j, me-from), cm, sr);
            }
        }
        if (!room.on) return;
        const float x = box.w * .5f, y = box.d * .5f, h = box.h;
        for (int j = 0; j < w.things; ++j) {
            echoes[j] = (returning >> j) & 1;
            if (!echoes[j]) { for (auto& side : wall[j]) for (Ear& e : side) e.fresh = true; continue; }
            // Once a cabinet splits its pieces no longer form a coherent
            // image at the distant walls. Keep the floor reflection.
            split[j] = w.bodies && w.bodies->thrownFrame(j) && w.bodies->level(j) >= BROKEN;
            const Vec q = w.source(j);
            const Vec from[SIDES] = { { -2 * x - q.x, q.y, q.z }, { 2 * x - q.x, q.y, q.z }, { q.x, -2 * y - q.y, q.z }, { q.x, 2 * y - q.y, q.z }, { q.x, q.y, 2 * h - q.z }, { q.x, q.y, -q.z } };
            for (int k = split[j] ? 5 : 0; k < SIDES; ++k) for (int m = 0; m < 2; ++m) {
                const float cm = length(from[k] - mic[m]);
                Ear& e = wall[j][k][m];
                // Mirror the receiver instead of aiming from the image source.
                Vec ray = mic[m] - from[k];
                if (k < 2) ray.x = -ray.x;
                else if (k < 4) ray.y = -ray.y;
                else ray.z = -ray.z;
                e.radiation.aim(w.put[j], w.ray(j, ray), cm, sr);
                e.to = w.air[j].delay(cm, sr); e.want = pairGain(room,j,cm) * (k == 5 ? .58f-.4f*w.cloth : WALLS[room.walls].back);
                if (w.screenCount) {
                    // Fold the image path at the reflecting plane before testing each leg.
                    const Vec leg = mic[m]-from[k], delta = q-from[k];
                    const float dn = k<2 ? leg.x : k<4 ? leg.y : leg.z;
                    const float sep = k<2 ? delta.x : k<4 ? delta.y : delta.z;
                    const Vec hit = from[k]+leg*(dn != 0 ? .5f*sep/dn : 0);
                    e.want *= w.pass(q,hit)*w.pass(hit,mic[m]);
                }
            }
        }
    }
    bool still(int i) const { return reach[i] == 0; } // nothing comes to it that anybody would hear
    // what thing j has just said (Air has it by now): how loud it was, for the next step
    void said(const World& w, int j, int n) {
        const Air& a = w.air[j];
        const uint32_t mask = uint32_t(a.line.size() - 1);
        float t = top[j];
        for (int x = 0; x < n; ++x) t = std::max(std::fabs(a.line[(w.next + uint32_t(x)) & mask]), t * fall);
        top[j] = t < 1e-9f ? 0 : t;
    }
    // the near microphones, into their tracks. at: where in the block; level: the room's
    void near(const World& w, const RoomIs& room, float level, int at, int n) {
        const float want = (room.on ? room.near() : 1) * level;
        if (fresh) nearNow = want;
        float g[STEP];
        for (int x = 0; x < n; ++x) g[x] = nearNow += (want - nearNow) * 0.002f;
        World::settle(nearNow);
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k];
            if (s.track) continue; // its close sound is already on the strip
            if (voiced[k]) { std::fill_n(s.L + at, n, 0.f); std::fill_n(s.R + at, n, 0.f); } // (it has been through its loudspeaker by now)
            if (!s.L || !w.air[s.slot].open) continue;
            float sum[STEP] = {};
            Ear& own = ear[s.slot][s.slot];
            own.to = far[s.slot][s.slot]; own.want = gain[s.slot][s.slot] * (w.thing[s.slot] ? w.thing[s.slot]->preamp() : 1.f);
            if (aloud[s.slot]) take(w, w.air[s.slot], own, sum, n); else own.fresh = true;
            for (int j = 0; j < w.things; ++j) if (reach[s.slot] >> j & 1) {
                Ear& e = ear[s.slot][j];
                e.to = far[s.slot][j]; e.want = gain[s.slot][j] * (j + 1 == plays[s.slot] ? (w.thing[j] ? w.thing[j]->preamp() : 1.f) : BESIDE);
                take(w, w.air[j], e, sum, n);
            } else ear[s.slot][j].fresh = true;
            const float seatedWant = room.on ? room.seatGain(seatDist[s.slot]) : 1.f;
            float& seatedNow = seat[s.slot].atten;
            if (fresh) seatedNow = seatedWant;
            for (int x = 0; x < n; ++x) {
                seatedNow += (seatedWant - seatedNow) * 0.002f;
                const float v = sum[x] * g[x] * seatedNow;
                if (std::isfinite(v)) { s.L[at + x] += v; s.R[at + x] += v; }
            }
        }
    }
    // Measure active player near-mic strips so the crash limiter uses one linked gain across pair and strips.
    void nearMeasure(const World& w, int at, int n, float* sumL, float* sumR, float* maxS) const {
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k];
            if (!s.L || !w.air[s.slot].open) continue;
            for (int x = 0; x < n; ++x) {
                const float l = std::isfinite(s.L[at + x]) ? s.L[at + x] : 0.f;
                const float r = std::isfinite(s.R[at + x]) ? s.R[at + x] : 0.f;
                sumL[x] += l; sumR[x] += r;
                maxS[x] = std::max({ maxS[x], std::fabs(l), std::fabs(r) });
            }
        }
    }
    // Apply the shared crash-limiter gain and finite/ceiling guard to every active player strip.
    void nearLimit(const World& w, int at, int n, const float* gains) const {
        const auto guard = [](float v) {
            if (!std::isfinite(v)) return 0.f;
            const float a = std::fabs(v);
            return a <= 2.4f ? v : std::copysign(2.4f + 1.0f * (a - 2.4f) / (a - 1.4f), v);
        };
        for (int k = 0; k < many; ++k) {
            const Stand& s = stand[k];
            if (!s.L || !w.air[s.slot].open) continue;
            for (int x = 0; x < n; ++x) if (gains[x] < 1) { // (a sample the limit leaves alone stays as it is, whatever the block)
                s.L[at + x] = guard(s.L[at + x] * gains[x]);
                s.R[at + x] = guard(s.R[at + x] * gains[x]);
            }
        }
    }
    // the walls, into the pair; and how much of the pair is wanted.
    // impL, impR: the blows as they are, which the same room answers
    void walls(const World& w, const RoomIs& room, float* l, float* r, int n, const float* impL = nullptr, const float* impR = nullptr) {
        const float want = room.pair();
        const float field = room.mix * .004f;
        if (fresh) { pairNow = want; ambience = field; }
        float to[2][STEP] = {}, floor[2][STEP] = {};
        for (int j = 0; j < w.things; ++j) if (echoes[j])
            for (int k = split[j] ? 5 : 0; k < SIDES; ++k) for (int m = 0; m < 2; ++m)
                take(w, w.air[j], wall[j][k][m], k==5 ? floor[m] : to[m], n);
        const float open = float(1 - s88m::exp(-6.2831853 * double(WALLS[room.walls].dull) / sr));
        scatter.set(box, open);
        const float floorOpen = float(1-s88m::exp(-6.2831853*(4300-3400*w.cloth)/sr));
        for (int x = 0; x < n; ++x) {
            pairNow += (want - pairNow) * 0.002f;
            low[0] += (to[0][x] - low[0]) * open; low[1] += (to[1][x] - low[1]) * open;
            for (int m=0; m<2; ++m) floorLow[m] += (floor[m][x]-floorLow[m])*floorOpen;
            float left = low[0], right = low[1];
            ambience += (field - ambience) * .002f;
            scatter.add(left, right, (impL ? impL[x] : 0.f) + ambience * send[0][x],
                                     (impR ? impR[x] : 0.f) + ambience * send[1][x]);
            send[0][x] = send[1][x] = 0;
            l[x] = (l[x] + left + floorLow[0] + (impL ? impL[x] : 0.f)) * pairNow;
            r[x] = (r[x] + right + floorLow[1] + (impR ? impR[x] : 0.f)) * pairNow;
        }
        if (w.ends(n)) {
            World::settle(pairNow); World::settle(floorLow[0]); World::settle(floorLow[1]);
            World::settle(low[0]); World::settle(low[1]);
        }
    }
    // a room that was taken away rings out
    void rings(float* l, float* r, int n) {
        for (int x = 0; x < n; ++x) {
            float left = 0, right = 0;
            scatter.add(left, right);
            l[x] += left * pairNow; r[x] += right * pairNow;
        }
    }
    bool roomQuiet() const { return scatter.quiet(); }
    void done() { fresh = false; }

private:
    // one way that a sound takes: how late, how loud, and where both are going
    struct Ear { float far = 0, gain = 0, to = 0, want = 0; bool fresh = true; Radiation radiation; };
    static void take(const World& w, const Air& a, Ear& e, float* sum, int n) {
        if (e.fresh) { e.radiation.reset(); e.far = e.to; e.gain = e.want; e.fresh = false; }
        Radiation& r = e.radiation;
        // For long paths a glide can round to the same delay each
        // sample. Share the interpolation even then, without snapping it.
        const auto delayAt = [&](float d) {
            d += std::clamp((e.to - d) * .002f, -.05f, .05f);
            return std::fabs(e.to - d) < .002f ? e.to : d;
        };
        if (e.gain == e.want && (e.far == e.to || delayAt(e.far) == e.far)) {
            if (r.pole == 1) {
                // An omnidirectional path only needs interpolation. In
                // the common case the delay line wraps outside this step.
                const float delay = e.far + 1;
                const uint32_t back = uint32_t(delay);
                const uint32_t start = (w.next - back) & uint32_t(a.line.size() - 1);
                if (back && back < a.valid && start + n < a.line.size()) {
                    const float* p = a.line.data() + start;
                    const float f = delay - float(back);
                    for (int x = 0; x < n; ++x)
                        sum[x] += e.gain * (p[x + 1] * (1 - f) + p[x] * f);
                    return;
                }
            } else if (r.clear == r.target &&
                       a.fixed(w.next + 1, e.far + 1, e.gain, r.pole, r.clear, r.low, sum, n, true)) return;
        }
        for (int x = 0; x < n; ++x) {
            if (e.far != e.to) e.far = delayAt(e.far);
            if (e.gain != e.want) { e.gain += (e.want - e.gain) * 0.002f; if (std::fabs(e.want - e.gain) < 1e-5f) e.gain = e.want; }
            sum[x] += e.gain * e.radiation.filter(a.sample(w.next + uint32_t(x) + 1, e.far + 1));
        }
    }
    static void tell(World& w, int slot) { w.turn(slot); if (Thing* t = w.thing[slot]) t->held(w, w.player[slot].held()); }

    struct Seat {
        const Stand* strip = nullptr;
        bool ready = false, model = false, cabinet = false, speaker = false, releasing = false;
        int dial = -1;
        Radiation pickup[2];
        float direction = 0, spot = 0, unity = 1, trim = 1, fader = 1, blend = 0, dry = 0, wet = 0, match = 1, close = 1, atten = 1;
    } seat[MOST_THINGS];
    float seatDist[MOST_THINGS] = {};
    bool split[MOST_THINGS] = {};
    RoomIs box, enclosure;
    uint64_t paths = 0;
    Some heard = 0, reflected = 0, seated = 0;
    bool lastRoomOn = false;
    int lastWalls = -1;
    float lastMix = -1, lastCloth = -1;
    Scatter scatter;
    float send[2][STEP] = {}, ambience = 0;
    double sr = 48000;
    float fall = 0.9996f, low[2] = {}, floorLow[2] = {}, nearNow = 1, pairNow = 1;
    bool fresh = true;
    int many = 0, on[MOST_THINGS] = {}, up[MOST_THINGS] = {};
    Stand stand[MOST_THINGS];
    int plays[MOST_THINGS] = {}; // whose instrument its near microphone is at, and one more: 0 for nobody's
    float top[MOST_THINGS] = {}, gain[MOST_THINGS][MOST_THINGS] = {}, far[MOST_THINGS][MOST_THINGS] = {};
    Some reach[MOST_THINGS] = {};
    bool voiced[MOST_THINGS] = {}, echoes[MOST_THINGS] = {}, aloud[MOST_THINGS] = {};
    Ear ear[MOST_THINGS][MOST_THINGS], wall[MOST_THINGS][SIDES][2];
};

} // namespace tabletop
} // namespace s88
