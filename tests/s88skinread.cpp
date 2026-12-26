// Struck.cpp's reader of a skin's numbers (GUITAR_FIT: tools/pluck/probe.cpp's --skin): what it is given goes where it belongs, and
// what is no skin is refused and leaves the place as it was.
#include "../src/stellate88/Struck.h"
#include <cstdio>
#include <filesystem>
#include <string>

namespace s88::struck { bool read(int which, const char* path); }
using namespace s88;
namespace {
int failures = 0;
void check(bool ok, const char* what) { std::printf("%s %s\n", ok ? "ok  " : "FAIL", what); if (!ok) ++failures; }
std::string row(const char* name, int n, double from) { std::string s = std::string(name) + " " + std::to_string(n); for (int i = 0; i < n; ++i) s += " " + std::to_string(from + i); return s + "\n"; }
bool read(int which, const std::string& text) {
    const std::string path = (std::filesystem::temp_directory_path() / "s88skinread.txt").string();
    FILE* f = std::fopen(path.c_str(), "w"); if (!f) return false;
    std::fputs(text.c_str(), f); std::fclose(f);
    const bool ok = struck::read(which, path.c_str()); std::remove(path.c_str()); return ok;
}
}
int main() {
    const std::string good = "nMode 1 40\nnStroke 1 3\n" + row("g", 192, 0) + row("band", 48, 1000) + row("hz", 64, 100) + "gain 1 2.5\n";
    check(read(127, good), "a skin is read, into the last place there is");
    const struck::Skin& k = struck::skinOf(127);
    check(k.nMode == 40 && k.nStroke == 3 && k.gain == 2.5 && k.hz[63] == 163 && k.g[0][63] == 63 && k.g[1][0] == 64 && k.g[2][63] == 191 && k.band[0][15] == 1015 && k.band[2][15] == 1047, "each stroke's numbers in its own row");
    check(!read(128, good) && !read(-1, good), "no place past the last, or before the first");
    check(!read(127, "nMode 0\n"), "a field without a number");
    check(!read(127, "nMode 1 65\n") && !read(127, "nMode 1 -1\n") && !read(127, "nMode 1 nan\n"), "more modes than there are, or fewer than none");
    check(!read(127, "nStroke 1 4\n") && !read(127, "nStroke 1 0\n"), "more strokes, or none");
    check(!read(127, row("g", 193, 0)) && !read(127, row("hz", 65, 0)) && !read(127, "hz -3\n"), "more numbers than a field holds");
    check(!read(127, "hz 3 1 2\n") && !read(127, "colour 1 2\n") && !struck::read(3, "/nowhere/at/all"), "a line cut short, a field unknown, no file");
    check(struck::skinOf(127).nMode == 40 && struck::skinOf(127).g[2][63] == 191, "what was there is there still");
    std::printf(failures ? "FAIL %d\n" : "ok, all of it\n", failures);
    return failures ? 1 : 0;
}
