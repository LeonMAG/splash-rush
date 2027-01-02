import {fallTrack,OUT_TIME} from './ejection.js';
import {ballAltitude,swellY} from './swell.js';
import {clamp,mix} from './sim.js';
import {OPEN} from './pitch.js';
import {followBall} from './ball-camera.js';
import {usesHelm} from './drive.js';
const {sin,cos,hypot,PI,atan2,abs,min,max}=Math;
const rad=PI/180, ease=x=>x*x*(3-2*x);

const ramp=(x,low,high)=>ease(clamp((x-low)/(high-low),0,1));

// Solo open football keeps the attack direction fixed. Lead an incoming
// shot by half a second, or open up for a nearby opponent carrying the
// ball past us. A wide ball moving down the line alone is not a goal threat.
function homePressure(m,p,b,frame){
  let nearest=17,attacker=null;
  for(const q of m.ps){
    if(!(q.id%2)||q.out>0)continue;
    const d=hypot(q.x-b.x,q.z-b.z);
    if(d<nearest){attacker=q;nearest=d;}
  }
  frame.attack=attacker;
  const depth=OPEN.z-b.z;
  const lead=clamp(depth/max(10,b.vz),0,.72);
  const lane=min(abs(b.x),abs(b.x+b.vx*lead));
  const approach=1-ramp(depth-max(0,b.vz)*.5,35,71);
  const danger=1-ramp(lane,OPEN.mouth+8,OPEN.mouth+38);
  const pressure=(1-ramp(nearest,7,17))*ramp(b.vz,-9,-1);
  const behind=ramp(b.z-p.z,-7,3);
  const runIn=attacker?ramp(attacker.vz,5,21)*ramp(b.z-attacker.z,0,3):0;
  const close=1-ramp(depth,6,23);
  return approach*danger*max(ramp(b.vz,0,8),pressure*max(behind,runIn),close);
}

// In camera space, anchor the goal line in the lower part of the frame.
// Solve a minimum dolly at a fixed field of view, including both posts,
// the ball, the rider and the attacker. The nearest post has the least
// clearance across the screen, especially on a portrait phone.
function goalFrame(frame,p,b,aspect,fov,altitudeAt,touch){
  const narrow=clamp(1.38-aspect,0,1);
  const pitch=.79+.11*narrow;
  const c=cos(pitch),s=sin(pitch);
  const tangent=Math.tan(fov*rad*.5);
  const width=tangent*aspect*(touch&&aspect>1?.66:.81),top=tangent*.72;
  // Thumb controls occupy the lower third on a portrait phone.
  const line=tangent*(.69-.18*narrow-(touch?.18+.16*narrow:0));
  let lower=OPEN.mouth+.65+width*(OPEN.bar+1)*s,upper=-lower;
  let range=0;
  function fit(x,y,z,r){
    const dz=OPEN.z-z,h=y+1;
    const depth=dz*c-h*s,up=dz*s+h*c;
    lower=max(lower,x+r-width*depth);
    upper=min(upper,x-r+width*depth);
    range=max(range,(up+r-top*depth)/(top+line));
  }
  fit(p.x,p.y+(p.titan>0?4.4:3),p.z,2);
  fit(b.x,b.y,b.z,1.65);
  const q=frame.attack;
  if(q)fit(q.x,q.y+altitudeAt(q)+(q.titan>0?4.4:3),q.z,2);
  range=max(range,(lower-upper)/(2*width));
  frame.x=(lower+upper)*.5;
  frame.z=OPEN.z+range*(c-line*s);
  frame.y=-1+range*(s+line*c);
  frame.pitch=pitch;
}

