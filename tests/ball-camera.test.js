import test from 'node:test';
import assert from 'node:assert/strict';
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {createRig} from '../src/camera.js';
import {Match,G,R} from '../src/sim.js';
import {openWaterY} from '../src/seascape.js';
import {ballAltitude} from '../src/swell.js';
import {waterY} from '../src/water.js';

const {sin,cos,abs,atan2,PI}=Math;
const wrap=a=>atan2(sin(a),cos(a));

function scene(options={},aspect=16/9){
  const circuit={reset(){},update(){return {target:{x:0,z:13}};}};
  const m=new Match({map:'coast',mode:1,balance:true,ride:'manual',circuit,...options});
  m.phase='live';m.ballCam=true;
  const camera=new PerspectiveCamera(54,aspect,.15,800),rig=createRig(camera);
  camera.userData.touch=aspect<1;
  const clip=new Matrix4(),frustum=new Frustum(),point=new Vector3();
  const sea=(x,z)=>m.open?openWaterY(x,z,m.time,m.wave,m.map):waterY(x,z,m.time,m.wave,m.premier);
  function draw({dt=1/60,wide=false,replay=null,reduce=false,reset=false}={}){
    rig(m,dt,wide,reduce,reset,0,replay);
    camera.getWorldDirection(point);
    return atan2(-point.x,-point.z);
  }
  // Check world-space clearance against the rendered water and sphere.
  // Merely projecting b.y misses floating balls on the face of a breaker.
  function framed(yaw,radius=R){
    const p=m.ps[0],b=m.b;
    assert.equal(camera.userData.ballCam,true);
    assert.equal(camera.userData.helm,true);
    assert.ok(abs(wrap(camera.userData.helmYaw-yaw))<1e-5,'HUD heading must match the lens');
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    function visible(name,x,y,z,r=0){
      point.set(x,y,z);
      const margin=Math.min(...frustum.planes.map(plane=>plane.distanceToPoint(point)))-r;
      assert.ok(margin>=-1e-5,name+' clipped by '+(-margin).toFixed(2)+' m on '+m.map+
        ' at '+m.time.toFixed(3)+' s, aspect '+aspect.toFixed(2));
    }
    const water=sea(b.x,b.z),level=sea(p.x,p.z)+p.y;
    const height=m.open?ballAltitude(b.y,water):b.y+Math.max(0,Math.min(1,1.95-b.y))*water;
    visible('ball',b.x,height,b.z,radius);
    visible('helmet',p.x,level+2.25,p.z);
    for(const [name,d,h] of [['bow',-1.82,.38],['stern',1.72,.23]]){
      visible(name,p.x+sin(p.angle)*d,level+h,p.z+cos(p.angle)*d);
    }
  }
  return {m,p:m.ps[0],b:m.b,camera,draw,framed};
}

test('A high diagonal volley stays in frame above the net and on the way down',()=>{
  for(const map of ['classic','storm'])for(const aspect of [16/9,390/844]){
    const {m,p,b,draw,framed}=scene({map,mode:0,ride:'assist'},aspect);
    const flight=2.4;
    for(let i=0;i<=144;i++){
      const t=i/60;
      m.time=6.9+t;
      Object.assign(p,{x:5-3*t,z:18,vx:-3,angle:1.45,y:Math.max(0,1.7-8.8*(t-2)**2)});
      Object.assign(b,{x:-9+7.5*t,z:-14+12*t,vx:7.5,vz:12,
        y:R+G*.5*t*(flight-t),vy:G*(flight*.5-t)});
      framed(draw());
    }
  }
});

test('A low cross behind the rider passes continuously through the yaw boundary',()=>{
  for(const aspect of [16/9,390/844]){
    const {m,p,b,draw,framed}=scene({map:'storm',premier:true},aspect);
    Object.assign(p,{x:0,z:0,angle:0});
    let last;
    for(let i=0;i<=120;i++){
      m.time=7.4+i/60;
      Object.assign(b,{x:-14+14*i/60,z:12,y:R,vx:14});
      const yaw=draw();
      framed(yaw);
      if(i)assert.ok(abs(wrap(yaw-last))<.1,'unexpected turn at '+i);
      if(i===60)assert.ok(cos(yaw)<-.85,'the camera must look back while the rider faces forward');
      last=yaw;
    }
  }
});

