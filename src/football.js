import {directShot} from './shot-control.js';
import {ballRoll} from './balance.js';
import {deckNormal,deckScale} from './aerial.js';
import {containBall} from './air-cushion.js';
import {ballAltitude,crestDistance,swellY} from './swell.js';
import {openStep,openDrag,turboTransfer} from './open-ball.js';
import {LONG} from './pitch.js';
import {attach,carryBall,ramContact} from './items.js';
export {OPEN} from './pitch.js';
import {collideReef,steerReef} from './navigation.js';

// The rink is described in metres. Only the new stadium has curved corners.
export const CLASSIC={x:14,z:22,corner:0,mouth:5.45,bar:5.65,post:.21};
export const PREMIER={x:24,z:38,corner:8,mouth:7.5,bar:6.8,post:.24};
const {hypot,abs,min,max,sign,sin,cos}=Math;
const limit=(v,minV,maxV)=>max(minV,min(maxV,v));
const R=1.18, G=17.6;
const team=p=>p.id%2;
const arena=m=>m.open?m.pitch:m.premier?PREMIER:CLASSIC;
const disabled=p=>p.out>0||p.tumble>0;
const forward=p=>team(p)?1:-1;
const pairOrder=(a,b)=>a.id-b.id;

export function setupPremier(m,pilot){
  const side=m.round%2?1:-1;
  const [a,b]=m.ps, c=pilot(2), d=pilot(3);
  m.ps.push(c,d);
  // Give the sweeper more depth without delaying the first challenge.
  a.z=m.open?52:22;b.z=-a.z;
  c.x=side*(m.pitch===LONG?35:m.open?28:12);
  c.z=m.pitch===LONG?96:m.open?73:28;d.x=-c.x;d.z=-c.z;
  if(!m.local)b.x=side*(1.9+m.random()*2.9);
  // Keep the offset inside the first bow's reach. The variable angle still
  // changes the shot, without both racers passing an untouched ball.
  if(m.round)m.b.x=(m.random()-.5)*(m.open?4.3:8);
  m.pads=[[-16,-24],[16,-24],[-16,24],[16,24],[-19.5,0],[19.5,0],[-7,-12],[7,12]]
    .map(([x,z])=>({x,z,wait:0}));
  m.strikers=[0,1];m.botClock=0;m.botInputs=[];m.inactive=[0,0];
  // Stagger the reserve riders if neither local player takes the kick-off.
  // Perfectly mirrored AI in calm water would otherwise trade endless lobs.
  const first=m.local&&m.random()<.5;
  m.reserveDelay=m.local?(first?[1.24,1.49]:[1.49,1.24]):[1.3,1.3];
}

export function boostFlip(m,p,dx,dz,topSpeed){
  if(!dx&&!dz){dx=-sin(p.angle);dz=-cos(p.angle);}
  const speed=hypot(p.vx,p.vz);
  if(m.inertia){
    // A dodge adds a short impulse to the existing flight. A side flip
    // redirects part of the momentum, a reverse flip brakes, and releasing
    // turbo just before a dodge never deletes speed already earned.
    const impulse=topSpeed*(p.boost?.24:.4);
    p.vx+=dx*impulse;p.vz+=dz*impulse;
    const cap=max(speed,topSpeed*(p.boost?1.12:1.4));
    const scale=cap/max(cap,hypot(p.vx,p.vz));
    p.vx*=scale;p.vz*=scale;
  }else{
    const dash=(m.open&&m.mode===1?41:m.open?27:m.premier?23:19)+min(7,speed*.3)+(p.boost?2.8:0);
    p.vx=p.vx*.12+dash*dx;p.vz=p.vz*.12+dash*dz;
  }
  p.flipSide=dx*cos(p.angle)-dz*sin(p.angle)<0?-1:1;
  p.canFlip=false;p.flip=.46;p.kick=.51;
  p.vy=max(2.4,p.vy*.5+2.55);p.hitLock=0;
  m.emit('dodge',p.id,p);
}

function reflect(body,nx,nz,restitution,ny=0){
  const v=body.vx*nx+body.vz*nz+body.vy*ny;
  if(v>=0)return 0;
  const f=(1+restitution)*v;
  body.vx-=nx*f;body.vz-=nz*f;body.vy-=ny*f;
  return -v;
}

