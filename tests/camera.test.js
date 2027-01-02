import test from 'node:test';
import assert from 'node:assert/strict';
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {createReplay,createRig} from '../src/camera.js';
import {Match,DT,idle,R} from '../src/sim.js';

function lens(aspect){
  const c=new PerspectiveCamera(54,aspect,.15,380),rig=createRig(c);
  const clip=new Matrix4(),frustum=new Frustum(),point=new Vector3();
  function draw(m,{dt=1/60,wide=false,reduce=false,reset=false,shot=null}={}){
    const view=shot?Object.assign(Object.create(m),{ps:shot.ps,b:shot.b,time:shot.clock}):m;
    rig(view,dt,wide,reduce,reset,.16,shot);
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
    const {b,ps:[p]}=view;
    point.set(b.x,b.y,b.z);
    const where=' at '+aspect.toFixed(3)+' t='+view.time.toFixed(2);
    assert.ok(frustum.planes.every(plane=>plane.distanceToPoint(point)>=R),'Ball clipped'+where);
    if(shot)return;
    const dx=Math.sin(p.angle),dz=Math.cos(p.angle);
    for(const [length,height] of [[0,.86],[0,2.25],[1.79,.18],[-1.82,.38]]){
      point.set(p.x+length*dx,p.y+height,p.z+length*dz);
      assert.ok(frustum.containsPoint(point),'Rider clipped'+where);
    }
  }
  return draw;
}

// The same unobstructed shot is played twice so recording, sampling and
// camera motion can be checked against a match with no rendering at all.
function shotMatch(sign=-1){
  const m=new Match({mode:1,premier:true,local:true,waves:false});
  m.serveBall();
  m.botInputs=[idle,idle,idle,idle];m.botClock=10;
  Object.assign(m.b,{x:-4.2*sign,z:0,vz:sign*25});
  return m;
}

test('Replays at either goal preserve simulation and return to kickoff',()=>{
  for(const sign of [-1,1]){
    const m=shotMatch(sign),control=shotMatch(sign),film=createReplay();
    const cameras=[lens(16/9),lens(390/844)];
    const samples=[];
    let scoredAt=0,sawNextKickoff=false;
    for(let i=0;i<120*10;i++){
      m.step(DT);control.step(DT);film.record(m);
      const shot=film.sample(m,false,m.phase==='point'&&!scoredAt);
      assert.equal(film.sample(m,true),null);
      if(m.phase==='point'&&!scoredAt){
        assert.equal(shot,null);
        assert.equal(m.winner,sign<0?0:1);
        scoredAt=m.time;
        control.timer=m.timer=film.length(m);
      }
      if(shot){
        assert.equal(m.phase,'point');
        assert.equal(shot.ps.length,4);
        assert.ok(shot.speed>0);
        assert.notEqual(shot.b,m.b);
        assert.notEqual(shot.ps[0],m.ps[0]);
        for(const draw of cameras)draw(m,{shot});
        if(samples.length){
          const prev=samples.at(-1);
          assert.ok(shot.clock>=prev.clock-1e-8);
          assert.ok((shot.b.z-prev.b.z)*sign>=-1e-8);
        }
        samples.push(shot);
      }
      if(m.phase==='count'){
        assert.equal(shot,null);
        sawNextKickoff=true;
      }
      if(sawNextKickoff&&m.phase==='live'){
        assert.equal(shot,null);
        break;
      }
    }
    assert.ok(sawNextKickoff&&samples.length>60);
    assert.ok(samples[0].clock>0&&samples[0].clock<scoredAt-.7);
    assert.ok(samples.some(s=>s.b.z*sign>37&&Math.abs(s.clock-scoredAt)<.15));
    assert.deepEqual(JSON.parse(JSON.stringify(m)),JSON.parse(JSON.stringify(control)));
  }
});

