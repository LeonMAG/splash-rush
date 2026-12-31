import {t} from './i18n.js';
import {ballAltitude,swellY} from './swell.js';
import {netVisibility} from './net-visibility.js';
import * as T from 'three';

const {PI, sin, cos, abs, min, max, hypot, floor} = Math;
const TAU=2*PI, ink=0x070c28, steel=0x28336d, pearl=0xd7faff,
      blue=0x146efe, cyan=0x2eeeff, rose=0xff2475;
const teamColor=z=>z>0?blue:rose, trim=z=>z>0?cyan:0xff6a43;
const colors=new Map();
function rgb(x){
  if(typeof x!=='number')return x;
  if(!colors.has(x))colors.set(x,new T.Color(x).toArray());
  return colors.get(x);
}
function mul(c,s){const a=rgb(c);return [a[0]*s,a[1]*s,a[2]*s];}
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(hypot(...a)||1));
const basic=(opts={})=>new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,forceSinglePass:true,...opts});
function attach(parent,g,m,name){
  const n=new T.Mesh(g,m);n.name=name;parent.add(n);return n;
}
function paint(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');draw(c,w,h);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture;
}

// Vertex-colour geometry. Opaque architecture, signs, landscape and animated
// spectators each use a single draw; no scene object is created per spectator.
class Layer{
  constructor(){this.p=[];this.c=[];this.i=[];this.uv=[];this.motion=[];}
  quad(a,b,c,d,lo,hi=lo){
    const j=this.p.length/3,one=rgb(lo),two=rgb(hi);
    this.p.push(...a,...b,...c,...d);this.c.push(...one,...one,...two,...two);
    this.i.push(j,j+1,j+2,j,j+2,j+3);
  }
  uvQuad(a,b,c,d,u,v,w,h,lo=0xffffff,hi=lo){
    this.quad(a,b,c,d,lo,hi);this.uv.push(u,v,u+w,v,u+w,v+h,u,v+h);
  }
  box(x,y,z,w,h,d,c,cap=c){
    const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;
    const a=[x0,y0,z0],b=[x1,y0,z0],e=[x1,y0,z1],f=[x0,y0,z1];
    const g=[x0,y1,z0],k=[x1,y1,z0],l=[x1,y1,z1],o=[x0,y1,z1];
    this.quad(f,e,l,o,c);this.quad(b,a,g,k,c);this.quad(a,f,o,g,mul(c,.62));
    this.quad(e,b,k,l,mul(c,.82));this.quad(g,k,l,o,cap);this.quad(a,b,e,f,mul(c,.44));
  }
  rod(a,b,r,c,segments=5,r2=r){
    const normal=unit(delta(b,a)),left=unit(cross(normal,abs(normal[1])>.9?[0,0,1]:[0,1,0])),up=cross(normal,left);
    let p=add(a,mul(left,r)),q=add(b,mul(left,r2));
    for(let i=1;i<=segments;i++){
      const t=TAU*i/segments,v=add(mul(left,cos(t)),mul(up,sin(t)));
      const s=add(a,mul(v,r)),e=add(b,mul(v,r2));
      this.quad(p,s,e,q,mul(c,.68+.31*sin(t+.9)));p=s;q=e;
    }
  }
  bake(parent,mat,name){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    if(this.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    if(this.motion.length)g.setAttribute('motion',new T.Float32BufferAttribute(this.motion,2));
    g.setIndex(this.i);
    this.p=this.c=this.i=this.uv=this.motion=null;
    return attach(parent,g,mat,name);
  }
}
function makeSky(scene){
  scene.background=new T.Color(0x110e4a);
  scene.fog=new T.Fog(0x514396,54,164);
  scene.add(new T.HemisphereLight(0xd8e7ff,0x4099ee,1.56));
  for(const [color,power,x,y,z] of [[0xfff1fb,2.38,-17,27,19],[0x36dfff,1.6,18,14,-27],[0xff5097,1.12,-6,9,-31]]){
    const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
  }
  const sky=attach(scene,new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;
    void main(){ ray=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p.xyww; }`,
    fragmentShader:`varying vec3 ray;
    float hash21(vec2 a){vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
    void main(){
      vec3 d=normalize(ray);float h=max(0.,d.y);
      vec3 col=mix(vec3(.59,.072,.296),vec3(.073,.035,.36),smoothstep(.0,.165,h));
      col=mix(col,vec3(.003,.01,.115),smoothstep(.11,.45,h));
      col=mix(col,vec3(.001,.002,.033),smoothstep(.4,.96,h));
      vec2 p=vec2(atan(d.x,-d.z),d.y);
      vec2 cloud=p*vec2(3.3,18.3)+2.;
      float haze=noise(cloud)*.58+noise(cloud*2.7)*.29+noise(cloud*5.2)*.13;
      col+=vec3(.15,.024,.159)*smoothstep(.5,.75,haze)*(1.-smoothstep(.07,.38,h));
      vec2 star=p*170.;float shine=hash21(floor(star));
      col+=smoothstep(.15,.43,h)*step(.976,shine)*(1.-smoothstep(.01,.22,length(fract(star)-.5)))*vec3(.53,.71,1.);
      float md=length(d-normalize(vec3(.285,.15,-1.)));
      col+=vec3(.115,.23,.46)*exp(-md*11.5)+vec3(.29,.55,.72)*exp(-abs(md-.051)*135.);
      col+=vec3(.07,.12,.19)*(1.-smoothstep(.0001,.0013,abs(md-.069)));
      col=mix(col,vec3(.88,.96,1.)-.18*smoothstep(-.02,.04,.143-h),1.-smoothstep(.049,.051,md));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }),'Bay sky');
  sky.renderOrder=-100;sky.frustumCulled=false;return sky;
}

function flareSheet(parent,list){
  const layer=new Layer();
  for(const {p,w,h,c} of list){
    layer.uvQuad(p,p,p,p,-1,-1,2,2,c);
    for(let j=0;j<4;j++)layer.motion.push(w,h);
  }
  const mat=new T.ShaderMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 motion;varying vec2 coords;varying vec3 tint;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);p.xy+=motion*uv;coords=uv;tint=color;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 coords;varying vec3 tint;
    void main(){
      float r=dot(coords,coords);
      float a=(.31*exp(-5.*r)+.52*exp(-40.*r)+.32*exp(-130.*r))*(1.-smoothstep(.54,1.,r));
      gl_FragColor=vec4(tint,a);
      #include <colorspace_fragment>
    }`
  });
  const result=layer.bake(parent,mat,'Spotlight and beacon glow');result.frustumCulled=false;
  result.renderOrder=1;return result;
}

// Panorama is real geometry. The cluster between the floodlights is deliberately
// low, leaving space for the skyline and the luminous scoreboard.
function cityscape(scene,rand,flare){
  const city=new Layer(),glass=new Layer(),wheelGroup=new T.Group();scene.add(wheelGroup);
  const windows=paint(512,512,c=>{
    c.fillStyle='#141440';c.fillRect(0,0,512,512);
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
      const n=rand();
      c.fillStyle=n<.60?'#242764':n<.82?'#5565c2':n<.9?'#8ae6ff':n<.97?'#fff5b0':'#f77cbc';
      c.fillRect(i*16+1,j*16+3,12,8);
    }
  });
  windows.wrapS=windows.wrapT=T.RepeatWrapping;
  for(let i=0;i<107;i++){
    const a=PI*(i/67-.5)*1.13,rad=84+rand()*36;
    const x=sin(a)*rad,z=-cos(a)*rad,w=3+rand()*6.8,d=3.5+rand()*5;
    const h=(8+rand()*19)*(abs(x)<22?.54:1)*(x>10&&x<36?.59:1);
    const accent=[0xa967ff,0x18e4fa,0xff3d91,0x78aeff][i%4];
    const top=h-3;
    city.box(x,top/2-2,z,w,top+4,d,0x14173c,0x333673);
    const front=z<0?1:-1;
    const l=x-w*.5,r=x+w*.5,n=z+front*(d*.5+.02),f=z-front*d*.5;
    const u=rand(),v=rand();
    glass.uvQuad([l,0,n],[r,0,n],[r,top,n],[l,top,n],u,v,w/21,top/27);
    const s=x>0?l-.02:r+.02;
    glass.uvQuad([s,0,n],[s,0,f],[s,top,f],[s,top,n],u,v,d/21,top/27,0x8687c2);
    city.box(x,top,z,w+.14,.12,d+.12,accent);
    if(i%3===0){
      city.box(x,top+.73,z,w*.69,1.45,d*.75,0x28225d);
      city.box(x,top+1.51,z,w*.70,.14,d*.77,accent);
      city.rod([x,top+1.5,z],[x,top+5.4,z],.085,0x646ac5);
      flare([x,top+5.4,z],.72,.72,accent);
    }
    if(i%2===0)city.box(s,top*.53,n,.14,top*.94,.12,accent);
  }
  // An observation wheel rotates behind the west stands.
  const x=-29,y=16,z=-65,r=10.4;
  wheelGroup.position.set(x,y,z);
  for(const sign of [-1,1])city.rod([x+sign*7,0,z+1],[x,y,z+1],.44,0x5660b7,6,.22);
  const wheel=new Layer();
  for(let j=0;j<96;j++){
    const a=j*TAU/96,b=(j+1)*TAU/96;
    const p=(u,v)=>[cos(u)*v,sin(u)*v,0];
    const color=[0x25dffd,0x7972ff,0xe852f9,0xff4f93][floor(j/6)%4];
    wheel.quad(p(a,r),p(b,r),p(b,r-.28),p(a,r-.28),color);
    wheel.quad(p(a,r-1),p(b,r-1),p(b,r-1.11),p(a,r-1.11),pearl);
    if(j%4===0){
      wheel.rod([0,0,0],p(a,r),.039,0xb89afc,3);
      wheel.box(cos(a)*r,sin(a)*r,.2,.77,.71,.67,color,pearl);
    }
  }
  wheel.box(0,0,.28,1.55,1.55,1.3,0xdaeaff);
  wheel.bake(wheelGroup,basic({fog:false}),'Ferris wheel');
  city.bake(scene,basic(),'Harbor towers');
  glass.bake(scene,basic({map:windows}),'City windows');
  return wheelGroup;
}

function palm(layer,x,y,z,h,rand){
  const dir=TAU*rand(),dx=cos(dir)*h*.19,dz=sin(dir)*h*.19;
  let p=[x,y,z];
  for(let j=1;j<=7;j++){
    const f=j/7,s=f*(2-f),q=[x+dx*s,y+h*f,z+dz*s];
    layer.rod(p,q,.32-.11*f,j%2?0x554284:0x493976,5,.25-.1*f);p=q;
  }
  for(let j=0;j<12;j++){
    const a=j*2.4,r=h*(.25+.11*rand()),lift=h*(.58-.18*(j%3)),drop=lift*(.7+rand()*.63);
    const v=(f,o)=>[p[0]+cos(a)*r*f-sin(a)*o,p[1]+lift*f-drop*f*f-.42*abs(o),p[2]+sin(a)*r*f+cos(a)*o];
    const col=[0x1e6f84,0x11666c,0x153f61,0x319ba0][j%4];
    for(let i=0;i<6;i++)for(const s of [-1,1]){
      const f=i/6,g=(i+1)/6,taper=t=>.51*sin(PI*t)**.66;
      layer.quad(v(f,0),v(g,0),v(g-.022,s*taper(g)),v(f,s*taper(f)),s>0?col:mul(col,.45));
    }
  }
}

function fanSheet(rand){
  return paint(1024,128,c=>{
    c.lineCap='round';
    for(let i=0;i<16;i++){
      c.save();c.translate(i*64+32,128);
      const jersey=['#45f8ff','#fffefe','#3489ff','#48a7ff','#ff5281','#ffb54c','#f03c6a','#fc9637'][i%8];
      const skin=['#ffc09c','#bc7165','#ffd9b1','#ebb38e','#ad635b'][floor(rand()*5)];
      const line=(p,q,r,color)=>{c.strokeStyle=color;c.lineWidth=r;c.beginPath();c.moveTo(...p);c.lineTo(...q);c.stroke();};
      const circle=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();};
      for(const s of [-1,1]){
        const up=i%5!==1&&(s===1||i%3!==1),hand=[s*(22+rand()*5),up?-111+rand()*36:-33];
        line([s*11,-57],hand,8,skin);line([s*10,-55],[s*18,up?-75:-39],12,jersey);
        line([s*9,-3],[s*8,-37],12,'#273563');
      }
      line([0,-31],[0,-55],32,jersey);
      line([-11,-49],[11,-49],4,'#ffffffaa');
      circle(0,-78,14,'#291d4a');circle(0,-75,12,skin);
      line([-10,-86],[10,-86],9,i%2?'#241946':jersey);
      if(i%4===0)line([-11,-78],[11,-78],5,'#231648');
      c.restore();
    }
  });
}

function adSheet(){
  return paint(1024,384,(c,w,h)=>{
    c.fillStyle='#0a1039';c.fillRect(0,0,w,h);
    c.textAlign='center';
    for(let k=0;k<4;k++){
      c.save();c.translate(0,k*96);
      c.fillStyle=['#fff','#ff8dab','#a8e7ff','#91f2ff'][k];
      c.font='italic 1000 63px Arial, sans-serif';
      if(k===2){
        for(let i=0;i<38;i++){
          const a=i/37,x=w*a,offset=34+19*sin(a*TAU*3);
          c.fillStyle=i%4<2?'#7b9ee4':'#63d5ea';
          c.fillRect(x,offset,12,25);
        }
      }else{
        c.fillText(['SPLASH RUSH','P R E M I E R','','P R E M I E R'][k],w/2,70,455);
        for(let i=0;i<5;i++)for(const d of [-1,1]){
          const x=w/2+d*(253+i*50);
          c.fillStyle=['#e1ebff','#60ddff','#8484ff','#ff6495','#fcfeff'][i];
          c.beginPath();c.moveTo(x,17);c.lineTo(x+d*21,48);c.lineTo(x,79);c.lineTo(x-d*24,79);c.lineTo(x-d*3,48);c.lineTo(x-d*24,17);c.fill();
        }
      }
      c.restore();
    }
  });
}

function stands(scene,rand,flare,tick,goal){
  const stadium=new Layer(),fans=new Layer(),ads=new Layer(),trees=new Layer();
  const rear=new Layer(),back=new T.Group();scene.add(back);
  const endStand=new Layer(),endFans=new Layer(),endAds=new Layer(),endTrees=new Layer();
  const backFlares=[];
  const backFlare=(p,w,h,c)=>backFlares.push({p,w,h,c});
  function section(F,len,n,curve=false){
    const z=F(len*.5,0,0)[2],color=teamColor(z),edge=trim(z);
    const sponsor=curve?2:abs(z)>10&&abs(z)<20?(z>0?3:1):0;
    const near=z>30,base=near?endStand:stadium,perimeter=near?rear:stadium;
    const dir=F(len*.5,0,0)[0]>0?1:-1;
    let layer=perimeter;
    const tier=(a,b,y,r,Y,R,c,C=c)=>layer.quad(F(a,y,r),F(b,y,r),F(b,Y,R),F(a,Y,R),c,C);
    for(let k=0;k<n;k++){
      layer=perimeter;
      const a=len*k/n,b=len*(k+1)/n;
      tier(a,b,-1.38,0,.94,0,0x10194e,0x334372);
      tier(a,b,.19,-.014,.31,-.014,color);
      tier(a,b,.57,-.018,.83,-.018,edge);
      tier(a,b,.79,-.025,.85,-.025,pearl);
      tier(a,b,.94,0,1.04,.23,0xa0bad8);
      tier(a,b,1.04,.23,1.04,2.77,0x465581,0x1e2b51);
      tier(a,b,1.05,.48,1.05,.61,color);
      tier(a,b,1.05,1.63,1.05,1.72,0x37649c);
      perimeter.rod(F(a,.26,-.072),F(a,.87,-.072),.065,steel,4);
      layer=base;
      tier(a,b,.93,2.76,2.24,2.76,ink,steel);
      tier(a,b,2.24,2.72,2.32,2.72,edge);
      const positive=near?dir<0:dir>0;
      const A=positive?a:b,B=positive?b:a;
      (near?endAds:ads).uvQuad(F(A,1.09,2.73),F(B,1.09,2.73),F(B,2.17,2.73),F(A,2.17,2.73),positive?a/len:1-b/len,(3-sponsor)/4,(b-a)/len,.25);
      const steps=9;
      for(let j=0;j<steps;j++){
        const d=2.79+j*.89,y=2.24+j*.56;
        tier(a,b,y,d,y,d+.89,0x334179,0x141438);
        tier(a,b,y,d+.89,y+.56,d+.89,0x141935,0x2a305f);
      }
      tier(a,b,7.23,10.8,8.05,10.8,0x242b68);
      tier(a,b,8.05,10.78,8.21,10.78,color,edge);
      // Cantilever roof with a high crest over each seating block.
      const roof=u=>10.5+1.23*sin(u/len*PI);
      const R=(u,d,offset)=>F(u,roof(u)-.19*(d-3)+offset,d);
      base.quad(R(a,3,0),R(b,3,0),R(b,11.8,0),R(a,11.8,0),0x344c9e,0x131441);
      base.quad(R(a,3,-.67),R(b,3,-.67),R(b,3,0),R(a,3,0),0x121d55,steel);
      base.quad(R(a,2.98,-.28),R(b,2.98,-.28),R(b,2.98,0),R(a,2.98,0),color,edge);
      base.quad(R(a,2.96,-.08),R(b,2.96,-.08),R(b,2.96,.015),R(a,2.96,.015),pearl);
      base.rod(R(a,2.91,-.6),R(b,2.91,-.6),.065,edge,4);
      base.rod(R(a,3.05,-.36),R(a,11.4,-.14),.12,0x445fa6,4);
      base.rod(R(a,3.2,-.33),R(a,9.3,-1.11),.072,0x5168ac,4);
    }

    for(const u of [.22,len-.22]){
      base.rod(F(u,6.4,10.2),F(u,10.73,10.2),.19,steel);
      base.rod(F(u,10.72,10.2),F(u,10.6,3),.084,0x7d91ca);
    }
    for(let j=0;j<9;j++){
      const d=3.12+j*.89,y=2.26+j*.56,scale=curve?1+d/8:1;
      const count=floor((len-.73)*scale/.68);
      for(let i=0;i<count;i++){
        if(rand()<.084)continue;
        const u=.365+(i+.5)*(len-.73)/count,w=.41/scale,h=1.47+rand()*.32;
        const fan=floor(rand()*2)*8+(rand()<.11?floor(rand()*8):(z<0?4:0)+floor(rand()*4));
        (near?endFans:fans).uvQuad(F(u-w,y,d),F(u+w,y,d),F(u+w,y+h,d),F(u-w,y+h,d),fan/16,0,1/16,1,0x54548c,0xb6b8eb);
        const phase=rand()*TAU;
        (near?endFans:fans).motion.push(phase,0,phase,0,phase,1,phase,1);
      }
      tier(.03,.25,y+.015,d-.27,y+.015,d+.45,0x94bbef);
      tier(.03,.25,y-.15,d-.29,y+.015,d-.29,edge);
    }
    const p=F(len*.62,0,14.4);palm(near?endTrees:trees,...p,11.8+rand()*4.6,rand);
    (near?backFlare:flare)(F(len*.53,11.64,2.82),4,1.18,color);
  }
  for(const s of [-1,1]){
    for(let j=-30;j<30;j+=10)section((u,y,d)=>[s*(24+d),y,j+u],10,4);
    for(const end of [-1,1]){
      section((u,y,d)=>[s*(16+(8+d)*sin(u/8)),y,end*(30+(8+d)*cos(u/8))],4*PI,12,true);
      section((u,y,d)=>[s*(7.5+u),y,end*(38+d)],8.5,4);
    }
  }
  const fanMat=basic({map:fanSheet(rand),alphaTest:.39});
  fanMat.onBeforeCompile=shader=>{
    shader.uniforms.clock=tick;shader.uniforms.cheer=goal;
    shader.vertexShader='attribute vec2 motion; uniform float clock,cheer;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float phase=motion.x+clock*5.;
      transformed.y+=motion.y*(.09*sin(phase)+(.045+.55*cheer)*abs(sin(phase*1.6)));
      transformed.x+=motion.y*.075*sin(phase*.75);
    `);
  };
  fans.bake(scene,fanMat,'Crowd');
  const adMat=basic({map:adSheet()});
  ads.bake(scene,adMat,'Circuit boards');
  trees.bake(scene,basic(),'Palm grove');
  stadium.bake(scene,basic(),'Stands and canopies');
  endStand.bake(back,basic(),'South stand');
  endFans.bake(back,fanMat,'South crowd');
  endAds.bake(back,adMat,'South boards');
  endTrees.bake(back,basic(),'South palm grove');
  flareSheet(back,backFlares);
  const wall=rear.bake(scene,basic({transparent:true,depthWrite:false}),'South wall');
  return {wall,back};
}

