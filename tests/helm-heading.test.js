import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {attach,stepItems} from '../src/items.js';
import {bearing} from '../src/heading.js';

test('An offscreen cue points to the correct side through a full turn',()=>{
  for(let i=-16;i<=16;i++){
    const yaw=i*Math.PI/8;
    for(const angle of [0,.5,-.5,2.86,-2.86]){
      const dx=23*Math.sin(angle-yaw),dz=-23*Math.cos(angle-yaw);
      assert.ok(Math.abs(bearing(dx,dz,yaw)-angle)<1e-8);
    }
  }
});

test('A magnetic throw follows the bow even while the rider steers into a turn',()=>{
  for(const ride of ['manual','assist']){
    const m=new Match({map:'coast',mode:1,balance:true,ride});
    try{
      const p=m.ps[0];
      p.angle=Math.PI/2;p.active='magnet';p.magnet=p.itemTime=4;
      attach(m,p);
      stepItems(m,DT,[{...idle,x:1}]);
      assert.ok(p.aimX<-.99&&Math.abs(p.aimZ)<1e-8);
      p.angle=Math.PI;
      stepItems(m,DT,[{...idle,x:-1,item:true}]);
      assert.equal(m.b.owner,-1);
      assert.ok(m.b.vz>30&&Math.abs(m.b.vx)<1e-8);
    }finally{m.dispose();}
  }
});
