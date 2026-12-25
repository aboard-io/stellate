// The back stairs, five colleagues and what each of them has been told.
// Everything here is drawn once. The page moves the people, not the ink.
(function (root) {
'use strict';
const ink = '#3b1a12', cocoa = '#6b3220', cream = '#fff6df', wall = '#ffc23f';
const blue = '#2a55dc', navy = '#1b369c', brass = '#ffe07a', hot = '#ff6b1a';
const shape = (d, fill = 'none', stroke = 'none', width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const out = (d, fill, width = 5) => shape(d,fill,ink,width);
const line = (d, width = 4, color = ink) => shape(d,'none',color,width);
const oval = (x,y,rx,ry,fill,width = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"
  fill="${fill}"${width ? ` stroke="${ink}" stroke-width="${width}"` : ''}/>`;
const group = (x,y,k,body,name = '') =>
  `<g${name && ` class="${name}"`} transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
const part = (name,body) => `<g class="${name}">${body}</g>`;
const eye = (x,y,r = 8,look = -2) => oval(x,y,r,r*1.15,'white',3.5)
  + part('bt-eye',oval(x+look,y+1,r*.42,r*.55,ink));
const button = (x,y,r = 4.5) => oval(x,y,r,r,brass,2.5);

// The office has five of these, all alike. The mouthpiece is at 0,0.
const horn = `${out('M0 -4H26Q30 -17 43 -14Q55 -10 50 3Q44 13 30 8L0 5Z',brass,4)}
  ${line('M31 -5Q37 -9 43 -4Q43 4 34 3',3)}
  ${out('M48 -5Q62 -7 72 -24L79 -24 80 25 73 25Q62 7 48 5Z',brass,4)}
  ${line('M33 -14v-9M40 -15v-9M47 -13v-9',4)}
  ${shape('M56 -4Q64 -7 70 -15','none','white',3)}`;
const toot = part('bt-toot',line('M90 -17l15 -9M94 1h17M90 18l15 9',5,hot));
const play = (x,y,k,turn = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${part('bt-horn',horn+toot)}</g>`;

const people = {
  // A very long jacket, very short legs and no intention of jumping.
  pell() {
    const buttons = [-104,-88,-72,-56,-40,-24].map(y => button(-7,y,4)).join('');
    return out('M-25 -14Q-33 -1 -43 0H-10V-14M4 -14V0H33Q29 -9 20 -14','#7c3a1d')
      + out('M-29 -35Q-56 -32 -59 -55Q-48 -45 -30 -49','#b8622f')
      + out('M-31 -118Q-38 -60 -31 -12H26Q34 -62 25 -118Z',blue)
      + shape('M12 -112Q21 -60 15 -15H24Q31 -62 22 -112Z',navy) + buttons
      + part('bt-head',
        out('M-33 -128Q-40 -181 0 -187Q24 -189 33 -166L69 -152Q76 -139 63 -133L20 -127Q-8 -112 -33 -128Z','#b8622f')
        + shape('M27 -139Q50 -137 66 -143L60 -136 20 -130Z','#efb27a')
        + out('M61 -157Q75 -161 77 -149Q74 -141 65 -146Z',ink,2)
        + eye(13,-163) + line('M4 -178q8 -6 16 -1')
        + part('bt-ear',out('M-14 -177Q-47 -181 -53 -139Q-56 -98 -39 -97Q-19 -101 -14 -140Q-11 -160 -14 -177Z','#7c3a1d')
          + line('M-42 -121q-2 10 4 13',3,'#b8622f'))
        + out('M-22 -181Q-12 -204 15 -194L22 -183Q-2 -191 -22 -181Z',blue,4) + button(16,-192,4))
      + play(51,-137,.62,8)
      + out('M-24 -103Q-34 -78 -6 -78L36 -107Q53 -117 60 -125L51 -134 25 -118 -6 -98Z',blue)
      + out('M51 -136q15 -7 17 5q-4 13 -17 5Z','#b8622f',4);
  },

  // His own shell, with the catches done up. He is just coming.
  moss() {
    return out('M-28 -18V0H-1V-18M14 -18V0H43Q43 -9 34 -18','#87a448')
      + out('M-8 -142Q-78 -143 -83 -73Q-83 -13 -21 -13H10V-137Z','#8d5628')
      + line('M-73 -99Q-45 -91 -36 -132M-80 -58H-31L-17 -92 -36 -132M-31 -58L-44 -16',4)
      + out('M-91 -91Q-109 -87 -108 -70Q-107 -54 -88 -55','none',7)
      + out('M-85 -107h15v14h-15ZM-81 -45h15v14h-15Z',brass,3.5)
      + out('M-13 -127Q-22 -60 -15 -12H36Q43 -68 27 -127Z',blue)
      + button(13,-104) + button(14,-80) + button(14,-56) + button(13,-32)
      + part('bt-head',
        out('M-4 -121Q-9 -151 5 -164Q3 -190 31 -193Q63 -193 64 -169Q63 -151 34 -148Q26 -143 27 -121Z','#a4c25c')
        + eye(35,-174,8,-2)
        + shape('M25 -177Q27 -186 36 -186Q45 -184 45 -174Z','#87a448',ink,3)
        + line('M46 -157Q56 -157 62 -164M-1 -133q9 5 17 3M3 -147q8 4 14 2',3)
        + out('M6 -181Q7 -207 36 -205Q48 -203 51 -193Q29 -194 6 -181Z',blue,4) + button(41,-200,4))
      + play(38,-83,.62,34)
      + out('M-2 -112Q-9 -83 14 -72L38 -73 41 -88 18 -92Q14 -105 11 -114Z',blue)
      + out('M36 -91q17 -3 15 10q-5 11 -17 5Z','#a4c25c',4);
  },

  // Ears for every occasion. She keeps the last thing they caught.
  abbott() {
    return out('M-48 -23L-51 0H-9L-7 -23M8 -23L10 0H53L49 -23','#8b88a8')
      + out('M-57 -112Q-73 -58 -55 -19H55Q74 -62 53 -112Z',blue)
      + shape('M38 -106Q53 -60 41 -22H53Q68 -60 50 -108Z',navy)
      + button(-8,-84,5) + button(-8,-60,5) + button(-8,-36,5)
      + part('bt-ear',out('M-32 -178Q-73 -209 -95 -169Q-110 -110 -70 -96Q-39 -96 -28 -119Z','#aaa6c5')
        + shape('M-43 -170Q-70 -183 -82 -157Q-90 -121 -67 -109Q-49 -109 -41 -126Z','#f3ab9c'))
      + part('bt-head',
        out('M-39 -128Q-46 -190 6 -193Q55 -191 51 -137Q48 -103 6 -102Q-31 -102 -39 -128Z','#bfbbd8')
        + out('M42 -178Q62 -200 78 -178Q87 -147 69 -124Q56 -120 47 -132Z','#aaa6c5')
        + shape('M55 -171Q68 -179 70 -161Q71 -143 60 -137Q53 -146 55 -171Z','#f3ab9c')
        + eye(-13,-153,9) + eye(24,-153,9)
        + line('M-26 -171q10 -8 20 -3M17 -174q11 -5 19 4')
        + out('M-33 -172Q-18 -211 26 -204Q41 -200 44 -177Q10 -192 -33 -172Z',blue,4) + button(28,-195,5))
      + play(47,-86,.62,-4)
      + out('M-9 -140Q-13 -91 9 -72Q28 -61 48 -77Q56 -86 50 -94Q41 -99 34 -88Q23 -85 21 -101L22 -140Q6 -151 -9 -140Z','#bfbbd8')
      + line('M-6 -119q12 5 24 0M-3 -103q11 5 21 0M5 -88q9 1 15 -5',3)
      + out('M-13 -119q-12 5 -13 18q9 1 17 -8ZM27 -119q11 4 12 14q-8 1 -14 -5Z',cream,3.5);
  },

  // Three books, one bow and no doubt whatever.
  fitch() {
    const book = (y,w,color) => out(`M${-w} ${y}H${w-6}q9 -9 0 -18H${-w}Q${-w-10} ${y-9} ${-w} ${y}Z`,color,4.5)
      + shape(`M${-w+5} ${y-5}H${w-8}q5 -4 0 -8H${-w+5}Z`,cream);
    return book(0,59,'#8d5628') + book(-18,48,blue) + book(-36,53,'#5f9a80')
      + line('M-24 -65Q-62 -57 -66 -80Q-67 -93 -57 -92',5,'#d58e79')
      + out('M-17 -61l-13 7h19ZM8 -61l12 7h-22Z','#e7d3bd',4)
      + out('M-20 -106Q-29 -77 -23 -59H19Q26 -79 15 -106Z',blue)
      + button(-2,-88,4) + button(-1,-72,4)
      + part('bt-head',
        part('bt-ear',out('M-19 -139Q-60 -152 -59 -176Q-56 -202 -29 -195Q-9 -187 -8 -156Z','#e7d3bd')
          + shape('M-22 -152Q-48 -163 -48 -177Q-44 -191 -29 -184Q-18 -176 -19 -155Z','#f3ab9c'))
        + out('M7 -154Q10 -189 36 -189Q58 -184 50 -161Q43 -145 23 -141Z','#e7d3bd')
        + shape('M17 -155Q20 -177 34 -178Q46 -174 40 -161Q34 -152 23 -150Z','#f3ab9c')
        + out('M-29 -122Q-34 -157 2 -159Q26 -156 47 -128Q49 -119 39 -119Q21 -103 -4 -104Q-25 -106 -29 -122Z','#e7d3bd')
        + out('M41 -133q12 -1 9 10q-9 4 -12 -4Z','#f3856f',3)
        + line('M-2 -133q7 6 14 0M17 -134q6 4 11 -1',4)
        + line('M-7 -147q7 -8 16 -6M17 -149q8 -2 12 4',4)
        + line('M22 -118l-20 5M23 -115l-15 10',2.5))
      + out('M-19 -108l-17 -9 0 22ZM-18 -108l18 -9 0 21Z',brass,4) + oval(-18,-107,5,6,brass,3.5)
      + play(35,-111,.75,-17)
      + out('M-4 -96Q3 -80 19 -88L39 -107 31 -115 14 -101 6 -101Z',blue,4)
      + out('M31 -118q13 -3 13 7q-6 9 -14 1Z','#e7d3bd',3.5);
  },

  // In his slippers. He would like everybody to be in theirs.
  colin() {
    const slipper = x => out(`M${x-17} 0V-13Q${x-7} -20 ${x+3} -13Q${x+24} -13 ${x+25} 0Z`,'#5f9a80',4.5)
      + oval(x+15,-13,6,6,cream,3.5);
    return line('M-14 -33V-10M17 -33V-10',7,'#ef8433')
      + slipper(-16) + slipper(18)
      + out('M-45 -83Q-85 -62 -91 -31Q-61 -26 -35 -42Z','#6d80a4')
      + line('M-80 -41L-55 -56M-70 -34L-48 -49',3.5)
      + out('M-31 -127Q-66 -91 -48 -49Q-28 -20 14 -26Q61 -38 55 -84Q48 -121 14 -130Z',blue)
      + shape('M20 -118Q50 -95 40 -46Q31 -33 17 -30Q50 -40 51 -78Q47 -109 20 -118Z',navy)
      + button(12,-98) + button(15,-76) + button(12,-54)
      + out('M-27 -118Q-61 -90 -44 -58Q-21 -58 -4 -81Q1 -109 -27 -118Z','#8fa2c4')
      + line('M-38 -76q14 1 24 -10M-40 -91q12 1 22 -8',3.5)
      + part('bt-head',
        out('M-24 -124Q-20 -139 -21 -152Q-19 -184 11 -184Q40 -181 37 -152Q33 -137 34 -119Q4 -104 -24 -124Z','#8fa2c4')
        + shape('M-21 -126Q-17 -137 -18 -145Q8 -131 34 -144Q30 -133 31 -121Q5 -108 -21 -126Z','#69b295')
        + shape('M-20 -126Q-17 -133 -17 -137Q8 -122 32 -134L31 -121Q5 -108 -20 -126Z','#9b7bd0')
        + out('M32 -163L58 -152 33 -147Q29 -154 32 -163Z','#ffa23c',4) + line('M34 -154l15 1',3)
        + eye(12,-160,9)
        + oval(30,-166,5,4,cream,2.5)
        + out('M-19 -167Q-15 -199 17 -196Q30 -192 34 -177Q9 -183 -19 -167Z',blue,4) + button(21,-188,4))
      + play(55,-151,.62,9);
  },
};

function person(who) {
  return `<svg viewBox="-114 -214 234 220" aria-hidden="true" stroke-linejoin="round"
    stroke-linecap="round">${oval(4,1,68,5,'#3b1a1240')}${people[who]()}</svg>`;
}
const faces = { pell:[8,-160],moss:[24,-168],abbott:[-6,-150],fitch:[2,-150],colin:[12,-158] };
function face(who) {
  const [x,y] = faces[who];
  return `<svg viewBox="${x-58} ${y-56} 116 116" aria-hidden="true" stroke-linejoin="round"
    stroke-linecap="round">${people[who]()}</svg>`;
}

// ------------------------------------------------------------- the places
/** Left to right is left to right in the headphones, on a phone too. */
function layout(w, h, n) {
  const tall = w < h*1.14;
  if (tall) {
    const top = 72, foot = 60, row = (h-top-foot)/n;
    const k = Math.min(row*.92/220,.6), pw = 234*k, slide = Math.min(13,46/n);
    const right = w-10, left = pw+slide*(n-1)+10;
    const seats = Array.from({ length:n },(_,i) => ({ x:4+i*slide,y:top+(i+1)*row-220*k-7,w:pw,h:220*k }));
    const fh = Math.min(row-14,130);
    const frames = seats.map((s,i) => ({ x:left,y:top+i*row+(row-fh)/2,w:right-left,h:fh }));
    return { tall,seats,frames,written:{ x:left,y:8,w:right-left,h:top-12 },
      speech:{ x:10,y:8,w:left-18,h:top-10 },home:{ x:0,y:h-foot,w,h:foot },row };
  }
  const col = Math.min(w/(n+1),290), x0 = (w-col*(n+1))/2, drop = Math.min(64,.3*h/n);
  const k = Math.min(col*.96/234,(h*.35)/220), pw = 234*k, ph = 220*k;
  const fh = Math.min(h*.19,140), fw = Math.min(col-18,250);
  const floor = Math.max(h*.565,ph+fh+32);
  const at = i => x0+col*(i+.5), flat = i => floor+i*drop;
  const frame = i => ({ x:at(i)-fw/2,y:flat(i)-ph-fh-14,w:fw,h:fh });
  const seats = Array.from({ length:n },(_,i) => ({ x:at(i+1)-pw*.487,y:flat(i+1)-ph*.973,w:pw,h:ph }));
  return { tall,seats,frames:seats.map((_,i) => frame(i+1)),written:frame(0),
    stand:{ x:at(0),y:flat(0),k },col,x0,floor,drop,
    // Words go in the corner that the stairs leave empty.
    speech:{ x:at(1)+fw/2+18,y:8,w:w-at(1)-fw/2-34,h:frame(2).y-20 },home:{ x:0,y:h-96,w:Math.min(560,w*.5),h:96 } };
}

function stairs(w, h, place) {
  const rect = (x,y,rw,rh,fill,more = '') => `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="${fill}"${more}/>`;
  const defs = `<defs><pattern id="bt-paper" patternUnits="userSpaceOnUse" width="76" height="76">
    ${rect(0,0,38,76,'#ffcb58')}
    ${[[10,20],[48,58]].map(([x,y]) => shape(`M${x} ${y}q0 -9 8 -11q-3 5 -1 6q3 7 -3 8q-4 0 -4 -3Z`
      + `m11 0q0 -9 8 -11q-3 5 -1 6q3 7 -3 8q-4 0 -4 -3Z`,'#efa927')).join('')}
    </pattern></defs>`;
  let art = rect(0,0,w,h,wall)+rect(0,0,w,h,'url(#bt-paper)');
  const plank = (x,y,pw) => rect(x,y,pw,11,'#d98946',` rx="3" stroke="${ink}" stroke-width="3"`)
    + rect(x+3,y-3,pw-6,6,blue,` rx="3" stroke="${ink}" stroke-width="2.5"`);
  if (place.tall) {
    for (const s of place.seats) {
      const y = s.y+s.h-2;
      art += out(`M${s.x+s.w*.24} ${y+8}v9h9M${s.x+s.w*.74} ${y+8}v9h-9`,'none',4)
        + plank(s.x+2,y,s.w-6);
    }
    const { y,h:foot } = place.home;
    art += rect(0,y,w,foot,cocoa)+rect(0,y,w,4,ink);
  } else {
    const { col,x0,floor,drop,seats } = place, n = seats.length;
    const top = i => floor+i*drop, edge = i => i > n ? w : i ? x0+col*i : 0;
    let d = `M0 ${h}V${top(0)}`;
    for (let i = 0; i <= n; i++) d += `H${i === n ? w : edge(i+1)}`+(i < n ? `V${top(i+1)}` : '');
    art += out(d+`V${h}Z`,cocoa,5);
    for (let i = 0; i <= n; i++) {
      const a = edge(i), b = i === n ? w : edge(i+1), deep = h-22-(top(i)+30);
      if (deep > 24) art += `<rect x="${a+18}" y="${top(i)+30}" width="${b-a-36}" height="${deep}"
        rx="4" fill="#7c3f29" stroke="${ink}" stroke-opacity=".55" stroke-width="3"/>`;
      art += plank(a-(i ? 8 : 4),top(i),b-a+(i ? 12 : 12));
    }
    const { x,y,k } = place.stand, up = place.written.y+place.written.h;
    art += line(`M${x} ${up}V${y-12}M${x} ${y-24}l${-34*k-14} 22M${x} ${y-24}l${34*k+14} 22`,6)
      + line(`M${x-place.written.w*.36} ${up+5}h${place.written.w*.72}`,9);
  }
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" stroke-linejoin="round"
    stroke-linecap="round">${defs+art}</svg>`;
}

/** the notes of all of them share one height and one length, to compare */
function rangeOf(route) {
  const all = [route.written,...route.players.map(q => q.loads)].flat().flatMap(q => q.voices.map(v => v.n));
  return [Math.min(...all),Math.max(...all)];
}
/** a tune on paper. New notes are blue, and a hole is one that was left out */
function paper(loads, left, route, box) {
  const [lo,hi] = rangeOf(route), { w,h } = box;
  const x0 = 11, y0 = 25, tw = w-22, th = h-y0-13, size = Math.max(5,Math.min(10,th/6));
  const x = s => x0+tw*s/route.len;
  const y = n => hi === lo ? y0+th/2 : y0+(th-size)*(hi-n)/(hi-lo)+size/2;
  const blob = (s,l,n,more) => {
    const width = Math.max(size*.8,Math.min(tw*l/route.len-1.6,x0+tw-x(s)));
    return `<rect x="${x(s).toFixed(1)}" y="${(y(n)-size/2).toFixed(1)}" width="${width.toFixed(1)}"
      height="${size.toFixed(1)}" rx="${(size/2.4).toFixed(1)}" ${more}/>`;
  };
  let rules = '';
  for (let s = route.span; s < route.len; s += route.span)
    rules += `<path d="M${x(s)} ${y0-3}V${h-9}" stroke="#ddc9a2" stroke-width="1.5"/>`;
  const holes = left.map(q => q.voices.map(v => blob(q.s,v.l ?? 1,v.n,
    `fill="none" stroke="#b08e6b" stroke-width="1.4" stroke-dasharray="2.5 2.5"`)).join('')).join('');
  const notes = loads.map((q,i) => `<g data-i="${i}" fill="${q.new ? blue : ink}"
    ${(q.v ?? 100) < 84 ? 'fill-opacity=".72"' : ''}>${q.voices.map(v => blob(q.s,v.l ?? 1,v.n,'')).join('')}</g>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
    ${rules+holes+notes}<path class="bt-now" d="M${x0} ${y0-4}V${h-8}" stroke="${hot}" stroke-width="2.5"/></svg>`;
}
const span = box => box.w-22; // how far the line in paper() travels

root.S88TranslatorArt = { person,face,layout,stairs,paper,span,rangeOf };
})(window);
