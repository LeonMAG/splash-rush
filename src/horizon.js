import {makeSkyProbe} from './sky-probe.js';
import * as T from 'three';
import {Layer,basic,mul,paint,flareSheet} from './bay.js';
import {mapIndex} from './seascape.js';
const {sin,cos,PI,abs,floor,max,min}=Math;
const TAU=2*PI;
const color=hex=>new T.Color(hex);
const terrain=[
  // horizon, zenith, ocean and shallows, sun colour & position
  [0xd4faff,0x0866cf,0x00417e,0x0ae7c3,0xffe6af,[-.39,.27,-1],0x246e65,0x329d70],
  [0xffbc8b,0x522da3,0x062265,0x07c1c6,0xffae51,[.37,.124,-1],0x2d5063,0x5eaa6a],
  [0x6641ae,0x080934,0x061346,0x127dad,0x9fe0ff,[-.29,.165,-1],0x231845,0x363882]
];
export function seaLighting(scene,map){
  const i=mapIndex(map),[h,sky,deep,shallow,sun,dir]=terrain[i];
  const uniforms={
    venue:{value:i},mode:{value:1},haze:{value:color(h)},skyHigh:{value:color(sky)},deeps:{value:color(deep)},
    shallows:{value:color(shallow)},sunlight:{value:color(sun)},sun:{value:new T.Vector3(...dir).normalize()},
    flash:{value:0},clock:{value:0}
  };
  scene.background=color(h);
  scene.fog=new T.Fog(h,74,260);
  // Light is evaluated in linear space. A warm key on the horizon, cool
  // overhead fill and an opposing rim keep the contour visible in shadow.
  const probe=makeSkyProbe(uniforms);
  scene.environment=probe;
  scene.environmentIntensity=[.57,.71,.78][i];
  uniforms.radiance={value:probe};
  const ambient=[1.29,1.31,1.17][i];
  const hemisphere=new T.HemisphereLight([0xe5faff,0xffe9f1,0xc0d4ff][i],[0x46c6dc,0x36a5c4,0x116bb3][i],ambient);
  scene.add(hemisphere);
  for(const [hex,power,x,y,z] of [
    [[0xffedcd,0xffb875,0xa1deff][i],[2.65,3.55,3.15][i],dir[0],.48,-1],
    [[0xfffaff,0xffdfdd,0xd4eaff][i],[1.81,1.56,1.56][i],-.56,1.1,.86],
    [[0x53cbff,0x65e5ff,0xb649ff][i],[.85,1.24,2.1][i],i===1?-1:1,.26,-.46]
  ]){
    const l=new T.DirectionalLight(hex,power);l.position.set(x,y,z);scene.add(l);
  }
  const skyDome=new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,vertexShader:`
      varying vec3 ray;
      void main(){ray=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`
      varying vec3 ray;
      uniform float venue,clock,flash;
      uniform vec3 haze,skyHigh,sun,sunlight;
      float hash21(vec2 a){vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
      // Full spins expose the longitude seam. Wrap both lattice corners
      // at an integer number of noise cells per revolution in every octave.
      float clouds(vec2 uv,float cells,float stretch){
        vec2 p=uv*vec2(cells,stretch),i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        i.x=mod(i.x,cells);
        vec2 next=vec2(mod(i.x+1.,cells),i.y);
        return mix(mix(hash21(i),hash21(next),f.x),
                   mix(hash21(i+vec2(0,1)),hash21(next+vec2(0,1)),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);
        vec3 col=mix(haze,skyHigh,1.-exp(-h*(venue>1.5?11.:6.2)));
        float md=distance(d,sun);
        vec2 p=vec2(atan(d.x,-d.z),d.y);
        vec2 cloud=p*vec2(.159154943,17.)+vec2((.014*clock+2.)/22.,3.);
        float density=clouds(cloud,22.,1.)*.54+clouds(cloud,59.,2.7)*.28+clouds(cloud,114.,5.2)*.13+clouds(cloud,286.,13.)*.05;
        // The high stratum drifts more slowly than the sharp, low shelf.
        float veil=clouds(cloud+vec2(-.021*clock/38.,1.94/2.22),38.,2.22);
        float low=clouds(cloud+vec2(.036/22.,-.104),22.,1.);
        float coverage=smoothstep(.45,.71,density+.14*max(.0,.13-h)+.066*(veil-.46));
        float litEdge=max(0.,low-density)*smoothstep(.31,.62,density);
        float fringe=(1.-smoothstep(.105,.74,md))*coverage;
        float veilShadow=smoothstep(.44,.77,veil)*(1.-coverage);
        if(venue<.5){
          col=mix(col,mix(vec3(.41,.69,.92),vec3(1.,.992,.959),smoothstep(.37,.75,veil+litEdge)),coverage*smoothstep(.041,.135,h));
          col+=vec3(.19,.178,.14)*veilShadow+.37*litEdge;
          col=mix(col,vec3(.008,.165,.79),smoothstep(.26,.65,h)*.61);
        }else if(venue<1.5){
          col+=vec3(.37,.043,.115)*exp(-abs(h-.13)*12.);
          col=mix(col,mix(vec3(.79,.123,.331),vec3(.19,.035,.28),smoothstep(.08,.27,h)),coverage*.81);
          col+=vec3(.74,.244,.056)*exp(-abs(density-.57)*38.)*(1.-smoothstep(.16,.33,h));
          col+=vec3(.37,.087,.07)*veilShadow+vec3(1.,.56,.14)*litEdge*(.5+1.6*fringe);
        }else{
          col=mix(col,vec3(.025,.011,.11),coverage*.93);
          col+=vec3(.085,.045,.23)*exp(-abs(density-.53)*19.)*(1.-smoothstep(.11,.34,h));
          vec2 star=p*135.;float shine=hash21(floor(star));
          col+=smoothstep(.093,.31,h)*step(.976,shine)*(1.-smoothstep(.01,.22,length(fract(star)-.5)))*vec3(.53,.71,1.);
          col+=vec3(.33,.51,1.)*flash*(.31+.69*coverage);
          col+=vec3(.11,.094,.36)*litEdge+vec3(.052,.028,.14)*veilShadow;
          col+=vec3(.10,.51,.85)*exp(-abs(h-.135-.031*sin(p.x*7.+.06*clock))*27.)*veilShadow;
        }
        col+=sunlight*exp(-md*8.)*(venue>1.5?.69:1.1);
        col+=sunlight*(.21+.29*veil)*exp(-md*4.5)*(1.-.84*coverage);
        float layer=exp(-abs(d.y-sun.y)*98.);
        col+=sunlight*layer*.24*exp(-md*2.35);
        float radius=venue<.5?.036:venue<1.5?.075:.046;
        vec3 disc=mix(sunlight,vec3(1.),clamp(.24+(d.y-sun.y)/radius*.45+.36,0.,1.));
        col=mix(col,disc,1.-smoothstep(radius-.001,radius,md));
        col+=sunlight*(.15*exp(-abs(md-radius*1.1)*195.)+.09*exp(-abs(md-radius*1.47)*176.));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  skyDome.renderOrder=-100;skyDome.frustumCulled=false;skyDome.name='Cloud dome';scene.add(skyDome);
  return {uniforms,update(m,camera,reduce){
    const clock=reduce?0:m.time;
    uniforms.clock.value=clock;skyDome.position.copy(camera.position);
    const j=(clock+4.4)%16.7;
    const flash=i===2&&!reduce?.47*Math.exp(-((j-.53)**2)/.011)+.32*Math.exp(-((j-.91)**2)/.019):0;
    uniforms.flash.value=flash;
    hemisphere.intensity=ambient+flash*1.68;
    const scale=m.mode===1?m.halfZ/52:1,altitude=camera.position.y;
    scene.fog.near=Math.hypot(69*scale,altitude);
    scene.fog.far=Math.hypot((i===2?232:245)*scale,altitude);
  }};
}

function ridge(g,rand,venue){
  // Concentric, irregular ridgelines with per-facet light and snow caps.
  const storm=venue===2,lake=venue===0;
  const [low,mid,high,snow]=lake?[0x155477,0x287a91,0x52699c,0xf2fbff]:
    storm?[0x161537,0x22234e,0x483f84,0x775da5]:[0x673c82,0x95478b,0xcd6991,0xffb886];
  const segments=112;
  for(let layer=0;layer<2;layer++){
    const ring=[];
    for(let i=0;i<segments;i++){
      const a=i/segments*TAU;
      const flanks=.5+.5*abs(sin(a*3+1.6));
      const height=(.65+.35*cos(9*a+layer+1.2)+.18*sin(a*22-.59)+.22*rand())*flanks;
      const gap=lake?1-.59*Math.exp(-((a-.08)**2)/.022):storm?min(1.0,abs(sin(a))*2.45):max(.1,min(1,abs(sin(a-.37))*2.8));
      const top=(lake?(layer?18:35):storm?(layer?9:13):layer?9:15)*height*gap+.63;
      const distance=layer?101+rand()*12:148+rand()*16;
      const heights=[-5,top*.3,top*(.52+.17*rand()),top*(.73+.18*rand()),top];
      const levels=[];
      for(let j=0;j<heights.length;j++){
        const angle=a+.014*(rand()-.5)+.008*sin(j+i*.2),r=distance+(j-2)*5+3*rand();
        levels.push([r*sin(angle),heights[j],-r*cos(angle)]);
      }
      ring.push(levels);
    }
    for(let i=0;i<segments;i++){
      const a=ring[i],b=ring[(i+1)%segments];
      for(let j=0;j<4;j++){
        const c=j===0?low:j===1?mid:j===2?high:lake&&layer===0&&max(a[4][1],b[4][1])>19?snow:high;
        const tint=(.7+.3*sin(7*i+.5)+.15*rand())*(layer?.77:1);
        g.quad(a[j],b[j],b[j+1],b[j+1],mul(c,tint*.78),mul(c,tint));
        g.quad(a[j],b[j+1],a[j+1],a[j+1],mul(c,tint*1.12),mul(c,tint*1.22));
      }
    }
  }
}

function tree(g,x,y,z,h,rand){
  const shade=.69+.43*rand(),r=h*(.166+.088*rand());
  g.rod([x,y,z],[x,y+h*.38,z],h*.041,0x483a42,3);
  for(let i=0;i<3;i++){
    const tint=mul([0x104e4e,0x186c5b,0x259e6c][i],shade);
    g.rod([x,y+h*(.12+i*.209),z],[x,y+h*(.6+i*.20),z],r*(1-.18*i),tint,5,.008);
  }
}
function palm(g,x,y,z,h,rand){
  const a=rand()*TAU,d=.2*h*Math.cos(a);
  let p=[x,y,z];
  for(let i=1;i<=5;i++){
    const f=i/5,q=[x+d*f*(2-f),y+h*f,z+.11*h*Math.sin(a)*f];
    g.rod(p,q,.32-.17*f,i%2?0x71384b:0x854751,5,.245-.12*f);p=q;
  }
  for(let j=0;j<10;j++){
    const a=2.4*j,r=h*(.29+.12*rand()),lift=h*(.51-.086*(j%3)),drop=lift*(.72+rand()*.65);
    const v=(f,o)=>[p[0]+cos(a)*r*f-sin(a)*o,p[1]+lift*f-drop*f*f-.44*abs(o),p[2]+sin(a)*r*f+cos(a)*o];
    const c=[0x107950,0x29544b,0x206843,0x46a141][j%4];
    for(let k=0;k<4;k++)for(const s of [-1,1]){
      const f=k/4,b=(k+1)/4,r=t=>.57*sin(PI*t)**.66;
      g.quad(v(f,0),v(b,0),v(b-.021,s*r(b)),v(f,s*r(f)),s>0?c:mul(c,.56));
    }
  }
}
function hotel(g,x,y,z,w,h,rand){
  g.box(x,y+h/2-1,z,w,h+2,7.6,0x704278,0xffffff);
  for(const s of [-1,1]){
    g.box(x+s*w*.49,y+h*.51,z+3.68,.37,h*1.03,1.2,0xfcc59b);
    g.box(x+s*w*.49,y+h*.52,z+4.3,.092,h, .11,0xfffbc3);
  }
  const floorH=1.54;
  for(let j=0;j*floorH<h;j++){
    const a=y+j*floorH-.14;
    g.box(x,a,z,w+.66,.28,8.35,0xf8a592,0xfff8cc);
    g.box(x,a+.35,z+4.095,w-.11,.28,.11,0x41306e,0xffd0b1);
    for(let k=0;k<6;k++){
      const u=x-w/2+w/6*(k+.5);
      g.box(u,a+.74,z+3.83,w*.135,1.1,.08,rand()>.72?0xffe6a3:0x44326e);
    }
  }
  g.box(x,y+h-.12,z,w+.75,.6,8.4,0xff8588,0xffcf82);
  g.box(x-w*.25,y+h+.65,z,w*.27,1.3,5.6,0x99638a,0xffecc9);
  g.box(x,y+h+.37,z,w*.98,.12,7.5,0xffeaa3);
}
function cabin(g,x,y,z,h,rand){
  const roof=rand()<.5?0xc84331:0x673348;
  g.box(x,y+h*.34,z,h*1.45,h*.68,h,0x8c5141,0x562643);
  for(const s of [-1,1]){
    g.quad([x,y+h*1.36,z+h*.66],[x,y+h*1.36,z-h*.66],[x+s*h*.93,y+h*.57,z-h*.66],[x+s*h*.93,y+h*.57,z+h*.66],roof,mul(roof,.69));
    g.box(x+s*h*.37,y+h*.39,z+.51*h,.29*h,.27*h,.026,0xffdb94);
  }
  for(const s of [-1,1])g.quad([x-h*.72,y+.67*h,z+s*.5*h],[x+h*.72,y+.67*h,z+s*.5*h],[x,y+1.34*h,z+s*.5*h],[x,y+1.34*h,z+s*.5*h],0x945447,0xc28361);
  g.box(x-.4*h,y+h,z-.21*h,.16*h,.77*h,.16*h,0x60435a);
  g.box(x,y+.28*h,z+.513*h,.22*h,.56*h,.039,0x4f302d);
  g.box(x,y+.18,z+.68*h,1.56*h,.29,h*.31,0xc17b4c);
  for(const sign of [-1,1]){
    g.box(x+sign*h*.66,y+.31*h,z+.77*h,.11,h*.61,.11,0xd78f66);
    g.box(x+sign*h*.37,y+.45*h,z+.534*h,.43*h,.11,.08,0xffe6ac);
  }
}

function cabana(g,x,y,z,h,index){
  const c=[0xff3048,0x0d81ff,0xff8024,0x0da495][index%4];
  g.rod([x,y-1.6,z],[x,y+h,z],.086,0x54254a,5);
  for(let i=0;i<12;i++){
    const a=TAU*i/12,b=TAU*(i+1)/12;
    const P=(u,r,v)=>[x+h*r*cos(u),y+h*v,z+h*r*sin(u)];
    const color=i%2?c:0xfff1d0;
    g.quad(P(a,.79,.7),P(b,.79,.7),P(b,.21,.97),P(a,.21,.97),color,mul(color,.86));
    g.quad(P(a,.21,.97),P(b,.21,.97),[x,y+h,z],[x,y+h,z],color);
    g.quad(P(a,.79,.7),P(b,.79,.7),P(b,.79,.59),P(a,.79,.59),mul(color,.74));
  }
  for(const s of [-1,1]){
    g.box(x+s*.74,y+.21,z+.35,.76,.14,2.1,0x774552,0xffeae0);
    g.box(x+s*.74,y+.31,z-.11,.63,.1,1.15,c);
  }
}
function marina(g,x,z,fx,night){
  const sea=night?0x24386c:0xb06342;
  g.box(x,.86,z,23,.46,2.75,sea,0xffc089);
  for(let j=0;j<=8;j++){
    const a=x-11.2+j*2.8;
    g.rod([a,-1.7,z+1.23],[a,1.76,z+1.23],.13,0x573847,6);
    g.rod([a,1.23,z+1.23],[a,1.61,z+1.23],.15,0xfcf1da,6);
    if(j%2===0){
      g.rod([a,1.63,z+1.23],[a,3.86,z+1.23],.054,0x394977,5);
      g.rod([a,3.85,z+1.23],[a,4.23,z+1.23],.24,night?0x53fcff:0xfff9b9,8,.31);
      g.rod([a,4.23,z+1.23],[a,4.49,z+1.23],.35,0x243867,7,.01);
      fx([a,4.07,z+1.42],1.7,1.7,night?0x74dcff:0xffbf5d);
    }
    if(j<8)g.box(a+1.4,1.49,z+1.21,2.8,.063,.071,0xfbe9d8);
  }
}
function island(g,rand,x,z,r,w,h,venue){
  const storm=venue===2;
  const colors=storm?[0x1d1b49,0x272556,0x423268,0x2b275b]:venue===1?[0xff9673,0xffc478,0xbb8354,0x6bb73e]:[0x568787,0x92c4ab,0x4a9d60,0x67bc56];
  const points=[];
  for(let j=0;j<26;j++){
    const a=TAU*j/26,b=.85+.24*rand();
    points.push([[1.1,-.28],[1,.02],[.84,.32],[.55,.93],[0,1]].map(([f,v])=>[x+b*r*cos(a)*f,h*v-1.6*(v<0),z+b*w*sin(a)*f]));
  }
  for(let i=0;i<26;i++){
    const a=points[i],b=points[(i+1)%26];
    for(let j=0;j<4;j++)g.quad(a[j],b[j],b[j+1],a[j+1],mul(colors[j],.82+.14*sin(i*.94)),colors[j]);
  }
}
function balloon(scene,x,y,z,w){
  const g=new Layer(),grp=new T.Group();scene.add(grp);grp.position.set(x,y,z);
  for(let i=0;i<20;i++){
    const c=[0xff303e,0xff8d1c,0xffdc4f,0xfef5d0,0x1e82cc][floor(i/2)%5],a=i*TAU/20,b=(i+1)*TAU/20;
    const p=(a,f,r=1)=>[w*r*cos(a)*sin(f),w*(.57+1.25*cos(f)),w*r*sin(a)*sin(f)];
    for(let j=0;j<12;j++){
      const f=2.94*j/12,q=2.94*(j+1)/12;
      g.quad(p(a,f),p(b,f),p(b,q),p(a,q),mul(c,.83+.14*cos(a)),mul(c,.53+.26*sin(a)+.21*cos(f)));
    }
    if(i%5===0)g.rod(p(a,2.94),[.16*w*cos(a),-1.07*w,.16*w*sin(a)],.04,0x6b5034,3);
  }
  g.box(0,-1.15*w,0,w*.35,w*.26,w*.35,0x774131);
  g.bake(grp,basic(),'Hot air balloon');
  return t=>{grp.position.y=y+.94*sin(t*.58);grp.rotation.y=t*.087;grp.position.x=x+4*sin(t*.095);};
}
function sail(g,x,z,h,index,night){
  const c=[0xff4653,0xffab16,0x4ac3ff,0xff3872,0xfffaeb][index%5];
  g.box(x,.31,z,h*.56,.73,1.84,0x263967,0xfff1de);
  g.rod([x,0,z],[x,h,z],.086,0x524061,4);
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const point=(u,v)=>[x+s*h*(.036+.22*u)*(1-.91*v),h*(.145+.83*v),z+.34*sin(u*PI)*sin(v*PI)];
    const f=i/3,b=(i+1)/3;
    g.quad(point(0,f),point(1,f),point(1,b),point(0,b),s>0?c:i===1?c:night?0x908ed7:0xfff9ea);
  }
}
function beacon(scene,g,fx,rand){
  const x=38,z=-78;
  island(g,rand,x,z,19,14,4.2,2);
  for(let i=0;i<8;i++){
    const a=4+i*2.35,b=a+2.35;
    g.rod([x,a,z],[x,b,z],3.7-i*.23,i%2?0xef265f:0xf2f9ff,12,3.47-i*.23);
  }
  g.rod([x,22.7,z],[x,23.5,z],3.3,0x151f48,12);
  g.rod([x,23.5,z],[x,26.9,z],2.08,0xfffcab,12);
  g.rod([x,26.9,z],[x,29.3,z],3.34,0xd53568,12,.1);
  g.rod([x,28,z],[x,30.5,z],.086,0xdceafb);
  for(let i=0;i<10;i++){
    const a=TAU*i/10,u=x+2.12*sin(a),v=z+2.12*cos(a);
    g.rod([u,23.45,v],[u,27,v],.082,0x31304c,4);
  }
  fx([x,25,z+.15],11,8,0xffebb2);
  const grp=new T.Group();scene.add(grp);grp.position.set(x,25,z);
  const beam=new Layer();
  for(let j=0;j<12;j++){
    const p=(u,f)=>[sin(u)*(.58+f*10),cos(u)*(.58+f*10)-f*12,f*92];
    const a=TAU*j/12,b=TAU*(j+1)/12;
    beam.quad(p(a,0),p(b,0),p(b,1),p(a,1),0xfffdb3,0x000008);
  }
  beam.bake(grp,basic({transparent:true,opacity:.122,depthWrite:false,blending:T.AdditiveBlending,fog:false}),'Lighthouse beam');
  const lightning=new Layer();
  for(const s of [-1,1]){
    let a=[s*(29+rand()*25),0,-118];
    for(let i=0;i<15;i++){
      const b=[a[0]+s*(rand()-.42)*8,a[1]+3.6,a[2]];
      lightning.rod(a,b,.12,0xeaf9ff,4,.065);a=b;
    }
  }
  const bolts=lightning.bake(scene,basic({transparent:true,depthWrite:false}),'Lightning');
  return (t,f)=>{grp.rotation.y=t*.66;bolts.visible=f>.04;bolts.material.opacity=min(1,f*2.4);};
}
export function landscape(scene,map,rand,fx,uniforms){
  const id=mapIndex(map),g=new Layer(),anims=[];
  ridge(g,rand,id);
  if(id===0){
    anims.push(balloon(scene,-33,14,-83,5.25),balloon(scene,59,15,-97,3.4));
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const x=s*(i===0?32:i===1?71:32),z=i===0?-79:i===1?0:84;
      island(g,rand,x,z,i===1?14:32,i===1?76:19,5.2,id);
      for(let j=0;j<38;j++){
        const a=j*2.4,r=Math.sqrt(rand())*.82;
        const u=x+(i===1?14:32)*cos(a)*r,v=z+(i===1?76:19)*sin(a)*r;
        tree(g,u,3.7-3*r,v,2.4+rand()*6.8,rand);
      }
      if(i!==1)for(let j=0;j<3;j++)cabin(g,x-10+j*10,3.35,z+10,4.18+rand(),rand);
    }
    for(let j=0;j<78;j++){
      const a=j*2.4,r=104+rand()*9;
      const x=sin(a)*r,z=cos(a)*r;
      island(g,rand,x,z,5.2,6.1,1.66,id);
      tree(g,x,1.25,z,5+rand()*7.8,rand);
    }
  }else if(id===1){
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const x=i===0?s*51:s*73,z=i===0?-85:i===1?-12:68;
      island(g,rand,x,z,i===0?39:19,i===1?58:21,3.55,id);
      for(let j=0;j<10;j++){
        const a=j*2.4,r=.52+.31*rand();
        const u=x+(i===0?39:19)*cos(a)*r,v=z+(i===1?58:21)*sin(a)*r;
        palm(g,u,.85,v,6.8+rand()*8.9,rand);
      }
      if(i===0){
        hotel(g,x,2,z-5,17,s<0?16:9,rand);
        hotel(g,x+14*s,2,z-9,11,s<0?24:12,rand);
        hotel(g,x-14*s,2,z-4,10,s<0?10:6,rand);
      }
    }
  }else{
    anims.push(beacon(scene,g,fx,rand));
    for(let j=0;j<16;j++){
      const a=j*TAU/16,x=94*sin(a),z=94*cos(a);
      island(g,rand,x,z,11+rand()*8,8+rand()*5,3+rand()*7,id);
      for(let i=0;i<3;i++){
        const h=(5+rand()*13)*(x>25&&x<50&&z<-68?.31:1),u=x+i*5-5,v=z+4*rand(),dx=(rand()-.5)*8,dz=(rand()-.5)*7;
        const tint=[0x302353,0x372b5f,0x211c42][i];
        g.rod([u,-1,v],[u+dx,h*.68,v+dz],6.1,tint,7,3.8);
        g.rod([u+dx,h*.68,v+dz],[u+dx*1.41,h,v+dz*.7],3.8,tint,7,1.01);
        g.rod([u+dx*1.41,h,v+dz*.7],[u+dx*1.43,h+.3,v+dz*.7],1.01,0x705ca5,7,.01);
      }
    }
  }
  for(const s of [-1,1]){
    if(id===1){
      for(let j=0;j<9;j++){
        const x=s*(31+j*4.86),z=-70.9-.94*sin(j+.2)-.026*(j-4)**2;
        cabana(g,x,1.52,z,2.17+.42*cos(j),j+(s<0?2:0));
      }
      marina(g,s*30,-65.7,fx,false);
    }else if(id===0)marina(g,s*32,-63.9,fx,false);
    else marina(g,s*44,-70.2,fx,true);
  }
  for(const s of [-1,1])for(let j=0;j<6;j++){
    sail(g,s*(j<2?14+12*j:46+rand()*7),j<2?-63-j*1.6:-42+(j-2)*27+rand()*6,4.6+rand()*4.25,j,id===2);
  }
  tintShore(g.bake(scene,basic(),'Islands, coast and mountains'),uniforms);
  return ()=>{for(const fn of anims)fn(uniforms.clock.value,uniforms.flash.value);};
}


