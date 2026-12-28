import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,MeshPhongMaterial,PerspectiveCamera,ShaderLib,Vector3} from 'three';
import {makeGoal} from '../src/bay.js';
import {netVisibility} from '../src/net-visibility.js';
import {OPEN} from '../src/pitch.js';
import {openWaterY} from '../src/seascape.js';
import {ballAltitude} from '../src/swell.js';
import {waterY} from '../src/water.js';

function shaderFor(mesh){
  const shader={...(mesh.material.isMeshPhongMaterial?ShaderLib.phong:ShaderLib.basic),uniforms:{}};
  mesh.material.onBeforeCompile(shader);
  return shader;
}

test('Side-on net apertures follow rider and ball in lens space without changing shared paint',()=>{
  const camera=new PerspectiveCamera(65,16/9,.15,800);
  const paint=new MeshPhongMaterial();
  const tape=new Mesh(undefined,paint),post=new Mesh(undefined,paint);
  const update=netVisibility([tape,post]);
  const p={x:2,z:1.55,y:.4},b={x:-3,z:-2,y:1.18};
  const m={map:'classic',open:false,wave:1,time:8,ps:[p],b};
  camera.userData.helm=true;
  update(m,camera);
  assert.equal(tape.material,paint);
  camera.userData.ballCam=true;
  camera.position.set(13,5,-.4);camera.lookAt(0,1.3,0);camera.updateMatrixWorld();
  update(m,camera);
  const masked=tape.material;
  assert.notEqual(masked,paint);
  assert.equal(post.material,masked);
  assert.ok(masked.transparent&&!masked.depthWrite&&paint.depthWrite&&!paint.transparent);
  const {netBall,netRider}=shaderFor(tape).uniforms;
  function check(mask,obj,y){
    const world=new Vector3().copy(mask.value).applyMatrix4(camera.matrixWorld);
    assert.ok(world.distanceTo(new Vector3(obj.x,y,obj.z))<1e-8);
  }
  check(netRider,p,p.y+waterY(p.x,p.z,m.time,m.wave)+1.1);
  check(netBall,b,b.y+.77*waterY(b.x,b.z,m.time,m.wave));
  const radius=netRider.value.w;
  p.titan=3;m.map='storm';m.open=true;b.z=1.5;
  camera.position.set(0,6,-8);camera.lookAt(0,1,1);camera.updateMatrixWorld();
  update(m,camera);
  check(netBall,b,ballAltitude(b.y,openWaterY(b.x,b.z,m.time,m.wave,m.map)));
  assert.ok(netRider.value.w>radius);
  camera.userData.ballCam=false;
  update(m,camera);
  assert.equal(tape.material,paint);
  assert.equal(post.material,paint);
  camera.userData.ballCam=true;
  update(m,camera);
  assert.equal(tape.material,masked);
});

test('Both goals preserve their flex, opacity and original materials outside ball camera',()=>{
  for(const field of [null,OPEN])for(const side of [-1,1]){
    const goal=new Group(),camera=new PerspectiveCamera();
    const update=makeGoal(goal,side,()=>{},null,{value:0},field);
    const [frame,net]=goal.children,original=[frame.material,net.material];
    const z=field?.z??38;
    const m={ps:[{x:0,z:side*(z-2),y:0}],b:{x:1,y:1.18,z:side*(z-4)},
      wave:0,time:0,open:!!field,premier:true,map:field?'coast':'classic'};
    camera.position.set(0,6,side*(z+4));camera.lookAt(0,1,0);camera.updateMatrixWorld();
    camera.userData.helm=camera.userData.ballCam=true;
    update(m,camera,false);
    const masked=shaderFor(net);
    assert.ok(masked.uniforms.netBall&&masked.uniforms.netRider&&masked.uniforms.force);
    assert.ok(masked.vertexShader.includes('netPosition=mvPosition.xyz'));
    if(field)assert.ok(shaderFor(frame).uniforms.goalSubjects);
    const faded=net.material.opacity;
    camera.position.z=0;camera.updateMatrixWorld();
    update(m,camera,false);
    assert.ok(net.material.opacity>faded);
    camera.userData.ballCam=false;
    update(m,camera,false);
    assert.equal(frame.material,original[0]);
    assert.equal(net.material,original[1]);
  }
});
