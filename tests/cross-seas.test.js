import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';

globalThis.__BALANCE__=true;
const {frontsAt,crossHeight,setSeaSeed}=await import('../src/cross-seas.js');
const {swellY,crestDistance,crossing}=await import('../src/swell.js');
const {makeSea}=await import('../src/seascape.js');
delete globalThis.__BALANCE__;

const {abs,exp,hypot}=Math;
const dt=1/120;

test('A challenge seed reproduces the same fronts across replays and out-of-order time samples',()=>{
  const times=[6,12.12,21,30,39,48.5,57,65.9,75,84,93,102,111.2];
  const sample=t=>[swellY(0,0,t,1,'storm'),swellY(-5,8,t,1,'coast')];
  setSeaSeed(82761);
  const a=times.map(sample);
  setSeaSeed(82762);
  assert.notDeepEqual(times.map(sample),a);
  setSeaSeed(82761);
  assert.deepEqual(times.slice().reverse().map(sample).reverse(),a);
  const dirs=new Set();
  for(const t of times){
    for(const f of frontsAt(t))if(f.amplitude>.3)dirs.add(Math.floor(Math.atan2(f.nx,f.nz)*2/Math.PI));
    assert.equal(swellY(0,0,t,0,'storm'),0);
  }
  assert.equal(dirs.size,4);
});

test('Linear, curved and compact crests share a smooth envelope and signed troughs',()=>{
  setSeaSeed(0);
  const widths=[];
  for(const t of [12,21,30]){
    const f=frontsAt(t).find(f=>f.amplitude>0);
    widths.push(f.width);
    // Evaluate in the moving frame. q follows the crest and r runs across it.
    function sample(q,r){
      const along=f.offset+r/f.invDepth-f.bend*q*q,side=f.lateral+q;
      return crossHeight(f.nx*along-f.nz*side,f.nz*along+f.nx*side,t);
    }
    assert.ok(abs(sample(0,0)-f.amplitude)<1e-8);
    assert.ok(abs(sample(f.width,0)-f.amplitude/Math.E)<1e-8);
    assert.ok(sample(0,-1)<0&&sample(0,1)<0);
    assert.equal(f.bend===0,t===30);
  }
  assert.ok(Math.min(...widths)*2<Math.max(...widths));
  // Each packet slot is recycled while its envelope is zero.
  for(let t=3;t<=120;t+=9)for(let x=-60;x<=60;x+=4){
    const y=at=>swellY(x,1.3*x,at,1,'storm');
    assert.ok(abs(y(t-1e-5)-y(t+1e-5))<.002);
  }
});

test('A second wave can build or cancel part of the primary breaker at the same point',()=>{
  setSeaSeed(0);
  let high=null,low=null;
  for(let i=40;i<400;i++){
    const t=i*.1;
    for(let x=-60;x<=60;x+=3){
      const z=-crestDistance(x,0,t);
      const h=crossHeight(x,z,t);
      if(!high||h>high.h)high={x,z,t,h};
      if(!low||h<low.h)low={x,z,t,h};
    }
  }
  assert.ok(high.h>.45&&low.h<-.2);
  for(const {x,z,t,h} of [high,low]){
    assert.ok(abs(crestDistance(x,z,t))<1e-8);
    // At d=0 the original longitudinal breaker has a known amplitude.
    const lip=1-.19*exp(-36/24)+.34*exp(-256/39);
    const roll=.093*Math.sin(.31*z+.13*x-1.78*t)+.06*Math.cos(.43*x-.16*z-1.22*t);
    const primary=lip*(.97+.16*Math.sin(.16*x-.67*t))+roll;
    for(const [map,power] of [['lagoon',.29],['coast',1.55],['storm',3.87]]){
      const extra=swellY(x,z,t,1,map)-power*primary;
      assert.ok(abs(extra-power*h)<1e-8);
    }
  }
});

test('Only a real crest crossing produces a local normal and propagation speed',()=>{
  setSeaSeed(0);
  const f=frontsAt(12)[0];
  const {nx,nz,width,bend,lateral,speed}=f;
  for(const q of [-width*.6,width*.6]){
    const x=-nx*bend*q*q-nz*(lateral+q),z=-nz*bend*q*q+nx*(lateral+q);
    const body={},hits=[];
    for(let i=-60;i<=60;i++){
      const hit=crossing(body,x,z,12+i*dt,1,'storm');
      if(hit)hits.push(hit);
    }
    assert.equal(hits.length,1);
    const e=hits[0];
    assert.ok(abs(hypot(e.nx,e.nz)-1)<1e-8);
    assert.ok(abs(e.speed-speed*(nx*e.nx+nz*e.nz))<1e-8);
    assert.ok((nx*e.nz-nz*e.nx)*bend*q>0);
  }
  for(const [wave,map] of [[0,'storm'],[1,'lagoon']]){
    const body={};
    for(let i=-60;i<=60;i++)assert.equal(crossing(body,0,0,12+i*dt,wave,map),null);
  }
  const body={};
  for(const [x,t] of [[0,11.8],[0,12.2],[0,11.8],[-44,11.8+dt],[44,11.8+2*dt]]){
    assert.equal(crossing(body,x,0,t,1,'coast'),null,'seek or teleport produced a false hit');
  }
});

test('A floating football skips once along each passing front but lobs and kickoffs are protected',async t=>{
  const {Match,R}=await import('../src/sim.js');
  const {openStep}=await import('../src/open-ball.js');
  const {prepareBall}=await import('../src/ball-physics.js');
  await prepareBall();
  setSeaSeed(0);
  for(const [time,side] of [[12,1],[21,-1]]){
    for(const [map,y,grace] of [['storm',R,0],['lagoon',R,0],['storm',8,0],['storm',R,99]]){
      const events=[];
      const m=new Match({map,mode:1,balance:true,emit:name=>events.push(name)});
      t.after(()=>m.dispose());
      const b=m.b;
      b.y=y;m.phase='live';m.breakerGrace=grace;
      for(let i=-20;i<=24;i++){m.time=time+i*dt;openStep(m,dt);}
      if(map==='storm'&&y===R&&!grace){
        assert.deepEqual(events,['splash']);
        assert.ok(b.y>R+.1&&side*b.vx>abs(b.vz)&&hypot(b.vx,b.vz)<2);
      }else{
        assert.deepEqual(events,[]);
        assert.equal(hypot(b.vx,b.vz),0);
      }
    }
  }
});

test('The sea mesh and spray receive the physics coefficients for every sport and replay time',()=>{
  setSeaSeed(61234);
  const scene=new Scene(),uniforms={mode:{value:0},venue:{value:2},clock:{value:0}};
  const draw=makeSea(scene,uniforms);
  const [water,spray]=scene.children;
  assert.equal(water.material.uniforms.crossAxis,spray.material.uniforms.crossAxis);
  for(const mode of [0,1,2,3])for(const time of [11.77,16.3,21.5,12,65.7,30]){
    draw({time,mode,ps:[],wave:1},false);
    const a=uniforms.crossAxis.value,k=uniforms.crossShape.value;
    for(let x=-45;x<=45;x+=3)for(let z=-90;z<=90;z+=5){
      let sum=0;
      for(const j of [0,4]){
        const q=-a[j+1]*x+a[j]*z-a[j+3];
        const r=(a[j]*x+a[j+1]*z-a[j+2]+k[j+1]*q*q)*k[j+2];
        if(abs(r)<=4)sum+=k[j+3]*(1-2*r*r)*exp(-r*r-(q*k[j])**2);
      }
      assert.ok(abs(sum-crossHeight(x,z,time))<1e-5);
    }
  }
});
