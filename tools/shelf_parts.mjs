// Unmounted display studies, like model-lab-parts. Estimated proportions,
// in cm. The workshop takes metres. No new playable fits or presets.
import { Stand } from '../tests/table/drawn.mjs';
import { material, workshop } from './instruments/core.mjs';
import { carved } from '../parts/plucked/carve.mjs';
import { wire } from '../parts/string/part.mjs';
import { section } from '../parts/tube/part.mjs';
import { worldPanel } from './model-lab-parts.mjs';
import { move } from './shelf_raster.mjs';

const {K,MATERIAL}=Stand, {at,mul,tip,turn,roll,lathe}=K;
const quarter=Math.PI/2;
/** @typedef {import('./shelf_raster.mjs').Row} Row
 * @typedef {[number,number,number]} Point
 * @typedef {[number,number]} Pair */
/** @param {string} name */
export function study(name) {
  /** @type {Row[]} */
  const rows=[];
  const shop=workshop('none');
  /** @param {string} of @param {Row[0]} mesh @param {Float32Array} matrix @param {number[]} [colour] */
  function add(of,mesh,matrix,colour) {
    rows.push([mesh,matrix,MATERIAL[of],colour??material(of).colour,0]);
  }
  /** @param {string} of @param {number} x @param {number} y @param {number} z @param {number} w @param {number} h @param {number} d */
  function block(of,x,y,z,w,h,d) {
    shop.block(of,[x/100,y/100,z/100],[w/100,h/100,d/100]);
  }
  /** @param {string} of @param {Point} a @param {Point} b @param {number} r */
  function rod(of,a,b,r) {
    // K.tube uses the z axis to construct a perpendicular.
    if (a[0]===b[0] && a[1]===b[1]) {
      const length=Math.abs(b[2]-a[2]);
      add(of,lathe([[.001,0],[r,0],[r,length],[.001,length]],16),
        mul(at(...a),roll(Math.sign(b[2]-a[2])*quarter)));
    } else add(of,K.tube([a,b],r,14),at());
  }
  /** @param {Point} a @param {Point} b */
  function string(a,b,r=.10,of='nickelSilver') {
    const length=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])/100;
    const stock={of,diameter:r/50};
    wire(shop,stock,[a.map(v=>v/100),b.map(v=>v/100)],0,{...stock,length},[],length);
  }
  /** @param {string} of @param {number} x @param {number} y @param {number} z @param {number} r */
  function disk(of,x,y,z,r,h=.25) {
    add(of,lathe([[.001,0],[r,0],[r,h],[.001,h]],44),at(x,y,z));
  }
  /** @param {string} of @param {Pair[]} outline @param {number} thickness */
  function slab(of,outline,thickness,y=0) {
    add(of,carved({outline,thickness,edge:Math.min(.38,thickness*.4)},true),at(0,y-thickness,0));
  }
  let elevation=1.23,side=.12,angle=0;
  const red=[.58,.024,.014],blue=[.018,.23,.31];

  const panel = worldPanel(name);
  if (panel) {
    // The original panel meshes are already in Room centimetres.
    for (const part of panel) {
      const of = part.material === 'wood' ? 'birch' : part.material === 'skin' ? 'calfskin' : part.material;
      add(of, part.mesh, at());
    }
    if (name==='gyil') { side=.32; elevation=.42; }
    if (name==='gayageum') { side=.25; elevation=1; angle=.32; }
    if (name==='haegeum') { side=.35; elevation=.18; angle=.8; }
    if (name==='santur') { side=.1; elevation=.94; }
  } else if (name==='janggu') {
    // Turn two flared chambers on one waist, with skin and rope hoops
    // overhanging the mouths. Each pair of cords has a sliding tensioner.
    const axis = tip(-quarter);
    add('rosewood',lathe([[0,-30],[17,-30],[17,-26],[13,-19],[6,-8],[5,0],
      [6,8],[13,19],[17,26],[17,30],[0,30]],56),axis,red);
    for (const end of [-1,1]) {
      add('calfskin',lathe([[0,-.3],[21,-.3],[21,.3],[0,.3]],56),mul(at(30*end,0,0),axis));
      add('walnut',lathe([[20,-.8],[21,-.8],[21,.8],[20,.8],[20,-.8]],56),mul(at(30*end,0,0),axis));
    }
    for (let i=0;i<8;i++) {
      const a=i*Math.PI/4, y=20*Math.cos(a), z=20*Math.sin(a);
      for (const d of [-1,1]) {
        const b=a+d*Math.PI/8;
        rod('calfskin',[-30,y,z],[30,20*Math.cos(b),20*Math.sin(b)],.36);
      }
      add('walnut',K.box(5,2,5,.6),mul(at(-16,y,z),roll(a)));
    }
    elevation=.22; side=-.36; angle=-.12;
  } else if (name==='tape') {
    // A short exposed span between two hubs on a smoked cassette.
    add('rubber',K.box(10,1,6.3,.35),at());
    block('aluminium',0,.51,-.45,9,.18,4.35);
    block('ebony',0,.65,-.4,7.3,.22,2.8);
    for(const x of [-2.3,2.3]) {
      disk('ivorySubstitute',x,.8,-.4,1.14);
      disk('ebony',x,1.07,-.4,.61);
      for(let i=0;i<6;i++) disk('bone',x+.57*Math.cos(i*1.047),1.32,-.4+.57*Math.sin(i*1.047),.12);
    }
    block('copper',0,.58,2.38,7.35,.18,.45);
    elevation=1.34; angle=-.12;
  } else if (['pipa','bouzouki','tres','theorbo','resonator'].includes(name)) {
    const pipa=name==='pipa',tres=name==='tres',bass=name==='theorbo',cone=name==='resonator';
    const guitar=tres||cone,neck=pipa?18:bass?53:tres?27:44;
    const top=pipa?'birch':cone?'maple':'spruce';
    const widths=guitar?[5,13,15,14,10,11,17,18,16,10,3]:pipa?[3,5,7,9,12,15,17,17,15,10,2]:[3,6,9,12,14,16,17,17,14,9,2];
    /** @type {Pair[]} */
    const edge=widths.map((w,i)=>[5*i-25,-w]);
    const outline=edge.concat([...edge].reverse().map(([x,z])=>[x,-z]));
    slab('walnut',outline,guitar?9:4,-.7);
    if (!guitar) add('rosewood',lathe([[.01,-13],[9,-11],[14,-7],[16,-3],[.01,-3]],48),mul(at(5,0,0),K.size(1.16,1,.92)));
    slab(top,outline,.85);
    const nut=-25-neck,bridge=pipa?17:12,board=pipa?-25:-6;
    block('walnut',nut+neck/2,-2,0,neck+3,4.1,5.6);
    block('ebony',(nut+board)/2,.25,0,board-nut,.65,5.6);
    block('rosewood',nut-7,-.6,0,14,2.7,6.4);
    block('bone',nut,.86,0,.55,.8,5.4);
    if (bass) {
      block('walnut',nut-29,-1,-3.2,58,2.5,4.4);
      block('walnut',nut-51,-.8,-5,17,3,5);
      for(let i=0;i<7;i++) {
        const x=nut-43-2.4*i;
        rod('ebony',[x,0,-6],[x,0,-10],.71);
        string([x,.85,-6+i*.44],[bridge,1,-6+i*.41],.12,'bronze');
      }
    }
    if (cone) {
      disk('chrome',9,0,0,12.9);
      disk('ebony',9,.25,0,11.6);
      add('aluminium',lathe([[.01,1.9],[4,1.65],[11,.43],[12,.46]],64),at(9,0,0));
      for(let i=0;i<36;i++) {
        const a=i*Math.PI/18;
        rod('springSteel',[9+5*Math.sin(a),1.65,5*Math.cos(a)],[9+11*Math.sin(a),.55,11*Math.cos(a)],.27);
      }
      for (const z of [-8,8]) { disk('silver',-9,0,z,3.4); disk('castIron',-9,.26,z,2.85); }
    } else if (!pipa) {
      for (const [i,of] of ['ebony','bone','walnut','ebony'].entries()) disk(of,-.8,i*.13,0,6-i*.6,.15);
      if (bass) for(let i=-3;i<=3;i++) rod('beech',[i-.8,.6,-3],[i-.8,.6,3],.18);
    }
    const courses=tres?3:pipa?4:bass?7:cone?6:4;
    const paired=tres||name==='bouzouki';
    for(let j=0;j<courses;j++) {
      const z=4.3*(j/(courses-1)-.5);
      for(let k=0;k<(paired?2:1);k++) string([nut,1.4,z+k*.36],[bridge,cone?2.45:1.6,z*1.34+k*.36],.115);
    }
    block('rosewood',bridge,cone?2.14:.83,0,2.4,1.5,bass?15:10);
    for(let j=1;j<=(bass?10:pipa?24:19);j++) {
      const x=nut+(bridge-nut)*(1-2**(-j/12));
      block(pipa?'beech':'nickelSilver',x,pipa?.77:.64,0,pipa?.68:.22,pipa?1:.22,pipa?8:5.7);
    }
    for(let i=0;i<(paired?2*courses:courses);i++) {
      const sign=i%2?1:-1,x=nut-2-3*Math.floor(i/2);
      rod(pipa?'ebony':'brass',[x,0,2*sign],[x,0,sign*(pipa?9:5)],pipa?.68:.38);
      disk(pipa?'walnut':'ivorySubstitute',x,-.6,sign*(pipa?9:5),1,1.3);
    }
    angle=pipa?.38:tres?-.16:bass?.37:cone?-.38:-.46;
    elevation=pipa?1.38:bass?1.05:1.27;
  } else if (['guqin','qanun','monochord','pedal-steel'].includes(name)) {
    const qin=name==='guqin',fan=name==='qanun',steel=name==='pedal-steel';
    const w=fan?42:steel?24:qin?18:10,n=fan?24:steel?10:qin?7:1;
    if (fan) {
      slab('walnut',[[-23,-21],[48,-21],[48,21],[-48,21]],6);
      slab('birch',[[-22,-20],[47,-20],[47,20],[-46,20]],.6,.4);
      for (const z of [-11,0,11]) {
        disk('rosewood',10,.4,z,5);disk('ebony',10,.68,z,4.3);
        for(let i=-3;i<4;i++) for(let j=-3;j<4;j++) if(i*i+j*j<12) disk('beech',10+i,.95,z+j,.34);
        block('calfskin',37,.45,z,14,.24,10);
      }
    } else if (qin) {
      /** @type {Pair[]} */
      const line=[[-60,-7],[-47,-7],[-44,-6],[-42,-7],[-8,-8],[0,-6],[6,-8],[39,-9],[40,-7],[46,-7],[47,-10],[60,-10]];
      slab('rosewood',line.concat([...line].reverse().map(([x,z])=>[x,-z])),5);
      for(let j=1;j<=13;j++)disk('ivorySubstitute',-48+7.6*(j-1),.1,-5.8,.55);
    } else block(steel?'maple':'walnut',0,-3,0,99,6,w);
    const end=qin?55:fan?39:44;
    block('ebony',end,.96,0,1.6,1.8,w-.9);
    if(!fan) block('bone',-end,.85,0,1.1,1.7,w-2);
    if (steel) {
      block('ebony',-4,.3,0,61,.7,18);
      for(let j=1;j<25;j++)block('bone',-32+79*(1-2**(-j/12)),.72,0,.23,.16,17);
      block('blackLacquer',35,.7,0,5,1.4,20);
      for(const x of [-46,46]) for(const z of [-10,10]) rod('chrome',[x,-5,z],[1.07*x,-62,1.4*z],1.2);
      block('aluminium',0,-57,14,99,3,2);
      for(let i=0;i<5;i++) {
        const x=-34+6*i;
        rod('springSteel',[x,-5,9],[x,-58,14],.4);
        block('chrome',x,-59,9,3,1.2,12);
      }
      elevation=.55;side=-.35;
    } else angle=qin?.36:fan?-.12:-.34;
    for(let i=0;i<n;i++) {
      const z=(w-4)*((i+.5)/n-.5),x=fan?-32-z*.59:-end;
      if(fan) {
        disk('ebony',x,0,z,.64,2.5);
        for(let j=0;j<4;j++) block('brass',x+4+j*1.1,.95,z,.6,1.36,1);
      }
      if(steel)disk('chrome',x+2*(i%2),0,z,.85,2.7);
      string([x,1.9,z],[end,1.9,z],n===1?.32:.12,i%3?'nickelSilver':'bronze');
    }
    if (n===1) { disk('brass',-47,0,0,1.3,3); block('beech',-13,1,0,1.2,2,8); }
  } else if (['toy','combo','melodica'].includes(name)) {
    const toy=name==='toy',organ=name==='combo',n=toy?15:organ?29:19,w=n*2.4;
    add('enamel',K.box(w+5,5,20,1),at(0,-2.5,0),organ?[.14,.025,.022]:toy?red:blue);
    for(let j=0;j<n;j++) {
      const x=(j+.5)*2.4-w/2;
      block('ivorySubstitute',x,1,1,2.28,2,14);
      if(j<n-1 && ![2,6].includes(j%7)) block('ebony',x+1.2,2.45,-1.6,1.38,1.44,8.6);
    }
    if (toy) {
      add('enamel',K.box(w+5,20,13,.65),at(0,8,-12),red);
      block('rosewood',0,18,-12,w+7,1.6,15);
      for(const x of [-17,17])for(const z of [-12,6])rod('walnut',[x,-5,z],[x,-13,z],1.4);
      for(let j=-6;j<=6;j++)block('rosewood',j*2.3,10,-5.4,.9,7,.4);
      elevation=.58;side=.44;
    } else if(organ) {
      block('walnut',0,.4,-14,w+5,10,18);
      for(let j=0;j<16;j++)block(j%3?'bone':'blackLacquer',j*3-30,5.7,-10,2.67,1.6,5);
      for(let j=0;j<4;j++)disk('ebony',18+j*4,5,-10,1.35,2.2);
      elevation=.82;side=-.48;
    } else {
      rod('blackLacquer',[-w/2,0,0],[-w/2-10,0,0],1.9);
      block('ebony',-w/2-11,0,0,5,2,5);
      angle=.35;
    }
  } else if (['ney','reed-pipe','didgeridoo','sho'].includes(name)) {
    const sho=name==='sho',ney=name==='ney',didge=name==='didgeridoo';
    const height=didge?126:ney?62:36;
    if(sho) {
      add('blackLacquer',lathe([[.01,0],[4,0],[6,2],[6,6],[.01,6]],48),at());
      rod('ebony',[0,3,0],[12,3,0],1.65);
      rod('bone',[11,3,0],[13,3,0],1.35);
    }
    for(let j=0;j<(sho?17:1);j++) {
      const a=2*Math.PI*j/17,x=sho?4.25*Math.sin(a):0,z=sho?4.25*Math.cos(a):0;
      const h=sho?27+18*(1+Math.sin(2*a+.4))/2:height;
      const r=sho?.71:didge?2.6:ney?1.45:1.26;
      section(shop,{of:didge?'walnut':sho||ney?'cane':'grenadilla',wall:r*.0025},[x/100,0,z/100],
        [[0,r*(didge?.048:.016)],[h*.002,r*(didge?.028:.016)],[h/100,r*.015]]);
      if (sho) {
        for(const y of [7,19,23])disk('brass',x,y,z,.88,.85);
        if(j%2===0)disk('ebony',x,h-1,z,.82,.82);
      } else if(didge) {
        for(const y of [5,7,9,24,25,27,116,118])disk('beech',0,y,0,y<10?6.5-y*.1:y<28?4.4:2.87,1.08);
      } else {
        if(ney) {
          for(let i=1;i<9;i++)disk('walnut',0,i*h/9,0,r*1.12,.46);
          add('ebony',lathe([[1,0],[1.7,0],[2.6,2.3],[1,2.3],[1,0]],36),at(0,h,0));
        } else {
          for (const y of [1,2,h-1]) disk('brass',0,y,0,r*1.15,.54);
          block('cane',0,h+.6,1,.88,.95,1);
          add('ebony',lathe([[1,0],[1.58,1],[.72,6],[.01,6]],32),at(0,h,0));
          block('cane',0,h+4,1,.96,5,.25);
          disk('brass',0,h+1,0,1.72,1.5);
        }
        for(let i=0;i<6;i++) {
          const y=h*(.21+i*.057+(i>2?.06:0));
          const face=mul(at(0,y,r*.92),roll(quarter));
          if(!ney) add('brass',lathe([[.52,.25],[.67,.25],[.67,.39],[.52,.39]],24),face);
          add('ebony',lathe([[.01,0],[.51,0],[.51,.41],[.01,.41]],20),face);
        }
      }
    }
    elevation=sho?.32:.21; angle=sho?.24:ney?1.12:1.94;
  } else if(name==='glass-bowls') {
    rod('brass',[-44,0,0],[44,0,0],1.3);
    for(const x of [-42,42])block('walnut',x,-9,0,3,24,9);
    block('walnut',0,-21,0,91,3,19);
    for(let i=0;i<22;i++) {
      const r=17-i*.5,x=33-i*3.2;
      add('glass',lathe([[1,-9],[r*.55,-8],[r*.93,-4],[r,0],[r-.6,0],[r*.8,-4],[1,-8]],52),
        mul(at(x,0,0),tip(-quarter)),[.32,.57,.63]);
      add('silver',lathe([[r-.8,0],[r+.2,0],[r+.2,.64],[r-.8,.64]],52),mul(at(x,0,0),tip(-quarter)));
    }
    side=.45;elevation=.31;
  } else if(name==='bar-and-bow') {
    block('aluminium',0,0,0,40,1.6,6);
    for(const x of [-11,11]) {
      disk('ebony',x,-4,0,1.42,3.2);disk('brass',x,.8,0,.62,.6);
    }
    block('walnut',0,-5,0,36,2,9);
    rod('horsehair',[-25,-14,3],[6,19,3],.52);
    rod('rosewood',[-28,-13,3],[4,21,3],.64);
    rod('ebony',[-29,-14,3],[-25,-14,3],1.4);
    rod('bone',[4,21,3],[6,19,3],.55);
    elevation=.61;angle=-.21;
  } else if (name==='guiro') {
    // The carved grooves and hollow ends follow the gourd's long axis.
    /** @type {Pair[]} */
    const profile=[[.1,-19],[2,-18],[4,-16],[5,-13]];
    for(let i=0;i<28;i++) profile.push([5,-12+i*.7],[4.65,-11.65+i*.7]);
    profile.push([5,8],[4,11],[2.4,14],[2,18],[1.4,18],[1.4,14]);
    add('maple',lathe(profile,40),tip(quarter));
    rod('rosewood',[-11,-8,1],[15,-6,1],.38);
    rod('walnut',[10,-6.4,1],[16,-5.9,1],.84);
    elevation=.22;angle=.32;
  } else if (name==='washboard') {
    for(const x of [-16,16]) block('walnut',x,0,0,3,54,3);
    for(const y of [-18,13,24]) block('maple',0,y,0,30,3,3);
    block('maple',0,18,0,29,10,1.6);
    block('aluminium',0,-2,0,29,29,.6);
    for(let i=0;i<22;i++) {
      const y=-15.6+i*1.25;
      rod('aluminium',[-14.5,y,.28],[14.5,y,.28],.6);
    }
    elevation=.14;side=.32;angle=-.62;
  } else if (name==='sleigh-bells') {
    rod('rosewood',[-21,0,0],[-6,0,0],1.65);
    block('walnut',5,0,0,23,2.6,3);
    for(let i=0;i<5;i++) for(const s of [-1,1]) {
      const x=-4+i*4.6;
      rod('brass',[x,s,0],[x,2.6*s,0],.47);
      const place=mul(at(x,4.3*s,0),roll(quarter));
      add('brass',lathe([[.15,-2],[1.45,-1.4],[2,0],[1.45,1.4],[.7,1.85],[.5,1.85]],26),place);
      add('ebony',K.box(2.8,.15,.14,.04),at(x,4.3*s,1.79));
    }
    elevation=.22;angle=.28;
  } else if (name==='jaw-harp') {
    const a=Array.from({length:33},(_,i)=>.64+i*(2*Math.PI-1.28)/32);
    add('nickelSilver',K.tube(a.map(t=>[2.7*Math.cos(t),2.7*Math.sin(t),0]),.36,12),at());
    for(const s of [-1,1]) {
      rod('nickelSilver',[2.16,s*1.62,0],[4,s*.48,0],.36);
      rod('nickelSilver',[4,s*.48,0],[9,s*.48,0],.36);
    }
    block('brass',3.7,0,0,12.6,.22,.1);
    rod('brass',[10,0,0],[10,0,1.65],.13);
    elevation=.32;angle=-.22;
  } else if (name==='cuica') {
    add('aluminium',lathe([[13,-16],[13,16],[12.5,16],[12.5,-16],[13,-16]],52),at());
    disk('calfskin',0,16,0,13,.36);
    rod('maple',[0,15.9,0],[0,-21,0],.48);
    for(const y of [-15,15])add('chrome',lathe([[13,y],[14,y],[14,y+1.3],[13,y+1.3]],52),at());
    for(let i=0;i<8;i++) {
      const a=i*quarter/2,x=13.7*Math.cos(a),z=13.7*Math.sin(a);
      rod('chrome',[x,-15,z],[x,16,z],.34);
    }
    elevation=-.62;angle=-1.18;
  } else if (name==='claves') {
    for (const s of [-1,1]) {
      const stick=lathe([[.01,-12],[1.25,-12],[1.4,-11.7],[1.4,11.7],[1.25,12],[.01,12]],32);
      add(s<0?'rosewood':'maple',stick,mul(at(0,s*2.8,0),tip(quarter+s*.08)));
    }
    elevation=.28; angle=.41;
  } else if (name==='triangle') {
    add('nickelSilver',K.tube([[-7,-9,0],[9,-9,0],[10,-8,0],[.6,9,0],[-.6,9,0],[-10,-8,0]],.53,20),at());
    rod('nickelSilver',[-15,-7,0],[-6,10,0],.32);
    rod('ebony',[-15,-7,0],[-12,-1.33,0],.61);
    elevation=.26; angle=.19;
  } else if (name==='cajon') {
    block('walnut',0,0,0,30,46,30);
    block('maple',0,0,15,30,46,.6);
    for (const x of [-14,14]) for (let y=-21;y<=21;y+=7)
      rod('brass',[x,y,15.28],[x,y,15.5],.27);
    for (const x of [-12,12]) for (const z of [-12,12]) disk('rubber',x,-24,z,1,1);
    elevation=.33; side=-.68;
  } else if (name==='shaker') {
    disk('aluminium',0,-9,0,3.5,18);
    for (const y of [-9,8]) disk('ebony',0,y,0,3.65,1);
    for (const y of [-6,-5.25,5,5.75]) disk('brass',0,y,0,3.55,.35);
    angle=1.14; elevation=.22;
  } else if (['frame-drum','darbuka','djembe'].includes(name)) {
    const frame=name==='frame-drum', metal=name==='darbuka';
    const r=frame?21:metal?11:15, h=frame?8:metal?42:56;
    /** @type {Pair[]} */
    const shell=frame?[[r,-h],[r,0],[r-1,0],[r-1,-h],[r,-h]]:
      [[.63*r,-h],[.74*r,-h],[.42*r,-h*.48],[.86*r,-h*.32],[r,-3],[r,0]];
    add(metal?'aluminium':'walnut',lathe(shell,64),at());
    disk('calfskin',0,0,0,r,.3);
    for (const y of [-1,frame?-h:-h*.34])
      disk(metal?'brass':'rosewood',0,y,0,y===-1||frame?r+.35:r*.84,.92);
    for(let i=0;i<20;i++) {
      const a=i*Math.PI/10, b=a+Math.PI/20;
      const x=r+.13;
      if (!frame) for (const t of [a,a+Math.PI/10])
        rod(metal?'chrome':'maple',[x*Math.cos(t),-1,x*Math.sin(t)],
          [.83*x*Math.cos(b),-h*.34,.83*x*Math.sin(b)],.17);
    }
    elevation=frame?1.12:.53; angle=frame?0:1.02;
  } else if(name==='timpani') {
    add('copper',lathe([[.1,-29],[8,-28],[21,-23],[30,-13],[32,0]],72),at());
    disk('calfskin',0,0,0,32,1);
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4,x=32*Math.sin(a),z=32*Math.cos(a);
      rod('castIron',[x,1,z],[x*.44,-34,z*.44],1.57);
      disk('chrome',x,0,z,1.7,2);
    }
    add('brass',lathe([[31,1],[33,1],[33,-2],[31,-2]],72),at());
    disk('castIron',0,-36,0,17,3);elevation=.39;
  } else throw Error(name);

  /** @type {{of:string,at:Point,size?:Point,rings?:Pair[],line?:Point[],radius:number}[]} */
  const members=shop.draw;
  for (const part of members) {
    const mesh=part.size?K.box(...part.size,Math.min(...part.size)*.11):
      part.rings?lathe(part.rings,44):K.tube(part.line,part.radius,10);
    add(part.of,mesh,at(...part.at));
  }
  return move(rows,mul(tip(angle),mul(roll(elevation),turn(side))));
}