// Project the centre onto the inset of the playing surface. Arc normals
// change continuously into side and end wall normals at either tangent.
function bank(o,field,r,ball){
  if(!field.corner)return false;
  const u=abs(o.x)-(field.x-field.corner),v=abs(o.z)-(field.z-field.corner);
  if(u<=0||v<=0)return false;
  const distance=hypot(u,v),inside=field.corner-r;
  if(distance<=inside)return false;
  const nx=-sign(o.x)*u/distance,nz=-sign(o.z)*v/distance;
  o.x+=nx*(distance-inside);o.z+=nz*(distance-inside);
  return reflect(o,nx,nz,ball?.88:.47);
}

export function boundSki(m,p){
  if(m.reef)collideReef(p,false,m.emit,m.open);
  const field=arena(m);
  const extra=p.titan>0?.55:0;
  const x=field.x-1.42-extra,z=field.z-1.54-extra;
  let hit=bank(p,field,1.48+extra,false)||0;
  if(abs(p.x)>x){p.x=sign(p.x)*x;hit=max(hit,reflect(p,-sign(p.x),0,.41));}
  if(abs(p.z)>z){p.z=sign(p.z)*z;hit=max(hit,reflect(p,0,-sign(p.z),.41));}
  if(hit>9&&p.impact<.3){p.impact=min(1,hit/21);m.emit('bump',p.id,p);}
}

// Cylinder contacts at both uprights and the underside of the crossbar.
// The wall behind the frame is solid, except for the actual scoring throat.
function board(m){
  const b=m.b,f=m.premier?PREMIER:CLASSIC;
  let impact=bank(b,f,R,true)||0;
  if(abs(b.x)>f.x-R){
    b.x=sign(b.x)*(f.x-R);impact=max(impact,reflect(b,-sign(b.x),0,.89));
  }
  if(abs(b.z)>f.z-R-f.post){
    const s=sign(b.z),dx=b.x-sign(b.x||1)*f.mouth, dz=b.z-s*f.z,dy=b.y-f.bar;
    const over=abs(b.x)>f.mouth||b.y>f.bar;
    if(over){
      if(abs(b.z)>f.z-R){
        b.z=s*(f.z-R);impact=max(impact,reflect(b,0,-s,.84));
      }
    }else{
      // The origin of the normal is the closest point on the frame.
      const post=abs(dx)<abs(dy),a=post?dx:0,c=post?0:dy;
      const d=hypot(a,c,dz),reach=R+f.post;
      if(d<reach){
        const nx=a/(d||1),ny=c/(d||1),nz=d?dz/d:-s;
        b.x+=nx*(reach-d);b.y+=ny*(reach-d);b.z+=nz*(reach-d);
        impact=max(impact,reflect(b,nx,nz,.82,ny));
      }
      if(abs(b.z)>=f.z&&b.vz*s>0){m.point(s<0?0:1);return true;}
    }
  }
  if(impact>1.5){
    b.curve*=-.59;
    if(b.wallLock<=0){m.emit('hit',-1,b);b.wallLock=.09;}
  }
  return false;
}

// Jacobi contact passes. All impulses within a pass use the same velocity
// snapshot. Sorting by immutable pilot identity stabilises exact overlaps.
function hulls(m,ps){
  for(let pass=0;pass<4;pass++){
    let count=0;
    for(const p of ps)p.sx=p.sz=p.svx=p.svz=0;
    for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){
      const p=ps[i],q=ps[j],dx=q.x-p.x,dz=q.z-p.z,dy=abs(q.y-p.y);
      if(disabled(p)||disabled(q))continue;
      const extent=(p.titan>0?.61:0)+(q.titan>0?.61:0);
      if(dy>=1.63+extent*.45||abs(dx)>2.55+extent||abs(dz)>2.55+extent)continue;
      const d=hypot(dx,dz),limit=2.49+extent-.19*dy;
      if(d>=limit)continue;
      count++;
      const nx=d>1e-6?dx/d:1,nz=d>1e-6?dz/d:0;
      const v=max(0,(p.vx-q.vx)*nx+(p.vz-q.vz)*nz);
      if(!pass&&m.open&&ramContact(m,p,q,nx,nz,v))continue;
      const ip=p.titan>0?.33:p.flip>.14?.48:p.boost?.75:1,iq=q.titan>0?.33:q.flip>.14?.48:q.boost?.75:1;
      const split=ip/(ip+iq),push=(limit-d+.001)*.9;
      const kick=v*(pass===0?1.39:1);
      p.sx-=nx*push*split;p.sz-=nz*push*split;q.sx+=nx*push*(1-split);q.sz+=nz*push*(1-split);
      p.svx-=nx*kick*split;p.svz-=nz*kick*split;q.svx+=nx*kick*(1-split);q.svz+=nz*kick*(1-split);
      if(!pass&&v>5.5&&max(p.impact,q.impact)<.35){
        p.impact=q.impact=min(1,v/20);
        m.emit('bump',p.id,p);
      }
    }
    if(!count)break;
    for(const p of ps){
      if(disabled(p))continue;
      p.x+=p.sx;p.z+=p.sz;p.vx+=p.svx;p.vz+=p.svz;
      const speed=hypot(p.vx,p.vz);
      const maxSpeed=m.open?54:36;
      if(speed>maxSpeed){p.vx*=maxSpeed/speed;p.vz*=maxSpeed/speed;}
      m.bound(p);
    }
  }
}

