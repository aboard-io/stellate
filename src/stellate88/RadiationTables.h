// RadiationTables.h: written by tools/model_lab/tonefit.py from tools/fit/radiation.json. Not edited by hand.
constexpr Table REED_RAD[10] = { // soprano, alto, tenor, baritone, oboe, englishhorn, bassoon, contrabassoon, clarinet, bassclarinet
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
};
constexpr Table BRASS_RAD[5] = { // trumpet, flugelhorn, trombone, horn, tuba
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
};
constexpr Table FLUE_RAD[6] = { // flute, piccolo, recorder, panpipes, shakuhachi, ocarina
    { 6, 0.8723f, { { 1, 312.1f, 9.66f, 0.7f }, { 2, 10640.f, 21.81f, 0.7f }, { 0, 596.6f, 12.18f, 0.5f }, { 0, 1427.f, 5.36f, 0.742f }, { 0, 2318.f, 3.05f, 1.58f }, { 0, 8874.f, -3.53f, 2.04f } } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
};
constexpr Table FREE_RAD[4] = { // accordion, harmonica, reedorgan, melodica
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
};
constexpr Table ORGAN_RAD[1] = { // pipeorgan
    { 0, 1.f, {  } },
};
