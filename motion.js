(()=>{
'use strict'
const gallery=document.querySelector('[data-motion-studio]')
const qs=new URLSearchParams(location.search)
if(!gallery&&qs.has('logo')&&qs.get('logo')!=='original')return
const types=['orbit','lift','echo']
const variant=types.includes(qs.get('motion'))?qs.get('motion'):'lift'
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
uniform float size, yaw, pitch, roll, expand, height, wave, grain, glint, magnify;
uniform int mode;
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
vec3 paths(vec2 q){
 return (textureLod(letterMap,q/256.+.5,0.).rgb-.5)*63.75;
}
float glyph(vec2 q){
 vec3 g=paths(q);return min(g.x,min(g.y,g.z));
}
float profile(vec2 p){
 vec2 q=abs(p)/103.;
 return (pow(pow(q.x,3.86)+pow(q.y,3.86),1./3.86)-1.)*103.;
}
float solid(float a,float b,float r){
 vec2 d=vec2(a,b)+r;
 return min(max(d.x,d.y),0.)+length(max(d,0.))-r;
}
float tile(vec3 p,float z,float thick,float r){
 return solid(profile(p.xy),abs(p.z-z)-thick,r);
}
vec3 leaf(vec3 p,float layer){
 p.xy-=layer*expand*vec2(8.,-9.);
 p.xy=turn(layer*expand*.124)*p.xy;
 p.z+=layer*(14.+10.*expand);
 return p;
}
float raised(float d,float z,float h){
 float halfDepth=(h+2.)*.5;
 return solid(d,abs(z-(11.+halfDepth))-halfDepth,min(1.5,halfDepth));
}
vec2 surface(vec3 p){
 if(mode==2){
  p.z-=14.;
  float d=tile(p,0.,7.1,4.1);
  vec2 best=vec2(d,0.);
  float b=tile(leaf(p,1.),0.,7.1,4.);
  if(b<best.x)best=vec2(b,1.);
  b=tile(leaf(p,2.),0.,7.1,4.);
  if(b<best.x)best=vec2(b,2.);
  return best;
 }
 float base=tile(p,0.,13.,6.);
 if(mode==1&&height>.1){
  vec3 d=paths(p.xy);
  float g=raised(d.x,p.z,height*(1.+.42*wave));
  g=min(g,raised(d.y,p.z,height*(1.-.42*wave)));
  g=min(g,raised(d.z,p.z,height));
  if(g<base)return vec2(g,3.);
 }
 return vec2(base,0.);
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
float band(float d,float w){float f=d/w;return exp(-f*f);}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,size-gl_FragCoord.y)/size-.5;
 vec3 p=objectSpace(vec3(uv*256./magnify,179.));
 vec3 ray=objectSpace(vec3(0,0,-1.));
 float travel=0.;vec2 hit=vec2(0.);
 for(int i=0;i<74;i++){
  hit=surface(p);
  if(hit.x<.085||travel>365.)break;
  float stepSize=hit.x*.84;
  p+=ray*stepSize;travel+=stepSize;
 }
 if(travel>365.||hit.x>.16){color=vec4(0);return;}
 float e=hit.y>2.5?.72:1.3;
 vec3 x=vec3(e,0,0),y=x.yxz,z=x.yzx;
 vec3 local=normalize(vec3(surface(p+x).x-surface(p-x).x,surface(p+y).x-surface(p-y).x,surface(p+z).x-surface(p-z).x));
 vec3 n=cameraSpace(local);
 vec3 q=mode==2?leaf(p,hit.y):p;
 float dust=grain*stipple(q.xy+q.z*vec2(.803,.62));
 float rim=pow(1.-abs(n.z),3.);
 float diffuse=dot(n,normalize(vec3(-.46,-.69,.65)));
 float edge=1.-smoothstep(.06,.96,local.z);
 vec2 a=q.xy/103.;
 float sweep=band(dot(a,vec2(.78,-.45))-glint,.33);
 float halo=band(dot(a,vec2(.63,.76))+.86,.77);
 vec3 specDir=normalize(vec3(-.40,-.68,.71));
 float spec=pow(max(dot(n,specDir),0.),10.);
 // A restrained, constant-red face with a wine edge and broad softbox.
 float shade=clamp(.53-.25*a.y-.08*a.x+.19*(diffuse-.60)+.09*halo,0.,1.);
 vec3 enamel=mix(vec3(.648,.038,.116), vec3(.968,.181,.181),shade);
 enamel+=vec3(.051,.054,.036)*sweep+vec3(.046,.024,.019)*halo;
 if(hit.y<2.5)enamel*=1.-.115*hit.y;
 vec3 side=mix(vec3(.34,.012,.062),vec3(.91,.11,.115),smoothstep(-.7,.88,diffuse));
 enamel=mix(enamel,side,edge);
 enamel+=vec3(1.,.78,.67)*(spec*.32+.075*rim+.036*pow(max(local.z,0.),5.)*sweep);
 enamel+=dust*.073;
 if(mode==1&&height>0.&&hit.y<.5&&p.z>12.45){
  vec2 shadowP=p.xy-height*vec2(.27,.49);
  float soft=1.+height*.42;
  float shadow=1.-smoothstep(-soft*.55,soft,glyph(shadowP));
  float contact=1.-smoothstep(0.,height*.22+1.,glyph(p.xy));
  enamel*=1.-smoothstep(0.,6.,height)*(.27*shadow+.135*contact);
 }
 if(mode==2&&hit.y>.5)enamel*=.82+.065*expand;
 float aa=clamp(140./size,.24,1.55);
 float mark=0.;
 if(hit.y>2.5)mark=1.;
 else if(hit.y<.5 && (mode!=1||height<1.8) && p.z>12.4)mark=1.-smoothstep(-aa,aa,glyph(p.xy));
 vec3 ivory=vec3(.998,.995,.994)-.023*(1.-diffuse)+dust*.019;
 if(hit.y>2.5)ivory=mix(ivory,vec3(.78,.665,.667)+.15*diffuse,edge);
 color=vec4(mix(enamel,ivory,mark),1.);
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
 const uniforms=Object.fromEntries('size yaw pitch roll expand height wave grain glint magnify mode'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]))
 return (size,mode,state)=>{
  if(gl.isContextLost())throw Error('WebGL context unavailable')
  if(buffer.width!==size)buffer.width=buffer.height=size
  gl.viewport(0,0,size,size)
  gl.uniform1f(uniforms.size,size)
  gl.uniform1i(uniforms.mode,mode)
  for(const [k,v] of Object.entries(state))gl.uniform1f(uniforms[k],v)
  gl.drawArrays(gl.TRIANGLES,0,3)
  return buffer
 }
}
// A vector fallback for browsers without WebGL2.
function vector(){
 const tile=new Path2D('M0 -103C42 -103 69 -103 86 -86S103 -42 103 0S103 69 86 86S42 103 0 103S-69 103 -86 86S-103 42 -103 0S-103 -69 -86 -86S-42 -103 0 -103Z')
 const sf=source.map(d=>new Path2D(d))
 const buffer=document.createElement('canvas'),c=buffer.getContext('2d')
 const grit=document.createElement('canvas');grit.width=grit.height=96
 const g=grit.getContext('2d'),noise=g.createImageData(96,96)
 for(let i=0;i<noise.data.length;i+=4)noise.data[i+3]=Math.random()*32
 g.putImageData(noise,0,0)
 return (size,m,s)=>{
  if(buffer.width!==size)buffer.width=buffer.height=size
  c.resetTransform();c.clearRect(0,0,size,size)
  c.translate(size/2,size/2);c.scale(size*s.magnify/256,size*s.magnify/256)
  c.rotate(-s.roll)
  const z=t=>c.translate(t*Math.sin(s.yaw),t*Math.sin(s.pitch)*Math.cos(s.yaw))
  for(let i=m===2?2:0;i>=0;i--){
   c.save();z(m===2?14-i*(14+10*s.expand):0)
   c.scale(Math.cos(s.yaw),Math.cos(s.pitch));c.translate(i*8*s.expand,-i*9*s.expand);c.rotate(-i*.124*s.expand)
   const red=c.createLinearGradient(-43,-100,56,98)
   red.addColorStop(0,'#ff4034');red.addColorStop(1,'#b31323')
   c.fillStyle=i?'#921320':red;c.fill(tile)
   if(s.grain){c.fillStyle=c.createPattern(grit,'repeat');c.fill(tile)}
   c.restore()
  }
  for(let i=0;i<sf.length;i++){
   c.save();z(12+s.height*(1+([.42,-.42,0][i])*s.wave))
   c.scale(Math.cos(s.yaw),Math.cos(s.pitch));c.transform(...brand)
   c.shadowBlur=s.height*size/480;c.shadowColor='#650b21a8';c.shadowOffsetY=s.height*size/500
   c.fillStyle='white';c.fill(sf[i]);c.restore()
  }
  return buffer
 }
}
const marks=[...document.querySelectorAll(gallery?'[data-motion]':'.logo__mark')]
if(!marks.length)return
const panels=marks.map(mark=>{
 const canvas=document.createElement('canvas')
 canvas.setAttribute('aria-hidden','true')
 canvas.style.cssText='width:100%;height:100%;display:block;pointer-events:none'
 if(!gallery)mark.style.cssText='background:none;width:40px;height:40px;margin:-5px;overflow:visible;border-radius:0;display:grid;place-items:center'
 mark.replaceChildren(canvas)
 return canvas.getContext('2d')
})
let render
try{render=webgl()}catch(error){console.warn(error)}
if(!render)render=vector()
const grainControl=document.querySelector('#grain')
function pose(t,mode){
 const a=2*Math.PI*t,b=(1-Math.cos(a))/2,k=Math.sin(a)
 const s={yaw:0,pitch:0,roll:0,expand:0,height:0,wave:0,grain:grainControl&&!grainControl.checked?0:1.1,glint:3.4*t-1.7,magnify:1}
 if(mode===0)Object.assign(s,{yaw:.65*k,pitch:-.41*b+.135*Math.sin(2*a),roll:.165*k})
 if(mode===1)Object.assign(s,{height:22*b,wave:k,pitch:-.42*b,yaw:.49*b,roll:-.115*b+.035*k})
 if(mode===2)Object.assign(s,{expand:b,yaw:-.49*b,pitch:.44*b,roll:-.11*b,magnify:1-.14*b})
 return s
}
let px,display
function resize(){
 const w=marks[0].clientWidth
 display=Math.round(w*Math.min(3,devicePixelRatio||1))
 px=gallery?Math.min(560,Math.round(w*2)):Math.max(160,display*2)
}
resize()
function draw(t){
 t-=Math.floor(t)
 let frame
 panels.forEach((c,i)=>{
  if(c.canvas.width!==display){
   c.canvas.width=c.canvas.height=display
   c.imageSmoothingQuality='high'
  }
  if(gallery||i===0){
   const mode=types.indexOf(gallery?marks[i].dataset.motion:variant)
   const s=pose(t,mode)
   try{frame=render(px,mode,s)}catch{render=vector();frame=render(px,mode,s)}
  }
  c.clearRect(0,0,display,display);c.drawImage(frame,0,0,display,display)
 })
}
if(gallery){
 const play=document.querySelector('#play'),range=document.querySelector('#progress')
 let t=reduced.matches?0:.12,playing=false,prev,id
 function paint(){draw(t);range.value=Math.round(t*1000);range.setAttribute('aria-valuetext',Math.round(t*100)+'%')}
 function step(now){
  t=(t+Math.min(90,now-prev)/5200)%1;prev=now;paint()
  if(playing)id=requestAnimationFrame(step)
 }
 function run(on){
  cancelAnimationFrame(id);playing=on;play.textContent=on?'Pause':'Play'
  if(on){prev=performance.now();id=requestAnimationFrame(step)}
 }
 play.onclick=()=>run(!playing)
 range.oninput=()=>{run(false);t=Number(range.value)/1000;paint()}
 grainControl.onchange=paint
 addEventListener('resize',()=>{resize();paint()})
 reduced.addEventListener('change',()=>{run(false);t=0;paint()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(id);else run(playing)})
 paint();run(!reduced.matches)
}else{
 const target=()=>reduced.matches?0:Math.max(0,scrollY)/Math.max(580,Math.min(innerHeight*.94,900))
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
}
})()