// Read the pitch of the *moving* surface under the bow. The first
// difference measures a ramp along the rider's heading, the second the
// local rise at a fixed point. Only sample on a confirmed contact.
function bowPitch(m,p,speed){
  if(!m.wave||speed<1)return 0;
  const {x,z}=p,t=m.time,k=1.05/speed;
  const h=(dx,dz,time)=>swellY(x+dx,z+dz,time,m.wave,m.map);
  const slope=(h(p.vx*k,p.vz*k,t)-h(-p.vx*k,-p.vz*k,t))/2.1;
  const rise=(h(0,0,t+.04)-h(0,0,t-.04))/.08;
  const onWater=limit(1-p.y/1.45,0,1);
  const ramp=Math.tanh(.98*slope+.032*rise);
  const crest=p.surf>0?min(1,p.surf/.72)*.16:0;
  return limit(ramp*(ramp>0?.37:.16)*onWater+crest,-.12,.42);
}

// Project the actual deck attitude onto the contact direction. Raising
// the bow adds loft on a direct hit. The lowered rail skims a cut while
// the opposite rail lifts one. Steering and lean remain independent.
function deckPitch(p,nx,nz){
  const c=cos(p.angle),s=sin(p.angle);
  const ahead=-nx*s-nz*c,right=nx*c-nz*s;
  return limit((.22*p.pitch*ahead-.18*p.bank*right)*deckScale(p.bank,p.pitch),-.16,.16);
}

// A bow is lower than a floating ball's centre. Resolve the incoming
// relative velocity along the local inclined normal. The rounded shoulders
// redirect more of a cut into height; a fast glancing blow retains less
// forward speed. A rider coming DOWN above the ball can drive it down.
function bowContact(m,p,b,d,dy,nx,nz,approach,cross,dodge,add){
  const speed=hypot(p.vx,p.vz),slip=abs(cross)/max(1,speed);
  const rim=dy-(p.titan>0?1.12:.98);
  const scoop=(m.balance?.31:.23)*slip**1.45*min(1,speed/15);
  // The thrust has already changed the hull's velocity at takeoff. At
  // contact the actual rail under the ball decides whether to lift or drive
  // it down. Project onto the strike line, including off-centre contacts.
  const deck=m.balance&&dodge&&p.dodgeStyle==='normal'?deckNormal(p):null;
  const rake=deck?deck.x*nx+deck.z*nz:0;
  const trim=deck?-.41*rake:m.balance?deckPitch(p,nx,nz):0;
  const pitch=limit(.045+.72*Math.atan2(rim,max(1.7,d))+scoop+bowPitch(m,p,speed)+trim,-.53,.76);
  const ny=sin(pitch),flat=cos(pitch);
  const closing=max(0,flat*approach+ny*(p.vy-b.vy));
  const bow=b.vx*nx+b.vz*nz;
  let impulse,cap;
  if(m.balance){
    const normal=p.vx*nx+p.vz*nz;
    const drive=turboTransfer(p,nx,nz,speed);
    // Return only a fraction of the incoming speed on a block. Scale the
    // nudge with approach speed so a slow dribble stays within reach.
    const block=min(closing,max(0,-bow));
    const nudge=limit(normal*.094,0,1.35)+(p.pulse>0?7:p.titan>0?4:dodge?2:0);
    impulse=(1.01+.225*drive)*closing+.14*block+nudge;
    cap=34+(p.overdrive>0?19:15)*drive;
  }else{
    impulse=1.58*closing+((dodge?10:add>2?6.5:4.7)+add);
    cap=dodge?82:p.overdrive>0?78:p.boost||add>2?72:52;
  }
  const fore=max(m.balance?.1:5.8,bow+flat*impulse);
  const lateral=b.vz*nx-b.vx*nz;
  const tangent=limit(m.balance?lateral*.62+.24*cross:lateral*.72+.35*cross,-fore*1.1,fore*1.1);
  let side=tangent/fore,flick=0;
  if(deck){
    // The second projection runs across the contact. Keep a little of
    // the launch direction but let the rider adjust the cut in flight.
    // Redirect the available momentum while preserving the speed budget.
    const tilt=.8*(deck.z*nx-deck.x*nz)+.2*(p.airZ*nx-p.airX*nz);
    const authority=.14+.98*min(1,closing/26);
    side=limit(side+tilt*(.68+.42*abs(tilt))*authority,-1.62,1.62);
    // A nose-down strike sheds part of the rising hull's vertical carry.
    // On an inverted hit, the closing velocity drives a downward spike.
    flick=1.6*(.8*deck.y+.2*p.airLift)+min(0,deck.y)*.22*closing;
    flick-=.38*max(0,p.vy)*max(0,rake);
  }else if(dodge&&p.dodgeStyle)flick=kickLift(p,scoopFactor(p,dy,nx,nz));
  const rawLift=flick+ny*impulse*(m.balance?1.14:1)+.64*p.vy+(b.vy<0?-b.vy*.23:b.vy*.50);
  // A soft knee keeps a rising hit useful near the bar while allowing
  // a low diving strike. Water contact on the next step resolves the bounce.
  const lift=rawLift>17?17+6*Math.tanh((rawLift-17)/6):max(-16,rawLift);
  const power=min(hypot(fore,tangent),Math.sqrt(max(16,cap*cap-lift*lift)));
  return {power,side,lift};
}

