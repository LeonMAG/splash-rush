// Fixed-step hull dynamics. Positive bank puts the rider's right rail down.
// The right stick applies torque in the craft's frame, independently of yaw.
import {endHullThrust} from './aerial.js';
import {CREST_WINDOW,perfectCrest,resetReverse,usesHelm} from './drive.js';
import {crestDistance,crossing,swellY} from './swell.js';

const {sin,cos,abs,min,max,hypot,exp,atan2,sign}=Math;
const clip=(v,r)=>max(-r,min(r,v));
export const LIMIT=62*Math.PI/180;
const PITCH_LIMIT=78*Math.PI/180;
// In the rider's frame right is +X and pulling back raises the bow (+Y).
// Keep the full length outside the ellipse so a HUD can clamp its own dot.
export function attitude(p){
  const x=(p.bank??0)/LIMIT,y=(p.pitch??0)/PITCH_LIMIT;
  return {x,y,risk:hypot(x,y)};
}
export {OUT_TIME} from './ejection.js';
export function resetBalance(p){
  resetReverse(p);
  endHullThrust(p);
  Object.assign(p,{bank:0,bankRate:0,pitch:0,pitchRate:0,landing:0,lean:0,trim:0,
    jumpAt:-Infinity,crestAt:-Infinity,trickAt:-Infinity,lift:0,kickTime:0,
    fallSide:1,fallForce:0,fallHeight:0,bankHit:0,crest:undefined,surf:0,
    crossCrest:undefined,lastVx:undefined,lastVz:undefined,
    turnLoad:0,carve:0,exposure:0,disturbance:0,correction:0,atLimit:0,
    counterTime:0,saved:0,lastWater:undefined,waterSpeed:0,botLean:0,correctAt:0,sprayAt:0});
}

// The steering stick can load a rail, but only a real external impulse
// can cause a fall. The right stick transfers weight on the ski's own axes.
export function rockHull(m,p,impulse){
  if(p.out>0||p.shield>0||p.safe>0)return;
  const roll=impulse*(1+.78*p.exposure-.26*p.carve)/(m.driveStats.stability??1);
  p.bankRate=clip(p.bankRate+roll,10);
  if(abs(roll)>1.65)p.disturbance=.76;
}

function rockPitch(m,p,impulse){
  if(p.out>0||p.shield>0||p.safe>0)return;
  const inertia=(p.titan>0?.6:1)/(m.driveStats.stability??1);
  p.pitchRate=clip(p.pitchRate+impulse*inertia,7);
}

// Only the incoming ball's velocity along the contact normal transfers
// weight. Driving past a stationary ball cannot launch the rider.
export function ballRoll(m,p,b,nx,nz){
  const incoming=-b.vx*nx-b.vz*nz;
  if(incoming<14||p.bankHit>0||p.shield>0||p.safe>0)return;
  const ahead=-nx*sin(p.angle)-nz*cos(p.angle);
  rockPitch(m,p,-ahead*min(4.5,(incoming-14)*.145));
  const side=-nx*cos(p.angle)+nz*sin(p.angle);
  if(abs(side)<.35)return;
  const force=min(5.5,(incoming-14)*.185)*side*(p.titan>0?.6:1);
  rockHull(m,p,force);
  p.bankHit=.16;
}

function setStick(p,a,cpu,assisted,wet,target){
  // Share one stick's travel between the axes, including keyboard diagonals.
  const x=Number.isFinite(a.lean)?a.lean:0,y=Number.isFinite(a.trim)?a.trim:0;
  const scale=(assisted?.45:1)/max(1,hypot(x,y));
  p.trim=cpu||assisted&&wet?0:y*scale;
  if(cpu)p.lean=wet||p.disturbance?p.botLean:0;
  else if(assisted&&p.correction)p.lean=.41*p.correction;
  else if(assisted&&wet)p.lean=.38*target;
  else p.lean=x*scale;
}

function readLean(m,p,a,dt,speed,wet){
  const cpu=p.id!==0&&!(p.id===1&&m.local);
  if(cpu&&m.time>=p.correctAt){
    p.correctAt=m.time+[.31,.2,.125][m.level];
    const lean=-(p.bank+.17*p.bankRate)*[.6,1.18,1.65][m.level];
    p.botLean=clip(lean+(p.disturbance?0:p.turnLoad*[.1,.24,.46][m.level]),.92);
  }
  const pace=max(0,min(1,(speed/m.driveStats.cruise-.29)/.74));
  const target=wet?clip(p.turn*1.72,1)*pace:0;
  const rate=abs(target)>abs(p.turnLoad)?23:6.4;
  p.turnLoad+=(target-p.turnLoad)*(1-exp(-rate*dt));
  setStick(p,a,cpu,m.ride==='assist'&&usesHelm(m,p),wet,target);
  const inside=sign(p.turnLoad)*p.lean;
  const commitment=max(0,min(1,(inside-.1)/.60));
  p.carve=wet&&p.turn*p.lean>0?abs(p.turnLoad)*commitment:0;
  p.exposure=abs(p.turnLoad)*(1-.88*commitment);
}

