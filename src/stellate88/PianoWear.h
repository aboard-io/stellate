// THE CONDITION OF A PIANO, and what wears it out: a plain struct, for the body of whatever thing has the strings
// (table/PianoLife.h). Nothing here sounds. It says what is broken by now, and PreparedStrings.h is told.
//
//   where it begins   the song says: Put::worn, a list of [what, which key or leg, how]. A round begins there every time, so a
//                     loop and an export are the same twice. In between, everything follows from the blows, and chance only
//                     from a blow's own number (World::some)
//   a string          is worn by the energy that came to it, in joules. It goes flat a little. What cuts, frays it, and one that is
//                     frayed through snaps: its loose end lies down over the next key's
//   a hammer          loses felt with every note it plays; a damper or a hammer that an axe meets is gone
//   the board         cracks by what the strings did not take
//   a leg             gives way by what comes from the side. The piano comes down on the corner it lost, and that is another blow
#pragma once
#include "PreparedStrings.h"
#include "table/World.h"

namespace s88 {
namespace tabletop {

struct Wear {
    static constexpr int LOW = prepared::LOW, KEYS = prepared::KEYS, LEGS = 3;
    enum { DAMPER = 8, HAMMER = 16, KEY = 32 };      // (in `gone`, after a bit for each string)
    struct Key { int16_t cents[3]; uint8_t fray, gone, bare, lies; }; // lies: 0, or 128 (on the key above) and how far along, 1..127
    Key key[KEYS];
    uint8_t leg[LEGS];                               // 0 whole, 255 gone: as the bodies have it (PianoLife)
    struct Pop { uint8_t key, one, at, when; };            // a string that has just gone: its key from 1, which of them, and where it parted, 0..255
    static constexpr int POPS = 6;
    Pop pop[POPS]; uint8_t popped;                   // (until they have been felt in the case)
    float met;                                       // where along them the blow is that is being told of, 0..1. Under 0: it goes at its pin
    uint8_t broken;                                  // how much has gone since the round began
    float crack, lean;                               // lean: how far it hangs over, 1 as on two legs

    static int strings(int key) { return key <= piano::OPEN_ONE ? 1 : key <= piano::OPEN_TWO ? 2 : 3; }
    int left(int k) const { int n = 0; for (int s = 0; s < strings(LOW + k); ++s) n += !(key[k].gone >> s & 1); return n; }
    int legs() const { int n = 0; for (uint8_t v : leg) n += v == 255; return n; }

