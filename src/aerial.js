import {setAirShot} from './shot-control.js';

const {cos,sin,hypot,min,max}=Math;

// Bank and pitch form a single rotation about (pitch, 0, -bank).
// A held diagonal therefore makes one turn about a slanted axis.
export function deckScale(bank,pitch){
  const angle=hypot(bank,pitch);
  return angle>1e-8?sin(angle)/angle:1;
}

export function deckNormal(p){
  const scale=deckScale(p.bank,p.pitch);
  const right=p.bank*scale,ahead=-p.pitch*scale;
  const c=cos(p.angle),s=sin(p.angle);
  return {x:right*c-ahead*s,y:cos(hypot(p.bank,p.pitch)),z:-right*s-ahead*c};
}

export function endHullThrust(p){
  if(p.dodgeStyle!=='normal')return;
  p.dodgeStyle=null;p.flip=p.kick=0;
}

// Sample the launch direction once. The rider can still change the deck
// angle presented to the ball at impact.
export function secondJump(m,p,a){
  const stats=m.driveStats;
  setAirShot(m,p,a);
  const normal=m.jumpStyle==='normal';
  let impulse;
  const speed=hypot(p.vx,p.vz);
  p.flipRight=p.flipAhead=0;
  // A continuous weight shift accelerates the rider's current rotation.
  // Reserve the single automatic trick for a new flick on the second tap.
  const held=p.lean*(a.lean||0)+p.trim*(a.trim||0);
  const from=hypot(p.lean,p.trim),to=hypot(a.lean||0,a.trim||0);
  p.manualSpin=from>.08&&to>.08&&held>.5*from*to&&m.ride!=='assist';
  p.secondSpin=true;
  if(normal){
    const n=deckNormal(p);
    p.airX=n.x;p.airLift=n.y;p.airZ=n.z;
    // The projected deck area sets how much of a fast run-up is useful
    // for a cut. A level takeoff stays vertical at any speed.
    const tilt=hypot(n.x,n.z),pace=min(1,speed/stats.boostSpeed);
    impulse=stats.hullThrust+tilt*(stats.hullTiltGain+pace*stats.hullRunUp);
    const ahead=-p.pitch*deckScale(p.bank,p.pitch);
    p.scoop=max(0,-ahead);
    // An off-center reaction adds angular momentum. Preserve the existing
    // rotation and let the rider arrest it, without triggering a collision.
    if(!(p.safe>0||p.shield>0)){
      const torque=impulse*stats.hullTorque/(stats.stability||1)*(m.ride==='assist'?.5:1);
      p.bankRate+=p.bank*deckScale(p.bank,p.pitch)*torque;
      p.pitchRate-=ahead*torque*.74;
    }
  }else{
    const x=a.lean||0,y=a.trim||0;
    const magnitude=hypot(x,y);
    const weight=min(1,magnitude);
    if(magnitude>.08){
      p.flipRight=x/magnitude;p.flipAhead=y/magnitude;
    }
    const right=p.flipRight*weight,ahead=p.flipAhead*weight;
    const c=cos(p.angle),s=sin(p.angle);
    p.airX=right*c-ahead*s;p.airZ=-right*s-ahead*c;
    p.airLift=1-.36*weight;
    p.scoop=max(0,-ahead);
    impulse=stats.flipSpeed*(p.boost?1.12:1);
  }
  p.beforeKickX=p.vx;p.beforeKickY=p.vy;p.beforeKickZ=p.vz;
  const limit=max(speed,(p.overdrive>0?stats.overdriveSpeed:stats.boostSpeed)*1.12);
  p.vx+=p.airX*impulse;p.vz+=p.airZ*impulse;
  const ratio=limit/max(limit,hypot(p.vx,p.vz));
  p.vx*=ratio;p.vz*=ratio;
  // A roll needs time to complete even when triggered on descent.
  // Normal thrust can deliberately dive or skim the surface.
  p.vy=normal?p.vy+p.airLift*impulse:max(0,p.vy)+p.airLift*stats.doubleLift;
  p.vy=min(stats.maxAirSpeed,p.vy);
  p.dodgeStyle=m.jumpStyle;
  p.lift=0;p.canFlip=false;p.flip=.46;p.kick=.51;p.hitLock=0;
  m.emit('dodge',p.id,p);
}