function scoopFactor(p,dy,nx,nz){
  const bow=-sin(p.angle)*nx-cos(p.angle)*nz;
  return p.scoop*limit((bow-.5)*2,0,1)*limit(1+dy*.5,0,1);
}

function kickLift(p,scoop){
  return 5.6*scoop+1.6*p.airLift;
}

function touches(m,ps){
  const b=m.b,f=arena(m);
  let sx=0,sz=0,sy=0,spin=0,total=0,n=0,red=0,blue=0,bursts=0,flip=false;
  // Collect the entire contact manifold before changing the ball. A 50:50
  // challenge sends its cancelled horizontal impulse into a playable pop-up.
  let contacts,confirmed=false,control;
  for(const p of ps){
    const dx=b.x-p.x,dz=b.z-p.z;
    const extra=p.titan>0?1.2:p.pulse>0?2.45:p.magnet>0?.75:0;
    if(disabled(p)||p.hitLock>0||abs(dx)>3.8+extra||abs(dz)>3.8+extra)continue;
    // The Jolt sphere uses local zero. Compare in world space when a
    // lob clears a crest or a hull is airborne above a falling wave.
    let dy=b.y-p.y;
    if(m.balance&&m.wave&&(p.y>0||b.y>R)){
      // Near the waterline the sampled bow ramp already accounts for
      // the swell. Blend to full world-space separation off the surface.
      const water=swellY(b.x,b.z,m.time,m.wave,m.map);
      const separation=ballAltitude(b.y,water)-p.y-swellY(p.x,p.z,m.time,m.wave,m.map);
      dy+=(separation-dy)*min(1,max(p.y,b.y-R)/R);
    }
    const d=hypot(dx,dz);
    const landed=m.inertia&&p.dodgeStyle==='normal'&&p.y<=0;
    const dodge=!landed&&p.flip>.075,air=!landed&&p.kick>.24;
    const reach=extra+(dodge?3.14:air?2.90:2.52)-max(0,abs(dy-1.28)-.65)*.32;
    if(d>reach+.62||dy>(dodge?3.45:3.1)+extra*.8||dy<-.86-extra*.29)continue;
    const nx=d>1e-5?dx/d:-sin(p.angle),nz=d>1e-5?dz/d:-cos(p.angle);
    const approach=(p.vx-b.vx)*nx+(p.vz-b.vz)*nz;
    // Sharing a drift is not a new impact each time the contact lock expires.
    if(m.balance&&!extra&&hypot(p.vx-b.vx,p.vz-b.vz,p.vy-b.vy)<.12)continue;
    if(approach<-.1&&(d>reach-.33||m.open&&p.magnet<=0&&approach< -2)){
      // The bow also sweeps up as a backflip starts. For one short
      // contact window, catch a ball already on the nose even though
      // the new horizontal velocity is carrying the hull away from it.
      const scooping=p.flip>.39&&p.dodgeStyle==='flip'&&p.scoop>.5&&p.vy>b.vy&&
        d<=reach&&dy>.3&&dy<2.1&&-sin(p.angle)*nx-cos(p.angle)*nz>.68&&
        (p.beforeKickX-b.vx)*nx+(p.beforeKickZ-b.vz)*nz>=-.1;
      if(!scooping)continue;
    }
    // Include a second bow arriving within 25 ms of a real hit. This
    // avoids alternating two incompatible impulses one physics tick apart.
    if(d>reach&&d-reach>approach*.025)continue;
    if(d<=reach)confirmed=true;
    (contacts??=[]).push({p,d,dy,nx,nz,approach,dodge});
  }
  if(!confirmed)return;
  if(m.balance)b.compression=0;
  // A contested catch is still a challenge, never a one-sided possession.
  if(contacts.length===1&&contacts[0].p.magnet>0){attach(m,contacts[0].p);return;}
  for(const {p,d,dy,nx,nz,approach,dodge} of contacts){
    const speed=hypot(p.vx,p.vz),strong=p.boost||p.kick>0||p.titan>0||p.pulse>0;
    const s=forward(p);
    const tangential=b.vz*nx-b.vx*nz;
    const cross=p.vz*nx-p.vx*nz;
    const add=p.pulse>0?12:p.titan>0?7:strong?1.8:0;
    let power,side,lift;
    if(m.open){
      ({power,side,lift}=bowContact(m,p,b,d,dy,nx,nz,approach,cross,dodge,add));
    }else{
      const maxPower=m.premier?(dodge?51:strong?44:32):(dodge?40:strong?34:25);
      const closing=max(0,speed?nx*p.vx+nz*p.vz:0);
      power=min(maxPower,max(7,6+add+1.01*closing+max(0,approach)*.36+(dodge?8:0)));
      side=limit((cross*.44+tangential*.41)/power,-.79,.79);
      const base=dodge?(p.vy<0?2.7:6.4):p.kick>0?10.3:p.boost?6.25:3.45;
      lift=limit(base+dy*.39-.65+max(0,-b.vy)*.21,2.1,13.2);
    }
    // Resolve the kick in the contact plane, then combine all riders.
    // Pulling back trades forward travel for a scoop under the ball.
    const aimed=dodge&&p.dodgeStyle;
    if(aimed==='normal'&&!m.open){
      // Classic retains its simpler speed and lob limits.
      const deck=deckNormal(p);
      const tilt=.8*(deck.z*nx-deck.x*nz)+.2*(p.airZ*nx-p.airX*nz);
      side=limit(side+.92*tilt,-1.45,1.45);
      lift=limit(lift+1.6*deck.y-4*(deck.x*nx+deck.z*nz),-16,16);
    }else if(aimed&&aimed!=='normal'){
      side=limit(side+.58*(p.airZ*nx-p.airX*nz),-1.1,1.1);
      const scoop=scoopFactor(p,dy,nx,nz);
      if(!m.open)lift=limit(lift+kickLift(p,scoop),-16,16);
      power*=1-.15*scoop;
    }
    let ax=nx-nz*side,az=nz+nx*side;
    // Small aim assist for an attack already aimed upfield. Oblique hits
    // preserve their lateral momentum and can still be banked off a wall.
    if(az*s>.42){
      const dist=max(5,f.z-b.z*s),toward=hypot(dist,b.x);
      const bias=(aimed?.14:1)*(m.premier?.37:.43)*min(1,az*s*1.35);
      ax=ax*(1-bias)-b.x/toward*bias;
      az=az*(1-bias)+s*dist/toward*bias;
    }
    if(m.balance&&contacts.length===1){
      control=directShot(m,p,nx,nz,ax,az,approach);
      if(control){ax=control.x;az=control.z;}
    }
    const a=power/(hypot(ax,az)||1);
    sx+=ax*a;sz+=az*a;sy+=lift;
    spin+=limit((cross-tangential*.24)*(m.open?.012:.027),-.43,.43);
    total+=power;n++;if(team(p))red+=power;else blue+=power;
    const charged=!m.balance||power>27||p.pulse>0;
    if(strong&&charged)bursts++;
    if(dodge&&charged)flip=true;
    if(m.balance)ballRoll(m,p,b,nx,nz);
    p.hitLock=dodge?.24:.205;
    const recoil=min(4.5,max(0,approach)*.103);
    p.vx-=nx*recoil;p.vz-=nz*recoil;
    p.impact=max(p.impact,min(.72,recoil*.21));
  }
  if(!n)return;
  const net=hypot(sx,sz),energy=total/n;
  const contested=red>0&&blue>0;
  const loss=limit(1-net/total,0,1);
  const k=net>1e-6?energy*(1-.83*loss)/net:0;
  b.vx=sx*k;b.vz=sz*k;b.vy=min(m.open?23:16,sy/n+loss*(contested?10.6:6.7));
  b.curve=spin/n*(1-(control?.weight||0));b.hot=contested?1.32:flip?1.15:bursts?.82:.22;
  b.last=abs(red-blue)<.001?-1:red>blue?1:0;
  m.rally++;
  m.emit(contested?'clash':bursts?'smash':'hit',contested?-1:b.last,b);
  if(control?.weight>.26)m.emit('directed',contacts[0].p.id,control);
}

