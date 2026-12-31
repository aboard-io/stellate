// Voices you design (roadmap, "Voices you design", step 1): a VOICE operator's values are its own when the song gives
// them ("voice": {len, lo, hi, keep, breath, jitter, shimmer, vibDepth, vibRate, wobble, gain, sharp, nasal, round,
// bounce, swoop, apart, cackle, speed, tail, fewest, buzz, unvoiced}), else its voice type's from the factory.
//   1. the engine lists the factory voices ("voices"), every one, each with every value
//   2. each factory voice, written out as its own values, sings bit for bit as the voice type alone (an old song)
//   3. a voice changed by hand is heard: a longer tract, a wider vibrato, another render; the same values, the same
//   4. a value out of range is held to it; a missing value is the voice type's
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdlib>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str()); if (!ok) ++failures; }
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
constexpr double SR = 48000;
constexpr int BLOCK = 512;
const std::string UI = S88_UI_DIR;

// the ROM's tables (its SUNG VOWEL CUBE: the singers' default source, CUBE, sings from it; without them KLATT sings)
const std::string& tablesJson() { static const std::string j = readFile(UI + "/tables.json"); return j; }
const std::string& tablesWav() { static const std::string w = readFile(UI + "/tables.wav"); return w; }
uint64_t render(const Json& song, double secs, double* rms = nullptr) {
    Studio st;
    st.loadTables(tablesJson(), reinterpret_cast<const uint8_t*>(tablesWav().data()), tablesWav().size());
    st.prepare(SR, BLOCK);
    st.setSong(song);
    std::vector<float> L(BLOCK), R(BLOCK);
    st.engine().process(L.data(), R.data(), nullptr, BLOCK);
    st.setTransport(1, 0, 0, -1);
    st.command({ Command::Play });
    uint64_t h = 1469598103934665603ull;
    double sq = 0; size_t n = 0;
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        st.engine().process(L.data(), R.data(), nullptr, BLOCK);
        for (int i = 0; i < BLOCK; ++i) for (float x : { L[size_t(i)], R[size_t(i)] }) { uint32_t u; std::memcpy(&u, &x, 4); h = (h ^ u) * 1099511628211ull; sq += double(x) * x; ++n; }
    }
    if (rms) *rms = 10 * std::log10(sq / double(std::max<size_t>(1, n)) + 1e-30);
    return h;
}
// the choir song with every singer on voice type vt, and (own) its values written out
Json choirOn(const Json& base, int vt, const Json* own) {
    Json s = base;
    Json& tr = *s.find("tracks");
    for (size_t t = 0; t < tr.size(); ++t) {
        Json* patch = tr.at(t).find("patch");
        Json* list = patch ? patch->find("ops") : nullptr;
        if (list == nullptr) continue; // (a stock pipe organ is named, with no operators of its own)
        Json& ops = *list;
        for (size_t k = 0; k < ops.size(); ++k) {
            Json& o = ops.at(k);
            if (o["type"].str("") != "VOICE") continue;
            o.set("voiceType", vt);
            if (own) o.set("voice", *own);
        }
    }
    return s;
}
} // namespace

