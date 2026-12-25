// The glass is a still print. Only Pike's eyes, a carrier and its trail move.
(function (root) {
'use strict';
const ink = '#21132f', sugar = '#e4ff68';
const shape = (d, fill = 'none', stroke = 'none', width = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const oval = (x,y,rx,ry,color) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const group = (x,y,k,body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
const crumb = `<g stroke="${ink}" stroke-width="1.15">
  <path fill="${sugar}" d="M-7 2L-5 -5 2 -7 7 -3 6 4 0 7 -6 5Z"/>
  <path stroke="none" fill="white" d="M-5 1L-4 -4 2 -6 4 -4 -1 -2Z"/>
  <path stroke="none" fill="#9fb744" d="M-5 4L2 2 6 -2 5 4 0 6Z"/></g>`;

function worker(loaded) {
  return `<g fill="${ink}" stroke="${ink}" stroke-width="1.8">
    <path fill="none" d="M-4 1L-9 4 -12 9M0 1L0 6 -2 10M3 1L8 4 11 9
      M-3 0L-9 -1 -14 5M0 0L-3 3 -5 8M2 0L9 2 15 7
      M10 -4Q9 -12 15 -12M11 -3Q17 -9 20 -6"/>
    <ellipse cx="-10" cy="-2" rx="7" ry="5.5" transform="rotate(19 -10 -2)"/>
    <ellipse rx="4" ry="3"/><circle cx="9" cy="-2" r="5"/>
    <path d="M-14 -4l4 -1M8 -5l2 0" stroke="#ab86bf"/>
    ${loaded ? '<use href="#af-crumb" x="-4" y="-12"/>' : ''}
  </g>`;
}

// Pike is drawn about the centre of his office. The open plan is 200 units wide.
function pike() {
  const outline = (d,c) => shape(d,c,ink,3.4);
  const line = (d,w = 2) => shape(d,'none',ink,w);
  const glove = '#fff5fa', hat = '#d5fc58';
  return oval(0,120,111,10,'#9f6294')
    + shape('M-46 48Q-24 101 -54 107L-46 113Q-10 102 -19 55M17 47L35 105 45 108 36 46',ink)
    + outline('M-43 102Q-26 99 -18 110L-17 118Q-50 123 -62 117Q-64 108 -43 102Z',ink)
    + outline('M32 102L49 103Q78 101 77 117Q57 121 30 118Z',ink)
    + shape('M-53 113l9 -3M56 108l10 1','none','#b597ce',3)
    + outline('M-58 89Q-128 102 -114 36Q-100 -3 -55 19L-22 46Z','#3d234e')
    + shape('M-109 43Q-100 18 -79 22Q-102 33 -109 43','#92669a')
    + outline('M-52 36Q-51 -13 -21 -20Q18 -21 32 28L39 72 -54 68Z',ink)
    + outline('M-40 -11L-13 5 18 -14 20 0 -10 26 -41 4Z',glove)
    + outline('M-21 5L-10 1 -2 8 -7 16 -1 36 -18 40 -14 17Z','#fd628f')
    // Third right arm issues instructions. The other five have a job.
    + shape('M22 19Q55 29 71 -10','none',ink,10)
    + outline('M61 -5L66 -20 84 -10 77 3Z',glove)
    + outline('M69 -18Q61 -38 77 -41L80 -51Q88 -53 88 -38L123 -47Q133 -45 126 -38L98 -26'
      + 'Q101 -20 96 -18Q95 -9 84 -9Z',glove)
    + line('M96 -18L86 -18M99 -26L86 -25M76 -40Q91 -40 87 -31')
    // Head, feelers and a very large safety helmet.
    + outline('M-70 -73C-58 -125 42 -115 49 -66C66 -6 -1 9 -40 -15Q-71 -27 -70 -73Z','#432454')
    + shape('M-63 -52Q-53 -24 -20 -20Q-55 -19 -63 -52','#7b4681')
    + line('M-53 -87Q-72 -137 -108 -120M9 -90Q22 -144 55 -127',5)
    + oval(-108,-119,8,6,ink) + oval(55,-127,8,6,ink)
    + outline('M-77 -77Q-75 -120 -28 -124Q18 -131 33 -95L47 -88Z',hat)
    + shape('M-74 -79Q-75 -111 -41 -118Q-58 -104 -54 -85','#99ba39')
    + outline('M-30 -90Q-31 -126 -13 -127L-3 -126Q-17 -116 -15 -88Z',hat)
    + shape('M-60 -100q7 -11 18 -13M-20 -108l2 -7','none','white',4)
    + outline('M-83 -80Q-20 -98 57 -90Q71 -88 59 -81Q-19 -78 -77 -69Q-89 -69 -83 -80Z',hat)
    + shape('M-68 -75L45 -86 -42 -79','#a1c038')
    // The eyes look past the bifocals at the actual destination.
    + outline('M-24 -66C-22 -87 8 -87 13 -67C21 -29 -27 -28 -24 -66Z',glove)
    + outline('M12 -64C12 -86 38 -89 43 -68C54 -34 10 -29 12 -64Z',glove)
    + `<g id="af-eyes">${oval(1,-58,5,9,ink)}${oval(34,-59,5,9,ink)}
      ${oval(2,-62,1.7,2,'white')}${oval(35,-63,1.7,2,'white')}</g>`
    + line('M-52 -55L-22 -50Q-9 -27 10 -48L16 -49Q33 -28 47 -51M-23 -51L9 -50M16 -50L47 -52',3)
    + oval(9,-41,7,5,'#f196ae')
    + outline('M-12 -32Q10 -23 32 -35Q13 -9 -12 -32Z',glove)
    + line('M-17 -31L-12 -36M32 -38L36 -33')
    // Blue graph paper. The route runs straight off its bottom edge.
    + outline('M-98 17L-51 27 -7 16 50 28 97 17 99 92 55 102 -4 90 -56 100 -102 91Z','#7e85fa')
    + shape('M-97 19L-52 29 -57 98 -100 89ZM-6 18L49 30 54 100 -4 88Z','#5663c7')
    + shape('M-81 24L-85 93M-66 27L-70 95M-36 26L-38 94M-21 23L-22 91M11 22L13 92'
      + 'M31 27L34 95M68 26L71 96M81 23L84 94M-97 35L-51 44 -6 33 51 45 96 34'
      + 'M-98 74L-55 85 -4 75 53 86 98 75','none','#adb7ff',1)
    + shape('M-97 49H-73V67H-55M46 76H66V49H94M-22 93V82H13V94'
      + 'M-35 32l6 -4 7 5 -6 7Z','none','white',2.3)
    + line('M-51 28L-56 98M-7 18L-4 89M50 30L55 100')
    + [[-98,35],[-101,75],[-48,97],[98,39],[99,84]].map(([x,y],i) =>
      group(x,y,1,`<g transform="rotate(${i<2 ? 0 : i===2 ? -90 : 180})">
        ${outline('M-9 -4Q-11 -18 8 -14Q17 -12 10 -6Q16 -3 11 2Q15 10 4 12Q-12 15 -9 -4Z',glove)}
        ${line('M10 -6L1 -6M11 2L2 2')}</g>`)).join('');
}

function layout(w,h,count) {
  const tall = w < h*1.14;
  const u = tall ? Math.min(w/570,h/875) : Math.min(w/940,h/550);
  const x = w*(tall ? .275 : .19), y = h*(tall ? .808 : .565);
  const left = tall ? 0 : w*.37, width = w-left, height = h*(tall ? .635 : 1);
  // One or two chambers have the glass to themselves, so they are dug larger.
  const roomy = [1,1.8,1.3][count] ?? 1;
  const r = roomy*Math.min(62*u, width*.137, height*(count > 4 ? .61/count : .148));
  const places = [[],[.5],[.3,.71],[.29,.754,.38],
    [.28,.73,.24,.66],[.31,.75,.23,.69,.32]][count] ?? Array.from(
      { length:count },(_,i) => i%2 ? .71 : .29);
  const nodes = places.map((v,i) => ({
    x: left+width*v, y: height*(count === 1 ? .5 : .81-.62*i/(count-1)),
  }));
  return { tall, u, x, y, r, nodes,
    button: { x, y:y+59*u, w:Math.max(84,119*u), h:Math.max(44,36*u) },
    caption: { x:tall ? .745*w : x, y:tall ? .798*h : .16*h, w:w*(tall ? .405 : .297) },
  };
}

function bend(a,b,r) {
  if (a === b) {
    const d = a.x < r*2.24 ? 1 : -1;
    return [{ x:a.x+d*r*2.44, y:a.y-r*1.93 }, { x:a.x+d*r*2.44, y:a.y+r*1.93 }];
  }
  const side = a.x < b.x ? 1 : -1;
  return [{ x:a.x+(b.x-a.x)*.23-side*r*.55, y:b.y },
    { x:b.x-(b.x-a.x)*.23+side*r*.55, y:a.y }];
}
function pointAt({ a,b,c,d },t) {
  const u = 1-t;
  const at = k => u*u*u*a[k]+3*u*u*t*c[k]+3*u*t*t*d[k]+t*t*t*b[k];
  return { x:at('x'),y:at('y') };
}

// Each team is cut out once. The carrier switches teams at a departure.
function team(voices) {
  const count = voices.length;
  const width = count*31;
  const plank = shape(`M${-width/2} -11h${width}v5h${-width}Z`,'#e6a65a',ink,2);
  return group(0,0,Math.min(.95,100/width),plank+voices.map((q,i) => {
    const x = (i+.5)*31-width/2;
    return group(x,2,.85,'<use href="#af-ant"/>')
      + group(x,-19,.56+.54*(q.v ?? 100)/127,'<use href="#af-crumb"/>');
  }).join(''));
}
const point = p => p.x+','+p.y;
function drawing(w,h,route,name) {
  const notes = route?.loads ?? route?.notes ?? [];
  const pitches = [...new Set(notes.map(q => q.n))].sort((a,b) => a-b);
  const place = layout(w,h,pitches.length);
  const { u, r, x, y, nodes } = place;
  const edges = new Map();
  const walk = notes.map((q,i) => {
    const from = pitches.indexOf(q.n), to = pitches.indexOf(notes[(i+1)%notes.length].n);
    const lo = Math.min(from,to), hi = Math.max(from,to), key = lo*pitches.length+hi;
    if (!edges.has(key)) {
      const a = nodes[lo], b = nodes[hi], [c,d] = bend(a,b,r);
      const path = 'M'+point(a)+'C'+[c,d,b].map(point).join(' ');
      edges.set(key, { path,key,a,b,c,d,worn:false,phrases:new Set() });
    }
    const edge = edges.get(key);
    // Going out and back over the same ground is not a second phrase.
    const phrase = Math.floor(q.s/route.span);
    const inside = notes[i+1] && Math.floor(notes[i+1].s/route.span) === phrase;
    const { id,pass } = route.phrases[phrase];
    const shared = inside && pass > 1 && edge.phrases.has(id);
    if (shared) edge.worn = true;
    if (inside) edge.phrases.add(phrase);
    return { edge,reverse:from>to,from,to,pass:shared ? pass : 1 };
  });

  const teams = notes.map((q,i) => q.voices?.length > 1
    ? `<g id="af-team${i}">${team(q.voices)}</g>` : '').join('');
  const defs = `<defs>
    <linearGradient id="af-clay" x2="0" y2="1">
      <stop stop-color="#71385f"/><stop offset=".52" stop-color="#53274f"/>
      <stop offset="1" stop-color="#321d40"/>
    </linearGradient>
    <pattern id="af-grit" patternUnits="userSpaceOnUse" width="109" height="89">
      ${shape('M5 15l7 -2M78 32l1 1M52 41h2M30 71l3 1M93 66l1 -1','none','#ec91ad',2)}
      ${shape('M23 11l3 1M48 29l5 -3M17 57l5 1M65 69l1 1M100 8h1','none',ink,3)}
    </pattern>
    <g id="af-crumb">${crumb}</g>
    <g id="af-ant">${worker(false)}</g><g id="af-load">${worker(true)}</g>${teams}
  </defs>`;
  const rect = fill => `<rect width="${w}" height="${h}" fill="${fill}"/>`;
  let soil = rect('url(#af-clay)');
  for (const [j,f] of [.14,.45,.76].entries()) {
    const dy = h*f, a = j%2 ? 1 : -1;
    const d = `M0 ${dy}q${w*.24} ${h*.16*a} ${w*.51} 0t${w*.49} 0`;
    soil += shape(d+'v'+h+'H0Z',['#612958','#522646','#412342'][j])
      + shape(d,'none','#894264',2);
  }
  soil += '<g opacity=".4">'+rect('url(#af-grit)')+'</g>';
  const pebble = (x,y,k) => group(x,y,k,
    shape('M-21 3L-9 -10 7 -12 19 -3 15 5 -11 9Z','#331c3c')
    + shape('M-20 3L-9 -11 6 -13 3 -6Z','#965475')
    + shape('M-14 15l6 -2M9 10l9 -3','none','#965475',2));
  for (const [a,b,k] of [[.07,.34,.7],[.91,.18,1],[.48,.54,.8],[.91,.87,.55],
    [.11,.9,1.4],[.33,.09,.44],[.33,.83,.62],[.75,.68,.5]]) soil += pebble(a*w,b*h,k*u);
  const roots = shape('M0 0Q9 41 -11 74L-9 109 -13 80 -44 103 -13 70 0 34 -20 44 -32 69'
    + ' -22 41 -3 29 -8 0M-2 20L26 39 33 60 61 88 31 65 34 98 20 42Z','#b86b86');
  soil += group(w*.37,0,u,roots) + group(w*.94,0,u*.78,roots);

  // A broad cutting under every route. Keep a pale double lip in the clay.
  const paths = [...edges.values()];
  const office = 'M-139 19C-153 -38 -118 -119 -78 -128Q-21 -160 56 -141'
    + 'C95 -127 94 -84 132 -53C171 -23 122 28 125 74Q122 143 63 141'
    + 'C0 133 -64 159 -111 123Q-149 90 -139 19Z';
  const chamber = 'M-59 3C-60 -30 -38 -45 -11 -47C22 -54 50 -32 57 -9'
    + 'C72 30 32 45 0 42Q-57 49 -59 3Z';
  let tunnels = '';
  const holes = [], leftEdge = x+155*u+1.65*r;
  if (route) for (const s of route.buried) {
    const i = notes.findLastIndex(q => q.s<s);
    if (i < 0) continue;
    const a = nodes[walk[i].from];
    if (holes.some(b => b.start === a)) continue;
    const right = a.x > w*.7 || a.x < r*1.95 || (!place.tall && a.x < leftEdge);
    const dx = (right ? 1 : -1)*r*1.45;
    const b = { x:a.x+dx, y:a.y+r*.58 };
    holes.push({ ...b, start:a, d:`M${point(a)}q${dx*.5} 0 ${dx} ${r*.58}` });
  }
  for (const [color,pad] of [['#311a38',12],['#ac6389',7],['#864b76',3],['#e4aad0',0]]) {
    const road = (d,width) => shape(d,'none',color,r*width+pad*u);
    tunnels += paths.map(e => road(e.path,.58)).join('');
    tunnels += holes.map(e => road(e.d,.43)).join('');
    for (const a of nodes)
      tunnels += group(a.x,a.y,r/60,shape(chamber,color,color,pad));
    tunnels += group(x,y,u,shape(office,color,color,pad));
  }
  for (const e of paths) {
    if (e.worn) tunnels += shape(e.path,'none','#c47ba5',r*.24)
      + `<g stroke-dasharray="2 ${r*.19}">${shape(e.path,'none',sugar,r*.075)}</g>`;
    tunnels += `<path id="af-road${e.key}" d="${e.path}" fill="none" stroke="${sugar}"
      pathLength="1" stroke-width="${r*.105}" opacity="0"/>`;
  }
  for (const a of holes) tunnels += group(a.x,a.y,r/60,
    shape('M-15 11Q-8 -14 4 -5L18 9Z','#834369',ink,1.8)
    + shape('M-8 0l7 -3M0 -11l3 -2','none','#9d5572',3));
  let names = ''; // in front of the ant who carries
  nodes.forEach((a,i) => {
    const visits = notes.filter(q => q.n === pitches[i]).flatMap(q => q.voices ?? [q]);
    const count = visits.length;
    const cols = Math.ceil(Math.sqrt(count*2));
    const size = Math.min(14,74/cols);
    let pile = '';
    for (let j=0; j<count; j++) {
      const row = Math.floor(j/cols), n = Math.min(cols,count-row*cols);
      const weight = .56+.54*(visits[j].v ?? 100)/127;
      pile += group((j%cols-(n-1)/2)*size,27-row*size*.89,weight*size/14,
        `<use href="#af-crumb" transform="rotate(${j*47})"/>`);
    }
    tunnels += group(a.x,a.y,r/60,
      `<path id="af-lit${i}" d="${chamber}" fill="#fff3c9" opacity="0"/>`
      + oval(0,32,42,5,'#c17fa4') + pile
      + group(-37,7,.72,'<use href="#af-ant"/>'));
    names += group(a.x,a.y,r/60,
      `<ellipse cy="-20" rx="29" ry="13" fill="#f4cfe7"/>
      <text id="af-pitch${i}" y="-14" text-anchor="middle" font-size="${Math.max(18,12*60/r)}"
        font-weight="800" fill="${ink}">${name(pitches[i])}</text>`);
  });
  const glass = `<g fill="white" opacity=".055">
    <path d="M${.58*w} 0h${.1*w}L${.31*w} ${h}h${-.1*w}Z"/>
    <path d="M${.7*w} 0h${.022*w}L${.35*w} ${h}h${-.022*w}Z"/></g>
    <rect x="5" y="5" rx="15" width="${w-10}" height="${h-10}" fill="none"
      stroke="#f7defc" stroke-opacity=".4" stroke-width="2"/>`;
  let bolts = '';
  for (const a of [18,w-18]) for (const b of [18,h-18])
    bolts += group(a,b,1,oval(0,1,7,7,ink)+oval(0,-1,6,6,'#ceb6cf')
      +shape('M-3 1l6 -4','none','#663964',2));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"
    width="${w}" height="${h}" stroke-linejoin="round" stroke-linecap="round"
    font-family="Avenir Next, sans-serif">${defs+soil+tunnels+group(x,y,u,pike())}
    <g id="af-carrier" transform="translate(-100 0)">
      <use id="af-solo" href="#af-load"/><use id="af-plank"/>
    </g>${names+glass+bolts}</svg>`;
  return { svg, place, walk };
}

root.S88AntArt = { drawing, layout, pointAt };
})(window);
