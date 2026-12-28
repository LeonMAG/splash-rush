import {ballAltitude,swellY} from './swell.js';

const {abs,asin,atan,atan2,cos,exp,hypot,max,min,PI,sin,tan}=Math;
const clamp=(v,lo,hi)=>min(hi,max(lo,v));
const rad=PI/180;

// Orbit in the horizontal plane. The bearing is undefined when the ball
// passes directly overhead, so hold the last side through the crossing.
// As it emerges, commit to one arc even if its lateral offset changes sign.
function orbit(state,dx,dz,d,heading,cut,dt,reduce){
  const goal=atan2(-dx,-dz);
  if(cut){
    state.yaw=d>1?goal:heading;
    state.side=1;
  }else if(d>1){
    const error=goal-state.yaw;
    let delta=atan2(sin(error),cos(error));
    if(abs(delta)>PI-.12)delta=state.side*abs(delta);
    else if(abs(delta)>.04)state.side=Math.sign(delta);
    const step=(reduce?6.6:8.6)*dt;
    const gain=(reduce?10:16)*min(1,(d-1)*.5);
    state.yaw+=clamp(delta*(1-exp(-gain*dt)),-step,step);
  }
  return state.yaw;
}

// Frame the rider and the whole ball, allowing extra space for the score
// and touch controls. Angles are positive down from the horizon. Find the
// nearest boom length with overlapping pitch intervals and enough width.
// At normal playing distances the first fit succeeds.
function fit(state,reach,height,drop,along,side,offset,size,tangent,aspect,touch){
  const top=atan(tangent*(touch?.61:.69));
  const bottom=atan(tangent*(touch?.48:.86));
  const width=tangent*aspect*(touch&&aspect>1?.68:.84);
  const ball=1.48,hull=2.04*size;
  const clearance=ball*hypot(1,width);
  function fits(back){
    const distance=back+along;
    const radius=asin(min(1,ball/hypot(distance,drop)));
    const center=atan2(drop,distance);
    const low=max(atan2(height+.15,back-hull)-bottom,center+radius-bottom);
    const high=min(atan2(height-2.65*size,back+hull)+top,center-radius+top);
    if(low>high)return false;
    const rider=atan2(height-size,back)-atan(tangent*(touch?.165:.39));
    const aim=center+atan(tangent*(touch?.118:.185));
    const pitch=clamp(rider*.68+aim*.32,low,high);
    const c=cos(pitch),s=sin(pitch);
    if(abs(side-offset)+clearance>width*(distance*c+drop*s))return false;
    if(abs(offset)+hull>width*(back*c+height*s-2.65*size*max(0,s)))return false;
    state.pitch=pitch;
    return true;
  }
  let lo=max(reach,2.4-along),hi=lo;
  if(fits(lo))return lo;
  do hi*=1.35;while(!fits(hi)&&hi<1024);
  for(let i=0;i<8;i++){
    const mid=(hi+lo)*.5;
    if(fits(mid))hi=mid;
    else lo=mid;
  }
  return hi;
}

export function followBall(camera,m,state,spring,cut,dt,reduce,shake){
  const p=m.ps[0],b=m.b;
  const dx=b.x-p.x,dz=b.z-p.z,d=hypot(dx,dz);
  const yaw=orbit(state,dx,dz,d,p.angle,cut,dt,reduce);
  const sn=sin(yaw),cs=cos(yaw);
  // While the orbit catches up, share lateral space between the subjects.
  // Leave the rider centred on long shots, regardless of the hull's yaw.
  const along=-sn*dx-cs*dz,side=cs*dx-sn*dz;
  const offset=side*.5/(1+max(0,along)*.08);
  const {aspect}=camera,touch=camera.userData.touch;
  const narrow=clamp(1.38-aspect,0,1);
  const run=reduce?0:spring('ballRun',min(1,hypot(p.vx,p.vz)/m.driveStats.topSpeed),10);
  const boost=reduce?0:spring('ballBoost',p.boost?1:0,10);
  const size=1+.44*spring('ballSize',p.titan>0?1:0,13);
  const close=spring('ballNear',1-clamp((d-3)/10,0,1),16);
  const volley=m.mode===0;
  const base=(volley?10.3:9.1)+run*.72+narrow*1.65+(size-1)*4;
  const sea=(x,z)=>m.open?swellY(x,z,m.time,m.wave,m.map):0;
  const level=p.y+sea(p.x,p.z);
  const target=ballAltitude(b.y,sea(b.x,b.z));
  const x=p.x+cs*offset,z=p.z-sn*offset;
  let lift=level*.78;
  if(m.open&&m.wave&&m.map==='storm'){
    for(let i=1;i<=3;i++){
      const n=base*i*.3;
      lift=max(lift,sea(x+sn*n,z+cs*n));
    }
  }
  // Rise slightly over the helmet on contact. Filter the boom's height,
  // but preserve a minimum clearance while the rider is airborne.
  const y=max(level+3.98*size,(volley?6.74:5.82)+.52*narrow+run*.45+
    (size-1)*2.4+close*2.35+spring('ballLift',lift,16));
  camera.fov=(volley?69:62)+narrow*13+(touch?4:0)+run*2.5+boost*2.5;
  const tangent=tan(camera.fov*rad*.5);
  const required=fit(state,base,y-level,y-target,along,side,offset,size,tangent,aspect,touch);
  // Open immediately on an exceptional lob or crossover. Ease back in
  // from the actual distance, including one-frame close passes.
  if(cut)state.reach=required;
  state.reach=required+max(0,state.reach-required)*exp(-9*dt);
  if(state.reach>required)fit(state,state.reach,y-level,y-target,along,side,offset,size,tangent,aspect,touch);
  camera.position.set(x+sn*state.reach,y,z+cs*state.reach);
  const bump=reduce?0:shake*.014*sin(m.time*93);
  camera.rotation.set(-state.pitch+bump,yaw,0,'YXZ');
  camera.userData.helmYaw=yaw;
}