    // as the song has it. Rather more is said by one number than is broken by one blow
    void start(const Put& p) {
        std::memset(static_cast<void*>(this), 0, sizeof *this);
        met = -1;
        for (int i = 0; i < p.wears; ++i) {
            const Put::Worn& q = p.worn[i];
            const float how = std::clamp(q.how, -2000.f, 2000.f);
            if (q.what == CRACK) { crack = std::clamp(how * 0.01f, 0.f, 1.f); continue; }
            if (q.what == LEG) { if (q.which >= 0 && q.which < LEGS) leg[q.which] = part(how); continue; }
            const int k = q.which - LOW;
            if (k < 0 || k >= KEYS) continue;
            Key& a = key[k];
            const int n = strings(q.which);
            switch (q.what) {
            case STRING: a.gone |= uint8_t((int(how) >= WHICH ? int(how) & 7 : (1 << std::clamp(int(how), 0, 3)) - 1) & ((1 << n) - 1)); break;
            case TUNE: for (int s = 0; s < n; ++s) a.cents[s] = spread(how, s); break;
            case TUNE_1: case TUNE_2: case TUNE_3: if (q.what - TUNE_1 < n) a.cents[q.what - TUNE_1] = int16_t(std::clamp(how, -900.f, 400.f)); break;
            case FRAY: a.fray = uint8_t(std::min<int>(part(how), 254)); break;
            case FELT_GONE: a.bare = part(how); break;
            case DAMPER_GONE: if (how > 0) a.gone |= DAMPER; break;
            case HAMMER_GONE: if (how > 0) a.gone |= HAMMER; break;
            case KEY_GONE: if (how > 0) a.gone |= KEY; break;
            case WIRE_OVER: a.lies = uint8_t(std::clamp(int(how), 0, 255)); break;
            default: break;
            }
        }
    }
    enum { STRING, TUNE, FRAY, FELT_GONE, DAMPER_GONE, HAMMER_GONE, CRACK, LEG, WIRE_OVER, TUNE_1, TUNE_2, TUNE_3, KEY_GONE = 22 }; // (ui/os/core/tabletop.js, WORN, in this order)
    static constexpr int WHICH = 8;                  // (STRING: 1 to 3 are so many of them from the left. 8 and more say which: 8, and a bit for each)
    // TUNE is all the strings of a key at once, each a little more than the one before; TUNE_1 to 3 is one string's own
    static int16_t spread(float cents, int s) { return int16_t(std::clamp(cents * (0.7f + 0.3f * float(s)), -900.f, 400.f)); }
    static uint8_t part(float percent) { return uint8_t(std::clamp(percent * 2.55f + 0.5f, 0.f, 255.f)); }
    // so many percent, as short as it can be said and still be the same when it is read
    static float percent(uint8_t v) { const float a = std::round(float(v) / 2.55f); return part(a) == v && a > 0 ? a : std::round(float(v) / 0.255f) / 10; }
    // the same list, of how it is now, and read again it is the same piano. Triples; how many. What holds it up comes first, and every key has room
    int said(float* to, int most) const {
        int n = 0;
        const auto say = [&](int what, int which, float how) { if (n < most) { to[n * 3] = float(what); to[n * 3 + 1] = float(which); to[n * 3 + 2] = how; ++n; } };
        if (crack > 0.0005f) say(CRACK, 0, std::round(crack * 1000) / 10);
        for (int i = 0; i < LEGS; ++i) if (leg[i]) say(LEG, i, percent(leg[i]));
        for (int k = 0; k < KEYS; ++k) {
            const Key& a = key[k];
            const int many = strings(LOW + k), gone = a.gone & 7, count = many - left(k);
            if (gone) say(STRING, LOW + k, float(gone == (1 << count) - 1 ? count : WHICH + gone));
            // (one number, if that is what it would be read as; or each string's own. One that is gone has none)
            bool any = false, one = true;
            const float all = many > 1 ? float(a.cents[1]) : std::round(float(a.cents[0]) / 0.7f);
            for (int s = 0; s < many; ++s) { const bool there = !(gone >> s & 1); any = any || (there && a.cents[s]); one = one && there && spread(all, s) == a.cents[s]; }
            if (any && one) say(TUNE, LOW + k, all);
            else if (any) for (int s = 0; s < many; ++s) if (!(gone >> s & 1) && a.cents[s]) say(TUNE_1 + s, LOW + k, float(a.cents[s]));
            if (a.fray) say(FRAY, LOW + k, percent(a.fray));
            if (a.bare) say(FELT_GONE, LOW + k, percent(a.bare));
            if (a.gone & DAMPER) say(DAMPER_GONE, LOW + k, 1);
            if (a.gone & HAMMER) say(HAMMER_GONE, LOW + k, 1);
            if (a.gone & KEY) say(KEY_GONE, LOW + k, 1);
            if (a.lies) say(WIRE_OVER, LOW + k, float(a.lies));
        }
        return n;
    }

    prepared::Worn told(int k) const {
        const Key& a = key[k];
        prepared::Worn w;
        for (int s = 0; s < 3; ++s) w.cents[s] = float(a.cents[s]);
        w.gone = a.gone & 7; w.bare = float(a.bare) / 255; w.damper = !(a.gone & DAMPER); w.hammer = !(a.gone & (HAMMER | KEY));
        w.over = int8_t(!a.lies ? 0 : a.lies & 128 ? 1 : -1); w.at = a.lies ? 0.1f + 0.8f * float(a.lies & 127) / 127 : 0.5f;
        return w;
    }

