import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {rockHull} from '../src/balance.js';
import {ramContact} from '../src/items.js';

const rad=Math.PI/180;
const speed=p=>Math.hypot(p.vx,p.vz);
const slip=p=>Math.abs(Math.atan2(p.vx,-p.vz)+p.angle)/rad;
function setup(ride='manual',options={}){
  const events=[];
  const circuit={reset(){},update(){return {};}};
  const m=new Match({map:'coast',mode:1,ride,balance:true,waves:false,circuit,
    emit:name=>events.push(name),...options});
  const p=m.ps[0];
  m.time=5;m.phase='live';
  return {m,p,events,run(input,n=1){
    const controls={...idle,...input};
    for(let i=0;i<n;++i){
      m.time+=DT;
      m.drive(p,controls,DT);
    }
  }};
}

test('Bars steer relative to the bow from rest in every solo sport',()=>{
  for(const map of ['classic','coast'])for(const sport of [
    {mode:0},{mode:1},{mode:1,reef:true},{mode:1,premier:true},{mode:2},{mode:3}
  ]){
    const {p,run}=setup('manual',{map,...sport});
    for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
      p.angle=angle;
      run({x:1,z:1},12);
      assert.ok(angle-p.angle>.5);
      assert.equal(speed(p),0);
      run({x:-1,z:-1},12);
      assert.ok(Math.abs(p.angle-angle)<1e-10);
    }
    p.angle=Math.PI;
    run({z:-1,throttle:1},6);
    assert.ok(p.vz>0);
    assert.equal(p.angle,Math.PI);
  }
});

test('Steering reverses in one tick and centred bars hold the exact heading',()=>{
  for(const ride of ['manual','assist'])for(const v of [0,21.5,32.25,38.5]){
    const {p,run}=setup(ride);
    p.vz=-v;
    const motor={throttle:v?1:0,boost:v>33};
    run({...motor,x:1},18);
    const angle=p.angle;
    assert.ok(angle<-.6);
    run({...motor,x:-1});
    assert.ok(p.angle-angle>1.9*rad&&p.turn<0);
    const held=p.angle;
    run({...motor,z:1},30);
    assert.equal(p.angle,held);
    assert.equal(p.turn,0);
  }
  const {p,run}=setup();
  run({helmX:.02,x:0});
  assert.ok(p.angle<0&&-p.angle<.03*rad);
  const angle=p.angle;
  run({helmX:0,x:1});
  assert.equal(p.angle,angle);
});

test('A fast 90 degree turn retains momentum, with the best line under manual lean',()=>{
  function corner(ride,x,lean){
    const {m,p,run}=setup(ride);
    p.vz=-m.driveStats.topSpeed;
    run({throttle:1,x,lean},45);
    assert.ok(Math.abs(p.angle/rad+90*x)<2);
    const cut={speed:speed(p),slip:slip(p),distance:p.x*x,carve:p.carve};
    run({throttle:1},24);
    assert.ok(slip(p)<4);
    return cut;
  }
  for(const x of [-1,1]){
    const flat=corner('manual',x,0);
    const inside=corner('manual',x,x);
    const assisted=corner('assist',x,-x);
    assert.deepEqual(assisted,corner('assist',x,x));
    assert.deepEqual(flat,corner('manual',x,-x));
    assert.ok(flat.speed>29&&flat.slip<15&&flat.carve===0);
    assert.ok(inside.speed>assisted.speed&&assisted.speed>flat.speed);
    assert.ok(inside.distance>flat.distance+.5&&inside.slip<flat.slip*.5);
    assert.ok(inside.carve>.95&&assisted.carve>0&&assisted.carve<.7);
  }
});

test('Closed throttle cannot gain energy by weaving or holding full lock',()=>{
  const {p,run}=setup();
  p.vz=-32;
  for(let i=0;i<220;i++){
    const before=speed(p),x=i%48<24?1:-1;
    run({x,z:1,lean:x});
    assert.ok(speed(p)<=before);
  }
  run({brake:1,x:1},60);
  assert.ok(speed(p)<.2);
});

test('A second jump follows right-stick weight on local axes, independent of the helm',()=>{
  for(const angle of [0,Math.PI/2,Math.PI,-.72])for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1],[0,0]]){
    const {p,run,events}=setup();
    p.angle=angle;
    run({jump:true},12);run({});
    run({x:-x,z:-z,lean:x,trim:-z,helmX:0,jump:true});
    const side=p.vx*Math.cos(angle)-p.vz*Math.sin(angle);
    const aft=p.vx*Math.sin(angle)+p.vz*Math.cos(angle);
    if(x||z)assert.ok(side*x+aft*z>8);
    else assert.ok(speed(p)<.1&&p.vy>10);
    assert.equal(p.angle,angle);
    assert.deepEqual(events,['jump','dodge']);
  }
});

test('Volley aim follows the bow and ignores the vertical dodge axis',()=>{
  function spike(angle,z){
    const {m,p}=setup('manual',{mode:0});
    p.angle=angle;m.b.z=p.z;
    m.strike(p,{...idle,z});
    return [m.b.vx,m.b.vz,m.b.vy];
  }
  assert.deepEqual(spike(-.5,1),spike(-.5,-1));
  assert.ok(spike(-.5,0)[0]>0&&spike(.5,0)[0]<0);
});

test('Assisted balance catches one blow but can still capsize or take a turbo knockout',()=>{
  for(const side of [-1,1]){
    function hits(ride,count){
      const {m,p,run,events}=setup(ride);
      const input={throttle:1,x:side};
      p.vz=-m.driveStats.topSpeed;
      run(input,25);
      for(let i=0;i<count;i++){
        rockHull(m,p,-7.4*side);
        run(input,22);
      }
      run(input,150);
      return events;
    }
    assert.deepEqual(hits('manual',1),['unsteady','capsize']);
    assert.deepEqual(hits('assist',1),['unsteady','righted']);
    assert.deepEqual(hits('assist',3),['unsteady','capsize']);
    const {m,p,events}=setup('assist');
    const attacker=m.ps[1];
    Object.assign(attacker,{angle:side*Math.PI/2,vx:-32*side,boost:true});
    ramContact(m,p,attacker,side,0,32);
    assert.ok(p.out>0);
    assert.deepEqual(events,['knockout']);
  }
});

test('Ride changes take effect live without changing the map controls of bots and shared players',()=>{
  assert.equal(new Match().ride,'map');
  const {m,p,run}=setup('map');
  run({x:1,throttle:0},120);
  assert.ok(Math.abs(p.angle+Math.PI/2)<.01);
  const angle=p.angle;
  m.ride='manual';
  run({x:1,throttle:0},12);
  assert.ok(p.angle<angle-.5);
  m.ride='assist';
  run({lean:1});
  assert.equal(p.lean,0);
  m.ride='map';
  run({z:-1,throttle:0},120);
  assert.ok(Math.abs(p.angle)<.01);
  for(const options of [{},{local:true},{balance:false},{premier:true}]){
    const map=setup('map',options).m;
    const assisted=setup('assist',options).m;
    for(const pilot of map.ps){
      if(!pilot.id&&map.inertia&&!map.local)continue;
      const other=assisted.ps[pilot.id];
      const controls={...idle,x:.3,z:-.8,lean:-1};
      for(let i=0;i<30;i++){
        map.drive(pilot,controls,DT);
        assisted.drive(other,controls,DT);
      }
      assert.deepEqual(other,pilot);
    }
  }
});