test('A fast pass directly over the rider does not flip the view in a single frame',()=>{
  for(const hz of [30,60,120])for(const offset of [-.08,0,.08]){
    const {m,p,b,camera,draw,framed}=scene({waves:false});
    Object.assign(p,{x:0,z:0,angle:0});
    const last=camera.quaternion.clone();
    for(let i=0;i<=hz*1.5;i++){
      const t=m.time=i/hz;
      Object.assign(b,{x:offset,z:26*(t-.6),vz:26,y:R+G*.5*t*(1.5-t),vy:G*(.75-t)});
      const yaw=draw({dt:1/hz});
      if(i)assert.ok(last.angleTo(camera.quaternion)<15/hz,'snap at '+t+' s, '+hz+' Hz');
      last.copy(camera.quaternion);
      // Allow the edge of the ball to graze the frame during the handoff.
      framed(yaw,abs(t-.6)<.5?0:R);
      if(i===hz*1.5)assert.ok(cos(yaw)<-.85,'must reacquire the shot behind us');
    }
  }
});

test('Disabling ball tracking returns to hull heading even with the ball behind',()=>{
  const {m,p,b,camera,draw,framed}=scene();
  Object.assign(p,{x:0,z:0,angle:.4});
  Object.assign(b,{x:2,z:23});
  framed(draw());
  m.ballCam=false;
  let yaw;
  for(let i=0;i<60;i++)yaw=draw();
  assert.ok(!camera.userData.ballCam);
  assert.equal(camera.userData.helm,true);
  assert.ok(abs(wrap(yaw-p.angle))<.04);
});

test('Wide view and replay take priority, then reacquire after kickoff or a respawn',()=>{
  const {m,camera,draw,framed}=scene({reef:true});
  framed(draw());
  for(const override of [{wide:true},{replay:{side:-1}}]){
    draw(override);
    assert.ok(!camera.userData.ballCam);
    assert.ok(!camera.userData.helm);
    m.begin();m.ballCam=true;
    framed(draw({reset:true}));
  }
  m.phase='live';
  const p=m.ps[0];
  Object.assign(p,{out:.2,fallSide:1,fallForce:.8,fallHeight:1});
  draw();
  Object.assign(p,{x:40,z:64,angle:-1.6,out:0});
  Object.assign(m.b,{x:27,z:82});
  framed(draw());
});

test('A saved ball camera preference leaves shared, map, legacy and non-ball cameras unchanged',()=>{
  for(const options of [{local:true},{ride:'map'},{balance:false},{mode:2},{mode:3}]){
    const {camera,m,draw}=scene(options);
    draw({reset:true});
    assert.ok(!camera.userData.ballCam);
    const pose=camera.matrixWorld.clone(),fov=camera.fov;
    m.ballCam=false;
    draw({reset:true});
    assert.ok(pose.equals(camera.matrixWorld));
    assert.equal(camera.fov,fov);
  }
});

test('Turning on the spot leaves a settled ball lock and the steering inputs independent',()=>{
  for(const ride of ['manual','assist']){
    const {m,p,b,camera,draw,framed}=scene({ride,waves:false});
    Object.assign(p,{x:6,z:10,angle:0});
    Object.assign(b,{x:-10,z:36,y:1.18});
    framed(draw({reduce:true}));
    const view=camera.matrixWorld.clone(),lens=camera.fov;
    for(let i=1;i<=120;i++){
      const angle=i*PI/60;
      Object.assign(p,{angle,boost:i>20,vz:-33});
      const yaw=draw({reduce:true});
      assert.equal(p.angle,angle);
      assert.ok(abs(wrap(yaw-atan2(p.x-b.x,p.z-b.z)))<1e-6);
      assert.equal(camera.rotation.z,0);
      assert.equal(camera.fov,lens);
      assert.ok(view.equals(camera.matrixWorld));
    }
  }
});