// Mount the boom in the hull's horizontal frame. Keeping it off the
// handlebar, roll and pitch joints leaves a stable horizon through flips.
// Position follows the rider in the current tick. Only height, lens and
// a few degrees of yaw have inertia, independent of the ball or objective.
function chase(camera,m,rider,spring,cut,dt,reduce,shake,spill){
  const narrow=clamp(1.38-camera.aspect,0,1);
  const touch=camera.userData.touch;
  const speed=hypot(rider.vx,rider.vz);
  const run=reduce?0:spring('helmRun',clamp(speed/m.driveStats.topSpeed,0,1),10);
  const boost=reduce?0:spring('helmBoost',rider.boost&&speed>3?1:0,10);
  const size=spring('helmSize',rider.titan>0?1:0,12);
  const previous=camera.userData.helmYaw;
  let yaw=rider.angle;
  if(!cut&&!reduce&&dt>0){
    // Use the short arc across the -pi / pi boundary. Even an instant
    // direction change puts the view behind the new heading immediately.
    const delta=previous-yaw;
    yaw+=clamp(atan2(sin(delta),cos(delta))*Math.exp(-42*dt),-.064,.064);
  }
  camera.userData.helmYaw=yaw;
  const sn=sin(yaw),cs=cos(yaw);
  const sea=(x,z)=>m.open?swellY(x,z,m.time,m.wave,m.map):0;
  let x=rider.x,z=rider.z,level=sea(x,z)+rider.y;
  if(rider.out>0&&!reduce){
    fallTrack(rider,spill);
    const k=ramp(OUT_TIME-rider.out,0,.4);
    x=mix(x,spill.x,k);z=mix(z,spill.z,k);
    level=mix(level,sea(x,z)+max(0,spill.y-1),k);
  }
  // Leave headroom for the arc of a serve. The lens stays independent
  // of the ball so a spike never pulls the camera away from a turn.
  const volley=m.mode===0;
  const distance=(volley?10.95:8.65)+.78*run+1.24*narrow+1.84*size;
  const height=(volley?6.95:5.64)+.47*run+.63*narrow+1.01*size;
  // Look back along the boom for a breaker passing between lens and hull.
  // Lift before the camera reaches it and settle on a damped spring.
  let lift=level*.74;
  if(m.open&&m.wave&&m.map==='storm'){
    for(let i=0;i<3;i++){
      const d=distance*(.35+.3*i);
      lift=max(lift,sea(x+d*sn,z+d*cs)*.9);
    }
  }
  const y=height+spring('helmLift',lift,15);
  const eyeY=max(y,level+3.72+size);
  const fov=(volley?76+(touch?6:0)+6*narrow:62+13*narrow)+run*2.7+boost*3.1;
  camera.fov=fov;
  // The rider sits below the horizon. Keep extra room above touch controls
  // and avoid clipping the stern as the water drops away during a landing.
  const base=(volley?.155:.26)+.03*narrow+(touch?.12+.05*narrow:0);
  const half=Math.atan((touch?.68:.88)*Math.tan(fov*rad*.5));
  const stern=1.96+.82*size;
  const drop=eyeY-level+.12;
  // Share exceptional clearance between pitch and distance so the horizon
  // does not snap upwards just as the hull drops into a steep trough.
  const pitch=base+max(0,atan2(drop,distance-stern)-half-base)*(reduce?0:.45);
  const reach=max(distance,stern+drop/Math.tan(pitch+half));
  camera.position.set(x+sn*reach,eyeY,z+cs*reach);
  const bump=reduce?0:shake*.019*sin(m.time*93);
  camera.rotation.set(-pitch+bump,yaw,0,'YXZ');
}

// A switch moves on a boom around the rider. Interpolating the two world
// positions would send the lens straight through the helmet on a half turn.
// Keep the displayed pose separate from the destination rig so the latter
// can continue steering and tracking a moving target during the handoff.
const wrap=a=>atan2(sin(a),cos(a));
function readBoom(pose,camera,p,level){
  const yaw=camera.userData.helmYaw,c=cos(yaw),s=sin(yaw);
  const x=camera.position.x-p.x,z=camera.position.z-p.z;
  pose.along=x*s+z*c;
  pose.side=x*c-z*s;
  pose.height=camera.position.y-level;
  pose.yaw=yaw;
  pose.pitch=camera.rotation.x;
  pose.fov=camera.fov;
}

function rotateBoom(camera,p,level,move,goal,dt){
  readBoom(goal,camera,p,level);
  if(move.time===0){
    move.arc=wrap(goal.yaw-move.yaw);
    move.duration=.16+.15*abs(move.arc)/PI;
  }else{
    // Follow the same arc when the target crosses the +/- pi seam.
    move.arc+=wrap(goal.yaw-move.target);
  }
  move.target=goal.yaw;
  move.time+=dt;
  if(move.time>=move.duration)return false;
  const k=ease(move.time/move.duration);
  const yaw=move.yaw+move.arc*k,s=sin(yaw),c=cos(yaw);
  const along=mix(move.along,goal.along,k),side=mix(move.side,goal.side,k);
  camera.position.set(p.x+s*along+c*side,level+mix(move.height,goal.height,k),p.z+c*along-s*side);
  camera.rotation.set(mix(move.pitch,goal.pitch,k),yaw,0,'YXZ');
  camera.fov=mix(move.fov,goal.fov,k);
  camera.userData.helmYaw=yaw;
  return true;
}

