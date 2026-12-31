import {OPEN} from './pitch.js';
import * as T from 'three';
import {createWater,waterContact} from './water.js';
import {swellGLSL,swellY} from './swell.js';
import {mixedSeas,bindFronts} from './cross-seas.js';

const {sin}=Math;
export const mapIndex=map=>map==='storm'?2:map==='coast'?1:0;
export function openWaterY(x,z,t,wave=0,map='coast'){
  const id=mapIndex(map);
  const a=id===0?.73:id===1?1:1.26;
  return swellY(x,z,t,wave,map)+a*(
       .066*sin(.50*x + .92*z - 2.27*t)
     + .048*sin(-1.15*x + .43*z - 1.68*t)
     + .023*sin(1.75*x + .90*z + 2.60*t)
     + .023*sin(.30*x - 2.36*z + 2.87*t)
     + .018*sin(3.20*x + .33*z - 2.50*t));
}

// The three settings share the same water interaction, with finer tessellation
// inside the play area and a smooth falloff towards the horizon.
function grid(){
  const g=new T.PlaneGeometry(2,2,188,270);
  const p=g.attributes.position;
  function spacing(u,extent,intervals){
    const steps=Math.abs(u)*intervals;
    const d=Math.min(steps,intervals-16)*(extent+3)/(intervals-16);
    return Math.sign(u)*(d+Math.max(0,steps-(intervals-16))**2*1.03);
  }
  for(let i=0;i<p.count;i++)p.setXY(i,spacing(p.getX(i),32,94),spacing(p.getY(i),52,135));
  return g;
}

const vertex=waterContact+swellGLSL+/* glsl */`
uniform float venue,mode;
uniform vec2 pitchHalf;
uniform vec3 sun;
varying float shade;
void main(){
  vec2 scale=mode>.5&&mode<1.5?pitchHalf/vec2(32.,52.):vec2(1.);
  vec2 p=position.xz*scale;
  vec4 kx=vec4(.50,-1.15,1.75,.30);
  vec4 kz=vec4(.92,.43,.90,-2.36);
  vec4 phases=kx*p.x+kz*p.y+vec4(-2.27,-1.68,2.60,2.87)*t;
  vec4 ampl=vec4(.066,.048,.023,.023);
  vec2 k5=vec2(3.20,.33);
  float phi5=dot(k5,p)-2.5*t;
  float smallFactor=venue<.5?.73:venue<1.5?1.:1.26;
  smallFactor*=1.-smoothstep(66.,158.,length(position.xz));
  float y=(dot(ampl,sin(phases))+.018*sin(phi5))*smallFactor;
  vec4 d=ampl*cos(phases);
  slope=(vec2(dot(d,kx),dot(d,kz))+.018*k5*cos(phi5))*smallFactor;
  float height=primarySwell(p,t,wave,venue);
  vec2 shift=vec2(.13,0.);
  vec2 gradient=(vec2(primarySwell(p+shift,t,wave,venue),primarySwell(p+shift.yx,t,wave,venue))-height)/.13;
  ${mixedSeas?`
  vec3 crossing=crossSurface(p,t,wave,venue);
  height+=crossing.x;
  gradient+=crossing.yz;`:''}
  float decay=1.-smoothstep(56.,110.,max(abs(position.x),abs(position.z)));
  y+=height*decay;
  slope+=gradient*decay;
  interact(p,slope);
  // A soft penumbra follows the boat rather than a fixed screen point.
  shade=0.;
  vec2 along=normalize(sun.xz);
  for(int i=0;i<4;i++){
    vec2 delta=p-actors[i].xy;
    if(wet[i].x<=0.||dot(delta,delta)>81.)continue;
    float lengthScale=venue<.5?2.45:3.85;
    vec2 local=vec2(dot(delta,along)/lengthScale+.87,dot(delta,vec2(-along.y,along.x))/1.18);
    shade=max(shade,wet[i].x*(1.-smoothstep(.15,1.14,dot(local,local))));
  }
  crest=max(.0,height*.44+max(${mixedSeas?'.72*length(gradient)':'0.'},-gradient.y)*.65)*decay+.65*contact.x;
  surface=vec3(p.x,y,p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
}`;

