import * as THREE from 'three';
import {createWakeField,WIDTH,DEPTH} from './wake-field.js';
import {bayShape,bayFragment} from './baywater.js';

const wakeLab=typeof __WAKE_LAB__!=='undefined' && __WAKE_LAB__;

// Height and analytical slopes use the same travelling waves. The second
// harmonic lifts the crests and broadens the troughs during a swell.
export function waterY(x, z, t, wave = 0, premier = false) {
  const phi = .12*x + .68*z - 3*t;
  const ax=Math.abs(x),az=Math.abs(z);
  let distance=Math.min(14-ax,22-az);
  if(premier){
    distance=ax>16&&az>30 ? 8-Math.hypot(ax-16,az-30) : Math.min(24-ax,38-az);
    distance=Math.max(distance,Math.min(7.5-ax,41.5-az));
  }
  const edge=Math.min(1,Math.max(0,distance/1.8));
  return .066*Math.sin(.50*x + .92*z - 2.27*t)
       + .048*Math.sin(-1.15*x + .43*z - 1.68*t)
       + .023*Math.sin(1.75*x + .90*z + 2.60*t)
       + .023*Math.sin(.30*x - 2.36*z + 2.87*t)
       + .018*Math.sin(3.20*x + .33*z - 2.50*t)
       + wave*edge*edge*(3-2*edge)*(.53*Math.sin(phi) - .095*Math.cos(2*phi)
                                     + .064*Math.sin(-.61*x+.38*z+1.62*t));
}

// A seamless, mipmapped 256 KiB atlas. RG stores the signed slopes of a
// periodic wave field, B its caustic web and A a low-frequency variation.
// Sampling it at different scales avoids a per-pixel noise loop or asset URL.
let sharedAtlas;
function waterAtlas() {
  if(sharedAtlas)return sharedAtlas;
  const n=256, cells=8, tau=2*Math.PI;
  const pixels=new Uint8Array(4*n*n);
  let seed=127;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const scatter=Array.from({length:cells*cells},()=>[.1+.8*rnd(),.1+.8*rnd()]);
  const waves=[];
  for(let i=0;i<24;i++) {
    const k=2+Math.floor(i*.82), a=rnd()*tau;
    const dx=Math.round(k*Math.cos(a)), dz=Math.round(k*Math.sin(a));
    const s=new Float32Array(n), phase=tau*rnd();
    for(let j=0;j<n;j++) s[j]=Math.sin(j/n*tau+phase);
    waves.push([dx,dz,s,.96/Math.hypot(dx,dz)]);
  }
  const byte=v=>Math.min(255,Math.max(0,Math.round(v*255)));
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    let sx=0,sz=0,h=0;
    for(let j=0;j<waves.length;j++){
      const w=waves[j], phase=(x*w[0]+z*w[1])&255;
      const slope=w[2][phase]*w[3];
      sx+=slope*w[0];sz+=slope*w[1];
      if(j<9) h+=w[2][(phase+64)&255];
    }
    const a=x*cells/n, b=z*cells/n, u=Math.floor(a), v=Math.floor(b);
    let first=8,second=8;
    for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++){
      const r=scatter[((j+cells)%cells)*cells+(i+cells)%cells];
      const dx=i+r[0]-a,dz=j+r[1]-b, d=dx*dx+dz*dz;
      if(d<first){second=first;first=d}else if(d<second)second=d;
    }
    const o=(z*n+x)*4, gap=Math.sqrt(second)-Math.sqrt(first);
    pixels[o]=byte(.5+sx*.078);pixels[o+1]=byte(.5+sz*.078);
    pixels[o+2]=byte(.65*Math.exp(-gap*gap*195)+.35*Math.exp(-gap*gap*29));
    pixels[o+3]=byte(.5+.098*h);
  }
  const tex=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return sharedAtlas=tex;
}

