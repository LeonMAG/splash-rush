const {abs,sign,min,max,sin,cos,exp,hypot}=Math;
const radius=1.18,sideLimit=16-radius,endLimit=24-radius;

// Each bank stores a signed compression in speed units. Advancing a damped
// oscillator rotates normal velocity into compression and back. The squared
// sum can only decrease. Tangential motion and the vertical arc are separate.
function advance(b,position,velocity,bank,limit,dt){
  const v=b[velocity],stored=b[bank]||0;
  let x=max(-limit,min(limit,b[position]));
  const side=sign(stored||v);
  if(!side){b[position]=x;return 0;}
  const incoming=side*v;
  if(!stored){
    // Leave ordinary corner shots alone. Slow drifters get closer to the
    // sideline before slowing down. Only integrate contact time in the band.
    const start=limit-min(1.37,.08+incoming/15);
    if(side*(x+v*dt)<=start){b[position]=x+v*dt;return 0;}
    const free=max(0,(start-side*x)/incoming);
    x+=free*v;dt-=free;
  }
  const load=abs(stored),w=min(46,max(15,hypot(incoming,load)/1.28));
  const angle=w*dt,loss=.2,decay=exp(-loss*angle);
  const c=decay*cos(angle),s=decay*sin(angle);
  let speed=incoming*c-load*s,compression=incoming*s+load*c;
  // Integral of the damped normal velocity over this step.
  x+=side*(compression-load-loss*(speed-incoming))/(w*(1+loss*loss));
  if(side*x>=limit&&speed>0){
    // A close-range strike can start inside the stopping distance.
    // Keep the sphere inside and release the remaining energy over time.
    compression=hypot(compression,speed*.8);speed=0;
  }
  b[position]=max(-limit,min(limit,x));
  b[velocity]=side*speed;
  b[bank]=compression>0?side*compression:0;
  return incoming>0&&speed<=0?side:0;
}

// Prediction passes a private ball copy and omits the match. Each bank
// advances exactly once, including the fractional step at water contact.
export function volleyBanks(b,dt,match){
  b.fanCooldown=max(0,(b.fanCooldown||0)-dt);
  const side=advance(b,'x','vx','sideBank',sideLimit,dt);
  advance(b,'z','vz','endBank',endLimit,dt);
  if(side&&!b.fanCooldown){
    b.fanX=side*18.25;
    b.fanZ=max(-18,min(18,12*Math.floor(b.z/12)+6));
    b.fanCooldown=.5;
    match?.emit('fan',-1,b);
  }
}