// On release, the righting torque brings the hull back towards its flight
// path. Full deflection can invert it. Crossing the landing limit in the
// air is recoverable until the hull actually meets the next surface.
function airRate(p,angle,rate,input,limit,level,dt){
  // Let angular momentum carry the deck for the first part of the jump.
  // Countersteering bites immediately, even before the roll reverses.
  const reaction=p.dodgeStyle==='normal'?min(1,p.flip/.26):0;
  const counter=angle*input<0?abs(input):0;
  const drift=reaction*(1-counter);
  const target=input*limit-angle*level*(1-.82*abs(input))*(1-.65*drift);
  const response=17-11*drift+6*counter*reaction;
  return rate+(clip(target,limit)-rate)*(1-exp(-response*dt));
}

function airBank(p,stats,dt){
  p.bankRate=airRate(p,p.bank,p.bankRate,p.lean,stats.airRoll??4.8,stats.airRighting??4.6,dt);
  p.bank=clip(p.bank+p.bankRate*dt,Math.PI);
}

function airPitch(p,stats,dt,path){
  p.pitchRate=airRate(p,p.pitch-path,p.pitchRate,-p.trim,stats.airPitch??4.1,stats.airRighting??4.6,dt);
  p.pitch=clip(p.pitch+p.pitchRate*dt,Math.PI);
}

function steerJet(p,stats,dt,cs,sn,speed){
  // Keep the jet's horizontal momentum budget and divert thrust towards
  // the low rail. Even a vertical bow cannot cancel 22 m/s² of gravity.
  const thrust=p.dodgeStyle==='normal';
  const bank=thrust?p.lean*(.65+.35*abs(sin(p.bank))):sin(p.bank)*abs(p.lean);
  const strafe=bank*(stats.airStrafe??16)*dt;
  if(strafe&&speed){
    const vx=p.vx+cs*strafe,vz=p.vz-sn*strafe;
    const scale=speed/max(speed,hypot(vx,vz));
    p.vx=vx*scale;p.vz=vz*scale;
  }
  const pitch=thrust?-p.trim*(.65+.35*abs(sin(p.pitch))):sin(p.pitch)*abs(p.trim);
  p.vy+=pitch*clip(stats.airLift??8,11)*dt;
}

// Classic shares the SR-18 jet and right-stick controls. Its pool has
// no breaker impulses or ejection rule, so every landing self-rights.
export function classicAir(p,a,stats,dt,m){
  if(p.y===0&&p.vy===0){
    p.trim=p.lean=p.pitchRate=p.bankRate=0;
    const level=exp(-dt*13);
    p.bank*=level;p.pitch*=level;
    return;
  }
  const cpu=m&&p.id!==0&&!(p.id===1&&m.local);
  setStick(p,a,cpu,m?.ride==='assist'&&usesHelm(m,p),false,0);
  const cs=cos(p.angle),sn=sin(p.angle);
  const front=-sn*p.vx-cs*p.vz;
  if(p.boost)steerJet(p,stats,dt,cs,sn,hypot(p.vx,p.vz));
  airBank(p,stats,dt);
  airPitch(p,stats,dt,clip(atan2(p.vy,max(12,abs(front)))*.62,.49));
}