function lights(scene,flare){
  const flood=new Layer(),beam=new Layer();
  for(const s of [-1,1])for(const z of [-38.5,-14,14]){
    const x=(z<-30?24.5:27)*s,y=15.5;
    const nx=z<-30?-.63*s:-.96*s,nz=z<-30?.78:.28;
    const P=(u,v,d)=>[x+nz*u+nx*d,y+v,z-nx*u+nz*d];
    for(const a of [-1,1]){
      flood.rod(P(a*1.72,-10,-4),P(a*1.35,0,0),.21,0x405491,5,.11);
      flood.rod(P(a*1.05,-6,-2.4),P(-a*1.26,-1,-.4),.088,0x5d70b4);
    }
    flood.quad(P(-2.87,-1.2,0),P(2.87,-1.2,0),P(2.87,1.2,0),P(-2.87,1.2,0),0x212e6f,0x7981d2);
    for(let i=-4;i<=4;i++)for(let j=-1;j<=1;j++){
      const u=i*.6,v=j*.67,w=.239;
      flood.quad(P(u-w,v-w,.045),P(u+w,v-w,.045),P(u+w,v+w,.045),P(u-w,v+w,.045),pearl,0xffffff);
    }
    flare(P(0,0,.26),9.2,4.8,0x7ebdff);flare(P(0,0,.26),12,1,0xc3eeff);
    for(const a of [-1,1]){
      const u=1.48*a;
      beam.quad(P(u-.91,-.97,.2),P(u+.91,-.97,.2),P(u*2+3.46,-10,12),P(u*2-3.46,-10,12),0x6ab2ff,0x000000);
    }
  }
  flood.bake(scene,basic(),'Light towers');
  beam.bake(scene,basic({fog:false,transparent:true,opacity:.115,blending:T.AdditiveBlending,depthWrite:false}),'Haze lighting');
}