// Analytic critically damped tracking. Each axis keeps its momentum when the
// subject changes direction. Neither steering nor the replay affects physics.
export function createRig(camera){
  const axes={},spill={},defense={},orbit={};
  const displayed={},move={},goal={};
  let cut=true,dt=0,previous='',out=false,turning=false;
  function spring(key,goal,hz){
    const a=axes[key]??={x:goal,v:0};
    if(cut){a.x=goal;a.v=0;return goal;}
    const r=a.x-goal,c=a.v+hz*r,k=Math.exp(-hz*dt);
    a.x=goal+(r+c*dt)*k;a.v=(a.v-hz*c*dt)*k;
    return a.x;
  }
  return (m,elapsed,wide,reduce,reset,shake,replay)=>{
    dt=elapsed;
    const helm=usesHelm(m,m.ps[0]);
    const locked=helm&&m.ballCam&&m.mode<2&&!m.ps[0].out;
    const type=replay?'replay':wide?'wide':locked?'ball':helm?'helm':'follow';
    const switching=type==='ball'&&previous==='helm'||type==='helm'&&previous==='ball';
    if(reset||reduce||out||m.ps[0].out>0||(type!==previous&&!switching))turning=false;
    else if(switching){
      // Another press takes over from the visible frame, even mid-turn.
      Object.assign(move,displayed);
      move.time=0;turning=true;
    }
    cut=reset||type!==previous||(out&&!m.ps[0].out);previous=type;out=m.ps[0].out>0;
    const {aspect}=camera,eye=camera.position,solo=m.mode>=2;
    camera.userData.homeGoal=0;
    camera.userData.ballCam=type==='ball';
    camera.userData.helm=type==='helm'||camera.userData.ballCam;
    if(camera.userData.helm){
      const rider=m.ps[0];
      if(turning&&!cut)camera.userData.helmYaw=move.target;
      if(camera.userData.ballCam)followBall(camera,m,orbit,spring,cut,dt,reduce,shake);
      else chase(camera,m,rider,spring,cut,dt,reduce,shake,spill);
      if(m.mode<2){
        const level=rider.y+(m.open?swellY(rider.x,rider.z,m.time,m.wave,m.map):0);
        if(turning)turning=rotateBoom(camera,rider,level,move,goal,dt);
        readBoom(displayed,camera,rider,level);
      }
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      return;
    }
    const altitudeAt=o=>m.open?swellY(o.x,o.z,m.time,m.wave,m.map):0;
    const rider=m.ps[0],p={...rider,y:rider.y+altitudeAt(rider)};
    // Timed sports only frame a short section of the route. An objective
    // eighty metres away should never shrink the rider to a distant dot.
    const dest=m.mode===2?m.circuitState.target:m.mode===3?m.demolition?.target:m.b;
    let b=m.b;
    if(solo){
      const dx=(dest?.x??p.x)-p.x,dz=(dest?.z??p.z)-p.z,k=min(1,13/(hypot(dx,dz)||1));
      b={x:p.x+dx*k,z:p.z+dz*k,y:1.75,vx:0,vz:0};
    }else if(m.open)b={...m.b,y:ballAltitude(m.b.y,altitudeAt(m.b))};
    const large=m.open&&m.mode!==0;
    if(replay){
      const f=replay.progress??0,dir=m.winner?1:-1;
      const side=replay.side;
      // Track the finish from inside the touchline, looking across the net.
      const close=ease(clamp((f-.52)/.48,0,1));
      const range=large?22:m.premier?18:12;
      const push=(replay.netTime??0)*3;
      eye.set(mix(b.x+side*range,side*(range-5-push),close),11-4*f-push*.62,
        mix(b.z-dir*13,dir*(m.halfZ-9),close));
      camera.fov=52+max(0,1.4-aspect)*27;
      camera.lookAt(b.x,b.y*.87+.3,b.z);
    }else if(wide){
      const pitch=m.premier||m.open?1.245:1.076;
      let range=m.open?max(m.halfZ*2.35,m.halfX*2.66/aspect):m.premier?max(86,61/aspect):max(51.5,40/aspect);
      let x=0,z=m.open?m.halfZ*.145:m.premier?5.8:4.3;
      if(m.local&&m.open&&m.mode===1&&!reduce){
        // Move the shared view with the play. A conservative fit around
        // the smoothed centre protects the corners when a skier respawns.
        let left=b.x,right=b.x,near=b.z,far=b.z;
        for(const q of m.ps){
          left=min(left,q.x);right=max(right,q.x);far=min(far,q.z);near=max(near,q.z);
        }
        x=spring('shareX',(left+right)*.5,4.7);
        z=spring('shareZ',(near+far)*.5+(near-far)*.065,4.7);
        const dx=max(right-x,x-left),dz=max(near-z,z-far);
        const floor=max(70,dz*2.35+15,(dx+4)*2.22/aspect+dz*.34+9);
        range=max(floor,spring('shareRange',floor*1.075,3.8));
      }
      eye.set(x,sin(pitch)*range,cos(pitch)*range+z);
      camera.rotation.set(-pitch,0,0,'YXZ');camera.fov=53;
    }else{
      const narrow=clamp(1.38-aspect,0,1),speed=clamp(hypot(p.vx,p.vz)/25,0,1);
      const run=reduce?0:speed,boost=reduce?0:p.boost?1:0;
      const back=max(0,b.z-p.z+.12*(b.vz-p.vz));
      const pull=ease(clamp(back/22,0,1)),dist=abs(b.x-p.x);
      // Leave space for the ball when it crosses behind the player. Keep
      // world up-screen aligned with the opposition goal for absolute inputs.
      const offset=clamp((b.x-p.x)*(.28+.20*pull)+b.vx*.052,-18,18);
      const x=p.x+offset+p.vx*.09;
      const altitude=max(0,b.y-4)*.35;
      const extra=max(0,dist-7)*(.29+.24*narrow)+narrow*6;
      const y=(reduce?10:solo?9.5:m.premier||large?7.05:8.25)+back*.43+pull*3.1+extra+altitude-run*.46+p.y*.41+max(0,altitudeAt(rider))*.35;
      const z=p.z+(solo?12.4:10.7)+back*.9+extra*.84+narrow*2+run*.45+max(0,p.vz)*.12;
      const followPitch=(solo?.434:m.premier||large?.335:.393)+.45*pull+.16*narrow+min(.21,extra*.028)+min(.13,back*.025);
      const lens=61+15*narrow+run*2.35+boost*4.25;
      let cover=0;
      if(m.balance&&m.mode===1&&!m.local){
        const threat=!p.out&&(m.phase==='live'||m.phase==='point')?homePressure(m,p,b,defense):0;
        // React quickly to a pass but relax slowly after a clearance.
        cover=clamp(spring('cover',threat,threat>(axes.cover?.x??0)?13:5),0,1);
        if(cover<.001)cover=0;
        camera.userData.homeGoal=cover;
        if(cover)goalFrame(defense,p,b,aspect,lens,altitudeAt,camera.userData.touch);
      }
      const aimX=cover?mix(x,defense.x,cover):x;
      const aimY=cover?mix(y,defense.y,cover):y;
      const aimZ=cover?mix(z,defense.z,cover):z;
      eye.set(spring('x',aimX,12),spring('y',aimY,9),max(spring('z',aimZ,13),p.z+8.8,b.z+5.25));
      const pitch=spring('pitch',cover?mix(followPitch,defense.pitch,cover):followPitch,9);
      let fov=spring('fov',lens,10);
      // Fit both bounding volumes after the spring step, including high lobs.
      const upper=min(atan2(eye.y-b.y-1.42,eye.z-b.z)-.113,
        atan2(eye.y-p.y-(p.titan>0?4.4:2.95),eye.z-p.z+1.85)-.085);
      const lower=atan2(eye.y+(m.open?1.05:.35),eye.z-max(p.z+1.68,b.z+1.14))+.07;
      fov=max(fov,(lower-upper)/rad);
      let angle=clamp(pitch,lower-fov*rad*.5,upper+fov*rad*.5);
      const horizontal=(o,r)=>atan2(abs(eye.x-o.x)+r,max(1,(eye.z-o.z)*cos(angle)+(eye.y-o.y)*sin(angle))*aspect*.91);
      const needed=max(horizontal(b,1.35),horizontal(p,1.6))*2/rad;
      fov=max(fov,needed);
      if(needed>99){
        // On tall screens dolly back along the optical axis instead of
        // stretching the lens. Projected subjects keep the same centre.
        const scale=1/(Math.tan(rad*49.5)*aspect*.91);
        const miss=(o,r)=>(abs(eye.x-o.x)+r)*scale-(eye.z-o.z)*cos(angle)-(eye.y-o.y)*sin(angle);
        const push=max(0,miss(b,1.35),miss(p,1.85));
        eye.y+=push*sin(angle);eye.z+=push*cos(angle);
      }
      const bank=spring('bank',reduce?0:.022*clamp(p.vx/18,-1,1)*speed,9);
      const n=reduce?0:shake;
      // Once controls are locked, follow the falling rider across the
      // water. Shared, reduced-motion and goal cameras keep their framing.
      if(m.balance&&p.out>0&&!reduce){
        fallTrack(p,spill);
        const k=ease(clamp((OUT_TIME-p.out)/.42,0,1));
        const water=altitudeAt(spill),height=water+max(0,spill.y);
        const distance=7.8+narrow*5;
        eye.x=mix(eye.x,mix(p.x,spill.x,.76),k);
        eye.y=mix(eye.y,max(4.5,height*.75+4.4,water+4.5),k);
        eye.z=mix(eye.z,spill.z+distance,k);
        angle=mix(angle,atan2(eye.y-height-.35,distance),k);
        fov=mix(min(99,fov),53+13*narrow,k);
      }
      camera.fov=min(99,fov);
      camera.rotation.set(-angle+n*.032*sin(m.time*93),0,bank+n*.039*cos(m.time*84),'YXZ');
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  };
}

// Bank and pitch form one rotation about [pitch, 0, -bank]. At half a
// turn both components can change sign, even if neither reaches pi.
function replayTilt(dst,a,b,k){
  const ax=a.bank??0,ay=a.pitch??0,bx=b.bank??0,by=b.pitch??0;
  const dot=ax*bx+ay*by;
  let scale=1;
  if(dot<0){
    // Measure the separation along the second pose's axis. Use the
    // equivalent point one revolution away only if it shortens the arc.
    const r=hypot(bx,by);
    if(r-dot/r>PI)scale=(r-2*PI)/r;
  }
  const x=mix(ax,bx*scale,k),y=mix(ay,by*scale,k);
  const length=hypot(x,y);
  const wrap=length>PI?(length-2*PI)/length:1;
  dst.bank=x*wrap;dst.pitch=y*wrap;
}

// A short, fixed-size ring stores only display poses. Sampled at 60 Hz from
// the 120 Hz match clock so even a dropped render frame keeps a clean replay.
export const replayTail=.82;
export function createReplay(){
  let match=null,head=0,count=0,goal=null,round=-1;
  const frames=Array.from({length:301},()=>({ps:[{},{},{},{}],b:{}}));
  const index=i=>frames[(head+frames.length-count+i)%frames.length];
  function record(m){
    if(m.mode!==1)return;
    if(m!==match||(m.round!==round&&m.phase!=='point')){head=count=0;goal=null;match=m;round=m.round;}
    if(goal||!(m.phase==='live'||m.phase==='point'))return;
    if(count&&m.time-index(count-1).time<.016&&m.phase!=='point')return;
    const frame=frames[head];frame.time=m.time;
    for(let i=0;i<m.ps.length;i++)Object.assign(frame.ps[i],m.ps[i]);
    Object.assign(frame.b,m.b);
    head=(head+1)%frames.length;count=min(frames.length,count+1);
    if(m.phase==='point')goal={time:m.time,side:m.b.x>0?-1:1,speed:Math.round(3.6*hypot(m.b.vx,m.b.vy,m.b.vz))};
  }
  function interpolate(a,b,k){
    if(k===1)return {...b};
    const dst={...a};
    for(const key of ['x','y','z','vx','vy','vz','turn','impact','lean','trim','landing','hot','spin','curve']){
      if(key in a)dst[key]=mix(a[key],b[key],k);
    }
    if('bank' in a||'pitch' in a)replayTilt(dst,a,b,k);
    if('angle' in a)dst.angle=a.angle+atan2(sin(b.angle-a.angle),cos(b.angle-a.angle))*k;
    // A kick timer starting or ending is a discrete change of animation.
    if(a.flip&&b.flip)dst.flip=mix(a.flip,b.flip,k);
    return dst;
  }
  function length(m){
    return m===match&&goal&&m.phase==='point'&&count>=3?goal.time-index(0).time+replayTail:0;
  }
  function sample(m,reduce,celebrating=false){
    const duration=length(m);
    if(celebrating||reduce||!duration||m.timer>duration+.00001)return null;
    const t=goal.time-max(0,m.timer-replayTail);
    const progress=clamp((duration-m.timer)/(duration-replayTail),0,1);
    let i=1;while(i<count-1&&index(i).time<t)i++;
    const a=index(i-1),b=index(i),k=clamp((t-a.time)/max(.0001,b.time-a.time),0,1);
    return {...goal,progress,netTime:max(0,replayTail-m.timer),b:interpolate(a.b,b.b,k),ps:m.ps.map((_,j)=>interpolate(a.ps[j],b.ps[j],k)),clock:t};
  }
  return {record,sample,length};
}
