import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createRig} from '../src/camera.js';
import {Match} from '../src/sim.js';
import {openWaterY} from '../src/seascape.js';

const {sin,cos,abs,atan2,PI}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const bearing=(p,b)=>atan2(p.x-b.x,p.z-b.z);

function scene({hz=60,aspect=16/9,mode=1,ride='manual'}={}){
  const m=new Match({map:'coast',balance:true,waves:false,ride,mode});
  const p=m.ps[0],b=m.b;
  m.phase='live';m.ballCam=false;
  Object.assign(p,{x:0,z:0,angle:0});
  Object.assign(b,{x:0,z:24});
  const camera=new PerspectiveCamera(54,aspect,.15,800),rig=createRig(camera);
  camera.userData.touch=aspect<1;
  const point=new Vector3();
  function draw({wide=false,reset=false,reduce=false,replay=null}={}){
    rig(m,1/hz,wide,reduce,reset,0,replay);
    camera.getWorldDirection(point);
    return atan2(-point.x,-point.z);
  }
  // Inspect the output matrices rather than either camera's intended heading.
  function follow(options){
    const yaw=draw(options);
    assert.ok(abs(wrap(camera.userData.helmYaw-yaw))<1e-5,'HUD must follow the actual heading');
    const horizon=point.set(-sin(yaw),0,-cos(yaw)).multiplyScalar(1000).add(camera.position);
    assert.ok(abs(horizon.project(camera).y)<1,'horizon left the frame');
    assert.ok(abs(camera.matrixWorld.elements[1])<1e-5,'horizon tilted');
    const level=p.y+openWaterY(p.x,p.z,m.time,m.wave,m.map);
    for(const [name,d,h] of [['helmet',0,2.25],['bow',-1.82,.38],['stern',1.72,.23]]){
      point.set(p.x+d*sin(p.angle),level+h,p.z+d*cos(p.angle)).project(camera);
      assert.ok(abs(point.x)<1&&abs(point.y)<1&&abs(point.z)<1,name+' left the frame');
    }
    return yaw;
  }
  return {m,p,b,camera,draw,follow};
}

test('Half turns orbit the pilot in both directions at 30, 60 and 120 Hz',()=>{
  for(const hz of [30,60,120])for(const aspect of [16/9,390/844]){
    const {m,p,b,camera,follow}=scene({hz,aspect});
    let last=follow();
    const eye=()=>atan2(camera.position.x-p.x,camera.position.z-p.z);
    let boom=eye();
    for(const track of [true,false]){
      m.ballCam=track;
      const target=track?bearing(p,b):p.angle;
      let intermediate=false;
      for(let i=1;i<=hz/2;i++){
        const yaw=follow(),next=eye();
        // Leave headroom above the expected peak of about 17 radians/sec.
        assert.ok(abs(wrap(yaw-last))*hz<20,'lens snapped at '+hz+' Hz');
        assert.ok(abs(wrap(next-boom))*hz<20,'camera teleported at '+hz+' Hz');
        if(abs(cos(yaw))<.55&&abs(cos(next))<.55)intermediate=true;
        last=yaw;boom=next;
      }
      assert.ok(intermediate,'expected a side view between the two head-on views');
      assert.ok(abs(wrap(last-target))<.05,'orbit did not settle');
    }
  }
});

test('Aligned switches ease the lens without spinning, and nearby headings use the short arc across pi',()=>{
  const {m,p,b,camera,follow}=scene({mode:0,ride:'assist'});
  p.z=15;
  Object.assign(b,{x:0,z:-5,y:10});
  follow();
  const start=camera.fov;
  m.ballCam=true;
  const lenses=[];
  for(let i=0;i<30;i++){
    assert.ok(abs(follow())<.05);
    lenses.push(camera.fov);
  }
  const end=camera.fov;
  if(abs(end-start)>.1)assert.ok(lenses.some(f=>(f-start)*(f-end)<0),'lens changed in one frame');

  m.ballCam=false;
  p.angle=PI-.25;
  Object.assign(b,{x:2,z:22,y:2});
  follow({reset:true});
  m.ballCam=true;
  let yaw;
  for(let i=0;i<30;i++){
    yaw=follow();
    assert.ok(cos(yaw)<-.85,'took the long way around');
  }
  assert.ok(abs(wrap(yaw-bearing(p,b)))<.05);
});

test('A second press reverses an unfinished turn from the displayed pose',()=>{
  const {m,b,follow}=scene();
  b.x=-10;
  let yaw=follow();
  for(const [track,frames] of [[true,8],[false,7],[true,6],[false,30]]){
    m.ballCam=track;
    const start=yaw;
    for(let i=0;i<frames;i++){
      const next=follow();
      assert.ok(abs(wrap(next-yaw))<20/60,'snap on a rapid switch');
      yaw=next;
    }
    assert.ok(track?yaw>start:yaw<start,'second input was ignored');
  }
  assert.ok(abs(yaw)<.05);
});

test('Moving targets keep updating during the orbit without writing back into the match',()=>{
  const {m,p,b,follow}=scene({ride:'assist'});
  b.x=-4;
  let last=follow();
  for(let i=1;i<=72;i++){
    const t=m.time=i/60;
    m.ballCam=t<=.6;
    Object.assign(p,{x:-5*t,z:-8*t,vx:-5,vz:-8,angle:t,y:Math.max(0,1.8-8.8*(t-.5)**2)});
    Object.assign(b,{x:-4+16*t,vx:16,z:24-8*t,vz:-8});
    const before=structuredClone([m.ps,b,m.time,m.ballCam]);
    const yaw=follow();
    assert.deepEqual([m.ps,b,m.time,m.ballCam],before);
    assert.ok(abs(wrap(yaw-last))<20/60,'moving target caused a discontinuity');
    if(i===36)assert.ok(abs(wrap(yaw-bearing(p,b)))<.12);
    last=yaw;
  }
  assert.ok(abs(wrap(last-p.angle))<.1);
});

test('Replay, wide view, respawn and explicit cuts discard an unfinished orbit',()=>{
  for(const interrupt of ['replay','wide','respawn','reset']){
    const {m,p,b,follow,draw}=scene();
    follow();
    m.ballCam=true;
    for(let i=0;i<6;i++)follow();
    if(interrupt==='replay')draw({replay:{side:-1}});
    if(interrupt==='wide')draw({wide:true});
    if(interrupt==='respawn'){
      Object.assign(p,{out:.2,fallSide:1,fallForce:.8,fallHeight:1});
      draw();
    }
    Object.assign(p,{out:0,x:34,z:64});
    Object.assign(b,{x:47,z:51});
    const yaw=follow({reset:interrupt==='reset'});
    assert.ok(abs(wrap(yaw-bearing(p,b)))<.03,interrupt+' kept a stale orbit');
  }
});

test('Reduced motion can skip the orbit while retaining the selected view',()=>{
  const {m,p,b,follow}=scene();
  follow({reduce:true});
  for(const track of [true,false]){
    m.ballCam=track;
    let yaw;
    for(let i=0;i<36;i++)yaw=follow({reduce:true});
    const target=track?bearing(p,b):p.angle;
    assert.ok(abs(wrap(yaw-target))<.05);
    assert.ok(abs(wrap(follow()-target))<.05);
  }
});
