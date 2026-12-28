export const OUT_TIME=2.15;
// Metres and seconds in the unbanked craft frame. The leading hip rises
// above the seat before the rider has full forward and lateral velocity.
// The visual rig and the splash emitter must agree on first water contact.
function contactTime(force,height){
  const v=5.5+.95*force;
  return (v+Math.sqrt(v*v+36*(1.16+height)))/18;
}

export function fallImpact(side=1,force=.7,height=0){
  const t=contactTime(force,height);
  return fallPosition(t,side,force,height,{});
}

export function fallPosition(t,side=1,force=.7,height=0,out={}){
  const time=contactTime(force,height);
  const air=Math.min(t,time),wet=Math.max(0,t-time);
  // Smooth release over 0.24 s, then ballistic flight and quadratic drag
  // on horizontal momentum in the water. Position and speed join at impact.
  const travel=air<.24?air*air/.48:air-.12;
  const drift=travel+Math.log1p(16*wet)/16;
  const v=5.5+.95*force;
  out.time=time;
  out.x=side*(3.95+.65*force)*drift;
  out.z=.37-(1.4+1.65*force)*drift;
  // Match entry velocity, then let buoyancy bring the shoulders back up.
  out.y=wet>0?(v-18*time)*wet*Math.exp(-10*wet)-.47*(1-Math.exp(-7*wet))**2
    +.10*Math.sin(wet*10)*(1-Math.exp(-9*wet))*Math.exp(-1.85*wet)
    :1.16+height+air*(v-9*air);
  return out;
}

// Project the animated hip onto the surface so the camera, foam and
// swimming pose use the same local water height, even on a steep breaker.
export function fallTrack(p,out){
  fallPosition(OUT_TIME-p.out,p.fallSide,p.fallForce,p.fallHeight,out);
  const c=Math.cos(p.angle),s=Math.sin(p.angle),{x,z}=out;
  out.x=p.x+c*x+s*z;out.z=p.z-s*x+c*z;
  return out;
}
