import * as T from 'three';
import {createWater,waterContact} from './water.js';
import {swellGLSL,swellY} from './swell.js';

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
uniform float venue;
void main(){
  vec2 p=position.xz;
  vec4 kx=vec4(.50,-1.15,1.75,.30);
  vec4 kz=vec4(.92,.43,.90,-2.36);
  vec4 phases=kx*p.x+kz*p.y+vec4(-2.27,-1.68,2.60,2.87)*t;
  vec4 ampl=vec4(.066,.048,.023,.023);
  vec2 k5=vec2(3.20,.33);
  float phi5=dot(k5,p)-2.5*t;
  float smallFactor=venue<.5?.73:venue<1.5?1.:1.26;
  smallFactor*=1.-smoothstep(66.,158.,length(p));
  float y=(dot(ampl,sin(phases))+.018*sin(phi5))*smallFactor;
  vec4 d=ampl*cos(phases);
  slope=(vec2(dot(d,kx),dot(d,kz))+.018*k5*cos(phi5))*smallFactor;
  float height=swellY(p,t,wave,venue);
  vec2 shift=vec2(.13,0.);
  vec2 gradient=(vec2(swellY(p+shift,t,wave,venue),swellY(p+shift.yx,t,wave,venue))-height)/.13;
  float decay=1.-smoothstep(51.,110.,max(abs(p.x),abs(p.y)));
  y+=height*decay;
  slope+=gradient*decay;
  interact(p,slope);
  crest=max(.0,height*.44+max(0.,-gradient.y)*.65)*decay+.65*contact.x;
  surface=vec3(p.x,y,p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
}`;

const fragment=/* glsl */`
uniform float venue,mode,flash;
uniform vec3 sun,skyHigh,haze,deeps,shallows,sunlight;
float blip(float x,float r){float f=x/r;return 1./(1.+f*f);}
float edgeAt(vec2 xy,vec2 extent){
  float r=mode<.5?.55:8.;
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
    float midway=max(rule(p.y,.128),rule(ring-9.2,.166));
    float box=length(max(q*vec2(1.,-1.)+vec2(-7.3,52.),0.));
    float zone=rule(box-11.,.188);
    float sideline=rule(edge-.8,.112)*(1.-smoothstep(50.,52.,q.y)*(1.-smoothstep(9.,9.2,q.x)));
    float spot=1.-smoothstep(.31,.44,min(ring,length(vec2(p.x,q.y-41.))));
    markings+=line*(midway*.75+spot*.95)+(.3+accent*.48)*max(zone,sideline);
    markings+=accent*(.105*blip(box-11.,.79)+.035*blip(ring-9.2,.84));
  }
  return markings*(1.-smoothstep(-.16,.19,-edge));
}