export function footballStep(m,dt){
  const ps=m.ps,b=m.b;
  // Resolve a tie on a pickup by distance, then by lower remaining charge.
  for(const pad of m.pads){
    pad.wait=max(0,pad.wait-dt);
    if(pad.wait)continue;
    let best=2.02,rider;
    for(const p of ps){
      const d=hypot(p.x-pad.x,p.z-pad.z);
      if(p.y<=1.55&&(d<best||d===best&&(!rider||p.tank<rider.tank||p.tank===rider.tank&&p.id<rider.id))){rider=p;best=d;}
    }
    if(rider){
      rider.tank=100;rider.empty=false;rider.overdrive=2.2;pad.wait=7;
      m.emit('pickup',rider.id,rider);
    }
  }
  const sorted=ps.every((p,i)=>p.id===i)?ps:[...ps].sort(pairOrder);
  hulls(m,sorted);
  if(m.open){
    if(b.owner>=0){
      const owner=ps.find(p=>p.id===b.owner);
      if(owner&&!disabled(owner)){
        carryBall(m,owner);
        if(m.balance)containBall(m);
        return;
      }
      b.owner=-1;
    }
    if(!openStep(m,dt)){
      touches(m,sorted);
      if(m.balance&&b.owner>=0)containBall(m);
    }
    return;
  }
  b.wallLock-=dt;
  const angle=b.curve*dt,damping=Math.exp(-dt*(b.y<=R+.01?(m.premier?.34:.53):.078));
  const cs=cos(angle)*damping,sn=sin(angle)*damping,vx=b.vx;
  b.vx=vx*cs-b.vz*sn;b.vz=b.vz*cs+vx*sn;
  b.curve*=Math.exp(-dt*(b.y<=R+.01?2.3:1.04));
  b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=G*dt;
  if(b.y<R){
    b.y=R;
    if(b.vy<-2.9){b.vy=-b.vy*.57;m.emit('splash',-1,b);}else b.vy=0;
  }
  if(m.reef)collideReef(b,true,m.emit);
  if(board(m))return;
  touches(m,sorted);
}

