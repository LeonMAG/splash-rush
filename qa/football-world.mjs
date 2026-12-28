// Confirm a warmed Jolt world is indistinguishable from the lazy creation
// path and that a fresh match does not reuse bodies from the previous one.
import assert from 'node:assert/strict';
import {Match,DT,idle} from '../src/sim.js';
import {warmBallWorld} from '../src/open-ball.js';
import {prepareBall} from '../src/ball-physics.js';

import {prepareReef} from "../src/navigation.js";
await Promise.all([prepareBall(),prepareReef(true)]);
for(const options of [{},{reef:true},{premier:true}]){
  const init=()=>new Match({mode:1,map:'coast',seed:12345,...options});
  const a=init(),b=init();
  try{
    warmBallWorld(b);
    const world=b.ballPhysics;
    assert.ok(world);
    warmBallWorld(b);
    assert.equal(b.ballPhysics,world);
    assert.equal(b.time,0);
    assert.equal(b.phase,'count');
    assert.deepEqual(a.b,b.b);
    for(let i=0;i<1200;i++){
      const input={...idle,z:-1,boost:i<465,jump:i===420};
      a.step(DT,input);b.step(DT,input);
      assert.deepEqual(a.b,b.b);
      assert.deepEqual(a.score,b.score);
    }
    assert.notEqual(a.ballPhysics,world);
    b.begin();
    assert.equal(b.ballPhysics,world);
  }finally{a.dispose();b.dispose();}
  assert.equal(b.ballPhysics,null);
}
for(const options of [{mode:1,map:'classic'},{mode:0,map:'storm'}]){
  const m=new Match(options);
  warmBallWorld(m);
  assert.ok(!m.ballPhysics);
  m.dispose();
}
console.log('Ball-world preload, restart, disposal and deterministic trajectories passed.');
