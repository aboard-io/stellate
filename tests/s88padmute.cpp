// Pad mute and solo on a DRUMS track (docs/STELLATE88.md, PAD MUTE): a pad muted live (track.padMute), soloed
// (track.padSolo: only those pads), dropped by a scene (scene.padMute, a mask a track) or by a lane (PAD n MUTE).
// Checks: a live mute and a solo leave the other pads note for note; a live mute is heard at once (a ringing pad is
// cut); a scene's mask drops the pad in its sections only, on every loop, in the song and looping the scene, the same
// on every render; a lane mutes from its step, a -1 holds; a muted closed hat chokes nothing (it never triggers: the
// open hat rings as if the closed hat were not written); SMART MIX hears the song without the muted pads; a song
// without pad mutes plays sample for sample as before (the keys at 0, or not there).
#include "../src/stellate88/Studio.h"
#include "../src/stellate88/Dests.h"
#include "../src/stellate88/SmartMix.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <tuple>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}
Json parsed(const std::string& s) { bool ok = false; Json j = Json::parse(s, &ok); if (!ok) std::printf("bad json: %.200s\n", s.c_str()); return j; }
constexpr double SR = 48000;
constexpr int BLOCK = 256;

struct Rig {
    Studio studio;
    std::vector<float> L = std::vector<float>(BLOCK), R = std::vector<float>(BLOCK);
    Rig() { studio.prepare(SR, BLOCK); }
    Engine& e() { return studio.engine(); }
    void run(int blocks) { for (int b = 0; b < blocks; ++b) { e().process(L.data(), R.data(), nullptr, BLOCK); studio.idle(); } }
};

// a pad: one DRUM operator of a model (Model.h DrumModel), a decay, a choke group
std::string pad(const char* name, int model, int decay, int choke) {
    return std::string("{\"name\":\"") + name + "\",\"algo\":11,\"filter\":0,\"level\":90,\"note\":60,\"choke\":" + std::to_string(choke) +
           ",\"ops\":[{\"type\":\"DRUM\",\"wave\":" + std::to_string(model) + ",\"level\":100,\"env\":{\"a\":0,\"d\":" + std::to_string(decay) + ",\"s\":0,\"r\":" + std::to_string(decay) + "}}]}";
}
const std::string kit = "[" + pad("KICK", DR_CLUB_KICK, 400, 0) + "," + pad("SNARE", DR_CLUB_SNARE, 300, 0) + "," + pad("CLAP", DR_CLAP, 300, 0) + "," +
                        pad("CLOSED", DR_CLOSEDHAT, 80, 1) + "," + pad("OPEN", DR_OPENHAT, 900, 1) + "," + pad("TOM", DR_TOM, 300, 0) + "," +
                        pad("RIM", DR_RIM, 100, 0) + "," + pad("RIDE", DR_CYMBAL, 900, 0) + "]";
std::string hit(int s, int n, int v = 100) { return "{\"s\":" + std::to_string(s) + ",\"n\":" + std::to_string(n) + ",\"l\":1,\"v\":" + std::to_string(v) + "}"; }
// the beat: kick on the quarters, snare on 4 and 12, closed hats on the eighths, an open hat on 2 (choked by the closed
// hat on 4), a ride on 14
std::string beat(bool closedHats = true) {
    std::string n;
    auto add = [&](const std::string& h) { n += (n.empty() ? "" : ",") + h; };
    for (int s : { 0, 4, 8, 12 }) add(hit(s, 0));
    for (int s : { 4, 12 }) add(hit(s, 1));
    if (closedHats) for (int s = 0; s < 16; s += 2) if (s != 2) add(hit(s, 3, 90));
    add(hit(2, 4, 100));
    add(hit(14, 7, 80));
    return n;
}
std::string pattern(const std::string& notes, const std::string& extra = "") { return "{\"name\":\"A\",\"len\":16,\"notes\":[" + notes + "]" + extra + "}"; }
// a song of one DRUMS track; trackExtra: its keys (",\"padMute\":1"); scenes and sections as given
std::string song(const std::string& pat, const std::string& trackExtra = "", const std::string& scenes = "[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0]}]",
                 const std::string& sections = "[{\"scene\":\"s1\",\"bars\":4}]") {
    return "{\"v\":3,\"name\":\"T\",\"bpm\":120,\"swing\":50,\"key\":0,\"scale\":\"MINOR\",\"master\":80,\"tracks\":[{\"name\":\"DR\",\"mode\":3,\"level\":100,\"pan\":0,\"human\":0,\"kit\":" + kit +
           trackExtra + ",\"patterns\":[" + pat + "]}],\"scenes\":" + scenes + ",\"sections\":" + sections + ",\"fx\":[{\"type\":\"OFF\"},{\"type\":\"OFF\"},{\"type\":\"OFF\"}]}";
}

