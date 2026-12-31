// Both shots borrow the momentum of a real bow contact. The direction is
// relative to the rider at commitment, even with ball cam looking sideways.
const {sin,cos,hypot,min,max,abs}=Math;
const unit=x=>max(0,min(1,x));
function ramp(x,a,b){
  const t=unit((x-a)/(b-a));
  return t*t*(3-2*t);
}

// Read the input on the click tick. p.lean is still the previous tick's
// sample here. Save a heading, not a goal or ball position.
export function setAirShot(m,p,a){
  p.shot=null;
  if(m.shotStyle!=='combo'||p.correction||p.disturbance>0)return;
  const x=a.lean||0,y=a.trim||0;
  const stick=hypot(x,y);
  if(stick<.10)return;
  const lean=x/max(1,stick);
  // A prepared bank extends the cut. Centering sideways and pushing
  // fore/aft asks for a straight strike with the normal bow pitch.
  const roll=hypot(p.bank,p.pitch);
  const rail=roll?p.bank*sin(roll)/roll:0;
  const load=unit(Math.sign(lean)*rail/.62);
  const angle=p.angle-lean*(.435+.105*load);
  p.shot={x:-sin(angle),z:-cos(angle)};
}

// Blend directions only after the bow, current and natural spin have been
// resolved. Steep glances still glance. A 50:50 never enters this function.
export function directShot(m,p,nx,nz,ax,az,approach){
  if(m.shotStyle==='free'||(p.id!==0&&!(m.local&&p.id===1))||
     p.correction||p.disturbance>0||p.pulse>0||p.titan>0)return;
  const nose=-nx*sin(p.angle)-nz*cos(p.angle);
  const contact=ramp(nose,.54,.88)*ramp(approach,2,9);
  if(!contact)return;
  let x,z,weight,style;
  if(p.y>0&&p.flip>0&&p.shot&&m.shotStyle==='combo'){
    // Full control through 100 ms, fading back to free flight by 220 ms.
    ({x,z}=p.shot);
    weight=.86*(1-ramp(.46-p.flip,.10,.22));
    style='air';
  }else if(p.y===0&&p.lean*p.bank>0&&m.ride!=='assist'){
    // On water the lowered rail must actually load. A last-frame flick,
    // a passive swell, or counter-steering a wobble earns no guided pass.
    const load=ramp(abs(p.bank),.035,.38);
    const angle=p.angle-.29*p.lean*(.55+.45*load);
    x=-sin(angle);z=-cos(angle);
    weight=.68*load*ramp(abs(p.lean),.08,.46);
    style='rail';
  }else return;
  weight*=contact*ramp(nx*x+nz*z,.18,.60);
  if(!weight)return;
  const inv=1/(hypot(ax,az)||1);
  return {x:ax*inv*(1-weight)+x*weight,z:az*inv*(1-weight)+z*weight,weight,style};
}
