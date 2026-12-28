import {OPEN} from './pitch.js';
const {abs,sign,hypot,max,min}=Math;
const R=1.18,inside=OPEN.corner-R;
// Width of the capsule that protrudes beyond the inset at z = goal - R.
const frame=Math.sqrt((R+OPEN.post)**2-R*R);

// A passive air cushion around the inset of the pitch. The normal follows
// each rounded corner continuously. The post and crossbar capsules remain
// solid Jolt bodies. Leave their entire contact zone open to shots.
function bank(m,dt){
  const b=m.b,x=abs(b.x),z=abs(b.z);
  const u=x-(OPEN.x-OPEN.corner),v=z-(OPEN.z-OPEN.corner);
  let nx=0,nz=0,gap;
  if(u>0&&v>0){
    const d=hypot(u,v);
    nx=sign(b.x)*u/d;nz=sign(b.z)*v/d;gap=inside-d;
  }else if(u>v){
    nx=sign(b.x);gap=OPEN.x-R-x;
  }else{
    // Trust the solver on the way in, then allow only a shot through
    // the actual mouth to pass the baseline inset.
    const extra=dt&&!b.compression?frame:0;
    if(x<OPEN.mouth+extra&&b.y<OPEN.bar+extra){
      b.compression=0;return;
    }
    nz=sign(b.z);gap=OPEN.z-R-z;
  }
  const outward=b.vx*nx+b.vz*nz;
  if(!dt){
    // Last line of defense for teleports, carries, very fast glancing
    // contacts and shots originating against the wall. Store the remaining
    // normal momentum so the next frames can release it progressively.
    if(gap<0){
      b.x+=nx*gap;b.z+=nz*gap;
      if(outward>0&&b.owner<0){
        b.vx-=nx*outward;b.vz-=nz*outward;
        b.compression=hypot(b.compression||0,outward*.72);
        flash(m,nx);
      }
    }
    return;
  }
  // Start braking a hard shot earlier. A resting or retreating ball never
  // acquires energy just because it is close to a rotor.
  const stored=b.compression||0;
  if(!stored&&(outward<=0||gap>.13+outward/13))return;
  // Closed-form damped oscillator in (normal speed, compression speed)
  // coordinates. Rotation preserves their squared sum, damping removes
  // energy and the tangential and vertical velocities stay untouched.
  const w=max(13,min(42,outward/max(.01,gap)));
  const decay=Math.exp(-.157*w*dt);
  const c=Math.cos(w*dt)*decay,s=Math.sin(w*dt)*decay;
  const normal=c*outward-s*stored;
  b.compression=max(0,s*outward+c*stored);
  b.vx+=nx*(normal-outward);b.vz+=nz*(normal-outward);
  if(outward>0&&normal<=0)flash(m,nx);
}

function flash(m,nx){
  const b=m.b;
  b.curve*=-.46;
  if(abs(nx)<.5||b.fanCooldown>0)return;
  b.fanX=sign(nx)*(OPEN.x+2);
  b.fanZ=max(-72,min(72,48*Math.floor(b.z/48)+24));
  b.fanCooldown=.5;
  m.emit('fan',-1,b);
}

export function compressBank(m,dt){
  m.b.fanCooldown=max(0,(m.b.fanCooldown||0)-dt);
  bank(m,dt);
}

export function containBall(m){
  bank(m,0);
}