using Hit = std::tuple<long, int>; // (step, pad)
// the hits the engine plays over `bars` bars: looping the scene (mode 0) or the song (mode 1)
std::vector<Hit> playback(Rig& rig, const std::string& s, int bars, int mode, int launch = -1) {
    rig.studio.setSong(s);
    rig.studio.setTransport(mode, 0, 0, 100);
    rig.studio.command({ Command::Stop });
    rig.studio.command({ Command::AllOff });
    rig.run(2);
    if (launch >= 0) { Command c; c.type = Command::LaunchScene; c.a = launch; for (auto& p : c.pats) p = -1; c.pats[0] = 0; rig.studio.command(c); rig.run(1); }
    std::vector<NoteLogEntry> log;
    log.reserve(8192);
    rig.e().noteLog = &log;
    rig.studio.command({ Command::Play });
    rig.run(int(bars * 2 * SR / BLOCK) + 4);
    rig.e().noteLog = nullptr;
    rig.studio.command({ Command::Stop });
    rig.run(2);
    std::vector<Hit> out;
    for (const auto& x : log) if (x.t == 0 && x.pos16 >= 0 && x.pos16 < bars * 16 - 0.005) out.emplace_back(std::lround(x.pos16), x.n);
    std::sort(out.begin(), out.end());
    return out;
}
std::vector<Hit> without(std::vector<Hit> a, int padMask, long from = 0, long to = 1L << 30) {
    a.erase(std::remove_if(a.begin(), a.end(), [&](const Hit& h) { return (padMask >> std::get<1>(h)) & 1 && std::get<0>(h) >= from && std::get<0>(h) < to; }), a.end());
    return a;
}
int count(const std::vector<Hit>& a, int p, long from = 0, long to = 1L << 30) {
    int n = 0;
    for (const auto& h : a) n += std::get<1>(h) == p && std::get<0>(h) >= from && std::get<0>(h) < to ? 1 : 0;
    return n;
}
// the audio of a song from the start (looping the scene, or the song), both channels, on a machine of its own (the
// voices' noise and drift go on from one song to the next on the same one)
std::vector<float> audio(Rig&, const std::string& s, int blocks, int mode = 0) {
    Rig rig;
    rig.studio.setSong(s);
    rig.studio.setTransport(mode, 0, 0, 100);
    rig.studio.command({ Command::Stop });
    rig.studio.command({ Command::AllOff });
    rig.run(64);
    rig.studio.command({ Command::Play });
    std::vector<float> out;
    for (int b = 0; b < blocks; ++b) {
        rig.e().process(rig.L.data(), rig.R.data(), nullptr, BLOCK);
        rig.studio.idle();
        out.insert(out.end(), rig.L.begin(), rig.L.end());
        out.insert(out.end(), rig.R.begin(), rig.R.end());
    }
    rig.studio.command({ Command::Stop });
    rig.run(4);
    return out;
}
double peak(const std::vector<float>& a, size_t from, size_t to) {
    double m = 0;
    for (size_t i = from; i < to && i < a.size(); ++i) m = std::max(m, double(std::fabs(a[i])));
    return m;
}
} // namespace