function resolveRoll(m,p,dt,heel,protectedHull){
  p.saved=max(0,p.saved-dt);
  if(protectedHull){
    p.bank*=exp(-dt*13);p.bankRate=p.exposure=0;
    p.correction=p.counterTime=p.atLimit=p.disturbance=0;
    return false;
  }
  // Keep the existing rescue window if a breaker or collision threw
  // the rider off balance. A voluntary aerial bank has no such timer.
  if(p.y>0&&!p.disturbance&&!p.atLimit&&!p.correction){
    airBank(p,m.driveStats,dt);
    return false;
  }
  const was=p.correction;
  const counter=was*p.lean>.28;
  // A fast turn pushes weight onto the outside rail. Lean into it to
  // cut through the water. A corrective input also damps an active wobble.
  const torque=16.5*p.lean-12.8*p.turnLoad+15*heel;
  const damping=counter&&p.bankRate*was<0?9.8:5.3;
  const assist=counter&&p.disturbance>0?12*p.lean:0;
  p.bankRate=clip(p.bankRate+dt*(torque+assist-21*p.bank-damping*p.bankRate),10);
  p.bank+=dt*p.bankRate;
  if(p.disturbance>0||p.atLimit>0){
    p.disturbance=max(0,p.disturbance-dt);
    const predicted=p.bank+.16*p.bankRate;
    if(abs(predicted)>.69&&(!was||sign(predicted)===was)){
      p.correction=-sign(predicted);p.counterTime=0;
      m.emit('unsteady',p.id,p);
    }
    if(counter)p.counterTime+=dt*abs(p.lean);
    // Briefly catch the rail at the waterline. The direct turbo knockout
    // follows its own contact path and deliberately bypasses this grace.
    if(abs(p.bank)>=LIMIT||p.atLimit>0){
      p.atLimit+=dt;
      p.bank=clip(p.bank,LIMIT);
      if(counter&&p.counterTime>.04&&p.bankRate*was>0)p.atLimit=0;
      else if(p.atLimit>=.155)return true;
    }
  }else if(abs(p.bank)>.80){
    p.bank=clip(p.bank,.80);
    if(p.bankRate*p.bank>0)p.bankRate=0;
  }
  if(p.correction&&!p.atLimit&&(!p.disturbance||p.bank*p.correction>-.29&&p.bankRate*p.correction>0)){
    if(p.counterTime>.045&&p.saved<=0){
      p.saved=.52;
      m.emit('righted',p.id,p);
    }
    // A held recovery input must not trigger the opposite cue on rebound.
    // The next wave or strike can immediately disturb the hull again.
    p.disturbance=p.counterTime=p.correction=0;
  }
  return false;
}