// One lighting bake per static island mesh. Its quads have unique vertices,
// so each façade, palm leaf and mountain facet can retain a separate normal.
// Winding varies between procedural generators. Pick the face looking in.
function tintShore(mesh,u){
  const pos=mesh.geometry.attributes.position,color=mesh.geometry.attributes.color;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();
  const day=u.venue.value===0,night=u.venue.value===2;
  for(let i=0;i<pos.count;i+=4){
    a.fromBufferAttribute(pos,i);b.fromBufferAttribute(pos,i+1);c.fromBufferAttribute(pos,i+2);
    n.crossVectors(b.sub(a),c.sub(a)).normalize();
    if(Math.abs(n.y)>.75?n.y<0:n.x*a.x+n.z*a.z>0)n.negate();
    const direct=Math.max(0,n.dot(u.sun.value)),sky=Math.max(0,n.y);
    const ambient=night?.73:day?.82:.81;
    const red=ambient+direct*(day?.25:night?.14:.74)+sky*.18;
    const green=ambient+direct*(day?.35:.31)+sky*.27;
    const blue=ambient+.15+direct*(night?.82:.15)+sky*.22;
    for(let j=i;j<i+4;j++){
      const ao=.62+.38*T.MathUtils.smoothstep(pos.getY(j),-.02,2.2);
      color.setXYZ(j,color.getX(j)*red*ao,color.getY(j)*green*ao,color.getZ(j)*blue*ao);
    }
  }
}
