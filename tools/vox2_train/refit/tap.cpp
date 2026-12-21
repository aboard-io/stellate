#include "WasmApi.cpp"
#include <cstdio>
#include <fstream>
#include <sstream>
#include <iostream>
FILE* gTap_ = nullptr;
// stdin: a job a line: OUT.f32 <tab> SECS <tab> say|song <tab> events t:st:k:v,... <tab> songArgsJson      argv: card tapfile
int main(int c, char** v) {
    std::ifstream f(v[1], std::ios::binary); std::stringstream ss; ss << f.rdbuf(); const std::string card = ss.str();
    s88_init(48000, 128); std::fprintf(stderr, "card %d\n", s88_load_card("vox-ml", "{}", (const uint8_t*)card.data(), int(card.size())));
    if (c > 2) gTap_ = std::fopen(v[2], "wb");
    std::string l;
    while (std::getline(std::cin, l)) {
        std::vector<std::string> p; std::stringstream q(l); std::string x; while (std::getline(q, x, '\t')) p.push_back(x);
        s88_init(48000, 128); s88_call("setSong", p[4].c_str());
        struct E { double t; int a, b, c; }; std::vector<E> ev; std::stringstream es(p[3]);
        while (std::getline(es, x, ',')) { E e; if (std::sscanf(x.c_str(), "%lf:%d:%d:%d", &e.t, &e.a, &e.b, &e.c) == 4) ev.push_back(e); }
        size_t e = 0; std::vector<float> o; const int N = int(std::stod(p[1]) * 48000);
        for (int k = 0; k < N; k += 128) {
            if (k == 1024 && p[2] == "say") s88_call("say", "[0]");
            while (e < ev.size() && ev[e].t * 48000 < k + 128) { s88_midi(0, ev[e].a, ev[e].b, ev[e].c); ++e; }
            s88_process(128); const float* L = s88_out_left(); const float* R = s88_out_right(); for (int j = 0; j < 128; ++j) o.push_back((L[j] + R[j]) / 2);
        }
        if (p[0] != "-") { FILE* w = std::fopen(p[0].c_str(), "wb"); std::fwrite(o.data(), 4, o.size(), w); std::fclose(w); }
    }
}
