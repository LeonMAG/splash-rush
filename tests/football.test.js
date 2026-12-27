import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,DT,R,idle} from '../src/sim.js';
import {PREMIER,CLASSIC} from '../src/football.js';

function kickoff(options={}){
  const events=[];
  const m=new Match({mode:1,premier:true,local:true,waves:false,...options,emit:(name,id)=>events.push([name,id])});
  const run=(n,a=idle,b=idle)=>{for(let i=0;i<n;i++)m.step(DT,a,b);};
  const count=type=>events.filter(([name])=>name===type).length;
  m.serveBall();
  return {m,events,count,run};
}

test('Premier pairs two opposing local players with two autonomous teammates',()=>{
  const {m,run}=kickoff();
  assert.equal(m.mode,1);
  assert.deepEqual(m.ps.map(p=>p.id),[0,1,2,3]);
  assert.deepEqual(m.ps.map(p=>p.z),[22,-22,28,-28]);
  assert.equal(m.pads.length,8);
  run(70,{...idle,x:1},{...idle,x:-1});
  assert.ok(m.ps[0].x>5&&m.ps[1].x< -5);
  assert.ok(m.ps[2].x> -11&&m.ps[3].x<11);
  assert.ok(m.ps[2].z>26&&m.ps[3].z< -26);
});

test('The clock counts 120 seconds of live play without a three-goal limit',()=>{
  const {m,run}=kickoff();
  m.score=[2,2];
  Object.assign(m.b,{z:-37.98,vz:-11});
  run(1);
  assert.equal(m.phase,'point');
  assert.equal(m.timer,2.6);
  assert.deepEqual(m.score,[3,2]);
  assert.equal(m.remaining,120-DT);
  run(310);
  assert.equal(m.phase,'point');
  run(6);
  assert.equal(m.phase,'count');
  assert.equal(m.remaining,120-DT);
  m.serveBall();
  m.remaining=.025;
  run(3);
  assert.equal(m.winner,0);
  assert.equal(m.phase,'over');
});

test('A scoreless tie keeps the ball live and a golden goal ends play',()=>{
  const {m,run,count}=kickoff();
  m.remaining=DT;
  m.b.vx=2;
  run(8);
  assert.equal(m.remaining,0);
  assert.equal(m.phase,'live');
  assert.ok(m.overtime&&m.b.x>0);
  assert.equal(count('overtime'),1);
  Object.assign(m.b,{z:37.96,vz:15});
  run(1);
  assert.equal(m.phase,'point');
  run(320);
  assert.equal(m.winner,1);
  assert.equal(m.phase,'over');
  assert.equal(count('point'),1);
  assert.equal(count('win'),1);
});

test('An equalizer at the buzzer triggers a golden goal kickoff',()=>{
  const {m,run,count}=kickoff();
  m.remaining=DT;
  m.score=[0,1];
  Object.assign(m.b,{z:-37.97,vz:-15});
  run(1);
  assert.deepEqual(m.score,[1,1]);
  run(320);
  assert.equal(m.phase,'count');
  assert.equal(m.overtime,true);
  assert.equal(count('overtime'),1);
  run(210);
  assert.equal(m.phase,'live');
  assert.equal(count('overtime'),1);
});

test('Opposing bows lift the ball once even a few milliseconds apart',()=>{
  for(const gap of [0,.28]){
    const {m,events,count}=kickoff();
    Object.assign(m.ps[0],{z:2.5,vz:-20,boost:true});
    Object.assign(m.ps[1],{z:-2.5-gap,vz:20,boost:true});
    m.soccer(DT);
    assert.deepEqual(events.at(-1),['clash',-1]);
    assert.ok(Math.hypot(m.b.vx,m.b.vz)<1e-8);
    assert.equal(m.b.last,-1);
    assert.ok(m.b.vy>13);
    for(let i=0;i<20;i++)m.soccer(DT);
    assert.equal(count('clash'),1);
    assert.equal(m.rally,1);
  }
});

test('Triple contact and clash winner are order independent',()=>{
  function play(order){
    const {m,events}=kickoff();
    Object.assign(m.ps[0],{z:2.2,vz:-11});
    Object.assign(m.ps[1],{z:-2.2,vz:17});
    Object.assign(m.ps[2],{x:-2.3,z:0,vx:23,boost:true});
    m.ps=order.map(i=>m.ps[i]);
    m.soccer(DT);
    assert.equal(m.b.last,0);
    assert.ok(m.b.vx>0&&m.b.vy>6);
    return {b:m.b,ps:m.ps.sort((a,b)=>a.id-b.id),events};
  }
  assert.deepEqual(play([0,1,2,3]),play([2,3,1,0]));
});

