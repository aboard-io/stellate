// The app without its window (src/app/App.h): it plays, keeps to the clock, answers the page, and has the same work when it
// is opened again. s88app UI_DIR
#include "../src/app/App.h"
#include "../src/app/Input.h"
#include "Files.h"
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <fstream>
#include <iterator>

using namespace s88;
namespace fs = std::filesystem;
static int bad = 0;
static void check(bool ok, const char* what) { if (!ok) { ++bad; std::printf("FAIL %s\n", what); } }
static Json args(std::initializer_list<Json> l) { Json a = Json::array(); for (const auto& x : l) a.push(x); return a; }

int main(int argc, char** argv) {
    const fs::path ui = argc > 1 ? argv[1] : "ui", tmp = fs::temp_directory_path() / ("s88app-" + std::to_string(std::hash<std::string>()(argv[0])));
    fs::remove_all(tmp);
    const auto read = [&](const std::string& p, app::Bytes& out) {
        std::ifstream f(ui / p, std::ios::binary);
        if (!f) return false;
        out.assign(std::istreambuf_iterator<char>(f), {});
        return true;
    };
    const std::string work = (tmp / "work").string();
    const auto open = [&] { auto a = std::make_unique<app::App>(read, (tmp / "home").string()); a->prepare(48000, 256); return a; };
    bool handled = false;
    std::vector<float> L(1000), R(1000);
    const auto peak = [&](app::App& a, int blocks, double& t) {
        float most = 0;
        for (int i = 0; i < blocks; ++i, t += 1000 / 48000.0) {
            a.render(nullptr, nullptr, L.data(), R.data(), 1000, t, t + 0.02);
            for (const float x : L) most = std::max(most, std::abs(x));
        }
        return most;
    };
    std::string song, kept;
    {
        auto a = open();
        double t = 100;
        check(!a->restore(work), "nothing is kept yet");
        check(peak(*a, 4, t) < 1e-4f, "it is silent before PLAY");
        a->call("play", args({}), handled);
        check(handled, "the page's calls reach the engine");
        check(peak(*a, 100, t) > 0.01f, "it plays, in blocks larger than it was prepared for");
        const Json st = Json::parse(a->tick());
        check(st.isObject() && st.size() > 5, "the status is JSON");
        a->call("stop", args({}), handled);
        peak(*a, 300, t);

        const Json s = a->call("settings", args({}), handled);
        check(s["plugin"].num() == 1 && s["wrapper"].str() == "Standalone", "the page is told it is in an app");
        a->call("exportFile", args({ "X", "" }), handled);
        check(!handled, "a dialog is the shell's");
        std::vector<uint8_t> bytes;
        const Json got = a->call("getSong", args({}), handled);
        check(decodeBase64(got.str(), bytes), "the song comes in base64");
        Json doc = Json::parse(std::string(bytes.begin(), bytes.end()));
        check(doc["tracks"].isArray(), "and is the song");

        // files
        check(a->call("saveSong", args({ "a/b: \xC3\xA9t\xC3\xA9", app::base64(bytes.data(), 7) }), handled).num() == 1, "a song is saved");
        check(a->call("listSongs", args({}), handled)[0]["name"].str() == "ab \xC3\xA9t\xC3\xA9", "its name can be a file's");
        check(a->call("loadSong", args({ "none" }), handled).isNull(), "null: there is no such song");
        check(a->call("createSong", args({ "ab \xC3\xA9t\xC3\xA9", "AAAA" }), handled).num() == 0, "a new song never replaces another");
        a->call("savePreset", args({ "patch", "P", "{\"x\":[1,2]}" }), handled);
        check(a->call("listPresets", args({ "patch" }), handled)[0]["json"]["x"][1].integer(0) == 2, "a preset comes back as it was");
        check(a->call("deletePreset", args({ "patch", "P" }), handled).num() == 1 && a->call("listPresets", args({ "patch" }), handled).size() == 0, "and can go");

        // the work: a sample, a take in the song, a tempo, a setting
        std::vector<float> x(48000 * 3);
        for (size_t i = 0; i < x.size(); ++i) x[i] = 0.5f * float(std::sin(double(i) * 0.05));
        check(a->importSample(x, 1, 48000, "HUM") >= 0, "a sample goes in");
        const int take = a->importTake(x, 1, 44100, "TAKE ONE");
        check(take > 0, "a take goes in");
        // one side only, and in 16 bits: each is half the memory, and stays so
        std::vector<float> both(8000);
        for (size_t i = 0; i < both.size(); ++i) both[i] = float(int(i / 2) % 100) / 128.f;
        Json small = Json::array();
        for (const char* how : { "mono", "pack" }) {
            Json m = Json::object(), c = Json::object();
            m.set("name", how); m.set("rate", 44100); m.set(how, 1);
            c.set("media", a->call("audioPut", args({ 0, m, app::base64(reinterpret_cast<const uint8_t*>(both.data()), both.size() * 4) }), handled)); c.set("at", 0); c.set("len", 1);
            small.push(std::move(c));
        }
        doc.set("bpm", 97);
        Json clip = Json::object(), clips = Json::array(), tr = Json::object();
        clip.set("media", take); clip.set("at", 0); clip.set("len", 16);
        clips.push(std::move(clip)); for (const Json& c : small.items()) clips.push(c); tr.set("mode", 4); tr.set("clips", std::move(clips));
        doc.find("tracks")->push(std::move(tr));
        a->call("setSong", args({ doc.dump() }), handled);
        a->call("settings", args({ [] { Json o = Json::object(); o.set("selected", 2); return o; }() }), handled);
        check(a->changed(), "there is something to keep");
        check(a->save(work), "it is kept");
        check(!a->changed(), "and then there is nothing new");
        const auto files = [&] { size_t n = 0; for (const auto& f : fs::directory_iterator(work)) n += f.path().extension() != ".json"; return n; };
        check(files() == 4, "a file for the sample and one for each take");
        const auto when = fs::last_write_time(fs::path(work) / "2.take");
        a->save(work);
        check(files() == 4 && fs::last_write_time(fs::path(work) / "2.take") == when, "a sound that has not changed is not written again");
        song = a->call("getSong", args({}), handled).str();
        kept = a->call("audioList", args({}), handled).dump();

        // MIDI: what the tracks play has the time that it is heard
        a->call("midiOut", args({ [] { Json o = Json::object(); o.set("clock", 1); return o; }() }), handled);
        a->call("play", args({}), handled);
        const double from = t;
        for (app::Timed n; a->notes.pop(n);) {}
        peak(*a, 48, t);
        int ticks = 0; double first = 0, last = 0;
        for (app::Timed n; a->notes.pop(n);) if (n.b[0] == 0xF8) { if (!ticks++) first = n.at; last = n.at; }
        check(ticks > 20, "the MIDI clock goes out");
        check(first >= from + 0.02 - 1e-6 && last <= t + 0.03, "in the time of the sound");
        if (ticks > 2) check(std::abs((last - first) / (ticks - 1) - 60.0 / 97 / 24) < 0.0006, "and at the song's tempo");
    }
    {
        auto a = open();
        check(a->restore(work), "the work is there the next day");
        check(a->call("getSong", args({}), handled).str() == song, "the same song");
        check(a->call("settings", args({}), handled)["selected"].integer(0) == 2, "the same track");
        const Json takes = a->call("audioList", args({}), handled);
        check(takes.size() == 3 && takes[0]["name"].str() == "TAKE ONE" && takes[0]["frames"].num() == 48000 * 3, "the same take");
        check(takes.dump() == kept, "and each as large as it was");
        check(a->save(work) && fs::exists(fs::path(work) / "2.take"), "kept again, it uses the files it has");
        double t = 5;
        app::Timed k; // (a key on the selected track)
        k.at = t; k.n = 3; k.b[0] = 0x90; k.b[1] = 60; k.b[2] = 110;
        a->keys.push(k);
        check(peak(*a, 30, t) > 1e-4f, "a key played is heard");
    }
    {
        std::ofstream(fs::path(work) / "work.json") << "{ not JSON";
        auto a = open();
        check(!a->restore(work) && fs::exists(work + " unread 1") && !fs::exists(work), "work that cannot be read is put aside, not lost");
        check(a->save(work), "and new work is kept");
    }
    for (const double away : { 1.0003, 0.9997 }) { // a microphone at 44,100 whose clock is not the speakers'
        app::Input in;
        in.begin(44100 * away, 512);
        std::vector<float> x(512), a(480), b(480);
        double phase = 0, due = 0, last = 0, peak = 0;
        int gaps = 0, silent = 0;
        float was = 0;
        const double hz = 440;
        for (int k = 0; k < 6000; ++k) { // a minute
            for (due += 441 * away; due >= 512; due -= 512) {
                for (auto& v : x) { v = float(0.5 * std::sin(phase)); phase += 2 * 3.14159265358979 * hz / (44100 * away); }
                in.write(x.data(), x.data(), 512);
            }
            if (!in.read(a.data(), b.data(), 480, 48000)) { ++silent; continue; }
            for (const float v : a) {
                if (std::abs(v - was) > 0.5 * 2 * 3.1416 * hz / 48000 * 1.3) ++gaps;
                was = v;
                peak = std::max(peak, double(std::abs(v)));
            }
            last = a[0] - b[0];
        }
        check(gaps <= 1 && silent < 6, "a microphone with its own clock is heard without a gap"); // (one: where it begins)
        check(peak > 0.49 && peak < 0.51 && last == 0, "as loud as it is, and the same in both ears");
    }
    fs::remove_all(tmp);
    std::printf(bad ? "%d failed\n" : "s88app: all passed\n", bad);
    return bad != 0;
}
