import {usesHelm} from './drive.js';
import {broadside,resetBalance,OUT_TIME,rockHull} from './balance.js';
import {fallImpact} from './ejection.js';
import {t} from './i18n.js';
import {OPEN} from './pitch.js';
import {turboTransfer} from './open-ball.js';
import {openGates} from './circuit.js';
import {OPEN_REEFS} from './navigation.js';
// A match owns its random stream, including drop placement and bot decisions.
// The visual layer only reads these values; rendering cannot reroll an item.
export const ITEMS={
  turbo:{name:t("Super boost","Superturbo","Superturbo","Superturbo","Superturbo","Супертурбо","超级加速","超ブースト","슈퍼 부스트","توربو فائق"),duration:4.5},
  shield:{name:typeof __BALANCE__!=='undefined'&&__BALANCE__?
    t("Stabilizer","Estabilizador","Stabilisateur","Estabilizador","Stabilisator","Стабилизатор","稳定器","スタビライザー","안정 장치","مثبّت"):t("Shield","Escudo","Bouclier","Escudo","Schild","Щит","护盾","シールド","방패","درع"),duration:7},
  titan:{name:t("Titan","Titán","Titan","Titã","Titan","Титан","巨人","タイタン","거인","عملاق"),duration:6},
  ram:{name:t("Ram","Ariete","Bélier","Aríete","Rammbock","Таран","冲撞","体当たり","돌진","نطاح"),duration:6},
  pulse:{name:t("Pulse","Pulso","Impulsion","Pulso","Impuls","Импульс","脉冲","パルス","펄스","نبضة"),duration:5},
  spring:{name:t("Super jump","Supersalto","Super saut","Supersalto","Supersprung","Суперпрыжок","超级跳跃","スーパージャンプ","슈퍼 점프","قفزة خارقة"),duration:8},
  magnet:{name:t("Magnet","Imán","Aimant","Ímã","Magnet","Магнит","磁铁","マグネット","자석","مغناطيس"),duration:6}
};
// All times are in simulation seconds, never wall-clock milliseconds. The
// fixed steps also drive the display and sound, so pausing freezes the reel.
export const ROLL_STOPS=Object.freeze([0,8,16,25,34,44,55,67,81,98,120].map(t=>t/120));
export const ROLL_TIME=ROLL_STOPS[ROLL_STOPS.length-1],LAND_TIME=.53;
export const FOOTBALL_DROPS=40,RISE_TIME=.75;
const FIRST_DROP=20,FASTEST_DROP=8;
const choices=[['turbo','titan','pulse','shield'],Object.keys(ITEMS).filter(k=>k!=='spring'),['turbo','shield'],[]];
const calmChoices=[['turbo','titan','pulse'],choices[1],['turbo'],[]];
const withSpring=list=>list.map(pool=>pool.length?[...pool,'spring']:pool);
const rough=withSpring(choices),calm=withSpring(calmChoices);
export function itemPool(mode,map,waves,balance=false){
  const sea=waves&&(map==='storm'||balance&&map==='coast');
  return (balance?(sea?rough:calm):(sea?choices:calmChoices))[mode];
}
const {hypot,abs,min,max,sin,cos}=Math;
const clip=(x,r)=>max(-r,min(r,x));
const disabled=p=>p.out>0||p.tumble>0;
const human=(m,p)=>p.id===0||p.id===1&&m.local;

function clearWater(m,drop,x,z,gates){
  if(m.ps.some(p=>hypot(p.x-x,p.z-z)<(m.mode===1?6:4.5)))return false;
  if(m.drops.some(q=>q!==drop&&hypot(q.x-x,q.z-z)<(m.mode===1?10:6)))return false;
  if(gates?.some(g=>hypot(g.x-x,g.z-z)<4.7))return false;
  if(m.reef&&OPEN_REEFS.some(q=>hypot(q.x-x,q.z-z)<q.r+2.3))return false;
  return true;
}