    // so many joules come to the strings of a key. scale: wear dial, 0 never. fragile: room break-rate multiplier (1.0 at legacy frailty=10).
    // Deducts fracture work FIRST and returns only the unspent energy remaining for cascades.
    float strung(int k, float joules, float sharp, float scale, uint32_t n, prepared::Strings* heard, float fragile = 1.f, int when = 0) {
        if (k < 0 || k >= KEYS || !(joules > 0) || !(scale > 0)) return 0;
        Key& a = key[k];
        const auto some = [&](uint32_t i) { return World::some(n * 2654435761u + uint32_t(k) * 8191u + i * 977u); };
        const int many = strings(LOW + k);
        const float rate = (0.15f + 2.2f * sharp) * scale * fragile;
        // A break releases the incoming tension. Only a subcritical
        // blow spends its work slipping pins and fraying the course.
        const float need = rate > 0 ? std::max(0.f, (255.f - float(a.fray)) / (255.f * rate)) : 1e9f;
        if (joules >= need && left(k)) {
            snap(k, int(some(20) * 2.999f), some(30), n, heard, when);
            a.fray = 0;
            return std::max(0.f, joules - need);
        }
        for (int s = 0; s < many; ++s) if (!(a.gone >> s & 1))
            a.cents[s] = int16_t(std::max(-900, a.cents[s] - whole(60 * joules * scale * (0.4f + 1.2f * some(uint32_t(s))), some(uint32_t(s) + 10))));
        const float fray = float(a.fray) + 255 * joules * rate;
        a.fray = uint8_t(std::clamp(whole(std::min(fray, 254.f) - float(a.fray), some(40)) + int(a.fray), 0, 254));
        return 0;
    }
    // would so much take one of them at once
    bool breaks(int k, float joules, float sharp, float scale, float fragile = 1.f) const { return k >= 0 && k < KEYS && left(k) && float(key[k].fray) + 255 * joules * (0.15f + 2.2f * sharp) * scale * fragile >= 255; }
    // the s-th of a key's strings goes, or the next that is whole
    void snap(int k, int s, float chance, uint32_t n, prepared::Strings* heard, int when = 0) {
        const int many = strings(LOW + k);
        Key& a = key[k];
        for (int i = 0; i < many; ++i, ++s) if (s %= many; !(a.gone >> s & 1)) {
            const float breakAt = std::clamp(met < 0 || World::some(n + 3u) < 0.35f ? 0.03f : met + 0.06f * (chance - 0.5f), 0.02f, 0.98f);
            const float preCents = float(a.cents[s]);
            a.gone |= uint8_t(1 << s);
            if (popped < POPS) pop[popped++] = { uint8_t(k + 1), uint8_t(s), uint8_t(255 * breakAt), uint8_t(when) };
            // Plate tension relief (~700-1300 N): neighbours go ~1-2 cents sharp, distant courses subtly (~0.1-0.2 cents mean)
            const float tension = float(piano::design(LOW + k, piano::Settings{}).T) * s88m::exp2(preCents / 600.f);
            const float tScale = tension / 850.f;
            for (int i_ = 0; i_ < KEYS; ++i_) if (const int far = std::abs(i_ - k); far < 14 || World::some(n * 7u + uint32_t(i_)) < 0.10f)
                for (int j = 0; j < strings(LOW + i_); ++j) if (!(key[i_].gone >> j & 1)) key[i_].cents[j] = int16_t(std::min(400, key[i_].cents[j] + whole(far < 14 ? 1.6f * tScale * (1 - float(far) / 14) : 1.f, World::some(n * 13u + uint32_t(i_ * 3 + j)))));
            const bool up = k == 0 || (k < KEYS - 1 && chance > 0.5f);
            a.lies = uint8_t((up ? 128 : 0) | (1 + int(std::fmod(chance * 13.7f, 1.f) * 125)));
            if (heard) heard->ruin.snap(*heard, LOW + k, s, n, preCents, breakAt, when, told(k));
            count();
            return;
        }
    }
    // a hammer that has played
    void played(int k, float how, float scale, uint32_t n) {
        if (k < 0 || k >= KEYS || !(scale > 0) || (key[k].gone & (HAMMER | KEY))) return;
        Key& a = key[k];
        a.bare = uint8_t(std::min(255, a.bare + whole(0.55f * how * how * scale, World::some(n * 31u + 5u))));
        strung(k, 0.0045f * how * how, 0.12f + 0.4f * float(a.bare) / 255, scale, n, nullptr); // (a player piano alone never breaks a string at once)
    }
    bool takes(int k, int what) { if (k < 0 || k >= KEYS || (key[k].gone & what)) return false; key[k].gone |= uint8_t(what); count(); return true; } // whether it was still there
    void cracks(float by) { const float was = crack; crack = std::min(1.f, crack + std::max(0.f, by)); if (int(was * 5) != int(crack * 5)) count(); }
    // for the picture: which strings are gone (the third is in shown2), whether damper and hammer are, how frayed and how flat, two bits each
    uint8_t shown(int k) const {
        const Key& a = key[k];
        int far = 0;
        for (int s = 0; s < strings(LOW + k); ++s) far = std::max(far, std::abs(int(a.cents[s])));
        const int fray = a.fray < 40 ? 0 : a.fray < 110 ? 1 : a.fray < 190 ? 2 : 3, flat = far < 12 ? 0 : far < 50 ? 1 : far < 160 ? 2 : 3;
        return uint8_t((a.gone & 3) | (a.gone & DAMPER ? 4 : 0) | (a.gone & HAMMER ? 8 : 0) | fray << 4 | flat << 6);
    }
    uint8_t shown2(int k) const { const Key& a = key[k]; return uint8_t((a.bare >> 5) | (a.gone & 4 ? 8 : 0) | (a.lies ? (a.lies & 128) | (1 + (a.lies & 127) * 6 / 127) << 4 : 0)); }

private:
    static int whole(float x, float chance) { return int(std::floor(std::min(x, 3000.f) + chance)); }
    void count() { if (broken < 255) ++broken; }
};

} // namespace tabletop
} // namespace s88
