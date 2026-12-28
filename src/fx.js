import {ballAltitude} from './swell.js';
import * as T from 'three';
import {openWaterY} from './archipelago.js';
import {waterY} from './water.js';

// One transparent draw for every layer, including every pilot. Strokes
// carry their own opacity, so they can be tapered without spawning sprites.
const {sin,cos,hypot,min,max,PI}=Math,TAU=2*PI;
const color=hex=>new T.Color(hex);
const white=color(0xfaffff),ice=color(0x84f9ff),gold=color(0xfff02b);
const lime=color(0x68ff89),ink=color(0x082b71),amber=color(0xff8a15);
const teams=[
  [color(0x1f19bd),color(0x008aff),ice],
  [color(0xff1859),color(0xff8738),color(0xffe98a)]
];
const life={perfect:.63,landBoost:.42,knockout:.72,block:.41,launch:.5,loot:.39,respawn:.56,fan:.41,use:.41,capsize:.72,surf:.54,armor:.56,reload:.56,bump:.36,dodge:.42,clash:.53,turbo:.38,jump:.54,splash:.78,hit:.23,smash:.53,pickup:.64,point:1.55,
  break:.52,clear:1.42,bumper:.44};

function batch(scene){
  // A fixed budget protects the frame time even if a whole tower collapses.
  const limit=16384;
  const geom=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array(limit*3),3).setUsage(T.DynamicDrawUsage);
  const rgba=new T.BufferAttribute(new Float32Array(limit*4),4).setUsage(T.DynamicDrawUsage);
  const index=new T.BufferAttribute(new Uint16Array(limit*3),1).setUsage(T.DynamicDrawUsage);
  geom.setIndex(index);geom.setAttribute('position',pos);geom.setAttribute('color',rgba);
  const mesh=new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    side:T.DoubleSide,depthWrite:false,forceSinglePass:true,toneMapped:false}));
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3;mesh.name='Impacts and wakes';
  scene.add(mesh);
  let v=0,i=0;
  function vertex(x,y,z,c,a){
    if(v>=limit)return;
    pos.setXYZ(v,x,y,z);rgba.setXYZW(v++,c.r,c.g,c.b,a);
  }
  function quad(stride=2){
    if(v>=limit||i+6>index.count)return;
    const a=v-2-stride,b=v-1-stride,c=v-2,d=v-1,s=index.array;
    s[i++]=a;s[i++]=b;s[i++]=c;s[i++]=c;s[i++]=b;s[i++]=d;
  }
  function upload(attr,count){
    attr.clearUpdateRanges();attr.addUpdateRange(0,count);attr.needsUpdate=true;
  }
  function flush(){
    mesh.visible=i>0;
    if(i){
      geom.setDrawRange(0,i);upload(pos,v*3);upload(rgba,v*4);upload(index,i);
    }
    i=v=0;
  }
  return {vertex,quad,flush};
}