function place(m,drop,index){
  // Stratification prevents a lucky cluster on only one team's half. Each
  // new crate samples its own region again and avoids emerging under a hull.
  const volley=m.mode===0,half=volley?3:m.mode===2?9:FOOTBALL_DROPS/2;
  const slot=index%half,s=index>=half?-1:1;
  const gates=m.mode===2?openGates(m.map):null;
  for(let i=0;i<48;i++){
    let x,z;
    if(i>=24){
      x=(m.random()-.5)*(volley?25:m.mode===1?m.halfX*1.76:54);z=5+m.random()*(volley?14:m.mode===1?m.halfZ-14:40);
    }else if(volley){
      x=slot===0?(m.random()-.5)*8:(slot===1?-1:1)*(7+m.random()*5.5);
      z=slot===0?7+m.random()*6:5+m.random()*15;
    }else if(m.mode===2){
      x=(slot%3-1)*18+(m.random()-.5)*12;
      z=5+Math.floor(slot/3)*15+m.random()*11;
    }else if(slot===0){
      // A sprint through the opening lane picks up a crate in both
      // 1v1 and 2v2. Subsequent spawns can move away from the centre.
      x=(m.random()-.5)*(m.round||drop.wait!==undefined?16:2.5);
      z=OPEN.z*(.33+m.random()*.045);
    }else{
      // Five lanes by four rows on each half. The central slot in row
      // two is the opening pickup above, not a second overlapping crate.
      const cell=slot===7?0:slot;
      x=((cell%5-2)*.38+(m.random()-.5)*.24)*m.halfX;
      z=(.065+Math.floor(cell/5)*.245+m.random()*.142)*m.halfZ;
    }
    drop.x=x;drop.z=z*s;
    if(!clearWater(m,drop,x,drop.z,gates))continue;
    drop.wait=0;return;
  }
  // Retry later instead of spawning in a blocked location.
  drop.wait=.5;
}

function surfaceCrate(m,d){
  const inset=m.mode===1?8:4,gates=m.mode===2?openGates(m.map):null;
  d.collectedAt=undefined;
  for(let i=0;i<48;i++){
    const x=(m.random()*2-1)*(m.halfX-inset);
    const z=d.side*(inset+m.random()*(m.halfZ-2*inset));
    if(m.mode<2&&hypot(m.b.x-x,m.b.z-z)<4)continue;
    if(!clearWater(m,d,x,z,gates))continue;
    d.x=x;d.z=z;d.wait=RISE_TIME;d.rising=true;
    return;
  }
  d.wait=.5; // No safe placement. Retry without revealing a blocked location.
}

// Each half gets one slot. Its next countdown starts only once the crate
// breaks. Leaving an item afloat indefinitely cannot bank extra spawns.
function advanceCrates(m,dt){
  if(!m.drops.length){
    m.firstDrop-=dt;
    if(m.firstDrop>1e-8)return;
    for(const side of [1,-1]){
      const d={side,y:.6};
      surfaceCrate(m,d);m.drops.push(d);
    }
    return;
  }
  for(const d of m.drops){
    if(!d.wait)continue;
    d.wait-=dt;
    if(d.wait>1e-8)continue;
    if(d.rising){d.rising=false;d.wait=0;}
    else surfaceCrate(m,d);
  }
}

function breakCrate(m,d,owner){
  const period=max(FASTEST_DROP,m.dropPeriod-2);
  // Preserve progress on the other half, including simultaneous pickups.
  for(const other of m.drops){
    if(other.collectedAt!==undefined)other.wait*=period/m.dropPeriod;
  }
  m.dropPeriod=d.wait=period;d.collectedAt=m.time;
  m.emit('crateBreak',owner.id,d);
}

function stop(p){
  if(p.active==='turbo')p.overdrive=0;
  p.active='';p.itemTime=p.shield=p.ram=p.titan=p.magnet=p.pulse=p.spring=0;
}

export function setupItems(m){
  m.drops=[];m.pads=[];
  m.b.owner=-1;
  if(m.mode===3&&!m.balance)return;
  for(const p of m.ps){
    stop(p);
    Object.assign(p,{item:'',out:0,safe:0,itemHeld:false,heldFor:0,carry:0,
      rollTime:0,rollIndex:0,rollQueued:false,rollFlash:0,
      aimX:0,aimZ:p.id%2?1:-1,struckBy:-1});
  }
  if(m.mode===3)return;
  if(m.balance){m.firstDrop=m.dropPeriod=FIRST_DROP;return;}
  const total=m.mode===0?6:m.mode===2?18:FOOTBALL_DROPS;
  for(let i=0;i<total;i++){
    const d={};place(m,d,i);m.drops.push(d);
  }
}
function choose(m,p,queue){
  // Don't roll a shield in a sport without a capsize or demolition hazard.
  const pool=itemPool(m.mode,m.map,m.waves,m.balance);
  let item=pool[Math.floor(m.random()*pool.length)];
  if(pool.length>1&&p.lastItem===item)item=pool[(pool.indexOf(item)+1+Math.floor(m.random()*(pool.length-1)))%pool.length];
  // Resolve once. The reel is cosmetic and consumes no random numbers.
  p.lastItem=p.item=item;p.heldFor=0;
  p.rollPool=pool;p.rollQueued=queue;p.rollTime=ROLL_TIME;p.rollFlash=0;p.rollIndex=0;
  m.emit('rollStart',p.id,p);
}

