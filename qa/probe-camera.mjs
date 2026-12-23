// Headless, reproducible framing probe. Run from work with node qa/probe-camera.mjs.
// Counts only live play. Replays deliberately leave the pilot to follow the shot.
// Optional environment: FPS=30 SECONDS=250 WIDE=1 REDUCE=1 DETAIL=1.
// Out = centre outside the frustum, Crop = at least one sampled landmark
// (rider) or part of the mathematical sphere (football) outside the frustum.
// This does not measure occlusion by arena geometry or interface elements.
import { PerspectiveCamera, Frustum, Vector3, Matrix4 } from 'three';
import { Match, DT, R, idle } from '../src/sim.js';
import { createRig } from '../src/camera.js';
import { waterY } from '../src/water.js';
import { prepareReef } from '../src/navigation.js';

const screens = { '21:9':21/9,'16:9':16/9,'4:3':4/3,'1:1':1,'3:4':.75,'9:16':9/16,'390:844':390/844 };
const frequency=Number(process.env.FPS||60),stride=1/(frequency*DT);
if(!Number.isInteger(stride))throw new Error('FPS must divide the 120 Hz physics rate.');
const reduced=process.env.REDUCE==='1';
const wide=process.env.WIDE==='1';
const seconds=Number(process.env.SECONDS||100);
const counts=()=>({n:0,ball:0,hull:0,ballClip:0,hullClip:0,both:0,lateral:0,above:0,behind:0,capped:0,off:0,worst:0,max:0,peak:0,pSide:0,pUp:0,pDown:0,pBehind:0,pWorst:0,pTime:0,pMax:0});
const ratio=(x,n)=>(100*x/n).toFixed(3);
const mat=new Matrix4(), frustum=new Frustum(), screen=new Vector3(),pos=new Vector3();
function record(r,m,dt,reset,shake){
  const {rig,camera:c,stats:s}=r;
  rig(m,dt,wide,reduced,reset,shake,null);
  if(m.phase!=='live'){s.off=s.pTime=0;return;}
  s.n++;
  const [p]=m.ps,b=m.b,water=(o)=>waterY(o.x,o.z,m.time,m.wave,m.premier);
  mat.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  frustum.setFromProjectionMatrix(mat);
  pos.set(b.x,b.y+Math.max(0,1.95-b.y)*water(b),b.z);
  const ballOut=!frustum.containsPoint(pos);
  if(frustum.planes.some(plane=>plane.distanceToPoint(pos)<R))s.ballClip++;
  screen.copy(pos).applyMatrix4(mat);
  if(!Number.isFinite(screen.x+screen.y+screen.z))throw new Error('Invalid camera projection.');
  const y=p.y+water(p);
  const hullOut=!frustum.containsPoint(pos.set(p.x,y+.86,p.z));
  const ax=Math.sin(p.angle),az=Math.cos(p.angle);
  // Stern, bow, helmet and midships are approximate rider landmarks.
  const cropped=hullOut||!frustum.containsPoint(pos.set(p.x+1.79*ax,y+.18,p.z+1.79*az))
    ||!frustum.containsPoint(pos.set(p.x-1.82*ax,y+.38,p.z-1.82*az))
    ||!frustum.containsPoint(pos.set(p.x,y+2.25,p.z));
  if(cropped)s.hullClip++;
  if(hullOut){
    s.hull++;
    pos.set(p.x,y+.86,p.z).applyMatrix4(mat);
    if(Math.abs(pos.x)>1)s.pSide++;
    if(pos.y>1)s.pUp++;
    if(pos.y< -1)s.pDown++;
    if(b.z>p.z)s.pBehind++;
    s.pWorst=Math.max(s.pWorst,++s.pTime);
    if(Math.max(Math.abs(pos.x),Math.abs(pos.y))>s.pMax){
      s.pMax=Math.max(Math.abs(pos.x),Math.abs(pos.y));
      s.pSample=[r.strategy,m.playTime,p.x,p.y,p.z,b.x,b.y,b.z,c.fov,pos.x,pos.y].map(v=>typeof v==='number'?v.toFixed(2):v);
    }
  }else s.pTime=0;
  if(ballOut){
    s.ball++;
    if(hullOut)s.both++;
    if(Math.abs(screen.x)>1)s.lateral++;
    if(screen.y>1)s.above++;
    if(b.z>p.z)s.behind++;
    if(c.fov>=98.99)s.capped++;
    s.off++;s.worst=Math.max(s.worst,s.off);
    if(Math.max(Math.abs(screen.x),Math.abs(screen.y))>s.max){
      s.max=Math.max(Math.abs(screen.x),Math.abs(screen.y));
      s.sample=[r.strategy, m.playTime, p.x,p.y,p.z,b.x,b.y,b.z,c.fov,screen.x,screen.y].map(v=>typeof v==='number'?v.toFixed(2):v);
    }
  }else s.off=0;
  s.peak=Math.max(c.fov,s.peak);
}
function input(m,strategy,t){
  const b=m.b,p=m.ps[0];
  let x=b.x+b.vx*.19-p.x,z=b.z+b.vz*.19-p.z;
  if(strategy==='idle')return idle;
  if(strategy==='cross'){
    x=Math.sin(1.09*t+.3)*22-p.x;
    z=Math.cos(.63*t)*33-p.z;
  }
  const d=Math.hypot(x,z)||1;
  return {x:x/d,z:z/d,boost:d>3.5,jump:(strategy==='cross'?t%2.1<.14||t%2.1>.29&&t%2.1<.49:b.y>2.65&&d<5.4)};
}
await prepareReef();
const rows=[];
for(const mode of ['Premier','Fútbol','Arrecife']){
  const stats=Object.fromEntries(Object.keys(screens).map(k=>[k,counts()]));
  for(const [j,strategy] of ['chase','cross','idle'].entries()){
    const settings={mode:1,premier:mode==='Premier',reef:mode==='Arrecife',level:[2,1,1][j],waves:true};
    let frame=0,live=0,seed=21755+j*7167;
    while(live<seconds*frequency){
      let shake=0;
      const m=new Match({...settings,seed:seed++,emit:name=>{
        if(['clash','smash','point','bumper'].includes(name))shake=.16;
        else if(['bump','dodge'].includes(name))shake=.082;
        else if(['hit','splash'].includes(name))shake=.068;
      }});
      const rigs=Object.entries(screens).map(([k,aspect])=>{
        const camera=new PerspectiveCamera(54,aspect,.15,380);
        return {camera,rig:createRig(camera),strategy,stats:stats[k]};
      });
      let reset=true,a=idle;
      while(m.phase!=='over'&&live<seconds*frequency){
        const prevRound=m.round,prevPhase=m.phase;
        for(let i=0;i<stride;i++){
          if(frame++%14===0)a=input(m,strategy,m.playTime);
          m.step(DT,a);
        }
        reset ||= m.phase==='count'&&(prevPhase!=='count'||m.round!==prevRound);
        shake*=Math.exp(-9.9/frequency);
        for(const r of rigs)record(r,m,1/frequency,reset,shake);
        if(m.phase==='live')live++;
        reset=false;
      }
    }
  }
  for(const [screen,s] of Object.entries(stats)){
    const pc=key=>ratio(s[key],s.n);
    rows.push({mode,screen,N:s.n,'pOut%':pc('hull'),'bOut%':pc('ball'),'pCrop%':pc('hullClip'),'bCrop%':pc('ballClip'),
      'pMaxSec':(s.pWorst/frequency).toFixed(2),'bMaxSec':(s.worst/frequency).toFixed(2),pTop:s.pUp,bSide:s.lateral,'maxFov':s.peak.toFixed(1)});
    if(process.env.DETAIL&&s.sample)console.log(mode,screen,'B strategy,time,p.xyz,b.xyz,fov,ndc.xy',s.sample.join(' '));
    if(process.env.DETAIL&&s.pSample)console.log(mode,screen,'P side,up,down,behind,worstSec',s.pSide,s.pUp,s.pDown,s.pBehind,(s.pWorst/frequency).toFixed(2),'strategy,time,p.xyz,b.xyz,fov,ndc.xy',s.pSample.join(' '));
  }
}
console.log({frequency,reduced,wide,secondsPerStrategy:seconds});
console.table(rows);
