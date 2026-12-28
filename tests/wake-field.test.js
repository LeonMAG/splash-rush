import test from 'node:test';
import assert from 'node:assert/strict';
import {createWakeField,WIDTH,DEPTH,STEP} from '../src/wake-field.js';
import {waterContact,createWater} from '../src/water.js';
import {Scene} from 'three';

function setup(){
  const field=createWakeField(),actors=new Float32Array(20),wet=new Float32Array(10);
  const sample=(x,z,channel=2)=>field.pixels[4*((z+DEPTH/2)*WIDTH+x+WIDTH/2)+channel];
  const advance=(dt=STEP)=>field.advance(dt,actors,wet);
  return {field,actors,wet,sample,advance};
}

test('Normal water has no wake texture or extra shader sampler',()=>{
  const scene=new Scene();
  createWater(scene);
  assert.equal(scene.children[0].material.uniforms.wakeField,undefined);
  assert.doesNotMatch(waterContact,/sampler2D wakeField/);
});

test('A landing sends a pressure wave outside the splash and damps back to rest',()=>{
  const {field,advance,sample}=setup();
  const calm=field.pixels.slice();
  field.disturb(-.5,-.5,.7);
  assert.equal(advance(STEP/2),false);
  assert.equal(advance(STEP/2),true);
  const initial=sample(-1,-1);
  assert.ok(initial>0);
  assert.equal(sample(5,-1,0),128);
  for(let i=0;i<12;i++)advance();
  assert.notEqual(sample(5,-1,0),128);
  assert.ok(sample(-1,-1)<initial);
  for(let i=0;i<120;i++)advance();
  assert.deepEqual(field.pixels,calm);
  assert.equal(advance(),false);
});

test('Surface motion leaves both rider and ball trails while idle and airborne slots stay dry',()=>{
  const {field,actors,wet,sample,advance}=setup();
  const calm=field.pixels.slice();
  for(let i=0;i<5;i++){
    actors[4*i]=i*12-24;
    actors[4*i+3]=i===2?0:30;
    wet[2*i]=i===1?0:1;
  }
  for(let step=0;step<12;step++){
    for(let i=0;i<5;i++)actors[4*i+1]=step;
    advance();
  }
  assert.ok(sample(-24,0)>sample(24,0));
  assert.ok(sample(24,0)>0);
  assert.equal(sample(-12,0),0);
  assert.equal(sample(0,0),0);
  field.reset();
  assert.deepEqual(field.pixels,calm);
});

test('Identical constant speed paths sample the same grid at 30 and 60 Hz',()=>{
  function drive(hz){
    const {field,actors,wet,advance}=setup();
    actors[2]=30;
    wet[0]=1;
    for(let i=1;i<=hz;i++){
      actors[0]=30*i/hz;
      advance(1/hz);
    }
    return field.pixels;
  }
  assert.deepEqual(drive(30),drive(60));
});

test('A long stall advances at most three steps and impulses cannot wrap at the border',()=>{
  const a=setup(),b=setup();
  a.field.disturb(120,0,1);
  assert.equal(a.advance(),false);
  for(const s of [a,b])s.field.disturb(64,104,1);
  a.advance(42);
  for(let i=0;i<3;i++)b.advance();
  assert.deepEqual(a.field.pixels,b.field.pixels);
  assert.equal(a.sample(-65,-105),0);
});

test('A replay keeps wakes between poses, then rewinding or restarting clears the texture',async()=>{
  globalThis.__WAKE_LAB__=true;
  try{
    const {createWater}=await import('../src/water.js?trial');
    const scene=new Scene(),draw=createWater(scene);
    const texture=scene.children[0].material.uniforms.wakeField.value;
    const match={score:[0,0],mode:2,phase:'live',ps:[{x:0,z:0,vx:24,vz:0,y:0}]};
    const calm=texture.image.data.slice();
    draw(1,0,match);
    assert.ok(texture.image.data.some((v,i)=>v!==calm[i]));
    match.phase='point';
    match.ps[0].vx=0;
    draw(1.05,0,Object.create(match));
    assert.ok(texture.image.data.some((v,i)=>v!==calm[i]));
    draw(.5,0,Object.create(match));
    assert.deepEqual(texture.image.data,calm);
    match.phase='live';
    match.ps[0].vx=24;
    draw(2,0,match);
    assert.ok(texture.image.data.some((v,i)=>v!==calm[i]));
    match.phase='count';
    draw(2.1,0,match);
    assert.deepEqual(texture.image.data,calm);
  }finally{delete globalThis.__WAKE_LAB__;}
});

test('Crossing hull tracks keep their earlier paths, then remain still while paused',()=>{
  const {actors,wet,field,advance,sample}=setup();
  wet[0]=wet[2]=1;
  actors[2]=actors[7]=30;
  for(let i=-9;i<=3;i++){
    actors[0]=actors[5]=i;
    advance();
  }
  assert.ok(sample(-7,0)>0 && sample(0,-7)>0 && sample(0,0)>0);
  const paused=field.pixels.slice();
  for(let i=0;i<30;i++)assert.equal(advance(0),false);
  assert.deepEqual(field.pixels,paused);
});