function spin(m,p,dt){
  p.rollTime=Math.max(0,p.rollTime-dt);
  if(p.rollTime<1e-8){
    p.rollTime=0;p.rollFlash=LAND_TIME;
    m.emit('loot',p.id,p);
    return;
  }
  while(ROLL_TIME-p.rollTime+1e-8>=ROLL_STOPS[p.rollIndex+1]){
    p.rollIndex++;m.emit('rollTick',p.id,p);
  }
}

function activate(m,p){
  const name=p.item;
  p.rollQueued=false;p.item='';p.active=name;p.itemTime=ITEMS[name].duration;
  if(name==='turbo'){
    p.tank=100;p.empty=false;p.overdrive=p.itemTime;
  }else p[name]=p.itemTime;
  m.emit('use',p.id,p);
}

// Out-of-play time, splash and re-entry are all driven by the match clock.
export function capsize(m,p,side,force,by=null){
  if(p.out>0||p.shield>0||p.safe>0)return;
  if(m.balance){p.trickAt=p.jumpAt=p.crestAt=-Infinity;p.kickTime=p.lift=0;}
  p.struckBy=by?.id??-1;
  p.out=OUT_TIME;p.fallSide=side<0?-1:1;
  p.fallForce=min(1,max(.1,force));p.fallHeight=p.y;
  const impact=fallImpact(p.fallSide,p.fallForce,p.fallHeight);
  p.sprayAt=OUT_TIME-impact.time;
  p.sprayX=p.x+cos(p.angle)*impact.x+sin(p.angle)*impact.z;
  p.sprayZ=p.z-sin(p.angle)*impact.x+cos(p.angle)*impact.z;
  if(m.b.owner===p.id)release(m,p,true);
  p.vx=p.vz=p.vy=0;p.boost=p.canFlip=false;p.flip=p.kick=0;
  stop(p);p.item='';p.rollTime=p.rollFlash=0;p.rollQueued=false;
  m.emit(by?'knockout':'capsize',p.id,p);
}

function rollContact(m,p,q,nx,nz,closing){
  if(closing<3.5||p.safe>0||q.safe>0)return false;
  const push=broadside(q,p,nx,nz,closing);
  const reaction=broadside(p,q,-nx,-nz,closing);
  function transfer(victim,by,amount){
    if(abs(amount)<.05)return;
    if(victim.shield>0){
      if(!victim.bankHit)m.emit('block',victim.id,victim);
      victim.bankHit=.3;
    }else if(abs(amount)>9) capsize(m,victim,amount,1,by);
    else{
      victim.bankHit=.18;
      rockHull(m,victim,amount);
    }
  }
  transfer(q,p,push);transfer(p,q,reaction);
  return !!(p.out||q.out);
}