export const waterContact=/* glsl */`
  ${wakeLab?'uniform sampler2D wakeField; uniform float wakeScale;':''}
  uniform float t, wave;
  uniform vec4 actors[5]; // x, z, vx, vz; the final slot belongs to the ball
  uniform vec2 wet[5];    // immersion and team
  uniform vec4 impacts[4]; // x, z, radius, remaining energy
  varying vec4 contact;   // foam and three colours of reflected light
  // Project low, blurred silhouettes into the pool and bend the normal
  // at each contact. Keep displacement shared by physics and surface decals.
  void interact(vec2 p,inout vec2 deriv) {
    contact=vec4(0.);
    ${wakeLab?`
      vec2 uvWake=p*wakeScale/vec2(${WIDTH}.,${DEPTH}.)+.5;
      vec3 trace=texture2D(wakeField,uvWake).rgb;
      deriv+=(trace.rg-128./255.)*.82;
      contact.x+=trace.b*.84;
    `:''}
    for(int i=0;i<5;i++){
      if(wet[i].x<=0.)continue;
      vec2 delta=p-actors[i].xy;
      float r2=dot(delta,delta);
      if(r2>49.)continue;
      bool ball=i==4;
      float dist=sqrt(r2+.001);
      float speed=length(actors[i].zw);
      vec2 heading=actors[i].zw/max(.001,speed);
      float drive=clamp(speed/17.,0.,1.);
      float trail=-dot(delta,heading);
      float bow=dot(delta,vec2(heading.y,-heading.x));
      float ripple=dist+.4*drive*dot(delta,heading);
      float influence=wet[i].x*(1.-smoothstep(.85,ball?3.7:5.7,dist));
      float swell=cos(5.9*ripple-t*(ball?5.8:4.7));
      deriv+=delta/dist*swell*influence*(.065+.072*drive);
      // A diverging pair of pressure ridges. They follow actual velocity
      // during a slide rather than the direction of the handlebars.
      float v=abs(bow)-.56*trail-.7;
      float ridge=(1.-smoothstep(.0,.63,abs(v)))*smoothstep(-1.6,.2,trail);
      float cut=ridge*drive*influence*(ball?.37:1.);
      deriv+=vec2(heading.y,-heading.x)*sign(bow)*cut*.29;
      contact.x+=cut+influence*max(0.,swell)*(.095+.16*drive);
      vec2 view=cameraPosition.xz-actors[i].xy;
      vec2 toward=view/max(.001,length(view));
      float along=dot(delta,toward);
      float across=dot(delta,vec2(toward.y,-toward.x));
      float reach=clamp(length(view)/max(1.,cameraPosition.y),.6,4.);
      float image=(1.-smoothstep(.3,1.18,abs(across)))*smoothstep(-.7,.34,along)
                *(1.-smoothstep(.24,1.4+reach,along))*wet[i].x;
      if(ball)contact.w+=image;
      else contact.yz+=image*vec2(1.-wet[i].y,wet[i].y);
    }
    for(int i=0;i<4;i++){
      vec4 ring=impacts[i];
      if(ring.w<=0.)continue;
      vec2 delta=p-ring.xy;
      float r2=dot(delta,delta);
      if(r2>64.)continue;
      float dist=sqrt(r2+.001);
      float gap=dist-ring.z;
      float push=(1.-smoothstep(.0,1.34,abs(gap+.42)))*ring.w;
      deriv+=delta/dist*(.295*push*sin(5.2*gap));
      contact.x+=push*(1.-smoothstep(.1,.48,abs(gap)));
    }
  }
  varying vec3 surface;
  varying vec2 slope;
  varying float crest;`;
