// The DSP-88's microcode: its instructions, the verifier and the interpreter (Micro.h; docs/STELLATE88.md section 49).
#include "Micro.h"
#include "FxMath.h"
#include "Json.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

namespace s88::mc {

namespace {
// name, the kinds of d, a, b, cycles a sample, scalar (once a chunk), takes an immediate. The prices: about three times
// the ns a stereo sample each takes interpreted (as FX_COST is three times the C++'s), so the ECHO in microcode costs
// what it takes, about two and a half times the C++ ECHO's 56
const OpInfo OPS[OP_COUNT] = {
#include "Instructions.inc"
};

// Internal dispatch only. The instructions retain their own operands,
// register writes, cycle prices and source locations in the program.
constexpr uint8_t SUB_MUL_ADD = OP_COUNT, MUL_ADD = OP_COUNT + 1;
constexpr uint8_t TAP_LAST = OP_COUNT + 2, FILL_WRITE = OP_COUNT + 3;
constexpr uint8_t MUL_SUB_SUB_MUL = OP_COUNT + 4, MUL_ADD_ADD = OP_COUNT + 5;
constexpr uint8_t SATURATE = OP_COUNT + 6, COMPARE = OP_COUNT + 7, POLY_STEP = OP_COUNT + 8;

float sat3(float y) {
    const float v = y < -1.5f ? -1.5f : y > 1.5f ? 1.5f : y;
    return v - v * v * v * (4.f / 27);
}
// ---- THE RACKS' maths: doubles, with + - x / and floor alone (IEEE rounds each exactly, so the core's are the same bits)
double tanhD(double x) { // (padeTanh, in doubles)
    if (x > 4.97) return 1;
    if (x < -4.97) return -1;
    const double x2 = x * x;
    return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}
double tanP(double x) { const double x2 = x * x; return x * (15 - x2) / (15 - 6 * x2); } // tan, a Pade approximant (to 1.4)
double pow2(double x) { // 2^x, -24..24: a power of two (exact) times a polynomial over half an octave either side
    if (!(x >= -24)) x = -24;
    if (x > 24) x = 24;
    const double n = std::floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const double e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * std::ldexp(1.0, int(n));
}
double foldTri(double x) { double t = (x + 1) / 4; t -= std::floor(t); return t < 0.5 ? 4 * t - 1 : 3 - 4 * t; } // (OscLib's fold)
double foldInt(double x) { double t = (x + 1) / 4; t -= std::floor(t); return t < 0.5 ? 4 * (2 * t * t - t) : 4 * (3 * t - 2 * t * t - 1); } // its integral
constexpr double RPI = 3.141592653589793;
// ---- the second batch's maths (doubles, + - x / floor and sqrt: the core's the same bits)
double csatD(double x) { x = x > 1.5 ? 1.5 : x < -1.5 ? -1.5 : x; return x * (1 - x * x * (4.0 / 27)); } // (the filter library's csat)
double unit(double x) { return !(x >= 0) ? 0 : x > 1 ? 1 : x; }
// 2x oversampling's half-band: two paths of three first-order all-passes (in z^2), 95 dB down past 0.29 of the high
// rate, flat to 0.21 (at 48 kHz: flat to 20 kHz, the images above 28 kHz gone). Path 0 the even coefficients
constexpr double HB[6] = { 0.04536216434896102, 0.16808748123450207, 0.33714968797907374, 0.5223778543083537, 0.7080641363635384, 0.8974455911727738 };
double hbPath(double x, double* s, int p) { // s: each section's last input and output
    for (int j = 0; j < 3; ++j) {
        const double a = HB[p + 2 * j], y = a * (x - s[2 * j + 1]) + s[2 * j];
        s[2 * j] = x; s[2 * j + 1] = y; x = y;
    }
    return x;
}
// (spec 74) the rates around a BUP .. BDOWN: imm 0 x2, 1 x4, 2 x8, 3 /2, 4 /4. Its shift (a power of two), whether it
// goes down, the price of each of the pair (a half-band stage 12 cycles at the rate it takes in), an instruction's inside
int rateShift(int code) { return code <= 2 ? code + 1 : code - 2; }
int ratePrice(int code) { static const int P[5] = { 12, 36, 84, 12, 18 }; return P[code < 0 || code > 4 ? 0 : code]; }
int rateInside(int code, int cost) { return code < 0 ? cost : code <= 2 ? cost << rateShift(code) : (cost + (1 << rateShift(code)) - 1) >> rateShift(code); }
// a half-band stage (13 numbers: the two paths' six states and the last odd sample): n samples up to 2n, or 2n down to n
void hbUp(double* s, const double* x, int n, double* y) {
    for (int i = 0; i < n; ++i) { const double v = x[i]; y[2 * i] = hbPath(v, s, 0); y[2 * i + 1] = hbPath(v, s + 6, 1); }
}
void hbDown(double* s, const double* x, int n, double* y) {
    for (int i = 0; i < n; ++i) { const double e = x[2 * i], od = x[2 * i + 1]; y[i] = 0.5 * (hbPath(e, s, 0) + hbPath(s[12], s + 6, 1)); s[12] = od; }
}
void flush(double* s, int n) { for (int q = 0; q < n; ++q) if (std::fabs(s[q]) < 1e-30) s[q] = 0; }
void lineWrite(Line& l, double v) {
    float x = float(v);
    if (!(std::fabs(x) <= 1e30f)) x = 0; // (a NaN or an infinity never kept: the line would ring with it)
    l.buf[l.w] = x;
    if (++l.w == l.buf.size()) l.w = 0;
}
// BFN, KFN: the functions (each kept finite where the maths would leave it: a log of 0 or less is the log of 1e-30)
double fn(int k, double x) {
    switch (k) {
    case 0: return s88m::log2(std::max(x, 1e-30));
    case 1: return s88m::exp2(std::clamp(x, -1000.0, 1000.0));
    case 2: return s88m::log10(std::max(x, 1e-30));
    case 3: return s88m::pow(10.0, std::clamp(x, -300.0, 300.0));
    case 4: return s88m::sin(2 * RPI * x);
    case 5: return s88m::cos(2 * RPI * x);
    case 6: return std::sqrt(std::max(x, 0.0));
    case 7: return s88m::tan(RPI * x);
    case 8: case 9: {
        const uint32_t seed = x >= 0 && x < 4294967296.0 ? uint32_t(x) : 0u;
        if (k == 8) return seed * 1664525u + 1013904223u;
        return (double(seed) - (seed >= 0x80000000u ? 4294967296.0 : 0.0)) / 2147483648.0;
    }
    default: return 0;
    }
}
// QBP: a band-pass, 0 dB at its centre
void bandpass(Biquad& b, double hz, double q, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double w = 2 * RPI * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
    b.b0 = al / a0; b.b1 = 0; b.b2 = -al / a0; b.a1 = -2 * c / a0; b.a2 = (1 - al) / a0;
}
uint64_t fnv(uint64_t h, const void* p, size_t n) {
    const auto* c = static_cast<const unsigned char*>(p);
    for (size_t i = 0; i < n; ++i) { h ^= c[i]; h *= 1099511628211ull; }
    return h;
}
} // namespace

int spanOf(const Ins& in) {
    if (in.op == BSTEP) return 9 + ((int(in.imm) >> 8) & 15);
    if (in.op == BPICK) return in.imm >= 32 ? 1 : 1 + (int(in.imm) & 15);
    return OPS[in.op < OP_COUNT ? in.op : 0].span;
}

// (version 4) the block registers an instruction reads and writes, its immediate's hex digits too (a region's copies in
// and out are worked out from these; the core's blockAccess is the same)
void blockAccess(const Ins& in, int* rd, int& nr, int* wr, int& nw) {
    nr = nw = 0;
    const OpInfo& o = OPS[in.op < OP_COUNT ? in.op : 0];
    const int q = o.immMax > 0 ? int(in.imm) : 0;
    if (o.a == K_B) rd[nr++] = in.a;
    if (o.b == K_B) rd[nr++] = in.b;
    switch (in.op) {
    case BSTEP: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; break;
    case BVCO: rd[nr++] = (q >> 4) & 15; rd[nr++] = (q >> 8) & 15; rd[nr++] = (q >> 12) & 15; break;
    case BLADDER: case BSVF: case BDIODE: case BPHASER: case BRING: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; break;
    case BPOLES: rd[nr++] = q & 15; rd[nr++] = (q >> 4) & 15; rd[nr++] = (q >> 8) & 15; break;
    case BCHASE: rd[nr++] = q & 15; break;
    case BFOLD: case BSH: case BLPG: case BSEL: case BQGATE: rd[nr++] = q & 15; break;
    case DLOOP: case BCOMB: rd[nr++] = (q >> 4) & 15; break;
    default: break;
    }
    if (o.d == K_B && !o.scalar) wr[nw++] = in.d;
}

// the vector instructions' lanes, counted as they run: each register's from the instruction that last wrote it (one
// never written is refused). Their price: each lane's, a stage's for a bank; -1 (and p.error) if refused
int vecLanes(const Prog& p, std::vector<uint8_t>& lanes) {
    lanes.assign(p.code.size(), 0);
    int vl[NVEC] = {}, cost = 0;
    const int nk = nkOf(p.version);
    for (size_t i = 0; i < p.code.size(); ++i) {
        const Ins& in = p.code[i];
        if (in.op < VBANK || in.op > VLANE) continue;
        const std::string at = "STEP " + std::to_string(i + 1) + ": ";
        auto bad = [&](const char* e) { const_cast<Prog&>(p).error = at + e; return -1; };
        int n = 0;
        if (in.op == VBANK) {
            n = int(in.imm) & 63;
            if (n < 1 || n > NLANE) return bad("A BANK HAS 1 TO 32 BANDS");
            cost += OPS[VBANK].cost * n * (in.imm >= 64 ? 2 : 1);
            vl[in.d] = n;
        } else {
            n = vl[in.a];
            if (n == 0) return bad("A VECTOR NOT YET WRITTEN");
            if (in.op == VMUL && vl[in.b] != n) return bad("VECTORS OF DIFFERENT LANES");
            if (in.op == VROT && in.d == in.a) return bad("A VECTOR TURNED INTO ITSELF");
            if (in.op == VMIX && in.imm != 0 && (in.d + 1 >= NBUF || in.b + n > nk)) return bad("AN OPERAND OUT OF RANGE");
            if (in.op == VLANE && int(in.imm) >= n) return bad("NO SUCH LANE");
            cost += in.op == VLANE ? 0 : OPS[in.op].cost * n * (in.op == VMIX && in.imm != 0 ? 2 : 1);
            if (OPS[in.op].d == K_V) vl[in.d] = n;
        }
        lanes[i] = uint8_t(n);
    }
    return cost;
}
int vecState(const Ins& in, int n) {
    switch (in.op) {
    case VBANK: return 4 + 3 * n + 2 * n * (in.imm >= 64 ? 2 : 1); // its design's (low, high, Q, rate), each lane's, each stage's memory
    case VENV: return n;
    case VMIX: return in.imm != 0 ? 2 * n : 0; // each lane's last gains
    default: return 0;
    }
}

const OpInfo& info(int op) { return OPS[op >= 0 && op < OP_COUNT ? op : 0]; }
int opIndex(const std::string& name) {
    for (int i = 0; i < OP_COUNT; ++i) if (name == OPS[i].name) return i;
    return -1;
}

bool verify(Prog& p, int capacity) {
    p.ok = false;
    p.cost = 0;
    auto fail = [&](const std::string& e) { p.error = e; return false; };
    if (p.version < 1 || p.version > VERSION) return fail("MICROCODE VERSION " + std::to_string(p.version) + " NOT KNOWN");
    if (p.automation && p.automation != Prog::STEP && p.automation != 16 && p.automation != 32) return fail("AUTOMATION NEEDS STEP, 16 OR 32");
    if (p.code.size() > size_t(maxCodeOf(p.version))) return fail("TOO LONG");
    if (p.lines.size() > size_t(nlineOf(p.version))) return fail("TOO MANY LINES");
    double secs = 0;
    for (double s : p.lines) {
        if (!std::isfinite(s) || s <= 0) return fail("A LINE'S LENGTH");
        secs += s;
    }
    if (secs > lineSecsOf(p.version)) return fail("TOO MUCH LINE MEMORY");
    for (double v : p.init) if (!std::isfinite(v)) return fail("AN INITIAL VALUE");
    if (p.natives.size() > size_t(NNAT)) return fail("TOO MANY NATIVE BLOCKS");
    for (const std::string& nm : p.natives) if (nativeCost(nm) < 0) return fail("NO SUCH NATIVE BLOCK: " + nm);
    if (p.tables.size() > size_t(NTAB)) return fail("TOO MANY TABLES");
    size_t points = 0;
    for (const Prog::Table& t : p.tables) {
        const size_t n = t.data ? t.data->size() : 0;
        if (t.frames < 1 || n < size_t(2 * t.frames) || n % size_t(t.frames)) return fail("A TABLE'S SIZE");
        for (float v : *t.data) if (!std::isfinite(v)) return fail("A TABLE'S VALUE");
        points += n;
    }
    if (points > size_t(TAB_POINTS)) return fail("TOO MUCH TABLE MEMORY");
    { const std::string e = verifyFrames(p); if (!e.empty()) return fail(e); } // (49.6: its spectra and impulses)
    { // (spec 69) its declared delay: a knob it has, 0 to LATE_MS ms
        const Prog::Late& L = p.late;
        if (L.bad || L.k < -1 || L.k >= (p.version >= 4 ? NKNOB : 4) || !std::isfinite(L.lo) || !std::isfinite(L.hi) || L.lo < 0 || L.hi < 0 || L.lo > LATE_MS || L.hi > LATE_MS)
            return fail("A LATENCY OF 0 TO 50 MS ON A KNOB");
        if (L.samples < 0 || L.samples > LATE_SAMPLES) return fail("A LATENCY OF 0 TO 256 SAMPLES"); // (74.1)
    }
    int block = 0, scalar = 0, rings = 0, curves = 0, ladders = 0, vcos = 0;
    int rate = -1; // (between BUP and BDOWN: its rate, each block instruction priced by it; -1 outside)
    int region = -1, nreg = 0; // (version 4: the SAMPLE region it is in, -1 none; how many so far)
    int lineAt[NLINE]; // (each line: -2 not used yet, -1 used outside a region, else the region using it)
    for (int& x : lineAt) x = -2;
    p.region = false;
    p.rate = false;
    const int nk = nkOf(p.version); // (version 1: K0..K63)
    for (size_t i = 0; i < p.code.size(); ++i) {
        const Ins& in = p.code[i];
        const std::string at = "STEP " + std::to_string(i + 1) + ": ";
        if (in.op >= OP_COUNT) return fail(at + "NO SUCH INSTRUCTION");
        const OpInfo& o = OPS[in.op];
        const uint8_t v[3] = { in.d, in.a, in.b };
        const Kind k[3] = { o.d, o.a, o.b };
        for (int q = 0; q < 3; ++q) {
            const int x = v[q];
            bool okq = true;
            switch (k[q]) {
            case K_NONE: okq = x == 0; break;
            case K_B: okq = x < NBUF; break;
            case K_K: okq = x < nk; break;
            case K_KW: okq = !isInput(x) && x < nk; break;
            case K_Q: okq = x < NBQ; break;
            case K_L: okq = x < int(p.lines.size()); break;
            case K_CH: okq = x < 2; break;
            case K_V: okq = x < NVEC; break;
            case K_F: okq = x < int(p.frames.size()); break;
            }
            if (!okq) return fail(at + "AN OPERAND OUT OF RANGE");
        }
        if (!std::isfinite(in.imm)) return fail(at + "A CONSTANT");
        if ((in.op == QLP || in.op == QHP || in.op == QAP || in.op == QBP) && !(in.imm >= 0.1 && in.imm <= 40)) return fail(at + "A Q OUT OF RANGE");
        if (in.op == BQ && !(in.imm == 0 || in.imm == 1)) return fail(at + "A CHANNEL IS 0 OR 1");
        if (in.f > 1) return fail(at + "A FLAG");
        if (o.since > p.version) return fail(at + "AN INSTRUCTION OF A LATER MICROCODE");
        if (o.immMax > 0 && !(in.imm >= 0 && in.imm <= double(o.immMax) && in.imm == std::floor(in.imm))) return fail(at + "A CONSTANT OUT OF RANGE");
        if (o.span > 0 && in.b + spanOf(in) > nk) return fail(at + "AN OPERAND OUT OF RANGE");
        if (in.op == BPICK && in.imm > 49) return fail(at + "A CONSTANT OUT OF RANGE");
        const bool inside = rate >= 0;
        if (in.op == SAMPLE) { // (spec 74: inside an UP, a sample of its rate at a time)
            if (region >= 0) return fail(at + "A SAMPLE REGION INSIDE A SAMPLE REGION");
            region = nreg++; p.region = true; block += rateInside(rate, o.cost); continue;
        }
        if (in.op == END) { if (region < 0) return fail(at + "AN END WITHOUT A SAMPLE"); region = -1; continue; }
        if (region >= 0) { // (what a sample at a time cannot do)
            if (in.op == NATIVE) return fail(at + "A NATIVE BLOCK IN A SAMPLE REGION");
            if (in.op == BUP || in.op == BDOWN) return fail(at + "AN UP OR DOWN IN A SAMPLE REGION");
            if (in.op == BSLIDE) return fail(at + "A CONTROL RAMP IN A SAMPLE REGION");
            if (in.op == BSIDE || in.op == BCLOCK || in.op == BRECV || in.op == BSEND) return fail(at + "THE KEY OR THE CLOCK IN A SAMPLE REGION");
            if (o.d == K_V || o.a == K_V || o.b == K_V) return fail(at + "A VECTOR IN A SAMPLE REGION");
            if (isFrameOp(in.op)) return fail(at + "A SPECTRUM IN A SAMPLE REGION");
        }
        { // (a line used inside a region is that region's alone)
            const int ln = (in.op == DTAP || in.op == DCUBIC) ? in.b : in.op == DWRITE ? in.d : (in.op == DLOOP || in.op == BCOMB) ? (int(in.imm) & 3) : -1;
            if (ln >= 0 && ln < NLINE) {
                if (lineAt[ln] != -2 && lineAt[ln] != region) return fail(at + "A LINE IN AND OUT OF A SAMPLE REGION");
                lineAt[ln] = region;
            }
        }
        if (in.op == NATIVE) {
            if (inside) return fail(at + "A NATIVE BLOCK BETWEEN UP AND DOWN");
            if (in.d + 1 >= NBUF || in.a + 1 >= NBUF || in.b + 3 >= nk) return fail(at + "AN OPERAND OUT OF RANGE");
            if (!(in.imm >= 0 && in.imm < double(p.natives.size()) && in.imm == std::floor(in.imm))) return fail(at + "NO SUCH NATIVE BLOCK");
            if (in.f) return fail(at + "A FLAG");
            block += nativeCost(p.natives[size_t(in.imm)]);
            continue;
        }
        const int iq = int(in.imm);
        if ((in.op == DLOOP || in.op == BCOMB) && (iq & 3) >= int(p.lines.size())) return fail(at + "A LINE IT DID NOT ASK FOR");
        if (in.op == BCOMB && (iq >> 8) > 2) return fail(at + "A CONSTANT OUT OF RANGE");
        if (in.op == BSVF && ((iq >> 8) & 7) > 4) return fail(at + "A CONSTANT OUT OF RANGE");
        if (in.op == BCHASE && (iq >> 4) > 2) return fail(at + "A CONSTANT OUT OF RANGE");
        if (in.op == BRING && ++rings > NRING) return fail(at + "TWO SHORT LINES AT MOST");
        if (in.op == BCLEAN && ++curves > NCLEAN) return fail(at + std::to_string(NCLEAN) + " HARD CURVES AT MOST");
        if ((in.op == BLADDER || in.op == BPOLES) && ++ladders > NCLEAN) return fail(at + std::to_string(NCLEAN) + " LADDERS AT MOST");
        if (in.op == BVCO && ++vcos > NCLEAN) return fail(at + std::to_string(NCLEAN) + " OSCILLATORS AT MOST");
        if (in.op == TREAD && ((iq & 3) >= int(p.tables.size()) || (iq >> 4) > 2)) return fail(at + ((iq >> 4) > 2 ? "A CONSTANT OUT OF RANGE" : "A TABLE IT DID NOT ASK FOR"));
        if (in.op == BUP) {
            // (74.1: UPs side by side at one rate, a signal each; the instructions they are for come after the last)
            if (inside && !(p.code[i - 1].op == BUP && iq == rate)) return fail(at + "AN UP INSIDE AN UP");
            if (iq > 0 && p.version < 4) return fail(at + "A RATE OF A LATER MICROCODE");
            rate = iq; p.rate = p.rate || iq > 0; block += ratePrice(iq); continue;
        }
        if (in.op == BDOWN) {
            const bool beside = !inside && i > 0 && p.code[i - 1].op == BDOWN; // (74.1: DOWNs side by side)
            if (!inside && !beside) return fail(at + "A DOWN WITHOUT AN UP");
            if (iq != (beside ? int(p.code[i - 1].imm) : rate)) return fail(at + "A DOWN AT ANOTHER RATE THAN ITS UP");
            rate = -1; block += ratePrice(iq); continue;
        }
        if (inside && (in.op == DTAP || in.op == DCUBIC || in.op == DWRITE || in.op == DLOOP || in.op == BCOMB)) return fail(at + "A LINE BETWEEN UP AND DOWN");
        // (the KEY and the clock run at the song's rate, a sample of theirs a sample; a vector's lanes are priced once)
        if (inside && in.op == BSLIDE) return fail(at + "A CONTROL RAMP BETWEEN UP AND DOWN");
        if (inside && (in.op == BSIDE || in.op == BCLOCK || in.op == BRECV || in.op == BSEND)) return fail(at + "THE KEY OR THE CLOCK BETWEEN UP AND DOWN");
        if (inside && (o.d == K_V || o.a == K_V)) return fail(at + "A VECTOR BETWEEN UP AND DOWN");
        if (o.d == K_V && in.f) return fail(at + "A FLAG");
        if (isFrameOp(in.op)) { // (49.6: priced by its spectrum's size, or its impulse's length; at the song's rate)
            if (inside) return fail(at + "A SPECTRUM BETWEEN UP AND DOWN");
            std::string e;
            const int c = frameCost(p, i, e);
            if (c < 0) return fail(at + e);
            block += c;
            continue;
        }
        if (in.op >= VBANK && in.op <= VLANE && in.op != VLANE) continue; // (priced by its lanes, below)
        if (region >= 0) { block += rateInside(rate, o.cost + REGION_STEP); continue; } // (a sample at a time: each sample, a scalar too)
        (o.scalar ? scalar : block) += o.scalar ? o.cost : rateInside(rate, o.cost);
    }
    if (rate >= 0) return fail("AN UP WITHOUT A DOWN");
    if (region >= 0) return fail("A SAMPLE WITHOUT AN END");
    block += linePrice(secs); // (version 4: more than LINE_FREE seconds of lines, priced by their size)
    std::vector<uint8_t> lanes;
    const int vc = vecLanes(p, lanes);
    if (vc < 0) return fail(p.error);
    block += vc;
    p.vec = false;
    for (uint8_t n : lanes) p.vec = p.vec || n > 0;
    if (p.automation > 0) scalar *= CHUNK / p.automation;
    p.cost = block + (scalar + SCALAR_PER_CYCLE - 1) / SCALAR_PER_CYCLE;
    if (p.cost > capacity) return fail("OVER BUDGET: " + std::to_string(p.cost) + " CYCLES");
    uint64_t h = 1469598103934665603ull;
    h = fnv(h, &p.version, sizeof p.version);
    if (p.automation) h = fnv(h, &p.automation, sizeof p.automation);
    for (const Ins& in : p.code) { const uint8_t b5[5] = { in.op, in.d, in.a, in.b, in.f }; h = fnv(h, b5, 5); h = fnv(h, &in.imm, sizeof in.imm); }
    for (double s : p.lines) h = fnv(h, &s, sizeof s);
    h = fnv(h, p.init, sizeof p.init);
    for (const std::string& nm : p.natives) { h = fnv(h, nm.data(), nm.size()); h = fnv(h, "", 1); }
    for (const Prog::Table& t : p.tables) { h = fnv(h, &t.frames, sizeof t.frames); h = fnv(h, t.data->data(), t.data->size() * sizeof(float)); }
    h = frameHash(p, h);
    if (p.late.k >= 0 || p.late.lo > 0) { h = fnv(h, &p.late.k, sizeof p.late.k); h = fnv(h, &p.late.lo, sizeof p.late.lo); h = fnv(h, &p.late.hi, sizeof p.late.hi); } // (none: the hash as before)
    if (p.late.samples > 0) h = fnv(h, &p.late.samples, sizeof p.late.samples);
    p.aux = 0;
    for (const Ins& in : p.code) if (in.op == BSEND && in.imm >= 8) p.aux |= 1u << (int(in.imm) - 8);
    p.hash = h;
    p.latency = frameLatency(p);
    p.error.clear();
    p.ok = true;
    return true;
}

Prog fromJson(const Json& j) {
    Prog p;
    p.version = j["mc"].integer(VERSION);
    if (j.has("automation")) {
        const double step = j["automation"].num();
        p.automation = j["automation"].str("") == "step" ? Prog::STEP : step == 16 ? 16 : step == 32 ? 32 : -2;
    }
    p.name = j["name"].str("USER");
    if (p.name.size() > 24) p.name.resize(24);
    p.wide = j["wide"].integer(0) != 0;
    const Json& ls = j["lines"];
    if (ls.isArray()) {
        if (ls.items().size() > size_t(NLINE)) { p.error = "TOO MANY LINES"; return p; }
        for (const Json& l : ls.items()) p.lines.push_back(l.num(0));
    }
    const Json& nat = j["natives"];
    if (nat.isArray()) {
        if (nat.items().size() > size_t(NNAT)) { p.error = "TOO MANY NATIVE BLOCKS"; return p; }
        for (const Json& x : nat.items()) p.natives.push_back(x.str(""));
    }
    const Json& tabs = j["tables"];
    if (tabs.isArray()) {
        if (tabs.items().size() > size_t(NTAB)) { p.error = "TOO MANY TABLES"; return p; }
        for (const Json& t : tabs.items()) { // [points...] or { frames, data: [points...] }
            const Json& pts = t.isArray() ? t : t["data"];
            Prog::Table tb;
            tb.frames = t.isArray() ? 1 : t["frames"].integer(1);
            auto v = std::make_shared<std::vector<float>>();
            if (pts.isArray()) {
                if (pts.items().size() > size_t(TAB_POINTS)) { p.error = "TOO MUCH TABLE MEMORY"; return p; }
                v->reserve(pts.items().size());
                for (const Json& x : pts.items()) v->push_back(float(x.num(0)));
            }
            tb.data = v;
            p.tables.push_back(tb);
        }
    }
    framesFromJson(p, j); // (49.6)
    const Json& late = j["late"]; // (spec 69) ms, or { k, lo, hi }; (74.1) or { samples }, alone or with them
    if (late.isNumber()) p.late.lo = p.late.hi = late.num(0);
    else if (late.isObject()) {
        if (late.has("samples")) { const double n = late["samples"].num(-1); p.late.samples = n >= 0 && n <= LATE_SAMPLES && n == std::floor(n) ? int(n) : -1; }
        if (late.has("k") || !late.has("samples")) { const double k = late["k"].num(-2); p.late.k = k >= 0 && k < NKNOB && k == std::floor(k) ? int(k) : -2; p.late.lo = late["lo"].num(-1); p.late.hi = late["hi"].num(-1); }
    } else if (!late.isNull()) p.late.bad = true;
    const Json& init = j["init"];
    if (init.isArray()) for (size_t i = 0; i < std::min(init.items().size(), size_t(NK)); ++i) p.init[i] = init[i].num(0);
    const Json& code = j["code"];
    if (code.isArray()) {
        if (code.items().size() > size_t(MAXCODE)) { p.error = "TOO LONG"; return p; }
        for (const Json& c : code.items()) {
            Ins in;
            const int op = c[size_t(0)].isString() ? opIndex(c[size_t(0)].str()) : c[size_t(0)].integer(-1);
            if (op < 0 || op >= OP_COUNT) { p.error = "NO SUCH INSTRUCTION"; return p; }
            in.op = uint8_t(op);
            auto operand = [&](size_t q) { const double x = c[q].num(0); return uint8_t(x >= 0 && x <= 255 ? int(x) : 255); };
            in.d = operand(1); in.a = operand(2); in.b = operand(3);
            in.imm = c[size_t(4)].num(0);
            in.f = c[size_t(5)].integer(0) ? 1 : 0;
            p.code.push_back(in);
        }
    }
    verify(p);
    return p;
}

bool Machine::load(const Prog& p, double rate) {
    pr = p;
    live = false;
    if (!pr.ok) { pr.code.clear(); pr.lines.clear(); pr.natives.clear(); }
    dec.reserve(pr.code.size());
    prepare(rate); // (decoded and reset there)
    return pr.ok;
}

void Machine::prepare(double rate) {
    srate = rate;
    // (a line at least a chunk long: a tap reads up to a chunk past where the line was written, and wraps once)
    for (int i = 0; i < NLINE; ++i) L[i].buf.assign(i < int(pr.lines.size()) ? std::max(size_t(pr.lines[size_t(i)] * srate), size_t(CHUNK)) + 4 : 0, 0.f);
    for (int i = 0; i < NNAT; ++i) N[i] = i < int(pr.natives.size()) ? makeNative(pr.natives[size_t(i)], srate) : nullptr;
    vn.clear(); vat.clear(); vst.clear(); V.clear();
    if (pr.ok && pr.vec) { // (49.4) the vector registers and each vector instruction's memory
        vecLanes(pr, vn);
        vat.assign(pr.code.size(), 0);
        size_t w = 0;
        for (size_t i = 0; i < pr.code.size(); ++i) { vat[i] = uint32_t(w); w += size_t(vecState(pr.code[i], vn[i])); }
        vst.assign(w, 0.0);
        V.assign(size_t(NVEC * NLANE * CHUNK), 0.0);
    }
    rat.clear(); rmem.clear();
    if (pr.ok && pr.rate) { // (spec 74) each BUP and BDOWN at a rate but x2: its half-bands' memory
        rat.assign(pr.code.size(), 0);
        size_t w = 0;
        for (size_t i = 0; i < pr.code.size(); ++i) if ((pr.code[i].op == BUP || pr.code[i].op == BDOWN) && pr.code[i].imm > 0) { rat[i] = uint32_t(w); w += RMEM; }
        rmem.assign(w, 0.0);
    }
    { bool any = false; for (const Ins& in : pr.code) any = any || in.op == BRING; ring.assign(any ? size_t(RING) : 0, 0.f); }
    { size_t n = 0, l = 0, v = 0; for (const Ins& in : pr.code) { n += in.op == BCLEAN; l += in.op == BLADDER || in.op == BPOLES; v += in.op == BVCO; } clean.assign(n, Near()); ends.assign(l, Twice()); edges.assign(v, Corner()); }
    fm = makeFrames(pr, srate); // (49.6) its spectra and convolutions
    decode(); // (the native blocks remade, the vectors' memory: their places)
    reset();
}

void Machine::reset() {
    glideEnd();
    for (Osc& o : osc) o.met = false;
    std::memset(B, 0, sizeof B);
    std::memset(S, 0, sizeof S);
    std::fill(auxOut + 8, auxOut + 16, 0.f);
    std::memcpy(K, pr.init, sizeof K);
    for (auto& q : Q) { q = Biquad(); }
    for (auto& l : L) { std::fill(l.buf.begin(), l.buf.end(), 0.f); l.w = 0; }
    if (nring > 0) std::fill(ring.begin(), ring.end(), 0.f);
    for (uint32_t& w : ringAt) w = 0;
    for (Near& c : clean) c.reset();
    for (Twice& e : ends) e.reset();
    for (Corner& e : edges) e = Corner();
    for (auto& x : N) if (x) x->reset();
    std::fill(vst.begin(), vst.end(), 0.0);
    std::fill(V.begin(), V.end(), 0.0);
    std::fill(rmem.begin(), rmem.end(), 0.0);
    tick = 0; mlo = 0;
    if (fm) resetFrames(*fm);
    for (Dec& x : dec) x.c[0] = std::numeric_limits<double>::quiet_NaN(); // (nothing worked out yet)
    fresh = true;
    since = 0;
}

namespace {
// the same registers, whatever its number (an immediate may name some)
bool sameReach(const Ins& x, const Ins& y) {
    int r[2][16], w[2][16], nr[2], nw[2];
    blockAccess(x, r[0], nr[0], w[0], nw[0]);
    blockAccess(y, r[1], nr[1], w[1], nw[1]);
    return spanOf(x) == spanOf(y) && nr[0] == nr[1] && nw[0] == nw[1] && std::equal(r[0], r[0] + nr[0], r[1]) && std::equal(w[0], w[0] + nw[0], w[1]);
}
}

uint64_t shapeOf(const Prog& p) {
    uint64_t h = 1469598103934665603ull;
    for (const Ins& in : p.code) {
        const uint8_t q[5] = { in.op, in.d, in.a, in.b, in.f }; h = fnv(h, q, sizeof q);
        int rd[16], wr[16], nr = 0, nw = 0; blockAccess(in, rd, nr, wr, nw);
        const int span = spanOf(in); h = fnv(h, &span, sizeof span); h = fnv(h, rd, sizeof(int) * size_t(nr));
        if (in.op == BRECV || in.op == BSEND) h = fnv(h, &in.imm, sizeof in.imm);
    }
    for (const Prog::Table& t : p.tables) h = fnv(h, t.data->data(), t.data->size() * sizeof(float));
    return h;
}

bool Machine::retune(const Prog& p) {
    if (!live || !pr.ok || p.hash == pr.hash) return live && pr.ok;
    if (p.hash == refused) return false;
    refused = p.hash;
    if (!liveOk(p) || p.rate || pr.rate || p.code.size() != pr.code.size() || p.tables.size() != pr.tables.size()) return false;
    for (size_t i = 0; i < p.code.size(); ++i) {
        const Ins &x = pr.code[i], &y = p.code[i];
        if (x.op != y.op || x.d != y.d || x.a != y.a || x.b != y.b || x.f != y.f) return false;
        // (an immediate that names registers, as a block's second operand: the same, or it is another patch)
        if (x.imm != y.imm && !sameReach(x, y)) return false;
    }
    for (size_t i = 0; i < p.tables.size(); ++i) if (pr.tables[i].data != p.tables[i].data && *pr.tables[i].data != *p.tables[i].data) return false;
    // What a knob moves goes there over GLIDE seconds, as long as the page takes to say the next place it is at, so a
    // turned knob is one movement and not a stair. A switch, a count and a place in a list (small whole numbers, and what
    // a sequencer reads as its switches) are there at once, and so is what the program itself writes
    bool jump[NK] = {};
    for (int j = 0; j < nkw; ++j) jump[kw[j]] = true;
    for (const Ins& in : p.code) if (in.op == BPICK || in.op == BSTEP) for (int q = 0, n = spanOf(in); q < std::max(1, n) && in.b + q < NK; ++q) if (p.init[in.b + q] == std::floor(p.init[in.b + q])) jump[in.b + q] = true;
    const auto whole = [](double v) { return v == std::floor(v) && std::fabs(v) <= 16; };
    bool again = false;
    int n = 0;
    for (size_t i = 0; i < p.code.size(); ++i) {
        const double from = pr.code[i].imm, to = p.code[i].imm;
        if (from == to) continue;
        if (OPS[p.code[i].op].immMax > 0 || p.code[i].op == KNOTE) { pr.code[i].imm = to; again = true; continue; }
        if (n >= GLIDES) { pr.code[i].imm = to; again = true; continue; }
        gl[n++] = { int(i), from, to, whole(from) && whole(to) };
    }
    for (int r = 0; r < NK; ++r) {
        if (pr.init[r] == p.init[r]) continue;
        pr.init[r] = p.init[r];
        if (n >= GLIDES) { if (!isInput(r) && r >= KIN) K[r] = p.init[r]; continue; }
        if (!isInput(r) && r >= KIN) gl[n++] = { -1 - r, K[r], p.init[r], jump[r] || (whole(K[r]) && whole(p.init[r])) };
    }
    // (a register still on its way from the last turn, whose knob rests now: on to where it was going)
    for (int j = 0; j < glides; ++j) {
        const Glide& o = old[j];
        bool met = false; for (int q = 0; q < n && !met; ++q) met = gl[q].at == o.at;
        if (!met && o.at < 0 && n < int(std::size(gl)) && pr.init[-1 - o.at] == o.to) gl[n++] = { o.at, K[-1 - o.at], o.to, false };
    }
    pr.hash = p.hash; pr.cost = p.cost;
    if (again) decode();
    std::copy(gl, gl + n, old);
    glides = n; gone = 0; wait = 0;
    glideStep();
    return true;
}

// (JUICE) an oscillator that is heard runs free: from wherever it was when the key went down, a few cents its own way and
// wandering a few more. One slower than can be heard keeps time. HZ its pitch at PIT 0; what its pace is times
double Machine::wander(Osc& o, int which, double hz, double pit, double& ph) {
    const auto next = [&] { o.s = o.s * 1664525u + 1013904223u; return double(o.s >> 8) / double(1 << 23) - 1; };
    if (o.met && --o.left > 0) return o.pace;
    const bool heard = std::fabs(hz * pow2(pit)) > 25;
    if (!o.met) {
        o.met = true; o.s = ((salt + 1) * 2654435761u) ^ ((uint32_t(which) + 1) * 2246822519u); next();
        o.off = next(); o.y = next(); o.aim = next(); o.turn = 0;
        const double at = 0.5 + 0.5 * next(); if (heard && at < 1) ph = at;
    }
    if (--o.turn <= 0) { o.aim = next(); o.turn = int(0.5 * hertz / 64); }
    o.y += (o.aim - o.y) * (2.5 * 64 / hertz);
    o.left = 64; // (samples)
    return o.pace = heard ? 1 + juice * (0.0045 * o.off + 0.0030 * o.y) : 1; // (eight cents and five, at the most)
}

// the next step of what is on its way, every GLIDE_EVERY samples
void Machine::glideStep() {
    if (++gone > GLIDE_STEPS) gone = GLIDE_STEPS;
    const double t = double(gone) / GLIDE_STEPS;
    for (int j = 0; j < glides; ++j) {
        const Glide& g = gl[j];
        const double v = g.now || gone == GLIDE_STEPS ? g.to : g.from + (g.to - g.from) * t;
        if (g.at < 0) { K[-1 - g.at] = v; continue; }
        const Ins* in = &pr.code[size_t(g.at)];
        pr.code[size_t(g.at)].imm = v;
        if (in->op == BSET) cst[g.at] = v;
        for (Dec& x : dec) if (x.in == in) x.imm = v;
    }
    for (Dec& x : dec) x.c[0] = std::numeric_limits<double>::quiet_NaN();
    fresh = true;
    if (gone == GLIDE_STEPS) glides = 0;
}
// all of it where it was going (a note begins there)
void Machine::glideEnd() { if (glides > 0) { gone = GLIDE_STEPS; glideStep(); } }

// ---- decoding (docs/STELLATE88.md 49.5). Nothing allocated (bindLive decodes on the audio thread, into the room
// reserveLive made). What each instruction reads and writes of the scalar registers and the biquads' designs (a
// biquad's design is resource NK + q) decides what may be hoisted: a scalar instruction of the pure kinds whose result
// has no other writer and no reader before it, its operands inputs, constants or results hoisted before it. Run at the
// chunk's start, it gives every reader what it gave in its place; run only when what it follows has moved, the same.
namespace {
constexpr int NRES = NK + NBQ;
// an instruction's scalar reads and writes (resources), by its kinds and span; false when the op is not one this
// knows (an instruction added later: every register taken as read, so nothing it might read is hoisted past it)
// of a run of scalar registers from K b (OpInfo::span), how many it writes: its memory; the rest are its settings, read
int kept(int op) {
    switch (op) {
    case BVCO: case BLPG: case BFUNC: return 3;
    case BLADDER: case BPOLES: return 5;
    case BPHASER: return 13;
    case BRING: return 5;
    case BCHASE: return 6;
    case BFOLD: case BSLEW: return 1;
    case BSH: return 2;
    case BSTEP: return 6;
    case BPICK: return 0;
    case BDRIFT: return 4;
    case DLOOP: case BCOMB: return 1;
    case BSVF: return 2;
    case BDIODE: return 5;
    case BUP: return 12;
    case BDOWN: return 13;
    case BENV: return 1;
    case BCLOCK: return 4;
    case VBANK: case VENV: return 0; // (their settings: their memory is their own, in vst)
    case FBAND: case FMORPH: return 0; // (49.6: their settings; a spectrum's memory is its own, in FrameMem)
    default: return 99;
    }
}
bool access(const Ins& in, int* rd, int& nr, int* wr, int& nw) {
    nr = nw = 0;
    const OpInfo& o = OPS[in.op];
    const uint8_t v[3] = { in.d, in.a, in.b };
    const Kind k[3] = { o.d, o.a, o.b };
    for (int q = 0; q < 3; ++q) {
        if (k[q] == K_K) rd[nr++] = v[q];
        else if (k[q] == K_KW) { if (!o.scalar || q > 0 || in.op == KIFNEG || in.op == KSEL) rd[nr++] = v[q]; wr[nw++] = v[q]; }
        else if (k[q] == K_Q && q == 0) wr[nw++] = NK + v[q];
        else if (k[q] == K_Q) rd[nr++] = NK + v[q];
    }
    if (o.span > 0) for (int j = 1, n = spanOf(in); j < n && in.b + j < NK; ++j) { rd[nr++] = in.b + j; if (j < kept(in.op)) wr[nw++] = in.b + j; }
    if (in.op == NATIVE) for (int j = 1; j < 4 && in.b + j < NK; ++j) rd[nr++] = in.b + j;
    if (in.op == VMIX && in.imm != 0) for (int j = 1; j < NLANE && in.b + j < NK; ++j) rd[nr++] = in.b + j; // (a pan a lane)
    return in.op < OP_COUNT; // (KNOWN: the ops this analysis knows)
}
// the scalar instructions that may be hoisted: a pure function of their operands (and, for a biquad's design, the rate)
bool pure(int op) {
    switch (op) {
    case KSET: case KMOV: case KADD: case KSUB: case KMUL: case KDIV: case KMIN: case KMAX: case KADDI: case KMULI:
    case KCMP: case KPOW: case KSIN: case KFLOOR: case KLEN: case KNOTE: case QLP: case QHP: case QAP: case KFN: case QBP: case QVAR: return true;
    default: return false;
    }
}
} // namespace

void Machine::decode() {
    const bool one = live;
    dec.clear();
    ncold = 0; nkw = 0; qused = 0; nring = 0;
    for (const Ins& in : pr.code) nring += in.op == BRING;
    std::memset(coldK, 0, sizeof coldK);
    if (!pr.ok) return;
    const int n = int(pr.code.size());
    // each resource: its writers (and whether all are of the pure kinds), its first and last writer, its first access
    int writers[NRES] = {}, firstW[NRES], lastW[NRES], firstAcc[NRES];
    bool allPure[NRES], firstIsWrite[NRES] = {}, cand[NRES];
    for (int r = 0; r < NRES; ++r) { firstW[r] = firstAcc[r] = MAXCODE; lastW[r] = -1; allPure[r] = true; }
    bool known = true;
    int rd[48], wr[24], nrd = 0, nwr = 0; // (VMIX panned reads a run of 32)
    for (int i = 0; i < n; ++i) {
        const Ins& in = pr.code[size_t(i)];
        known = access(in, rd, nrd, wr, nwr) && known;
        for (int j = 0; j < nrd; ++j) if (firstAcc[rd[j]] > i) firstAcc[rd[j]] = i; // (a read and a write in one: the read first)
        for (int j = 0; j < nwr; ++j) {
            const int r = wr[j];
            if (firstAcc[r] > i) { firstAcc[r] = i; firstIsWrite[r] = true; }
            ++writers[r]; firstW[r] = std::min(firstW[r], i); lastW[r] = i;
            if (!pure(in.op) || nwr != 1) allPure[r] = false;
        }
        if (OPS[in.op].b == K_Q) qused |= uint16_t(1u << in.b);
        if (OPS[in.op].d == K_Q) qused |= uint16_t(1u << in.d);
    }
    for (int r = KIN; r < NK; ++r) if ((writers[r] > 0 || !known) && !isInput(r)) kw[nkw++] = uint8_t(r);
    if (!known) qused = 0xFFFF;
    // a resource is hoisted with its writers when they are all pure, it is written before it is read, each writer's
    // operands are inputs, constants or hoisted resources written before it, and every reader not hoisted comes after
    // its last writer (it reads what the chunk's start worked out); settled by going round until nothing changes
    for (int r = 0; r < NRES; ++r) cand[r] = known && r >= KIN && writers[r] > 0 && allPure[r] && firstIsWrite[r];
    const auto dst = [&](const Ins& in) { return OPS[in.op].d == K_Q ? NK + in.d : int(in.d); };
    for (bool moved = true; moved;) {
        moved = false;
        for (int i = 0; i < n; ++i) {
            const Ins& in = pr.code[size_t(i)];
            access(in, rd, nrd, wr, nwr);
            const bool up = pure(in.op) && nwr == 1 && cand[wr[0]];
            if (up) {
                for (int j = 0; j < nrd; ++j) {
                    const int r = rd[j];
                    if (r < KIN || writers[r] == 0 || (cand[r] && firstW[r] < i)) continue;
                    cand[wr[0]] = false; moved = true; break;
                }
            } else {
                for (int j = 0; j < nrd; ++j) if (cand[rd[j]] && i <= lastW[rd[j]]) { cand[rd[j]] = false; moved = true; }
            }
        }
    }
    bool hoisted[MAXCODE] = {};
    bool replay = false;
    uint16_t triggers = 0;
    uint16_t maskOf[NRES] = {}, insMask[MAXCODE] = {};
    for (int i = 0; i < n; ++i) {
        const Ins& in = pr.code[size_t(i)];
        if (!pure(in.op) || !cand[dst(in)]) continue;
        access(in, rd, nrd, wr, nwr);
        uint16_t m = maskOf[wr[0]]; // (rerun whenever an earlier writer of its register is)
        for (int j = 0; j < nrd; ++j) m |= rd[j] < KIN ? uint16_t(1u << rd[j]) : isInput(rd[j]) ? uint16_t(1u << KX) : maskOf[rd[j]];
        if (in.op == KNOTE) m |= uint16_t(in.imm == 2 ? 1u << (KIN + 2) : in.imm != 0 ? 1u << (KIN + 1) : 1u << KIN);
        if (in.op == QLP || in.op == QHP || in.op == QAP || in.op == QBP || in.op == QVAR) m |= uint16_t(1u << 4); // (designed at the rate)
        if (m == 0) m = ONCE;
        // A reused register retains only its last value between chunks. If
        // a reader can run without the writer of its intermediate value,
        // replay the pure calculation in order on any relevant change.
        for (int j = 0; j < nrd; ++j) {
            const int r = rd[j];
            if (i <= lastW[r] && (m & ~maskOf[r])) replay = true;
        }
        triggers |= m;
        hoisted[i] = true;
        insMask[i] = m;
        maskOf[wr[0]] = m;
        if (wr[0] < NK) coldK[wr[0]] = true;
    }
    // (version 4) the instructions inside a SAMPLE region: their block operands are the region's S, a sample each
    bool inReg[MAXCODE] = {};
    for (int i = 0, r = 0; i < n; ++i) {
        const int op = pr.code[size_t(i)].op;
        if (op == SAMPLE) { r = 1; continue; }
        if (op == END) { r = 0; continue; }
        inReg[i] = r != 0;
    }
    auto make = [&](const Ins& in, uint16_t m) {
        Dec x;
        const OpInfo& o = OPS[in.op];
        const bool rg = inReg[&in - pr.code.data()];
        struct Reg { Machine* me; bool rg; double* operator[](int r) const { return rg ? &me->S[r] : me->B[r]; } } R { this, rg };
        x.op = in.op; x.f = in.f; x.mask = m; x.in = &in; x.imm = in.imm;
        x.ka = o.a == K_K || o.a == K_KW ? &K[in.a] : &zero;
        x.kb = o.b == K_K || o.b == K_KW ? &K[in.b] : &zero;
        x.kd = &K[in.d < NK ? in.d : 0];
        x.a = o.a == K_B ? R[in.a] : nullptr;
        x.b = o.b == K_B ? R[in.b] : nullptr;
        x.d = !o.scalar && o.d == K_B ? R[in.d] : nullptr;
        const int q = o.immMax > 0 ? int(in.imm) : 0;
        switch (in.op) {
        case BPHASE: case BGLIDE: case BNOISE: x.k = &K[in.a]; break;
        case BLAG: x.k = &K[in.b]; break;
        case QLP: case QHP: case QAP: case QBP: case QVAR: x.p = &Q[in.d]; break;
        case BQ: x.p = &Q[in.b]; break;
        case BQGATE: x.p = &Q[in.b]; x.x[0] = R[q & 15]; break;
        case DCUBIC: case DTAP: x.p = &L[in.b]; break;
        case DWRITE: x.p = &L[in.d]; break;
        case NATIVE: x.p = N[int(in.imm)].get(); x.x[0] = R[in.a + 1]; x.x[1] = R[in.d + 1]; x.k = &K[in.b]; break;
        case BVCO: for (const Ins* p = pr.code.data(); p < &in; ++p) x.n += p->op == BVCO; x.p = &edges[x.n]; x.x[0] = R[(q >> 4) & 15]; x.x[1] = R[(q >> 8) & 15]; x.x[2] = R[(q >> 12) & 15]; break;
        case BCLEAN: for (const Ins* p = pr.code.data(); p < &in; ++p) x.n += p->op == BCLEAN; x.p = &clean[x.n]; break;
        case BSTEP: x.x[0] = R[q & 15]; x.x[1] = R[(q >> 4) & 15]; break;
        case BFOLD: case BSH: case BLPG: x.x[0] = R[q & 15]; break;
        case DLOOP: case BCOMB: x.p = &L[q & 3]; x.x[0] = R[(q >> 4) & 15]; break;
        case BPOLES: x.x[2] = R[(q >> 8) & 15]; [[fallthrough]];
        case BLADDER: for (const Ins* p = pr.code.data(); p < &in; ++p) x.n += p->op == BLADDER || p->op == BPOLES; x.p = &ends[x.n]; [[fallthrough]];
        case BPHASER: case BRING: case BSVF: case BDIODE: x.x[0] = R[q & 15]; x.x[1] = R[(q >> 4) & 15];
            if (in.op == BRING) for (const Ins* p = pr.code.data(); p < &in; ++p) x.n += p->op == BRING;
            break;
        case TREAD: x.p = &pr.tables[size_t(q & 3)]; break;
        case BUP: case BDOWN: { // (spec 74) a rate but x2: its memory
            const size_t at = size_t(&in - pr.code.data());
            if (in.imm > 0 && at < rat.size() && rat[at] + RMEM <= rmem.size()) x.p = &rmem[rat[at]];
            break;
        }
        case BCHASE: case BSEL: x.x[0] = R[q & 15]; break;
        case VBANK: case VENV: case VMUL: case VROT: case VMIX: case VLANE: { // (49.4) its lanes and its memory
            const size_t at = size_t(&in - pr.code.data());
            x.n = at < vn.size() ? vn[at] : 0;
            x.p = at < vat.size() && vat[at] < vst.size() ? &vst[vat[at]] : nullptr;
            if (in.op == VMIX) x.x[1] = in.d + 1 < NBUF ? R[in.d + 1] : nullptr;
            break;
        }
        default: break;
        }
        if (o.span > 0) x.k = &K[in.b];
        return x;
    };
    // (between BUP and BDOWN: twice the samples, at twice the rate)
    uint8_t osOf[MAXCODE] = {};
    hasOs = false; upShift = 0;
    for (int i = 0, in2 = 0; i < n; ++i) {
        const Ins& ci = pr.code[size_t(i)];
        if (ci.op == BUP) { const int r = std::clamp(int(ci.imm), 0, 4); hasOs = true; in2 = 1 + r; if (r <= 2) upShift = std::max(upShift, r + 1); continue; }
        if (ci.op == BDOWN) { in2 = 0; continue; }
        osOf[i] = uint8_t(in2);
    }
    auto srScaleOf = [](uint8_t os) -> double {
        static const double T[6] = { 1.0, 2.0, 4.0, 8.0, 0.5, 0.25 };
        return T[os < 6 ? os : 0];
    };
    for (int i = 0; i < n; ++i) if (hoisted[i]) { dec.push_back(make(pr.code[size_t(i)], replay ? triggers : insMask[i])); dec.back().os = osOf[i]; dec.back().srScale = srScaleOf(osOf[i]); }
    ncold = int(dec.size());
    for (int i = 0; i < n; ++i) if (!hoisted[i]) { dec.push_back(make(pr.code[size_t(i)], 0)); dec.back().os = osOf[i]; dec.back().srScale = srScaleOf(osOf[i]); }
    // (version 4) each SAMPLE region: where its END is, and what it copies in and out each sample. In: a register it
    // reads and never writes. Out: every register it writes (a read of one before its write is the region's own, a sample old)
    regs.clear();
    for (size_t j = size_t(ncold); j < dec.size(); ++j) {
        if (dec[j].op != SAMPLE) continue;
        Region rg;
        size_t e = j + 1;
        while (e < dec.size() && dec[e].op != END) ++e;
        rg.end = e;
        bool rdB[NBUF] = {}, wrB[NBUF] = {};
        int brd[8], bwr[2], nbr = 0, nbw = 0;
        for (const Ins* ip = dec[j].in + 1; ip < pr.code.data() + n && ip->op != END; ++ip) {
            blockAccess(*ip, brd, nbr, bwr, nbw);
            for (int q = 0; q < nbr; ++q) rdB[brd[q]] = true;
            for (int q = 0; q < nbw; ++q) wrB[bwr[q]] = true;
        }
        for (int r = 0; r < NBUF; ++r) { if (rdB[r] && !wrB[r]) rg.in[rg.nin++] = uint8_t(r); if (wrB[r]) rg.out[rg.nout++] = uint8_t(r); }
        dec[j].imm = double(regs.size());
        regs.push_back(rg);
    }
    if (one && !hasOs) { // (not with BUP: a block register there holds two numbers)
        // (a voice run LIVE, a sample a call: a block register is one number) a block register filled with a scalar
        // (BK), a constant (BSET) or one of those copied (BMOV) is not filled: its readers, up to its next write, read
        // the number where it is kept. And an instruction of the plain kinds (sums, products, the shapers) whose
        // operands all hold through the call is worked out with the hoisted, when they move, into a number of its own.
        // Never into B0 or B1 (the output), never a register read before it is written at the next call. What holds:
        // an input, a constant, a scalar no instruction left writes (a hoisted result), a number so worked out
        bool hotK[NK] = {};
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            access(*dec[j].in, rd, nrd, wr, nwr);
            for (int q = 0; q < nwr; ++q) if (wr[q] < NK) hotK[wr[q]] = true;
        }
        const double* const b0 = &B[0][0];
        const auto reg = [&](const double* ptr) { return ptr >= b0 && ptr < b0 + NBUF * CHUNK ? int((ptr - b0) / CHUNK) : -1; };
        // what a pointer that holds through the call follows (its mask), or 0: it does not hold
        const auto holds = [&](const double* ptr) -> uint16_t {
            if (ptr == &zero) return ONCE;
            if (ptr >= K && ptr < K + NK) { const int k = int(ptr - K); return k < KIN ? uint16_t(1u << k) : isInput(k) ? uint16_t(1u << KX) : hotK[k] ? 0 : maskOf[k] ? maskOf[k] : ONCE; }
            if (ptr >= cst && ptr < cst + MAXLIVE) return cmask[ptr - cst];
            return 0;
        };
        const auto reads = [&](Dec& x, const double** out[5]) {
            int c = 0;
            if (x.a) out[c++] = &x.a;
            if (x.b) out[c++] = &x.b;
            const int nx = x.op == BVCO || x.op == BPOLES ? 3 : x.op == BPHASER || x.op == BRING || x.op == BLADDER || x.op == BSTEP || x.op == BSVF || x.op == BDIODE ? 2 : x.op == BFOLD || x.op == BSH || x.op == BLPG || x.op == NATIVE || x.op == DLOOP || x.op == BCOMB || x.op == BSEL || x.op == BCHASE || x.op == BQGATE ? 1 : 0;
            for (int q = 0; q < nx; ++q) out[c++] = const_cast<const double**>(&x.x[q]);
            return c;
        };
        const auto writes = [&](const Dec& x, int out[2]) {
            int c = 0;
            if (x.d) out[c++] = reg(x.d);
            if (x.op == NATIVE) out[c++] = reg(x.x[1]);
            return c;
        };
        const auto plain = [](int op) {
            switch (op) {
            case BSET: case BK: case BMOV: case BADD: case BSUB: case BMUL: case BADDK: case BMULK: case BADDI: case BMULI:
            case BMIN: case BMAX: case BCLIP: case BABS: case BTANH: case BSAT: case BSIN: case BAND: case BOR: case BGT: case BCMP:
            case BDIV: case BFLOOR: case BROUND: case BSEL: case BFN: return true;
            default: return false;
            }
        };
        bool met[NBUF] = {}, wrapRead[NBUF] = {};
        int lastWr[NBUF];
        for (int& v : lastWr) v = -1;
        const double** rp[5];
        int wv[2];
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            const int nrp = reads(dec[j], rp), nwv = writes(dec[j], wv);
            for (int q = 0; q < nrp; ++q) { const int r = reg(*rp[q]); if (r >= 0 && !met[r]) { met[r] = true; wrapRead[r] = true; } }
            for (int q = 0; q < nwv; ++q) { met[wv[q]] = true; lastWr[wv[q]] = int(j); }
        }
        const double* alias[NBUF] = {};
        std::memset(cmask, 0, sizeof cmask);
        size_t to = size_t(ncold);
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            Dec x = dec[j];
            const int nrp = reads(x, rp), nwv = writes(x, wv);
            for (int q = 0; q < nrp; ++q) { const int r = reg(*rp[q]); if (r >= 0 && alias[r]) *rp[q] = alias[r]; }
            for (int q = 0; q < nwv; ++q) alias[wv[q]] = nullptr;
            const int r = x.d ? reg(x.d) : -1;
            if (plain(x.op) && r >= 2 && (lastWr[r] > int(j) || !wrapRead[r])) {
                uint16_t m = x.op == BSET ? ONCE : 0;
                bool ok = true;
                for (int q = 0; q < nrp && ok; ++q) { const uint16_t h = holds(*rp[q]); ok = h != 0; m |= h; }
                for (const double* kp : { x.ka, x.kb }) if (ok) { const uint16_t h = holds(kp); ok = h != 0; m |= h; }
                if (ok) {
                    const int at = int(x.in - pr.code.data());
                    if (!x.f && x.op == BK) { alias[r] = x.ka; continue; }      // (its readers read the scalar)
                    if (!x.f && x.op == BMOV) { alias[r] = x.a; continue; }     // (its readers read what it copies)
                    if (!x.f && x.op == BSET) { cst[at] = x.imm; cmask[at] = ONCE; alias[r] = &cst[at]; continue; }
                    x.d = &cst[at]; x.mask = m; cmask[at] = m; alias[r] = &cst[at]; // (worked out with the hoisted)
                }
            }
            dec[to++] = x;
        }
        dec.resize(to);
        // the ones to work out with the hoisted, into their places among them (in the program's order)
        for (size_t j = size_t(ncold); j < dec.size(); ++j) {
            if (!dec[j].mask) continue;
            const Dec t = dec[j];
            size_t ins = size_t(ncold);
            while (ins > 0 && dec[ins - 1].in > t.in) --ins;
            for (size_t q = j; q > ins; --q) dec[q] = dec[q - 1];
            dec[ins] = t;
            ++ncold;
        }
    }
    // Filters use sums of products and y + (x - y) * gain. Dispatch
    // each group together inside SAMPLE. Keep explicit float rounding
    // and independently triggered cold instructions separate.
    for (size_t j = size_t(ncold); j + 1 < dec.size(); ++j) {
        Dec& first = dec[j];
        if (first.f || !inReg[first.in - pr.code.data()]) continue;
        // SPL delay reads and writes cross from block to scalar or back.
        // Inside SAMPLE each block is one value. Dispatch the transfer
        // with its line operation, keeping the buffer visible to later uses.
        const Dec& next = dec[j + 1];
        if (!next.f && first.op == DTAP && next.op == KLAST && next.a == first.d) {
            first.op = TAP_LAST;
            ++j;
            continue;
        }
        if (!next.f && first.op == BK && next.op == DWRITE && next.a == first.d) {
            first.op = FILL_WRITE;
            ++j;
            continue;
        }
        // Saturation on a scalar takes one trip through the block clipper.
        if (first.op == BK && !next.f && next.op == BTANH && next.a == first.d &&
            j + 2 < dec.size() && !dec[j + 2].f && dec[j + 2].op == KLAST && dec[j + 2].a == next.d) {
            first.op = SATURATE;
            j += 2;
            continue;
        }
        // The SPL comparison converts a difference to a numeric flag.
        if (first.op == KSUB && next.op == KIFNEG && !next.f && j + 3 < dec.size() &&
            dec[j + 2].op == KMIN && !dec[j + 2].f && dec[j + 3].op == KMULI && !dec[j + 3].f) {
            first.op = COMPARE;
            j += 3;
            continue;
        }
        if (first.op == KMUL && next.op == KADDI && !next.f) {
            first.op = POLY_STEP;
            ++j;
            continue;
        }
        // Solve the high-pass residual, then advance an integrator.
        // These are adjacent instructions, with arbitrary register aliases.
        if (first.op == KMUL && !next.f && j + 2 < dec.size() && !dec[j + 2].f) {
            if (next.op == KADD && dec[j + 2].op == KADD) {
                first.op = MUL_ADD_ADD;
                j += 2;
                continue;
            }
            if (next.op == KSUB && dec[j + 2].op == KSUB && j + 3 < dec.size() &&
                !dec[j + 3].f && dec[j + 3].op == KMUL) {
                first.op = MUL_SUB_SUB_MUL;
                j += 3;
                continue;
            }
        }
        const bool sub = first.op == KSUB;
        const size_t k = j + (sub ? 1 : 0);
        if (k + 1 >= dec.size() || dec[k].op != KMUL || dec[k + 1].op != KADD ||
            dec[k].f || dec[k + 1].f) continue;
        first.op = sub ? SUB_MUL_ADD : MUL_ADD;
        j = k + 1;
    }
    coldUsedMask = 0;
    for (int c = 0; c < ncold; ++c) coldUsedMask |= dec[size_t(c)].mask;
    fresh = true;
}

