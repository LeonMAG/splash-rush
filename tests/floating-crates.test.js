import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Matrix4,Vector3} from 'three';
import {Match,DT} from '../src/sim.js';
import {openGates} from '../src/circuit.js';
import {OPEN_REEFS} from '../src/navigation.js';
import {attach,stepItems,RISE_TIME} from '../src/items.js';
import {createDrops} from '../src/drop-view.js';

function setup(options={}){
  const events=[];
  const m=new Match({map:'coast',mode:1,local:true,balance:true,waves:false,
    circuit:{reset(){},update(){return {time:45,score:0};}},
    emit(name,id,p){events.push({name,id,x:p?.x,z:p?.z});},...options});
  const run=(seconds,inputs=[])=>{
    for(let i=0;i<Math.round(seconds/DT);i++){
      m.time+=DT;
      stepItems(m,DT,inputs);
    }
  };
  return {m,run,events};
}
const driveOver=(p,d)=>Object.assign(p,{x:d.x,z:d.z});

test('The first crates surface only after 20 live seconds and reset at the next serve',()=>{
  const {m,run}=setup();
  while(m.phase==='count')m.step(DT);
  assert.ok(m.time>2);assert.equal(m.drops.length,0);
  run(20-DT);assert.equal(m.drops.length,0);
  run(DT);assert.equal(m.drops.length,2);
  assert.ok(m.drops.every(d=>d.rising&&d.wait===RISE_TIME));
  const [a]=m.ps;
  driveOver(a,m.drops[0]);
  run(RISE_TIME-DT);assert.equal(a.item,'');
  run(DT);assert.ok(a.item);assert.equal(m.dropPeriod,18);
  m.point(0);
  while(m.phase==='point')m.step(DT);
  assert.equal(m.phase,'count');assert.equal(m.drops.length,0);
  assert.equal(m.ps[0].item,'');assert.equal(m.dropPeriod,20);
  while(m.phase==='count')m.step(DT);
  run(20-DT);assert.equal(m.drops.length,0);
});

test('Each half samples clear water away from riders, reefs, gates and the ball',()=>{
  for(const map of ['lagoon','coast','storm']){
    for(const mode of [0,1,2,3]){
      const locations=new Set();
      for(let i=1;i<=16;i++){
        const {m,run}=setup({seed:i*3187,mode,map,reef:mode===1&&i%2===0,premier:mode===1&&i%2===1});
        m.firstDrop=DT;
        run(DT);
        if(mode===3){assert.equal(m.drops.length,0);continue;}
        assert.deepEqual(m.drops.map(d=>Math.sign(d.z)),[1,-1]);
        for(const d of m.drops){
          assert.ok(Math.abs(d.x)<=m.halfX-4&&Math.abs(d.z)<=m.halfZ-4);
          const gap=p=>Math.hypot(d.x-p.x,d.z-p.z);
          assert.ok(m.ps.every(p=>gap(p)>=(mode===1?6:4.5)));
          if(mode<2)assert.ok(gap(m.b)>=4);
          if(mode===2)assert.ok(openGates(map).every(g=>gap(g)>=4.7));
          if(m.reef)assert.ok(OPEN_REEFS.every(r=>gap(r)>=r.r+2.3));
          locations.add(Math.sign(d.x)+','+Math.sign(d.z));
        }
      }
      if(mode!==3)assert.equal(locations.size,4);
    }
  }
});

test('A blocked half retries instead of spawning under a stationary hull',()=>{
  const {m,run}=setup();
  m.random=()=>.5;
  m.ps[0].z=m.halfZ*.5;
  run(20);
  const [a,b]=m.drops;
  assert.ok(a.wait>0&&!a.rising);assert.ok(b.rising);
  m.ps[0].x=16;run(.5);
  assert.ok(a.rising&&a.wait===RISE_TIME);
});

