// Optional comparison with Surge. Input comes from tuning-reference.mjs.
#include "../src/stellate88/Model.h"
#include <Tunings.h>
#include <cmath>
#include <iostream>

int main() {
    bool failed = false;
    std::string line;
    while (std::getline(std::cin, line)) {
        const auto row = s88::Json::parse(line);
        std::array<float, 128> notes{};
        if (!s88::tuningTable(row["tuning"], 0, notes) || row["screen"].items().size() != 128) return 2;
        const auto scale = Tunings::parseSCLData(row["scl"].str());
        const auto map = Tunings::parseKBMData(row["kbm"].str());
        const Tunings::Tuning reference(scale, map);
        double screenError = 0, surgeError = 0;
        int mapped = 0, worst = 0;
        for (int k = 0; k < 128; ++k) {
            const double screen = row["screen"].items()[k].num(-999);
            screenError = std::max(screenError, 100 * std::abs(notes[k] - screen));
            if (k < map.firstMidi || k > map.lastMidi) {
                if (notes[k] != float(k)) failed = true;
                continue;
            }
            if (!reference.isMidiNoteMapped(k)) {
                if (k > map.firstMidi && notes[k] != notes[k-1]) failed = true;
                continue;
            }
            ++mapped;
            const double target = 69 + 12 * std::log2(reference.frequencyForMidiNote(k) / 440);
            const double error = 100 * std::abs(notes[k] - target);
            if (error > surgeError) { surgeError = error; worst = k; }
        }
        std::cout << row["name"].str() << ": " << mapped << " mapped, max cents vs UI "
                  << screenError << ", vs Surge " << surgeError << " at key " << worst << '\n';
        if (!mapped || screenError > 0.002 || surgeError > 0.01) failed = true;
    }
    return failed ? 1 : 0;
}