function prediction(b,t,field,balance){
  const drag=balance?openDrag(b):field?(b.y>R+.03?.054:.215):.28;
  const d=(1-Math.exp(-drag*t))/drag;
  const x=b.x+b.vx*d,z=b.z+b.vz*d;
  const w=field?field.x-2.3:21.7,h=field?field.z-2.3:35.7;
  return {x:limit(x,-w,w),z:limit(z,-h,h)};
}
function interceptCost(p,b,s){
  if(disabled(p))return 1e4;
  const dx=b.x-p.x,dz=(b.z-p.z)*s;
  return hypot(dx,dz)+limit(-dz*.85,0,10)+(p.hitLock>0?3:0);
}

// A team decides who challenges and who covers before either CPU drives.
// Hysteresis keeps the roles stable when both are level with the ball.
export function planPremier(m,dt,player,other){
  for(let i=0;i<(m.local?2:1);i++){
    const input=i?other:player;
    m.inactive[i]=input.boost||input.jump||input.throttle>.06||hypot(input.x,input.z)>.06?0:m.inactive[i]+dt;
  }
  m.botClock-=dt;
  if(m.botClock>0)return m.botInputs;
  m.botClock=[.16,.11,.068][m.level];
  const b=m.b;
  for(let i=0;i<2;i++){
    const a=m.ps[i],c=m.ps[i+2],s=forward(a);
    const human=!i||m.local;
    let ca=interceptCost(a,b,s),cc=interceptCost(c,b,s);
    if(m.strikers[i]===i)ca-=3.9;else cc-=3.9;
    if(human){
      ca-=2.2;
      // On the long field the reserve might be an entire pitch away.
      if(m.inactive[i]>m.reserveDelay[i])ca+=m.pitch===LONG?2*(m.halfX+m.halfZ):m.open?90:42;
    }
    m.strikers[i]=ca<=cc?i:i+2;
    if(!human)m.botInputs[i]=bot(m,a,m.strikers[i]===i,m.level);
    m.botInputs[i+2]=bot(m,c,m.strikers[i]===i+2,human&&!m.local?min(1,m.level):m.level);
  }
  return m.botInputs;
}
// Water-sport AI aims for the approach lane first, then the contact point.
// The two solo variants share the same attack model as Premier.
export function planDuel(m){return openBot(m,m.ps[1],true,m.level);}