test('Head-on riders separate and an airborne rider clears the collision',()=>{
  for(const y of [0,2]){
    const {m,count}=kickoff();
    const [a,b]=m.ps;
    Object.assign(a,{x:-1,z:9,vx:18,y});
    Object.assign(b,{x:1,z:9,vx:-18});
    m.soccer(DT);
    if(y){assert.equal(count('bump'),0);assert.equal(a.vx,18);}
    else{
      assert.ok(b.x-a.x>2.48&&a.vx<0&&b.vx>0);
      assert.equal(count('bump'),1);
      assert.ok(a.impact>0&&b.impact>0);
    }
  }
});

test('The second jump aims and strengthens the strike once per flight',()=>{
  for(const options of [{},{premier:false},{premier:false,reef:true}]){
    const {m,run,count}=kickoff(options);
    const jump={...idle,jump:true},p=m.ps[0];
    run(15,jump);
    assert.equal(count('dodge'),0);
    assert.equal(p.canFlip,true);
    run(1);
    Object.assign(m.b,{x:p.x+2.9,y:p.y+1.5,z:p.z});
    run(1,{...jump,x:1});
    assert.ok(p.flip>0&&p.vx>16&&!p.canFlip);
    assert.ok(m.b.vx>34&&m.b.hot>1);
    assert.equal(m.b.last,0);
    assert.equal(count('smash'),1);
    run(1);
    run(1,{...jump,x:-1});
    assert.equal(count('dodge'),1);
    assert.ok(p.vx>0);
  }
});

test('Both goal frames reflect shots off posts and crossbar along the contact normal',()=>{
  for(const f of [PREMIER,CLASSIC])for(const side of [-1,1])for(const post of [true,false]){
    const {m}=kickoff({premier:f===PREMIER});
    Object.assign(m.b,{x:post?f.mouth-.5:0,y:post?R:f.bar-.5,z:side*(f.z-1.37),vz:side*21});
    m.soccer(DT);
    assert.ok(m.b.vz*side<0);
    assert.ok(post?m.b.vx< -1:m.b.vy< -1);
    assert.deepEqual(m.score,[0,0]);
  }
});

test('All four corners follow the curve and keep riders out of the stands',()=>{
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const {m}=kickoff(),p=m.ps[0];
    Object.assign(m.b,{x:sx*21,z:sz*35,vx:sx*20,vz:sz*20});
    m.soccer(DT);
    assert.ok(m.b.vx*sx<0&&m.b.vz*sz<0);
    assert.ok(Math.abs(Math.hypot(m.b.x*sx-16,m.b.z*sz-30)-(8-R))<1e-8);
    Object.assign(p,{x:sx*23,z:sz*37,vx:sx*20,vz:sz*20});
    m.bound(p);
    assert.ok(Math.hypot(p.x*sx-16,p.z*sz-30)<6.6);
    assert.ok(p.vx*sx<0&&p.vz*sz<0);
  }
});

test('A glancing cut adds spin and bends the shot before spin decays',()=>{
  const {m}=kickoff();
  Object.assign(m.ps[2],{x:0,z:2,vx:12,vz:-13});
  m.soccer(DT);
  const {vx,vz,curve}=m.b;
  assert.ok(Math.abs(curve)>.1);
  assert.equal(m.b.last,0);
  for(let i=0;i<42;i++)m.soccer(DT);
  assert.ok(Math.abs(vx*m.b.vz-vz*m.b.vx)>1);
  assert.ok(Math.abs(m.b.curve)<Math.abs(curve));
});

test('Premier AI rotates attackers, contests the ball and stays finite for full matches',()=>{
  for(const level of [0,1,2]){
    const {m,count}=kickoff({local:false,waves:true,level,seed:9346});
    const roles=new Set();
    for(let i=0;i<120*280&&m.phase!=='over';i++){
      m.step(DT);
      roles.add(m.strikers[1]);
      if(i%30===0)for(const p of [m.b,...m.ps]){
        for(const k of ['x','y','z','vx','vy','vz'])assert.ok(Number.isFinite(p[k]));
        assert.ok(Math.abs(p.x)<24&&Math.abs(p.z)<39);
      }
    }
    assert.equal(roles.size,2);
    assert.ok(count('hit')+count('smash')>10);
    assert.equal(m.phase,'over');
    assert.equal(m.remaining,0);
    assert.notEqual(m.score[0],m.score[1]);
  }
});

test('Teammates break symmetry when both local players skip a calm kickoff',()=>{
  for(const level of [0,1,2]){
    const {m,run}=kickoff({level});
    let travelled=0;
    for(let i=0;i<120*8;i++){
      run(1);
      travelled=Math.max(travelled,Math.hypot(m.b.x,m.b.z));
    }
    assert.ok(travelled>5);
  }
});
