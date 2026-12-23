import {openGates} from './circuit.js';
import {OPEN_REEFS} from './navigation.js';
// A match owns its random stream, including drop placement and bot decisions.
// The visual layer only reads these values; rendering cannot reroll an item.
export const ITEMS={
  turbo:{name:'Superturbo',duration:4.5},
  shield:{name:'Escudo',duration:7},
  titan:{name:'Titán',duration:6},
  ram:{name:'Ariete',duration:6},
  pulse:{name:'Pulso',duration:5},
  magnet:{name:'Imán',duration:6}
};
const choices=[['turbo','titan','pulse','shield'],Object.keys(ITEMS),['turbo','shield'],[]];
const calmChoices=[['turbo','titan','pulse'],choices[1],['turbo'],[]];
export const itemPool=(mode,map,waves)=>(waves&&map==='storm'?choices:calmChoices)[mode];
const {hypot,abs,min,max,sin,cos}=Math;
const clip=(x,r)=>max(-r,min(r,x));
const disabled=p=>p.out>0||p.tumble>0;
const human=(m,p)=>p.id===0||p.id===1&&m.local;

function place(m,drop,index){
  // Stratification prevents a lucky cluster on only one team's half. Each
  // new crate samples its own region again and avoids emerging under a hull.
  const volley=m.mode===0,half=volley?3:m.mode===2?9:6;
  const slot=index%half,s=index>=half?-1:1;
  const gates=m.mode===2?openGates(m.map):null;
  for(let i=0;i<48;i++){
    let x,z;
    if(i>=24){
      x=(m.random()-.5)*(volley?25:54);z=5+m.random()*(volley?14:40);
    }else if(volley){
      x=slot===0?(m.random()-.5)*8:(slot===1?-1:1)*(7+m.random()*5.5);
      z=slot===0?7+m.random()*6:5+m.random()*15;
    }else if(m.mode===2){
      x=(slot%3-1)*18+(m.random()-.5)*12;
      z=5+Math.floor(slot/3)*15+m.random()*11;
    }else if(slot===0){
      x=(m.random()-.5)*(m.round||drop.wait!==undefined?10:2.5);
      z=12+m.random()*6;
    }else{
      x=slot===5?(m.random()-.5)*18:(slot%2?-1:1)*(9+m.random()*18);
      z=slot===5?37+m.random()*9:slot<=2?4+m.random()*13:22+m.random()*13;
    }
    drop.x=x;drop.z=z*s;
    if(m.ps.some(p=>hypot(p.x-x,p.z-drop.z)<4.5))continue;
    if(m.drops.some(q=>q!==drop&&hypot(q.x-x,q.z-drop.z)<6))continue;
    if(gates?.some(g=>hypot(g.x-x,g.z-drop.z)<4.7))continue;
    if(m.reef&&OPEN_REEFS.some(q=>hypot(q.x-x,q.z-drop.z)<q.r+2.3))continue;
    drop.wait=0;return;
  }
  // Retry later instead of spawning in a blocked location.
  drop.wait=.5;
}

function stop(p){
  if(p.active==='turbo')p.overdrive=0;
  p.active='';p.itemTime=p.shield=p.ram=p.titan=p.magnet=p.pulse=0;
}

export function setupItems(m){
  m.drops=[];m.pads=[];
  m.b.owner=-1;
  if(m.mode===3)return;
  for(const p of m.ps){
    stop(p);
    Object.assign(p,{item:'',out:0,safe:0,itemHeld:false,heldFor:0,carry:0,
      aimX:0,aimZ:p.id%2?1:-1,struckBy:-1});
  }
  const total=m.mode===0?6:m.mode===2?18:12;
  for(let i=0;i<total;i++){
    const d={};place(m,d,i);m.drops.push(d);
  }
}
function choose(m,p){
  // Don't roll a shield in a sport without a capsize or demolition hazard.
  const pool=itemPool(m.mode,m.map,m.waves);
  let item=pool[Math.floor(m.random()*pool.length)];
  if(pool.length>1&&p.lastItem===item)item=pool[(pool.indexOf(item)+1+Math.floor(m.random()*(pool.length-1)))%pool.length];
  p.lastItem=p.item=item;p.heldFor=0;
  m.emit('loot',p.id,p);
}

function activate(m,p){
  const name=p.item;
  p.item='';p.active=name;p.itemTime=ITEMS[name].duration;
  if(name==='turbo'){
    p.tank=100;p.empty=false;p.overdrive=p.itemTime;
  }else p[name]=p.itemTime;
  m.emit('use',p.id,p);
}

// Blows only count along a hull's approach direction. A passing rider who
// happens to graze another craft at speed cannot knock it out from behind.
export function ramContact(m,p,q,nx,nz,closing){
  if(p.id%2===q.id%2||closing<8.5||disabled(p)||disabled(q))return false;
  function attack(a,x,z){
    const along=a.vx*x+a.vz*z;
    if(a.safe>0)return 0;
    if(a.ram>0&&along>8)return along+16;
    return a.boost&&along>20.5?along:0;
  }
  const a=attack(p,nx,nz),b=attack(q,-nx,-nz);
  if(!a&&!b)return false;
  function hit(victim,by){
    if(victim.safe>0)return;
    if(victim.shield>0){
      stop(victim);victim.safe=.7;m.emit('block',victim.id,victim);return;
    }
    if(victim.titan>0&&by.ram<=0)return;
    victim.struckBy=by.id;victim.out=2.15;
    victim.vx=victim.vz=victim.vy=0;victim.boost=victim.canFlip=false;
    victim.flip=victim.kick=0;
    if(m.b.owner===victim.id)release(m,victim,true);
    stop(victim);victim.item='';
    m.emit('knockout',victim.id,victim);
  }
  // Opposing turbo runs of comparable speed annihilate one another.
  if(a&&a+2.5>=b)hit(q,p);
  if(b&&b+2.5>=a)hit(p,q);
  return !!(p.out||q.out);
}

