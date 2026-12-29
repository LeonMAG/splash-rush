import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__BALANCE__=true;
const {DT,Match,idle}=await import('../src/sim.js');
const {attitude,ballRoll,LIMIT}=await import('../src/balance.js');
delete globalThis.__BALANCE__;

const rad=Math.PI/180;
function setup(options={}){
  const events=[];
  const m=new Match({map:'coast',ride:'manual',mode:1,waves:false,balance:true,
    emit:(name,id)=>{if(!id)events.push(name);},circuit:{reset(){},update(){return {};}},
    ...options});
  const p=m.ps[0];
  m.time=5;m.phase='live';m.breakerGrace=0;
  return {m,p,events,run(input,n=1,rider=p){
    for(let i=0;i<n;++i){m.time+=DT;m.drive(rider,{...idle,...input},DT);}
  }};
}

test('The HUD ellipse and the landing decision use the same two angles',()=>{
  assert.deepEqual(attitude({bank:0,pitch:0}),{x:0,y:0,risk:0});
  const rim=attitude({bank:.6*LIMIT,pitch:-.8*78*rad});
  assert.ok(Math.abs(rim.risk-1)<1e-10&&rim.x>0&&rim.y<0);
  for(const sign of [-1,1])for(const fraction of [.65,.75]){
    const {p,run}=setup();
    Object.assign(p,{y:.04,vy:-9,bank:sign*fraction*LIMIT,pitch:-fraction*78*rad});
    const {x,y,risk}=attitude(p);
    assert.ok(Math.abs(x)<1&&Math.abs(y)<1);
    run({});
    assert.equal(p.out>0,risk>=1);
  }
});

test('Water resists trim more than roll, and diagonal inputs share the stick travel',()=>{
  for(const mode of [0,1,2,3])for(const side of [-1,1]){
    const {p,run}=setup({mode});
    run({lean:side,trim:side});
    assert.ok(Math.abs(Math.hypot(p.lean,p.trim)-1)<1e-10);
    run({trim:side},150);
    assert.ok(-side*p.pitch>.19&&Math.abs(p.pitch)<.24);
    const pitch=Math.abs(p.pitch);
    run({lean:side},150);
    assert.ok(side*p.bank>pitch*3&&attitude(p).risk<1);
    assert.equal(p.angle,0);
    assert.equal(p.out,0);
    run({},250);
    assert.ok(attitude(p).risk<.01);
  }
});

function flight({lean=0,trim=0,first=30,hold=500,counter=0,boost=false,ride='manual',tuning={}}={}){
  const {m,p,run,events}=setup({ride});
  m.driveStats={...m.driveStats,...tuning};
  p.vz=-15;
  let peak=0,risk=0,ticks=0;
  for(;ticks<480;ticks++){
    const stick=ticks<hold?1:ticks<hold+counter?-1:0;
    run({jump:ticks<first,lean:stick*lean,trim:stick*trim,boost});
    risk=Math.max(risk,attitude(p).risk);
    peak=Math.max(peak,p.y);
    if(!p.y||p.out)break;
  }
  assert.ok(ticks<480&&p.y===0,'A sustained input cannot keep the jet airborne');
  return {p,events,peak,risk,ticks};
}

test('A rider can aim, exceed the boundary and recover before water contact',()=>{
  for(const steer of [{lean:1},{lean:-1},{trim:1},{trim:-1},{lean:1,trim:-1}]){
    const held=flight(steer);
    assert.ok(!held.p.out&&held.risk>=1);
    assert.deepEqual(held.events,['jump','splash']);
    const partial=flight({...steer,first:12});
    assert.ok(partial.p.out>0&&partial.risk>=1);
    assert.deepEqual(partial.events,['jump','capsize']);
    const aim=flight({...steer,hold:30});
    assert.ok(aim.risk>.45&&!aim.p.out);
    for(const counter of [0,18]){
      const saved=flight({...steer,hold:65,counter});
      assert.ok(saved.risk>1&&!saved.p.out);
      assert.equal(saved.ticks,held.ticks);
      assert.deepEqual(saved.events,['jump','splash']);
    }
  }
});