// SPL compares the actual register values, including exact equality on switches.
static inline double compareValues(double a, double b, int mode) {
    switch (mode) {
    case 0: return a < b;
    case 1: return a <= b;
    case 2: return a == b;
    default: return a != b;
    }
}

// the program's instructions over a chunk of M samples (M 0: m of them). M is 1 for a voice run LIVE (a sample a call:
// every loop gone), CHUNK for a whole chunk (the loops a known length, vectorised), and 0 for the rest
template <int M>
void Machine::exec(Dec* it, Dec* const end, int mm, double bpm, double pos16, double inc16, int i0) {
    for (; it != end; ++it) {
        Dec& xi = *it;
        // Specialize m for compile-time constants: M==1 (SAMPLE/live) always runs 1 sample; M==CHUNK without os runs 64.
        const int m = (M == 1) ? 1 : (M == CHUNK && xi.os == 0) ? CHUNK : (inReg ? 1 : xi.os == 0 ? (M ? M : mm) : xi.os <= 3 ? (M ? M : mm) << xi.os : mlo);
        const double sr = srate * xi.srScale;
        const Ins& in = *xi.in;
        double* const d = xi.d;
        const double* const a = xi.a;
        const double* const b = xi.b;
        const double ka = *xi.ka, kb = *xi.kb, im = xi.imm;
        double& kd = *xi.kd;
        switch (xi.op) {
        case NOP: break;
        case KSET: kd = im; break;
        case KMOV: kd = ka; break;
        case KADD: kd = ka + kb; break;
        case KSUB: kd = ka - kb; break;
        case SATURATE: {
            *d = ka;
            const Dec& clip = *++it;
            *clip.d = padeTanh(float(*clip.a));
            const Dec& read = *++it;
            *read.kd = *read.a;
            break;
        }
        case COMPARE: {
            kd = ka - kb;
            const Dec& test = *++it;
            if (*test.kd < 0) *test.kd = *test.ka;
            const Dec& cap = *++it;
            *cap.kd = std::min(*cap.ka, *cap.kb);
            const Dec& scale = *++it;
            *scale.kd = *scale.ka * scale.imm;
            break;
        }
        case POLY_STEP: {
            kd = ka * kb;
            const Dec& add = *++it;
            *add.kd = *add.ka + add.imm;
            break;
        }
        case MUL_SUB_SUB_MUL: {
            kd = ka * kb;
            const Dec& first = *++it;
            *first.kd = *first.ka - *first.kb;
            const Dec& second = *++it;
            *second.kd = *second.ka - *second.kb;
            const Dec& last = *++it;
            *last.kd = *last.ka * *last.kb;
            break;
        }
        case MUL_ADD_ADD: {
            kd = ka * kb;
            const Dec& first = *++it;
            *first.kd = *first.ka + *first.kb;
            const Dec& last = *++it;
            *last.kd = *last.ka + *last.kb;
            break;
        }
        case SUB_MUL_ADD:
            kd = ka - kb;
            ++it;
            [[fallthrough]];
        case MUL_ADD: {
            const Dec& mul = *it;
            *mul.kd = *mul.ka * *mul.kb;
            const Dec& add = *++it;
            *add.kd = *add.ka + *add.kb;
            break;
        }
        case KMUL: kd = ka * kb; break;
        case KDIV: kd = kb == 0 ? 0 : ka / kb; break;
        case KMIN: kd = std::min(ka, kb); break;
        case KMAX: kd = std::max(ka, kb); break;
        case KADDI: kd = ka + im; break;
        case KMULI: kd = ka * im; break;
        case KPOW: kd = ka < 0 ? 0 : s88m::pow(ka, kb); break;
        case KSIN: kd = sin2pi(ka); break;
        case KFLOOR: kd = std::floor(ka); break;
        case KCMP: kd = compareValues(ka, kb, int(im)); break;
        case BCMP:
            if constexpr (M == 1) { *d = compareValues(*a, *b, int(im)); } else { for (int i = 0; i < m; ++i) d[i] = compareValues(a[i], b[i], int(im)); }
            break;
        case KSEL: if (kb > 0.5) kd = ka; break;
        case KIFNEG: if (kd < 0) kd = ka; break;
        case KLEN: kd = double(L[in.a].buf.size()); break;
        case KLAST: if constexpr (M == 1) { kd = a[0]; } else if (m > 0) { kd = a[m - 1]; } break;
        // (a LIVE voice's rate is its samples a cycle, its Hz harmonics: both scaled to 48 kHz first, so the biquads'
        // floor of 10 Hz is a fifth of a harmonic there and not the 10th)
        case QLP: { const double s = live ? 48000 / sr : 1; Q[in.d].lowpass(ka * s, im, sr * s); break; }
        case QHP: { const double s = live ? 48000 / sr : 1; Q[in.d].highpass(ka * s, im, sr * s); break; }
        case QAP: { const double s = live ? 48000 / sr : 1; Q[in.d].allpass(ka * s, im, sr * s); break; }
        case BSET:
            if constexpr (M == 1) { *d = im; } else { for (int i = 0; i < m; ++i) d[i] = im; }
            break;
        case BK:
            if constexpr (M == 1) { *d = ka; } else { for (int i = 0; i < m; ++i) d[i] = ka; }
            break;
        case BMOV:
            if constexpr (M == 1) { *d = *a; } else if (d != a) { std::memcpy(d, a, size_t(m) * sizeof(double)); }
            break;
        case BADD:
            if constexpr (M == 1) { *d = *a + *b; } else { for (int i = 0; i < m; ++i) d[i] = a[i] + b[i]; }
            break;
        case BSUB:
            if constexpr (M == 1) { *d = *a - *b; } else { for (int i = 0; i < m; ++i) d[i] = a[i] - b[i]; }
            break;
        case BMUL:
            if constexpr (M == 1) { *d = *a * *b; } else { for (int i = 0; i < m; ++i) d[i] = a[i] * b[i]; }
            break;
        case BADDK:
            if constexpr (M == 1) { *d = *a + kb; } else { for (int i = 0; i < m; ++i) d[i] = a[i] + kb; }
            break;
        case BMULK:
            if constexpr (M == 1) { *d = *a * kb; } else { for (int i = 0; i < m; ++i) d[i] = a[i] * kb; }
            break;
        case BADDI:
            if constexpr (M == 1) { *d = *a + im; } else { for (int i = 0; i < m; ++i) d[i] = a[i] + im; }
            break;
        case BMULI:
            if constexpr (M == 1) { *d = *a * im; } else { for (int i = 0; i < m; ++i) d[i] = a[i] * im; }
            break;
        case BMIN:
            if constexpr (M == 1) { *d = std::min(*a, *b); } else { for (int i = 0; i < m; ++i) d[i] = std::min(a[i], b[i]); }
            break;
        case BMAX:
            if constexpr (M == 1) { *d = std::max(*a, *b); } else { for (int i = 0; i < m; ++i) d[i] = std::max(a[i], b[i]); }
            break;
        case BCLIP: {
            const double c = std::fabs(im);
            if constexpr (M == 1) { *d = std::clamp(*a, -c, c); } else { for (int i = 0; i < m; ++i) d[i] = std::clamp(a[i], -c, c); }
            break;
        }
        case BABS:
            if constexpr (M == 1) { *d = std::fabs(*a); } else { for (int i = 0; i < m; ++i) d[i] = std::fabs(a[i]); }
            break;
        case BTANH:
            if constexpr (M == 1) { *d = padeTanh(float(*a)); } else { for (int i = 0; i < m; ++i) d[i] = padeTanh(float(a[i])); }
            break;
        case BSAT:
            if constexpr (M == 1) { *d = sat3(float(*a)); } else { for (int i = 0; i < m; ++i) d[i] = sat3(float(a[i])); }
            break;
        case BSIN: for (int i = 0; i < m; ++i) d[i] = sin2pi(a[i]); break;
        case BPHASE: {
            double& ph = K[in.a];
            for (int i = 0; i < m; ++i) { ph += kb; if (ph >= 1) ph -= 1; d[i] = ph; }
            if (!(ph >= 0 && ph < 1)) ph = 0; // (a huge or negative step: kept in range)
            break;
        }
        case BSLIDE: {
            // Keep the origin through all internal chunks, including a short tail.
            const double delta = kb - ka;
            for (int i = 0; i < m; ++i) d[i] = ka + delta * (double(i0 + i + 1) / renderLength);
            if (i0 + m == renderLength) { d[m - 1] = kb; K[in.a] = kb; }
            break;
        }
        case BGLIDE: {
            double& g = K[in.a];
            for (int i = 0; i < m; ++i) { g += (kb - g) * im; d[i] = g; }
            break;
        }
        case BNOISE: {
            const double v = K[in.a];
            uint32_t s = v >= 0 && v < 4294967296.0 ? uint32_t(v) : 0u;
            for (int i = 0; i < m; ++i) { s = s * 1664525u + 1013904223u; d[i] = double(s >> 8) / double(1 << 23) - 1; }
            K[in.a] = double(s);
            break;
        }
        case BLAG: {
            double& g = K[in.b];
            for (int i = 0; i < m; ++i) { g += (a[i] - g) * im; d[i] = g; }
            break;
        }
        case BQGATE: {
            Biquad& filter = Q[in.b];
            const int channel = int(im) >> 4;
            for (int i = 0; i < m; ++i) d[i] = xi.x[0][i] > 0 ? filter.run(float(a[i]), channel) : a[i];
            break;
        }
        case BQ: { Biquad& q = Q[in.b]; const int c = im != 0 ? 1 : 0; for (int i = 0; i < m; ++i) d[i] = q.run(float(a[i]), c); break; }
        case TAP_LAST:
            *d = L[in.b].tap(*a, 0);
            *(++it)->kd = *d;
            break;
        case FILL_WRITE:
            *d = ka;
            lineWrite(L[(++it)->in->d], ka);
            break;
        case DCUBIC: { const Line& l = L[in.b]; for (int i = 0; i < m; ++i) d[i] = l.cubic(a[i], size_t(i)); break; }
        case DTAP: { const Line& l = L[in.b]; for (int i = 0; i < m; ++i) d[i] = l.tap(a[i], size_t(i)); break; }
        case DWRITE: {
            Line& l = L[in.d];
            for (int i = 0; i < m; ++i) lineWrite(l, a[i]);
            break;
        }
        case NATIVE: {
            const double* a1 = xi.x[0];
            for (int i = 0; i < m; ++i) { nl[i] = float(a[i]); nr[i] = float(a1[i]); }
            if (Native* x = N[int(im)].get()) {
                float q[4];
                for (int c = 0; c < 4; ++c) q[c] = float(K[in.b + c]);
                x->run(nl, nr, m, q, bpm, pos16 + inc16 * i0, inc16);
            }
            double* d1 = xi.x[1];
            for (int i = 0; i < m; ++i) { d[i] = nl[i]; d1[i] = nr[i]; }
            break;
        }
        case BVCO: {
            const int q = int(im), wave = q & 3;
            const double* fm = xi.x[0];
            const double* sy = xi.x[1];
            const double* pw = xi.x[2];
            double* k = &K[in.b];
            Corner& late = *static_cast<Corner*>(xi.p);
            double ph = k[0], z = k[1], sp = k[2];
            double base = k[3] / sr; const double amt = k[4];
            if (juice > 0 && live && xi.n < NOSC) base *= wander(osc[xi.n], xi.n, base * hertz, a[0], ph);
            for (int i = 0; i < m; ++i) {
                const double pit = a[i], s = sy[i];
                if (!(pit == xi.c[0])) { xi.c[0] = pit; xi.c[1] = pow2(pit); } // (2^pitch: kept while the pitch holds)
                double inc = (pit == 0 ? base : base * xi.c[1]) * (1 + fm[i] * amt), w = pw[i];
                if (!(inc <= 0.5)) inc = 0.5;
                if (inc < -0.5) inc = -0.5;
                w = !(w >= 0.02) ? 0.02 : w > 0.98 ? 0.98 : w;
                simd::d4 add {}; // (what the steps since the last sample put on it, and on the three to come)
                const auto step = [&](double h, double t) { add += h * Corner::step(t); }; // a step of h, a corner of dl, t of a sample ago
                const auto ramp = [&](double dl, double t) { add += dl * Corner::bend(t); };
                const auto naive = [&](double p) { return wave == 1 ? (p < w ? 1.0 : -1.0) : wave == 2 ? (p < 0.5 ? 4 * p - 1 : 3 - 4 * p) : 2 * p - 1; };
                // the phase from P on by BY, over the edges in its way, AFTER of a sample before now
                const auto walk = [&](double p, double by, double after) {
                    double p1 = p + by;
                    if (inc > 0) {
                        if (wave == 1 && p < w && p1 >= w) step(-2, after + (p1 - w) / inc);
                        if (wave == 2 && p < 0.5 && p1 >= 0.5) ramp(-8 * inc, after + (p1 - 0.5) / inc);
                        if (p1 >= 1) {
                            p1 -= 1;
                            const double t = after + p1 / inc;
                            if (wave == 1) { step(2, t); if (p1 >= w) step(-2, after + (p1 - w) / inc); }
                            else if (wave == 2) ramp(8 * inc, t);
                            else step(-2, t);
                        }
                    } else if (inc < 0) {
                        if (wave == 1 && p >= w && p1 < w) step(2, after + (p1 - w) / inc);
                        if (wave == 2 && p >= 0.5 && p1 < 0.5) ramp(8 * inc, after + (p1 - 0.5) / inc);
                        if (p1 < 0) {
                            p1 += 1;
                            const double t = after + (p1 - 1) / inc;
                            if (wave == 1) { step(-2, t); if (p1 < w) step(2, after + (p1 - w) / inc); }
                            else if (wave == 2) ramp(-8 * inc, t);
                            else step(2, t);
                        }
                    }
                    return p1;
                };
                if (s > 0 && !(sp > 0)) { // hard sync: the phase starts over where the input crossed zero
                    const double al = s / (s - sp), px = walk(ph, inc * (1 - al), al);
                    const double v0 = naive(px), v1 = wave == 1 ? (inc >= 0 ? 1.0 : -1.0) : wave == 2 ? -1.0 : (inc >= 0 ? -1.0 : 1.0);
                    step(v1 - v0, al);
                    if (wave == 2) ramp((inc >= 0 ? 4 * inc : -4 * inc) - (px < 0.5 ? 4 * inc : -4 * inc), al);
                    ph = walk(inc < 0 ? 1 : 0, inc * al, 0);
                } else ph = walk(ph, inc, 0);
                sp = s;
                d[i] = z + add[0];
                // (the slope a little behind, as the steps are)
                z = naive(ph) - Corner::LAG * (wave == 1 ? 0.0 : wave == 2 ? (ph < 0.5 ? 4 * inc : -4 * inc) : 2 * inc) + late.a + add[1];
                late.a = late.b + add[2]; late.b = add[3];
            }
            if (!(ph >= 0 && ph <= 1)) ph = 0;
            k[0] = ph; k[1] = z; k[2] = sp;
            break;
        }
        case BLADDER: {
            const double* hz = xi.x[0];
            const double* rs = xi.x[1];
            double* k = &K[in.b];
            Twice& ends = *static_cast<Twice*>(xi.p);
            double s1 = k[0], s2 = k[1], s3 = k[2], s4 = k[3], y = k[4];
            const double hard = live ? 1 + 0.5 * juice : 1, soft = live && juice > 0 ? 1 / (1 + 0.46 * juice) : 1; // (JUICE: driven harder, and as loud)
            const double drive = k[5] * hard, w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr; // (4.8 Hz at 48 kHz; a voice's rate is a cycle, its Hz a harmonic)
            double* c = xi.c; // (its cutoff, resonance and rate when last worked out, and G and kf: kept from call to call)
            double G = c[3], kf = c[4];
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i];
                if (!(f == c[0] && r == c[1] && sr == c[2])) { // (worked out again only when the cutoff or the resonance moves)
                    c[0] = f; c[1] = r; c[2] = sr;
                    f = !(f >= low) ? low : f > top ? top : f;
                    r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
                    // (the feedback is a step late: the cutoff and the resonance moved to where it then rings in tune)
                    const double x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
                    double xc = x / rho;
                    if (xc > 1.2) xc = 1.2;
                    const double g = tanP(xc);
                    G = c[3] = g / (1 + g); kf = c[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
                }
                double u[2], z[2];
                ends.in(a[i] * drive, u);
                for (int o = 0; o < 2; ++o) {
                    const double x0 = ends.bend(u[o] - kf * (y + 0.5 * (y - ends.before)));
                    ends.before = y;
                    double v = (x0 - s1) * G;
                    const double y1 = v + s1; s1 = y1 + v;
                    v = (y1 - s2) * G;
                    const double y2 = v + s2; s2 = y2 + v;
                    v = (y2 - s3) * G;
                    const double y3 = v + s3; s3 = y3 + v;
                    v = (y3 - s4) * G;
                    z[o] = y = v + s4; s4 = y + v;
                }
                d[i] = ends.out(z[0], z[1]) * soft;
            }
            if (std::fabs(s1) < 1e-30) s1 = 0; // (silence in: its memory to nothing, not down among the denormals)
            if (std::fabs(s2) < 1e-30) s2 = 0;
            if (std::fabs(s3) < 1e-30) s3 = 0;
            if (std::fabs(s4) < 1e-30) s4 = 0;
            if (std::fabs(y) < 1e-30) y = 0;
            k[0] = s1; k[1] = s2; k[2] = s3; k[3] = s4; k[4] = y;
            break;
        }
        case BPOLES: { // (BLADDER, its stages mixed: kept apart so that one costs no more)
            const double *hz = xi.x[0], *rs = xi.x[1], *mo = xi.x[2];
            const int q = int(im);
            const double *A = POLES[(q >> 12) & 7], *Z = POLES[8 + ((q >> 15) & 7)];
            double* k = &K[in.b];
            Twice& ends = *static_cast<Twice*>(xi.p);
            double s1 = k[0], s2 = k[1], s3 = k[2], s4 = k[3], y = k[4];
            const double hard = live ? 1 + 0.5 * juice : 1, soft = live && juice > 0 ? 1 / (1 + 0.46 * juice) : 1;
            const double drive = k[5] * hard, w = RPI / (2 * sr), top = 0.45 * sr, low = 0.0001 * sr;
            double* c = xi.c;
            double G = c[3], kf = c[4];
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i], t2 = mo[i];
                if (!(f == c[0] && r == c[1] && sr == c[2])) {
                    c[0] = f; c[1] = r; c[2] = sr;
                    f = !(f >= low) ? low : f > top ? top : f;
                    r = !(r >= 0) ? 0 : r > 1.2 ? 1.2 : r;
                    const double x = f * w, x2 = x * x, t = tanP(x * (0.5 + 0.4 * x2)), rho = (1 - t) / (1 + t), r2 = 1 + rho * rho;
                    double xc = x / rho;
                    if (xc > 1.2) xc = 1.2;
                    const double g = tanP(xc);
                    G = c[3] = g / (1 + g); kf = c[4] = 1.15 * r * r2 * r2 / (1 + x2 * (0.48 - 0.81 * x2));
                }
                t2 = !(t2 >= 0) ? 0 : t2 > 1 ? 1 : t2;
                const double e0 = A[0] + (Z[0] - A[0]) * t2, e1 = A[1] + (Z[1] - A[1]) * t2, e2 = A[2] + (Z[2] - A[2]) * t2, e3 = A[3] + (Z[3] - A[3]) * t2, e4 = A[4] + (Z[4] - A[4]) * t2;
                double u[2], z[2];
                ends.in(a[i] * drive, u);
                for (int o = 0; o < 2; ++o) {
                    const double x0 = ends.bend(u[o] - kf * (y + 0.5 * (y - ends.before)));
                    ends.before = y;
                    double v = (x0 - s1) * G;
                    const double y1 = v + s1; s1 = y1 + v;
                    v = (y1 - s2) * G;
                    const double y2 = v + s2; s2 = y2 + v;
                    v = (y2 - s3) * G;
                    const double y3 = v + s3; s3 = y3 + v;
                    v = (y3 - s4) * G;
                    y = v + s4; s4 = y + v;
                    z[o] = e0 * x0 + e1 * y1 + e2 * y2 + e3 * y3 + e4 * y;
                }
                d[i] = ends.out(z[0], z[1]) * soft;
            }
            if (std::fabs(s1) < 1e-30) s1 = 0;
            if (std::fabs(s2) < 1e-30) s2 = 0;
            if (std::fabs(s3) < 1e-30) s3 = 0;
            if (std::fabs(s4) < 1e-30) s4 = 0;
            if (std::fabs(y) < 1e-30) y = 0;
            k[0] = s1; k[1] = s2; k[2] = s3; k[3] = s4; k[4] = y;
            break;
        }
        case BPHASER: {
            const double *hz = xi.x[0], *fb = xi.x[1];
            static constexpr int STAGES[4] = { 4, 6, 8, 12 };
            const int n = STAGES[(int(im) >> 8) & 3], half = n / 2;
            double* k = &K[in.b];
            double* c = xi.c;
            double y = k[12];
            const double far = k[13], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            for (int i = 0; i < m; ++i) {
                const double f = hz[i];
                if (!(f == c[0] && far == c[1] && sr == c[2])) {
                    c[0] = f; c[1] = far; c[2] = sr;
                    for (int h = 0; h < 2; ++h) {
                        double fh = h ? f * far : f;
                        fh = !(fh >= low) ? low : fh > top ? top : fh;
                        const double g = tanP(fh * w);
                        c[3 + h] = g / (1 + g);
                    }
                }
                double r = fb[i];
                r = !(r >= -0.98) ? -0.98 : r > 0.98 ? 0.98 : r;
                double x = a[i] + r * tanhD(y);
                for (int j = 0; j < n; ++j) {
                    const double v = (x - k[j]) * c[j < half ? 3 : 4], lo = v + k[j];
                    k[j] = lo + v;
                    x = 2 * lo - x;
                }
                d[i] = y = x;
            }
            for (int j = 0; j < 12; ++j) if (std::fabs(k[j]) < 1e-30) k[j] = 0;
            k[12] = std::fabs(y) < 1e-30 ? 0 : y;
            break;
        }
        case BRING: {
            const double *hz = xi.x[0], *fb = xi.x[1];
            if (ring.size() < size_t(RING)) { for (int i = 0; i < m; ++i) d[i] = 0; break; }
            const uint32_t len = nring > 1 ? RING / 2 : RING, mask = len - 1;
            float* buf = &ring[size_t(xi.n) * (RING / 2)];
            double* k = &K[in.b];
            double lp = k[0], hx = k[1], hy = k[2], sum = 0;
            const double tone = k[5], late = tone > 1e-6 ? (1 - tone) / tone : 0, dc = 0.0013; // (10 Hz at 48 kHz)
            uint32_t at = ringAt[xi.n];
            bool taps = false;
            for (int j = 0; j < 6; ++j) taps = taps || k[6 + j] != 0;
            static constexpr double TAP[6] = { 0.119, 0.199, 0.359, 0.519, 0.838, 1 }; // (places that share no beat)
            const auto read = [&](double back) { // (between four samples; BACK 2 or more)
                const uint32_t n0 = uint32_t(back);
                const double t = back - n0;
                const double p0 = buf[(at - n0 + 1) & mask], p1 = buf[(at - n0) & mask], p2 = buf[(at - n0 - 1) & mask], p3 = buf[(at - n0 - 2) & mask];
                return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
            };
            for (int i = 0; i < m; ++i) {
                const double f = hz[i], far = f > 0 ? sr / f : len;
                double back = far - late; // (the tone's own lateness taken off, so that a loop is in tune)
                back = !(back >= 2) ? 2 : back > len - 4 ? len - 4 : back;
                const double o = read(back);
                lp += tone * (o - lp);
                hy = (1 - dc) * (hy + lp - hx); hx = lp;
                double r = fb[i];
                r = !(r >= -1.1) ? -1.1 : r > 1.1 ? 1.1 : r;
                if (taps) { sum = 0; for (int j = 0; j < 6; ++j) if (k[6 + j] != 0) { const double b = back * TAP[j]; sum += k[6 + j] * read(b < 2 ? 2 : b); } }
                float v = float(a[i] + tanhD(r * hy));
                if (!(std::fabs(v) <= 1e30f) || std::fabs(v) < 1e-25f) v = 0;
                buf[at & mask] = v;
                at = (at + 1) & mask;
                d[i] = o;
            }
            if (std::fabs(lp) < 1e-30) lp = 0;
            if (std::fabs(hy) < 1e-30) hy = 0;
            k[0] = lp; k[1] = hx; k[2] = hy; k[3] = sum; ringAt[xi.n] = at;
            break;
        }
        case BCHASE: {
            const double* hz = xi.x[0];
            const int type = int(im) >> 4;
            double* k = &K[in.b];
            double ph = k[0], s = k[1], st = k[2], in1 = k[3], own = k[4], sq = k[5];
            const double lag = k[6], reach = k[7];
            double times = std::floor(k[8] + 0.5);
            times = !(times >= 1) ? 1 : times > 32 ? 32 : times;
            const auto blep = [](double p, double dt) { if (p < dt) { const double t = p / dt; return t + t - t * t - 1; } if (p > 1 - dt) { const double t = (p - 1) / dt; return t * t + t + t + 1; } return 0.0; };
            for (int i = 0; i < m; ++i) {
                const double was = in1, mine = own;
                in1 = a[i] > 0.02 ? 1 : a[i] < -0.02 ? 0 : in1;
                own = ph < 0.5 * times ? 1 : 0;
                const bool up = in1 > was, ours = own > mine;
                double err;
                if (type == 0) err = in1 != own ? 1 : -1;
                else if (type == 1) { if (up) st += 1; if (ours) st -= 1; st = st > 1 ? 1 : st < -1 ? -1 : st; err = st; }
                else { if (up) st = 1; else if (ours) st = -1; err = st; }
                s += lag * (err - s);
                double inc = hz[i] * pow2(reach * (s + 0.1 * err)) / sr;
                inc = !(inc > 0) ? 0 : inc > 0.45 ? 0.45 : inc;
                const double p = ph - std::floor(ph), h = p < 0.5 ? p + 0.5 : p - 0.5;
                d[i] = 2 * p - 1 - blep(p, inc);
                sq = (p < 0.5 ? 1 : -1) + blep(p, inc) - blep(h, inc);
                ph += inc;
                if (ph >= times) ph -= times;
                if (!(ph >= 0 && ph < times)) ph = 0;
            }
            k[0] = ph; k[1] = s; k[2] = st; k[3] = in1; k[4] = own; k[5] = sq;
            break;
        }
        case BFOLD: {
            const double* g = xi.x[0];
            double* k = &K[in.b];
            double x0 = k[0];
            const double bias = k[1];
            for (int i = 0; i < m; ++i) {
                const double x1 = a[i] * g[i] + bias, dx = x1 - x0;
                d[i] = std::fabs(dx) > 1e-6 ? (foldInt(x1) - foldInt(x0)) / dx : foldTri(0.5 * (x1 + x0));
                x0 = x1;
            }
            k[0] = x0;
            break;
        }
        case BCLEAN: {
            Near& c = *static_cast<Near*>(xi.p);
            switch (int(im)) {
            case 0: { const curve::Bend f; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            case 1: { const curve::Cubic f; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            case 2: { const curve::Flat f { std::fabs(kb) }; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            default: { const curve::Fold f; for (int i = 0; i < m; ++i) d[i] = c.run(f, a[i]); break; }
            }
            break;
        }
        case BLPG: {
            const int q = int(im), mode = (q >> 4) & 3;
            const double* c = xi.x[0];
            double* k = &K[in.b];
            double v = k[0], s1 = k[1], s2 = k[2];
            const double up = k[3], dn = k[4], hz = k[5], oct = k[6], w = RPI / sr, top = 0.45 * sr;
            double* cc = xi.c; // (its level, Hz, octaves and rate when last worked out, and G: kept from call to call)
            double G = cc[4];
            for (int i = 0; i < m; ++i) {
                double t = c[i];
                t = !(t >= 0) ? 0 : t > 1 ? 1 : t;
                if (t > v) v += (t - v) * up;
                else v += (t - v) * dn * (0.25 + 1.5 * v); // (the fall quick from the top, slow at the bottom)
                double y = a[i];
                if (mode != 1) {
                    if (!(v == cc[0] && hz == cc[1] && oct == cc[2] && sr == cc[3])) {
                        cc[0] = v; cc[1] = hz; cc[2] = oct; cc[3] = sr;
                        double f = hz * pow2((v - 1) * oct);
                        if (f > top) f = top;
                        const double g = tanP(f * w);
                        G = cc[4] = g / (1 + g);
                    }
                    double e = (y - s1) * G;
                    const double y1 = e + s1; s1 = y1 + e;
                    e = (y1 - s2) * G;
                    y = e + s2; s2 = y + e;
                }
                d[i] = mode == 2 ? y : y * v;
            }
            if (v < 1e-12) v = 0; // (shut: its level and its memory to nothing)
            if (std::fabs(s1) < 1e-30) s1 = 0;
            if (std::fabs(s2) < 1e-30) s2 = 0;
            k[0] = v; k[1] = s1; k[2] = s2;
            break;
        }
        case BFUNC: {
            const int mode = int(im);
            double* k = &K[in.b];
            double y = k[0], st = k[1], tp = k[2];
            const double ri = k[3], fi = k[4], sk = k[5];
            for (int i = 0; i < m; ++i) {
                const double t = a[i];
                const bool hi = t > 0.5;
                if (hi && !(tp > 0.5)) st = 1;
                else if (mode == 1 && st != 1 && st != 2) st = 1;
                tp = t;
                if (st == 1) {
                    if (mode == 2 && !hi) st = 2;
                    else { y += ri; if (!(y < 1)) { y = 1; if (mode != 2) st = 2; } }
                } else if (st == 2) {
                    y -= fi;
                    if (!(y > 0)) { y = 0; st = mode == 1 ? 1 : 0; }
                }
                d[i] = sk == 0 ? y : y * (1 + sk) / (1 + sk * y);
            }
            k[0] = y; k[1] = st; k[2] = tp;
            break;
        }
        case BSH: {
            const double* tr = xi.x[0];
            double* k = &K[in.b];
            double h = k[0], tp = k[1];
            for (int i = 0; i < m; ++i) {
                const double t = tr[i], x = a[i];
                if (t > 0.5 && !(tp > 0.5)) h = x;
                tp = t;
                d[i] = h;
            }
            k[0] = h; k[1] = tp;
            break;
        }
        case BSTEP: {
            const double *pu = xi.x[0], *rs = xi.x[1];
            double* k = &K[in.b];
            const int q = int(im), n = ((q >> 8) & 15) + 1, play = int(k[6]);
            const bool once = (q & 4096) != 0;
            const double timing = k[7];
            double ph = k[0], lp = k[2], lr = k[3], at = k[4], pace = k[5];
            int st = std::clamp(int(k[1]), 0, n - 1);
            int first = 0;
            while (first < n - 1 && !((play >> first) & 1)) ++first;
            if (!((play >> first) & 1)) first = 0; // (none plays: it rests on the first)
            const auto next = [&] { for (int s = st + 1; s < n; ++s) if ((play >> s) & 1) return s; return -1; };
            if (at < 0) { st = first; ph = 0; }
            for (int i = 0; i < m; ++i) {
                const double p = pu[i], r = rs[i];
                if (r > 0.5 && !(lr > 0.5)) { st = first; ph = 0; }
                else if (p > 0.5 && !(lp > 0.5)) { const int s = next(); st = s < 0 ? first : s; ph = 0; }
                lp = p; lr = r;
                if (at != st) { at = st; pace = timing == 0 ? 1 : pow2(timing * k[8 + st]); }
                d[i] = st + ph;
                double inc = a[i] * pace;
                if (!(inc > 0)) inc = 0;
                if (inc > 0.5) inc = 0.5;
                ph += inc;
                if (ph >= 1) {
                    const int s = next();
                    if (s < 0 && once) ph = 0.999999; // (it stays at the end of its last stage)
                    else { ph -= 1; st = s < 0 ? first : s; }
                }
            }
            k[0] = ph; k[1] = st; k[2] = lp; k[3] = lr; k[4] = at; k[5] = pace;
            break;
        }
        case BPICK: {
            const double* k = &K[in.b];
            const int q = int(im), n = (q & 15) + 1;
            for (int i = 0; i < m; ++i) {
                const double x = a[i], fl = std::floor(x);
                if (q == 49) { d[i] = fl >= 0 && fl < 16 ? (int(k[0]) >> int(fl)) & 1 : 0; continue; } // (a switch a stage, 16 in one number)
                if (q == 48) { d[i] = x - fl < 0.5 ? 1 : 0; continue; }
                if (q >= 32) { d[i] = fl == q - 32 ? 1 : 0; continue; }
                const int s = !(fl > 0) ? 0 : fl > n - 1 ? n - 1 : int(fl);
                d[i] = q < 16 ? k[s] : k[s] + (k[s + 1 < n ? s + 1 : 0] - k[s]) * (x - fl);
            }
            break;
        }
        case BSLEW: {
            double* k = &K[in.b];
            double y = k[0];
            const double up = k[1], dn = k[2];
            for (int i = 0; i < m; ++i) {
                double dv = a[i] - y;
                if (dv > up) dv = up;
                else if (dv < -dn) dv = -dn;
                y += dv;
                d[i] = y;
            }
            k[0] = y;
            break;
        }
        case BQUANT: {
            const int q = int(im), own = q & 0xFFF, mask = own ? own : scaleMask, key = own ? (q >> 12) % 12 : scaleKey;
            double* qc = xi.c; // (the input, scale and key when last worked out, and the note: kept from call to call)
            double ly = qc[3];
            for (int i = 0; i < m; ++i) {
                const double x = a[i];
                if (!(x == qc[0] && double(mask) == qc[1] && double(key) == qc[2])) {
                    qc[0] = x; qc[1] = double(mask); qc[2] = double(key);
                    const double s = x * 12 - key;
                    double c = std::floor(s + 0.5);
                    if (!(c >= -240)) c = -240;
                    if (c > 240) c = 240;
                    const int n = int(c), up = s >= c ? 1 : -1;
                    int pick = n;
                    for (int r = 0; r < 12; ++r) { // the nearest note of the scale, the side the input leans first
                        const int n1 = n + up * r, n2 = n - up * r;
                        if ((mask >> (((n1 % 12) + 12) % 12)) & 1) { pick = n1; break; }
                        if ((mask >> (((n2 % 12) + 12) % 12)) & 1) { pick = n2; break; }
                    }
                    ly = qc[3] = double(pick + key) / 12;
                }
                d[i] = ly;
            }
            break;
        }
        case BAND: for (int i = 0; i < m; ++i) d[i] = a[i] > 0.5 && b[i] > 0.5 ? 1 : 0; break;
        case BOR: for (int i = 0; i < m; ++i) d[i] = a[i] > 0.5 || b[i] > 0.5 ? 1 : 0; break;
        case BGT: for (int i = 0; i < m; ++i) d[i] = a[i] > b[i] ? 1 : 0; break;
        case BDRIFT: {
            // (mode 1, an old oscillator's drift: K b+1 below -1.5 says so, its count kept there as -3 less it; its pace
            // fixed, a new aim every two seconds and a tenth of the way there in that time, so it keeps four values and
            // not six; its first sample starts at its first aim, an offset of its own each note)
            double* k = &K[in.b];
            const double sd = k[0];
            uint32_t s = sd >= 0 && sd < 4294967296.0 ? uint32_t(sd) : 0u;
            const double c1 = k[1];
            const bool old = c1 < -1.5;
            double cnt = old ? (c1 < -2.5 ? -3 - c1 : -1) : c1, tg = k[2], y = k[3];
            const double per = old ? 96000.0 : k[4], co = old ? 0.3 / 96000.0 : k[5];
            if (cnt < 0) { // (its first sample: each note its own wander)
                s ^= salt * 2654435761u; cnt = 0;
                if (old) { s = s * 1664525u + 1013904223u; tg = double(s >> 8) / double(1 << 23) - 1; y = tg; cnt = per; }
            }
            for (int i = 0; i < m; ++i) {
                if (!(cnt > 0)) { s = s * 1664525u + 1013904223u; tg = double(s >> 8) / double(1 << 23) - 1; cnt = per; }
                cnt -= 1;
                y += (tg - y) * co;
                d[i] = y;
            }
            k[0] = double(s); k[1] = old ? -3 - cnt : cnt; k[2] = tg; k[3] = y;
            break;
        }
        case KNOTE: kd = im == 2 ? double(trackNote) : im != 0 ? vel : gate; break;
        // ---- the second batch (49.5)
        case DLOOP: {
            Line& l = *static_cast<Line*>(xi.p);
            const double* dl = xi.x[0];
            double* k = xi.k;
            double z = k[0];
            const double fb = k[1], dm = 1 - k[2];
            const bool tapOut = (int(im) >> 8) & 1;
            for (int i = 0; i < m; ++i) {
                const double t = l.tap(dl[i], 0); // (what was written a delay ago: this chunk's samples too)
                z += (t - z) * dm;
                const double v = a[i] + fb * z;
                lineWrite(l, v);
                d[i] = tapOut ? t : v;
            }
            k[0] = std::fabs(z) < 1e-30 ? 0 : z;
            break;
        }
        case BCOMB: {
            Line& l = *static_cast<Line*>(xi.p);
            const double* hz = xi.x[0];
            const int mode = (int(im) >> 8) & 3;
            double* k = xi.k;
            double z = k[0];
            const double r = unit(k[1]), sh = unit(k[2]), top = double(l.buf.size() - 3), mx = 2 * sh - 1;
            const double fb = mode == 2 ? (mx < 0 ? -0.9 : 0.9) * r : (mode == 1 ? -0.985 : 0.985) * r;
            const double dm = 1 - 0.92 * sh, mg = 1 / (1 + std::fabs(mx)), og = std::sqrt(1 - fb * fb * 0.9);
            double* c = xi.c; // (the Hz and rate the delay was worked out from, and the delay: kept from call to call)
            double D = c[1];
            for (int i = 0; i < m; ++i) {
                const double f = hz[i];
                if (!(f == c[0] && sr == c[2])) {
                    c[0] = f; c[2] = sr;
                    double dd = mode == 1 ? sr / (2 * f) : sr / f; // (COMB -: its pitch the cutoff's, half the delay with the sign turned)
                    D = c[1] = !(dd >= 1) ? 1 : dd > top ? top : dd;
                }
                const double t = l.tap(D, 0), x = a[i];
                double v, out;
                if (mode == 2) { v = x + fb * t; out = (x + mx * t) * mg; }
                else { z += (t - z) * dm; v = x + fb * tanhD(z); out = v * og; }
                lineWrite(l, std::fabs(v) < 1e-15 ? 0 : v);
                d[i] = out;
            }
            k[0] = std::fabs(z) < 1e-30 ? 0 : z;
            break;
        }
        case BSVF: {
            const double* hz = xi.x[0];
            const double* rs = xi.x[1];
            const int mode = (int(im) >> 8) & 7;
            const bool clean = (int(im) >> 11) & 1;
            double* k = xi.k;
            double s0 = k[0], s1 = k[1];
            const double sh = unit(k[2]), mg = 1 / (sh > 0.5 ? sh : 1 - sh), w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            double* c = xi.c; // (Hz, resonance, rate; a1, a2, a3, k: kept from call to call)
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i];
                if (!(f == c[0] && r == c[1] && sr == c[2])) {
                    c[0] = f; c[1] = r; c[2] = sr;
                    f = !(f >= low) ? low : f > top ? top : f;
                    const double g = tanP(f * w), kk = 2 - 1.9 * unit(r), a1 = 1 / (1 + g * (g + kk));
                    c[3] = a1; c[4] = g * a1; c[5] = g * c[4]; c[6] = kk;
                }
                const double x = a[i], v3 = x - s1, v1 = c[3] * s0 + c[4] * v3, v2 = s1 + c[4] * s0 + c[5] * v3;
                s0 = clean ? 2 * v1 - s0 : 2.5 * csatD((2 * v1 - s0) * 0.4); // (the band integrator's soft clip; clean: none)
                s1 = 2 * v2 - s1;
                const double lp = v2, bp = v1, hp = x - c[6] * bp - lp;
                d[i] = mode == 0 ? lp : mode == 1 ? bp : mode == 2 ? hp : mode == 3 ? lp + hp : ((1 - sh) * lp + sh * hp) * mg;
            }
            k[0] = std::fabs(s0) < 1e-30 ? 0 : s0;
            k[1] = std::fabs(s1) < 1e-30 ? 0 : s1;
            break;
        }
        case BDIODE: {
            const double* hz = xi.x[0];
            const double* rs = xi.x[1];
            double* k = xi.k;
            double z0 = k[0], z1 = k[1], z2 = k[2], z3 = k[3], z4 = k[4];
            const double thin = unit(k[5]), drive = k[6], w = RPI / sr, top = 0.45 * sr, low = 0.0001 * sr;
            // (I - g M) y = s + g e1 u, M tridiagonal: the elimination's factors, and the answer for u = 1; worked out
            // again only when the cutoff or the resonance moves
            double lf = 0, lr = 0, i1 = 0, i2 = 0, i3 = 0, i4 = 0, c1 = 0, c2 = 0, c3 = 0, o = 0, q8 = 0, q9 = 0, q10 = 0, q11 = 0, Gh = 0, Kh = 0, og = 0, iu = 0;
            bool have = false;
            for (int i = 0; i < m; ++i) {
                double f = hz[i], r = rs[i];
                if (!have || f != lf || r != lr) {
                    lf = f; lr = r; have = true;
                    f = !(f >= low) ? low : f > top ? top : f;
                    const double g = tanP(f * w), gd = g / 1.195, dg = 1 + 2 * gd;
                    o = -gd;
                    i1 = 1 / dg; c1 = o * i1;
                    i2 = 1 / (dg - o * c1); c2 = o * i2;
                    i3 = 1 / (dg - o * c2); c3 = o * i3;
                    i4 = 1 / (1 + gd - o * c3);
                    const double r1 = gd * i1, r2 = -o * r1 * i2, r3 = -o * r2 * i3, r4 = -o * r3 * i4;
                    q11 = r4; q10 = r3 - c3 * q11; q9 = r2 - c2 * q10; q8 = r1 - c1 * q9;
                    const double gh = g * 0.6 * thin;
                    Gh = gh / (1 + gh); Kh = 18.4 * 1.04 * unit(r) * (1 - Gh); og = 1 + Kh * 0.35; iu = 1 / (1 + Kh * q11);
                }
                const double p1 = z0 * i1, p2 = (z1 - o * p1) * i2, p3 = (z2 - o * p2) * i3, p4 = (z3 - o * p3) * i4;
                const double s4 = p4, s3 = p3 - c3 * s4, s2 = p2 - c2 * s3, s1 = p1 - c1 * s2;
                const double u = tanhD((a[i] * drive - Kh * (s4 - z4)) * iu);
                const double y1 = s1 + u * q8, y2 = s2 + u * q9, y3 = s3 + u * q10, y4 = s4 + u * q11;
                z0 = 2 * y1 - z0; z1 = 2 * y2 - z1; z2 = 2 * y3 - z2; z3 = 2 * y4 - z3;
                const double v = (y4 - z4) * Gh, yh = v + z4;
                z4 = yh + v;
                d[i] = y4 * og;
            }
            double* zs[5] = { &z0, &z1, &z2, &z3, &z4 };
            for (int q = 0; q < 5; ++q) k[q] = std::fabs(*zs[q]) < 1e-30 ? 0 : *zs[q];
            break;
        }
        case BUP: {
            const int code = int(im);
            double x[CHUNK], y[CHUNK];
            if (code == 0) {
                double* k = xi.k;
                for (int i = 0; i < m; ++i) x[i] = a[i]; // (d may be a: twice as long)
                for (int i = 0; i < m; ++i) { d[2 * i] = hbPath(x[i], k, 0); d[2 * i + 1] = hbPath(x[i], k + 6, 1); }
                for (int q = 0; q < 12; ++q) if (std::fabs(k[q]) < 1e-30) k[q] = 0;
                break;
            }
            double* s = static_cast<double*>(xi.p);
            if (code <= 2) { // (spec 74) x4, x8: half-bands in cascade, each doubling
                int nn = m;
                for (int i = 0; i < m; ++i) x[i] = a[i];
                for (int st = 0; st <= code; ++st, nn *= 2) {
                    double* o = st == code ? d : y;
                    hbUp(s + 13 * st, x, nn, o);
                    flush(s + 13 * st, 13);
                    if (st < code) for (int i = 0; i < 2 * nn; ++i) x[i] = y[i];
                }
                break;
            }
            // (spec 74) /2, /4: a half-band (two) taking every other sample, on the samples' place since reset (tick)
            const bool four = code == 4;
            int k = 0;
            for (int i = 0; i < m; ++i) { // (in place is safe: d[k] written after a[i] is read, k <= i)
                const uint32_t c = tick + uint32_t(i);
                double v = a[i];
                if (c & 1) { s[12] = v; continue; }
                v = 0.5 * (hbPath(v, s, 0) + hbPath(s[12], s + 6, 1));
                if (four) {
                    if ((c >> 1) & 1) { s[25] = v; continue; }
                    v = 0.5 * (hbPath(v, s + 13, 0) + hbPath(s[25], s + 19, 1));
                }
                d[k++] = v;
            }
            flush(s, 26);
            mlo = k;
            break;
        }
        case BDOWN: {
            const int code = int(im);
            if (code == 0) {
                double* k = xi.k;
                for (int i = 0; i < m; ++i) { // (in place is safe: sample i written after 2i and 2i + 1 are read)
                    const double e = a[2 * i], od = a[2 * i + 1];
                    d[i] = 0.5 * (hbPath(e, k, 0) + hbPath(k[12], k + 6, 1));
                    k[12] = od;
                }
                for (int q = 0; q < 13; ++q) if (std::fabs(k[q]) < 1e-30) k[q] = 0;
                break;
            }
            double* s = static_cast<double*>(xi.p);
            double x[CHUNK], y[CHUNK];
            if (code <= 2) { // (spec 74) x4, x8: down a half-band at a time, from the top
                int nn = m << (code + 1);
                for (int i = 0; i < nn; ++i) x[i] = a[i];
                for (int st = 0; st <= code; ++st) {
                    nn /= 2;
                    double* o = st == code ? d : y;
                    hbDown(s + 13 * st, x, nn, o);
                    flush(s + 13 * st, 13);
                    if (st < code) for (int i = 0; i < nn; ++i) x[i] = y[i];
                }
                break;
            }
            // (spec 74) /2, /4: each sample taken (where BUP took one) made two or four by the half-bands, played in turn
            const bool four = code == 4;
            const uint32_t msk = four ? 3 : 1;
            double* const qv = s + 39;
            const int nl = mlo;
            for (int i = 0; i < nl; ++i) x[i] = a[i];
            int k = 0;
            for (int i = 0; i < m; ++i) {
                const uint32_t c = tick + uint32_t(i);
                if ((c & msk) == 0) {
                    const double v = k < nl ? x[k++] : 0;
                    if (!four) { qv[0] = hbPath(v, s, 0); qv[1] = hbPath(v, s + 6, 1); }
                    else {
                        const double m0 = hbPath(v, s + 13, 0), m1 = hbPath(v, s + 19, 1);
                        qv[0] = hbPath(m0, s, 0); qv[1] = hbPath(m0, s + 6, 1); qv[2] = hbPath(m1, s, 0); qv[3] = hbPath(m1, s + 6, 1);
                    }
                }
                d[i] = qv[c & msk];
            }
            flush(s, 26);
            break;
        }
        case TREAD: {
            const Prog::Table& t = *static_cast<const Prog::Table*>(xi.p);
            const float* T = t.data->data();
            const int fr = t.frames, np = int(t.data->size()), len = np / fr, mode = (int(im) >> 4) & 3;
            for (int i = 0; i < m; ++i) {
                if (mode == 0) { // a cycle: phase a (wrapped), frame b (0..1, between frames)
                    double ph = a[i] - std::floor(a[i]);
                    if (!(ph >= 0 && ph < 1)) ph = 0;
                    const double xp = ph * len, yf = unit(b[i]) * (fr - 1);
                    int p0 = int(xp), f0 = int(yf);
                    if (p0 >= len) p0 = len - 1;
                    if (f0 >= fr - 1) f0 = fr > 1 ? fr - 2 : 0;
                    const int p1 = p0 + 1 == len ? 0 : p0 + 1, f1 = fr > 1 ? f0 + 1 : 0;
                    const double fx = xp - p0, fy = yf - f0;
                    const float* r0 = T + f0 * len;
                    const float* r1 = T + f1 * len;
                    const double v0 = r0[p0] + (double(r0[p1]) - r0[p0]) * fx, v1 = r1[p0] + (double(r1[p1]) - r1[p0]) * fx;
                    d[i] = v0 + (v1 - v0) * fy;
                } else { // a place in points: once (silent outside) or looped
                    double xp = a[i];
                    if (mode == 2) { xp -= std::floor(xp / np) * np; if (!(xp >= 0 && xp < np)) xp = 0; }
                    if (!(xp >= 0 && xp <= np - 1)) { d[i] = 0; continue; }
                    const int p0 = int(xp), p1 = p0 + 1 < np ? p0 + 1 : mode == 2 ? 0 : p0;
                    d[i] = T[p0] + (double(T[p1]) - T[p0]) * (xp - p0);
                }
            }
            break;
        }
        // ---- the factory's inserts in microcode (49.3), the second input, the clock, the band bank (49.4)
        case BDIV:
            if constexpr (M == 1) { *d = *b == 0 ? 0 : *a / *b; } else { for (int i = 0; i < m; ++i) d[i] = b[i] == 0 ? 0 : a[i] / b[i]; }
            break;
        case BFLOOR:
            if constexpr (M == 1) { *d = std::floor(*a); } else { for (int i = 0; i < m; ++i) d[i] = std::floor(a[i]); }
            break;
        case BROUND:
            if constexpr (M == 1) { *d = std::round(*a); } else { for (int i = 0; i < m; ++i) d[i] = std::round(a[i]); }
            break;
        case BSEL: {
            const double* c = xi.x[0];
            if constexpr (M == 1) { *d = *c > 0.5 ? *a : *b; } else { for (int i = 0; i < m; ++i) d[i] = c[i] > 0.5 ? a[i] : b[i]; }
            break;
        }
        case BFN: {
            const int k = int(im);
            if constexpr (M == 1) { *d = fn(k, *a); } else { for (int i = 0; i < m; ++i) d[i] = fn(k, a[i]); }
            break;
        }
        case KFN: kd = fn(int(im), ka); break;
        case BENV: {
            double* k = xi.k;
            double e = k[0];
            const double up = k[1], dn = k[2];
            if (im != 0) for (int i = 0; i < m; ++i) { e = a[i] > e ? a[i] : e * dn; d[i] = e; }
            else for (int i = 0; i < m; ++i) { e += (a[i] - e) * (a[i] > e ? up : dn); d[i] = e; }
            k[0] = std::fabs(e) < 1e-30 ? 0 : e;
            break;
        }
        case QVAR: {
            const double q = std::clamp(kb, .1, 128.), s = live ? 48000 / sr : 1;
            if (im == 0) Q[in.d].lowpass(ka * s, q, sr * s);
            else if (im == 1) Q[in.d].highpass(ka * s, q, sr * s);
            else if (im == 2) Q[in.d].allpass(ka * s, q, sr * s);
            else bandpass(Q[in.d], ka * s, q, sr * s);
            break;
        }
        case QBP: { const double s = live ? 48000 / sr : 1; bandpass(Q[in.d], ka * s, im, sr * s); break; }
        case BSIDE: { // (read every sample: never hoisted, never kept)
            const float* sd = side;
            if (im != 0) { const double v = sd ? 1.0 : 0.0; for (int i = 0; i < m; ++i) d[i] = v; }
            else if (sd) for (int i = 0; i < m; ++i) d[i] = double(sd[i0 + i]);
            else for (int i = 0; i < m; ++i) d[i] = 0;
            break;
        }
        case BRECV: for (int i = 0; i < m; ++i) d[i] = double(auxIn[int(im)]); break;
        case BSEND: auxOut[int(im)] = float(a[m - 1]); break;
        case BCLOCK: { // (the transport, read every chunk: never hoisted)
            double* k = xi.k;
            const double nb = std::max(k[0], 1.0 / 16);
            const bool go = running || im == 0;
            const double p0 = running ? pos16 + inc16 * i0 : k[3], st = go ? inc16 : 0;
            for (int i = 0; i < m; ++i) {
                const double c = (p0 + st * i) / (4 * nb);
                d[i] = im == 2 && (!running || c < 0) ? -1 : c - std::floor(c);
            }
            const double pos = p0 + st * (m - 1), c = pos / (4 * nb);
            k[1] = std::floor(c); k[2] = std::floor(pos / 4);
            k[3] = go ? pos + inc16 : pos;
            break;
        }
        case VBANK: {
            const int n = xi.n, st = (im >= 64) ? 2 : 1;
            double* s0 = static_cast<double*>(xi.p);
            double* co = s0 + 4;
            double* z = co + 3 * n;
            const double* kb3 = &K[in.b];
            const double lo = std::clamp(kb3[0], 10.0, sr * 0.45), hi = std::clamp(kb3[1], 10.0, sr * 0.45), q = std::clamp(kb3[2], 0.1, 40.0);
            if (s0[0] != lo || s0[1] != hi || s0[2] != q || s0[3] != sr) { // (designed again only when it moves)
                s0[0] = lo; s0[1] = hi; s0[2] = q; s0[3] = sr;
                for (int l = 0; l < n; ++l) {
                    const double hz = n > 1 ? lo * s88m::pow(hi / lo, double(l) / (n - 1)) : lo;
                    const double w = 2 * RPI * hz / sr, al = s88m::sin(w) / (2 * q), a0 = 1 + al;
                    co[3 * l] = al / a0; co[3 * l + 1] = -2 * s88m::cos(w) / a0; co[3 * l + 2] = (1 - al) / a0;
                }
            }
            for (int l = 0; l < n; ++l) {
                const double b0 = co[3 * l], a1 = co[3 * l + 1], a2 = co[3 * l + 2];
                double* y = vreg(in.d, l);
                const double* x = a;
                for (int g = 0; g < st; ++g) {
                    double z1 = z[(l * st + g) * 2], z2 = z[(l * st + g) * 2 + 1];
                    for (int i = 0; i < m; ++i) { // (transposed direct form II; b1 0, b2 -b0)
                        const double xi0 = x[i], yi = b0 * xi0 + z1;
                        z1 = z2 - a1 * yi;
                        z2 = -b0 * xi0 - a2 * yi;
                        y[i] = yi;
                    }
                    z[(l * st + g) * 2] = std::isfinite(z1) ? z1 : 0; z[(l * st + g) * 2 + 1] = std::isfinite(z2) ? z2 : 0;
                    x = y;
                }
            }
            break;
        }
        case VENV: {
            const int n = xi.n;
            double* e = static_cast<double*>(xi.p);
            const double up = K[in.b], dn = K[in.b + 1];
            for (int l = 0; l < n; ++l) {
                const double* x = vreg(in.a, l);
                double* y = vreg(in.d, l);
                double v = e[l];
                for (int i = 0; i < m; ++i) { const double ax = std::fabs(x[i]); v += (ax - v) * (ax > v ? up : dn); y[i] = v; }
                e[l] = std::isfinite(v) && std::fabs(v) > 1e-30 ? v : 0;
            }
            break;
        }
        case VMUL:
            for (int l = 0; l < xi.n; ++l) { const double* x = vreg(in.a, l); const double* w = vreg(in.b, l); double* y = vreg(in.d, l); for (int i = 0; i < m; ++i) y[i] = x[i] * w[i]; }
            break;
        case VROT: {
            const int n = xi.n;
            const double r = std::round(kb);
            const int sh = std::isfinite(r) ? int(std::fmod(std::fmod(r, n) + n, n)) : 0;
            for (int l = 0; l < n; ++l) std::memcpy(vreg(in.d, l), vreg(in.a, (l + sh) % n), sizeof(double) * size_t(m));
            break;
        }
        case VMIX: {
            const int n = xi.n;
            if (im == 0) {
                for (int i = 0; i < m; ++i) d[i] = 0;
                for (int l = 0; l < n; ++l) { const double* x = vreg(in.a, l); for (int i = 0; i < m; ++i) d[i] += x[i]; }
                break;
            }
            double* dr = xi.x[1];
            double* g = static_cast<double*>(xi.p);
            double tl[CHUNK], tr[CHUNK];
            for (int i = 0; i < m; ++i) tl[i] = tr[i] = 0;
            for (int l = 0; l < n; ++l) {
                const double pk = K[in.b + l], pn = std::clamp(std::isfinite(pk) ? pk : 0.0, -1.0, 1.0), th = (pn + 1) * RPI / 4;
                const double gl = s88m::cos(th) * 1.4142135623730951, gr = s88m::sin(th) * 1.4142135623730951;
                const double gl0 = g[2 * l], gr0 = g[2 * l + 1], dl = (gl - gl0) / m, dg = (gr - gr0) / m;
                const double* x = vreg(in.a, l);
                for (int i = 0; i < m; ++i) { tl[i] += x[i] * (gl0 + dl * (i + 1)); tr[i] += x[i] * (gr0 + dg * (i + 1)); }
                g[2 * l] = gl; g[2 * l + 1] = gr;
            }
            for (int i = 0; i < m; ++i) { d[i] = tl[i]; dr[i] = tr[i]; }
            break;
        }
        case VLANE: { const double* x = vreg(in.a, int(im)); for (int i = 0; i < m; ++i) d[i] = x[i]; break; }
        // ---- (49.6) the frame instructions: each one's state its own (FrameMem, by its place), never hoisted
        case FFT: case IFFT: case FBAND: case FCURVE: case FFREEZE: case FBLUR: case FSHIFT: case FMORPH: case FKEEP: case FROBOT: case FVOCODE: case CONV:
            if (fm) frameRun(*fm, size_t(&in - pr.code.data()), in, B, K, m);
            break;
        case SAMPLE: { // (version 4) the region, a sample at a time: its registers copied into S, run, copied out
            const Region& r = regs[size_t(im)];
            Dec* const e = dec.data() + r.end;
            inReg = true;
            for (int i = 0; i < m; ++i) {
                for (int q = 0; q < r.nin; ++q) S[r.in[q]] = B[r.in[q]][i];
                exec<1>(it + 1, e, 1, bpm, pos16, inc16, i0 + i);
                for (int q = 0; q < r.nout; ++q) B[r.out[q]][i] = S[r.out[q]];
            }
            inReg = false;
            it = e; // (its END: the loop steps past it)
            continue;
        }
        case END: break;
        default: break;
        }
        if (__builtin_expect(xi.f, 0)) {
            if (OPS[xi.op].scalar) { if (OPS[xi.op].d == K_KW) kd = double(float(kd)); }
            else if (d) for (int i = 0, mf = xi.op == BUP ? (int(im) == 0 ? 2 * m : int(im) <= 2 ? m << (int(im) + 1) : mlo) : m; i < mf; ++i) d[i] = double(float(d[i]));
        }
    }
}

