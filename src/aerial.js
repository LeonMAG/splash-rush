const {cos,sin,hypot,min,max}=Math;

// Local +Y in world space with the same YXZ rotation as the rendered ski.
export function deckNormal(p){
  const right=sin(p.bank),ahead=-sin(p.pitch)*cos(p.bank);
  const c=cos(p.angle),s=sin(p.angle);
  return {x:right*c-ahead*s,y:cos(p.pitch)*cos(p.bank),z:-right*s-ahead*c};
}

export function endHullThrust(p){
  if(p.dodgeStyle!=='normal')return;
  p.dodgeStyle=null;p.flip=p.kick=0;
}

// Sample the launch direction once. The rider can still change the deck
// angle presented to the ball at impact.
export function secondJump(m,p,a){
  const stats=m.driveStats;
  const normal=m.jumpStyle==='normal';
  let impulse;
  const speed=hypot(p.vx,p.vz);
  p.flipRight=p.flipAhead=0;
  if(normal){
    const n=deckNormal(p);
    p.airX=n.x;p.airLift=n.y;p.airZ=n.z;
    // The projected deck area sets how much of a fast run-up is useful
    // for a cut. A level takeoff stays vertical at any speed.
    const tilt=hypot(n.x,n.z),pace=min(1,speed/stats.boostSpeed);
    impulse=stats.hullThrust+tilt*(stats.hullTiltGain+pace*stats.hullRunUp);
    const ahead=-sin(p.pitch)*cos(p.bank);
    p.scoop=max(0,-ahead);
    // An off-center reaction adds angular momentum. Preserve the existing
    // rotation and let the rider arrest it, without triggering a collision.
    if(!(p.safe>0||p.shield>0)){
      const torque=impulse*stats.hullTorque/(stats.stability||1)*(m.ride==='assist'?.5:1);
      p.bankRate+=sin(p.bank)*torque;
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
