// The host's parameters, every one of them, built twice: with the app's 32 tracks, whose places, ids and ranges every saved
// project and every line of automation depends on, and with the one track of our own plug-ins (plugins/plugins.cmake), where
// none may lie outside the song.
#include "../src/stellate88/Studio.h"
#include <cmath>
#include <cstdio>
#include <memory>
#include <set>
#include <string>
#include <vector>

using namespace s88;

namespace {
int failures = 0;
void check(bool ok, const std::string& what) {
    std::printf("%s %s\n", ok ? "ok  " : "FAIL", what.c_str());
    if (!ok) ++failures;
}

// (what an index is: no index may ever be another's, whatever is added)
uint64_t table() {
    uint64_t h = 1469598103934665603ull;
    for (int i = 0; i < numPerformTargets; ++i) {
        char id[32], name[32], all[160];
        const ParamInfo p = paramInfo(i, id, name);
        const int n = std::snprintf(all, sizeof all, "%d %s %s %g %g %g %g|", i, p.id, p.name, double(p.min), double(p.max), double(p.def), double(paramFromJson(Json::object(), i)));
        for (int k = 0; k < n; ++k) h = (h ^ uint8_t(all[k])) * 1099511628211ull;
    }
    return h;
}
} // namespace

int main() {
    std::setvbuf(stdout, nullptr, _IONBF, 0); // (one that dies has said how far it came)
    const std::string at = std::to_string(numTracks) + (numTracks == 1 ? " track: " : " tracks: ");
    std::set<std::string> ids;
    bool inside = true, found = true;
    for (int i = 0; i < numPerformTargets; ++i) {
        char id[32], name[32];
        ids.insert(paramInfo(i, id, name).id);
        found = found && paramIndex(id) == i;
        const TrackParamAt p = trackParamAt(i);
        inside = inside && p.t < numTracks && (p.t < 0 || (p.eq ? trackEqParam(p.t, p.k) : trackParam(p.t, p.k)) == i);
        inside = inside && (p.t < 0 || std::string(id).rfind("t" + std::to_string(p.t + 1) + "_", 0) == 0);
    }
    check(inside, at + "each parameter of a track is of one there is, and is where that track has it");
    check(ids.size() == size_t(numPerformTargets) && found, at + "each has an id of its own, and is found by it (" + std::to_string(ids.size()) + ")");

    // what is put in a song at an index comes out there, and nowhere else: in the engine's song and in the page's
    check(Song().nTracks <= numTracks && Status().nTracks <= numTracks, at + "a new song has no more than there are");
    Studio studio;
    studio.prepare(48000, 128);
    std::string tracks, fx, groups; // (as many as there may be: a parameter of a group that a song has not got sets nothing)
    for (int k = 0; k < numFx; ++k) fx += std::string(k ? "," : "") + "{\"type\":\"OFF\"}";
    for (int g = 0; g < numGroups; ++g) groups += std::string(g ? "," : "") + "{\"name\":\"G\"}";
    for (int t = 0; t < numTracks; ++t) tracks += std::string(t ? "," : "") + "{\"name\":\"T\",\"patterns\":[{\"name\":\"A\",\"len\":16,\"notes\":[{\"s\":0,\"n\":60,\"l\":16,\"v\":100}]}]}";
    studio.setSong("{\"v\":3,\"tracks\":[" + tracks + "],\"fx\":[" + fx + "],\"groups\":[" + groups + "]}");
    const Json first = studio.song();
    const auto song = std::make_unique<Song>(songFromJson(first));
    bool kept = true, alone = true, json = true;
    std::string worst;
    const auto moved = [](int i) { char a[32], b[32]; const ParamInfo p = paramInfo(i, a, b); const float d = (p.max - p.min) > 1.5f ? 1.f : p.max - p.min; return p.def + d <= p.max ? p.def + d : p.def - d; };
    for (int i = 0; i < numPerformTargets; ++i) {
        std::vector<float> was;
        for (int k = 0; k < numPerformTargets; ++k) was.push_back(paramFromSong(*song, k));
        const float to = moved(i);
        paramToSong(*song, i, to);
        if (std::fabs(paramFromSong(*song, i) - to) > 1e-4f) { kept = false; worst = std::to_string(i); }
        for (int k = 0; k < numPerformTargets; ++k) if (k != i && paramFromSong(*song, k) != was[size_t(k)]) { alone = false; worst = std::to_string(i) + " moves " + std::to_string(k); }
        paramToSong(*song, i, was[size_t(i)]);
        Json page = first;
        paramToJson(page, i, to);
        if (std::fabs(paramFromJson(page, i) - to) > 1e-4f) { json = false; worst += std::to_string(i) + " in the page's"; }
    }
    check(kept && alone && json, at + "each is kept in its own place" + (worst.empty() ? "" : " (" + worst + ")"));

    // the engine takes them all while it plays: from the host, as a ramp and as a motion
    Engine& e = studio.engine();
    std::vector<float> l(128), r(128);
    const auto run = [&](int blocks) { for (int b = 0; b < blocks; ++b) { e.process(l.data(), r.data(), nullptr, 128); studio.idle(); } };
    e.command({ Command::Play });
    for (int i = -1; i <= numPerformTargets; ++i) {
        if (i < numParams) e.setParam(i, i < 0 ? 0.f : moved(i));
        bool handled = false;
        Json a = Json::array();
        a.push(i);
        a.push(i < 0 || i >= numPerformTargets ? 0.0 : double(moved(i)));
        a.push(0.25);
        studio.call("ramp", a, handled);
        run(1);
    }
    run(200);
    bool sane = true;
    for (const float x : l) sane = sane && std::isfinite(x);
    bool well = false;
    const Json status = Json::parse(studio.statusJson(false), &well);
    check(sane && well && status["params"].size() == size_t(numParams), at + "the engine plays through a change of every one, and says them all");

    const uint64_t is = table(), app = 0xee9b872b8b6a3b5aull, one = 0x32f4986f982cf7a0ull;
    char hex[32];
    std::snprintf(hex, sizeof hex, "0x%llx", static_cast<unsigned long long>(is));
    check(is == (numTracks == 1 ? one : app), at + "their places, ids, names, ranges and defaults are what they were (" + hex + ")");
    std::printf(failures ? "\n%d FAILED\n" : "\nALL PASSED\n", failures);
    return failures ? 1 : 0;
}
