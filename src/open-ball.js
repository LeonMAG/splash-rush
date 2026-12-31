import {compressBank,containBall} from './air-cushion.js';
import {createBallPhysics} from './ball-physics.js';
import {OPEN_REEFS} from './navigation.js';
import {crestDistance,crossing,swellY} from './swell.js';

import {fanLane} from './pitch.js';
export {OPEN} from './pitch.js';
const {abs,min,max,sign,hypot,sin,cos}=Math;
const R=1.18;

// Both velocity and bow must line up with the shot. A sideslip, flip or
// fast incoming ball alone cannot earn the extra turbo transfer. Magnet
// releases pass the aim vector in place of the contact normal.
export function turboTransfer(p,nx,nz,speed=hypot(p.vx,p.vz)){
  if(!p.boost)return 0;
  const normal=p.vx*nx+p.vz*nz;
  if(normal<=24)return 0;
  const alignment=min(normal/speed,-sin(p.angle)*nx-cos(p.angle)*nz);
  return min(1,(normal-24)/14)*max(0,min(1,(alignment-.82)/.18));
}

// An overlapping pressure field rather than a hard side collision. Each
// rotor has its own centreline. Off-centre shots pick up spin and a cross
// current, while a head-on strike banks back along the same channel.
function airflow(m,b,dt){
  const field=m.pitch;
  const x=abs(b.x),z=abs(b.z);
  b.fanCooldown=max(0,(b.fanCooldown||0)-dt);
  const sx=sign(b.x),sz=sign(b.z);
  const airBand=field.x-12.5;
  if(x>airBand){
    const lane=fanLane(field,b.z),offset=(b.z-lane)*24/field.fan;
    const spread=1/(1+offset*offset/600);
    const swirl=abs(offset)>24?0:sin(offset*Math.PI/24);
    const outward=b.vx*sx;
    const push=min(920,(x-airBand)**2*(5.8+3.3*spread));
    const dv=dt*push*(outward>=0?1:.80);
    b.vx-=sx*dv;
    b.vz+=dv*swirl*.125;
    if(outward>0&&b.vx*sx<=0&&b.fanCooldown<=0){
      b.fanCooldown=.53;
      b.curve=max(-.38,min(.38,b.curve*-.47+sx*.18*swirl));
      if(b.y<4)b.vy=max(b.vy,min(7.7,1.55+push*.011));
      b.fanX=sx*(field.x+2);b.fanZ=lane;
      m.emit('fan',-1,b);
    }
    // Only an exceptional external impulse or teleport can cross the
    // catchment. Bring it back into the pressure field before the next tick.
    if(x>field.x+1.75){b.x=sx*(field.x+1.75);b.vx=-sx*max(9,abs(b.vx)*.82);}
  }
  // Buoy jets at the baseline leave the posts and the scoring lane open.
  // An over-the-bar lob must be returned even if it drops behind the frame.
  const beyond=x>field.mouth+R+field.post||b.y>field.bar+R+field.post;
  const endBand=field.z-10;
  if(z>endBand&&beyond){
    const push=min(960,12*(z-endBand)**2);
    b.vz-=sz*dt*push*(b.vz*sz>0?1:.78);
    b.vx-=sx*dt*push*.083;
  }
}
function waves(m,b,dt){
  const d=crestDistance(b.x,b.z,m.time),last=b.crest;
  b.crest=d;
  const packet=m.balance&&crossing(b,b.x,b.z,m.time,m.wave,m.map);
  const primary=last!==undefined&&last>=0&&d<=0&&d>=-3;
  if(!m.wave||(!primary&&!packet)||b.y>R+.75||b.vy>3)return;
  const h=swellY(b.x,b.z,m.time,m.wave,m.map);
  if(h<.5)return;
  if(m.balance){
    // A heavier ball lifts more than it drifts. Use the actual closing
    // speed across the crest so following it produces a smaller skip.
    // A crossing lifts the ball once, even if a long crest arrives
    // on the same tick. The combined height includes cancellation.
    if(!primary){
      if(m.time<m.breakerGrace)return;
      const approach=abs(packet.speed-b.vx*packet.nx-b.vz*packet.nz);
      const strength=(.68+.32*min(1,approach/32))*min(1,(R+.75-b.y)/.75)*Math.sqrt(packet.strength);
      const push=min(1.9,h*.55)*strength;
      b.vy=max(b.vy,min(6,(2.25+h*1.38)*strength));
      b.vx+=packet.nx*push;b.vz+=packet.nz*push;
      m.emit('splash',-1,b);
      return;
    }
    const headOn=min(1,(last-d)/(dt*32));
    const strength=(.68+.32*headOn)*min(1,(R+.75-b.y)/.75);
    const slope=crestDistance(b.x+.5,b.z,m.time)-crestDistance(b.x-.5,b.z,m.time);
    const push=min(1.9,h*.55)*strength/hypot(1,slope);
    b.vy=max(b.vy,min(8.4,(2.25+h*1.38)*strength));
    b.vz+=push;b.vx+=push*slope;
    m.emit('splash',-1,b);
    return;
  }
  b.vy=max(b.vy,min(10.2,2.4+h*1.72));
  b.vz+=min(4.5,h*1.31);
  b.vx+=h*.71*cos(b.x*.119+m.time*.41);
  m.emit('splash',-1,b);
}
// Allocate the match-owned world during loading. No speculative steps:
// the initial contact, ball velocity and match clock remain untouched.
export function warmBallWorld(m){
  if(m.open&&m.mode===1&&!m.ballPhysics)
    m.ballPhysics=createBallPhysics(m.pitch,m.reef?OPEN_REEFS:[]);
}
// Shared by the solver and the CPU's short-term intercept prediction.
export function openDrag(b){return b.y<=R+.01?.28:.074;}

