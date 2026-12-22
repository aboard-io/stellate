// RadiationTables.h: written by tools/model_lab/tonefit.py from tools/fit/radiation.json. Not edited by hand.
constexpr Table REED_RAD[10] = { // soprano, alto, tenor, baritone, oboe, englishhorn, bassoon, contrabassoon, clarinet, bassclarinet
    { 6, 0.2383f, { { 1, 360.f, 18.16f, 0.7f }, { 2, 11990.f, -10.26f, 0.7f }, { 0, 582.6f, 6.47f, 1.17f }, { 0, 920.2f, 9.46f, 1.29f }, { 0, 1459.f, -1.53f, 1.46f }, { 0, 3596.f, 5.66f, 1.7f } } },
    { 6, 0.2448f, { { 1, 535.3f, 11.49f, 0.7f }, { 2, 5921.f, -2.1f, 0.7f }, { 0, 384.3f, 4.12f, 0.754f }, { 0, 2034.f, 9.45f, 0.565f }, { 0, 8699.f, -3.43f, 1.38f }, { 0, 5622.f, -3.34f, 1.66f } } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 6, 0.09302f, { { 1, 326.1f, 19.77f, 0.7f }, { 2, 3448.f, 10.31f, 0.7f }, { 0, 939.9f, 12.12f, 0.924f }, { 0, 1473.f, 10.35f, 1.54f }, { 0, 8813.f, -15.02f, 1.22f }, { 0, 3549.f, 11.21f, 1.33f } } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 0, 1.f, {  } },
    { 6, 0.536f, { { 1, 296.8f, 8.32f, 0.7f }, { 2, 3475.f, -11.06f, 0.7f }, { 0, 370.f, 6.63f, 0.537f }, { 0, 901.8f, 4.3f, 1.79f }, { 0, 3307.f, 5.63f, 0.826f }, { 0, 8085.f, -6.73f, 0.5f } } },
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
    { 4, 0.7368f, { { 1, 520.f, 9.f, 0.7f }, { 2, 11000.f, 18.f, 0.7f }, { 0, 1200.f, 9.f, 0.5f }, { 0, 2800.f, 4.f, 0.74f } } },
    { 0, 1.f, {  } },
    { 0, 6.399f, {  } },
    { 3, 1.987f, { { 1, 300.f, 8.f, 0.7f }, { 2, 10500.f, 10.f, 0.7f }, { 0, 650.f, 6.f, 0.6f } } },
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