const words={
  goal: t("GOAL!", "¡GOL!", "BUT !", "GOL!", "TOR!", "ГОЛ!", "进球！", "ゴール！", "골!", "هدف!"),
  target: t("TO ", "A ", "À ", "ATÉ ", "BIS ", "ДО ", "目标 ", "先取 ", "목표 ", "حتى "),
  overtime: t("OVERTIME", "PRÓRROGA", "PROLONG.", "PRORROGAÇÃO", "VERLÄNGERUNG", "ДОП. ВРЕМЯ", "加时", "延長", "연장전", "وقت إضافي")
};
function scoreboard(scene,flare,side=-1){
  const housing=new Layer(),w=19.4,h=4.68,y=10.12,z=-40.33;
  // Backstop cuts glare through the mesh. The setback leaves room for net flex.
  const curtain=side>0?0x163f80:0x641648;
  housing.quad([-8,-.4,-44.2],[8,-.4,-44.2],[8,7.79,-44.2],[-8,7.79,-44.2],curtain,0x0b1333);
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const u=s*(6.36-i*.78),v=s*.21,c=mul(trim(side),.19+.13*i);
    for(const dy of [-1,1]){
      const yr=3.12+dy*1.52;
      housing.quad([u,yr,-44.17],[u+v,yr,-44.17],[u-3*v,3.12,-44.17],[u-4*v,3.12,-44.17],c);
    }
  }
  housing.box(0,y,z-.41,w+.67,h+.64,.8,0x171b51,0x4c539b);
  for(const s of [-1,1]){
    housing.box(0,y+s*(h*.5+.17),z+.04,w+.5,.075,.09,0xb7d4ff);
    housing.box(s*(w*.5+.35),y,z,.16,h+.51,.15,s<0?cyan:rose);
    housing.rod([s*6,7.77,z-.6],[s*9.7,.1,z-.6],.42,steel);
    housing.rod([s*8.2,8.1,z-.6],[s*7,.1,z-.6],.17,0x6465ab);
    flare([s*(w*.5+.35),y,z+.15],1.6,4.2,s<0?cyan:rose);
  }
  housing.bake(scene,basic(),'Scoreboard');
  const texture=paint(1024,256,()=>{});
  const display=attach(scene,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,fog:false}),'LED screen');
  display.position.set(0,y,z+.046);
  const c=texture.image.getContext('2d');let last='';
  return m=>{
    const a=m.score[0],b=m.score[1],seconds=Math.ceil(max(0,m.remaining||0));
    const msg=m.phase==='point'?words.goal:m.open&&!m.premier?words.target+(m.goal||3):m.overtime?words.overtime:floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    const key=[a,b,msg].join('/');
    if(last===key)return;last=key;
    c.fillStyle='#06102b';c.fillRect(0,0,1024,256);c.textAlign='center';c.textBaseline='middle';
    for(const s of [-1,1]){
      c.fillStyle=s<0?'#0068d6':'#ef255e';
      c.beginPath();c.moveTo(512+s*245,0);c.lineTo(512+s*512,0);c.lineTo(512+s*512,256);c.lineTo(512+s*321,256);c.fill();
      c.fillStyle='#fff';c.font='italic 1000 193px Arial';c.fillText(s<0?a:b,512+s*395,142,190);
    }
    c.fillStyle='#8cdbff';c.font='italic 1000 40px Arial';c.fillText('SPLASH  RUSH',512,47);
    c.fillStyle='#fff';c.font='1000 135px Arial';c.fillText(msg,512,161,469);
    c.fillStyle='#04032e3d';for(let j=0;j<256;j+=5)c.fillRect(0,j,1024,1);
    texture.needsUpdate=true;
  };
}

