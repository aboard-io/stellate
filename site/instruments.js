// An orthographic camera on the Room's own 128 GM program slots.
siteReady.then(async () => {
  const stage = document.querySelector('.machine');
  const canvas = stage.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl || !window.DecompressionStream) return;
  const zipped = Uint8Array.from(atob(roomModels.data), c => c.charCodeAt(0));
  const stream = new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
  const vertices = await new Response(stream).arrayBuffer();
  const program = gl.createProgram();
  function shader(kind, text) {
    const part = gl.createShader(kind);
    gl.shaderSource(part, '#version 300 es\n' + text);
    gl.compileShader(part);
    if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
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
  const slots = [[0,0],[-.75,.65],[.75,.65],[-.75,-.65],[.75,-.65]];
  const rest = [];
  for (let row=-4; row<=4; row++) for (let col=-7; col<=7; col++) {
    const x = col + Math.abs(row%2)*.5;
    if (x>7 || (Math.abs(row)===1 && Math.abs(x)<1) || (!row && !col)) continue;
    rest.push([x, row*.86]);
  }
  rest.sort(([x,y],[u,v]) => Math.hypot(x,y*1.55)-Math.hypot(u,v*1.55));
  slots.push(...rest.slice(0,123));
  const order = [0,1,2,4,6];
  for (let k=0; k<128; k++) if (!order.includes(k)) order.push(k);
  const stops = [1,5,16,48,128];
  const widths = stops.map(n => n===1 ? 1.2 : Math.min(...slots.slice(0,n).map(([x,y]) =>
    Math.min(.99/(Math.abs(x)+.445), .64/(Math.abs(y)+.445)))));
  const steps = [...stage.querySelectorAll('[data-step]')];
  const toggle = stage.querySelector('.motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reduced.matches, visible = false, time = 0, last = 0, request = 0;
  let current = -1;
  function draw() {
    const width = Math.round(canvas.clientWidth*Math.min(devicePixelRatio,2));
    const height = Math.round(canvas.clientHeight*Math.min(devicePixelRatio,2));
    if (!width || !height) return;
    if (width!==canvas.width || height!==canvas.height) {
      canvas.width=width; canvas.height=height;
      gl.viewport(0,0,width,height);
    }
    gl.uniform1f(aspect,width/height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const step = Math.min(4,Math.floor(time/4));
    const next = Math.min(4,step+1);
    const t = Math.max(0,(time%4-2.25)/1.75);
    const ease = t*t*(3-2*t);
    const scale = widths[step]*(widths[next]/widths[step])**ease;
    const count = stops[step] + (stops[next]-stops[step])*Math.min(1,ease/.72);
    if (current!==step) {
      current=step;
      steps.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===step)));
    }
    for(let i=0;i<Math.ceil(count);i++){
      const [x,y]=slots[i];
      const [start,end,coarse]=roomModels.offsets[roomModels.index[order[i]]];
      const far = scale<.31;
      const fraction = i<stops[step]?1:Math.min(1,(ease-(i-stops[step])/(stops[next]-stops[step])*.72)/.28);
      const radius = i===0 ? .48+.05*Math.max(0,(scale-.58)/.62) : .445;
      gl.uniform4f(pose,x*scale,y*scale,scale*radius*fraction,.46+time*.55+i*.82);
      gl.drawArrays(gl.TRIANGLES,far?coarse:start,far?end-coarse:coarse-start);
    }
  }
  function frame(now) {
    request=0;
    if (paused || !visible || document.hidden) return;
    if (last && now-last<32) return schedule();
    if (last) time+=Math.min(.1,(now-last)/1000);
    last=now;
    draw();
    if (time>=21) { paused=true; controls(); }
    else schedule();
  }
  function schedule() { if (!request) request=requestAnimationFrame(frame); }
  function controls() {
    last=0;
    const action = paused ? (time>=21?'site-replay':'site-play') : 'site-pause';
    toggle.textContent=siteText(action);
    toggle.setAttribute('aria-label',siteText(action+'-tour'));
    if (!paused && visible) schedule();
  }
  toggle.onclick=()=>{
    if (time>=21) time=0;
    paused=!paused; controls(); draw();
  };
  steps.forEach((button,i)=>button.onclick=()=>{
    time=i*4;
    if (!paused && reduced.matches) paused=true;
    controls(); draw();
  });
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;controls()}).observe(canvas);
  document.addEventListener('visibilitychange',controls);
  canvas.addEventListener('webglcontextlost',()=>{paused=true;stage.classList.remove('ready')});
  controls(); draw(); stage.classList.add('ready');
}).catch(error=>console.warn('Using the piano still',error));