const vertexShader=/* glsl */`${waterContact}
  void main() {
    vec2 p=position.xz;
    vec4 kx=vec4(.50,-1.15,1.75,.30);
    vec4 kz=vec4(.92,.43,.90,-2.36);
    vec4 phases=kx*p.x+kz*p.y+vec4(-2.27,-1.68,2.60,2.87)*t;
    vec4 ampl=vec4(.066,.048,.023,.023);
    vec2 k5=vec2(3.20,.33);
    float phi5=dot(k5,p)-2.5*t;
    float y=dot(ampl,sin(phases))+.018*sin(phi5);
    vec4 d=ampl*cos(phases);
    slope=vec2(dot(d,kx),dot(d,kz))+.018*k5*cos(phi5);
    #ifdef PREMIER
      vec2 wall=vec2(24.,38.)-abs(p);
      vec2 corner=max(abs(p)-vec2(16.,30.),0.);
      float range=length(corner);
      float distanceToWall=min(wall.x,wall.y);
      vec2 gradient=wall.x<wall.y?vec2(1.,0.):vec2(0.,1.);
      if(min(corner.x,corner.y)>0.){
        distanceToWall=8.-range;
        gradient=corner/range;
      }
      vec2 goal=vec2(7.5,41.5)-abs(p);
      if(min(goal.x,goal.y)>distanceToWall){
        distanceToWall=min(goal.x,goal.y);
        gradient=goal.x<goal.y?vec2(1.,0.):vec2(0.,1.);
      }
    #else
      vec2 wall=vec2(14.,22.)-abs(p);
      float distanceToWall=min(wall.x,wall.y);
      vec2 gradient=wall.x<wall.y?vec2(1.,0.):vec2(0.,1.);
    #endif
    float e=clamp(distanceToWall/1.8,0.,1.);
    float envelope=wave*e*e*(3.-2.*e);
    vec2 de=-sign(p)*gradient*wave*(6./1.8)*e*(1.-e);
    vec2 k=vec2(.12,.68), k2=vec2(-.61,.38);
    float ph=dot(k,p)-3.*t, ph2=dot(k2,p)+1.62*t;
    float longWave=.53*sin(ph)-.095*cos(2.*ph)+.064*sin(ph2);
    y+=envelope*longWave;
    slope+=de*longWave+envelope*(k*(.53*cos(ph)+.19*sin(2.*ph))+k2*.064*cos(ph2));
    interact(p,slope);
    crest=envelope*(sin(ph)-.32*cos(ph))+.65*contact.x;
    surface=vec3(p.x,y,p.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
  }`;

const commonFragment=/* glsl */`
  uniform sampler2D atlas;
  uniform float t;
  varying vec3 surface;
  varying vec2 slope;
  varying float crest;
  float rule(float x,float width) {
    float aa=max(.005,.62*fwidth(x));
    return 1.-smoothstep(width-aa,width+aa,abs(x));
  }
  varying vec4 contact;
  uniform vec3 ballTint;
  vec3 contactColor(vec3 water,float noise,vec2 n){
    vec3 gleam=contact.y*vec3(.006,.45,1.)+contact.z*vec3(1.,.049,.135)+contact.w*ballTint;
    float weight=min(1.,contact.y+contact.z+contact.w);
    float broken=smoothstep(.15,.83,noise+.59*n.x-.42*n.y);
    water*=1.-weight*(.31+.47*broken);
    water+=gleam*(.08+.61*broken*broken);
    float foam=smoothstep(.18,.92,contact.x)*smoothstep(.33,.63,noise);
    return mix(water,vec3(.73,.97,1.),foam);
  }`;
