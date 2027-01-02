import test from 'node:test';
import assert from 'node:assert/strict';
import {createBasin} from '../src/goal-basin.js';
import {Match,DT} from '../src/sim.js';
import {goalSequence,impact,flip,change,exit,duration} from '../src/goal-sequence.js';

for(const [name,opts,side,final] of [
  ['Classic Football',{map:'classic'},0,false],
  ['Reef',{reef:true},1,false],
  ['Football winner',{local:true},1,true],
  ['Premier equalizer at the buzzer',{premier:true},0,false],
  ['Premier golden goal',{premier:true,overtime:true},1,true]
]){
  test(`${name}: immediate old score, one change, hold and release for replay`,()=>{
    for(const dt of [1/120,1/30,.115]){
      const seq=goalSequence(),events=[];
      const sound={event:(...args)=>events.push(args)};
      const m=new Match({mode:1,map:'coast',...opts,emit:n=>{if(n==='point')seq.start(m);}});
      m.score=final&&!m.premier?[1,2]:m.premier&&!final?[0,1]:[1,1];
      if(m.premier){m.remaining=0;m.overtime=!!opts.overtime;}
      const before=m.score.slice();
      m.point(side);
      const after=m.score.slice();
      assert.deepEqual(seq.score,before);
      assert.equal(seq.tick(m,0,sound).time,0);
      assert.deepEqual(events,[['breaker',side]]);
      const pointTime=m.timer;
      const clock=m.time;
      let reveals=0,elapsed=0;
      for(let i=0;i<Math.ceil(duration/dt)+1;i++){
        const g=seq.tick(m,dt,sound);
        elapsed+=dt;
        if(!g)break;
        if(g.reveal)reveals++;
        assert.deepEqual(seq.score,g.time<change?before:after);
        assert.equal(events.length,[0,impact,flip,change,exit].filter(t=>t<=g.time).length);
        assert.equal(m.time,clock);
        assert.deepEqual(m.score,after);
      }
      assert.ok(elapsed>=duration&&elapsed<=duration+dt+.0001);
      assert.equal(reveals,1);
      assert.deepEqual(events,['breaker','waterSlam','flapOpen','flapLock','backwash'].map(n=>[n,side]));
      assert.equal(seq.score,null);
      assert.equal(m.timer,pointTime);
      while(m.phase==='point')m.step(DT);
      assert.equal(m.phase,final?'over':'count');
      if(!final&&m.premier)assert.equal(m.overtime,true);
      assert.deepEqual(m.score,after);
      m.dispose();
    }
  });
}

test('No celebration for Volley, no stale score after restarting',()=>{
  const seq=goalSequence();
  seq.start({mode:0});
  assert.equal(seq.score,null);
  seq.start({mode:1,winner:1,score:[4,10]});
  assert.deepEqual(seq.score,[4,9]);
  seq.reset();
  assert.equal(seq.score,null);
  assert.equal(seq.tick({phase:'point',timer:0},.1),null);
  assert.ok(change-impact>=1&&exit-change>1.4);
});

test('Spray and slam arrive together within 350 ms, without speeding up the flip or exit',()=>{
  assert.deepEqual([flip,change,exit,duration],[2.87,3.07,4.9,5.45]);
  for(const dt of [1/120,1/60,1/30,.115]){
    const seq=goalSequence(),basin=createBasin(),events=[];
    const m={mode:1,phase:'point',winner:0,score:[1,0]};
    const sound={event:name=>events.push(name)};
    seq.start(m);
    let elapsed=0;
    for(let i=0;i<Math.ceil(.35/dt);i++){
      const g=seq.tick(m,dt,sound);
      elapsed=g.time;
      basin.advance(elapsed-impact);
      assert.equal(basin.drops.length>0,events.includes('waterSlam'));
      if(basin.drops.length)break;
    }
    assert.ok(elapsed<=.35&&basin.drops.length>0);
    assert.deepEqual(events,['breaker','waterSlam']);
  }
});