// Sample each rail and the two ends of the hull. The visual ripples are
// deliberately excluded. Only the same travelling swell used by the game
// may deliver energy to a rider.
export function rideHull(m,p,a,dt){
  const t=m.time,cs=cos(p.angle),sn=sin(p.angle);
  const x=p.x,z=p.z,front=-sn*p.vx-cs*p.vz,speed=hypot(p.vx,p.vz);
  const stats=m.driveStats;
  // Project collision deceleration in the current hull frame. A change of
  // heading alone cannot create a pitch impulse. Smaller ball impulses
  // already enter through ballRoll at the moment of contact.
  if(p.impact>0&&p.lastVx!==undefined){
    const delta=front+sn*p.lastVx+cs*p.lastVz;
    if(abs(delta)>5)rockPitch(m,p,clip(.19*delta,4.2));
  }
  p.lastVx=p.vx;p.lastVz=p.vz;
  const ocean=m.map==='storm',lake=m.map==='lagoon';
  const w=m.wave;
  const height=(right,forward)=>swellY(x+cs*right-sn*forward,z-sn*right-cs*forward,t,w,m.map);
  const water=height(0,0),bow=height(0,1.3),aft=height(0,-1.3);
  const slope=atan2(bow-aft,2.6);
  const heel=atan2(height(-.72,0)-height(.72,0),1.44);
  const last=p.lastWater??water;
  const rise=clip((water-last)/dt,14);
  const climb=p.waterSpeed;
  p.lastWater=water;
  p.waterSpeed+=(rise-climb)*(1-exp(-dt*16));
  p.surf=max(0,p.surf-dt);
  p.landing*=exp(-dt*8);
  p.bankHit=max(0,p.bankHit-dt);
  const d=crestDistance(x,z,t),old=p.crest;
  p.crest=d;
  const grace=t<m.breakerGrace;
  const passing=w&&!lake&&!grace&&old!==undefined&&abs(d-old)<3&&
    ((old>0&&d<=0)||(old<0&&d>=0));
  const packet=crossing(p,x,z,t,w,m.map);
  const protectedHull=p.shield>0||p.safe>0;
  const onWater=p.y===0&&p.vy===0;
  readLean(m,p,a,dt,speed,onWater);
  if(passing||packet&&w&&!lake&&!grace&&water>.32){
    // Beam seas hit harder than a bow-on approach. An early manual jump
    // clears the lip. Heading against the breaker yields the highest arc.
    const beam=passing?clip(-sn-.38*cs*cos(.119*x+.41*t)+.26*cs*sin(.22*x-.18*t),1):
      cs*packet.nx-sn*packet.nz;
    const strength=passing?1:packet.strength;
    if(onWater){
      rockHull(m,p,beam*strength*(ocean?7.4:2.7)*(p.titan>0?.68:1));
      const head=passing?cs:sn*packet.nx+cs*packet.nz;
      rockPitch(m,p,head*strength*(ocean?1.5:.65));
    }
    if(!onWater&&speed>4&&water>.32&&t-p.jumpAt<=CREST_WINDOW+1e-8){
      perfectCrest(m,p);
    }else if(!onWater){
      p.surf=1.1;p.tank=min(100,p.tank+25);
      m.emit('surf',p.id,p);
    }else if(speed>4&&water>.32){
      const approach=passing?(d-old)/dt:p.vx*packet.nx+p.vz*packet.nz-packet.speed;
      const cross=min(1,abs(approach)/24);
      const launch=((ocean?3.8:2.45)+.105*min(32,speed)+.12*max(0,climb)+cross)*Math.sqrt(strength);
      p.crestAt=t;p.vy=min(10,launch);p.canFlip=true;p.jumpLock=.23;p.surf=.72;
      p.pitchRate+=.83;
      m.emit('surf',p.id,p);
    }
  }
  if(p.y>0||p.vy!==0){
    if(p.boost&&!protectedHull)steerJet(p,stats,dt,cs,sn,speed);
    // y is the usable clearance above the local surface. Integrate the
    // airborne trajectory in world space so the falling wave cannot pull
    // a jumping craft down with it.
    // A fast-rising lip can overtake a hull on the first few ticks.
    // Ride the ramp until the jet clears it instead of landing twice.
    p.y+=last-water+dt*(p.vy-11*dt);
    if(p.vy>0&&Number.isFinite(p.jumpAt))p.y=max(p.y,.045);
    p.vy-=22*dt;
    if(p.y<=0){
      const hit=max(0,rise-p.vy);
      p.landing=min(1,hit/12);
      if(!grace)rockHull(m,p,clip(heel*hit*.25,2.8));
      p.pitchRate-=p.landing*1.35;
      p.y=p.vy=0;p.canFlip=false;p.lift=0;p.jumpLock=.1;
      endHullThrust(p);
      p.crestAt=p.jumpAt=-Infinity;
      if(!protectedHull&&!p.atLimit&&attitude(p).risk>=1){
        p.trickAt=-Infinity;
        return true;
      }
      if(Number.isFinite(p.trickAt)){
        p.trickAt=-Infinity;
        p.kickTime=.32;
        m.emit('landBoost',p.id,p);
      }
      m.emit('splash',p.id,p);
    }
  }
  const path=clip(atan2(p.vy,max(12,abs(front)))*.62,.49);
  if(p.y>0&&!protectedHull){
    airPitch(p,stats,dt,path);
  }else{
    // The full waterline resists fore/aft rotation much more strongly
    // than the short span between the rails resists roll.
    const trim=protectedHull?0:p.trim*(stats.waterTrim??.22);
    const goal=p.y>0?path:clip(slope*.76+.045*min(1,speed/19)-p.landing*.14-trim,.55);
    p.pitchRate=clip(p.pitchRate+dt*(105*(goal-p.pitch)-15*p.pitchRate),4);
    p.pitch=clip(p.pitch+p.pitchRate*dt,.65);
  }
  return resolveRoll(m,p,dt,grace||p.y>.03?0:heel,protectedHull);
}

// Roll impulse along the receiving craft's lateral axis. A hard T-bone
// requires actual forward velocity, boost and a nearly square approach.
export function broadside(victim,by,nx,nz,closing){
  const lateral=nx*cos(victim.angle)-nz*sin(victim.angle);
  const along=by.vx*nx+by.vz*nz;
  const heading=-sin(by.angle)*nx-cos(by.angle)*nz;
  const normalSpeed=min(closing,along);
  if(victim.safe>0||by.safe>0||normalSpeed<3.5)return 0;
  const exposed=abs(lateral)>.915&&heading>.89&&along>.90*hypot(by.vx,by.vz);
  const deadOn=exposed&&(by.boost&&normalSpeed>=28||by.ram>0&&normalSpeed>=12);
  if(deadOn)return sign(lateral)*10;
  if(victim.bankHit>0)return 0;
  const gain=(by.ram>0?1.45:by.boost?1.16:1)*(victim.titan>0?.60:1);
  return clip(lateral*(normalSpeed-3)*.255*gain,7.6);
}
