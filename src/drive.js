// Inputs are sampled by the 120 Hz match clock. Steering sets a heading.
// Keyboard, touch and bot directions include throttle, analog pads don't.
const {hypot,min,max,exp,cos,sin}=Math;
const unit=v=>max(0,min(1,v));
export const CREST_WINDOW=.1;
export const HOLD_TIME=.25;

export function propel(p,a,dt,speed,cruise,mag){
  const wet=p.y<.03&&p.vy<=0;
  const brake=unit(a.brake||0);
  const pedal=unit(a.throttle??mag);
  const thrust=p.boost?1:pedal;
  const u=-sin(p.angle),v=-cos(p.angle);
  const forward=p.vx*u+p.vz*v,side=p.vx*v-p.vz*u;
  // With the throttle closed the hull glides. Squeezing the other trigger
  // brakes both components of the slide, even while the bars are turned.
  const coast=wet?1.05:.105;
  const brakeDrag=brake*(wet?6.4:.22);
  const grip=p.flip>.2?.35:p.impact>.44?.54:1;
  let next=forward;
  if(thrust>0){
    const target=speed*thrust*(p.boost&&!wet?1.12:1)*(1-brake);
    const rate=wet?(p.boost?3.1:2.08):p.boost?3.55:.23;
    const gain=target<forward&&!wet?.14:rate;
    const pull=(target-forward)*(1-exp(-gain*dt*grip));
    const limit=cruise*dt*(p.boost?2.45:1.26)*grip;
    next+=max(-limit,min(limit,pull));
  }else next*=exp(-coast*dt);
  // A crest landing delivers a short, fuel-free pulse along the bow.
  if(p.kickTime>0){
    const push=min(dt,p.kickTime);
    next+=cruise*.83*push*(1-brake);
    p.kickTime=max(0,p.kickTime-dt);
  }
  next*=exp(-brakeDrag*dt);
  const slip=side*exp(-dt*(brakeDrag+grip*(wet?thrust?4.8:1.65:p.boost?1.95:.18)));
  p.vx=u*next+v*slip;p.vz=v*next-u*slip;
  if(!thrust&&!p.kickTime&&hypot(next,slip)<.12)p.vx=p.vz=0;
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

export function jumpHull(m,p,a,dt){
  const pressed=a.jump&&!p.held;
  const late=pressed&&m.time-p.crestAt<=CREST_WINDOW+1e-8&&p.canFlip;
  const start=pressed&&p.jumpLock<=0&&p.y<.03&&p.vy<=0;
  if(start||late){
    p.canFlip=m.open||m.mode===1;
    p.jumpAt=m.time;
    p.vy=max(8.15,p.vy);
    p.jumpLock=.69;p.kick=.78;p.lift=HOLD_TIME;
    if(late)perfectCrest(m,p);
    else m.emit('jump',p.id,p);
  }
  // Release cuts the jet immediately, never the existing upward momentum.
  if(!a.jump||p.vy<=0)p.lift=0;
  if(p.lift>0){
    p.vy+=min(dt,p.lift)*22;
    p.lift=p.lift>dt+1e-8?p.lift-dt:0;
  }
  return start||late;
}