export function createFX(scene){
  const {vertex,quad,flush}=batch(scene);
  const right=new T.Vector3(),up=new T.Vector3();
  const bursts=[],paths=[[],[],[],[]];
  let time=0,swell=0,premier=false,world;
  const water=(x,z)=>world.open?openWaterY(x,z,time,swell,world.map):waterY(x,z,time,swell,premier);
  function reset(){
    bursts.length=0;for(const path of paths)path.length=0;
    flush();
  }
  function event(name,id,p){
    if(!life[name]||!p||!Number.isFinite(p.x+p.z))return;
    if(name==='break'&&bursts.length>=24)return;
    if(bursts.length>=36)bursts.shift();
    // The simulation reuses body objects as the ball bounces and blocks fall.
    bursts.push({name,id,force:p.force,x:p.x,y:p.y||0,z:p.z,age:0,seed:p.x*7.7+p.z*1.3+time*5});
  }
  // Project a tapered four-point star in the camera's right/up basis. Its
  // centre remains in world space, hence can pass behind the ball and riders.
  function glint(x,y,z,size,c,a,spin=0){
    for(let i=0;i<2;i++){
      const s=sin(spin+i*PI*.5),k=cos(spin+i*PI*.5),r=i?size:size*.79;
      const dx=(k*right.x+s*up.x)*r,dy=(k*right.y+s*up.y)*r,dz=(k*right.z+s*up.z)*r;
      const wx=(k*up.x-s*right.x)*r*.19,wy=(k*up.y-s*right.y)*r*.19,wz=(k*up.z-s*right.z)*r*.19;
      vertex(x-dx,y-dy,z-dz,c,.12*a);vertex(x-wx,y-wy,z-wz,c,a);
      vertex(x+wx,y+wy,z+wz,white,a);vertex(x+dx,y+dy,z+dz,c,.12*a);quad();
    }
  }
  // Curved strip with exact water displacement when it is on the pool,
  // otherwise a shock front in the plane facing the spectator.
  function arc(p,r,width,start,sweep,c,a,wet=false,solid=false){
    const steps=max(5,Math.ceil(Math.abs(sweep)*9));
    for(let i=0;i<=steps;i++){
      const f=i/steps,t=start+f*sweep,dx=cos(t),dy=sin(t),k=solid?1:sin(f*PI);
      const u=wet?dx:right.x*dx+up.x*dy,v=wet?0:right.y*dx+up.y*dy,w=wet?dy:right.z*dx+up.z*dy;
      const x=p.x+u*r,z=p.z+w*r,y=wet?water(x,z)+.126:p.y+v*r;
      const opacity=wet&&(Math.abs(x)>world.halfX||Math.abs(z)>world.halfZ)?0:a;
      const h=width*k;
      vertex(x-u*h,y-v*h,z-w*h,c,opacity*(solid?.95:.2));
      vertex(x,y,z,c,opacity);
      if(i)quad();
    }
  }
  function ripple(p,r,a,c,twist){
    for(let i=0;i<3;i++){
      const start=i*TAU/3+twist;
      arc(p,r,.26,start,1.88,c,a,true);
      arc(p,r+.085,.067,start+.22,1.45,white,a,true);
    }
  }
  // The receiving zone also acts as a shot clock. Its outer arc empties
  // toward 12 o'clock; green means the rider is inside the current reach.
  function receiver(m){
    const q=m.landing(),j=q.z<0?1:0;
    if(j&&!m.local)return;
    const p=m.ps[j],radius=(p.boost?3.35:2.88)+(p.kick>0?.48:0)+(p.titan>0?1.2:0)+(p.pulse>0?2:0);
    const ready=hypot(q.x-p.x,q.z-p.z)<radius;
    const sweep=TAU*min(1,max(.001,q.t/1.82));
    // Keep a small gap outside the rotating decal on the pool.
    const r=2.99;
    arc(q,r,.22,-PI*.5,sweep,ink,.87,true,true);
    arc(q,r-.025,.145,-PI*.5,sweep,ready?lime:gold,.98,true,true);
    const x=q.x+sin(sweep)*(r-.09),z=q.z-cos(sweep)*(r-.09);
    glint(x,water(x,z)+.17,z,.24,ready?lime:gold,1);
  }
  function trail(p){
    const history=paths[p.id],sn=sin(p.angle),cs=cos(p.angle);
    const on=(p.boost||p.kickTime>0)&&hypot(p.vx,p.vz)>2;
    const span=.36,hot=p.overdrive>0||p.kickTime>0;
    while(history.length&&time-history[history.length-1].time>span)history.pop();
    if(on&&history.length&&!history[0].on)history.length=0;
    if(on||history.length&&history[0].on){
      if(history.length<2||time-history[1].time>.014)history.unshift({});
      const x=p.x+sn*1.54,z=p.z+cs*1.54;
      Object.assign(history[0],{x,y:water(p.x,p.z)+p.y+.26,z,time,sn,cs,hot,on});
    }
    if(history.length<2)return;
    const [rim,tint]=teams[p.id%2];
    for(const side of [-1,1]){
      for(let j=0;j<history.length;j++){
        const q=history[j],f=(time-q.time)/span,fade=1-f;
        const spread=side*(.43+.75*f+.09*sin(f*12+time*12));
        const x=q.x+q.cs*spread,z=q.z-q.sn*spread;
        const y=max(q.y+.12*sin(f*9+side+time*13),water(x,z)+.14);
        const width=(q.hot?.44:.37)*Math.sqrt(fade);
        const a=q.on&&Math.abs(x)<world.halfX&&Math.abs(z)<world.halfZ?min(1,fade*1.55):0;
        const edge=q.hot?amber:rim,core=q.hot?gold:tint;
        const dx=q.cs*width*side,dz=-q.sn*width*side,dy=q.sn*side*.15*fade;
        vertex(x-dx,y-dy,z-dz,edge,.24*a);
        vertex(x-dx*.31,y-.31*dy,z-dz*.31,core,a);
        if(j)quad(4);
        vertex(x+dx*.19,y+.19*dy,z+dz*.19,white,a);
        if(j)quad(4);
        vertex(x+dx,y+dy,z+dz,edge,.5*a);
        if(j)quad(4);
      }
    }
  }
  function hotBall(b){
    const c=teams[b.last===1?1:0],a=min(1,(b.hot-.12)*3);
    for(let i=0;i<3;i++){
      const ang=time*8+i*TAU/3,r=1.48+.084*sin(3*ang);
      arc(b,r,.145,ang,1.71,c[1],a);
      arc(b,r+.056,.055,ang+.26,1.3,white,a);
      glint(b.x+r*(cos(ang)*right.x+sin(ang)*up.x),
        b.y+r*(cos(ang)*right.y+sin(ang)*up.y),b.z+r*(cos(ang)*right.z+sin(ang)*up.z),
        .34,c[2],a,ang);
    }
  }
  // Tapered radial slashes on the instant of contact. The length falls off
  // faster than the radius grows, so the centre of play stays open.
  function punch(p,f,size,tint,n){
    const k=1-f;
    for(let i=0;i<n;i++){
      const u=i*TAU/n+p.seed+sin(i*7)*.09;
      const a=cos(u),b=sin(u),r=size*(.35+.68*(1-k*k));
      const x=right.x*a+up.x*b,y=right.y*a+up.y*b,z=right.z*a+up.z*b;
      const w=size*(i%2?.023:.044)*k,dx=(right.x*b-up.x*a)*w,dy=(right.y*b-up.y*a)*w,dz=(right.z*b-up.z*a)*w;
      const h=r+size*(.16+.31*(.5+.5*cos(i*71)))*k;
      const c=i%3?tint:white;
      vertex(p.x+x*r-dx,p.y+y*r-dy,p.z+z*r-dz,c,k);
      vertex(p.x+x*r+dx,p.y+y*r+dy,p.z+z*r+dz,white,k);
      vertex(p.x+x*h,p.y+y*h,p.z+z*h,c,.25*k);
      vertex(p.x+x*h,p.y+y*h,p.z+z*h,c,.25*k);quad();
    }
  }
  // Fireworks unfold outward from the goal line. A second set peaks later.
  function celebrate(p,f,team){
    for(let i=0;i<2;i++){
      const age=(f-.11*i)*1.13;
      if(age<=0||age>=1)continue;
      const s=i?1:-1,x=world.open&&world.mode===1?s*13.8:premier?s*8.15:max(-11,min(11,p.x+s*3.8)),z=world.open?Math.sign(p.z)*(world.halfZ-1.1):premier?Math.sign(p.z)*36.9:max(-19,min(19,p.z));
      for(let j=0;j<(premier?31:13);j++){
        const a=j*2.39996+p.seed,h=(premier?8:4.4)+3.8*(.5+.5*sin(j*4.82)),r=age*(3+1.65*sin(j*5));
        const u=x+r*cos(a),v=.15+max(.2,p.y)+h*age*(2.5-1.6*age),w=z+r*sin(a);
        const c=j%3===0?gold:j%3===1?team[1]:white;
        glint(u,v,w,.19+.26*sin(PI*age),c,min(1,(1-age)*2.1),a+age);
      }
    }
  }
  function drawBurst(p){
    const f=p.age/life[p.name],k=1-f,team=teams[p.id%2===1?1:0];
    switch(p.name){
      case 'perfect': {
        const rider=world.ps[p.id];
        if(!rider||rider.out)break;
        const r=1.36+(1-k*k)*1.32;
        const y=water(rider.x,rider.z)+rider.y+1.56;
        for(let i=0;i<5;i++){
          const a=.23+i*.67+f*.23;
          glint(rider.x+right.x*r*cos(a),y+r*sin(a),rider.z+right.z*r*cos(a),
            (.43+.25*(i%2))*k,i%2?ice:gold,Math.min(1,k*2),f*1.76);
        }
        break;
      }
      case 'landBoost':
        ripple(p,1+4*(1-k*k),k,gold,p.seed-.74*f);
        break;
      case 'turbo':case 'jump':case 'splash': {
        const splash=p.name==='splash',r=.48+(splash?2.36+2.55*(p.force??.604):2.54)*(1-k*k);
        ripple(p,r,k,splash?white:team[1],p.seed+f*.42);
        if(splash)ripple(p,r*.72,k*.8,ice,p.seed-.44*f);
        break;
      }
      case 'block':case 'armor':case 'reload':case 'launch':case 'loot':case 'respawn':case 'fan':case 'use':case 'capsize':case 'surf':case 'knockout':case 'clash':case 'bump':case 'dodge':case 'bumper':case 'pickup':case 'hit':case 'smash': {
        const smash=p.name==='smash'||p.name==='clash',pad=p.name==='pickup'||p.name==='bumper';
        const c=p.name==='clash'?white:pad||p.name==='loot'||p.name==='armor'?gold:team[1],size=(p.name==='knockout'?5:p.name==='bump'?1.5:smash?3.9:pad?3:2.07)*(p.force===undefined?1:.66+.62*p.force);
        punch(p,f,size,c,smash?17:11);
        if(pad)ripple(p,.7+2.55*(1-k*k),k,c,p.seed+.7*f);
        for(let i=0;i<3;i++){
          const start=p.seed+i*TAU/3+f*.8;
          arc(p,size*(.31+.8*(1-k*k)),.29*k,start,1.95,c,k);
          arc(p,size*(.31+.8*(1-k*k))+.065,.12*k,start+.3,1.4,white,k);
        }
        break;
      }
      case 'break': {
        // Tiny glints travel independently of each physical block.
        for(let i=0;i<6;i++){
          const ang=p.seed+i*2.39996,r=.35+f*(1.12+.66*cos(i*13.9));
          const y=p.y+f*(1.28+.47*sin(ang)-1.21*f);
          glint(p.x+r*cos(ang),y,p.z+r*sin(ang),.25*k+.035,i%2?gold:white,k,p.seed+f*2);
        }
        break;
      }
      case 'point':case 'clear':
        celebrate(p,f,team);
        if(f<.5)ripple(p,1+f*10,(1-2*f)*.9,team[1],f);
        break;
    }
  }
  function update(m,dt,reduce,camera){
    world=m;time=m.time;swell=m.wave||0;premier=m.premier;
    right.setFromMatrixColumn(camera.matrixWorld,0);up.setFromMatrixColumn(camera.matrixWorld,1);
    if(m.phase==='count'){reset();return;}
    if(m.showLanding())receiver(m);
    if(reduce){
      bursts.length=0;for(const path of paths)path.length=0;
    }else{
      if(m.phase==='live'){
        trail(m.ps[0]);
        if(m.mode<2)for(let i=1;i<m.ps.length;i++)trail(m.ps[i]);
        if(m.mode<2&&m.b.hot>.12)hotBall(m.open?{...m.b,y:ballAltitude(m.b.y,water(m.b.x,m.b.z))}:m.b);
      }
      for(let i=bursts.length-1;i>=0;i--){
        const p=bursts[i];p.age+=dt;
        if(p.age>=life[p.name])bursts.splice(i,1);
        else drawBurst(p);
      }
    }
    flush();
  }
  return {event,update,reset};
}