test('Turbo redirects the airborne jet in its own frame and cannot overpower gravity',()=>{
  const level=flight({boost:true});
  const climb=flight({boost:true,trim:-1,hold:35});
  const dive=flight({boost:true,trim:1,hold:35});
  assert.ok(climb.peak>level.peak+.35&&level.peak>dive.peak+.3);
  assert.ok(climb.ticks>level.ticks&&level.ticks>dive.ticks);
  assert.equal(flight({trim:-1,hold:35}).peak,level.peak);
  for(const lean of [-1,1]){
    const cut=flight({boost:true,lean,hold:55});
    assert.ok(cut.p.x*lean>1.5&&!cut.p.out);
    assert.equal(cut.p.angle,0);
    assert.equal(flight({lean,hold:55}).p.x,0);
  }
  assert.ok(flight({boost:true,trim:-1,tuning:{airLift:1e6}}).ticks<300);
  assert.equal(flight({boost:true,lean:1,hold:55,tuning:{airStrafe:0}}).p.x,0);
});

test('Assisted flight keeps partial control and protected landings do not eject riders',()=>{
  const assisted=flight({lean:-1,boost:true,ride:'assist'});
  assert.ok(assisted.p.x<-.5&&assisted.risk<1&&!assisted.p.out);
  assert.ok(!flight({trim:1,ride:'assist'}).p.out);
  for(const protection of ['shield','safe']){
    const {p,run}=setup();
    Object.assign(p,{bank:1.55,pitch:-1.55,y:.04,vy:-10,[protection]:2});
    run({trim:1,lean:1});
    assert.equal(p.out,0);
  }
  const {m,run}=setup();
  const bot=m.ps[1];
  run({jump:true,trim:1,lean:1},220,bot);
  assert.equal(bot.trim,0);
  assert.ok(!bot.out&&!bot.y);
});

test('Only hard incoming blows pitch the bow, with opposite responses at the stern',()=>{
  for(const sign of [-1,1]){
    const {m,p,run}=setup();
    ballRoll(m,p,{vx:0,vz:12*sign},0,-sign);
    assert.equal(p.pitchRate,0);
    ballRoll(m,p,{vx:0,vz:40*sign},0,-sign);
    assert.ok(p.pitchRate*sign< -3);
    assert.equal(p.bankRate,0);
    run({},240);
    assert.ok(Math.abs(p.pitch)<.01);
    p.impact=.85;p.vz=20*sign;
    run({});
    assert.ok(p.pitchRate*sign< -2);
  }
});

test('A secondary wave launches the ski and strikes opposite rails on opposite headings',()=>{
  for(const sign of [-1,1]){
    const {m,p,events,run}=setup({map:'storm',waves:true});
    m.time=11.8;
    Object.assign(p,{angle:sign>0?0:Math.PI,z:4*sign,vz:-20*sign});
    for(let i=0;i<48&&!events.includes('surf');i++)run({throttle:.75});
    assert.ok(events.includes('surf')&&p.y>0&&p.vy>3);
    assert.ok(p.bankRate*sign>3);
    m.begin();
    assert.equal(m.ps[0].crossCrest,undefined);
  }
});

test('A crest awards only one extra jump, with or without a precision takeoff',()=>{
  for(const first of [1,15]){
    const {m,p,events,run}=setup({waves:true});
    m.time=11.8;Object.assign(p,{z:4,vz:-20});
    for(let i=0;i<48&&!events.includes('surf');i++)run({throttle:.75});
    assert.ok(p.canFlip&&p.y>0);
    for(let i=1;i<=60;i++)run({jump:i>=first&&(i-first)%2===0});
    assert.equal(events.includes('perfect'),first===1);
    assert.equal(events.filter(name=>name==='dodge').length,1);
    assert.ok(!p.canFlip&&p.y>0);
  }
});

test('Both pool types allow another takeoff 100 ms after a short hop lands',()=>{
  for(const map of ['classic','coast'])for(const ticks of [11,12]){
    const {p,run}=setup({map});
    run({jump:true});
    for(let i=0;i<90&&p.y>0;i++)run({});
    assert.ok(p.y===0&&!p.canFlip);
    run({},ticks-1);
    run({jump:true});
    assert.equal(p.y>0,ticks===12);
  }
});

test('Classic uses aerial trim, jet steering and automatic recovery without ejection',()=>{
  for(const side of [-1,1]){
    const {p,run,events}=setup({map:'classic'});
    run({jump:true,lean:side,trim:-1,boost:true},75);
    assert.ok(p.y>0&&p.x*side>.5&&p.pitch>.6&&p.bank*side>.7);
    for(let i=0;i<240&&p.y>0;i++)run({lean:side*.25,trim:-.25});
    assert.ok(!p.y&&attitude(p).risk>1);
    run({},120);
    assert.ok(!p.out&&p.y===0&&attitude(p).risk<.01);
    assert.equal(events.filter(name=>name==='splash').length,1);
    assert.ok(!events.includes('capsize'));
  }
});