test('Replay history stays isolated across rounds, matches and sports',()=>{
  const film=createReplay(),m=shotMatch();
  for(let i=0;i<120*5&&!film.sample(m,false);i++){m.step(DT);film.record(m);}
  const pose=film.sample(m,false);
  assert.ok(pose);
  const savedX=pose.b.x,savedZ=pose.ps[0].z;
  pose.b.x=1000;pose.ps[0].z=-1000;
  assert.equal(film.sample(m,false).b.x,savedX);
  assert.equal(film.sample(m,false).ps[0].z,savedZ);
  assert.equal(m.b.x,savedX);
  assert.equal(m.ps[0].z,savedZ);
  for(let i=0;i<120*4&&m.phase!=='count';i++){m.step(DT);film.record(m);}
  assert.equal(m.phase,'count');
  // A goal with no trajectory to replay cannot reuse the previous clip.
  m.serveBall();m.point(1);m.timer=1.2;film.record(m);
  assert.equal(film.sample(m,false),null);
  const fresh=shotMatch(1);
  fresh.point(1);fresh.timer=1.2;film.record(fresh);
  assert.equal(film.sample(fresh,false),null);
  assert.equal(film.sample(m,false),null);
  const classic=new Match({mode:1,local:true});
  classic.serveBall();
  for(let i=0;i<60;i++){classic.step(DT);film.record(classic);}
  classic.point(0);classic.timer=1;film.record(classic);
  assert.equal(film.sample(classic,false).ps.length,2);
});

test('Follow view keeps the craft when the ball moves behind it and tracks cross-field shots',()=>{
  for(const aspect of [21/9,16/9,4/3,1,3/4,9/16,390/844]){
    for(const options of [{premier:true},{},{reef:true}])for(const reduce of [false,true]){
      const draw=lens(aspect),m=new Match({mode:1,local:false,...options});
      m.serveBall();
      const p=m.ps[0],b=m.b;
      // Recorded edge cases from opposite-corner runs and boosted jumps.
      const poses=m.premier?
        [[-12.28,3.07,-25.17,15.97,1.18,27.96],[-21.24,0,31.68,16.18,1.27,34.88]]:
        [[-11.61,1.98,-20.46,12.16,1.4,11.82],[-12.17,.06,19.2,12.73,1.18,19.42]];
      for(const [x,y,z,bx,by,bz] of poses)for(const sign of [1,-1]){
        Object.assign(p,{x:sign*x,y,z,angle:sign*.75,boost:true,vx:sign*15});
        Object.assign(b,{x:sign*bx,y:by,z:bz});
        draw(m,{reduce,reset:true});
      }
      // Smooth flight in the opposite direction exercises tracking lag.
      for(let i=0;i<180;i++){
        const t=m.time=i/30,k=m.premier?1.7:1;
        Object.assign(p,{x:11*k*Math.sin(t),y:2.9*Math.max(0,Math.sin(t*5)),z:18*k*Math.cos(t),vx:11*k*Math.cos(t),vz:-18*k*Math.sin(t),angle:t});
        Object.assign(b,{x:-12*k*Math.sin(t),y:R+7*Math.sin(t*2)**2,z:-18*k*Math.cos(t),vx:-12*k*Math.cos(t),vz:18*k*Math.sin(t)});
        draw(m,{dt:1/30,reset:i===0,reduce});
      }
    }
  }
});

test('Local wide view keeps both goal lines and sidelines visible after switching cameras',()=>{
  for(const aspect of [16/9,4/3,390/844])for(const premier of [false,true]){
    const draw=lens(aspect),m=new Match({mode:1,premier,local:true});
    m.serveBall();
    draw(m,{reset:true});
    for(const side of [-1,1])for(const end of [-1,1]){
      Object.assign(m.ps[0],{x:side*(premier?15:12),z:-end*(premier?36:20)});
      Object.assign(m.b,{x:side*2,z:end*(premier?37.9:21.9),y:R});
      draw(m,{wide:true});
      Object.assign(m.b,{x:-side*(premier?22.8:12.8),z:0,y:6});
      draw(m,{wide:true});
    }
    draw(m);
  }
});

test('A complete replay samples five real seconds at 1x and ends in net recoil',()=>{
  const m=shotMatch(),film=createReplay();
  for(let i=0;i<=840;i++){
    m.time=i*DT;m.b.x=m.time*2;
    if(i===840)m.point(0);
    film.record(m);
  }
  m.timer=film.length(m);
  assert.ok(Math.abs(m.timer-5.82)<.02);
  const start=film.sample(m,false);
  for(const delta of [.25,1.8,3.8,4.9]){
    m.timer=film.length(m)-delta;
    const frame=film.sample(m,false);
    assert.ok(Math.abs(frame.clock-start.clock-delta)<1e-8);
    assert.ok(Math.abs(frame.b.x-start.b.x-2*delta)<1e-8);
  }
  m.timer=.2;
  const tail=film.sample(m,false);
  assert.equal(tail.clock,7);
  assert.ok(Math.abs(tail.netTime-.62)<1e-8);
});
