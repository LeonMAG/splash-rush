import {OPEN,LONG} from './pitch.js';
import {netVisibility} from './net-visibility.js';
import * as T from 'three';
import {Layer,basic,paint,flareSheet,fanSheet,makeGoal,scoreboard} from './bay.js';
import {makeSea,openWaterY,mapIndex} from './seascape.js';
import {landscape,seaLighting} from './horizon.js';
export {openWaterY};
const {sin,cos,PI,abs,max,min,hypot,floor}=Math;
const TAU=2*PI,lemon=0xeaff24,ink=0x091539;
const team=z=>z>0?0x127bff:0xff2e55;
const trim=z=>z>0?0x37edff:0xff8a45;

// Two floating spectator pontoons on each side. The gaps leave the shore
// accessible to the eye, and the water extends uninterrupted below them.
function tribunes(scene,rand,fx,map,clock,goal){
  const crowd=new Layer(),base=new Layer(),ads=new Layer();
  const isNight=map==='storm';
  const signs=paint(1024,256,(c,w,h)=>{
    for(let i=0;i<2;i++){
      const y=128*i;
      c.fillStyle=i?'#162698':'#071434';c.fillRect(0,y,w,128);
      c.fillStyle=i?'#eaff14':'#74fdff';
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const x=512+s*(350+j*54);
        c.beginPath();c.moveTo(x,y+21);c.lineTo(x-31*s,y+62);c.lineTo(x,y+105);
        c.strokeStyle=c.fillStyle;c.lineWidth=19;c.stroke();
      }
      c.fillStyle='#fff';c.font='italic 1000 85px Arial';c.textAlign='center';c.fillText('SPLASH RUSH',512,y+96,560);
    }
  });
  for(const s of [-1,1])for(const end of [-1,1]){
    const x=46*s,z=end*24;
    const P=(u,y,v)=>[x+s*v,y,z+u];
    const c=trim(z);
    base.box(x+3.8*s,.65,z,9.4,1.94,28,ink,0x35467a);
    base.box(x-.93*s,.79,z,.16,.29,28,c);
    for(let i=0;i<2;i++){
      const a=i*13.97-13.97,b=a+13.97,lo=s>0?a:b,hi=s>0?b:a;
      ads.uvQuad(P(lo,.99,-.92),P(hi,.99,-.92),P(hi,2.7,-.92),P(lo,2.7,-.92),0,i*.5,1,.5);
    }
    for(let row=0;row<8;row++){
      const y=2.14+.59*row,d=row*.93;
      base.box(x+s*d,y,z,.99,.66,28,0x2d4378,0x6577a9);
      for(let j=0;j<40;j++){
        if(rand()<.09)continue;
        const u=(j-19.5)*.68,w=.397,h=1.38+rand()*.28;
        const n=floor(rand()*2)*8+(rand()<.16?floor(rand()*8):(end<0?4:0)+floor(rand()*4));
        crowd.uvQuad(P(u-w,y+.29,d),P(u+w,y+.29,d),P(u+w,y+h+.29,d),P(u-w,y+h+.29,d),n/16,0,1/16,1,isNight?0x535e9c:0x9ca5c8,isNight?0xb7c6f4:0xffffff);
        const phase=rand()*TAU;
        crowd.motion.push(phase,0,phase,0,phase,1,phase,1);
      }
    }
    for(let i=0;i<8;i++){
      const l=-14+i*3.5,r=l+3.5;
      const roof=(u,d)=>P(u,9.37+1.86*abs(cos(u/14*PI))-.084*d,d);
      base.quad(roof(l,-.5),roof(r,-.5),roof(r,8.15),roof(l,8.15),i%2?team(z):0xf6f3eb,0x5670bb);
      base.rod(roof(l,-.52),roof(r,-.52),.132,c,5);
    }
    for(const u of [-14,0,14]){
      base.rod(P(u,1.2,7.3),P(u,10.6,7.3),.152,0x6481a4,6);
      base.rod(P(u,10.6,7.3),P(u,11.23,-.5),.117,0xc0e5ff,5);
      base.rod(P(u,11.3,-.48),P(u,9,7.3),.062,0x798dea,4);
      if(u!==0){
        base.rod(P(u,.96,2.4),P(u,14.4,2.4),.15,0x526fa5,5);
        base.box(x+s*2.4,14.4,z+u,.59,1.72,4.2,ink);
        for(let j=-3;j<=3;j++)for(const k of [-1,1])base.box(x+s*2.065,14.4+k*.34,z+u+j*.54,.144,.51,.43,0xeaffff);
        fx(P(u,14.4,1.84),isNight?7:4.7,isNight?4:2.6,isNight?0x9facff:0xffe6bd);
      }
    }
  }
  const fans=basic({map:fanSheet(rand),alphaTest:.39});
  fans.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;shader.uniforms.cheer=goal;
    shader.vertexShader='attribute vec2 motion; uniform float clock,cheer;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float phase=motion.x+clock*5.;
      transformed.y+=motion.y*(.09*sin(phase)+(.045+.55*cheer)*abs(sin(phase*1.6)));
      transformed.z+=motion.y*.075*sin(phase*.75);
    `);
  };
  crowd.bake(scene,fans,'Crowd');
  ads.bake(scene,basic({map:signs}),'Sponsors');
  base.bake(scene,basic(),'Floating stands');
}

function propeller(){
  const shell=new Layer(),rotor=new Layer(),gust=new Layer();
  // Unit Z points out of the shroud. Each impeller is tilted very slightly
  // towards the centre of play, so the mouth is visible from the start line.
  const point=(a,r,d)=>[r*cos(a),r*sin(a),d];
  for(let i=0;i<48;i++){
    const a=TAU*i/48,b=TAU*(i+1)/48;
    const band=(r1,z1,r2,z2,c,C=c)=>shell.quad(point(a,r1,z1),point(b,r1,z1),point(b,r2,z2),point(a,r2,z2),c,C);
    const c=i%12<2?lemon:i%12<4?0x15419d:0xeeeeff;
    band(4,-.92,4,.34,0x1d2e6a,0x5674ad);
    band(4,.34,3.83,.64,c);band(3.83,.64,3.62,.65,ink);
    band(3.62,.65,3.5,.58,0x3cfbff);band(3.5,.58,3.36,.41,0x155293,ink);
    band(3.36,.41,3.36,-.83,0x0d2750,0x4979a7);
    band(3.36,-.83,4,-.92,0x7185bb);
    if(i%12===0)shell.rod([0,0,-.7],point(a,3.54,-.74),.13,0x334a6a);
  }
  for(let i=0;i<7;i++){
    const a=i*TAU/7;
    const blade=(u,v)=>point(a+.51*u+v*(.34+.23*sin(PI*u)),.61+2.67*u,.25-.41*v+.12*sin(PI*u));
    for(let j=0;j<7;j++){
      const u=j/7,v=(j+1)/7;
      rotor.quad(blade(u,0),blade(v,0),blade(v,.84),blade(u,.84),j===6?lemon:0xc2e9ff,j===6?0xffbe15:0x5377ba);
      rotor.quad(blade(u,.84),blade(v,.84),blade(v,1),blade(u,1),0x3157aa,0x113078);
    }
  }
  shell.rod([0,0,-.65],[0,0,.62],.92,0x142567,14,.71);
  shell.rod([0,0,.62],[0,0,.75],.71,0xe4fdff,14,.58);
  shell.rod([0,0,.75],[0,0,.95],.58,0x29d9ff,14,.01);
  for(const s of [-1,1]){
    shell.rod([s*3,-4.58,-.45],[s*3,-2.36,-.18],.29,0x274896,7,.21);
    shell.box(s*2.99,-4.23,0,1.26,1.04,3.38,0x152656,0x528ded);
    shell.rod([s*2.99,-4.54,-1.47],[s*2.99,-4.54,1.53],.54,0x08143a,10);
    for(const z of [-1.25,1.25]){
      shell.rod([s*2.99,-4.54,z-.12],[s*2.99,-4.54,z+.12],.59,0x50709b,10);
      shell.box(s*2.99,-3.69,z,.81,.083,.18,0xffcf0c);
    }
    shell.box(s*2.99,-4.01,0,1.3,.19,3.45,0x87faff);
  }
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    const v=(u,d)=>point(a+u*1.43+d,1.1+(i%3)*.65+u*1.08,.7+u*9.5);
    for(let j=0;j<12;j++){
      const u=j/12,b=(j+1)/12;
      gust.uvQuad(v(u,0),v(b,0),v(b,.079),v(u,.079),u,i/9,1/12,.05,0xb5ffff);
    }
  }
  for(let i=0;i<16;i++){
    const a=TAU*(i+.5)/16;
    shell.rod(point(a,3.74,.65),point(a,3.74,.72),.074,0x101a3c,6);
    shell.rod(point(a,3.74,.72),point(a,3.74,.755),.043,0xf5fcff,6);
    if(i%2===0)shell.rod(point(a,.79,.63),point(a,.79,.69),.049,0xb7d2ef,6);
  }
  const holder=new T.Group();
  return [shell,rotor,gust].map(l=>{
    const geometry=l.bake(holder,basic(),'Turbine').geometry;
    if(l!==gust)geometry.computeVertexNormals();
    return geometry;
  });
}
function turbines(scene){
  const [shroud,blades,flow]=propeller(),rows=[];
  for(const side of [-1,1])for(const end of [-1,1])for(const index of [0,1]){
    const group=new T.Group();scene.add(group);group.name='Sideline fan';
    const mat=new T.MeshPhongMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,
      shininess:52,specular:0x6699bb,emissive:0x061126,forceSinglePass:true});
    const fan=new T.Mesh(blades,mat),frame=new T.Mesh(shroud,mat);
    const air=new T.Mesh(flow,new T.ShaderMaterial({
      uniforms:{time:{value:0},gust:{value:0}},
      vertexShader:`varying vec2 tile;void main(){tile=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 tile;uniform float time,gust;
        void main(){
          float f=fract(tile.x*.88-time*1.66+tile.y*1.92);
          float a=smoothstep(.22,.96,f)*(1.-smoothstep(.94,1.,f))*sin(tile.x*3.141592);
          gl_FragColor=vec4(.53,.96,1.,a*gust);
          #include <colorspace_fragment>
        }`,
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,forceSinglePass:true
    }));
    group.add(frame,fan,air);
    rows.push({group,side,end,index,fan,mat,air,heat:0});
  }
  return (m,dt,camera,reduce)=>{
    const compact=m.mode===0,large=m.mode===1;
    for(const row of rows){
      const {group,side,end,index,fan,mat,air}=row;
      const x=side*(compact?18.25:large?m.halfX+2:34),scale=compact?.65:large?1.52:1;
      const z=end*(index?3:1)*(compact?6:large?m.pitch.fan:12);
      const t=reduce?0:m.time;
      const h=openWaterY(x,z,m.time,m.wave,m.map);
      group.scale.setScalar(scale);group.position.set(x,4.32*scale+h*.79,z);
      group.rotation.y=-side*(PI*.5+end*.36);
      group.rotation.z=.034*sin(t*2+z);
      const near=m.mode<2&&m.b?1-T.MathUtils.smoothstep(hypot(m.b.x-x,m.b.z-z),3,compact?9:large?27:16):0;
      const kick=m.mode<2&&m.b.fanX===x&&m.b.fanZ===z?max(0,m.b.fanCooldown||0)*2:0;
      row.heat=reduce?0:max(kick,near,row.heat*Math.exp(-dt*3.3));
      const speed=(.59+.47*row.heat)*(compact?1.12:1);
      if(!reduce)fan.rotation.z-=dt*speed*6.33;
      air.material.uniforms.time.value=t;
      const intensity=row.heat*.86+(1+sin(t*3+z))*.081;
      air.material.uniforms.gust.value=reduce?.0:intensity;
      air.visible=!reduce&&intensity>.09;
      air.rotation.z=-t*.8;air.scale.z=.37+.79*row.heat;
      // The gust points down the lane where the contact really happened.
      air.rotation.y=side*end*.36;
      mat.color.setRGB(1+.15*row.heat,1+.74*row.heat,1+.91*row.heat);
      // Fade a shroud only if the lens is actually near its back.
      const d=camera.position.distanceTo(group.position);
      mat.opacity=T.MathUtils.smoothstep(d,3.7*scale,9*scale);
      group.visible=mat.opacity>.02;
    }
  };
}
function goalStations(scene,clock){
  const netMap=paint(256,256,(c,w,h)=>{
    c.fillStyle='rgba(12,19,57,.56)';c.fillRect(0,0,w,h);
    c.strokeStyle='#fff';c.lineWidth=3.1;
    for(let j=-1;j<6;j++)for(let i=-1;i<5;i++){
      const x=64*i+(j%2)*32,y=64*j;
      c.beginPath();c.moveTo(x,y-42.66);c.lineTo(x+32,y-21.33);c.lineTo(x+32,y+21.33);c.lineTo(x,y+42.66);c.stroke();
    }
  });
  netMap.wrapS=netMap.wrapT=T.RepeatWrapping;
  const posts=new T.Group();scene.add(posts);
  const stations=[-1,1].map(side=>{
    const goal=new T.Group(),panel=new T.Group(),flares=[];
    posts.add(goal,panel);
    const fx=(p,w,h,c)=>flares.push({p,w,h,c});
    const net=makeGoal(goal,side,fx,netMap,clock,OPEN);
    if(flares.length)flareSheet(goal,flares);
    panel.scale.set(OPEN.mouth/7.5,OPEN.bar/6.8,1.58);
    panel.rotation.y=side>0?PI:0;
    const display=scoreboard(panel,()=>{},side);
    return (m,camera,reduce)=>{
      // Share the frame and net geometry across pitches of different lengths.
      goal.position.z=side*(m.halfZ-OPEN.z);
      panel.position.z=side*(m.halfZ+3.45-40.33*panel.scale.z);
      const show=camera.userData.helm?side*camera.position.z<m.halfZ-10:side<0||camera.position.z<m.halfZ-14;
      panel.visible=show;
      if(show)display(m);
      net(m,camera,reduce);
    };
  });
  return (m,camera,reduce)=>{
    posts.visible=m.mode===1;
    if(posts.visible)for(const update of stations)update(m,camera,reduce);
  };
}
function volleyball(scene){
  const group=new T.Group(),g=new Layer();scene.add(group);
  const net=paint(128,128,c=>{
    c.fillStyle='rgba(12,24,85,.12)';c.fillRect(0,0,128,128);
    c.fillStyle='#061339';c.fillRect(0,0,10,128);c.fillRect(0,0,128,10);
    c.fillStyle='#defeff';c.fillRect(0,0,3,128);c.fillRect(0,0,128,3);
  });
  net.wrapS=net.wrapT=T.RepeatWrapping;net.repeat.set(65,5);
  const mesh=new T.Mesh(new T.PlaneGeometry(31.8,2.52),new T.MeshBasicMaterial({map:net,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}));
  mesh.position.y=1.84;group.add(mesh);
  for(const s of [-1,1]){
    const x=15.82*s;
    g.rod([x,-.55,0],[x,4.13,0],.218,ink,8);
    g.rod([x,-.53,0],[x,2.23,0],.42,team(s),8);
    for(const y of [2.28,3.54,3.95])g.rod([x,y,0],[x,y+.16,0],.26,lemon,8);
    g.box(x,.06,0,1.48,.36,1.78,ink,0x2764f6);
  }
  g.box(0,3.15,0,31.9,.18,.13,lemon,0xeaffff);
  g.box(0,3.02,0,31.9,.083,.15,ink);
  g.box(0,.57,0,31.8,.11,.13,0xeaffff);
  g.bake(group,basic(),'Volleyball net and tape');
  const visibility=netVisibility(group.children);
  return (m,camera)=>{
    group.visible=m.mode===0;
    if(group.visible)visibility(m,camera);
  };
}
function buoyLine(scene){
  const body=new Layer(),holder=new T.Group();
  for(const [a,b,r,s] of [[-.31,.01,.46,.54],[.01,.18,.54,.42],[.18,.24,.42,.3],[.24,.39,.3,.22],[.39,.42,.22,.02]]){
    body.rod([0,a,0],[0,b,0],r,a===.18||a<0?0x40559e:0xffffff,9,s);
  }
  const geo=body.bake(holder,basic(),'Buoy').geometry;
  const rows=[];
  for(const [kind,field] of [[0],[1,OPEN],[1,LONG],[2]]){
    const short=kind===0,large=kind===1;
    const x=short?16:large?field.x:32,z=short?24:large?field.z:52,r=short?.65:large?field.corner:8;
    const list=[];
    for(const side of [-1,1]){
      // Keep roughly 5.6 metres between markers and a buoy at halfway.
      const n=short?11:large?2*Math.round((z-r)/5.6)+1:21;
      const count=short?7:large?2*Math.round((x-r)/5.6)+1:11;
      for(let j=0;j<n;j++)list.push([x*side,(-1+2*j/(n-1))*(z-r),false]);
      for(let j=0;j<count;j++)list.push([(-1+2*j/(count-1))*(x-r),side*z,true]);
      if(!short)for(const end of [-1,1])for(let j=1;j<=3;j++)list.push([side*(x-r+r*cos(PI*j/8)),end*(z-r+r*sin(PI*j/8)),false]);
    }
    const model=new T.InstancedMesh(geo,basic(),list.length);scene.add(model);model.frustumCulled=false;
    model.name='Playing area markers';model.instanceMatrix.setUsage(T.DynamicDrawUsage);
    list.forEach(([x,z],i)=>model.setColorAt(i,new T.Color(i%3===0?0xf9ffff:abs(z)<.1?lemon:i%2?team(z):trim(z))));
    rows.push({kind,field,model,list});
  }
  const matrix=new T.Matrix4();
  return m=>{
    for(const {kind,field,model,list} of rows){
      model.visible=min(2,m.mode)===kind&&(!field||field.z===m.halfZ);
      if(!model.visible)continue;
      for(let j=0;j<list.length;j++){
        const [x,z,end]=list[j],gate=m.mode===1&&end&&abs(x)<OPEN.mouth+.8;
        const s=gate?.00001:kind===0?.89:kind===1?1.38:1.04;
        matrix.makeScale(s,s,s);
        matrix.setPosition(x,openWaterY(x,z,m.time,m.wave,m.map)+.093,z);model.setMatrixAt(j,matrix);
      }
      model.instanceMatrix.needsUpdate=true;
    }
  };
}

export function createArchipelago(scene,map){
  let seed=81257+199*mapIndex(map);
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const flares=[],fx=(p,w,h,c)=>flares.push({p,w,h,c});
  const light=seaLighting(scene,map),uniforms=light.uniforms;
  const shore=new T.Group();scene.add(shore);
  const sea=makeSea(scene,uniforms),panorama=landscape(shore,map,rand,fx,uniforms);
  const cheer={value:0};
  tribunes(shore,rand,fx,map,uniforms.clock,cheer);flareSheet(shore,flares);
  const fans=turbines(scene),gates=goalStations(scene,uniforms.clock),poles=volleyball(scene),buoys=buoyLine(scene);
  return (m,dt,camera,reduce=false)=>{
    light.update(m,camera,reduce);
    shore.scale.setScalar(m.mode===1?m.halfZ/52:1);
    cheer.value=m.phase==='point'&&!reduce?min(1,m.timer*1.65):0;
    panorama();
    sea(m,reduce);
    fans(m,dt,camera,reduce);
    gates(m,camera,reduce);
    poles(m,camera);
    buoys(m);
  };
}
