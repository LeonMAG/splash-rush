import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera, Vector3} from 'three';
import {opener,preRace,makeBroadcast,START_CUT,CAMERA_READY} from '../src/broadcast.js';
import {createRig} from '../src/camera.js';
import {Match,DT,idle} from '../src/sim.js';
import {crestDistance,swellY} from '../src/swell.js';
import {prepareBall} from '../src/ball-physics.js';
import {createRider} from '../src/riders.js';

test('La presentación no modifica la simulación y cede la cámara antes de la salida',()=>{
  for(const map of ['storm','coast','lagoon'])for(const aspect of [16/9,390/844,4/3]){
    const m=new Match({map,mode:1,premier:true});
    const camera=new PerspectiveCamera(54,aspect,.15,800),rig=createRig(camera);
    for(let i=0;i<320;i++){
      m.step(DT,idle);
      rig(m,DT,false,false,i===0,0,null);
      const before=camera.projectionMatrix.clone(),pose=camera.matrixWorld.clone(),time=m.time;
      preRace(camera,m,false,false);
      assert.equal(m.time,time);
      assert.equal(m.remaining,120);
      assert.equal(m.phase,'count');
      if(time<CAMERA_READY){
        const p=m.ps[0],h=swellY(p.x,p.z,time,m.wave,map);
        for(const [y,z] of [[.25,1.71],[2.25,.25],[.43,-1.81]]){
          const q=new Vector3(p.x,h+y,p.z+z).project(camera);
          assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y))<1&&q.z<1,JSON.stringify([map,aspect,time,q]));
        }
      }else{
        assert.ok(before.equals(camera.projectionMatrix));
        assert.ok(pose.equals(camera.matrixWorld));
      }
    }
    assert.ok(!opener({...m,time:0},true));
    assert.ok(!opener({...m,time:0,round:1},false));
  }
});
test('Las señales de presentación y repetición suenan solo una vez, aunque se dibuje el mismo instante',()=>{
  const els={},events=[];
  const get=id=>els[id]??={style:{},classList:{toggle(){}}};
  const frame=makeBroadcast(get,{event:name=>events.push(name)});
  const m=new Match({map:'coast',mode:1});
  for(const t of [0,.5,START_CUT-.1,START_CUT,START_CUT,1.9,2.4]){
    m.time=t;frame(m,false,'Fútbol','Costa Coral','Oleaje medio');
  }
  assert.deepEqual(events,['walkout','wipe']);
  assert.ok(get('opener').hidden&&get('wipe').hidden);
  m.round=1;m.phase='point';
  for(const t of [2.4,2.12,2,1.92,1.79]){m.timer=t;frame(m,false);}
  assert.deepEqual(events,['walkout','wipe','wipe']);
  frame(new Match({map:'coast',mode:1}),true);
  assert.equal(events.length,3);
  assert.ok(get('opener').hidden&&get('wipe').hidden);
});
test('La primera cresta de Cabo Tormenta deja salir a ambos equipos y la siguiente vuelve a ser peligrosa',async t=>{
  await prepareBall();
  for(const premier of [true,false]){
    const m=new Match({map:'storm',mode:1,premier,local:true,emit:()=>{}});
    t.after(()=>m.dispose());
    const away=m.ps[1];
    let crossed=false,last;
    while(m.time<3.96){
      m.step(DT,idle,idle);
      if(m.phase!=='live')continue;
      const d=crestDistance(away.x,away.z,m.time);
      if(last>0&&d<=0)crossed=true;
      last=d;
      for(const p of m.ps)assert.ok(!p.tumble);
    }
    assert.ok(crossed);
    for(const p of m.ps.slice(0,2)){
      m.time=7.49;
      Object.assign(p,{x:0,z:0,y:0,vy:0,boost:false,crest:1,shield:0,titan:0,safe:0});
      p.z=-crestDistance(p.x,0,m.time)-.05;
      m.drive(p,idle,DT);assert.ok(p.tumble>1);
    }
  }
});
test('Los acabados de la moto tienen mallas finitas y desaparecen al alejar la cámara',()=>{
  for(const team of [0,1]){
    const jet=createRider(team);
    const count=()=>{let n=0;jet.traverseVisible(o=>{if(o.isMesh)n++;});return n;};
    const near=count();jet.userData.detail(false);assert.ok(count()<near);
    jet.userData.detail(true);assert.equal(count(),near);
    for(let i=0;i<=18;i++){
      jet.userData.animate(.8*i,i/18,Math.cos(i),i%2===0,.5,.5,.5);
      jet.updateMatrixWorld(true);
      jet.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    }
    jet.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});
  }
});