// Fit the shelf pieces in the same local coordinates as the attached
// instrument. The play map can describe the player's reach instead (the
// trombone's 'bell' is on the slide, well below the actual flare).
/** @param {string} kind @param {string} source
 * @param {{of:string,at:number[],size?:number[],rings?:number[][],axis?:string,holder?:boolean}[]} draw
 * @param {{x:number,y:number,z:number,tip:number,roll:number}} pose
 * @param {string[]} skip */
export function fittings(kind, source, draw, pose, skip) {
  /** @type {Row[]} */
  const rows = [];
  const root = mul(at(pose.x,pose.y,pose.z),mul(tip(pose.tip),roll(pose.roll)));
  /** @param {string} of @param {Row[0]} mesh @param {Float32Array} matrix @param {number[]} [colour] */
  function add(of,mesh,matrix,colour) {
    rows.push([mesh,mul(root,matrix),MATERIAL[of],colour ?? material(of).colour,0]);
  }
  if (kind === 'tenor-trombone') {
    const flare = draw.find(q=>q.of==='brassLacquered' && q.axis==='x' && q.rings);
    if (!flare?.rings) throw Error('Missing trombone flare');
    const [x=0,y=0,z=0] = flare.at;
    const rim = x + Math.max(...flare.rings.map(([,length=0])=>length));
    if (source === 'plunger-trombone') {
      const {plunger,stick} = Stand.LOOKS.trombone.shapes(K);
      // The tank's mute faces up. The tenor bell opens to the right.
      const end = mul(at(rim,y,z),tip(quarter));
      add('rubber',plunger,end,[.56,.09,.045]);
      add('beech',stick,end);
    }
    return {rows,bell:[pose.x+rim,pose.y+y,pose.z+z]};
  }
  if (kind === 'harmonica') {
    // Keep the ten-channel maple comb and both brass reed plates. Recess
    // the dark throats just inside the ports, behind the ends of the teeth.
    draw.forEach((q,i)=>{ if (!q.holder && ['nickelSilver','chrome'].includes(q.of)) skip.push('near'+i); });
    for (let i=0;i<10;i++) add('ebony',K.box(.63,.7,.04,.012),at(.8*i-3.6,12.5,1.12),[.009,.005,.003]);
    for (const s of [-1,1]) {
      // Pressed covers slope into the lip and flatten at the screw tabs.
      const cover=K.sheet((/** @type {number} */ u,/** @type {number} */ v)=>{
        const x=10.1*(u-.5), rise=Math.min(1,Math.max(0,(4.55-Math.abs(x))*2));
        return [x,12.5+s*(.51+.47*rise*(1-v**5)),2.32*v-1.2];
      },80,16,.09);
      add('aluminium',cover,at(),[.93,.95,.98]);
      for (const x of [-4.76,4.76]) {
        add('brass',lathe([[.001,0],[.16,0],[.16,.055],[.12,.09],[.001,.09]],24),
          mul(at(x,12.5+s*.55,0),roll(s<0?Math.PI:0)));
        add('ebony',K.box(.21,.02,.038,.006),at(x,12.5+s*.64,0));
      }
    }
    return {rows};
  }

  // The old fits use plain anchor blocks. Follow the crowned rest and
  // tapered tail profiles in parts/bowedneck, retaining the string ends.
  draw.forEach((q,i)=>{
    if (q.holder || q.of!=='ebony' || !q.size) return;
    const [w=0,h=0,d=0]=q.size, [x=0,y=0,z=0]=q.at;
    if (d<5) return; // nut and bow
    skip.push('near'+i);
    if (kind==='steel-guitar') return;
    const rest=kind==='violin';
    const widths=rest?[.05,.8,1,.98,.77,.05]:[.04,.93,1,.87,.58,.45,.39];
    // The plucked fit ties its six strings halfway along the old block.
    // Keep the broad end there, with the narrow end at the tail gut.
    const mesh=K.sheet((/** @type {number} */ u,/** @type {number} */ v)=>{
      const f=u*(widths.length-1), j=Math.min(widths.length-2,Math.floor(f));
      const width=(widths[j]??0)*(j+1-f)+(widths[j+1]??0)*(f-j);
      const a=2*Math.PI*v;
      return [w*(rest?u-.5:u*.8-.25),h*.5*Math.sin(a)-(rest?0:3*(u-.33)),d*.5*width*Math.cos(a)];
    },30,32,.06);
    add('ebony',mesh,at(x,y,z));
    if (!rest) for (let j=0;j<6;j++)
      add('brass',lathe([[.01,0],[.32,0],[.32,1],[.22,1.14],[.01,1.14]],16),
        at(x,y+.35,z+(j-2.5)*1.184));
  });
  if (kind==='steel-guitar') {
    // Two adjacent blocks were the saddle support and string anchor.
    // Join them into one pin bridge with thin wings and a bone saddle.
    /** @type {Pair[]} */
    const outline = [[-1.5,-7],[.3,-7],[.4,-4],[2,-3.5],[2,3.5],[.4,4],[.3,7],[-1.5,7]];
    add('rosewood',carved({outline,thickness:1.42,edge:.26},true),at(37.7,10.12,0));
    add('bone',K.box(.34,.55,7.5,.08),at(36.7,11.725,0));
    for(let i=0;i<6;i++) add('bone',lathe([[.01,0],[.28,0],[.28,.14],[.19,.28],[.01,.3]],16),
      at(38.7,11.53,(i-2.5)*1.184));
  }
  return {rows};
}
