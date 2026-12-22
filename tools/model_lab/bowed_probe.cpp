// Offline bridge measurement for fit_bowed.py. Compile this translation unit alone.
// Use host libm here. The production engine links the deterministic math library.
#include <cmath>
#include <cstdio>
#include "Bowed.cpp"
extern "C" double s88m_sin(double x) { return std::sin(x); }
extern "C" double s88m_cos(double x) { return std::cos(x); }
extern "C" double s88m_exp(double x) { return std::exp(x); }
extern "C" double s88m_exp2(double x) { return std::exp2(x); }
extern "C" double s88m_log2(double x) { return std::log2(x); }
extern "C" double s88m_atan2(double y, double x) { return std::atan2(y, x); }
extern "C" double s88m_pow(double x, double y) { return std::pow(x, y); }
extern "C" float s88m_expf(float x) { return std::exp(x); }

int main(int argc, char** argv) {
    using namespace s88::kind;
    int wave;
    if (argc != 2 || std::sscanf(argv[1], "%d", &wave) != 1 || wave < 9 || wave > 12) return 2;
    const Model* models[] = {&VIOLIN, &VIOLA, &CELLO, &ARCO_BASS};
    const auto& model = *models[wave-9];
    int note, velocity, force, point, speed;
    while (std::scanf("%d%d%d%d%d", &note, &velocity, &force, &point, &speed) == 5) {
        float buffer[memLen]{};
        String state{};
        Mem mem{buffer, &state};
        Ctl c;
        c.note = note;
        c.hz = 440 * std::exp2((note - 69) / 12.);
        c.wave = wave;
        c.vel = velocity / 127.f;
        c.pos = force/127.f;
        c.posY = point/127.f;
        c.posZ = speed/127.f;
        c.damping = .18f;
        model.start(mem, c);
        float out[2][16384];
        for (int i = -14400; i < 16384; ++i) {
            const float v = model.tick(mem, 0);
            if (i >= 0) {
                out[0][i] = state.dcY;
                out[1][i] = v;
            }
        }
        std::fwrite(out, sizeof out, 1, stdout);
    }
}