// Blows only count along a hull's approach direction. A passing rider who
// happens to graze another craft at speed cannot knock it out from behind.
export function ramContact(m,p,q,nx,nz,closing){
  if(m.balance){
    if(p.id%2===q.id%2||disabled(p)||disabled(q))return false;
    return rollContact(m,p,q,nx,nz,closing);
  }
  if(p.id%2===q.id%2||closing<8.5||disabled(p)||disabled(q))return false;
  function attack(a,x,z){
    const along=a.vx*x+a.vz*z;
    if(a.safe>0)return 0;
    if(a.ram>0&&along>8)return along+16;
    return a.boost&&along>26?along:0;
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
    stop(victim);victim.item='';victim.rollTime=victim.rollFlash=0;victim.rollQueued=false;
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
  const z=s*(m.balance?m.halfZ*.84:m.pitch.z*.7);
  const choices=m.balance?[-.82,.82]:[0,-.36,.36,-.67,.67];
  for(const scale of choices){
    const start=scale*(m.balance?m.halfX:m.pitch.x);
    if(m.reef&&OPEN_REEFS.some(r=>hypot(r.x-start,r.z-z)<r.r+1.6))continue;
    let d=hypot(start-m.b.x,z-m.b.z);
    for(const q of m.ps)if(p!==q&&!q.out)d=min(d,hypot(start-q.x,z-q.z));
    if(d>gap){gap=d;x=start;}
  }
  Object.assign(p,{x,z,y:0,vx:0,vy:0,vz:0,angle:s>0?0:Math.PI,
    tank:max(65,p.tank),turn:0,impact:0,boost:false,empty:false,hitLock:0,
    kick:0,jumpLock:0,flip:0,tumble:0,safe:1.55});
  if(m.balance){
    resetBalance(p);
    p.angle=Math.atan2(x,z);
    p.aimX=-sin(p.angle);p.aimZ=-cos(p.angle);
    p.held=true;p.struckBy=-1;
  }
  m.emit('respawn',p.id,p);
}

function release(m,p,dropped=false){
  const b=m.b;
  b.owner=-1;p.carry=0;
  const speed=dropped?3:m.balance?31+10*turboTransfer(p,p.aimX,p.aimZ):p.boost?75:63;
  b.vx=speed*p.aimX;b.vz=speed*p.aimZ;b.vy=dropped?3:8.3;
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
  b.x=clip(p.x+p.aimX*2.35,m.pitch.x-1.6);b.z=clip(p.z+p.aimZ*2.35,m.pitch.z-2.05);
  b.y=p.y+1.78;b.vx=p.vx;b.vz=p.vz;b.vy=p.vy;b.curve=0;
  if(m.reef)for(const o of OPEN_REEFS){
    // Carry over a buoy rather than teleporting the released sphere inside it.
    if(hypot(b.x-o.x,b.z-o.z)<o.r+1.18)b.y=max(b.y,o.h+1.19);
  }
}

function cpuUse(m,p){
  const d=hypot(m.b.x-p.x,m.b.z-p.z);
  if(m.b.owner===p.id)return p.carry>.54-m.level*.09;
  if(!p.item||p.rollTime>0||p.heldFor<[.8,.46,.25][m.level])return false;
  if(p.item==='turbo')return d>(m.mode===1?19:12)||p.tank<42;
  if(p.item==='magnet'||p.item==='pulse'||p.item==='titan')return d<(m.mode===1?15:9)||p.heldFor>6;
  if(p.item==='ram')return m.ps.some(q=>q.id%2!==p.id%2&&hypot(q.x-p.x,q.z-p.z)<23)||p.heldFor>5;
  return true;
}

export function stepItems(m,dt,inputs=[]){
  if(m.mode===3&&!m.balance)return;
  const ps=m.mode>=2?[m.ps[0]]:m.ps;
  for(const p of ps){
    const control=human(m,p)?inputs[p.id]:null;
    const press=human(m,p)?!!control?.item:cpuUse(m,p);
    const trigger=press&&!p.itemHeld;p.itemHeld=press;
    p.justPressed=trigger&&!p.active&&!p.item;
    p.rollFlash=max(0,p.rollFlash-dt);
    p.safe=max(0,p.safe-dt);
    if(p.out>0){
      p.out=max(0,p.out-dt);
      if(m.balance&&p.sprayAt>0&&p.out<=p.sprayAt){
        p.sprayAt=0;
        m.emit('splash',p.id,{x:p.sprayX,y:0,z:p.sprayZ});
      }
      if(!p.out)respawn(m,p);
      continue;
    }
    if(p.item&&p.rollTime>0){
      if(trigger)p.rollQueued=true;
      spin(m,p,dt);
    }else if(p.item)p.heldFor+=dt;
    const owner=m.b.owner===p.id;
    if(!disabled(p)){
      let dx=control?.x||0,dz=control?.z||0;
      if(usesHelm(m,p)){
        dx=-sin(p.angle);dz=-cos(p.angle);
      }else if(!human(m,p)){
        dx=-p.x;dz=(p.id%2?m.halfZ:-m.halfZ)-p.z;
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
    }else if((trigger||p.rollQueued)&&p.item&&!p.rollTime&&!disabled(p))activate(m,p);
  }
  if(m.balance&&m.mode!==3)advanceCrates(m,dt);
  for(const d of m.drops){
    if(d.wait>0){
      if(m.balance)continue;
      d.wait=max(0,d.wait-dt);
      if(!d.wait)place(m,d,m.drops.indexOf(d));
      continue;
    }
    let near=m.mode===1?2.85:2.45,owner=null;
    for(const p of ps){
      if(disabled(p)||p.item||p.active||p.y>1.8)continue;
      const r=hypot(d.x-p.x,d.z-p.z);
      if(r<near||r===near&&owner&&p.id<owner.id){owner=p;near=r;}
    }
    if(owner){
      if(m.balance)breakCrate(m,d,owner);
      else{d.collectedAt=m.time;d.wait=5.5+3.5*m.random();}
      choose(m,owner,owner.justPressed);
    }
  }
}