export function openStep(m,dt){
  const b=m.b,field=m.pitch;
  // Headless callers can enter a match without the browser's loading screen.
  if(!m.ballPhysics)warmBallWorld(m);
  b.wallLock-=dt;
  const drag=m.balance?openDrag(b):b.y<=R+.01?.215:.054;
  const angle=b.curve*dt,damping=Math.exp(-dt*drag);
  const cs=cos(angle)*damping,sn=sin(angle)*damping,vx=b.vx;
  b.vx=vx*cs-b.vz*sn;b.vz=b.vz*cs+vx*sn;
  b.curve*=Math.exp(-dt*(b.y<=R+.01?2.16:.96));
  if(m.balance)compressBank(m,dt);
  else airflow(m,b,dt);
  waves(m,b,dt);
  const oldX=b.vx,oldY=b.vy,oldZ=b.vz,oldHeight=b.y;
  m.ballPhysics.step(b,dt);
  const horizontal=hypot(oldX-b.vx,oldZ-b.vz);
  const impulse=hypot(horizontal,oldY-17.6*dt-b.vy);
  if(m.balance&&horizontal>.5)b.compression=0;
  if(impulse>2.65){
    if(oldHeight<R+.55&&oldY< -2.95&&b.vy>0&&horizontal<.5){
      // Displacing water slows a skip once per entry. Jolt still resolves
      // vertical restitution, and frame or buoy contacts never pay this loss.
      if(m.balance){
        const skim=1-min(.09,-oldY*.004);
        b.vx*=skim;b.vz*=skim;
      }
      m.emit('splash',-1,b);
    }
    else if(b.wallLock<=0&&(horizontal>.5||oldHeight>R+.55)){
      b.curve*=-.59;b.wallLock=.09;
      if(m.reef&&abs(b.z)<field.z-10){
        b.vy=max(b.vy,min(5,impulse*.13));
        b.hot=max(b.hot,.38);m.emit('bumper',-1,b);
      }else m.emit('hit',-1,b);
    }
  }
  // The wet ball cannot retain all the vertical energy of a glancing
  // crossbar strike. Bound exceptional launches without altering flat shots.
  if(b.vy>21)b.vy=21+2*Math.tanh((b.vy-21)*.5);
  if(m.balance)containBall(m);
  if(abs(b.z)>=field.z){
    const s=sign(b.z);
    if(abs(b.x)<field.mouth&&b.y<field.bar&&b.vz*s>0){
      if(m.balance)b.z=s*field.z;
      m.point(s<0?0:1);return true;
    }
    b.z=s*(field.z-.015);b.vz=-s*max(4,abs(b.vz)*.79);b.curve*=-.42;
  }
  return false;
}
