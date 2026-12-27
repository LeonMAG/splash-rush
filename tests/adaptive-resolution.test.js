import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptiveResolution} from '../src/adaptive-resolution.js';

function feed(sample,dt,frames){
  const changes=[];
  for(let i=0;i<frames;i++){
    const scale=sample(dt);
    if(scale!==undefined)changes.push(scale);
  }
  return changes;
}
test('Transient drops and suspended tabs do not reduce resolution',()=>{
  const sample=adaptiveResolution();
  assert.deepEqual(feed(sample,.04,26),[]);
  assert.deepEqual(feed(sample,.2,100),[]);
  assert.deepEqual(feed(sample,1/60,240),[]);
});
test('Sustained pressure has a floor and recovery is slower than reduction',()=>{
  const sample=adaptiveResolution();
  assert.deepEqual(feed(sample,.025,400),[.88,.76,.66]);
  assert.deepEqual(feed(sample,1/60,600),[]);
  assert.deepEqual(feed(sample,1/60,1800),[.76,.88,1]);
});
