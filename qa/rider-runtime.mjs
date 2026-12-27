// Exercise the exact loader used by the trial without needing a GPU.
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const bundle=await build({entryPoints:['tools/rider-runtime.js'],bundle:true,
  format:'esm',loader:{'.glb':'binary'},write:false});
const {prepare,createRider}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
await prepare();
const riders=Array.from({length:4},(_,i)=>createRider(i%2,i>1));
for(const [i,root] of riders.entries()){
  const rider=root.getObjectByName('Rider');
  const start=rider.position.clone();
  root.userData.detail(true);
  root.userData.animate(2,.5,1,false,.2,.3);
  assert.ok(root.getObjectByName('Near').visible && !root.getObjectByName('Far').visible);
  root.userData.detail(false);
  assert.ok(!root.getObjectByName('Near').visible && root.getObjectByName('Far').visible);
  const a=root.getObjectByName('Monocoque').geometry.attributes.color;
  let blue=0;
  for(let j=0;j<a.count;j++)if(a.getZ(j)>.9&&a.getX(j)<.1)blue++;
  assert.equal(blue>0,i%2===0);
  assert.equal(root.userData.fall(1.15),true);
  assert.ok(rider.position.distanceTo(start)>1);
  assert.equal(root.userData.fall(.2),false);
  assert.equal(root.userData.fall(0),false);
  assert.ok(rider.position.distanceTo(start)<1e-5);
}
console.log('Four riders passed team color, level switching, ejection and recovery checks.');
