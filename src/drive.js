// Inputs are sampled by the 120 Hz match clock. Map steering requests a
// heading. The solo helm requests a turn rate with a separate throttle.
import {deckNormal} from './aerial.js';

const {hypot,min,max,exp,cos,sin}=Math;
const unit=v=>max(0,min(1,v));
export const CREST_WINDOW=.1;
export const HOLD_TIME=.25;

export function usesHelm(m,p){
  return m.inertia&&!m.local&&p.id===0&&(m.ride==='manual'||m.ride==='assist');
}

export function turnHelm(p,x,dt,stats){
  // Give small corrections more travel around centre. No yaw filter:
  // releasing or reversing the bars changes the bow on the very next tick.
  const bar=max(-1,min(1,x??0));
  p.turn=bar*(.42+.58*bar*bar);
  const pace=unit(hypot(p.vx,p.vz)/stats.topSpeed);
  const yaw=-p.turn*dt*stats.helmRate*(1-stats.helmTaper*pace);
  p.angle+=yaw;
  return yaw;
}

export function resetReverse(p){
  p.reverseHold=0;p.reversing=false;
}

// Count only deliberate brake pressure while nearly stationary. Check the
// entire slide, since a boat skidding sideways can have zero forward speed.
function reverseGear(p,dt,stats,forward,side){
  const pace=hypot(forward,side);
  // A following wave can carry an engaged hull faster than its motor.
  // A rebound into forward motion puts the brake back in charge.
  if(p.y!==0||p.vy!==0||p.impact>0||p.flip>0||p.kickTime>0||
    (p.reversing?forward:pace)>.25){
    resetReverse(p);
  }else if(!p.reversing){
    p.reverseHold=min(stats.reverseDelay,(p.reverseHold??0)+dt);
    p.reversing=p.reverseHold>=stats.reverseDelay&&pace<.12;
  }
}

function limitAirSpeed(p,stats,before){
  const limit=max(before,(p.overdrive>0?stats.overdriveSpeed:stats.boostSpeed)*1.12);
  const speed=hypot(p.vx,p.vz);
  if(speed>limit){p.vx*=limit/speed;p.vz*=limit/speed;}
}

export function propel(p,a,dt,speed,stats,mag,yaw,helm=false){
  const {cruise}=stats;
  const wet=p.y<.03&&p.vy<=0;
  const brake=unit(a.brake||0);
  const pedal=unit(a.throttle??(helm?0:mag));
  const thrust=p.boost?1:pedal;
  const grip=p.flip>.2?.35:p.impact>.44?.54:1;
  // Rotate a fraction of the existing velocity into the turn before
  // resolving slip. Orthogonal rotation adds no kinetic energy.
  const carving=p.carve>0&&yaw*p.lean<0;
  if(wet&&yaw&&(helm||carving)){
    const arc=carving?yaw*stats.carve*p.carve*grip:0;
    const rotation=helm?yaw*stats.helmGrip*grip+(1-stats.helmGrip)*arc:
      max(-3.2*dt,min(3.2*dt,arc));
    const c=cos(rotation),s=sin(rotation),vx=p.vx;
    p.vx=vx*c+p.vz*s;
    p.vz=p.vz*c-vx*s;
  }
  const u=-sin(p.angle),v=-cos(p.angle);
  const forward=p.vx*u+p.vz*v,side=p.vx*v-p.vz*u;
  // A held boost request still blocks reverse when the tank is empty
  // or hard braking has suppressed the boost itself.
  if((helm||a.controllerBrake)&&brake>=.08&&!thrust&&!a.boost)reverseGear(p,dt,stats,forward,side);
  else if(p.reverseHold)resetReverse(p);
  // With the throttle closed the hull glides. Braking
  // brakes both components of the slide, even while the bars are turned.
  const coast=wet?stats.coastDrag:.105;
  const brakeDrag=brake*(wet?stats.brakeDrag:.22);
  let next=forward;
  if(p.reversing){
    const target=-stats.topSpeed*stats.reverseRatio*brake;
    next+=(target-forward)*(1-exp(-stats.reverseRate*dt));
  }else if(thrust>0){
    const base=speed*thrust*(p.boost&&!wet?1.12:1)*(1-brake);
    // Keep fine low-speed control through half throttle. Above halfway
    // another band progressively opens, reaching cruise at 75% on SR-18.
    const extra=p.boost?0:(stats.topSpeed-cruise)*max(0,2*thrust-1)*(1-brake);
    const target=wet||p.boost?base+extra:min(base+extra,max(forward,cruise));
    const rate=wet?(p.boost?3.1:2.08):p.boost?3.55:.23;
    const gain=target<forward&&!wet?.14:rate;
    let pull;
    if(wet&&extra>0&&target>forward){
      // Stay on the heavy launch curve, then use diminishing thrust on
      // long straights. No timer to bank by idling, braking or jumping.
      const launch=(base-forward)*(1-exp(-rate*dt*grip));
      const runUp=(target-forward)*(1-exp(-stats.runUp*dt*grip));
      pull=max(launch,runUp);
    }else pull=(target-forward)*(1-exp(-gain*dt*grip));
    // Closing a reverse slide uses the brake before forward run-up.
    const braking=wet&&helm&&forward<0;
    const limit=cruise*dt*(p.boost||braking?stats.boostAcceleration:stats.acceleration)*grip;
    next+=max(-limit,min(limit,pull));
  }else next*=exp(-coast*dt);
  // A crest landing delivers a short, fuel-free pulse along the bow.
  if(p.kickTime>0){
    const push=min(dt,p.kickTime);
    next+=cruise*.83*push*(1-brake);
    p.kickTime=max(0,p.kickTime-dt);
  }
  if(!p.reversing)next*=exp(-brakeDrag*dt);
  const waterDrag=helm?(thrust?6.6:4.7):(thrust?4.8:1.65);
  // During a deck launch keep the tangential drift when the jet fires.
  // Limit total speed, so rotating the bars cannot stack sideways thrust.
  const drifting=p.dodgeStyle==='normal'&&p.y>0;
  const jetDrag=drifting?stats.hullJetDrag:1.95;
  const slip=side*exp(-dt*(brakeDrag+grip*(wet?waterDrag:p.boost?jetDrag:.18)));
  p.vx=u*next+v*slip;p.vz=v*next-u*slip;
  if(drifting||p.launchAxis)limitAirSpeed(p,stats,hypot(forward,side));
  if(!thrust&&!p.reversing&&!p.kickTime&&hypot(next,slip)<.12)p.vx=p.vz=0;
}

