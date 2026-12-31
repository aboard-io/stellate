// s88rawrender: the engine natively through the C API the browser's wasm uses (src/stellate88/WasmApi.cpp, the same
// file compiled here), rendering a song as tests/wasm_vs_native.mjs does in wasm, to stdout as float32 L,R pairs.
//   s88rawrender <ui dir> <song.json> <seconds>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>

extern "C" {
void s88_init(double sampleRate, int block);
int s88_load_library(const char* json, const unsigned char* bytes, int size);
int s88_load_tables(const char* json, const unsigned char* bytes, int size);
int s88_load_card(const char* name, const char* json, const unsigned char* bytes, int size);
const char* s88_call(const char* cmd, const char* argsJson);
void s88_process(int n);
float* s88_out_left();
float* s88_out_right();
}

static std::string slurp(const std::string& p) { std::ifstream f(p, std::ios::binary); std::stringstream s; s << f.rdbuf(); return s.str(); }
static std::string quote(const std::string& s) {
    std::string o = "\"";
    for (char c : s) { if (c == '"' || c == '\\') { o += '\\'; o += c; } else if (c == '\n') o += "\\n"; else if (c == '\r') o += "\\r"; else if (c == '\t') o += "\\t"; else o += c; }
    return o + "\"";
}

int main(int argc, char** argv) {
    if (argc < 4) { std::fprintf(stderr, "usage: s88rawrender <ui dir> <song.json> <seconds>\n"); return 2; }
    const std::string ui = argv[1];
    const double secs = std::atof(argv[3]);
    const int block = 128, sr = 48000;
    s88_init(sr, block);
    const std::string lj = slurp(ui + "/samples.json"), lw = slurp(ui + "/samples.wav"), tj = slurp(ui + "/tables.json"), tw = slurp(ui + "/tables.wav");
    s88_load_library(lj.c_str(), reinterpret_cast<const unsigned char*>(lw.data()), int(lw.size()));
    s88_load_tables(tj.c_str(), reinterpret_cast<const unsigned char*>(tw.data()), int(tw.size()));
    for (const char* card : { "singer-soprano.bin", "singer-mezzo-soprano.bin", "singer-contralto.bin", "singer-tenor.bin", "singer-baritone.bin", "singer-bass.bin" }) {
        const std::string data = slurp(ui + "/cards/" + card);
        if (!data.empty()) s88_load_card((std::string("cards/") + card).c_str(), "", reinterpret_cast<const unsigned char*>(data.data()), int(data.size()));
    }
    const std::string song = slurp(argv[2]);
    s88_call("setSong", ("[" + quote(song) + "]").c_str());
    s88_call("transport", "[{\"mode\":\"PATTERN\"}]");
    s88_call("play", "[]");
    std::vector<float> buf(size_t(block) * 2);
    for (long done = 0; done < long(secs * sr); done += block) {
        s88_process(block);
        for (int i = 0; i < block; ++i) { buf[size_t(2 * i)] = s88_out_left()[i]; buf[size_t(2 * i + 1)] = s88_out_right()[i]; }
        std::fwrite(buf.data(), sizeof(float), buf.size(), stdout);
    }
    return 0;
}