const dayFragment=/* glsl */`
  void main() {
    vec2 p=surface.xz;
    vec3 eye=normalize(cameraPosition-surface);
    vec2 bounds=vec2(14.,22.)-abs(p);
    float wall=min(bounds.x,bounds.y);
    vec4 large=texture2D(atlas,p*vec2(.055,.078)+t*vec2(.007,-.023));
    vec4 small=texture2D(atlas,mat2(.14,.07,-.09,.24)*p+t*vec2(.049,.021));
    vec2 warp=large.rg-.5;
    vec2 tiny=small.rg-.5;
    vec2 n=slope+warp*.30+tiny*.18;
    vec3 normal=normalize(vec3(-n.x,1.,-n.y));
    vec3 ray=reflect(-eye,normal);
    float grazing=1.-clamp(dot(eye,normal),0.,1.);
    float fresnel=grazing*grazing;

    // Pool bed and the light refracted through the moving surface.
    vec2 bed=p-(.76+.15*surface.y)*eye.xz+.92*slope+.23*warp+.079*tiny;
    vec2 uv=bed*.077+warp*.031+t*vec2(.004,.006);
    vec4 light=texture2D(atlas,uv);
    vec4 light2=texture2D(atlas,mat2(.61,-.95,.95,.61)*uv+.018*tiny+vec2(.04,-.013*t));
    float glow=light.b*(.25+.75*light2.a)+light2.b*(.18+.65*light.a);
    vec2 tile=abs(fract(bed*2.+.5)-.5);
    vec2 aa=clamp(fwidth(bed)*1.3,vec2(.008),vec2(.23));
    vec2 seam=1.-smoothstep(vec2(.0),.033+aa,tile);
    float grid=max(seam.x,seam.y)*(1.-smoothstep(.085,.38,max(aa.x,aa.y)));
    // Muted lane markings with T-shaped endcaps, visible through the ripples.
    float across=abs(mod(bed.x,6.)-3.);
    float lane=max(rule(across,.083)*(1.-smoothstep(18.9,19.1,abs(bed.y))),
                   rule(abs(bed.y)-19.,.103)*(1.-smoothstep(.73,.84,across)));
    float shelf=1.-smoothstep(.3,8.,wall);
    float depth=clamp(.24+.44*shelf+.18*large.a+.21*surface.y-.9*slope.y,0.,1.);
    vec3 water=mix(vec3(.001,.150,.526),vec3(.005,.875,.849),depth);
    water*=1.-.078*grid-.227*lane;
    water+=vec3(.088,.246,.21)*glow*(1.-.8*fresnel);
    // Light concentrates where the two refracted wave fields intersect.
    float flash=smoothstep(.54,.91,light.b*light2.b+.15*small.a);
    water+=vec3(.164,.304,.239)*flash*(.38+.62*depth);
    water*=.79+.21*smoothstep(.03,1.05,wall);

    // High-contrast slivers of sky, shore colours and a sunny glitter path.
    float cloud=smoothstep(.64,.81,large.a+.11*small.a+.14*ray.y);
    vec3 sky=mix(vec3(.078,.58,1.),vec3(.82,.98,1.),cloud);
    vec3 shore=mix(vec3(.012,.153,.49),vec3(.05,.46,.74),large.a);
    sky=mix(shore,sky,smoothstep(.04,.31,ray.y));
    vec2 travel=(vec2(14.,22.)-sign(ray.xz)*p)/max(abs(ray.xz),vec2(.001));
    float path=min(travel.x,travel.y);
    float rail=abs(ray.y*path+surface.y-.74);
    vec2 bank=p+ray.xz*path;
    float section=travel.x<travel.y?bank.y:bank.x;
    float band=mix(.26,.86,smoothstep(.25,.87,cos(section*1.52)));
    vec3 banner=mix(vec3(.006,.23,.91),vec3(1.,.084,.124),step(0.,-bank.y));
    sky=mix(sky,banner,band*(1.-smoothstep(.12,1.26,rail)));
    water=mix(water,sky,min(.85,.085+.82*fresnel));
    float glimmer=smoothstep(.07,.22,n.y+.16*warp.x);
    water+=vec3(.087,.159,.124)*glimmer*(.40+.60*small.a);
    vec3 sun=normalize(vec3(-.26,.63,-.83));
    float angle=max(0.,dot(ray,sun));
    float glint=pow(angle,102.)*.31+pow(angle,610.)*.83;
    float sparkle=smoothstep(.27,.44,abs(n.x)+abs(n.y)*.65)*smoothstep(.67,.9,small.a+.27*large.b);
    water+=vec3(1.,.98,.83)*(glint+.84*sparkle);

    // Broken fillets of foam bind the surface to the pool edge.
    float noise=small.a*.36+large.a*.28+.18*large.b+.18*small.b;
    float rim=1.-smoothstep(.045,.15,wall-.29*noise+.08);
    float froth=(1.-smoothstep(.15,.83,wall))*smoothstep(.49,.65,noise);
    float cap=smoothstep(.78,1.07,crest+.22*(large.a-.5))*smoothstep(.31,.64,noise);
    float white=clamp(.92*rim+froth+cap,0.,1.);
    water=contactColor(water,noise,n);
    water=mix(water,vec3(.81,1.,1.),white);
    gl_FragColor=vec4(water,1.);
    #include <colorspace_fragment>
  }`;