const fragment=/* glsl */`
uniform float venue,mode,flash;
uniform sampler2D radiance;
varying float shade;
uniform vec2 pitchHalf;
uniform float fanSpacing;
const float mouth=${OPEN.mouth.toFixed(1)},bar=${OPEN.bar.toFixed(1)};
uniform vec3 sun,skyHigh,haze,deeps,shallows,sunlight;
float blip(float x,float r){float f=x/r;return 1./(1.+f*f);}
float edgeAt(vec2 xy,vec2 extent){
  float r=mode<.5?.55:mode<1.5?${OPEN.corner.toFixed(1)}:8.;
  vec2 a=abs(xy)-extent+r;
  return r-length(max(a,0.))-min(max(a.x,a.y),0.);
}
vec3 team(float z){return mix(vec3(1.,.04,.069),vec3(.014,.42,1.),smoothstep(-2.,2.,z));}
vec3 markings(vec2 p,float edge){
  vec2 q=abs(p);
  float ring=length(q);
  vec3 accent=team(p.y);
  vec3 line=vec3(.29,.64,.74);
  vec3 markings=vec3(0.);
  if(mode<.5){
    float attack=rule(q.y-8.,.101)*(1.-smoothstep(15.,15.4,q.x));
    float sideline=rule(edge-1.,.111);
    markings+=line*(.55*attack+.91*sideline);
  }else if(mode<1.5){
    float midway=max(rule(p.y,.198),rule(ring-16.5,.245));
    float box=length(max(q*vec2(1.,-1.)+vec2(-mouth,pitchHalf.y),0.));
    float zone=rule(box-18.5,.29);
    float sideline=rule(edge-1.3,.19)*(1.-smoothstep(pitchHalf.y-3.,pitchHalf.y,q.y)*(1.-smoothstep(mouth-.25,mouth,q.x)));
    float spot=1.-smoothstep(.57,.74,min(ring,length(vec2(p.x,q.y-pitchHalf.y+18.5))));
    // Short, broken tactical lines make the far half legible at speed.
    float wing=rule(q.y-fanSpacing,.116)*smoothstep(16.,34.,q.x)*(1.-smoothstep(2.2,2.4,mod(q.x,4.6)));
    markings+=line*(midway*.75+spot*.95)+(.3+accent*.48)*max(zone,sideline)+accent*.33*wing;
    markings+=accent*(.105*blip(box-18.5,1.26)+.035*blip(ring-16.5,1.35));
  }
  return markings*(1.-smoothstep(-.16,.19,-edge));
}

void main(){
  bool football=mode>.5&&mode<1.5;
  float scale=football?pitchHalf.y/52.:1.;
  vec2 p=surface.xz,extent=mode<.5?vec2(16.,24.):football?pitchHalf:vec2(32.,52.);
  float wall=edgeAt(p,extent);
  vec3 eye=normalize(cameraPosition-surface);
  vec4 a=texture2D(atlas,p*vec2(.049,.071)+t*vec2(.006,-.021));
  vec4 b=texture2D(atlas,mat2(.142,.075,-.094,.265)*p+t*vec2(.049,.021));
  vec2 warp=a.rg-.5,tiny=b.rg-.5;
  float rough=venue<.5?.82:venue<1.5?.96:1.07;
  vec2 n=slope*.89+rough*(warp*.279+tiny*.148);
  vec3 normal=normalize(vec3(-n.x,1.,-n.y));
  vec3 ray=reflect(-eye,normal);
  float grazing=1.-clamp(dot(eye,normal),0.,1.);
  float f2=grazing*grazing;
  float fresnel=.026+.974*f2*f2*grazing;
  vec2 bed=p-(.42+.07*surface.y)*eye.xz+.6*slope+.23*warp+.054*tiny;
  vec2 uv=bed*.052+warp*.032+t*vec2(.003,.005);
  vec4 c=texture2D(atlas,uv);
  vec4 d=texture2D(atlas,mat2(.61,-.95,.95,.61)*uv+.018*tiny+vec2(.04,-.013*t));
  float caustic=c.b*(.23+.72*d.a)+d.b*(.17+.59*c.a);
  float shelf=blip(wall,4.2);
  float glitter=smoothstep(.43,.88,b.a+.28*a.b+.18*warp.x);
  float depth=clamp(.24+.27*a.a+.33*shelf+.17*surface.y-.74*n.y,0.,1.);
  vec3 water=mix(deeps,shallows,depth);
  water+=vec3(.067,.224,.183)*caustic*(.57+.53*depth)*(venue>1.5?.58:1.);
  vec3 tapeMarks=markings(bed,edgeAt(bed,extent));
  vec3 accent=team(p.y);
  float cutoff=1.-smoothstep(52.,116.,length(p)/scale);
  water+=accent*(.071*shelf+.024*a.a)*cutoff;
  // Angular light probe. Correct parallax at the shore, retaining the
  // true direction of the distant sky. No mirror pass or screen readback.
  vec3 probeRay=normalize(ray+vec3(p.x,0.,p.y)*(1.-smoothstep(.16,.51,ray.y))/(86.*scale));
  vec2 lookup=vec2(atan(probeRay.z,probeRay.x)*.15915494+.5,asin(clamp(probeRay.y,-1.,1.))*.31830989+.5);
  vec3 light=texture2D(radiance,lookup).rgb;
  vec3 sky=mix(light,skyHigh,.07);
  // Nearby moving rotors, floating beacons and luminous goalposts.
  vec2 distanceToSides=(extent-sign(ray.xz)*p)/max(abs(ray.xz),vec2(.001));
  float travel=max(.001,min(distanceToSides.x,distanceToSides.y));
  vec3 rail=surface+ray*travel;
  float side=step(distanceToSides.x,distanceToSides.y);
  float span=mix(rail.x,rail.z,side);
  float width=mix(extent.x*.125,extent.y*.125,side);
  float hotspot=blip(abs(fract(span/width+.5)-.5),.084);
  vec3 tape=team(rail.z)*blip(rail.y-.3,.5)*(.14+.94*hotspot);
  float spacing=mode<.5?12.:football?fanSpacing:24.;
  float radius=mode<.5?2.56:football?5.95:3.88;
  vec2 wheel=vec2(mod(rail.z,spacing)-spacing*.5,rail.y-radius);
  float turbines=blip(length(wheel)-radius,.83)*side;
  tape+=vec3(.078,.64,1.)*turbines;
  if(mode>.5&&mode<1.5){
    float frame=max(blip(abs(rail.x)-mouth,.87)*(1.-smoothstep(bar-.1,bar+1.4,rail.y)),
                    blip(rail.y-bar,.76)*(1.-smoothstep(mouth-.3,mouth+1.,abs(rail.x))));
    tape+=(1.-side)*team(rail.z)*frame*1.52;
  }
  sky+=tape*cutoff*(.42+.93*glitter)*smoothstep(-2.,.4,wall);
  // Sunlight is occluded by the shroud near each lane. Direction and
  // softness of the contact shadows follow the sky and local wave slope.
  vec2 fan=vec2(abs(p.x)-extent.x-1.9,mod(p.y,spacing)-spacing*.5);
  fan+=vec2(sign(p.x)*sun.x,sun.z)*(radius*1.03);
  float distanceToRotor=length(fan/vec2(.74,1.14))/radius;
  float occlusion=max(.46*shade,.44*(1.-smoothstep(.5,1.28,distanceToRotor))*(1.-smoothstep(extent.y,extent.y+2.,abs(p.y))));
  float bands=.92+.08*smoothstep(-.8,.85,sin(.098*p.y+.054*p.x+1.3*a.a+t*.103));
  water*=bands*(1.-occlusion);
  water=mix(water,sky,min(.91,.077+.86*fresnel+.22*f2));
  float angle=max(.0,dot(ray,sun));
  float path=pow(angle,44.)*.29+pow(angle,295.)*.76+pow(angle,1120.)*4.43;
  vec3 flatRay=vec3(-eye.x,eye.y,-eye.z);
  float spread=max(0.,dot(normalize(flatRay.xz+vec2(.0001)),normalize(sun.xz)));
  float corridor=pow(spread,49.)*(1.-smoothstep(.16,.8,eye.y));
  float translucence=smoothstep(.15,.83,crest)*max(.0,dot(-eye.xz,sun.xz));
  float sparkle=smoothstep(.21,.41,abs(n.x)+abs(n.y)*.65)*smoothstep(.65,.91,b.a+.27*a.b);
  water+=sunlight*(path+.33*sparkle+corridor*(.06+.28*glitter))*(1.-occlusion);
  water+=vec3(.059,.34,.275)*translucence*(.51+.49*glitter);
  water+=vec3(.032,.122,.16)*blip(abs(p.x)-extent.x,.42)*turbines;
  water+=tapeMarks*(.85-.15*fresnel);
  water+=vec3(.047,.128,.162)*smoothstep(.12,.33,n.y+.16*warp.x)*(.18+.82*glitter);
  float broken=blip(wall+1.11*dot(n,p/max(.01,length(p)))-.15,.88);
  float crossgate=mode>.5&&mode<1.5?smoothstep(mouth-.1,mouth+.15,abs(p.x)):1.;
  water+=accent*broken*(.17+.43*glitter)*crossgate;
  float grain=b.a*.36+a.a*.28+.18*a.b+.18*b.b;
  float froth=blip(wall-.14+.28*warp.x,.154)*smoothstep(.26,.65,grain);
  float cap=smoothstep(.46,1.12,crest+.22*(a.a-.5))*smoothstep(.15,.55,grain);
  water=contactColor(water,grain,n);
  water=mix(water,vec3(.67,.934,1.),clamp(.86*froth*crossgate+.93*cap,0.,1.));
  float horizon=smoothstep(113.,264.,length(p)/scale);
  water=mix(water,haze,horizon*.91);
  water+=flash*vec3(.17,.28,.52)*(.21+.79*fresnel);
  // Compress only the shoulder. Highlights keep their hue without
  // flattening midtones or clipping bright cloud reflections to white.
  vec3 headroom=max(water-.68,0.);
  water=min(water,vec3(.68))+.32*(1.-exp(-headroom*3.125));
  gl_FragColor=vec4(water,1.);
  #include <colorspace_fragment>
}`;

