// Run from the repository root after exporting both GLBs. No browser required.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {Matrix4,Quaternion,Vector3} from 'three';
import {sr18Bundle} from '../tools/sr18-bundle.mjs';
import {fallImpact} from '../src/ejection.js';

const world=(node,v=new Vector3())=>v.setFromMatrixPosition(node.matrixWorld);
const side=['L','R'];
function measure(root){
  const pair=(end,anchor)=>side.map(s=>[root.getObjectByName(end+s),root.getObjectByName(anchor+s)]);
  const wrists=pair('Hand','Grip'),boots=pair('Foot','Boot');
  const a=new Vector3(),b=new Vector3();
  const gap=([joint,target])=>world(joint,a).distanceTo(world(target,b));
  const inverse=new Matrix4();
  const left=root.getObjectByName('ShinL'),right=root.getObjectByName('ShinR');
  const hip=root.getObjectByName('Pelvis'),seat=root.getObjectByName('Seat');
  return result=>{
    root.updateMatrixWorld(true);
    // Compare anchor envelopes in craft space. This catches gross clipping
    // under Titan scale or bank without assuming a rigid vertex cage.
    inverse.copy(root.matrixWorld).invert();
    const local=joint=>world(joint,a).applyMatrix4(inverse);
    const clearance=local(hip).y-local(seat).y;
    assert.ok(clearance>.12&&clearance<.25,'pelvis travel outside seat envelope');
    assert.ok(local(left).x<-.35&&local(right).x>.35,'knee enters saddle envelope');
    for(const limb of wrists)result.hand=Math.max(result.hand,gap(limb));
    for(const limb of boots)result.foot=Math.max(result.foot,gap(limb));
  };
}

