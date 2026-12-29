// Native because SPL cannot hold the bending modes and sample the same
// moving steel at two pickups. Coordinates start at the lower left facing +X.
#pragma once
#include "Rung.h"

namespace s88::tabletop {
class Plate : public Thing {
    using D = dials::plate;
    static constexpr float PI = 3.14159265f, PICKUP = .04f;
    // Keep the bass lattice intact, then thin both wave numbers.
    static constexpr int NX=20, NY=12, N=NX*NY;
    static constexpr int X[NX]={1,2,3,4,5,6,7,8,9,10,12,15,19,24,30,38,46,56,68,80};
    static constexpr int Y[NY]={1,2,3,4,5,6,8,12,18,25,33,42};
    using Bank = std::array<float,N>;
    Bank x{}, v{}, c{}, s{}, baseC{}, baseS{}, k2{}, omega{}, airA{}, airB{};
    Bank footprint{}, skew{}, scatter{};
    // The compression of the felt head dies in a few ms. The suspension
    // rocks much more slowly, changing the pull along the two axes.
    float headX=0, headV=0, headC=0, headS=0;
    float rock=0, speed=0, strain=0, flex=0;
    float feltEnergy=0, compression=0, stored=0, flow=0, fine=0;
    struct Point {
        Bank weight{}, target{}, delta{};
        int moving=0;
        float row[NY], last=-1;
        void height(float h) {
            for (int j=0;j<NY;++j) row[j]=s88m::sin(PI*float(Y[j])*h);
        }
        void slide(float u, int span=0, const Bank* patch=nullptr) {
            if (last==u) return;
            moving=last<0 ? 0 : span;
            last=u;
            for (int i=0;i<NX;++i) {
                const float a=s88m::sin(PI*float(X[i])*u);
                for (int j=0;j<NY;++j) target[j*NX+i]=a*row[j];
            }
            if (patch) for (int i=0;i<N;++i) target[i]*=(*patch)[i];
            if (!moving) weight=target;
            else for (int i=0;i<N;++i) delta[i]=(target[i]-weight[i])/float(moving);
        }
        void advance() {
            if (!moving) return;
            if (!--moving) weight=target;
            else for (int i=0;i<N;++i) weight[i]+=delta[i];
        }
    } driver, left, right;
    float sr=48000, peak=0, strike=.5f, high=.46f, flash=0;
    bool live=false;
    struct Impact {
        float u, height, amount, width;
        int head, at;
    } due[STEP];
    int pending=0;
    void hit(float u, float h, float amount, int head, float width) {
        Point contact;
        contact.height(h); contact.slide(u);
        // Smooth temporal pulse and finite contact patch. A hard tip releases
        // sooner. Width is a diameter in cm, converted to an effective radius.
        constexpr float duration[]={.00068f,.00031f,.00011f,.000032f,.000011f};
        const float time=duration[std::clamp(head,0,4)], radius=width*.0025f;
        float prior=0, strikeEnergy=0;
        for (int i=0;i<N;++i) {
            const float t=time*omega[i];
            const float kick=amount*contact.weight[i]/((1+t*t)*(1+k2[i]*radius*radius));
            prior+=x[i]*x[i]+v[i]*v[i];
            strikeEnergy+=kick*kick;
            v[i]+=kick;
        }
        // Local indentation at impact. The broad head compresses against
        // the sheet. It stiffens under a harder blow.
        if (head==FELT) {
            const float rad=2*PI*(240+110*amount)/sr;
            const float release=s88m::exp(-245/sr);
            headC=release*s88m::cos(rad);
            headS=release*s88m::sin(rad);
            // A moving sheet yields under the felt. Only the local
            // compression makes a fresh thud. The whole push still rings.
            compression=strikeEnergy/(strikeEnergy+8*prior+1e-12f);
            headV+=.30f*amount*compression;
            feltEnergy+=strikeEnergy;
        } else flex+=amount*amount;
        strike=u; high=h; flash=1; live=true;
    }
    // Impact bends the sheet locally. As this strain spreads, transfer
    // a fraction of long-wave energy into shorter waves, preserving phase.
    // The weights sum to one. A node takes none and the small floor avoids
    // excessive gain in modes barely excited at the point of contact.
    void spread(float energy, float dt) {
        float rate=0, top=1;
        if (flex>0) {
            flex*=1-2.4f*dt;
            const float bending=flex/(flex+.22f);
            strain+=dt*(bending>strain ? 3.f : 1.f)*(bending-strain);
            rate=strain;
            if (strain<1e-6f && bending<1e-6f) strain=flex=0;
        }
        if (feltEnergy>0) {
            // Average the strain energy of the long waves over 200 ms.
            // Twice the mean potential energy estimates total motion.
            // A later electrical drive cannot keep an old blow alive.
            float bend=0;
            for (int i=0;i<N;++i) if (scatter[i]==0) bend+=x[i]*x[i];
            feltEnergy*=1-2.4f*dt;
            stored+=dt*5*(2*std::min(bend,feltEnergy)-stored);
            const float load=stored/(stored+2.6f);
            // The small distributed contribution persists through a roll.
            // Local strain couples more strongly on an isolated blow.
            constexpr float distributed=.011f;
            const float target=load*(distributed*load+(1-distributed)*compression*compression);
            flow+=dt*(target>flow ? 8.f : 10.f)*(target-flow);
            fine+=dt*5*(flow-fine);
            const float soft=flow*std::min(1.f,stored/energy);
            rate+=soft;
            // A second stage feeds the finest waves later. Its product
            // with the falling flow shortens their tail. Leave steel alone.
            if (rate>0) top=1-soft/rate*(1-std::min(1.f,1.55f*fine));
            if (feltEnergy<1e-8f && stored<1e-8f) feltEnergy=stored=flow=fine=0;
        }
        const float share=dt*1.2f*rate, keep=std::sqrt(1-share);
        float given=0;
        for (int i=0;i<N;++i) if (scatter[i]==0) {
            given+=x[i]*x[i]+v[i]*v[i];
            x[i]*=keep; v[i]*=keep;
        }
        given*=share;
        const float floor=1e-7f+.00001f*energy;
        for (int i=0;i<N;++i) if (scatter[i]>0) {
            const float mix=std::clamp((omega[i]/(2*PI)-2700)/1800,0.f,1.f);
            const float added=given*scatter[i]*(1-mix*(1-top));
            const float gain=std::sqrt(1+added/(floor+x[i]*x[i]+v[i]*v[i]));
            x[i]*=gain; v[i]*=gain;
        }
    }
    // Normalised phase space: x²+v² is modal energy. Stretch changes only
    // rotation angle. The small extra angle is under .007 rad at 44.1 kHz.
    void stretch(float energy, float dt) {
        const float pull=energy/(energy+12);
        speed+=dt*(23*(pull-rock)-.9f*speed);
        rock+=dt*speed;
        const float sway=360*std::clamp(rock-pull,-1.f,1.f);
        const float tension=2400*pull;
        if (flex>0 || feltEnergy>0) spread(energy,dt);
        if (std::fabs(headX)+std::fabs(headV)<1e-12f) headX=headV=0;
        for (int i=0;i<N;++i) {
            const float w=omega[i], delta=(tension+sway*skew[i])*k2[i]/7.85f;
            const float a=delta/(sr*(std::sqrt(w*w+delta)+w));
            const float b=1-.5f*a*a;
            c[i]=baseC[i]*b-baseS[i]*a;
            s[i]=baseS[i]*b+baseC[i]*a;
        }
        // Pair a bending wave with a shorter one. The fundamental modulates
        // the exchange, producing sidebands. Givens rotations can
        // return energy too, but never add any, even in a sustained roll.
        if (energy<.001f) return;
        const float a=dt*85*x[0]/std::sqrt(energy+4), b=std::sqrt(1-a*a);
        for (int j=0;j<NY;j++) for (int i=j*NX+1;i<j*NX+NX-4;++i) {
            const float lo=v[i], hi=v[i+4];
            v[i]=b*lo-a*hi; v[i+4]=a*lo+b*hi;
        }
    }
    typedef float Four __attribute__((vector_size(16)));
    static Four get(const Bank& q,int i) { Four f; std::memcpy(&f,&q[i],16); return f; }
    static void put(Bank& q,int i,Four f) { std::memcpy(&q[i],&f,16); }
    static float sum(Four f) { return (f[0]+f[1])+(f[2]+f[3]); }
public:
    void provision(double rate) override {
        sr=float(rate);
        driver.height(.49f); left.height(.71f); right.height(.28f);
        Point ear;
        ear.height(.54f); ear.slide(.23f); airA=ear.weight;
        ear.height(.38f); ear.slide(.74f); airB=ear.weight;
        // 1 mm steel, simply supported approximation to the corner springs.
        // Support drag plus constant steel loss factor eta = .00044.
        float total=0;
        constexpr float rigidity=200e9f*1e-9f/(12*(1-.3f*.3f));
        for (int i=0;i<N;++i) {
            const float a=PI*float(X[i%NX])/1.50f, b=PI*float(Y[i/NX])/.90f;
            const float k=k2[i]=a*a+b*b;
            const float w=omega[i]=std::sqrt((700+rigidity*k)*k/7.85f);
            skew[i]=(a*a-b*b)/k;
            // Average the force and back EMF over the same driver patch.
            footprint[i]=1/(1+.0018f*k);
            const float hz=w/(2*PI);
            scatter[i]=hz<400 ? 0 : 1/(1+hz*hz/9e6f);
            total+=scatter[i];
            const float loss=s88m::exp(-(1.15f+w*.00022f)/sr);
            c[i]=baseC[i]=loss*s88m::cos(w/sr);
            s[i]=baseS[i]=loss*s88m::sin(w/sr);
        }
        for (float& weight:scatter) weight/=total;
    }
    void reset() override {
        headX=headV=rock=speed=strain=flex=0;
        feltEnergy=compression=stored=flow=fine=0;
        x.fill(0); v.fill(0); c=baseC; s=baseS;
        left.last=right.last=driver.last=-1;
        pending=0; live=false; peak=flash=0; strike=.5f; high=.46f;
    }
    void key(World& w, int note, float amount) override {
        if (sung(w)) return;
        // A soft key stroke uses a broad felt head, a full stroke steel.
        const int head=std::clamp(int(amount*5),0,4);
        hit(std::clamp((float(note-32))/56.f,.04f,.96f),.46f,amount,head,5-4*amount);
    }
    void knocked(World&, float how) override { hit(.06f,.92f,how*.09f,FELT,4); }
    void transmitted(World& w, const Blow& q, float dv) override {
        const Vec p = w.me().local(q.at);
        hit(std::clamp(.5f-p.y/150,.06f,.94f),std::clamp((p.z-14)/90,.08f,.92f),.26f*dv,FELT,4);
    }
    bool struck(World& w, const Blow& q) override {
        const Vec p=w.me().local(q.met.at);
        if (q.with==WRENCH || q.met.solid>0 || std::fabs(p.y)>75 || p.z<14 || p.z>104) return false;
        const float j=q.joules(), amount=std::sqrt(j/(1+.16f*j));
        if (q.when<1 || pending==STEP) hit(.5f-p.y/150,(p.z-14)/90,amount,q.with,q.wide);
        else due[pending++]={.5f-p.y/150,(p.z-14)/90,amount,q.wide,q.with,std::min(int(q.when),w.span-1)};
        return true;
    }
    bool quiet() const override { return !live && !pending; }
    int tell(float* t) const override {
        t[0]=peak; t[1]=strike; t[2]=high; t[3]=flash; return 4;
    }
    void play(World& w,const Sound& in,Sound& out,int n) override {
        const float ears=w.dial(D::HEARS)*.01f, drive=w.dial(D::DRIVE)*.01f;
        // Transitive string closure includes our own bit exactly on a cycle.
        const bool loop=w.led[w.self] & some(w.self);
        std::array<float,STEP> a{}, b{};
        if (ears>0) {
            a=w.heard(w.me().place({0,40.5f,62.6f}),.45f);
            b=w.heard(w.me().place({0,-36,48.2f}),.45f);
        }
        const bool connected=drive>0 && w.inputs[w.self];
        const float coil=loop ? .011f : .05f*drive;
        for (int j=0;j<n;++j) {
            live |= (connected && (in.l[0][j] != 0 || in.r[0][j] != 0)) || a[j] != 0 || b[j] != 0;
        }
        if (quiet()) return;
        if (connected) driver.slide(w.dial(D::DRIVER)*.01f,w.span,&footprint);
        left.slide(w.dial(D::LEFT)*.01f,w.span); right.slide(w.dial(D::RIGHT)*.01f,w.span);
        const float felt=w.dial(D::DAMP)*.01f, decay=1-65*felt*felt/sr;
        // Passive ports, including pickup loading, whenever there is a return.
        // U = sqrt(scale) times shapes weighted by B (ears), coil and P (pickups).
        // y=U'v, v += U(u-y). ||U||² <= scale*N(2B²+coil²+2P²) < 1, so by expansion
        // delta E <= ||u||²-||y||², including at coincident resonances.
        // In pickup units u=(.45*a,.45*b,.6*wireMean). Thus mono return
        // <= .45 through both ears together and .6/sqrt(2) by self-wire.
        // A feed-forward electrical driver can supply external power.
        const float scale=48000/sr, B=.011f, P=.006f;
        const float load=(ears>0 || loop) ? scale*P*P : 0;
        for (int j=0;j<n;++j) {
            for (int k=0;k<pending;) {
                const Impact q=due[k];
                if (q.at>w.into+j) { ++k; continue; }
                hit(q.u,q.height,q.amount,q.head,q.width);
                due[k]=due[--pending];
            }
            driver.advance(); left.advance(); right.advance();
            Four l{}, r{}, f{}, g{}, d{};
            for (int i=0;i<N;i+=4) {
                const Four vel=get(v,i);
                l+=vel*get(left.weight,i); r+=vel*get(right.weight,i);
                if (ears>0) { f+=vel*get(airA,i); g+=vel*get(airB,i); }
                if (connected) d+=vel*get(driver.weight,i);
            }
            const float L=sum(l), R=sum(r);
            const float contact=headX;
            headX=headC*contact+headS*headV;
            headV=headC*headV-headS*contact;
            out.l[0][j]=PICKUP*L+contact;
            out.r[0][j]=PICKUP*R+contact;
            const float input=in.l[0][j]+in.r[0][j];
            // Back EMF opposes motion at the coil. Average parallel leads
            // in a circuit, including repeated copies of the same pickup.
            const float voltage=loop ? .3f*P/PICKUP*drive*input/float(w.inputs[w.self]) : 1.35f*input;
            const float push=scale*coil*(voltage-coil*sum(d));
            const float A=scale*B*(.45f*P/PICKUP*ears*a[j]-B*sum(f));
            const float C=scale*B*(.45f*P/PICKUP*ears*b[j]-B*sum(g));
            for (int i=0;i<N;i+=4) {
                Four vel=get(v,i);
                if (connected) vel+=get(driver.weight,i)*push;
                if (ears>0) vel+=get(airA,i)*A+get(airB,i)*C;
                if (load != 0) vel-=(get(left.weight,i)*L+get(right.weight,i)*R)*load;
                const Four pos=get(x,i), co=get(c,i), si=get(s,i);
                put(x,i,(co*pos+si*vel)*decay);
                put(v,i,(co*vel-si*pos)*decay);
            }
        }
        if (w.into+n==w.span) {
            float energy=0;
            for (int i=0;i<N;++i) energy+=x[i]*x[i]+v[i]*v[i];
            if (!(energy>=1e-9f) || !std::isfinite(energy)) { reset(); return; }
            const float dt=float(w.span)/sr;
            peak=std::min(1.f,std::sqrt(energy)*.16f);
            flash=std::max(0.f,flash-6*dt);
            stretch(energy,dt);
        }
    }
};
} // namespace s88::tabletop