function openBot(m,p,attack,level){
  const b=m.b,s=forward(p),own=p.z*s,field=m.pitch;
  const distance=hypot(b.x-p.x,b.z-p.z);
  const close=distance/max(1,hypot(p.vx-b.vx,p.vz-b.vz));
  const lead=min([.27,.53,.78][level],distance/32,close);
  const q=prediction(b,lead,field,m.balance),zBall=q.z*s;
  let x,z,boost=false,jump=false,regroup=false;
  if(b.owner===p.id){
    x=0;z=field.z;boost=p.tank>10;
  }else if(attack){
    const rel=zBall-own;
    const goalDistance=max(6,field.z-zBall);
    const line=limit(q.x/goalDistance,-1,1);
    // Approach from the side facing away from the target goal.
    x=q.x+1.9*line;
    z=zBall;
    if(rel<.34&&zBall>-field.z+4.4){
      const side=abs(q.x)>field.x-9?-sign(q.x):p.x>q.x?1:-1;
      x=q.x+side*4.25;
      z=zBall+(rel< -1.6&&abs(p.x-q.x)<3.5?.7:-4.6);
    }else if(distance>9&&abs(q.x)>5){
      x=q.x+3.4*line;z=zBall-2.7;
    }
    if(distance<6.2&&rel>0){
      x=q.x+1.27*line;z=zBall+.6;
    }
    const emergency=b.vz*s< -10||zBall< -field.z*.41;
    boost=distance>2.65&&p.tank>5&&(
      emergency&&level>0||level===2&&rel>0||level===1&&rel>0&&distance<33||
      level===0&&zBall< -field.z*.51&&rel>0||
      level>0&&distance>54&&p.tank>38);
    // Track the descending arc. Jumping at every high ball leaves a pilot
    // helpless on landing, so commit only if its projected height is reachable.
    const arrival=min(.5,close),height=b.y+b.vy*arrival-.5*G*arrival*arrival;
    jump=level>0&&distance<15&&close<.53&&height>2.45&&height<5.55&&b.vy<3.6;
    if(level>0&&p.y<.03&&distance<8&&distance>5.6&&rel>3.1&&
       (level===2||zBall>26)&&b.y<1.6)jump=true;
    if(p.canFlip&&p.y>.34&&distance<7.8&&rel>0&&b.y<p.y+2.35&&level>0&&p.hitLock<=0)jump=!p.held;
    // Shed speed to get behind the ball after a long chase. A full-power
    // turn here tends to send the bot into a second pass around the ball.
    regroup=field===LONG&&distance<18&&rel<abs(q.x-p.x)*.85;
    if(regroup)boost=jump=false;
  }else{
    // Keep an outlet near the centre, but retreat to guard an early shot.
    const danger=b.vz*s< -7||zBall< -24;
    const guard=field.z-12;
    const intercept=prediction(b,limit((-guard-b.z*s)/(b.vz*s||1),0,1.3),field,m.balance);
    if(m.rally===0){
      // Leave space behind the sweeper to pursue a lofted first pass.
      x=q.x*.36;z=-min(guard,100);
    }else if(danger){
      x=limit(intercept.x*.91,-field.mouth-4,field.mouth+4);
      z=limit(zBall-24,-field.z+5,-45);
    }else{
      x=limit(q.x*.38+(q.x>0?-10:10),-20,20);
      z=limit(zBall-49,-70,11);
    }
    boost=level>0&&danger&&hypot(p.x-x,own-z)>10&&p.tank>12;
    jump=distance<9&&b.y>2.9&&b.vy<2;
  }
  if(m.map==='storm'&&m.waves&&level&&p.y<.03&&p.shield<=0&&p.titan<=0){
    const crest=crestDistance(p.x,p.z,m.time);
    if(crest>0&&crest<max(1.6,(11.6-p.vz)*.27))jump=true;
  }
  x=limit(x,-field.x+1.7,field.x-1.7);
  z=limit(z,-field.z+1.7,field.z-1.7)*s;
  if(m.reef){
    const target=steerReef(p,x,z,b,level,true);
    x=target.x;z=target.z;
    if(target.detour)boost=false;
  }
  const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz)||.001;
  const speed=min(regroup?.5:1,[.66,.86,.98][level]*min(1,d/(attack?1.95:4.7)));
  // Avoid repeated one-tick bursts as a depleted tank crosses the AI's
  // cut-off. The rider can finish a burst before waiting to restart.
  const ready=!m.balance||p.boost||p.tank>=m.driveStats.boostRestart;
  return {x:dx/d*speed,z:dz/d*speed,boost:ready&&boost&&d>2.3,jump};
}