for(const high of [false,true]){
  const bundle=await build({entryPoints:['tools/sr18-runtime.js'],bundle:true,format:'cjs',
    plugins:[sr18Bundle(high)],write:false});
  const module={};
  Function('module',bundle.outputFiles[0].text)(module);
  const {prepare,createRider}=module.exports;
  await prepare();
  const roots=Array.from({length:4},(_,i)=>createRider(i%2,i>1));
  assert.equal(new Set(roots.map(r=>r.getObjectByName('Pelvis'))).size,4);
  assert.equal(new Set(roots.map(r=>r.userData.number)).size,4);
  const counts=[];
  for(const [id,root] of roots.entries()){
    const data=root.userData;
    for(const [d,tier] of [[0,0],[15,0],[17,1],[13,1],[42,1],[50,2],[40,2],[36,1],[10,0]]){
      data.detail(d<44,d);assert.equal(data.lod,tier);
      let triangles=0,skins=0,draws=0;
      root.traverseVisible(mesh=>{
        if(!mesh.isMesh)return;
        assert.ok(mesh.name.startsWith(['Near','Mid','Far'][tier]),mesh.name);
        triangles+=(mesh.geometry.index??mesh.geometry.attributes.position).count/3;
        draws++;
        if(mesh.isSkinnedMesh){
          skins++;
          assert.ok(mesh.skeleton.bones.includes(root.getObjectByName('Head')));
        }
      });
      assert.ok(skins>0);
      if(!id)counts[tier]={triangles,skins,draws};
    }
    root.rotation.set(.29,1.3,-.56);root.position.set(13+id,3,-49);root.scale.setScalar(1.44);
  }
  console.log('Geometry',counts);
  // Check real color buffers as well as race IDs. Wing and lead must
  // differ even when the paint belongs to the same team.
  for(const [lead,wing] of [[0,2],[1,3],[0,1]]){
    const attrs=id=>roots[id].getObjectByName('NearSuit').geometry.attributes;
    assert.equal(attrs(lead).position,attrs(wing).position);
    assert.notDeepEqual(attrs(lead).color.array,attrs(wing).color.array);
  }
  for(const [i,root] of roots.entries()){
    const data=root.userData;
    const head=root.getObjectByName('Head'),chest=root.getObjectByName('Chest');
    const start=head.quaternion.clone();
    data.animate(1);
    assert.ok(head.quaternion.angleTo(start)>.05);
    const idle=chest.getWorldQuaternion(new Quaternion());
    data.animate(2,1,-1,true);
    assert.ok(chest.getWorldQuaternion(new Quaternion()).angleTo(idle)>.2);
    assert.ok(root.getObjectByName('Pump jet').visible);
    // Uniform backwards seeks should always restore the same posture.
    data.animate(0);
    assert.ok(head.quaternion.angleTo(start)<.001);
    assert.ok(!root.getObjectByName('Pump jet').visible);
    const helmet=root.getObjectByName('NearHelmet');
    assert.equal(helmet.skeleton,root.getObjectByName('NearSuit').skeleton);
    if(i>0)assert.notEqual(helmet.skeleton,roots[0].getObjectByName('NearHelmet').skeleton);
  }
  const checks=roots.map(measure);
  for(const hz of [30,60,120]){
    const worst={hand:0,foot:0};
    for(let frame=0;frame<6*hz;frame++){
      const t=frame/hz;
      for(const [i,root] of roots.entries()){
        const turn=Math.sin(4*t+i),dt=1/hz;
        const air=Math.max(0,Math.sin(t*3));
        root.userData.detail(true,30+29*Math.sin(t*2+i));
        root.userData.animate(t,(i%2)?1:0,turn,i===1,air,(t*3)%1<.15?1:0,i===2?air:0,dt,i===3,Math.sin(t*7-i));
        checks[i](worst);
      }
    }
    console.log(hz+' Hz, worst anchor error in metres',worst);
    assert.ok(worst.hand<.01&&worst.foot<.01);
  }
  // Test independent weight shift and steering, even at opposing limits.
  for(const [i,root] of roots.entries()){
    const data=root.userData;
    root.rotation.set(0,0,0);root.position.set(0,0,0);root.scale.setScalar(1);
    const pos=name=>root.getObjectByName(name).getWorldPosition(new Vector3());
    const worst={hand:0,foot:0};
    for(const turn of [-1,0,1]){
      const lean=stick=>{
        data.animate(1,1,turn,true,0,0,0,-1,false,stick);
        checks[i](worst);
        return {head:pos('Head'),bar:pos('GripL')};
      };
      const left=lean(-1),right=lean(1);
      assert.ok(right.head.x-left.head.x>.15);
      assert.ok(left.bar.distanceTo(right.bar)<1e-6);
    }
    assert.ok(worst.hand<.001&&worst.foot<.001);
    // The salute must release only the right grip. Check the return and
    // the reduced-motion pose with the same steering and lean extremes.
    for(const lean of [-1,0,1]){
      for(const lift of [0,.25,.5,.75,1,.75,.5,.25,0]){
        data.animate(1,1,-lean,true,1,0,0,-1,false,lean,lift);
        assert.ok(pos('HandL').distanceTo(pos('GripL'))<.01);
        const raised=pos('HandR');
        if(!lift)assert.ok(raised.distanceTo(pos('GripR'))<.01);
        if(lift===1)assert.ok(raised.y>pos('Head').y+.12);
        for(const s of side)assert.ok(pos('Foot'+s).distanceTo(pos('Boot'+s))<.01);
      }
    }
    data.animate(1,1,0,true,1,0,0,-1,true,0,1);
    assert.ok(pos('HandR').distanceTo(pos('GripR'))<.01);
    const tip=root.getObjectByName('IndexTipL'),closed=tip.quaternion.clone();
    assert.equal(data.fall(1.15),true);
    assert.ok(tip.quaternion.angleTo(closed)>.5);
    assert.equal(root.getObjectByName('Pump jet').visible,false);
    root.updateMatrixWorld(true);
    assert.ok(world(root.getObjectByName('Pelvis')).distanceTo(world(root.getObjectByName('Seat')))>1);
    assert.equal(data.fall(.2),false);
    assert.equal(data.fall(0),false);
    // Mirror both ejection sides and solve phase boundaries at three render rates.
    // Probe the boots passing the handlebars as well as a submerged swimmer.
    const bones=[];
    root.traverse(n=>{if(n.isBone)bones.push(n);});
    const snapshot=()=>bones.flatMap(n=>[...n.position.toArray(),...n.quaternion.toArray()]);
    for(const side of [-1,1]){
      const boot=side>0?'ToeL':'ToeR';
      for(const force of [0,.5,1]){
        const height=i===1?2.5:0;
        const hit=fallImpact(side,force,height);
        let reference;
        for(const hz of [30,60,120]){
          data.animate(0,1,side,true,0,0,0,-1);
          const initial=pos('Pelvis');
          const pose=t=>{
            data.fall(2.15-t,side,force,height);
            root.updateMatrixWorld(true);
          };
          pose(0);
          assert.ok(initial.add(new Vector3(0,height,0)).distanceTo(pos('Pelvis'))<1e-5);
          const samples=[];
          for(let frame=0;frame<=hz*1.6;frame++){
            pose(frame/hz);
            const toe=pos(boot);
            if(Math.abs(toe.x)<.64&&Math.abs(toe.z+.32)<.12)assert.ok(toe.y>1.44);
            if(frame%(hz/30)===0)samples.push(...snapshot());
          }
          if(reference)assert.deepEqual(samples,reference);
          reference=samples;
          pose(hit.time);
          assert.ok(pos('Pelvis').distanceTo(new Vector3(hit.x,0,hit.z))<1e-5);
          const impact=snapshot();
          pose(hit.time+.58);
          assert.ok(pos('Head').y>.1&&pos('Pelvis').y<0);
          pose(hit.time);
          assert.deepEqual(snapshot(),impact);
          data.fall(0);
        }
      }
    }
    const recovery={hand:0,foot:0};
    checks[i](recovery);assert.ok(recovery.hand<.01&&recovery.foot<.01);
  }
}