export function makeSea(scene,uniforms){
  const fronts=mixedSeas?bindFronts(uniforms):null;
  uniforms.pitchHalf={value:new T.Vector2()};
  uniforms.fanSpacing={value:0};
  const cfg={uniforms,grid:grid(),vertex,fragment};
  const draw=createWater(scene,false,cfg);
  const spray=uniforms.venue.value>0?breakerMist(scene,uniforms):null;
  return (m,reduce)=>{
    const pitch=m.pitch||OPEN;
    uniforms.pitchHalf.value.set(pitch.x,pitch.z);
    uniforms.fanSpacing.value=2*pitch.fan;
    uniforms.mode.value=m.mode;
    fronts?.(m.time);
    if(spray)spray.visible=!reduce&&m.wave>0;
    draw(m.time,m.wave,m);
  };
}

// Released from the moving lip at their own birth time, the droplets retain
// forward momentum and fall back under gravity as the swell passes them.
function breakerMist(scene,uniforms){
  const primary=1890,count=primary+(mixedSeas?420:0),attributes=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    attributes[i*3]=(i*.61803398875%1-.5)*156;
    attributes[i*3+1]=i*.7548776662%1;
    attributes[i*3+2]=i*.569840291%1;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(attributes,3));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:swellGLSL+/* glsl */`
      uniform float clock,venue,mode;
      uniform vec2 pitchHalf;
      varying float strength;
      void main(){
        float x=position.x,seed=position.y,power=position.z;
        float age=fract(clock*(1.9+seed*.9)+seed*15.3);
        float birth=clock-age*(.4+.22*power);
        bool big=mode>.5&&mode<1.5;
        if(big)x*=(pitchHalf.x+14.)/78.;
        float z=-crestDistance(vec2(x,0.),birth);
        // Split the spray between successive crests when both are visible.
        if(big&&172.-abs(z)<pitchHalf.y+19.&&mod(float(gl_VertexID),2.)>.5)z-=172.*sign(z);
        vec2 drift=vec2(.55*sin(115.*seed),2.1+3.*seed);
        float energy=1.;
        ${mixedSeas?`
        // The extra spray stays in the same draw call. Emit along the
        // curved lip and carry each droplet in the local normal direction.
        if(gl_VertexID>=${primary}){
          int i=gl_VertexID%2;
          vec4 a=crossAxis[i],k=crossShape[i];
          vec2 side=vec2(-a.y,a.x);
          float l=x*.011,q=l/k.x;
          float along=a.z+crossClock[i+1]*(birth-crossClock.x)-k.y*q*q;
          vec2 origin=a.xy*along+side*(a.w+q);
          x=origin.x;z=origin.y;
          drift=normalize(a.xy+side*(2.*k.y*q))*drift.y+side*drift.x;
          energy=smoothstep(.26,.65,k.w*exp(-l*l));
        }`:''}
        float y=swellY(vec2(x,z),birth,1.,venue);
        float scale=venue>1.5?1.:.54;
        vec3 p=vec3(x+drift.x*age,y+scale*age*(1.-age)*(1.12+power*4.4),z+drift.y*age);
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(scale*(87.+79.*power)/max(2.,-v.z),1.,21.);
        float fade=1.-smoothstep(big?pitchHalf.y+1.:54.,big?pitchHalf.y+19.:70.,abs(z));
        ${mixedSeas?'energy*=smoothstep(.15,scale*1.6,y);':''}
        strength=energy*sin(age*3.141592)*(.29+.45*seed)*fade*(1.-smoothstep(big?pitchHalf.x+1.:32.,big?pitchHalf.x+11.:43.,abs(x)));
      }`,
    fragmentShader:/* glsl */`
      varying float strength;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.79,.982,1.,strength*(1.-smoothstep(.07,.5,r)));
        #include <colorspace_fragment>
      }`
  });
  const drops=new T.Points(geo,mat);drops.name='Breaker spray';
  drops.frustumCulled=false;scene.add(drops);return drops;
}