int main() {
    Rig rig;
    const int K = 1 << 0, SN = 1 << 1, CH = 1 << 3, OH = 1 << 4;
    const auto base = playback(rig, song(pattern(beat())), 4, 0);
    check(count(base, 0) == 16 && count(base, 1) == 8 && count(base, 4) == 4, "the beat plays: 16 kicks, 8 snares, 4 open hats in 4 bars");

    // ---------------------------------------------------------------- a song without pad mutes: as before, sample for sample
    {
        const auto a = audio(rig, song(pattern(beat())), 400), b = audio(rig, song(pattern(beat()), ",\"padMute\":0,\"padSolo\":0",
                               "[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0],\"padMute\":[0]}]"), 400);
        check(a == b, "the keys at 0 (padMute, padSolo, a scene's padMute) play sample for sample as a song without them");
    }
    // ---------------------------------------------------------------- live: a mute, a solo
    {
        const auto m = playback(rig, song(pattern(beat()), ",\"padMute\":1"), 4, 0);
        check(m == without(base, K), "a live mute: no kick; every other pad note for note");
        const auto m2 = playback(rig, song(pattern(beat()), ",\"padMute\":" + std::to_string(K | SN)), 4, 1);
        check(m2 == without(base, K | SN), "two pads muted, in the song too");
        const auto s1 = playback(rig, song(pattern(beat()), ",\"padSolo\":2"), 4, 0);
        check(s1 == without(base, 255 & ~SN), "a solo: only the snare");
        const auto s2 = playback(rig, song(pattern(beat()), ",\"padSolo\":3,\"padMute\":1"), 4, 0);
        check(s2 == without(base, 255 & ~SN), "a solo of kick and snare with the kick muted: the snare alone");
        // live notes (the screen's pads, MIDI) obey it too
        rig.studio.setSong(song(pattern(""), ",\"padMute\":1"));
        rig.run(4);
        std::vector<NoteLogEntry> log;
        log.reserve(16);
        rig.e().noteLog = &log;
        Command on; on.type = Command::LiveNoteOn; on.a = 0; on.b = 36; on.c = 100; // (the screen's pad k: 36 + k)
        rig.studio.command(on); rig.run(2);
        on.b = 37; rig.studio.command(on); rig.run(2);
        rig.e().noteLog = nullptr;
        check(log.size() == 1 && log[0].n == 1, "a pad played live: the muted kick is silent, the snare plays");
    }
    // ---------------------------------------------------------------- the screen's pads, a keyboard's notes, recording: one mapping
    {
        // each pad tapped live as the screen sends it (36 + pad, a keyboard's C1 up, as MIDI maps it), recording: the
        // pad's own voice sounds, and the hit is written as that pad
        rig.studio.setSong(song(pattern("")));
        rig.studio.setTransport(0, 1, 0, 100);
        rig.studio.command({ Command::Stop });
        rig.studio.command({ Command::AllOff });
        rig.run(4);
        rig.studio.command({ Command::Play });
        for (int b = 0; b < 2; ++b) rig.e().process(rig.L.data(), rig.R.data(), nullptr, BLOCK);
        bool sound = true, rec = true;
        std::string got;
        for (int k = 0; k < 8; ++k) {
            std::vector<NoteLogEntry> log;
            log.reserve(16);
            rig.e().noteLog = &log;
            const Status was = rig.e().status();
            Command on; on.type = Command::LiveNoteOn; on.a = 0; on.b = 36 + k; on.c = 110;
            rig.studio.command(on);
            for (int b = 0; b < 3; ++b) rig.e().process(rig.L.data(), rig.R.data(), nullptr, BLOCK);
            rig.e().noteLog = nullptr;
            const Status st = rig.e().status();
            int loud = 0;
            for (int v = 1; v < numVoices; ++v) if (st.activity[0][v] - was.activity[0][v] > st.activity[0][loud] - was.activity[0][loud]) loud = v; // (the voice that rose)
            Command off; off.type = Command::LiveNoteOff; off.a = 0; off.b = 36 + k;
            rig.studio.command(off);
            for (int b = 0; b < 40; ++b) rig.e().process(rig.L.data(), rig.R.data(), nullptr, BLOCK); // (a few steps: its length recorded)
            RecordEvent e;
            int recOn = -1, recOff = -1;
            while (rig.e().popRecord(e)) (e.on ? recOn : recOff) = e.n;
            sound = sound && log.size() == 1 && log[0].n == k && loud == k;
            rec = rec && recOn == k && recOff == k;
            got += " " + std::to_string(k) + "->" + (log.empty() ? std::string("-") : std::to_string(log[0].n)) + "/v" + std::to_string(loud) + "/r" + std::to_string(recOn);
        }
        rig.studio.command({ Command::Stop });
        rig.studio.setTransport(0, 0, 0, 100);
        rig.run(4);
        std::printf("     pads tapped (pad -> played/voice/recorded):%s\n", got.c_str());
        check(sound, "each pad tapped live (36 + pad) sounds its own pad's voice");
        check(rec, "and is recorded as that pad");
        // a keyboard's MIDI note plays the same pad (C1 = 36 the first, the next octave round again)
        std::vector<NoteLogEntry> log;
        log.reserve(16);
        rig.e().noteLog = &log;
        for (int n : { 36, 38, 43, 44, 48 }) {
            MidiEvent m; m.status = 0x90; m.d1 = uint8_t(n); m.d2 = 100; m.offset = 0; // (channel 1: the track on it)
            rig.e().process(rig.L.data(), rig.R.data(), nullptr, BLOCK, &m, 1);
        }
        rig.e().noteLog = nullptr;
        std::vector<int> pads;
        for (const auto& x : log) pads.push_back(x.n);
        check(pads == std::vector<int>({ 0, 2, 7, 0, 4 }), "a MIDI keyboard's 36, 38, 43, 44, 48: pads 1, 3, 8, 1, 5 (the same mapping)");
    }
    // ---------------------------------------------------------------- live: heard at once (a ringing pad is cut)
    {
        const std::string one = pattern(hit(0, 7, 120)); // the ride, ringing 900 ms
        auto ring = [&](bool mute) {
            rig.studio.setSong(song(one));
            rig.studio.setTransport(0, 0, 0, 100);
            rig.studio.command({ Command::Stop });
            rig.studio.command({ Command::AllOff });
            rig.run(64);
            rig.studio.command({ Command::Play });
            rig.run(int(0.1 * SR / BLOCK));
            if (mute) rig.studio.setSong(song(one, ",\"padMute\":128"));
            std::vector<float> out;
            for (int b = 0; b < int(0.12 * SR / BLOCK); ++b) { rig.run(1); out.insert(out.end(), rig.L.begin(), rig.L.end()); }
            rig.studio.command({ Command::Stop });
            rig.run(4);
            return peak(out, out.size() - size_t(0.02 * SR), out.size());
        };
        const double on = ring(false), off = ring(true);
        std::printf("     the ride 100 ms after a mute: %.5f, unmuted %.5f\n", off, on);
        check(on > 0.01 && off < on * 0.01, "a pad muted while it rings is cut at once, as a choke cuts it");
    }
    // ---------------------------------------------------------------- a scene's mask: over loops, in the song and looping
    {
        const std::string scenes = "[{\"id\":\"s1\",\"name\":\"VERSE\",\"pats\":[0]},{\"id\":\"s2\",\"name\":\"BREAK\",\"pats\":[0],\"padMute\":[1]},"
                                   "{\"id\":\"s3\",\"name\":\"INTRO\",\"pats\":[0],\"padMute\":[" + std::to_string(255 & ~(CH | OH)) + "]}]";
        const std::string secs = "[{\"scene\":\"s3\",\"bars\":1},{\"scene\":\"s1\",\"bars\":2},{\"scene\":\"s2\",\"bars\":2},{\"scene\":\"s1\",\"bars\":1}]";
        const std::string s = song(pattern(beat()), "", scenes, secs);
        const auto b12 = playback(rig, song(pattern(beat()), "", scenes, "[{\"scene\":\"s1\",\"bars\":12}]"), 12, 1);
        const auto p = playback(rig, s, 12, 1); // twice round the 6 bars
        auto want = without(b12, 255 & ~(CH | OH), 0, 16);
        want = without(want, K, 48, 80);
        want = without(want, 255 & ~(CH | OH), 96, 112);
        want = without(want, K, 144, 176);
        check(p == want, "the song: hats only in the INTRO, no kick in the BREAK, on both times round; the rest note for note");
        check(count(p, 0, 48, 80) == 0 && count(p, 0, 16, 48) == 8 && count(p, 1, 48, 80) == 4, "the BREAK has its snares and no kicks; the VERSE its kicks");
        const auto a1 = audio(rig, s, 800, 1), a2 = audio(rig, s, 800, 1);
        check(a1 == a2, "the song with scene masks renders the same, sample for sample, every time");
        // looping a scene: the BREAK launched loops without its kick, bar after bar
        const auto l = playback(rig, s, 6, 0, 1);
        check(l == without(playback(rig, s, 6, 0, 0), K), "looping the BREAK: no kick on any loop (VERSE launched: every kick)");
        // a section with no mask on a track: the pads play (a mask of another track only)
        const std::string other = "[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0],\"padMute\":[0,255]}]";
        check(playback(rig, song(pattern(beat()), "", other), 4, 1) == base, "a scene's mask of another track leaves this one be");
    }
    // ---------------------------------------------------------------- a lane: PAD 1 MUTE from step 8; a -1 holds
    {
        std::string vals;
        for (int k = 0; k < 16; ++k) vals += std::string(k ? "," : "") + (k < 8 ? "0" : "127");
        const auto p = playback(rig, song(pattern(beat(), ",\"lanes\":[{\"dst\":\"PAD 1 MUTE\",\"vals\":[" + vals + "],\"play\":\"LOOP\",\"on\":1}]")), 4, 0);
        std::vector<Hit> want;
        for (const auto& h : base) if (!(std::get<1>(h) == 0 && std::get<0>(h) % 16 >= 8)) want.push_back(h);
        check(p == want, "a PAD 1 MUTE lane: the kick on steps 0 and 4 of every loop, never on 8 and 12; the rest note for note");
        std::string hold = "127";
        for (int k = 1; k < 16; ++k) hold += k == 6 ? ",0" : ",-1";
        const auto q = playback(rig, song(pattern(beat(), ",\"lanes\":[{\"dst\":\"PAD 5 MUTE\",\"vals\":[" + hold + "],\"play\":\"LOOP\",\"on\":1}]")), 4, 0);
        check(count(q, 4) == 0 && q == without(base, OH), "a lane's -1 holds its value: the open hat (step 2) stays muted from step 0 (unmuted at 6)");
        std::string open = "0";
        for (int k = 1; k < 16; ++k) open += k == 1 ? ",127" : k == 3 ? ",0" : ",-1";
        const auto r = playback(rig, song(pattern(beat(), ",\"lanes\":[{\"dst\":\"PAD 5 MUTE\",\"vals\":[" + open + "],\"play\":\"LOOP\",\"on\":1}]")), 4, 0);
        check(count(r, 4) == 0 && count(r, 0) == 16, "muted on step 1 and back on 3: the open hat on step 2 is silent, the kick plays");
        check(padMuteDest(0) > 0 && dests()[size_t(padMuteDest(7))].id == "PAD 8 MUTE" && dests()[size_t(padMuteDest(0))].scope == DS_TRACK, "PAD 1 MUTE .. PAD 8 MUTE are track destinations");
    }
    // ---------------------------------------------------------------- the choke: a muted closed hat chokes nothing
    {
        // the open hat on 2 rings until the closed hat on 4 cuts it. Muted, the closed hat never triggers: the open hat rings
        // on, sample for sample as a pattern with no closed hats at all (while the open hat still chokes as ever)
        const auto muted = audio(rig, song(pattern(beat()), ",\"padMute\":" + std::to_string(CH)), 300);
        const auto none = audio(rig, song(pattern(beat(false))), 300);
        const auto choked = audio(rig, song(pattern(beat())), 300);
        check(muted == none, "a muted closed hat does not choke the open hat: as if it were not written");
        check(muted != choked, "(and unmuted, it does)");
        const std::string scenes = "[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0],\"padMute\":[" + std::to_string(CH) + "]}]";
        check(audio(rig, song(pattern(beat()), "", scenes), 300, 1) == audio(rig, song(pattern(beat(false))), 300, 1), "a closed hat a scene drops chokes nothing either");
    }
    // ---------------------------------------------------------------- SMART MIX hears the mutes
    {
        std::string noKick;
        for (int s = 0; s < 16; s += 2) if (s != 2) noKick += (noKick.empty() ? "" : ",") + hit(s, 3, 90);
        for (int s : { 4, 12 }) noKick += "," + hit(s, 1);
        noKick += "," + hit(2, 4, 100) + "," + hit(14, 7, 80);
        const Song full = songFromJson(parsed(song(pattern(beat())))), live = songFromJson(parsed(song(pattern(beat()), ",\"padMute\":1")));
        const Song scene = songFromJson(parsed(song(pattern(beat()), "", "[{\"id\":\"s1\",\"name\":\"A\",\"pats\":[0],\"padMute\":[1]}]")));
        const Song gone = songFromJson(parsed(song(pattern(noKick))));
        const auto ef = smart::analyze(full), el = smart::analyze(live), es = smart::analyze(scene), eg = smart::analyze(gone);
        std::printf("     SMART MIX: the kit's hits a beat %.2f, kick muted %.2f, by the scene %.2f, without kicks %.2f\n", ef.tracks[0].poly, el.tracks[0].poly, es.tracks[0].poly, eg.tracks[0].poly);
        check(el.tracks[0].poly < ef.tracks[0].poly - 0.1 && el.tracks[0].ruleDb < ef.tracks[0].ruleDb, "SMART MIX: the kit with its kick muted plays fewer hits, quieter by rule");
        check(std::fabs(el.tracks[0].ruleDb - eg.tracks[0].ruleDb) < 1e-6 && std::fabs(es.tracks[0].ruleDb - eg.tracks[0].ruleDb) < 1e-6, "SMART MIX: muted live or by the scene, as the kit with no kicks written");
        std::string vals;
        for (int k = 0; k < 16; ++k) vals += std::string(k ? "," : "") + "127";
        const Song lane = songFromJson(parsed(song(pattern(beat(), ",\"lanes\":[{\"dst\":\"PAD 1 MUTE\",\"vals\":[" + vals + "],\"play\":\"LOOP\",\"on\":1}]"))));
        check(std::fabs(smart::analyze(lane).tracks[0].ruleDb - eg.tracks[0].ruleDb) < 1e-6, "SMART MIX: and by a lane");
    }

    std::printf("\n%s (%d failures)\n", failures ? "FAILED" : "all passed", failures);
    return failures ? 1 : 0;
}
