// Generated from libraries/labs by tools/spl_labs.mjs.
struct Fuzzlab {
    static constexpr int sources = 37, matrix = 60;
    static constexpr float defaults[] = {37.5,50,54,56,0,39,50,50,60,7,0,0,50,100,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,0,0,0,50,0,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,100,100,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,78,0};
    static constexpr bool discrete[] = {0,0,0,0,1,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,0,0,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,1,1,1,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,0,0,1};
    template<class T> static void play(int mode, T& path) {
        switch (mode) {
        case 0: path.input(); path.part(0); path.part(1); path.part(2); path.part(3); path.output(); break;
        case 1: path.input(); path.part(0); path.part(1); path.part(2); path.part(3); path.parallel(); path.output(); break;
        case 2: path.input(); path.split(); path.part(0); path.part(1); path.part(2); path.part(3); path.sum(); path.output(); break;
        case 3: path.input(); path.split(); path.part(0); path.part(1); path.part(2); path.part(3); path.sum(); path.output(); break;
        case 4: path.input(); path.split(); path.part(0); path.part(1); path.part(2); path.part(3); path.sum(); path.output(); break;
        }
    }
};
struct Filterlab {
    static constexpr int sources = 23, matrix = 46;
    static constexpr float defaults[] = {65.1414,35,0,50,0,39,50,50,60,2,0,50,50,50,100,50,4,100,18.06843,37.5,50,100,50,46,0,0,46,0,0,46,0,0,46,0,0,24,58,24,58,30,46,50,50,100,100,0,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0,0,50,0};
    static constexpr bool discrete[] = {0,0,0,0,1,0,0,0,0,1,1,0,0,0,0,0,1,1,0,0,0,0,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,1,1,1,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1};
    static constexpr int solver[] = {0,1,4,3,5,23,17,16,12,6,13,15,14,40,19,35,30,24,25,21,26,27,7,2,8,9,20,18,36,31,32,33,34,10,11,22,28,29,37,38,39,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57};
    template<class T> static void play(int mode, T& path) {
        switch (mode) {
        case 0: path.input(); path.part(0); path.part(1); path.output(); break;
        case 1: path.input(); path.part(0); path.part(1); path.parallel(); path.output(); break;
        case 2: path.input(); path.split(); path.part(0); path.part(1); path.sum(); path.output(); break;
        }
    }
};
