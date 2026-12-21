import sys
s = open(sys.argv[1]).read(); at = "        v4.stepFrame(s.vox4Runner, x);"
assert at in s
s = s.replace(at, at + """
        { if (gTap_) { const Seg& hd = segs[vp.segStart]; float m[4] = { float(vox4Spk), spoken ? 0.f : 1.f, float(hd.ph[0] ? hd.ph[0] * 256 + hd.ph[1] : hd.k[0] * 256 + hd.k[1]), pProg };
            std::fwrite(m, 4, 4, gTap_); std::fwrite(s.vox4Runner.h[1], 4, 256, gTap_); std::fwrite(s.vox4Runner.y, 4, 52, gTap_); } }""")
open(sys.argv[2], 'w').write('#include <cstdio>\nextern FILE* gTap_;\n' + s)