int main() {
    bool ok = false;
    const Json base = Json::parse(readFile(UI + "/songs/choir.json"), &ok);
    check(ok, "the choir song reads");
    Studio st;
    st.prepare(SR, BLOCK);
    bool h = false;
    const Json voices = st.call("voices", Json::array(), h);
    // ---- 1.
    check(voices.isArray() && int(voices.size()) == VT_COUNT, "the engine lists the factory voices: " + std::to_string(voices.size()) + " of " + std::to_string(VT_COUNT));
    int full = 0;
    for (const auto& v : voices.items()) {
        bool all = v["name"].isString();
        for (const char* k : { "len", "lo", "hi", "keep", "breath", "jitter", "shimmer", "vibDepth", "vibRate", "wobble", "gain", "sharp", "nasal", "round", "bounce",
                               "swoop", "apart", "cackle", "speed", "tail", "fewest", "buzz", "unvoiced", "press", "growl", "whistle", "flip", "snap", "scat", "cubeReg" }) all = all && v[k].isNumber();
        full += all;
    }
    check(full == int(voices.size()), "each with every one of its 28 values (" + std::to_string(full) + ")");
    // ---- the screen's copy (ui/model.js M.VOICES): the engine's, written by this test (S88_UPDATE_GOLDEN=1)
    {
        const std::string path = UI + "/model.js", js = readFile(path), head = "M.VOICES = ";
        const size_t at = js.find(head), end = at == std::string::npos ? at : js.find(";\n", at);
        const std::string want = voices.dump();
        const bool same = at != std::string::npos && end != std::string::npos && js.substr(at + head.size(), end - at - head.size()) == want;
        if (!same && std::getenv("S88_UPDATE_GOLDEN") && at != std::string::npos && end != std::string::npos) {
            std::ofstream(path, std::ios::binary) << js.substr(0, at + head.size()) + want + js.substr(end);
            std::printf("     wrote ui/model.js M.VOICES\n");
        } else check(same, "the screen's factory voices (ui/model.js M.VOICES) are the engine's (S88_UPDATE_GOLDEN=1 writes them)");
    }
    // ---- 2.
    int same = 0;
    std::string differ;
    for (int vt = 0; vt < int(voices.size()); ++vt) {
        const Json& v = voices[size_t(vt)];
        const uint64_t a = render(choirOn(base, vt, nullptr), 3), b = render(choirOn(base, vt, &v), 3);
        if (a == b) ++same; else differ += " " + v["name"].str("?");
    }
    check(same == int(voices.size()), "each factory voice written out as its own values sings bit for bit as before: " + std::to_string(same) + " of " + std::to_string(voices.size()) + (differ.empty() ? "" : " (not:" + differ + ")"));
    // ---- 3.
    {
        Json mine = voices[size_t(VT_TENOR)];
        mine.set("len", 14.0); mine.set("vibDepth", 2.5); mine.set("breath", 0.2);
        double r0 = 0, r1 = 0;
        const uint64_t a = render(choirOn(base, VT_TENOR, nullptr), 3, &r0), b = render(choirOn(base, VT_TENOR, &mine), 3, &r1), c = render(choirOn(base, VT_TENOR, &mine), 3);
        check(a != b && r1 > -60, "a TENOR made by hand (a 14 cm tract, a wide vibrato, more breath) sings, and not as the TENOR (" + std::to_string(r1) + " dB)");
        check(b == c, "and the same values sing the same twice");
        // a WHISPER's unvoiced, given to a TENOR: no voicing (the render changes)
        Json hush = voices[size_t(VT_TENOR)];
        hush.set("unvoiced", 1);
        check(render(choirOn(base, VT_TENOR, &hush), 3) != a, "a TENOR given UNVOICED whispers (another render)");
    }
    // ---- 5. the new voices (Voices you design 2) sing, each its own; each new value heard on a TENOR
    {
        double r0 = 0;
        const uint64_t ten = render(choirOn(base, VT_TENOR, nullptr), 3, &r0);
        int sing = 0; std::string quiet;
        for (int vt = VT_SCREAMER; vt < VT_COUNT; ++vt) { double r = 0; const uint64_t h2 = render(choirOn(base, vt, nullptr), 3, &r); if (r > -50 && std::isfinite(r) && h2 != ten) ++sing; else quiet += " " + std::string(voiceTypeInfo(vt).name); }
        check(sing == VT_COUNT - VT_SCREAMER, "the " + std::to_string(VT_COUNT - VT_SCREAMER) + " new voices sing, each its own (" + std::to_string(sing) + ")" + (quiet.empty() ? "" : ":" + quiet));
        for (auto [k, v] : std::initializer_list<std::pair<const char*, double>>{ { "press", 1 }, { "growl", 80 }, { "whistle", 80 }, { "flip", 3 }, { "snap", 1 }, { "cubeReg", 12 } }) {
            Json t = voices[size_t(VT_TENOR)]; t.set(k, v); double r = 0;
            check(render(choirOn(base, VT_TENOR, &t), 3, &r) != ten && r > -50, std::string("a TENOR given ") + k + " sings otherwise");
        }
        { // SCAT: the notes' words taken away, a TENOR sings its ah; given SCAT, the scat syllables (another render); and
          // a note's own word still wins (the choir with its words: SCAT changes nothing)
            Json bare = base;
            Json& trs = *bare.find("tracks");
            for (size_t t = 0; t < trs.size(); ++t) { Json& ps = *trs.at(t).find("patterns"); for (size_t q = 0; q < ps.size(); ++q) { Json& nn = *ps.at(q).find("notes"); for (size_t i = 0; i < nn.size(); ++i) nn.at(i).set("w", std::string()); } }
            Json sc = voices[size_t(VT_TENOR)]; sc.set("scat", 1); double r = 0;
            const uint64_t ah = render(choirOn(bare, VT_TENOR, nullptr), 3), scat = render(choirOn(bare, VT_TENOR, &sc), 3, &r);
            check(ah != scat && r > -50, "a TENOR given SCAT sings scat on notes with no words (another render than its ah)");
            check(render(choirOn(base, VT_TENOR, &sc), 3) == ten, "and a note's own word wins: the choir's words, SCAT or not, the same");
            check(voiceTypeInfo(VT_SCATTER).scat && !voiceTypeInfo(VT_TENOR).scat, "SCATTER scats; TENOR does not");
        }
        Json lo = Json::object(); lo.set("flip", 99.0); lo.set("press", 5.0); lo.set("snap", 1);
        const VoiceTypeInfo v = voiceFromJson(lo, VT_TENOR);
        check(v.flip == 7 && v.press == 1 && v.snap, "FLIP at most 7, PRESS at most 1, SNAP on");
    }
    // ---- 6. a song replays the same each time (its random streams seeded from song.seed at PLAY): the choir played
    // 4 s, stopped, left 30 s (its tails gone), played again: the two takes the same (to -120 dB); and another seed
    // sings otherwise
    {
        auto takes = [&](const Json& song, std::vector<float>& a, std::vector<float>& b) {
            Studio st;
            st.loadTables(tablesJson(), reinterpret_cast<const uint8_t*>(tablesWav().data()), tablesWav().size());
            st.prepare(SR, BLOCK);
            st.setSong(song);
            std::vector<float> L(BLOCK), R(BLOCK);
            st.engine().process(L.data(), R.data(), nullptr, BLOCK);
            st.setTransport(1, 0, 0, -1);
            for (int take = 0; take < 2; ++take) {
                std::vector<float>& out = take == 0 ? a : b;
                st.command({ Command::Play });
                for (int k = 0; k < int(4 * SR / BLOCK); ++k) { st.engine().process(L.data(), R.data(), nullptr, BLOCK); out.insert(out.end(), L.begin(), L.end()); }
                st.command({ Command::Stop });
                for (int k = 0; k < int(30 * SR / BLOCK); ++k) st.engine().process(L.data(), R.data(), nullptr, BLOCK);
            }
        };
        std::vector<float> a, b, c, d;
        takes(base, a, b);
        double dmax = 0, peak = 0;
        for (size_t i = 0; i < a.size(); ++i) { dmax = std::max(dmax, double(std::fabs(a[i] - b[i]))); peak = std::max(peak, double(std::fabs(a[i]))); }
        check(peak > 0.01 && dmax < 1e-6, "the choir played, stopped and played again: the same both times (the largest difference " + std::to_string(20 * std::log10(dmax + 1e-30)) + " dB)");
        Json other = base; other.set("seed", 99);
        takes(other, c, d);
        bool differs = false;
        for (size_t i = 0; i < a.size() && i < c.size(); ++i) differs = differs || a[i] != c[i];
        check(differs, "and another song seed sings otherwise");
    }
    // ---- 4.
    {
        Json j = Json::object();
        j.set("len", 99.0); j.set("vibRate", -5.0); j.set("fewest", 9);
        const VoiceTypeInfo v = voiceFromJson(j, VT_ALTO);
        const VoiceTypeInfo& alto = voiceTypeInfo(VT_ALTO);
        check(v.len == 30 && v.vibRate == 0.2f && v.minSingers == 4, "a value out of range held to it (tract 30 cm, rate 0.2, four singers at most)");
        check(v.breath == alto.breath && v.lo == alto.lo && v.hi == alto.hi && v.jitter == alto.jitter, "a missing value is the voice type's (ALTO's breath, range, jitter)");
    }
    std::printf("%s: %d failure(s)\n", failures ? "FAIL" : "ok", failures);
    return failures ? 1 : 0;
}
