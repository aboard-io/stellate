// One full-screen triangle per insert. UV origin is top left throughout,
// including uploaded sheets. Only the final blit reverses the scan.
(function(W) {
'use strict';
const vertex=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const header=`#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 pixel;
uniform sampler2D src, aux, prior, base;
uniform vec2 resolution;
uniform float beat, tick, ready, previous, wet;
const float tau=6.28318530718;
mat2 spin(float degrees){
  float a=radians(degrees);
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}
float y(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 light(vec3 c){
  c=mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),greaterThan(c,vec3(.04045)));
  return vec2(y(c),c.r>=4.*(c.g+c.b)?c.r-c.g-c.b:0.);
}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,73.7)))*43758.5453);}
float noise(vec2 p){
  vec2 a=floor(p), b=smoothstep(vec2(0.),vec2(1.),fract(p));
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
             mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);
}
vec3 hue(vec3 c,float a){
  vec3 n=vec3(.577350269);
  return c*cos(a)+cross(n,c)*sin(a)+n*dot(n,c)*(1.-cos(a));
}
vec3 rgb(float n){
  return mod(floor(n/vec3(65536,256,1)),256.)/255.;
}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
vec4 insideBox(sampler2D image,vec2 p){
  return any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))?vec4(0):texture(image,p);
}
float key(float v,float cutoff,float softness){
  return smoothstep(cutoff-softness,cutoff+softness+.00001,v);
}
`;
/** @type {Record<string,string>} */
const stages={
feedback:`
  vec2 center=vec2(u_x,u_y);
  vec2 q=spin(-u_turn)*((uv-center-vec2(u_dx,u_dy))*resolution)/resolution/u_zoom;
  vec4 trail=insideBox(prior,q+center)*u_decay*ready;
  trail.rgb=hue(trail.rgb,u_drift*tau);
  result=over(trail,dry);`,
kaleidoscope:`
  vec2 center=vec2(u_x,u_y), q=(uv-center)*resolution;
  float wedge=tau/u_sectors, a=atan(q.y,q.x)+radians(u_angle);
  a=abs(mod(a+wedge*.5,wedge)-wedge*.5);
  q=vec2(cos(a),sin(a))*length(q)/resolution+center;
  if(u_mirrorX>.5) q.x=abs(q.x-.5)*2.;
  if(u_mirrorY>.5) q.y=abs(q.y-.5)*2.;
  result=texture(src,1.-abs(mod(q,2.)-1.));`,
warp:`
  vec2 center=vec2(u_x,u_y), q=uv-center;
  float r=length(q);
  q=spin(360.*u_twirl*exp(-r*4.))*q*(1.+u_lens*r*r);
  q+=u_wave*.1*sin(tau*(q.yx*u_frequency+beat*.25));
  q+=u_flow*.25*(vec2(noise(q*6.+beat*.2),noise(q*5.-beat*.3))-.5);
  q+=u_displacement*(texture(aux,uv).rg-.5);
  result=texture(src,fract(q+center));`,
color:`
  vec3 c=clamp(dry.rgb/max(dry.a,.0001),0.,1.);
  c=hue(c,radians(u_hue)+tau*u_cycle*beat);
  c=pow(clamp(c,0.,1.),vec3(u_curve));
  c=mix(c,mix(rgb(u_dark),rgb(u_light),y(c)),u_gradient);
  c=round(c*(u_steps-1.))/(u_steps-1.);
  c=mix(c,1.-c,greaterThan(c,vec3(u_solarize)));
  if(y(c)>u_invert) c=1.-c;
  result=vec4(c*dry.a,dry.a);`,
key:`
  float a=key(y(texture(aux,uv).rgb),u_cutoff,u_softness);
  float d=distance(uv,vec2(u_x,u_y));
  a*=1.-key(d,u_radius,u_softness);
  result=dry*mix(a,1.-a,u_invert);`,
echo:`
  float amount=u_trails;
  if(u_stutter>.5) amount=float(floor(beat/u_period)==floor(previous/u_period));
  if(u_slit>0.){
    float p=fract((spin(u_direction)*(uv-.5)).x-beat/u_period);
    amount=float(p>u_slit);
  }
  result=mix(dry,texture(prior,uv),ready*max(u_freeze,amount));`,
analog:`
  float pitch=max(1.,u_pixel*resolution.y/1080.);
  vec2 q=(floor(uv*resolution/pitch)+.5)*pitch/resolution;
  q.x+=u_tear*.18*step(.9,hash(vec2(floor(q.y*32.),tick)));
  q.x+=u_tape*.02*sin(q.y*91.+tick*.3);
  result=texture(src,fract(q));
  result.r=texture(src,fract(q+vec2(.01*u_tape,0))).r;
  result.rgb*=1.-u_scan*.5*mod(floor(uv.y*1080.),2.);
  result.rgb+=result.a*u_noise*(hash(gl_FragCoord.xy+tick)-.5);`,
edge:`
  vec2 d=vec2(u_radius*resolution.y/1080.)/resolution;
  vec4 blur=.25*(texture(src,uv+d)+texture(src,uv-d)+
                  texture(src,uv+vec2(d.x,-d.y))+texture(src,uv+vec2(-d.x,d.y)));
  float line=max(0.,length(dry.rgb-blur.rgb)-u_threshold);
  result.rgb+=u_amount*line+u_glow*blur.rgb;
  result.a=min(1.,max(u_amount*line,max(dry.a,u_glow*blur.a)));`,
tile:`
  vec2 q=spin(-u_turn)*(uv-.5)*vec2(u_columns,u_rows)+vec2(u_dx,u_dy)+.5;
  vec2 odd=mod(floor(q),2.)*vec2(u_mirrorX,u_mirrorY);
  result=texture(src,mix(fract(q),1.-fract(q),odd));`,
words:`
  result=over(texture(aux,uv),dry);`,
paint:`
  vec2 q=(uv-vec2(u_x,u_y))/u_size+.5;
  result=over(insideBox(aux,q),dry);`
};
// Final guard: keep up to 32 measurements on the device. Each column in a row
// stores one block's linear luminance and saturated red excess.
const extra={
signal:`
  vec4 a=texture(aux,uv);
  result=u_mode>.5?dry*mix(1.,key(y(a.rgb),u_cutoff,u_softness),u_level):over(a*u_level,dry);`,
layer:`
  vec2 p=spin(-u_turn)*((uv-vec2(u_x,u_y))*resolution)/resolution/u_size+.5;
  vec4 a=insideBox(aux,p);
  if(wet<1.) a=mix(insideBox(base,p),a,wet);
  a*=u_opacity;
  vec3 x=a.rgb/max(a.a,.0001),b=dry.rgb;
  if(u_blend==1.) x=x+b;
  if(u_blend==2.) x=x+b-x*b;
  if(u_blend==3.) x=x*b;
  if(u_blend==4.) x=abs(x-b);
  result=vec4(mix(b,x,a.a),1.);`,
measure:`
  int i=int(gl_FragCoord.x);
  vec2 cell=vec2(i%8,i/8);
  ivec2 lo=ivec2(cell*resolution/vec2(8,6));
  ivec2 hi=ivec2((cell+1.)*resolution/vec2(8,6));
  vec2 sum=vec2(0.),area=vec2(0.);
  for(int j=lo.y;j<hi.y;j++) for(int k=lo.x;k<hi.x;k++){
    vec2 next=light(texelFetch(src,ivec2(k,j),0).rgb);
    vec2 last=light(texelFetch(prior,ivec2(k,j),0).rgb);
    sum+=next;
    // Count both directions before reducing. Opposite halves of a
    // checkerboard can exchange every pixel without changing the mean.
    area+=step(vec2(.0999,.0624),abs(next-last));
  }
  float pixels=max(1.,float((hi.x-lo.x)*(hi.y-lo.y)));
  result=vec4(sum/pixels,ceil(255.*area/pixels)/255.);`,
guard:`
  bool hold=false;
  // Include the sample before the window but not its incoming edge.
  // Weight partial cells by their real dimensions after a resize.
  int changes=0;
  for(int k=1;k<int(u_count);k++){
    int line=(int(u_row)+33-int(u_count)+k)%32;
    float changed=0.;
    for(int j=0;j<48;j++){
      vec2 cell=vec2(j%8,j/8);
      vec2 size=floor((cell+1.)*resolution/vec2(8,6))-floor(cell*resolution/vec2(8,6));
      float lit=texelFetch(src,ivec2(j,line),0)[2];
      float red=texelFetch(src,ivec2(j,line),0)[3];
      changed+=max(lit,red)*size.x*size.y;
    }
    if(changed>=.249*resolution.x*resolution.y) changes++;
  }
  if(changes>6) hold=true;
  // Each cell has its own turning points. Allow for RGBA8 rounding.
  for(int band=0;band<2;band++){
    float threshold=(band==0 ? .1 : .0625)-1./255.;
    for(int j=0;j<=48;j++){
      float peak=0.,dir=0.,low=1.,high=0.;
      int edges=0;
      for(int k=0;k<int(u_count);k++){
        int line=(int(u_row)+33-int(u_count)+k)%32;
        float v=0.;
        if(j<48) v=texelFetch(src,ivec2(j,line),0)[band];
        else for(int cell=0;cell<48;cell++) v+=texelFetch(src,ivec2(cell,line),0)[band]/48.;
        // Until the first edge either extreme can start a pair.
        if(dir==0.){
          if(v<low) low=v;
          if(v>high) high=v;
          peak=v-low>=threshold?low:high;
        }
        float d=v-peak;
        if(d*dir>0.) peak=v;
        else if(abs(d)>=threshold){
          dir=sign(d); peak=v;
          edges++;
        }
      }
      if(edges>6) hold=true;
    }
  }
  result=vec4(float(hold),0.,0.,1.);`,
record:`
  int i=int(gl_FragCoord.x);
  int row=int(u_row);
  result=texelFetch(src,ivec2(i,row),0);
  if(texelFetch(aux,ivec2(0),0).r>.5){
    result=texelFetch(src,ivec2(i,(row+31)%32),0);
    result[2]=0.;
    result[3]=0.;
  }`,
final:`
  result=texture(aux,vec2(.5)).r>.5 ? texelFetch(prior,ivec2(gl_FragCoord.xy),0) : dry;`
};
/** @type {Record<string,string[]>} */
const keys={
  signal:['mode','level','cutoff','softness'],layer:['x','y','turn','size','blend','opacity'],
  measure:[],guard:['row','count'],record:['row'],final:[]
};
for (const [k,spec] of Object.entries(W.S88VideoLab.kinds))
  keys[k]=Object.keys(spec).filter(p=>typeof spec[p]?.[0]==='number');
/** @param {string} name */
function fragment(name){
  const uniforms=(keys[name]||[]).map(k=>'uniform float u_'+k+';').join('\n');
  const stage=stages[name];
  return header+uniforms+`
void main(){
  vec4 dry=texture(src,uv),result=dry;
  ${stage||Reflect.get(extra,name)}
  pixel=${stage?'mix(texture(base,uv),result,wet)':'result'};
}`;
}
W.S88PictureShaders={vertex,fragment,keys,stages};
})(window);