test('Waiting cannot bank crates. Simultaneous pickups accelerate both halves down to eight seconds',()=>{
  const {m,run,events}=setup();
  run(20+RISE_TIME);
  const old=structuredClone(m.drops),seed=m.seed;
  run(100);assert.deepEqual(m.drops,old);
  assert.equal(m.dropPeriod,20);assert.equal(m.seed,seed);
  for(const interval of [16,12,8,8]){
    const [a,b]=m.drops;
    m.ps.forEach((p,i)=>{p.item='';driveOver(p,m.drops[i]);});
    run(DT);assert.ok(m.ps.every(p=>p.item&&p.rollTime>0));
    assert.equal(m.dropPeriod,interval);
    assert.equal(a.wait,interval);assert.equal(b.wait,interval);
    const [first,second]=events.filter(e=>e.name==='crateBreak').slice(-2);
    assert.deepEqual([first.id,first.x,first.z],[0,a.x,a.z]);
    assert.deepEqual([second.id,second.x,second.z],[1,b.x,b.z]);
    run(interval-DT);assert.ok(m.drops.every(d=>d.wait>0&&!d.rising));
    run(DT);assert.ok(m.drops.every(d=>d.rising));
    run(RISE_TIME);assert.ok(m.drops.every(d=>!d.wait&&!d.rising));
  }
  assert.equal(events.filter(e=>e.name==='crateBreak').length,8);
  assert.equal(events.filter(e=>e.name==='rollStart').length,8);
});

test('A missed pickup leaves the crate in play. A later one preserves progress across the field',()=>{
  const {m,run}=setup();
  run(20+RISE_TIME);
  const [a,b]=m.ps;
  driveOver(a,m.drops[0]);driveOver(b,m.drops[1]);
  a.y=3;b.item='shield';
  run(1);assert.equal(m.dropPeriod,20);
  a.y=0;run(DT);assert.equal(m.dropPeriod,18);
  run(9-DT);assert.equal(m.drops[1].wait,0);
  b.item='';run(DT);
  assert.ok(Math.abs(m.drops[0].wait-8)<1e-8);
  assert.equal(m.drops[1].wait,16);
});

test('Crate and ripple follow both slopes without consuming random numbers. Broken panels respect reduced motion',()=>{
  const {m,run}=setup();
  const scene=new Scene(),doc=globalThis.document;
  const pen=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>pen})};
  let draw;
  try{draw=createDrops(scene);}
  finally{if(doc===undefined)delete globalThis.document;else globalThis.document=doc;}
  const [pool]=scene.children;
  const [shards,crate,ring]=pool.children;
  const surface=(x,z)=>.4*x-.6*z;
  const matrix=new Matrix4(),normal=new Vector3(-.4,1,.6).normalize();
  draw(m,surface,false);assert.equal(crate.count,0);
  run(20);
  const [d]=m.drops,seed=m.seed;
  draw(m,surface,false);crate.getMatrixAt(0,matrix);
  assert.ok(matrix.elements[13]<surface(d.x,d.z)-1);
  run(RISE_TIME);
  draw(m,surface,false);crate.getMatrixAt(0,matrix);
  assert.ok(matrix.elements[13]>surface(d.x,d.z));
  assert.ok(new Vector3(0,1,0).transformDirection(matrix).dot(normal)>.999);
  ring.getMatrixAt(0,matrix);
  assert.ok(new Vector3(0,0,1).transformDirection(matrix).dot(normal)>.999);
  assert.equal(m.seed,seed);
  driveOver(m.ps[0],d);run(DT);
  draw(m,surface,false);
  assert.equal(crate.count,7);assert.equal(shards.count,12);assert.equal(ring.count,1);
  draw(m,surface,true);
  assert.equal(crate.count,1);assert.equal(shards.count,0);
  run(.5);draw(m,surface,false);assert.equal(crate.count,1);assert.equal(shards.count,0);
});

test('A magnet release only earns extra ball speed on a fast straight turbo run',()=>{
  for(const [speed,boost,angle,shot] of [[0,true,0,31],[38,false,0,31],[38,true,Math.PI/2,31],[38,true,0,41]]){
    const {m,run}=setup();
    const [p]=m.ps;
    Object.assign(p,{magnet:3,itemTime:3,active:'magnet',aimX:0,aimZ:-1,angle,boost,vz:-speed});
    attach(m,p);
    run(DT,[{item:true}]);
    assert.equal(m.b.owner,-1);assert.equal(-m.b.vz,shot);
  }
});
