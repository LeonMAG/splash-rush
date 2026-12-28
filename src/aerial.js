const {cos,sin,hypot,min,max}=Math;

// Sample the local axes once, on the second press. Steering while the
// hull spins cannot change a kick already in flight.
export function secondJump(m,p,a){
  const stats=m.driveStats;
  const normal=m.jumpStyle==='normal';
  let right,ahead,up,impulse=stats.doubleLift;
  p.flipRight=p.flipAhead=0;
  if(normal){
    // Local +Y after yaw, pitch and negative bank, in that order (YXZ).
    right=sin(p.bank);
    ahead=-sin(p.pitch)*cos(p.bank);
    up=cos(p.pitch)*cos(p.bank);
  }else{
    const x=a.lean||0,y=a.trim||0;
    const magnitude=hypot(x,y);
    const weight=min(1,magnitude);
    if(magnitude>.08){
      p.flipRight=x/magnitude;p.flipAhead=y/magnitude;
    }
    right=p.flipRight*weight;ahead=p.flipAhead*weight;
    up=1-.36*weight;
    impulse=stats.flipSpeed*(p.boost?1.12:1);
  }
  const c=cos(p.angle),s=sin(p.angle);
  p.airX=right*c-ahead*s;p.airZ=-right*s-ahead*c;
  p.airLift=up;
  p.scoop=max(0,-ahead);
  p.beforeKickX=p.vx;p.beforeKickZ=p.vz;
  const limit=max(hypot(p.vx,p.vz),(p.overdrive>0?stats.overdriveSpeed:stats.boostSpeed)*1.12);
  p.vx+=p.airX*impulse;p.vz+=p.airZ*impulse;
  const ratio=limit/max(limit,hypot(p.vx,p.vz));
  p.vx*=ratio;p.vz*=ratio;
  // A roll needs time to complete even when triggered on descent.
  // Normal thrust can deliberately dive or skim the surface.
  p.vy=normal?p.vy+up*impulse:max(0,p.vy)+up*stats.doubleLift;
  p.vy=min(stats.maxAirSpeed,p.vy);
  p.dodgeStyle=m.jumpStyle;
  p.lift=0;p.canFlip=false;p.flip=.46;p.kick=.51;p.hitLock=0;
  m.emit('dodge',p.id,p);
}