function respawn(m,p){
  const s=p.id%2?-1:1;
  let gap=-Infinity,x=0;
  for(const start of [0,-12,12,-21,21]){
    if(m.reef&&OPEN_REEFS.some(r=>hypot(r.x-start,r.z-s*36)<r.r+1.6))continue;
    let d=hypot(start-m.b.x,s*36-m.b.z);
    for(const q of m.ps)if(p!==q&&!q.out)d=min(d,hypot(start-q.x,s*36-q.z));
    if(d>gap){gap=d;x=start;}
  }
  Object.assign(p,{x,z:s*36,y:0,vx:0,vy:0,vz:0,angle:s>0?0:Math.PI,
    tank:max(65,p.tank),turn:0,impact:0,boost:false,empty:false,hitLock:0,
    kick:0,jumpLock:0,flip:0,tumble:0,safe:1.55});
  m.emit('respawn',p.id,p);
}

function release(m,p,dropped=false){
  const b=m.b;
  b.owner=-1;p.carry=0;
  const speed=dropped?3:p.boost?49:41;
  b.vx=speed*p.aimX;b.vz=speed*p.aimZ;b.vy=dropped?3:6.25;
  b.hot=dropped?.13:1.1;b.last=p.id%2;b.curve=0;
  p.hitLock=.29;
  stop(p);
  if(!dropped)m.emit('launch',p.id,p);
}
export function attach(m,p){
  m.b.owner=p.id;m.b.last=p.id%2;m.b.hot=.55;
  p.carry=0;m.rally++;
  carryBall(m,p);
  m.emit('catch',p.id,p);
}
export function carryBall(m,p){
  const b=m.b;
  b.x=clip(p.x+p.aimX*2.35,30.4);b.z=clip(p.z+p.aimZ*2.35,49.95);
  b.y=p.y+1.78;b.vx=p.vx;b.vz=p.vz;b.vy=p.vy;b.curve=0;
  if(m.reef)for(const o of OPEN_REEFS){
    // Carry over a buoy rather than teleporting the released sphere inside it.
    if(hypot(b.x-o.x,b.z-o.z)<o.r+1.18)b.y=max(b.y,o.h+1.19);
  }
}

function cpuUse(m,p){
  const d=hypot(m.b.x-p.x,m.b.z-p.z);
  if(m.b.owner===p.id)return p.carry>.54-m.level*.09;
  if(!p.item||p.heldFor<[.8,.46,.25][m.level])return false;
  if(p.item==='turbo')return d>12||p.tank<42;
  if(p.item==='magnet'||p.item==='pulse'||p.item==='titan')return d<9||p.heldFor>6;
  if(p.item==='ram')return m.ps.some(q=>q.id%2!==p.id%2&&hypot(q.x-p.x,q.z-p.z)<15)||p.heldFor>5;
  return true;
}

export function stepItems(m,dt,inputs=[]){
  if(m.mode===3)return;
  const ps=m.mode===2?[m.ps[0]]:m.ps;
  for(const p of ps){
    const control=human(m,p)?inputs[p.id]:null;
    const press=human(m,p)?!!control?.item:cpuUse(m,p);
    const trigger=press&&!p.itemHeld;p.itemHeld=press;
    p.safe=max(0,p.safe-dt);
    if(p.out>0){
      p.out=max(0,p.out-dt);
      if(!p.out)respawn(m,p);
      continue;
    }
    if(p.item)p.heldFor+=dt;
    const owner=m.b.owner===p.id;
    if(!disabled(p)){
      let dx=control?.x||0,dz=control?.z||0;
      if(!human(m,p)){
        dx=-p.x;dz=(p.id%2?52:-52)-p.z;
      }
      const d=hypot(dx,dz);
      if(d>.14){p.aimX=dx/d;p.aimZ=dz/d;}
      else if(!owner){p.aimX=-sin(p.angle);p.aimZ=-cos(p.angle);}
    }
    if(p.active){
      p.itemTime=max(0,p.itemTime-dt);
      if(p.active!=='turbo')p[p.active]=p.itemTime;
      if(owner){
        p.carry+=dt;
        if(disabled(p)||trigger||!p.itemTime||p.carry>=2.4)release(m,p,disabled(p));
      }
      if(!p.itemTime)stop(p);
    }else if(trigger&&p.item&&!disabled(p))activate(m,p);
  }
  for(const d of m.drops){
    if(d.wait>0){
      d.wait=max(0,d.wait-dt);
      if(!d.wait)place(m,d,m.drops.indexOf(d));
      continue;
    }
    let near=2.45,owner=null;
    for(const p of ps){
      if(disabled(p)||p.item||p.active||p.y>1.8)continue;
      const r=hypot(d.x-p.x,d.z-p.z);
      if(r<near||r===near&&owner&&p.id<owner.id){owner=p;near=r;}
    }
    if(owner){d.wait=5.5+3.5*m.random();choose(m,owner);}
  }
}