void Machine::run(const float* inL, const float* inR, float* outL, float* outR, int n, const float (&p)[NKNOB], double bpm, double pos16, double inc16) {
    if (!pr.ok) { // (refused: silence, as an insert's wet)
        for (int i = 0; i < n; ++i) outL[i] = outR[i] = 0;
        return;
    }
    if (live && n != 1) { // (a voice's machine runs a sample a call: its block registers are one number each)
        for (int i = 0; i < n; ++i) run(inL + i, inR + i, outL + i, outR + i, 1, p, bpm, pos16 + inc16 * i, inc16);
        return;
    }
    if (glides > 0 && (wait += n) >= GLIDE_EVERY) { wait = 0; glideStep(); }
    if (lvOn) { bpm = lvBpm; pos16 = lvPos; inc16 = lvInc; if (running) lvPos += lvInc * n; side = lvSide; if (lvSide) lvSide += n; }
    renderLength = n;
    const int chunk = std::min(CHUNK >> upShift, pr.automation > 0 ? pr.automation : CHUNK); // (BUP: x2, x4, x8 the chunk fits a block register)
    for (int i0 = 0; i0 < n; i0 += chunk) {
        const int m = std::min(chunk, n - i0);
        for (int q = 0; q < 4; ++q) K[q] = double(std::clamp(p[q], 0.f, 100.f) / 100); // (as a send slot's: a float)
        for (int q = 4; q < NKNOB; ++q) K[KP5 + q - 4] = double(std::clamp(p[q], 0.f, 100.f) / 100); // (version 4: P5..P16)
        if (lvOn) { // (setLive: a rack's own knobs and the song's clock)
            for (int q = 0; q < 12; ++q) K[KP5 + q] = double(std::clamp(lvK[q], 0.f, 100.f) / 100);
            if (lvYZ) { K[1] = double(std::clamp(lvK[12], 0.f, 100.f) / 100); K[2] = double(std::clamp(lvK[13], 0.f, 100.f) / 100); }
        }
        K[4] = srate; K[5] = bpm; K[6] = 1 / srate; K[7] = pos16 + inc16 * i0;
        for (int i = 0; i < m; ++i) { B[0][i] = inL[i0 + i]; B[1][i] = inR[i0 + i]; }
        if (coldUsedMask) { // the hoisted: only check input groups that actually feed a hoisted instruction
            unsigned ch = fresh ? 0xFFFFu : 0u;
            if (coldUsedMask & ((1u << KIN) - 1u)) {
                for (int q = 0; q < KIN; ++q) if ((coldUsedMask & (1u << q)) && !(K[q] == seen[q])) { ch |= 1u << q; seen[q] = K[q]; }
            }
            if ((coldUsedMask & (1u << KIN)) && !(gate == seen[KIN])) { ch |= 1u << KIN; seen[KIN] = gate; }
            if ((coldUsedMask & (1u << (KIN + 1))) && !(vel == seen[KIN + 1])) { ch |= 1u << (KIN + 1); seen[KIN + 1] = vel; }
            if ((coldUsedMask & (1u << (KIN + 2))) && !(double(trackNote) == seen[KIN + 2])) { ch |= 1u << (KIN + 2); seen[KIN + 2] = double(trackNote); }
            if (coldUsedMask & (1u << KX)) {
                for (int q = 0; q < NKNOB - 4; ++q) if (!(K[KP5 + q] == seen[KIN + 3 + q])) { ch |= 1u << KX; seen[KIN + 3 + q] = K[KP5 + q]; }
            }
            fresh = false;
            if (ch) for (int c = 0; c < ncold; ++c) if (dec[size_t(c)].mask & ch) exec<1>(&dec[size_t(c)], &dec[size_t(c)] + 1, 1, bpm, pos16, inc16, i0);
        }
        if (fm) frameChunk(*fm); // (49.6: last chunk's spectra no longer new)
        Dec* const from = dec.data() + ncold, * const to = dec.data() + dec.size();
        if (m == CHUNK) exec<CHUNK>(from, to, m, bpm, pos16, inc16, i0);
        else if (m == 1) exec<1>(from, to, m, bpm, pos16, inc16, i0);
        else exec<0>(from, to, m, bpm, pos16, inc16, i0);
        for (int i = 0; i < m; ++i) { outL[i0 + i] = float(B[0][i]); outR[i0 + i] = float(B[1][i]); }
        tick = (tick + uint32_t(m)) & 7;
    }
    // (what a program keeps, kept finite: a NaN or an infinity in a register or a biquad's memory starts it over at 0,
    // looked at once a chunk's worth of samples has run, so a voice's machine, a sample a call, looks every 64th; a
    // hoisted result so zeroed is worked out again)
    if ((since += n) < CHUNK) return;
    since = 0;
    for (int j = 0; j < nkw; ++j) {
        double& v = K[kw[j]];
        if (!std::isfinite(v)) { v = 0; if (coldK[kw[j]]) fresh = true; }
    }
    if (qused) for (int q = 0; q < NBQ; ++q) if ((qused >> q) & 1) if (!std::isfinite(Q[q].z1[0] + Q[q].z1[1] + Q[q].z2[0] + Q[q].z2[1])) Q[q].reset();
    // (49.4) the vector instructions' memory likewise (the vector registers themselves keep nothing: verify has each
    // written before it is read, every chunk)
    for (double& v : vst) if (!std::isfinite(v)) v = 0;
    if (pr.region) for (double& v : S) if (!std::isfinite(v)) v = 0; // (version 4: a region's feedback likewise)
    for (double& v : rmem) if (!std::isfinite(v)) v = 0; // (spec 74: the rates' half-bands)
}

} // namespace s88::mc
