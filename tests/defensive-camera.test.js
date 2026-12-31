import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createRig} from '../src/camera.js';
import {Match,R} from '../src/sim.js';
import {OPEN} from '../src/pitch.js';
import {ballAltitude,swellY} from '../src/swell.js';

const screens=[21/9,16/9,4/3,3/4,390/844];
function scene(aspect,options={}){
  const m=new Match({map:'coast',balance:true,mode:1,waves:false,...options});
  m.phase='live';
  const camera=new PerspectiveCamera(54,aspect,.15,800),rig=createRig(camera);
  const project=(x,y,z)=>new Vector3(x,y,z).project(camera);
  const draw=({wide=false,reset=false,reduce=false,hz=60,replay=null}={})=>{
    rig(m,1/hz,wide||m.local,reduce,reset,.16,replay);
    return camera.userData.homeGoal;
  };
  function framed(x,y,z,edge=.88){
    const v=project(x,y,z);
    assert.ok(v.z<1&&v.z>0&&Math.abs(v.x)<edge&&Math.abs(v.y)<edge,
      'subject '+[x,y,z]+' at '+aspect+' projects to '+v.toArray());
    return v;
  }
  function checkGoal(edge){
    for(const side of [-1,1]){
      const x=side*OPEN.mouth;
      framed(x,OPEN.bar,m.halfZ,edge);
      const foot=framed(x,0,m.halfZ,edge);
      assert.ok(foot.y<-.4,'home goal must stay in the lower part of the screen');
    }
    assert.equal(camera.rotation.y,0);
  }
  return {m,p:m.ps[0],b:m.b,q:m.ps.at(-1),camera,draw,checkGoal,framed};
}

test('A long pitch waits for danger near the new home goal and frames both posts',()=>{
  for(const aspect of screens){
    const {m,p,b,q,draw,checkGoal}=scene(aspect,{longPitch:true});
    Object.assign(p,{z:65});
    Object.assign(b,{z:84,vz:12});
    Object.assign(q,{z:80});
    assert.equal(draw({reset:true}),0);
    for(const body of [p,b,q])body.z+=m.halfZ-OPEN.z;
    assert.equal(draw({reset:true}),1);
    checkGoal();
  }
});

test('Defensive framing holds both home posts, the ball and both riders in a fixed orientation',()=>{
  for(const sport of [{},{reef:true},{premier:true}])for(const aspect of screens){
    const {m,p,b,q,draw,checkGoal,framed,camera}=scene(aspect,{...sport,map:'storm',waves:true});
    for(const reduce of [false,true])for(const [x,z,bx,bz] of [
      [0,45,0,73],[5,86,-2,96],[0,102,2,102],[47,72,17,79],[-51,83,20,90]
    ]){
      Object.assign(p,{x,z,vx:8,vz:13,y:2.6,titan:1});
      Object.assign(b,{x:bx,z:bz,vz:19,y:5});
      Object.assign(q,{x:bx+3,z:bz-4});
      m.time=1.2;
      assert.equal(draw({reset:true,reduce}),1);
      const level=o=>swellY(o.x,o.z,m.time,m.wave,m.map);
      checkGoal();
      const y=ballAltitude(b.y,level(b));
      for(const s of [-1,1]){
        framed(b.x+s*R,y,b.z);
        framed(b.x,y+s*R,b.z);
      }
      for(const r of [p,q]){
        framed(r.x,r.y+level(r),r.z);
        framed(r.x,r.y+level(r)+(r.titan?3.5:2.4),r.z);
      }
      assert.ok(camera.fov<=77);
    }
  }
});

test('A fast pass opens the view in time and a clearance releases it gradually',()=>{
  for(const aspect of screens)for(const hz of [30,60,120]){
    const {m,p,b,q,draw,checkGoal,camera}=scene(aspect);
    Object.assign(p,{x:4,z:54,vz:15});
    let prior=0;
    for(let i=0;i<5*hz;i++){
      const t=m.time=i/hz;
      p.z=Math.min(96,54+t*15);
      Object.assign(b,{x:2,z:t<=2?26+t*36:98-(t-2)*38,vz:t<=2?36:-38});
      Object.assign(q,{x:3,z:Math.min(95,22+t*36),vz:36});
      const focus=draw({hz,reset:i===0});
      if(t>=1.2&&t<=2.1)checkGoal(.94);
      if(t>=2.1&&t<=2.2)assert.ok(focus>.85);
      if(t>=4.5)assert.equal(focus,0);
      if(i)assert.ok(Math.abs(focus-prior)<5/hz);
      prior=focus;
      assert.equal(camera.rotation.y,0);
    }
  }
});

test('A slow dribble past the pilot or a fast run onto a loose ball triggers cover',()=>{
  const {p,q,b,draw,checkGoal}=scene(16/9,{premier:true});
  Object.assign(p,{z:65});
  Object.assign(b,{z:78,vz:1});
  Object.assign(q,{x:2,z:75,vz:3});
  assert.equal(draw({reset:true}),1);
  checkGoal();
  p.z=92;b.vz=0;q.vz=26;
  assert.equal(draw({reset:true}),1);
  checkGoal();
  q.out=1;
  assert.equal(draw({reset:true}),0);
  q.out=0;q.vz=0;p.z=65;
  assert.equal(draw({reset:true}),1);
  q.x=b.x=57;b.vz=20;
  assert.equal(draw({reset:true}),0);
  q.x=b.x=0;b.z=0;
  assert.equal(draw({reset:true}),0);
});

test('Only live solo open football follow views open for a defensive play',()=>{
  for(const options of [{balance:false},{local:true},{mode:0},{map:'classic'},{}]){
    const {p,b,m,draw}=scene(16/9,options);
    p.z=63;b.z=84;b.vz=22;
    const solo=m.balance&&!m.local&&m.mode===1;
    assert.equal(draw({reset:true}),solo?1:0);
    assert.equal(draw({wide:true}),0);
    assert.equal(draw({replay:{side:1}}),0);
    p.out=1;assert.equal(draw({reset:true}),0);
    p.out=0;m.phase='count';
    assert.equal(draw({reset:true}),0);
  }
});
