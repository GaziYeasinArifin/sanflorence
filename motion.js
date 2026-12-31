(()=>{
'use strict'
// Glossy Wave • SanFlorence header and footer
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const source=["M475.56,112.12h-39.37c-45.43,0-83.73,33.85-89.32,78.93l-4.84,39.07-66.5,536.69c-1.86,15.03-14.63,26.31-29.77,26.31h-65.99c-15.14,0-27.91,11.28-29.77,26.31l-9.69,78.21c-.89,7.16,4.7,13.48,11.91,13.48h144.8c45.43,0,83.73-33.85,89.32-78.93l4.84-39.07,66.5-536.69c1.86-15.03,14.63-26.31,29.77-26.31h66.15c15.14,0,27.91-11.28,29.77-26.31l9.69-78.21c.89-7.16-4.7-13.48-11.91-13.48h-105.6Z","M828.7,453.12h-143.76c-45.43,0-83.73,33.85-89.32,78.93l-29.09,234.76c-1.86,15.03-14.63,26.31-29.77,26.31h-57.99c-15.14,0-27.91,11.28-29.77,26.31l-9.69,78.21c-.89,7.16,4.7,13.48,11.91,13.48h136.8c45.43,0,83.73-33.85,89.32-78.93l4.84-39.07,24.25-195.69c1.86-15.03,14.63-26.31,29.77-26.31h64.95c15.14,0,27.91-11.28,29.77-26.31l9.69-78.21c.89-7.16-4.7-13.48-11.91-13.48Z","M872.16,112.12h-144.97c-45.43,0-83.73,33.85-89.32,78.93l-4.84,39.07-18.65,150.52c-.89,7.16,4.7,13.48,11.91,13.48h78.81c15.14,0,27.91-11.28,29.77-26.31l13.8-111.38c1.86-15.03,14.63-26.31,29.77-26.31h66.15c15.14,0,27.91-11.28,29.77-26.31l9.69-78.21c.89-7.16-4.7-13.48-11.91-13.48Z"]
const scale=206/((1+Math.sqrt(5))*.5)/799
const brand=[scale,0,0,scale,-512.17995*scale,-511.62*scale]
const N=512
// One shared, antialiased distance field for the three unmodified paths.
function glyphTexture(){
 const mask=document.createElement('canvas')
 mask.width=mask.height=N
 const c=mask.getContext('2d',{willReadFrequently:true})
 c.translate(N/2,N/2);c.scale(N/256,N/256);c.transform(...brand)
 const out=new Uint8Array(N*N*3)
 for(const [index,path] of source.entries()){
  c.save();c.resetTransform();c.clearRect(0,0,N,N);c.restore()
  c.fill(new Path2D(path))
  distanceField(c.getImageData(0,0,N,N).data,out,index)
 }
 return out
}
function distanceField(data,out,index){
 const d=new Float32Array(N*N)
 for(let i=0;i<d.length;i++){
  const j=i*4+3,v=data[j]
  d[i]=v>0&&v<255?Math.abs(v/255-.5):
    Math.abs(data[j-4]-v)>128||Math.abs(data[j+4]-v)>128||
    Math.abs(data[j-N*4]-v)>128||Math.abs(data[j+N*4]-v)>128 ? .5 : 90
 }
 for(const dir of [1,-1]){
  for(let y=1;y<N-1;y++){
   let i=(dir===1?y:N-1-y)*N+(dir===1?1:N-2)
   for(let j=1;j<N-1;j++,i+=dir){
    const q=i-dir*N
    d[i]=Math.min(d[i],d[i-dir]+1,d[q]+1,d[q-1]+1.4142,d[q+1]+1.4142)
   }
  }
 }
 for(let i=0;i<d.length;i++)out[3*i+index]=Math.round(127.5+(data[i*4+3]>127?-1:1)*Math.min(127.5,d[i]*2))
}
const shader=`#version 300 es
precision highp float;
uniform sampler2D letterMap;
uniform float size, yaw, pitch, roll;
uniform vec3 dx,dy,lifts;
out vec4 color;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 objectSpace(vec3 p){
 p.xy=turn(roll)*p.xy;
 p.yz=turn(pitch)*p.yz;
 p.xz=turn(yaw)*p.xz;
 return p;
}
vec3 cameraSpace(vec3 p){
 p.xz=turn(-yaw)*p.xz;
 p.yz=turn(-pitch)*p.yz;
 p.xy=turn(-roll)*p.xy;
 return p;
}
// The three SF paths sit flush with the glass at rest.
const float thick=6.4;
const float radius=103.;
const vec2 pivot[3]=vec2[3](vec2(-23.,0.),vec2(19.,27.),vec2(35.,-42.));
float edgeField(vec2 p){
 vec2 v=abs(p)/radius;
 return (pow(pow(v.x,3.86)+pow(v.y,3.86),1./3.86)-1.)*radius;
}
float rounded(float a,float b,float r){
 vec2 v=vec2(a,b)+r;
 return min(max(v.x,v.y),0.)+length(max(v,vec2(0)))-r;
}
float body(vec3 p){
 return rounded(edgeField(p.xy),abs(p.z)-thick,3.2);
}
vec2 centre(int i){return pivot[i]+vec2(dx[i],dy[i]);}
vec3 alignStroke(vec3 p,int i){
 p.xy-=centre(i);
 p.z-=thick+lifts[i];
 p.xy+=pivot[i];
 return p;
}
float pathAt(vec2 q,int i){
 return (textureLod(letterMap,q/256.+.5,0.)[i]-.5)*63.75;
}
float stroke(vec3 p,int i){
 vec3 q=alignStroke(p,i);
 float depth=lifts[i]+1.;
 return rounded(pathAt(q.xy,i),abs(q.z+depth*.5)-depth*.5,min(.92,depth*.48));
}
vec2 scene(vec3 p){
 float d=body(p);
 float id=-1.;
 if(p.z>thick-1.2||d>1.5){
  for(int i=0;i<3;i++){
   if(lifts[i]<.07)continue;
   float dist=stroke(p,i);
   if(dist<d){d=dist;id=float(i);}
  }
 }
 return vec2(d,id);
}
float part(vec3 p,int i){if(i<0)return body(p);return stroke(p,i);}
vec3 surfaceNormal(vec3 p,int i){
 vec2 e=vec2(.53,0.);
 return normalize(vec3(part(p+e.xyy,i)-part(p-e.xyy,i),
                       part(p+e.yxy,i)-part(p-e.yxy,i),
                       part(p+e.yyx,i)-part(p-e.yyx,i)));
}
float hash(vec2 p){
 vec3 b=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 b+=dot(b,b.yzx+33.33);
 return fract((b.x+b.y)*b.z);
}
// The noise is locked to the material rather than regenerated every frame.
float stipple(vec2 p){
 vec2 cell=p*min(2.05,size/350.);
 vec2 f=fract(cell);f=f*f*(3.-2.*f);vec2 a=floor(cell);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),f.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),f.x),f.y)-.5;
}
// A lightly diffusing ruby slab with a rounded perimeter. The two light sources
// stay in camera space. Only the glass normal and the point of incidence move.
float gaussian(float d,float scale){
 float x=d/scale;return exp(-x*x);
}
vec4 polished(vec3 p,vec3 local,vec3 view,float noise){
 vec2 q=p.xy/radius;
 vec3 w=cameraSpace(p)/radius;
 float m=max(0.,-edgeField(p.xy));
 float side=1.-smoothstep(.09,.995,local.z);
 vec3 normal=normalize(local+vec3(q*.024,0.)*max(local.z,0.));
 vec3 n=cameraSpace(normal);
 // Trace transmission through both surfaces. Absorption increases with the
 // path length through the glass, especially when viewed obliquely.
 vec3 dir=refract(view,normal,1./1.51);
 float len=clamp((p.z+thick)/max(.04,-dir.z),.0,42.);
 vec2 back=(p.xy+dir.xy*len)/radius;
 float density=clamp(.52+.33*back.y+.15*back.x+.10*dot(back,back),0.,1.);
 vec3 transmit=exp(-vec3(.009,.41,.29)*len*.52);
 vec3 tint=transmit*mix(vec3(1.04,1.08,.89),vec3(.72,.21,.48),density);
 tint+=vec3(.16,.008,.011)*exp(-dot(back-vec2(.38,-.22),back-vec2(.38,-.22))*1.73);
 tint=mix(tint,vec3(.54,.01,.057)+vec3(.23,.008,.025)*smoothstep(-1.,1.,-w.y),side);
 float fresnel=.041+.959*pow(1.-clamp(abs(n.z),0.,1.),5.);
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 // The upper softbox feathers out well before the central lettering.
 float edge=1.-smoothstep(1.,31.,m);
 float key=gaussian(w.x+.49-.20*r.x,.52)*gaussian(w.y+.91-.15*r.y,.37);
 float fill=gaussian(w.x-.78+.13*r.x,.37)*gaussian(w.y-.49,.56);
 float rim=gaussian(m-1.55,.92)*smoothstep(.14,.69,local.z);
 float inner=gaussian(m-3.65,1.85);
 float spec=pow(max(dot(r,normalize(vec3(-.49,-.75,.48))),0.),5.);
 float bounce=gaussian(m-5.,3.5)*(.27+.73*fill);
 tint+=vec3(.22,.025,.018)*bounce;
 float glossy=rim*(.11+.78*key+.40*fill+.22*spec);
 glossy+=inner*(.24*key+.035*fill)+fresnel*edge*(.075+.31*key);
 glossy+=.23*key*gaussian(m-10.,10.)*smoothstep(.54,.98,local.z);
 tint=mix(tint,vec3(1.,.988,.969),min(glossy,.70)+.24*(1.-exp(-max(0.,glossy-.70)*3.8)));
 tint+=noise*.012;
 float opacity=clamp(.864+.068*density+.065*side-.092*exp(-m*.136),.72,.985);
 return vec4(tint,opacity);
}

void main(){
 vec2 xy=(vec2(gl_FragCoord.x,size-gl_FragCoord.y)/size-.5)*256.;
 vec3 view=objectSpace(vec3(0,0,-1.));
 vec3 p=objectSpace(vec3(xy,128.));
 vec2 hit=vec2(0.);
 float travel=0.;
 for(int j=0;j<70;j++){
  hit=scene(p);
  if(hit.x<.046||travel>258.)break;
  float advance=hit.x*.91;
  p+=advance*view;
  travel+=advance;
 }
 if(hit.x>.12||travel>258.){color=vec4(0.);return;}
 int partId=int(hit.y);
 vec3 local=surfaceNormal(p,partId);
 vec3 n=cameraSpace(local);
 float noise=stipple(p.xy+.32*p.z);
 if(partId>=0){
  float face=smoothstep(.35,.97,local.z);
  vec3 neutral=vec3(.843,.789,.795)+.072*dot(n,normalize(vec3(-.43,-.73,.78)));
  vec3 porcelain=mix(neutral,vec3(.999,.998,.997),face);
  color=vec4(porcelain+noise*.008,1.);
  return;
 }
 vec4 glass=polished(p,local,view,noise);
 vec3 tint=glass.rgb;
 float opacity=glass.a;
 float aa=clamp(155./size,.24,1.28);
 float coverage=0.,shadow=0.;
 if(p.z>thick-.9){
  for(int i=0;i<3;i++){
   float h=lifts[i];
   vec2 at=p.xy-centre(i);
   if(h<=.42){
    float dist=pathAt(at+pivot[i],i);
    coverage=max(coverage,1.-smoothstep(-aa,aa,dist));
   }
   if(h>0.){
    vec2 projected=at-vec2(.16,.44)*h;
    float d=pathAt(projected+pivot[i],i);
    float soft=1.5+.44*h;
    shadow=max(shadow,smoothstep(0.,4.,h)*(1.-smoothstep(-soft,soft,d))*(.28-.003*h));
   }
  }
 }
 tint*=1.-shadow;
 vec3 mixed=mix(tint*opacity,vec3(1.),coverage);
 color=vec4(mixed,mix(opacity,1.,coverage));
}`
function webgl(){
 const buffer=document.createElement('canvas')
 const gl=buffer.getContext('webgl2',{antialias:false,depth:false,stencil:false,alpha:true,preserveDrawingBuffer:true})
 if(!gl)return null
 const program=gl.createProgram()
 for(const [type,source] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}'],[gl.FRAGMENT_SHADER,shader]]){
  const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const sampler=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,sampler)
 for(const flag of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,flag,gl.LINEAR)
 for(const flag of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,flag,gl.CLAMP_TO_EDGE)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,N,N,0,gl.RGB,gl.UNSIGNED_BYTE,glyphTexture())
 const uniforms=Object.fromEntries('size yaw pitch roll dx dy lifts'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]))
 return (size,state)=>{
  if(gl.isContextLost())throw Error('WebGL context unavailable')
  if(buffer.width!==size)buffer.width=buffer.height=size
  gl.viewport(0,0,size,size)
  gl.uniform1f(uniforms.size,size)
  for(const [k,v] of Object.entries(state))Array.isArray(v)?gl.uniform3fv(uniforms[k],v):gl.uniform1f(uniforms[k],v)
  gl.drawArrays(gl.TRIANGLES,0,3)
  return buffer
 }
}
// A vector fallback for browsers without WebGL2.
function vector(){
 const sf=source.map(d=>new Path2D(d))
 const buffer=document.createElement('canvas'),c=buffer.getContext('2d')
 const anchors=[[-23,0],[19,27],[35,-42]]
 return (size,s)=>{
  if(buffer.width!==size)buffer.width=buffer.height=size
  c.resetTransform();c.clearRect(0,0,size,size)
  c.translate(size/2,size/2);c.scale(size/256,size/256)
  c.rotate(-s.roll);c.scale(Math.cos(s.yaw),Math.cos(s.pitch))
  const red=c.createLinearGradient(-13,-103,17,103)
  red.addColorStop(0,'#ff2024cf');red.addColorStop(1,'#c1091ada')
  c.beginPath();c.roundRect(-103,-103,206,206,58);c.fillStyle=red;c.fill()
  c.save();c.clip()
  const lit=c.createRadialGradient(-55,-89,2,-55,-89,46)
  lit.addColorStop(0,'#fff6ed54');lit.addColorStop(1,'#ffffff00')
  c.fillStyle=lit;c.fill()
  const rim=c.createLinearGradient(-63,-103,80,58)
  rim.addColorStop(0,'#fffdf1db');rim.addColorStop(.48,'#ffffff0c');rim.addColorStop(1,'#ffd7d451')
  c.strokeStyle=rim;c.lineWidth=4;c.stroke();c.restore()
  for(let i=0;i<3;i++){
   const h=s.lifts[i],[x,y]=anchors[i]
   c.save();c.translate(x+s.dx[i]+h*Math.sin(s.yaw),y+s.dy[i]+h*Math.sin(s.pitch))
   c.translate(-x,-y);c.transform(...brand)
   if(h>0){c.shadowBlur=h*size/360;c.shadowColor='#66031050';c.shadowOffsetY=h*size/540}
   c.fillStyle='white';c.fill(sf[i]);c.restore()
  }
  return buffer
 }
}
const marks=[...document.querySelectorAll('.logo__mark')]
if(!marks.length)return
const panels=marks.map(mark=>{
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-hidden','true')
 canvas.style.cssText='width:100%;height:100%;display:block;pointer-events:none'
 mark.style.cssText='background:none;width:40px;height:40px;margin:-5px;overflow:visible;border-radius:0;display:grid;place-items:center'
 mark.replaceChildren(canvas)
 return canvas.getContext('2d')
})
let render
try{render=webgl()}catch(error){console.warn(error)}
if(!render)render=vector()
// Each pose starts and finishes with the exact SF paths seated flush with the glass.
const pulse=(t,c,w)=>Math.abs(t-c)<w?Math.cos((t-c)*Math.PI/(2*w))**2:0
const seq=(t,centres,w)=>centres.map(c=>pulse(t,c,w))
function pose(t){
 const b=Math.sin(Math.PI*t)**2
 const h=seq(t,[.315,.685,.5],.307)
 return {
  yaw:.41*b,pitch:-.335*b,roll:-.098*b,
  lifts:h.map(v=>19*v),
  dx:h.map(v=>1.14*v),
  // Keep clear space between the two F strokes when the lower stroke peaks.
  dy:[-9*h[0],-4.5*h[1],-10.6*h[2]-5.5*h[1]]
 }
}
// The blur follows the projected front face, leaving the logo and surrounding page crisp.
const frost=marks.map(m=>{
 const sheet=document.createElement('span')
 sheet.setAttribute('aria-hidden','true')
 const blur='1.5px'
 const clip='polygon('+Array.from({length:56},(_,i)=>{
  const a=i*Math.PI/28
  const xy=n=>(50+39.74*Math.sign(n)*Math.abs(n)**(2/3.86)).toFixed(3)+'%'
  return xy(Math.cos(a))+' '+xy(Math.sin(a))
 }).join(',')+')'
 sheet.style.cssText='display:block;position:absolute;inset:0;pointer-events:none;clip-path:'+clip+';backdrop-filter:blur('+blur+');-webkit-backdrop-filter:blur('+blur+')'
 m.style.position='relative';m.firstChild.style.position='relative'
 m.prepend(sheet)
 return sheet
})
function frostPose(s){
 const [x,y,z]=[s.yaw,s.pitch,s.roll]
 const [cx,cy,cz]=[Math.cos(x),Math.cos(y),Math.cos(z)]
 const [sx,sy,sz]=[Math.sin(x),Math.sin(y),Math.sin(z)]
 const tx=(cz*sx+sz*sy*cx)*2.5,ty=(-sz*sx+cz*sy*cx)*2.5
 return 'translate('+tx+'%,'+ty+'%) matrix('+[(cz*cx-sz*sy*sx),(-sz*cx-cz*sy*sx),sz*cy,cz*cy,0,0].join(',')+')'
}
let px,display
function resize(){
 const w=Math.max(...marks.map(m=>m.getBoundingClientRect().width))

 display=Math.round(w*Math.min(3,devicePixelRatio||1))
 px=Math.max(160,display*2)
}
resize()
function draw(t){
 const s=pose(t-Math.floor(t))
 const transform=frostPose(s)
 let frame
 try{frame=render(px,s)}catch{render=vector();frame=render(px,s)}
 panels.forEach((c,i)=>{
  if(c.canvas.width!==display){
   c.canvas.width=c.canvas.height=display
   c.imageSmoothingQuality='high'
  }
  frost[i].style.transform=transform
  c.clearRect(0,0,display,display)
  c.drawImage(frame,0,0,display,display)
 })
}
const target=()=>reduced.matches?0:Math.max(0,scrollY)/Math.max(580,Math.min(innerHeight*1.08,960))
let value=target(),id=0,last
function step(now){
 const goal=target(),dt=Math.max(1,Math.min(70,now-last));last=now
 value+=(goal-value)*(1-Math.exp(-dt/76))
 if(Math.abs(goal-value)<.0008)value=goal
 draw(value);id=goal===value?0:requestAnimationFrame(step)
}
function update(){if(!id&&target()!==value){last=performance.now()-12;id=requestAnimationFrame(step)}}
addEventListener('scroll',update,{passive:true})
addEventListener('resize',()=>{resize();draw(value);update()})
addEventListener('pageshow',update)
reduced.addEventListener('change',()=>{cancelAnimationFrame(id);id=0;value=target();draw(value)})
draw(value)
})()