// Fade only the sections of the near frame that cross a rider or ball.
// These five screen-space masks reuse the goal's existing draw call.
function goalSightlines(main){
  const masks=Array.from({length:5},()=>new T.Vector3(20,0,0));
  const strength={value:0},aspect={value:1};
  main.onBeforeCompile=shader=>{
    shader.uniforms.goalSubjects={value:masks};
    shader.uniforms.goalStrength=strength;
    shader.uniforms.goalAspect=aspect;
    shader.vertexShader='varying vec4 goalClip;\n'+shader.vertexShader.replace(
      '#include <project_vertex>','#include <project_vertex>\n goalClip=gl_Position;');
    shader.fragmentShader=`
      varying vec4 goalClip;
      uniform vec3 goalSubjects[5];
      uniform float goalStrength, goalAspect;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(goalStrength>0.){
        vec2 point=goalClip.xy/goalClip.w;
        float visibility=1.;
        for(int i=0;i<5;i++){
          vec3 subject=goalSubjects[i];
          float r=length((point-subject.xy)*vec2(goalAspect,1.));
          visibility=min(visibility,smoothstep(.57,1.,r/subject.z));
        }
        diffuseColor.a*=mix(1.,.04+.96*visibility,goalStrength);
      }
      #include <opaque_fragment>
    `);
  };
  return (m,camera,amount)=>{
    strength.value=amount;
    if(!amount)return;
    aspect.value=camera.aspect;
    for(let i=0;i<masks.length;i++){
      const obj=i?m.ps[i-1]:m.b,point=masks[i];
      if(!obj||obj.out>0){point.set(20,0,1);continue;}
      const water=swellY(obj.x,obj.z,m.time,m.wave,m.map);
      const y=i?obj.y+water+1.25:ballAltitude(obj.y,water);
      point.set(obj.x,y,obj.z).project(camera);
      point.z=i?(obj.titan>0?.25:.18):.135;
    }
  };
}