void main(){
  vec2 p=surface.xz,extent=mode<.5?vec2(16.,24.):vec2(32.,52.);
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
  float fresnel=grazing*grazing;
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
  float cutoff=1.-smoothstep(52.,116.,length(p));
  water+=accent*(.071*shelf+.024*a.a)*cutoff;
  // Analytic reflections from sky, shoreline and the buoy lights.
  vec3 sky=mix(haze,skyHigh,smoothstep(.016,.44,ray.y));
  float forest=.063+.043*sin(ray.x*14.+ray.z*7.)+.027*sin(ray.z*51.+ray.x*22.);
  vec3 hilly=mix(deeps*.5,skyHigh*.59,.28+.56*a.a);
  sky=mix(hilly,sky,smoothstep(forest-.05,forest+.11,ray.y));
  vec2 distanceToSides=(extent-sign(ray.xz)*p)/max(abs(ray.xz),vec2(.001));
  float travel=max(.001,min(distanceToSides.x,distanceToSides.y));
  vec3 rail=surface+ray*travel;
  float side=step(distanceToSides.x,distanceToSides.y);
  float span=mix(rail.x,rail.z,side);
  float width=mix(extent.x*.125,extent.y*.125,side);
  float hotspot=blip(abs(fract(span/width+.5)-.5),.084);
  vec3 tape=team(rail.z)*blip(rail.y-.3,.5)*(.14+.94*hotspot);
  float turbines=blip(abs(mod(rail.z+(mode<.5?12.:24.),mode<.5?12.:24.)-(mode<.5?6.:12.))-3.,.84);
  tape+=vec3(.059,.58,.94)*side*turbines*blip(rail.y-4.,3.);
  if(mode>.5&&mode<1.5){
    float frame=max(blip(abs(rail.x)-9.,.79)*(1.-smoothstep(7.5,9.,rail.y)),
                    blip(rail.y-7.6,.68)*(1.-smoothstep(8.7,10.,abs(rail.x))));
    tape+=(1.-side)*team(rail.z)*frame*1.52;
  }
  sky+=tape*cutoff*(.42+.93*glitter);
  water=mix(water,sky,min(.86,.053+.85*fresnel));
  float angle=max(.0,dot(ray,sun));
  float path=pow(angle,85.)*.38+pow(angle,560.)*1.98;
  float sparkle=smoothstep(.21,.41,abs(n.x)+abs(n.y)*.65)*smoothstep(.65,.91,b.a+.27*a.b);
  water+=sunlight*(path+.47*sparkle);
  water+=tapeMarks*(.85-.15*fresnel);
  water+=vec3(.047,.128,.162)*smoothstep(.12,.33,n.y+.16*warp.x)*(.18+.82*glitter);
  float broken=blip(wall+1.11*dot(n,p/max(.01,length(p)))-.15,.88);
  float crossgate=mode>.5&&mode<1.5?smoothstep(8.9,9.12,abs(p.x)):1.;
  water+=accent*broken*(.17+.43*glitter)*crossgate;
  float grain=b.a*.36+a.a*.28+.18*a.b+.18*b.b;
  float froth=blip(wall-.14+.28*warp.x,.154)*smoothstep(.26,.65,grain);
  float cap=smoothstep(.46,1.12,crest+.22*(a.a-.5))*smoothstep(.15,.55,grain);
  water=contactColor(water,grain,n);
  water=mix(water,vec3(.67,.934,1.),clamp(.86*froth*crossgate+.93*cap,0.,1.));
  float horizon=smoothstep(113.,264.,length(p));
  water=mix(water,haze,horizon*.91);
  water+=flash*vec3(.17,.28,.52)*(.21+.79*fresnel);
  gl_FragColor=vec4(water,1.);
  #include <colorspace_fragment>
}`;

export function makeSea(scene,uniforms){
  const cfg={uniforms,grid:grid(),vertex,fragment};
  const draw=createWater(scene,false,cfg);
  const spray=uniforms.venue.value>0?breakerMist(scene,uniforms):null;
  return (m,reduce)=>{
    uniforms.mode.value=m.mode;
    if(spray)spray.visible=!reduce&&m.wave>0;
    draw(m.time,m.wave,m);
  };
}

// Released from the moving lip at their own birth time, the droplets retain
// forward momentum and fall back under gravity as the swell passes them.
function breakerMist(scene,uniforms){
  const count=630,attributes=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    attributes[i*3]=(i*.61803398875%1-.5)*89;
    attributes[i*3+1]=i*.7548776662%1;
    attributes[i*3+2]=i*.569840291%1;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(attributes,3));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:swellGLSL+/* glsl */`
      uniform float clock,venue;
      varying float strength;
      void main(){
        float x=position.x,seed=position.y,power=position.z;
        float age=fract(clock*(1.9+seed*.9)+seed*15.3);
        float birth=clock-age*(.4+.22*power);
        float z=-crestDistance(vec2(x,0.),birth);
        float y=swellY(vec2(x,z),birth,1.,venue);
        float scale=venue>1.5?1.:.54;
        vec3 p=vec3(x+.55*age*sin(115.*seed),y+scale*age*(1.-age)*(1.12+power*4.4),z+age*(2.1+3.*seed));
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(scale*(87.+79.*power)/max(2.,-v.z),1.,21.);
        strength=sin(age*3.141592)*(.33+.5*seed)*(1.-smoothstep(54.,70.,abs(z)));
      }`,
    fragmentShader:/* glsl */`
      varying float strength;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.79,.982,1.,strength*(1.-smoothstep(.07,.5,r)));
        #include <colorspace_fragment>
      }`
  });
  const drops=new T.Points(geo,mat);drops.name='Rocío de la rompiente';
  drops.frustumCulled=false;scene.add(drops);return drops;
}
