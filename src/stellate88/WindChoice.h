// Order matches WindBody.h. A false entry keeps the entire original
// signal path, including the controls shared by the section and mute.
#pragma once
namespace s88::wind {
constexpr bool take[14] = {
    false, false, false, false, // soprano-sax, alto-sax, tenor-sax, baritone-sax
    false, false, false, false, // oboe, english-horn, bassoon, contrabassoon
    false, false, false, false, // trumpet, trombone, french-horn, tuba
    true, false, // muted-trumpet, brass-section
};
inline int brassRow(int model, float sub, float mute) {
    if ((model == 0 || model == 2) && sub > 0) return 13;
    if (model == 0 && mute >= 75 && mute < 92) return 12;
    return model == 0 ? 8 : model + 7;
}
inline bool newBrass(int model, float sub, float mute) {
    return (model == 0 || (model >= 2 && model <= 4)) && take[brassRow(model,sub,mute)];
}
}
