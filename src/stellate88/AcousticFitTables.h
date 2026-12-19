// AcousticFitTables.h: Fitted physical parameter tables for Stellate 88 acoustic models (physId 31..54).
// Generated automatically by: node tools/model_lab/fit_models.mjs --apply
// Do not edit by hand — update tools/model_lab/catalog.mjs and re-run the fitter.
#pragma once

namespace s88 {
namespace acoustic {

constexpr int FIT_DIM = 8;

struct ModelFitRow {
    float p[FIT_DIM];
};

inline constexpr ModelFitRow DEFAULT_ACOUSTIC_FITS[24] = {
    {{   55.12f,   0.781f,   24.00f,   84.20f,   0.090f,   118.9f,   0.692f,  1940.0f }}, // 31 (159): Jazz Kick [score 33.6 -> 51.8]
    {{   52.00f,   0.336f,   30.00f,   111.2f,   0.086f,   69.80f,   0.702f,  4366.0f }}, // 32 (160): Room Kick [score 33.4 -> 45.4]
    {{   218.4f,   0.182f,   7.400f,   45.00f,   1.068f,   399.6f,   0.480f,  3792.0f }}, // 33 (161): Jazz Snare [score 37.8 -> 51.5]
    {{   197.3f,   0.420f,   28.88f,   56.20f,   1.204f,   343.2f,   0.614f,  4288.0f }}, // 34 (162): Room Snare [score 34 -> 49.1]
    {{   212.4f,   0.020f,   18.04f,   60.00f,   0.903f,   206.8f,   0.195f,  4980.0f }}, // 35 (163): Brush Snare [score 39.4 -> 50.4]
    {{   148.0f,   0.224f,   49.86f,   103.2f,   0.095f,   123.0f,   0.260f,  2120.0f }}, // 36 (164): Jazz Tom [score 44.7 -> 61.8]
    {{   92.00f,   0.460f,   59.50f,   167.2f,   0.000f,   109.1f,   0.648f,  1900.0f }}, // 37 (165): Floor Tom [score 42.3 -> 53.2]
    {{   565.6f,   0.067f,   4.000f,   25.90f,   0.054f,   905.0f,   0.596f,  3984.0f }}, // 38 (166): Side Stick [score 41 -> 58.6]
    {{   260.0f,   0.956f,   26.00f,   0.600f,   0.252f,  2872.0f,   0.495f,   0.206f }}, // 39 (167): Jazz Closed Hat [score 71.7 -> 73.7]
    {{   318.0f,   0.977f,   224.8f,   0.267f,   0.220f,  3600.0f,   0.532f,   0.232f }}, // 40 (168): Jazz Open Hat [score 52.5 -> 66.1]
    {{   310.0f,   1.080f,   459.2f,   0.249f,   0.592f,  2600.0f,   0.626f,   0.340f }}, // 41 (169): Jazz Ride [score 54.6 -> 61.4]
    {{   214.6f,   1.120f,   778.4f,   0.368f,   0.100f,  3148.0f,   0.373f,   0.520f }}, // 42 (170): Acoustic Crash [score 49.1 -> 61.6]
    {{   6.996f,   0.244f,   137.2f,   0.714f,   0.155f,  1698.0f,   0.220f,  4800.0f }}, // 43 (171): Rhodes MkI [score 40.8 -> 53.4]
    {{   5.148f,   0.100f,   45.00f,   2.350f,   0.207f,   968.0f,   0.260f,  3180.0f }}, // 44 (172): Wurlitzer 200A [score 38 -> 52.1]
    {{   2.000f,   0.480f,   254.8f,   1.020f,   0.484f,   685.0f,   0.096f,  3768.0f }}, // 45 (173): Clavinet D6 [score 64.1 -> 68.6]
    {{   0.255f,   0.041f,   3.200f,   0.344f,   0.628f,  5496.0f,   0.035f,   0.308f }}, // 46 (174): Cathedral Pipe Organ [score 42 -> 43.1]
    {{   0.187f,   0.000f,   2.010f,   0.088f,   0.422f,  2352.0f,   0.423f,   0.212f }}, // 47 (175): Hammond B3 Tonewheel [score 28.9 -> 31.2]
    {{   0.732f,   0.192f,   2.400f,   0.242f,   0.600f,  5488.0f,   0.180f,   0.155f }}, // 48 (176): Baroque Positive [score 45.1 -> 46.1]
    {{   0.434f,   0.464f,   247.0f,   609.6f,   0.240f,   0.320f,   89.24f,   0.180f }}, // 49 (177): Solo Violin [score 55.6 -> 66.2]
    {{   1.046f,   0.960f,   118.0f,   240.0f,   0.280f,   0.280f,   78.00f,   0.200f }}, // 50 (178): Solo Cello [score 55.9 -> 56.8]
    {{   0.848f,   1.272f,   120.2f,   375.0f,   0.097f,   0.258f,   172.9f,   0.501f }}, // 51 (179): Chamber Strings [score 50 -> 52.6]
    {{   0.740f,   0.380f,   999.0f,   2.000f,   0.280f,  4800.0f,   0.240f,   0.300f }}, // 52 (180): Concert Flute [score 72 -> 72]
    {{   0.622f,   0.427f,   575.2f,   3.880f,   0.240f,  3408.0f,   0.009f,   0.220f }}, // 53 (181): Concert Marimba [score 39 -> 41.4]
    {{   0.780f,   0.085f,  1473.0f,   3.903f,   0.320f,  2792.0f,   0.440f,   0.380f }}, // 54 (182): Motor Vibraphone [score 47.5 -> 53.8]
};

} // namespace acoustic
} // namespace s88
