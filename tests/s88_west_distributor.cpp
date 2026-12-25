#include "WestDistributor.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <thread>
#include <vector>

int main() {
    s88::WestDistributor wd;
    wd.prepare(48000.0);

    std::vector<float> l(512), r(512);

    // 1. Powered OFF -> strictly silent
    wd.setPower(false);
    wd.process(l.data(), r.data(), 512);
    float peakOff = 0.0f;
    for (int i = 0; i < 512; ++i) peakOff = std::max(peakOff, std::max(std::fabs(l[i]), std::fabs(r[i])));
    assert(peakOff == 0.0f && "Powered-off West Distributor must be silent");

    // 2. Powered ON -> finite non-zero stereo output
    wd.setPower(true);
    wd.noteOn(48, 0.9f);
    float rmsOn = 0.0f;
    for (int b = 0; b < 20; ++b) {
        wd.process(l.data(), r.data(), 512);
        for (int i = 0; i < 512; ++i) {
            assert(std::isfinite(l[i]) && std::isfinite(r[i]));
            rmsOn += 0.5f * (l[i] * l[i] + r[i] * r[i]);
        }
    }
    rmsOn = std::sqrt(rmsOn / float(20 * 512));
    assert(rmsOn > 0.01f && "Powered-on West Distributor must produce audible output");

    // 3. Spatial pan test: solo Ch 0, pause orbits, steer compass A (left front) vs B (right front)
    const char* leftJson = R"({"power":true,"running":false,"master":0.85,"spring":0.0,"distLevel":[1,0,0,0],"rates":[0,0,0,0],"compass":[{"x":-0.78,"y":-0.78},{"x":0,"y":0},{"x":0,"y":0},{"x":0,"y":0}],"matrixBias":[[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]]})";
    wd.loadStateJson(leftJson);
    wd.strikeChannel(0, 52);
    float eL = 0.0f, eR = 0.0f;
    for (int b = 0; b < 8; ++b) {
        wd.process(l.data(), r.data(), 512);
        for (int i = 0; i < 512; ++i) { eL += l[i] * l[i]; eR += r[i] * r[i]; }
    }
    assert(eL > eR * 2.0f && "Compass A (left front) must pan strongly left");

    const char* rightJson = R"({"power":true,"running":false,"master":0.85,"spring":0.0,"distLevel":[1,0,0,0],"rates":[0,0,0,0],"compass":[{"x":0.78,"y":-0.78},{"x":0,"y":0},{"x":0,"y":0},{"x":0,"y":0}],"matrixBias":[[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]]})";
    wd.loadStateJson(rightJson);
    wd.strikeChannel(0, 52);
    eL = eR = 0.0f;
    for (int b = 0; b < 8; ++b) {
        wd.process(l.data(), r.data(), 512);
        for (int i = 0; i < 512; ++i) { eL += l[i] * l[i]; eR += r[i] * r[i]; }
    }
    assert(eR > eL * 2.0f && "Compass B (right front) must pan strongly right");

    // 4. State JSON round-trip
    const std::string saved = wd.stateJson();
    assert(!saved.empty());
    wd.loadStateJson(saved);
    assert(wd.getParam(0) > 0.8f);

    // 5. Telemetry JSON non-empty
    const std::string tel = wd.telemetryJson();
    assert(tel.find("leadVolt") != std::string::npos);

    // 6. A phrase is the same whatever the pieces it is rendered in, each note at its own sample
    const auto phrase = [](int piece) {
        s88::WestDistributor w; w.setPower(false); w.prepare(48000.0);
        std::vector<float> a(24000), b(24000);
        const int at[3] = { 700, 701, 9000 }, key[3] = { 48, 60, 55 };
        for (int i = 0, k = 0; i < 24000;) {
            while (k < 3 && at[k] == i) { w.setPower(true); w.noteNow(key[k++], 0.9f); }
            const int to = std::min({ 24000, i + piece, k < 3 ? at[k] : 24000 });
            w.process(&a[size_t(i)], &b[size_t(i)], to - i); i = to;
        }
        return a;
    };
    const auto one = phrase(1), many = phrase(517);
    assert(one == many && "the same in pieces of any size");
    assert(std::all_of(one.begin(), one.begin() + 700, [](float x) { return x == 0; }) && std::any_of(one.begin() + 700, one.begin() + 900, [](float x) { return x != 0; }) && "a note starts at its sample");

    // 7. reset(): silent, and then the same again
    { s88::WestDistributor w; w.setPower(false); w.prepare(48000.0); std::vector<float> a(4096), b(4096), c(4096);
      w.setPower(true); w.noteNow(48, 0.9f); w.process(a.data(), c.data(), 4096); w.reset(); w.process(b.data(), c.data(), 4096);
      assert(std::all_of(b.begin(), b.end(), [](float x) { return x == 0; }));
      w.setPower(true); w.noteNow(48, 0.9f); w.process(b.data(), c.data(), 4096); assert(a == b); }

    // 8. The page and the audio at once (built with -fsanitize=thread, this says whether they share anything unguarded)
    { s88::WestDistributor w; w.prepare(48000.0); std::atomic<bool> on { true };
      std::thread page([&] { for (int i = 0; i < 400; ++i) { w.loadStateJson(i % 2 ? leftJson : rightJson); (void) w.stateJson(); w.setParam(i % s88::WestDistributor::PARAMS, 0.5f); w.noteOn(40 + i % 30, 0.9f); (void) w.telemetryJson(); } on = false; });
      while (on) { w.noteNow(50, 0.9f); w.process(l.data(), r.data(), 64); for (int i = 0; i < 64; ++i) assert(std::isfinite(l[i])); }
      page.join(); }

    // 9. Every parameter is a place of the state's own, both ways
    { using W = s88::WestDistributor; for (int i = 0; i < W::PARAMS; ++i) { W a, b; a.setParam(i, a.getParam(i) > 0.5f ? 0.f : 60.f); const std::string text = a.stateJson(); assert(text != b.stateJson()); b.loadStateJson(text); assert(b.getParam(i) == a.getParam(i)); }
      W w; w.setParam(W::paramAt(s88::Json::parse(R"(["mixer",2,1])")), 0.125f); assert(s88::Json::parse(w.stateJson())["mixer"][2][1].num() == 0.125);
      w.setParam(W::paramAt(s88::Json::parse(R"(["compass",3,"y"])")), -0.5f); assert(s88::Json::parse(w.stateJson())["compass"][3]["y"].num() == -0.5);
      w.setParam(W::paramAt(s88::Json::parse(R"(["scale"])")), 3); assert(s88::Json::parse(w.stateJson())["scale"].str() == "LYD"); }

    std::printf("PASS s88_west_distributor (rmsOn=%.4f, eR/eL=%.2f)\n", rmsOn, eR / std::max(1e-9f, eL));
    return 0;
}