function makeGoal(scene,side,flare,netMap,tick,field=null){
  const width=field?.mouth??7.5,height=field?.bar??6.8,post=field?.post??.24;
  const z=(field?.z??38)*side,d=(field?5.4:3.5)*side,edge=trim(side),color=teamColor(side);
  const frame=new Layer(),net=new Layer();
  for(const s of [-1,1]){
    const x=width*s;
    frame.rod([x,-.66,z],[x,height,z],post,edge,10);
    frame.rod([x,-.3,z+d],[x,height,z+d],.13,color,7);
    frame.rod([x,height,z],[x,height,z+d],.13,color,7);
    frame.rod([x,.1,z],[x,.1,z+d],.14,edge,6);
    frame.rod([x-.135*s,.05,z-.16*side],[x-.135*s,height-.08,z-.16*side],.074,pearl,5);
    for(const y of [.42,.97,height-1.05,height-.57])frame.rod([x,y,z],[x,y+.135,z],post+.015,pearl,10);
    net.uvQuad([x,-.2,z],[x,-.2,z+d],[x,height,z+d],[x,height,z],0,0,1.8,3.55);
    if(side<0){
      flare([x,height,z+post+.13],3.64,3.54,edge);flare([x,.46*height,z+post+.12],1.65,7,edge);
    }
  }
  frame.rod([-width,height,z],[width,height,z],post,edge,10);
  frame.rod([-width,height,z+d],[width,height,z+d],.14,color,6);
  frame.rod([-width,height-.06,z-.213*side],[width,height-.06,z-.213*side],.052,0xffffed);
  frame.rod([-width,.1,z+d],[width,.1,z+d],.14,color,6);
  net.uvQuad([-width,height,z],[width,height,z],[width,height,z+d],[-width,height,z+d],0,0,7.5,1.8);
  const cols=32,rows=12;
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const p=(u,v)=>[2*width*u/cols-width,(height+.2)*v/rows-.2,z+d];
    net.uvQuad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),i*7.5/cols,j*3.55/rows,7.5/cols,3.55/rows);
  }
  const main=basic({transparent:side>0||!!field,depthWrite:side<0&&!field});
  const sightlines=field?goalSightlines(main):null;
  const posts=frame.bake(scene,main,'Goal');
  const amplitude={value:0},hit=new T.Vector2();
  const mat=basic({map:netMap,color:edge,transparent:true,depthWrite:false,opacity:.71});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gateSize={value:new T.Vector2(width,height)};shader.uniforms.force=amplitude;shader.uniforms.hitAt={value:hit};shader.uniforms.clock=tick;
    shader.vertexShader='uniform float force,clock;uniform vec2 hitAt,gateSize;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float r=distance(position.xy,hitAt);
      float b=max(0.,1.-pow(abs(position.x)/gateSize.x,4.))*max(0.,1.-pow(abs(position.y-.5*gateSize.y+.1)/(.5*gateSize.y+.1),4.));
      transformed.z+=sign(position.z)*b*force*(.6+.64*sin(clock*19.-r*2.7))*exp(-r*.15);
    `);
  };
  const fabric=net.bake(scene,mat,'Goal net');
  const visibility=netVisibility([posts,fabric]);
  return (m,camera,reduce)=>{
    const line=field?m.pitch?.z??field.z:38;
    const goal=m.phase==='point'&&m.winner===(side<0?0:1);
    const impact=goal&&m.b?T.MathUtils.smoothstep(abs(m.b.z),line-1.15,line+.52):0;
    amplitude.value=reduce?0:impact*(m.timer>2?max(.15,m.timer-1.91)*2.65:1.55);
    if(goal&&m.b)hit.set(m.b.x,m.b.y);
    const view=side>0&&field&&m.balance?camera.userData.homeGoal||0:0;
    const crossing=camera.userData.helm?T.MathUtils.smoothstep(side*camera.position.z,line-1,line+2):0;
    // Leave the defending goal in view without screening the player or
    // the ball. The near net stays faint when viewed from behind.
    if(sightlines)sightlines(m,camera,max(view,crossing));
    const overhead=view?T.MathUtils.smoothstep(camera.position.y,22,29):Number(camera.position.y>24);
    const fade=side<0?1:1-(1-overhead)*T.MathUtils.smoothstep(camera.position.z,line-2,line+5);
    main.opacity=T.MathUtils.lerp(.115+.885*fade,.57,view)*(1-.88*crossing);
    mat.opacity=T.MathUtils.lerp((.71+.21*impact)*fade,.068,view)*(1-.95*crossing);
    visibility(m,camera);
  };
}

export function createBay(scene){
  let seed=498250;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const flares=[],flare=(p,w,h,c)=>flares.push({p,w,h,c});
  const tick={value:0},goal={value:0};
  const sky=makeSky(scene),wheel=cityscape(scene,rand,flare);
  marina(scene,rand);
  const rear=stands(scene,rand,flare,tick,goal);
  lights(scene,flare);
  const panel=new T.Group();scene.add(panel);
  const display=scoreboard(panel,flare);
  const twin=new T.Group();twin.rotation.y=PI;rear.back.add(twin);
  const backDisplay=scoreboard(twin,()=>{},1);
  const netMap=paint(256,256,(c,w,h)=>{
    c.fillStyle='rgba(12,19,57,.58)';c.fillRect(0,0,w,h);
    c.strokeStyle='#fff';c.lineWidth=3.3;
    for(let j=-1;j<6;j++)for(let i=-1;i<5;i++){
      const x=64*i+(j%2)*32,y=64*j;
      c.beginPath();c.moveTo(x,y-42.66);c.lineTo(x+32,y-21.33);c.lineTo(x+32,y+21.33);c.lineTo(x,y+42.66);c.stroke();
    }
  });
  netMap.wrapS=netMap.wrapT=T.RepeatWrapping;
  const nets=[-1,1].map(s=>makeGoal(scene,s,flare,netMap,tick));
  flareSheet(scene,flares);
  return (m,dt,camera,reduce)=>{
    sky.position.copy(camera.position);
    tick.value=reduce?0:m.time;
    goal.value=m.phase==='point'&&!reduce?min(1,m.timer*1.7):0;
    wheel.rotation.z=tick.value*.053;
    const behind=camera.position.z>30&&camera.position.y<22;
    rear.back.visible=!behind;
    rear.wall.material.opacity=1-.77*T.MathUtils.smoothstep(camera.position.z,36,46);
    // The away scoreboard includes an opaque curtain behind the net.
    panel.visible=!camera.userData.ballCam||camera.position.z> -38;
    if(panel.visible)display(m);
    if(rear.back.visible)backDisplay(m);
    for(const net of nets)net(m,camera,reduce);
  };
}

// A continuous harbour deck and docks keep the frame grounded during the
// overhead two-player view and the reverse angle of a goal replay.
function marina(scene,rand){
  const g=new Layer(),sea=new Layer();
  const surface=paint(512,512,c=>{
    c.fillStyle='#080e27';c.fillRect(0,0,512,512);
    for(let i=0;i<2900;i++){
      const x=rand()*512,y=rand()*512;
      c.fillStyle=['#121e42','#0a1a39','#11325a','#10254a','#18355b'][i%5];
      c.fillRect(x,y,rand()*25,rand()*2.2);
    }
  });
  surface.wrapS=surface.wrapT=T.RepeatWrapping;
  sea.uvQuad([-260,-2.8,-260],[260,-2.8,-260],[260,-2.8,260],[-260,-2.8,260],0,0,14,14);
  sea.bake(scene,basic({map:surface,fog:false}),'Harbor');
  g.box(0,-1.92,0,80,2.1,109,0x0c1230,0x192151);
  for(const s of [-1,1]){
    for(const z of [-1,1]){
      g.box(0,-.55,z*41.76,15.2,.92,.35,0x202c59,teamColor(z));
      g.box(s*7.61,-.65,z*39.76,.22,1.3,3.55,0x303d7f,trim(z));
      g.box(s*12,-.32,z*47.75,24,.98,9.3,0x131833,0x1b2558);
      g.box(s*11,-.26,z*52.5,23,.32,.13,trim(z));
      g.box(s*20,-.61,z*53.66,39,.33,.32,0x324d8c,0x385bdc);
    }
    g.box(s*37,-.76,0,5,.3,106,0x0e192c,0x2d3874);
    g.box(s*39.7,-.5,0,.24,.14,108,0x375bbf,0x68a6fc);
    for(let i=-6;i<=6;i++){
      g.box(s*37,-.49,i*8,3.94,.035,.096,0x435493);
      g.box(s*38.9,-.35,i*8,.42,.4,.42,0x2c6292,0xcefeff);
    }
    for(const d of [-1,1]){
      const z=24*d;
      g.box(s*56,-.92,z,32,1,2.4,0x192749,0x41466c);
      g.box(s*56,-.37,z-.99,32,.095,.095,0x418dab);
      g.box(s*56,-.37,z+.99,32,.095,.095,0x418dab);
      for(let j=0;j<4;j++){
        const x=s*(47+6*j);
        g.box(x,-1.46,z-6,1.13,1.53,10.8,0x19204a,0x35497b);
        g.box(x,-.56,z-11,.33,.32,.34,0x9de4ff);
        if(rand()<.21)continue;
        const h=x+s*3;
        g.box(h,-1.96,z-5.7,3.23,1.6,6.42,0x283464,0x89b5d8);
        g.box(h,-.93,z-5.6,2.75,.85,3.28,0x13346f,0x687ea6);
        g.box(h,-.46,z-5.59,2.36,.18,2.85,0x99aada);
        g.quad([h-1.6,-1.15,z-8.91],[h+1.6,-1.15,z-8.91],[h+.1,-1.15,z-11.42],[h-.1,-1.15,z-11.42],0x8db0df);
      }
    }
  }
  g.bake(scene,basic(),'Promenade');
}

// The offshore venues share these geometry batches and spectator atlases.
export {Layer,basic,mul,paint,flareSheet,fanSheet,makeGoal,scoreboard};
