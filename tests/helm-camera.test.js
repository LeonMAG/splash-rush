import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Match} from '../src/sim.js';
import {createRig} from '../src/camera.js';
import {openWaterY} from '../src/seascape.js';
import {waterY} from '../src/water.js';
import {OUT_TIME,fallTrack} from '../src/ejection.js';

const {sin,cos,abs,atan2,PI}=Math;
const wrap=a=>atan2(sin(a),cos(a));

function scene(options={},aspect=16/9){
  const circuit={reset(){},update(){return {target:{x:0,z:13}};}};
  const m=new Match({map:'coast',mode:1,balance:true,ride:'manual',circuit,...options});
  m.phase='live';
  const camera=new PerspectiveCamera(54,aspect,.15,800),rig=createRig(camera);
  camera.userData.touch=aspect<1;
  function draw({dt=1/60,wide=false,reduce=false,reset=false,shake=.16,replay=null}={}){
    rig(m,dt,wide,reduce,reset,shake,replay);
  }
  const sea=(x,z)=>m.open?openWaterY(x,z,m.time,m.wave,m.map):waterY(x,z,m.time,m.wave,m.premier);
  return {m,p:m.ps[0],camera,draw,sea};
}

test('Helm follows the hull on the first frame and across repeated turns in either direction',()=>{
  for(const hz of [30,60,120])for(const direction of [-1,1]){
    const {p,draw,camera}=scene();
    let last;
    for(let i=0;i<4*hz;i++){
      p.angle=wrap(2+direction*i*5.35/hz);
      draw({dt:1/hz});
      const yaw=camera.userData.helmYaw;
      assert.ok(abs(wrap(p.angle-yaw))<=(i?.064001:1e-8));
      if(i){
        const delta=wrap(yaw-last)*direction;
        assert.ok(delta>0&&delta<5.36/hz);
      }
      last=yaw;
    }
    p.angle+=PI;
    draw();
    assert.ok(abs(wrap(camera.userData.helmYaw-p.angle))<.065);
  }
});

test('All solo sports keep the helmet, stern, bow and horizon in frame through boosted jumps',()=>{
  const sports=[{mode:0},{mode:1},{mode:1,reef:true},{mode:1,premier:true},{mode:2},{mode:3}];
  const pt=new Vector3();
  for(const map of ['classic','lagoon','coast','storm'])for(const sport of sports){
    for(const aspect of [21/9,16/9,390/844]){
      const {p,m,camera,draw,sea}=scene({...sport,map,ride:aspect<1?'assist':'manual'},aspect);
      for(let i=0;i<240;i++){
        const t=m.time=6.9+i/60;
        Object.assign(p,{angle:t*1.6,x:10*sin(t),z:17*cos(t*2),vx:10*cos(t),vz:-34*sin(t*2),
          boost:i>50,y:4*Math.max(0,sin(t*3)),titan:i>=120?1:0});
        draw();
        const eye=camera.position,s=sin(p.angle),c=cos(p.angle),k=p.titan?1.44:1;
        const level=sea(p.x,p.z)+p.y;
        assert.ok(camera.userData.helm);
        assert.ok((eye.x-p.x)*s+(eye.z-p.z)*c>8.4);
        assert.equal(camera.rotation.z,0);
        const horizon=-Math.tan(camera.rotation.x)/Math.tan(camera.fov*PI/360);
        assert.ok(horizon>0&&horizon<.85);
        for(const [length,height] of [[0,2.25],[-1.82,.38],[1.72,.23]]){
          pt.set(p.x+s*k*length,level+k*height,p.z+c*k*length).project(camera);
          assert.ok(abs(pt.x)<.95&&abs(pt.y)<.96&&pt.z>0&&pt.z<1);
          if(!length)assert.ok(abs(pt.x)<1e-6);
        }
      }
    }
  }
});

test('A storm breaker crossing the boom clears the line of sight to the rider',()=>{
  for(const angle of [0,PI]){
    const {m,p,camera,draw,sea}=scene({map:'storm'});
    for(let i=0;i<150;i++){
      m.time=6.9+i/60;
      Object.assign(p,{angle,x:6,z:(54-i*.83)*cos(angle),vz:-50*cos(angle)});
      draw();
      const eye=camera.position,head=sea(p.x,p.z)+1.6;
      for(let j=1;j<=20;j++){
        const f=j/20;
        assert.ok(head+(eye.y-head)*f>sea(p.x+(eye.x-p.x)*f,p.z+(eye.z-p.z)*f));
      }
    }
  }
});

test('Reduced motion removes lens pumping, shake and turn lag while the ball stays independent',()=>{
  const {m,p,draw,camera}=scene({waves:false});
  p.angle=.92;
  draw({reduce:true,shake:0});
  const pose=camera.matrixWorld.clone(),fov=camera.fov;
  Object.assign(p,{vz:39,boost:true});
  Object.assign(m.b,{z:84,x:30,vz:32});
  for(let i=0;i<60;i++){
    m.time=i/60;
    draw({reduce:true,shake:1});
  }
  assert.ok(pose.equals(camera.matrixWorld));
  assert.equal(camera.fov,fov);
  p.angle=-1;
  draw({reduce:true});
  assert.equal(camera.userData.helmYaw,p.angle);
});

test('Wide, replay, local, map and legacy views retain their cameras and release cleanly',()=>{
  for(const options of [{local:true},{ride:'map'},{balance:false}]){
    const {camera,draw}=scene(options);
    draw();
    assert.equal(camera.userData.helm,false);
  }
  const {m,camera,draw}=scene();
  for(const override of [{wide:true},{replay:{side:-1}}]){
    draw(override);
    assert.equal(camera.userData.helm,false);
    m.begin();
    m.ps[0].angle=1.53;
    draw();
    assert.equal(camera.userData.helm,true);
    assert.equal(camera.userData.helmYaw,1.53);
  }
});

test('Capsize tracks the ejected pilot and cuts directly to the new spawn',()=>{
  const {p,camera,sea,draw}=scene();
  Object.assign(p,{angle:-2.3,fallForce:.9,fallSide:1,fallHeight:2});
  for(let i=0;i<120;i++){
    p.out=OUT_TIME-i/60;
    draw();
    const f=fallTrack(p,{});
    const v=new Vector3(f.x,sea(f.x,f.z)+f.y,f.z).project(camera);
    assert.ok(abs(v.x)<.95&&abs(v.y)<.95&&v.z>0&&v.z<1);
  }
  Object.assign(p,{x:40,z:64,angle:.12,out:0});
  draw();
  const pose=camera.matrixWorld.clone();
  draw({reset:true});
  assert.ok(pose.equals(camera.matrixWorld));
});

test('The incoming Volley serve stays in view from launch to landing',()=>{
  for(const [aspect,touch] of [[16/9,false],[4/3,false],[844/390,true],[390/844,true]]){
    const {m,p,camera,draw}=scene({mode:0,map:'lagoon',waves:false},aspect);
    camera.userData.touch=touch;
    m.serveBall();
    const ball=new Vector3(),pilot=new Vector3();
    for(let i=0;i<123;i++){
      const t=m.time=i/60;
      draw({shake:0});
      const b=m.b;
      const y=b.y+t*(b.vy-8.8*t),z=b.z+b.vz*t;
      ball.set(b.x,y+1.18,z).project(camera);
      pilot.set(p.x,p.y+.2,p.z+1.7).project(camera);
      assert.ok(ball.y<.96&&ball.z>0&&ball.z<1,'top of the serve at '+t);
      assert.ok(pilot.y>-.94&&pilot.z>0&&pilot.z<1);
    }
  }
});