export function perfectCrest(m,p){
  p.crestAt=p.jumpAt=-Infinity;
  // A precision jump also earns the normal airborne surf refill.
  p.tank=min(100,p.tank+25);
  p.surf=1.1;
  p.trickAt=m.time;
  p.vy=max(p.vy,8.5)+1.2;
  p.pitchRate+=.55;
  m.emit('perfect',p.id,p);
}

// Sample the wet deck once, before the airborne controls change it. Ignore
// normal cruising trim and let water support part of an angled takeoff.
function launchAxis(m,p){
  if(p.id!==0&&!(m.local&&p.id===1))return null;
  // The bow dips as the hull settles after a landing. A follow-up
  // hop with no trim input should not inherit that passive forward kick.
  const normal=deckNormal(p.landing>.01&&!p.trim?{bank:p.bank,pitch:0,angle:p.angle}:p);
  const tilt=hypot(normal.x,normal.z);
  const neutral=.065;
  if(tilt<=neutral)return null;
  const horizontal=unit(m.driveStats.jumpTilt)*(tilt-neutral)/(1-neutral);
  const scale=horizontal/tilt;
  return {x:normal.x*scale,y:Math.sqrt(max(0,1-horizontal*horizontal)),z:normal.z*scale};
}

// Divide one impulse between lift and travel. Never redirect momentum
// supplied by a wave, or let a held jet stack speed above the boost cap.
function liftHull(p,stats,impulse){
  const axis=p.launchAxis;
  if(!axis){p.vy+=impulse;return;}
  const speed=hypot(p.vx,p.vz);
  p.vx+=axis.x*impulse;
  p.vy+=axis.y*impulse;
  p.vz+=axis.z*impulse;
  limitAirSpeed(p,stats,speed);
}

export function jumpHull(m,p,a,dt){
  const pressed=a.jump&&!p.held;
  const late=pressed&&m.time-p.crestAt<=CREST_WINDOW+1e-8&&p.canFlip;
  const grounded=p.y===0&&p.vy===0;
  if(grounded)p.launchAxis=null;
  const start=pressed&&p.jumpLock<=1e-8&&grounded;
  if(start||late){
    p.canFlip=true;
    p.jumpAt=m.time;
    const superJump=p.active==='spring'&&p.itemTime>0;
    p.launchAxis=launchAxis(m,p);
    liftHull(p,m.driveStats,max(0,m.driveStats.jumpSpeed-p.vy));
    if(superJump){
      liftHull(p,m.driveStats,m.driveStats.jumpBonus);
      p.active='';p.spring=p.itemTime=0;
      m.emit('spring',p.id,p);
    }
    p.jumpLock=.69;p.kick=.78;p.lift=HOLD_TIME;
    if(late)perfectCrest(m,p);
    else m.emit('jump',p.id,p);
  }
  // Release cuts the jet immediately, never the existing upward momentum.
  if(!a.jump||p.vy<=0)p.lift=0;
  if(p.lift>0){
    // A wave can already have supplied most of the takeoff velocity.
    const jet=Number.isFinite(p.trickAt)?27:m.driveStats.jumpJet;
    liftHull(p,m.driveStats,min(dt,p.lift)*jet);
    p.lift=p.lift>dt+1e-8?p.lift-dt:0;
  }
  return start||late;
}
