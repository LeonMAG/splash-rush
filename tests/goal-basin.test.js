import test from 'node:test';
import assert from 'node:assert/strict';
import {createBasin,draft,cells,spacing,plateWidth,plateHeight} from '../src/goal-basin.js';

const sample=(basin,x,y)=>basin.height[(cells*cells-1)/2+Math.round(y/spacing)*cells+Math.round(x/spacing)];

test('The falling plate displaces water along its long and short edges at contact',()=>{
  const sea=createBasin();
  sea.advance(-.01);
  assert.ok(draft(-.01)<0);
  assert.equal(draft(0),0);
  assert.equal(Math.max(...sea.height),0);
  assert.equal(sea.drops.length,0);
  sea.advance(.04);
  assert.ok(sample(sea,0,plateHeight/2+.3)>.1);
  assert.ok(sample(sea,plateWidth/2+.3,0)>.1);
  assert.equal(sample(sea,0,0),0);
  assert.equal(sample(sea,0,4),0);
  assert.ok(sea.drops.length>0);
  const gentle=createBasin();
  gentle.advance(.04,3);
  assert.ok(Math.max(...sea.height)>2*Math.max(...gentle.height));
  assert.ok(sea.drops.length>gentle.drops.length);
});

test('The displaced crest travels, rebounds and decays; drops return to the surface',()=>{
  const sea=createBasin();
  sea.advance(.42);
  assert.ok(sample(sea,0,4)>.1);
  assert.ok(Math.min(...sea.height)<-.05);
  sea.advance(3);
  assert.ok(sea.height.every(h=>Math.abs(h)<.05));
  assert.equal(sea.drops.length,0);
});

test('A repeated goal has no residual wake and is independent of frame rate',()=>{
  const sea=createBasin();
  sea.advance(.34);
  const pixels=sea.pixels.slice(),drops=structuredClone(sea.drops);
  sea.advance(1.3);
  sea.reset();
  for(let i=0;i<34;i++)sea.advance(i/100);
  sea.advance(.34);
  assert.deepEqual(sea.pixels,pixels);
  assert.deepEqual(sea.drops,drops);
});
