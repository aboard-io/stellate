// The SUNG engine heard and timed (docs/VOICE.md section 2): build/s88voicesung ...
//   renders <outdir> [ui]   the listening files: types.wav (BASS, TENOR, ALTO, SOPRANO: AH held 4 s, a five-note scale
//                           legato, a soft-loud-soft swell), before.wav (the same on the default engine, CUBE),
//                           vowels.wav (a tenor and a soprano morphing AH EE EH OH OO on a held note, then a tune on
//                           "la" and on "doo"), styles.wav (straight, vibrato, breathy, belt), choir.wav (four singers,
//                           then sixteen, four chords). Raw: no normalisation; peaks printed
//   cpu                     ns a sample a singer, each engine, low and high notes
// Stereo files at 48 kHz, 16 bits, through the whole engine (Studio): the songs' own envelopes, legato and mix.
#include "../src/stellate88/Studio.h"
#include <iostream>
#include "../src/stellate88/Speech.h"
#include "../src/stellate88/Words.h"
#include "voice_an.h"
#include <chrono>
#include <sstream>

using namespace s88;

namespace {
constexpr double SR = 48000;
constexpr int BLOCK = 128;
std::string readFile(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
void writeWav2(const std::string& path, const std::vector<float>& L, const std::vector<float>& R) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(L.size() * 4);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(2); u32(uint32_t(SR)); u32(uint32_t(SR) * 4); u16(4); u16(16);
    f.write("data", 4); u32(bytes);
    for (size_t i = 0; i < L.size(); ++i) { u16(uint16_t(int16_t(std::lround(std::clamp(L[i], -1.f, 1.f) * 32767)))); u16(uint16_t(int16_t(std::lround(std::clamp(R[i], -1.f, 1.f) * 32767)))); }
}

struct Note { int s, n, l, v; std::string w = ""; }; // (w: the syllable it sings, as the LYRIC pop-up puts it on the note)
int gSend = 20; // (the reverb send of every track: 0 dry)
int gBreath = 50; // (a SUNG singer's BREATH when the op does not say: a new singer's, docs/VOICE.md 6.1; < 0 none)
struct Track { std::string op, lyric; int mode = 1; std::vector<Note> notes; std::string extra; int level = 80, pan = 0; }; // (80: a solo belt at 127 under the ceiling, the limiter idle)
std::string songOf(const std::vector<Track>& T, int bpm, int len) {
    std::string tr;
    for (size_t i = 0; i < T.size(); ++i) {
        std::string ns;
        for (size_t k = 0; k < T[i].notes.size(); ++k) { const Note& n = T[i].notes[k]; ns += std::string(k ? "," : "") + "{\"s\":" + std::to_string(n.s) + ",\"n\":" + std::to_string(n.n) + ",\"l\":" + std::to_string(n.l) + ",\"v\":" + std::to_string(n.v) + (n.w.empty() ? std::string() : ",\"w\":\"" + n.w + "\"") + "}"; }
        tr += std::string(i ? "," : "") + "{\"name\":\"V" + std::to_string(i) + "\",\"mode\":" + std::to_string(T[i].mode) + ",\"level\":" + std::to_string(T[i].level) + ",\"pan\":" + std::to_string(T[i].pan) + ",\"sends\":[" + std::to_string(gSend) + ",0,0],\"lyric\":\"" + T[i].lyric +
              "\",\"patch\":{\"name\":\"P\",\"algo\":11,\"filter\":0,\"level\":90,\"glide\":0" + T[i].extra + ",\"ops\":[" + T[i].op + "]},\"patterns\":[{\"name\":\"A\",\"len\":" + std::to_string(len) + ",\"notes\":[" + ns + "]}]}";
    }
    return "{\"v\":2,\"name\":\"SUNG\",\"bpm\":" + std::to_string(bpm) + ",\"key\":0,\"scale\":\"MAJOR\",\"master\":85,\"tracks\":[" + tr + "],\"fx\":[{\"type\":\"HALL\",\"ret\":45},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}
std::string voiceOp(int engine, int type, const std::string& more = "", int choir = 1) {
    return "{\"type\":\"VOICE\",\"level\":100,\"choir\":" + std::to_string(choir) + ",\"voiceType\":" + std::to_string(type) + ",\"engine\":" + std::to_string(engine) +
           ",\"env\":{\"a\":20,\"d\":500,\"s\":100,\"r\":350}" + (engine == SE_SUNG && gBreath >= 0 && more.find("breath") == std::string::npos ? ",\"breath\":" + std::to_string(gBreath) : std::string()) + more + "}";
}

struct Out { std::vector<float> L, R; float gr = 0; void gap(double s) { L.insert(L.end(), size_t(s * SR), 0.f); R.insert(R.end(), size_t(s * SR), 0.f); } };
// a song rendered for secs; press: channel pressure (0..1) against time, for the swell
void render(Studio& st, const std::string& song, double secs, Out& o, float (*press)(double) = nullptr) {
    if (!st.setSong(song)) { std::fprintf(stderr, "bad song\n%s\n", song.c_str()); return; }
    st.setTransport(1, 0, 0, -1);
    st.command({ Command::Play });
    std::vector<float> l(BLOCK), r(BLOCK);
    for (int b = 0; b < int(secs * SR / BLOCK); ++b) {
        MidiEvent ev;
        int nev = 0;
        if (press) { ev.status = 0xD0; ev.d1 = uint8_t(std::clamp(int(std::lround(press(b * BLOCK / SR) * 127)), 0, 127)); nev = 1; }
        st.engine().process(l.data(), r.data(), nullptr, BLOCK, nev ? &ev : nullptr, nev);
        st.idle();
        o.gr = std::max(o.gr, st.engine().status().reduction);
        o.L.insert(o.L.end(), l.begin(), l.end());
        o.R.insert(o.R.end(), r.begin(), r.end());
    }
    st.command({ Command::Stop });
    std::vector<float> z(BLOCK);
    for (int b = 0; b < int(0.3 * SR / BLOCK); ++b) st.engine().process(z.data(), z.data(), nullptr, BLOCK); // (the tail out, not kept)
}
void finish(const std::string& path, const Out& o) {
    double pk = 0, ss = 0;
    for (size_t i = 0; i < o.L.size(); ++i) { pk = std::max(pk, double(std::max(std::fabs(o.L[i]), std::fabs(o.R[i])))); ss += 0.5 * (double(o.L[i]) * o.L[i] + double(o.R[i]) * o.R[i]); }
    writeWav2(path, o.L, o.R);
    std::printf("%s: %.1f s, raw peak %.3f (%.1f dBFS), RMS %.1f dBFS, the master limiter's deepest reduction %.1f dB, no normalisation\n", path.c_str(), o.L.size() / SR, pk, 20 * std::log10(std::max(1e-9, pk)), 10 * std::log10(std::max(1e-12, ss / std::max<size_t>(1, o.L.size()))), o.gr);
}

const int TYPE_BASE[4] = { 48, 55, 62, 69 }; // (C3, G3, D4, A4: each type's middle)
constexpr int CHOIR_LEVEL = 66; // (a part's fader in the choir: four parts summed stay under the ceiling)

void typesPassage(Studio& st, int engine, Out& o) {
    for (int t = 0; t < 4; ++t) {
        const int b = TYPE_BASE[t];
        // AH held 4 s (120 bpm: a sixteenth 125 ms), a five-note scale legato (overlapping), velocity 100
        render(st, songOf({ { voiceOp(engine, t), "ah" + std::string(" ah") + " ah ah ah ah", 1, { { 0, b, 32, 100 }, { 36, b, 5, 100 }, { 40, b + 2, 5, 100 }, { 44, b + 4, 5, 100 }, { 48, b + 5, 5, 100 }, { 52, b + 7, 8, 100 } }, ",\"speech\":{\"vib\":40}" } }, 120, 64), 8.3, o);
        // a swell: EFFORT 0 .. 100 .. 0 by channel pressure over 6 s
        render(st, songOf({ { voiceOp(engine, t, ",\"effort\":0"), "ah", 1, { { 0, b + 2, 48, 100 } }, ",\"speech\":{\"vib\":40},\"mod\":[{\"src\":15,\"dst\":\"EFFORT\",\"amt\":100}]" } }, 120, 64), 6.6, o,
               [](double t) { return float(t < 0.1 ? 0 : t < 3.1 ? (t - 0.1) / 3 : std::max(0.0, (6.1 - t) / 3)); });
        o.gap(0.4);
    }
}

int renders(const std::string& dir, const std::string& ui) {
    Studio st;
    const std::string lj = readFile(ui + "/samples.json"), lw = readFile(ui + "/samples.wav"), tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    st.loadLibrary(lj, reinterpret_cast<const uint8_t*>(lw.data()), lw.size());
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    { Out o; typesPassage(st, SE_SUNG, o); finish(dir + "/types.wav", o); }
    { Out o; typesPassage(st, SE_CUBE, o); finish(dir + "/before.wav", o); }
    {   // vowels: a tenor then a soprano, AH EE EH OH OO legato on one note, then a tune on "la", then on "doo"
        Out o;
        for (int t : { 1, 3 }) {
            const int b = TYPE_BASE[t];
            render(st, songOf({ { voiceOp(SE_SUNG, t), "ah ee eh oh oo", 1, { { 0, b, 9, 100 }, { 8, b, 9, 100 }, { 16, b, 9, 100 }, { 24, b, 9, 100 }, { 32, b, 8, 100 } }, ",\"speech\":{\"vib\":35}" } }, 120, 48), 5.6, o);
            o.gap(0.3);
            const int mel[8] = { 0, 2, 4, 5, 7, 5, 4, 0 };
            for (const char* syl : { "la", "doo" }) {
                std::vector<Note> ns;
                std::string ly;
                for (int i = 0; i < 8; ++i) { ns.push_back({ i * 3, b + mel[i], i == 7 ? 6 : 2, 100 }); ly += std::string(i ? " " : "") + syl; }
                render(st, songOf({ { voiceOp(SE_SUNG, t), ly, 1, ns, ",\"speech\":{\"vib\":35}" } }, 100, 32), 3.9, o);
                o.gap(0.3);
            }
        }
        finish(dir + "/vowels.wav", o);
    }
    {   // styles: a tenor, then a soprano: straight (no vibrato), vibrato, breathy (BREATH 70, soft), belt (STYLE BELT, loud)
        Out o;
        for (int t : { 1, 3 }) {
            const int b = TYPE_BASE[t];
            const std::vector<Note> ph = { { 0, b, 5, 100 }, { 4, b + 4, 5, 100 }, { 8, b + 7, 5, 100 }, { 12, b + 5, 5, 100 }, { 16, b + 4, 12, 100 } };
            auto v = [&](std::vector<Note> n, int vel) { for (auto& x : n) x.v = vel; return n; };
            render(st, songOf({ { voiceOp(SE_SUNG, t), "ah", 1, ph, ",\"speech\":{\"vib\":0}" } }, 110, 32), 4.2, o); o.gap(0.3);
            render(st, songOf({ { voiceOp(SE_SUNG, t), "ah", 1, ph, ",\"speech\":{\"vib\":60}" } }, 110, 32), 4.2, o); o.gap(0.3);
            render(st, songOf({ { voiceOp(SE_SUNG, t, ",\"breath\":70,\"style\":2"), "ah", 1, v(ph, 70), ",\"speech\":{\"vib\":20}" } }, 110, 32), 4.2, o); o.gap(0.3);
            render(st, songOf({ { voiceOp(SE_SUNG, t, ",\"style\":3,\"effort\":80"), "ah", 1, v(ph, 127), ",\"speech\":{\"vib\":40}" } }, 110, 32), 4.2, o); o.gap(0.6);
        }
        finish(dir + "/styles.wav", o);
    }
    {   // the choir: BASS TENOR ALTO SOPRANO each a track, panned apart, one singer each (4), two (8), four (16); I IV V
        // I, slow. Each part at CHOIR_LEVEL: four parts sum under the master's ceiling, its limiter idle
        Out o;
        const int ch[4][4] = { { 36, 43, 52, 60 }, { 41, 48, 57, 65 }, { 43, 50, 59, 67 }, { 36, 48, 55, 64 } }; // (C F G C, from the bass up)
        const int pans[4] = { -30, -10, 10, 30 };
        for (int singers : { 1, 2, 4 }) {
            std::vector<Track> T;
            for (int t = 0; t < 4; ++t) {
                Track tr { voiceOp(SE_SUNG, t, "", singers), "ah ah ah ah", 1, {}, ",\"speech\":{\"vib\":35}" };
                tr.level = CHOIR_LEVEL; tr.pan = pans[t];
                for (int c = 0; c < 4; ++c) tr.notes.push_back({ c * 12, ch[c][t], 13, 90 });
                T.push_back(tr);
            }
            Out one;
            render(st, songOf(T, 80, 64), 9.5, one);
            double pk = 0, ss = 0; for (size_t i = 0; i < one.L.size(); ++i) { pk = std::max(pk, double(std::max(std::fabs(one.L[i]), std::fabs(one.R[i])))); ss += 0.5 * (double(one.L[i]) * one.L[i] + double(one.R[i]) * one.R[i]); }
            std::printf("   choir of %d: peak %.3f, RMS %.1f dBFS, limiter %.1f dB\n", 4 * singers, pk, 10 * std::log10(ss / double(one.L.size())), one.gr);
            o.L.insert(o.L.end(), one.L.begin(), one.L.end()); o.R.insert(o.R.end(), one.R.begin(), one.R.end()); o.gr = std::max(o.gr, one.gr);
            o.gap(0.6);
        }
        finish(dir + "/choir.wav", o);
    }
    {   // syllables: a tune on LA, DOO, NA, MA for a tenor and a soprano, legato (MONO, the notes overlapping) and detached
        Out o;
        const int mel[8] = { 0, 2, 4, 5, 7, 5, 4, 0 };
        for (int t : { 1, 3 }) {
            const int b = TYPE_BASE[t];
            for (const char* syl : { "la", "doo", "na", "ma" })
                for (int legato : { 1, 0 }) {
                    std::vector<Note> ns;
                    std::string ly;
                    for (int i = 0; i < 8; ++i) { ns.push_back({ i * 3, b + mel[i], legato ? (i == 7 ? 6 : 4) : 2, 100 }); ly += std::string(i ? " " : "") + syl; }
                    render(st, songOf({ { voiceOp(SE_SUNG, t), ly, 1, ns, ",\"speech\":{\"vib\":35}" } }, 100, 32), 4.0, o);
                    o.gap(0.25);
                }
            o.gap(0.4);
        }
        // and words with fricatives and nasals, legato: S, SH, F, M, N, L between vowels
        for (int t : { 1, 3 }) {
            const int b = TYPE_BASE[t];
            const int mel[8] = { 0, 2, 4, 7, 5, 4, 2, 0 };
            std::vector<Note> ns;
            for (int i = 0; i < 8; ++i) ns.push_back({ i * 3, b + mel[i], i == 7 ? 6 : 4, 100 });
            render(st, songOf({ { voiceOp(SE_SUNG, t), "she sells seven lovely moons for me", 1, ns, ",\"speech\":{\"vib\":35}" } }, 90, 32), 4.6, o);
            o.gap(0.4);
        }
        finish(dir + "/syllables.wav", o);
    }
    {   // onsets: each type, a soft start (velocity 40, INTIMATE), a normal one (100), a hard one (127, BELT), each held
        // 1.5 s and let go
        Out o;
        for (int t = 0; t < 4; ++t) {
            const int b = TYPE_BASE[t];
            for (int k = 0; k < 3; ++k) {
                const int vel = k == 0 ? 40 : k == 1 ? 100 : 127;
                const std::string more = k == 0 ? ",\"style\":2" : k == 2 ? ",\"style\":3,\"effort\":75" : "";
                render(st, songOf({ { voiceOp(SE_SUNG, t, more), "ah", 1, { { 0, b + 2, 12, vel } }, ",\"speech\":{\"vib\":35}" } }, 120, 16), 2.4, o);
                o.gap(0.2);
            }
            o.gap(0.4);
        }
        finish(dir + "/onsets.wav", o);
    }
    {   // words: a phrase with stops and an H, a tenor then a soprano, legato: SUNG makes the bursts, the aspiration and
        // the H itself (KLATT silent)
        Out o;
        const int mel[10] = { 0, 2, 4, 4, 5, 7, 5, 4, 2, 0 };
        for (int t : { 1, 3 }) {
            const int b = TYPE_BASE[t];
            std::vector<Note> ns;
            for (int i = 0; i < 10; ++i) ns.push_back({ i * 3, b + mel[i], i == 9 ? 6 : 3, 100 });
            render(st, songOf({ { voiceOp(SE_SUNG, t), "hold the bright kite high at the top of the hill", 1, ns, ",\"speech\":{\"vib\":35}" } }, 90, 40), 5.6, o);
            o.gap(0.4);
        }
        finish(dir + "/words.wav", o);
    }
    {   // a factory song: its first 30 s as it was (CUBE), then as it is now (SUNG)
        const std::string name = getenv("SONG") ? getenv("SONG") : "choir";
        const std::string now = readFile(ui + "/songs/" + name + ".json");
        std::string was = now;
        for (size_t q = 0; (q = was.find("\"engine\":5", q)) != std::string::npos; ) was.replace(q, 10, "\"engine\":3");
        Out o;
        render(st, was, 30, o); o.gap(1.0);
        Out b; render(st, now, 30, b);
        std::printf("   %s, CUBE: limiter %.1f dB; SUNG: limiter %.1f dB\n", name.c_str(), o.gr, b.gr);
        o.L.insert(o.L.end(), b.L.begin(), b.L.end()); o.R.insert(o.R.end(), b.R.begin(), b.R.end()); o.gr = std::max(o.gr, b.gr);
        finish(dir + "/song.wav", o);
    }
    return 0;
}

// each engine's level against CUBE's on a held AH (vel 100, the middle of each type), and a saw's
int level(const std::string& ui) {
    Studio st;
    const std::string tj = readFile(ui + "/tables.json"), tw = readFile(ui + "/tables.wav");
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    auto rmsOf = [&](const std::string& song) {
        Out o;
        render(st, song, 1.6, o);
        double s = 0; size_t n = 0;
        for (size_t i = size_t(0.4 * SR); i < size_t(1.4 * SR) && i < o.L.size(); ++i) { s += 0.5 * (double(o.L[i]) * o.L[i] + double(o.R[i]) * o.R[i]); ++n; }
        return 10 * std::log10(std::max(1e-12, s / std::max<size_t>(1, n)));
    };
    for (int t = 0; t < 4; ++t)
        for (const char* vw : { "ah", "ee", "oo" }) {
            std::printf("%s %s:", t == 0 ? "BASS" : t == 1 ? "TENOR" : t == 2 ? "ALTO" : "SOPRANO", vw);
            for (int e : { int(SE_KLATT), int(SE_CUBE), int(SE_SUNG) })
                std::printf("  %d %.1f dB", e, rmsOf(songOf({ { voiceOp(e, t), vw, 1, { { 0, TYPE_BASE[t], 12, 100 } }, "" } }, 120, 16)));
            std::printf("\n");
        }
    return 0;
}

// the excerpts' words sung (for the consonants' measures, build/s88voicefit consfile): a tenor and a soprano, on a
// plain tune, the words of the three sung excerpts (their words only), legato
int words(const std::string& dir, int engine) {
    Studio st;
    st.prepare(SR, BLOCK);
    static const char* const LINES[] = { "row row row your boat gently down the stream merrily merrily merrily merrily life is but a dream",
                                         "caro mio ben credimi almen senza di te languisce il cor", "dona nobis pacem pacem dona nobis pacem" };
    const int mel[12] = { 0, 0, 0, 2, 4, 4, 2, 4, 5, 7, 5, 4 };
    for (int t : { 1, 3 }) {
        Out o;
        for (const char* line : LINES) {
            int nw = 1; for (const char* q = line; *q; ++q) if (*q == ' ') ++nw;
            std::vector<Note> ns;
            for (int i = 0; i < nw; ++i) ns.push_back({ i * 3, TYPE_BASE[t] + mel[i % 12], 4, 100 });
            render(st, songOf({ { voiceOp(engine, t), line, 1, ns, ",\"speech\":{\"vib\":35}" } }, 90, nw * 3 + 8), (nw * 3 + 8) * 60.0 / 90 / 4 + 0.5, o);
            o.gap(0.5);
        }
        finish(dir + "/words-" + (t == 1 ? "tenor" : "soprano") + ".wav", o);
    }
    return 0;
}

int cpu() {
    std::printf("SUNG and the others, native, one singer held (Choir alone): ns a sample a singer, best of 3\n");
    Seg seg[1];
    phoneme("AA", seg[0]);
    seg[0].dur = 1e6f;
    static const char* const NAME[SE_COUNT] = { "KLATT", "TUBE", "FOF", "CUBE", "VOX-ML", "SUNG" };
    for (int e : { int(SE_KLATT), int(SE_FOF), int(SE_VOX_ML), int(SE_SUNG) })
        for (int note : { 40, 57, 76 }) {
            double best = 1e9;
            for (int rep = 0; rep < 3; ++rep) {
                static Choir ch;
                ch = Choir();
                ChoirSetup su;
                su.voiceType = note < 50 ? VT_BASS : note < 70 ? VT_TENOR : VT_SOPRANO;
                su.note = note;
                for (int& x : su.engines) x = e;
                ch.start(seg, 1, 0, false, su, SR);
                ChoirCtl c;
                c.hz = 440 * std::exp2((note - 69) / 12.0);
                for (int& x : c.engines) x = e;
                float L, R, acc = 0;
                const int N = int(SR * 2);
                const auto t0 = std::chrono::steady_clock::now();
                for (int i = 0; i < N; i += 32) { ch.control(32, c); for (int q = 0; q < 32; ++q) { ch.run(0, L, R); acc += L; } }
                const double ns = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() * 1e9 / N;
                if (acc == 12345) std::printf(" ");
                best = std::min(best, ns);
            }
            std::printf("   %-7s note %d: %6.1f ns/sample/singer\n", NAME[e], note, best);
        }
    return 0;
}
} // namespace

// plain text spoken: one pitch, no vibrato, a word a note (a bass at A2, then an alto at A3), dry, for the ear. more:
// the op's own fields (",\"style\":8": FLAT); out: the file's name (fader 54: the vowels' peaks under the limiter)
void speakInto(Studio& st, const std::string& text, int engine, const std::string& more, Out& o) {
    const int send = gSend;
    gSend = 0;
    for (int t : { 0, 2 }) {
        const int key = t == 0 ? 45 : 57;
        std::vector<Note> ns;
        std::istringstream ws(text);
        std::string w;
        int at = 0;
        while (ws >> w) for (const TypedSyl& y : splitLyric(w, LANG_EN)) { ns.push_back({ at, key, 2, 90, y.w }); at += 2; } // (a note a syllable)
        render(st, songOf({ { voiceOp(engine, t, more), text, 1, ns, ",\"speech\":{\"vib\":0,\"glide\":0}", 54 } }, 110, at + 11), at * 60.0 / 110 / 4 + 1.0, o);
        o.gap(0.5);
    }
    gSend = send;
}
int speak(const std::string& dir, const std::string& text, int engine, const std::string& more, const std::string& out) {
    Studio st;
    const std::string tj = readFile("ui/tables.json"), tw = readFile("ui/tables.wav");
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    Out o;
    // (text a file's name, "@file:n": its first n lines, each spoken in turn)
    if (text.rfind("@", 0) == 0) {
        const size_t c = text.rfind(':');
        std::ifstream f(text.substr(1, c == std::string::npos ? std::string::npos : c - 1));
        int n = c == std::string::npos ? 1000 : std::atoi(text.c_str() + c + 1);
        std::string line;
        while (n > 0 && std::getline(f, line)) if (!line.empty()) { speakInto(st, line, engine, more, o); --n; }
    } else speakInto(st, text, engine, more, o);
    finish(dir + "/" + out, o);
    return 0;
}

// pass four's listening (docs/VOICE.md 6): centre.wav, each type at a new singer's settings (a held note, a five-note
// phrase, soft, medium, loud); breath-range.wav, a tenor then a soprano at BREATH 0, 25, 50, 75, 100;
// speak-sentences.wav, five of the yardstick's sentences FLAT, then SPOKEN, a bass then an alto
int listen(const std::string& dir) {
    Studio st;
    const std::string tj = readFile("ui/tables.json"), tw = readFile("ui/tables.wav");
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    auto phrase = [&](int t, const std::string& more, int vel, Out& o) {
        const int b = TYPE_BASE[t];
        render(st, songOf({ { voiceOp(SE_SUNG, t, more), "ah ah ah ah ah ah", 1, { { 0, b, 16, vel }, { 20, b, 3, vel }, { 23, b + 2, 3, vel }, { 26, b + 4, 3, vel }, { 29, b + 5, 3, vel }, { 32, b + 7, 8, vel } } } }, 120, 48), 5.4, o);
        o.gap(0.3);
    };
    {   Out o;
        for (int t = 0; t < 4; ++t) for (int vel : { 50, 90, 120 }) phrase(t, "", vel, o);
        finish(dir + "/centre.wav", o);
    }
    {   Out o;
        for (int t : { 1, 3 }) for (int b : { 0, 25, 50, 75, 100 }) phrase(t, ",\"breath\":" + std::to_string(b), 90, o);
        finish(dir + "/breath-range.wav", o);
    }
    {   Out o;
        static const char* S[5] = { "the cat sat on the warm mat", "please bring me a cup of hot tea", "put the keys on the kitchen table",
                                    "the baby is sleeping in her bed", "can you open the window please" };
        for (const char* sty : { ",\"style\":8", ",\"style\":9" }) for (const char* line : S) speakInto(st, line, SE_SUNG, sty, o);
        finish(dir + "/speak-sentences.wav", o);
    }
    return 0;
}

// the speech yardstick (docs/VOICE.md 6): each line of a file spoken flat and dry, a bass at A2 and an alto at A3, a
// word a note, each line its own file (sNN-bass.wav, sNN-alto.wav) for a recogniser
int sentences(const std::string& dir, const std::string& file, int engine) {
    Studio st;
    const std::string tj = readFile("ui/tables.json"), tw = readFile("ui/tables.wav");
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    gSend = 0;
    std::ifstream f(file);
    std::string line;
    int k = 0;
    const std::string more = getenv("SPEAK_OP") ? getenv("SPEAK_OP") : "";
    while (std::getline(f, line)) {
        if (line.empty()) continue;
        ++k;
        int words = 1; for (char ch : line) words += ch == ' ';
        // (ALL4=1: the tenor at D3 and the soprano at A4 too, more words for a decision; the yardstick is bass and alto)
        for (int t : getenv("ALL4") ? std::vector<int> { 0, 2, 1, 3 } : std::vector<int> { 0, 2 }) {
            Out o;
            const int key = t == 0 ? 45 : t == 2 ? 57 : t == 1 ? 50 : 69;
            std::vector<Note> ns;
            // (NATURAL=1: each word a note as long as the rules say it is, phone by phone, on a 62.5 ms grid at 240 BPM,
            // with the PRINT=1 the phones printed)
            const bool natural = getenv("NATURAL") != nullptr;
            std::istringstream ws(line);
            std::string w;
            int at = 0;
            // (a note sings a syllable: a word of two takes two notes. One note a word, as pass four had it, moved every
            // word after a "water" a note late and left the line's last words unsung. OLD=1: as it was)
            for (int i = 0; i < words && ws >> w; ++i) {
                const Pron pr = pronounce(w, LANG_EN);
                std::vector<TypedSyl> sy = splitLyric(w, LANG_EN); // (the syllables as the LYRIC pop-up splits them, a note each)
                if (sy.empty() || getenv("OLD")) sy = { TypedSyl { w } };
                const int syl = int(sy.size());
                int len = 2;
                if (natural) {
                    float ms = 0;
                    for (const Ph& p : pr.ph) ms += phoneMs(p.ph, p.stress);
                    len = std::max(2, int(std::lround(ms * (getenv("NATK") ? atof(getenv("NATK")) : 1.0) / syl / 62.5)));
                    if (getenv("PRINT") && t == 0) std::fprintf(stderr, "%s [%s] %.0f ms\n", w.c_str(), arpabet(pr.ph).c_str(), ms);
                }
                for (int y = 0; y < syl; ++y) { ns.push_back({ at, key, len, 90, getenv("OLD") ? std::string() : sy[size_t(y)].w }); at += len; }
            }
            const int bpm = natural ? 240 : getenv("BPM") ? std::atoi(getenv("BPM")) : 110;
            // (the pattern longer than the render, so it does not come round again: at 240 BPM 8 steps were 0.5 s, and
            // the sentence was said twice)
            render(st, songOf({ { voiceOp(engine, t, more), line, 1, ns, ",\"speech\":{\"vib\":0,\"glide\":0}" } }, bpm, at + bpm / 10), at * 60.0 / bpm / 4 + 1.0, o);
            char nm[64]; std::snprintf(nm, sizeof nm, "/s%02d-%s.wav", k, t == 0 ? "bass" : t == 2 ? "alto" : t == 1 ? "tenor" : "soprano");
            writeWav2(dir + nm, o.L, o.R);
        }
    }
    return 0;
}

// held notes for measuring (docs/VOICE.md 6.1): each type's 2 s "ah" at its middle note, with the op's fields (more,
// ",\"breath\":50"), the velocity and the speech settings (spk, ",\"speech\":{\"vib\":20}"), one file a type
int held(const std::string& dir, const std::string& more, int vel, const std::string& spk) {
    Studio st;
    const std::string tj = readFile("ui/tables.json"), tw = readFile("ui/tables.wav");
    st.loadTables(tj, reinterpret_cast<const uint8_t*>(tw.data()), tw.size());
    st.prepare(SR, BLOCK);
    gSend = 0;
    static const int KEY[4] = { 48, 55, 62, 69 };
    for (int t = 0; t < 4; ++t) {
        Out o;
        render(st, songOf({ { voiceOp(SE_SUNG, t, more), "ah", 1, { { 0, KEY[t], 16, vel } }, spk } }, 120, 24), 2.6, o);
        writeWav2(dir + "/held" + std::to_string(t) + ".wav", o.L, o.R);
    }
    return 0;
}

int main(int argc, char** argv) {
    if (argc >= 3 && std::string(argv[1]) == "held") return held(argv[2], argc > 3 ? argv[3] : "", argc > 4 ? std::atoi(argv[4]) : 90, argc > 5 ? argv[5] : "");
    if (argc >= 4 && std::string(argv[1]) == "sentences") return sentences(argv[2], argv[3], argc > 4 ? std::atoi(argv[4]) : SE_SUNG);
    if (argc >= 4 && std::string(argv[1]) == "speak") return speak(argv[2], argv[3], argc > 4 ? std::atoi(argv[4]) : SE_SUNG, argc > 5 ? argv[5] : "", argc > 6 ? argv[6] : "speak.wav");
    if (argc >= 3 && std::string(argv[1]) == "listen") return listen(argv[2]);
    if (argc >= 3 && std::string(argv[1]) == "renders") return renders(argv[2], argc > 3 ? argv[3] : "ui");
    if (argc >= 2 && std::string(argv[1]) == "pron") { // (each word on stdin: its phonemes, for the confusion table)
        std::string w;
        while (std::cin >> w) std::printf("%s %s\n", w.c_str(), arpabet(pronounce(w, LANG_EN).ph).c_str());
        return 0;
    }
    if (argc >= 2 && std::string(argv[1]) == "cpu") return cpu();
    if (argc >= 3 && std::string(argv[1]) == "words") return words(argv[2], argc > 3 ? std::atoi(argv[3]) : SE_SUNG);
    if (argc >= 2 && std::string(argv[1]) == "level") return level(argc > 2 ? argv[2] : "ui");
    std::fprintf(stderr, "s88voicesung renders <dir> [ui] | cpu\n");
    return 2;
}
