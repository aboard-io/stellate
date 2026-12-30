// An orthographic camera on the Room's own instruments.
siteReady.then(async () => {
  const stage = siteElement('.machine',HTMLElement);
  // Leave the still in place on constrained connections and for reduced motion.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (('connection' in navigator && navigator.connection && typeof navigator.connection === 'object' &&
      'saveData' in navigator.connection && navigator.connection.saveData) || !window.DecompressionStream) return;
  if (reduced.matches) await new Promise(resolve=>reduced.addEventListener('change', resolve, {once:true}));
  await new Promise(resolve=>{
    const observer = new IntersectionObserver(([entry])=>{
      if (entry?.isIntersecting) { observer.disconnect(); resolve(undefined); }
    });
    observer.observe(stage);
  });
  const canvas = siteElement('canvas',HTMLCanvasElement, stage);
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return;
  const gl = context;
  await new Promise((resolve,reject)=>{
    const models = document.createElement('script');
    models.src = 'models.js';
    models.fetchPriority = 'low';
    models.onload = resolve;
    models.onerror = reject;
    document.head.append(models);
  });
  const zipped = Uint8Array.from(atob(roomModels.data), c => c.charCodeAt(0));
  const stream = new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
  const vertices = await new Response(stream).arrayBuffer();
  const program = gl.createProgram();
  /** @param {number} kind @param {string} text */
  function shader(kind, text) {
    const part = siteRequired(gl.createShader(kind));
    gl.shaderSource(part, '#version 300 es\n' + text);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part) ?? undefined);
    gl.attachShader(program, part);
  }
  shader(gl.VERTEX_SHADER, `
    layout(location=0) in vec3 point;
    layout(location=1) in vec4 paint;
    uniform vec4 pose;
    uniform float aspect;
    out vec3 position;
    out vec4 surface;
    void main(){
      float c=cos(pose.w), s=sin(pose.w);
      vec3 q=vec3(c*point.x+s*point.z,point.y,-s*point.x+c*point.z);
      position=vec3(q.x, .84*q.y-.543*q.z, .543*q.y+.84*q.z);
      surface=paint;
      gl_Position=vec4((pose.xy+position.xy*pose.z)*vec2(1.,aspect),-position.z*.85,1.);
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    in vec3 position;
    in vec4 surface;
    out vec4 pixel;
    void main(){
      vec3 n=normalize(cross(dFdx(position),dFdy(position)));
      vec3 r=reflect(vec3(0,0,-1),n);
      float key=max(0.,dot(n,normalize(vec3(-.65,1.,.6))));
      float edge=pow(1.-abs(n.z),3.);
      float studio=smoothstep(.75,.98,dot(r,normalize(vec3(-.7,.6,.1))))+
        .58*smoothstep(.75,.97,dot(r,normalize(vec3(.85,.45,-.3))))+
        .32*smoothstep(.0,.65,r.y);
      vec3 lit=surface.rgb*(.5+.48*key+.18*n.y+.1*position.y);
      lit+=vec3(.89,.94,1.)*(.1*edge+studio*surface.a*.53);
      pixel=vec4(lit,1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) ?? undefined);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.vertexAttribPointer(0,3,gl.SHORT,true,10,0);
  gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,10,6);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.enable(gl.DEPTH_TEST);
  const pose = gl.getUniformLocation(program,'pose');
  const aspect = gl.getUniformLocation(program,'aspect');

  // Assign the four surrounding keyboards first, then fill outward in staggered rows.
  /** @type {[number,number][]} */
  const slots = [[0,0],[-.75,.65],[.75,.65],[-.75,-.65],[.75,-.65]];
  /** @type {[number,number][]} */
  const rest = [];
  for (let row=-2; row<=2; row++) for (let col=-3; col<=3; col++) {
    if (!row && !col || Math.abs(row)===1 && Math.abs(col)===1) continue;
    rest.push([col,row*.89]);
  }
  rest.sort(([x,y],[u,v]) => Math.hypot(x,y*1.45)-Math.hypot(u,v*1.45));
  slots.push(...rest);
  const racks = siteElement('.rack-tour',HTMLElement, stage);
  const cases = rackGroups.map(([,entries])=>entries[0]).filter(row=>row[3]);
  const featured = ['eurorack','hundred','orrery','west-suitcase','boom','matrix-cabinet','drone-lab'];
  cases.sort(([a],[b])=>(featured.indexOf(a)+1||100)-(featured.indexOf(b)+1||100));
  const tiles = Array.from({length:25},(_,i)=>/** @type {const} */ ([i%5-2, Math.floor(i/5)-2]))
    .sort(([x,y],[u,v])=>Math.hypot(x,y)-Math.hypot(u,v))
    .map(([x,y],i)=>{
      const img = new Image(480,300);
      img.alt='';
      img.decoding='async';
      img.src='media/racks/'+siteRequired(cases[i])[0]+'.webp';
      racks.append(img);
      return {img,x,y};
    });
  let visible = false, time = 0, last = 0, request = 0;
  /** @param {number} x */
  function ease(x) {const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  function draw() {
    const t=time%26;
    const rackMix=ease((t-12)/1.1)*(1-ease((t-24.7)/1.3));
    canvas.style.opacity=String(1-rackMix);
    racks.style.opacity=String(rackMix);
    if(rackMix>0) {
      const zoom=ease((t-14.5)/7);
      const size=Math.pow(.217,zoom);
      tiles.forEach(({img,x,y},i)=>{
        const scale=i===0?1:ease((zoom-.71*Math.sqrt(i/24))/.27);
        img.style.transform='translate(-50%,-50%) scale('+size+') translate('+x*109+'%,'+y*109+'%) scale('+scale+') rotateY('+15*Math.sin(t*.98+i)+'deg)';
      });
    }
    if(rackMix===1) return;
    // Supersample even at 1x. Retain hardware multisampling and bound the buffer on Retina.
    const density=Math.min(3,Math.max(2,devicePixelRatio*1.5),2304/canvas.clientWidth);
    const width=Math.round(canvas.clientWidth*density), height=Math.round(canvas.clientHeight*density);
    if(!width||!height)return;
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);
    }
    gl.uniform1f(aspect,width/height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const tick=t>24?t-26:t;
    const first=ease((tick-1.7)/2.5),spread=ease((tick-4.6)/6.6);
    const scale=1.2*Math.pow(.47,first)*Math.pow(.49,spread);
    roomModels.offsets.forEach(([start,end],i)=>{
      const [x,y]=siteRequired(slots[i]);
      const amount=i===0?1:i<5?first:ease((spread-.69*(i-5)/30)/.31);
      if(!amount)return;
      const radius = i===0 ? .53-.09*first : .435;
      gl.uniform4f(pose,x*scale,y*scale,scale*radius*amount,.46+tick*.54+i*.82);
      gl.drawArrays(gl.TRIANGLES,start,end-start);
    });
  }
  const film = siteElement('video',HTMLVideoElement);
  film.addEventListener('pause',resume);
  /** @param {number} now */
  function frame(now) {
    request=0;
    if (!visible || !film.paused || document.hidden || reduced.matches) return;
    if (last && now-last<15) return schedule();
    if (last) time+=Math.min(.1,(now-last)/1000);
    last=now;draw();schedule();
  }
  function schedule(){if(!request)request=requestAnimationFrame(frame)}
  function resume(){last=0;if(reduced.matches){time=0;draw()}else if(visible)schedule()}
  reduced.addEventListener('change',resume);
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=!!entry?.isIntersecting;resume()}).observe(canvas);
  document.addEventListener('visibilitychange',resume);
  canvas.addEventListener('webglcontextlost',()=>{visible=false;stage.classList.remove('ready')});
  draw();stage.classList.add('ready');
}).catch(error=>console.warn('Using the piano still',error));