function bot(m,p,attack,level){
  if(m.open)return openBot(m,p,attack,level);
  const b=m.b,s=forward(p),distance=hypot(b.x-p.x,b.z-p.z);
  const lead=min([.27,.50,.66][level],distance/26);
  const q=prediction(b,lead,false);
  const zBall=q.z*s,own=p.z*s;
  let x,z,boost=false,jump=false;
  if(attack){
    const zRelative=zBall-own;
    const aim=.15*q.x;
    x=q.x+limit(aim,-2.35,2.35);
    z=zBall;
    if(zRelative<.28&&zBall>-33.8){
      // Get behind a loose ball without driving it into our own net.
      const signSide=abs(q.x)>17?-sign(q.x):p.x>q.x?1:-1;
      x=q.x+signSide*3.55;
      z=zBall+(zRelative< -1.6&&abs(p.x-q.x)<3.05?.36:-3.8);
    }else if(zRelative>5.4&&abs(q.x)>5){
      z=zBall-1.8;
    }
    if(distance<5.7&&zRelative>0){
      x=q.x+limit(.12*q.x,-1.2,1.2);z=zBall+.6;
    }
    boost=distance>3.1&&zRelative>0&&p.tank>4&&
      (level===2||level===1&&(distance<14.5||b.vz*s<-8||zBall<-16)||level===0&&zBall<-24);
    const closingTime=distance/(hypot(p.vx-b.vx,p.vz-b.vz)||1);
    jump=b.y>2.66&&b.vy<4&&distance<7.4&&closingTime<.5;
    if(level>0&&p.y<.03&&distance<6.45&&distance>4.8&&zRelative>2.9&&
       (level===2||zBall>9)&&b.y<1.6)jump=true;
    if(p.canFlip&&p.y>.3&&distance<5.7&&zRelative>0&&b.y<p.y+2.1&&level>0&&p.hitLock<=0)jump=!p.held;
  }else{
    // Sweeper, then a wide outlet once the ball crosses the halfway line.
    const threat=b.vz*s<-5||zBall<-12;
    const intercept=prediction(b,limit((-32-b.z*s)/(b.vz*s||1),0,.83),false);
    if(m.rally===0){
      // Protect the direct shot from kick-off instead of rushing the ball
      // with both riders. Either side can make the opening challenge.
      x=q.x*.4;
      z=-30;
    }else if(threat){
      x=limit(intercept.x*.85,-9.6,9.6);
      z=limit(zBall-8,-34.9,-19.5);
    }else{
      x=limit(q.x*.32+(q.x>0?-6:6),-10,10);
      z=limit(zBall-20,-28,3.8);
    }
    boost=level>0&&threat&&hypot(p.x-x,own-z)>8&&p.tank>18;
    jump=distance<4.2&&b.y>2.9&&b.vy<2;
  }
  const side=22.3;
  const dx=limit(x,-side,side)-p.x,dz=limit(z,-36.3,36.3)*s-p.z;
  const d=hypot(dx,dz)||.001,speed=[.68,.855,.975][level]*min(1,d/(attack?1.7:3.3));
  return {x:dx/d*speed,z:dz/d*speed,boost:boost&&d>2.3,jump};
}
