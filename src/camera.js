import {fallTrack,OUT_TIME} from './ejection.js';
import {ballAltitude,swellY} from './swell.js';
import {clamp,mix} from './sim.js';
const {sin,cos,hypot,PI,atan2,abs,min,max}=Math;
const rad=PI/180, ease=x=>x*x*(3-2*x);

// Analytic critically damped tracking. Each axis keeps its momentum when the
// subject changes direction. Neither steering nor the replay affects physics.
export function createRig(camera){
  const axes={},spill={};
  let cut=true,dt=0,previous='',out=false;
  function spring(key,goal,hz){
    const a=axes[key]??={x:goal,v:0};
    if(cut){a.x=goal;a.v=0;return goal;}
    const r=a.x-goal,c=a.v+hz*r,k=Math.exp(-hz*dt);
    a.x=goal+(r+c*dt)*k;a.v=(a.v-hz*c*dt)*k;
    return a.x;
  }
  return (m,elapsed,wide,reduce,reset,shake,replay)=>{
    dt=elapsed;
    const type=replay?'replay':wide?'wide':'follow';
    cut=reset||type!==previous||(out&&!m.ps[0].out);previous=type;out=m.ps[0].out>0;
    const {aspect}=camera,eye=camera.position,solo=m.mode>=2;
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
      const f=clamp(1-m.timer/2,0,1),dir=m.winner?1:-1;
      const side=replay.side;
      // Track the finish from inside the touchline, looking across the net.
      eye.set(side*((large?22:18)-6*f),6+4*f,dir*((large?m.halfZ-14:24)+5*f));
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
      eye.set(spring('x',x,12),spring('y',y,9),max(spring('z',z,13),p.z+8.8,b.z+5.25));
      const pitch=spring('pitch',(solo?.434:m.premier||large?.335:.393)+.45*pull+.16*narrow+min(.21,extra*.028)+min(.13,back*.025),9);
      let fov=spring('fov',61+15*narrow+run*2.35+boost*4.25,10);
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

// A short, fixed-size ring stores only display poses. Sampled at 60 Hz from
// the 120 Hz match clock so even a dropped render frame keeps a clean replay.
export function createReplay(){
  let match=null,head=0,count=0,goal=null,round=-1;
  const frames=Array.from({length:84},()=>({ps:[{},{},{},{}],b:{}}));
  const index=i=>frames[(head+frames.length-count+i)%frames.length];
  function record(m){
    if(!m.premier&&!(m.open&&m.mode===1))return;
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
    const dst={...a};
    for(const key of ['x','y','z','vx','vy','vz','turn','impact','bank','pitch','lean','landing','hot','spin','curve']){
      if(key in a)dst[key]=mix(a[key],b[key],k);
    }
    if('angle' in a)dst.angle=a.angle+atan2(sin(b.angle-a.angle),cos(b.angle-a.angle))*k;
    if(a.flip&&b.flip)dst.flip=mix(a.flip,b.flip,k);
    return dst;
  }
  function sample(m,reduce){
    if(reduce||m!==match||!goal||m.phase!=='point'||m.timer>2||count<3)return null;
    const t=mix(index(0).time,goal.time,clamp((2-m.timer)/1.83,0,1));
    let i=1;while(i<count-1&&index(i).time<t)i++;
    const a=index(i-1),b=index(i),k=clamp((t-a.time)/max(.0001,b.time-a.time),0,1);
    return {...goal,b:interpolate(a.b,b.b,k),ps:m.ps.map((_,j)=>interpolate(a.ps[j],b.ps[j],k)),clock:t};
  }
  return {record,sample};
}
