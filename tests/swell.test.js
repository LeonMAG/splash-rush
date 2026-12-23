import test from 'node:test';
import assert from 'node:assert/strict';
import {ballAltitude,crestDistance,rideWave,swellY} from '../src/swell.js';
import {DT,R} from '../src/sim.js';
import {shadowScale} from '../src/view.js';

function crossing(patch={},map='storm',wave=1){
  const events=[];
  const p={id:0,x:0,z:0,y:0,vy:0,vz:0,vx:8,tank:40,...patch};
  const m={map,time:6,wave,emit:name=>events.push(name)};
  for(let i=0;i<240;i++){
    rideWave(m,p,DT);
    m.time+=DT;
  }
  return {events,p};
}
test('La misma cresta produce un solo vuelco y respeta el escudo, el titán, la protección inicial y el turbo de frente',()=>{
  const {events,p}=crossing();
  assert.deepEqual(events,['capsize']);
  assert.ok(p.tumble>0&&p.tumble<1.12);
  for(const key of ['safe','titan','shield'])assert.deepEqual(crossing({[key]:1}).events,[]);
  assert.deepEqual(crossing({boost:true,vz:-23}).events,['surf']);
  assert.deepEqual(crossing({boost:true,vx:23}).events,['capsize']);
  assert.deepEqual(crossing({},'coast').events,[]);
  assert.deepEqual(crossing({},'storm',0).events,[]);
});
test('Saltar sobre la rompiente da impulso y 25 de turbo una sola vez. El lago no premia olas pequeñas',()=>{
  for(const map of ['storm','coast','lagoon']){
    const {events,p}=crossing({y:.52},map);
    assert.deepEqual(events,map==='lagoon'?[]:['surf']);
    assert.equal(p.tank,map==='lagoon'?40:65);
    if(map!=='lagoon')assert.ok(p.vy>5);
  }
  assert.equal(crossing({y:1,tank:89}).p.tank,100);
});
test('La superficie no oculta balones en ascenso. La altura y la sombra cambian de manera continua al romper la ola',()=>{
  for(const map of ['storm','coast','lagoon']){
    for(let i=0;i<230;i++){
      const t=6+i*DT,h=swellY(0,0,t,1,map);
      if(Math.abs(crestDistance(0,0,t))<.2&&map==='storm')assert.ok(h>2.9);
      let last=R+h,shadow=shadowScale(R);
      assert.equal(ballAltitude(R,h),last);
      for(let j=1;j<=100;j++){
        const y=ballAltitude(R+j/10,h),size=shadowScale(y-h);
        assert.ok(y>last&&size<shadow);
        last=y;shadow=size;
      }
      assert.equal(last,R+10);
    }
  }
});