export function createWater(scene,premier=false,offshore=null) {
  const geometry=offshore?.grid??(premier?new THREE.PlaneGeometry(48,83,168,290):new THREE.PlaneGeometry(28,44,126,198));
  geometry.rotateX(-Math.PI/2);
  const actors=new Float32Array(20),wet=new Float32Array(10);
  const impacts=new Float32Array(16),airborne=new Uint8Array(5);
  let impact=0,lastMatch,counting=false;
  const field=wakeLab?createWakeField():null;
  const texture=field?new THREE.DataTexture(field.pixels,WIDTH,DEPTH,THREE.RGBAFormat):null;
  if(texture){
    texture.magFilter=texture.minFilter=THREE.LinearFilter;
    texture.needsUpdate=true;
  }
  const material=new THREE.ShaderMaterial({
    uniforms:{...offshore?.uniforms,t:{value:0},wave:{value:0},atlas:{value:waterAtlas()},actors:{value:actors},wet:{value:wet},impacts:{value:impacts},ballTint:{value:new THREE.Color()}},
    defines:premier?{PREMIER:1}:{},
    vertexShader:offshore?.vertex??vertexShader,fragmentShader:commonFragment+(offshore?.fragment??(premier?bayShape+bayFragment:dayFragment)),toneMapped:false
  });
  if(texture){
    material.uniforms.wakeField={value:texture};
    material.uniforms.wakeScale={value:1};
  }
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=offshore?'Open water':premier?'Water · bay stadium':'Water · competition pool';
  scene.add(mesh);
  function project(i,p,height) {
    // At landing, leave the wave at the point of impact even as the
    // rider accelerates away. A height threshold rejects tiny bounces.
    const clearance=p.y-height;
    if(clearance>.32)airborne[i]=1;
    if(airborne[i]&&clearance<.12){
      airborne[i]=0;
      field?.disturb(p.x,p.z,i===4?.52:.79);
      impacts[impact]=p.x;impacts[impact+1]=p.z;
      impacts[impact+2]=.62;impacts[impact+3]=i===4?.74:1;
      impact=(impact+4)%16;
    }
    const strength=1-Math.max(0,clearance)*1.6;
    if(strength<=0)return;
    const slot=i*4;
    actors[slot]=p.x;actors[slot+1]=p.z;
    actors[slot+2]=p.vx;actors[slot+3]=p.vz;
    wet[2*i]=strength;wet[2*i+1]=p.team??((p.id??i)%2);
  }
  return function draw(t,wave=0,m) {
    const dt=t-material.uniforms.t.value;
    material.uniforms.t.value=t;
    material.uniforms.wave.value=wave;
    // Replay poses wrap the match in a new object each frame. The score
    // array stays with the original match, even through replay cuts.
    const matchKey=wakeLab?(m?.score??m):m;
    if(matchKey!==lastMatch||dt<0||m?.phase==='count'){
      if(field&&(dt<0||matchKey!==lastMatch||!counting)){
        material.uniforms.wakeScale.value=field.reset(m?.halfX,m?.halfZ);
        texture.needsUpdate=true;
      }
      impacts.fill(0);airborne.fill(0);lastMatch=matchKey;
    }else if(dt>0){
      for(let j=0;j<16;j+=4)if(impacts[j+3]>0){
        impacts[j+2]+=dt*5.7;impacts[j+3]-=dt*.94;
      }
    }
    counting=m?.phase==='count';
    wet.fill(0);
    if(!m)return;
    const n=m.mode<2?m.ps.length:1;
    for(let i=0;i<n;i++)if(m.ps[i]&&!(m.ps[i].out>0))project(i,m.ps[i],0);
    if(m.mode<2&&m.b){
      project(4,m.b,1.18);
      material.uniforms.ballTint.value.setHex(m.mode===0?0xffd51d:0x9feaff);
    }
    if(field&&!counting&&field.advance(dt,actors,wet))texture.needsUpdate=true;
  };
}
