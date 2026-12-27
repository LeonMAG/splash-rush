// Run from the repository root after exporting qa/racer.glb in Blender.
// Compare equal camera paths, water, uniforms, lighting and viewport. This is
// a render microbenchmark, not a match FPS prediction. See qa/performance.mjs.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import os from 'node:os';
import assert from 'node:assert/strict';

async function benchmark({blob,count,map,frames},T,GLTFLoader,createRider,createArchipelago,openWaterY){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setSize(1280,720);
  const gl=renderer.getContext();
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unknown';
  // One-pixel readback forces the draw to complete. Include that fixed cost
  // for both models instead of interpreting queued CPU work as GPU latency.
  const pixel=new Uint8Array(4);
  const sync=()=>gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.15,800);
  const draw=createArchipelago(scene,map);
  const ps=Array.from({length:count},(_,id)=>({id,x:(id-(count-1)/2)*3,y:0,z:30,vx:0,vz:-11}));
  const match={map,mode:1,open:true,score:[2,1],time:3,wave:0,phase:'live',timer:1.75,remaining:78,ps,b:{x:-2,y:1.18,z:0,vx:0,vz:3},premier:true};
  function aim(x,y,z,target=1.1,fov=54){
    camera.position.set(x,y,30+z);camera.lookAt(0,target,30);
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  aim(0,4,10.7);
  draw(match,0,camera);
  renderer.render(scene,camera);sync();
  const bytes=blob?Uint8Array.from(atob(blob),c=>c.charCodeAt(0)):null;
  const start=performance.now();
  const asset=bytes?await new GLTFLoader().parseAsync(bytes.buffer,''):null;
  const craft=ps.map((p,i)=>{
    const root=asset?asset.scene.clone():createRider(i%2,i>1);
    const near=root.getObjectByName('Near'),far=root.getObjectByName('Far');
    if(asset){
      for(const name of ['Near','Far','Rider','Steering','Seat','HandL','HandR','Helmet']){
        if(!root.getObjectByName(name))throw Error('Missing GLB node: '+name);
      }
    }
    const showDetail=on=>{
      if(asset){near.visible=on;far.visible=!on;}
      else root.userData.detail(on);
    };
    showDetail(true);
    scene.add(root);
    return {root,showDetail};
  });
  const setupMs=performance.now()-start;
  function paint(time){
    match.time=time;
    draw(match,1/60,camera);
    craft.forEach(({root},i)=>{
      const {x,z}=ps[i];
      root.position.set(x,openWaterY(x,z,time,0,map)+.012,z);
      root.rotation.set(.03,0,.03*Math.sin(time*2+i));
    });
    renderer.render(scene,camera);
  }
  paint(3);sync();
  const firstMs=performance.now()-start;
  function geometry(){
    const arrays=new Set();
    let triangles=0;
    for(const {root} of craft)root.traverseVisible(node=>{
      if(!node.isMesh)return;
      const g=node.geometry;
      triangles+=(g.index??g.attributes.position).count/3;
      for(const a of [g.index,...Object.values(g.attributes)])if(a)arrays.add(a.array);
    });
    return {triangles,geometryBytes:[...arrays].reduce((n,a)=>n+a.byteLength,0)};
  }
  const metrics=[];
  const snapshots={};
  function capture(id){
    renderer.render(scene,camera);
    snapshots[id]=renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
  }
  let maxGripGapMeters;
  const animation=asset?.animations.find(c=>c.name==='Showcase');
  if(asset&&!animation)throw Error('Missing Showcase animation');
  for(const near of [true,false]){
    for(const c of craft)c.showDetail(near);
    aim(0,near?4:24,near?10.7:48);
    for(let i=0;i<8;i++){paint(3+i/60);sync();}
    const samples=[];
    for(let i=0;i<frames;i++){
      const before=performance.now();
      paint(4+i/60);sync();
      samples.push(performance.now()-before);
    }
    samples.sort((a,b)=>a-b);
    const at=q=>samples[Math.ceil(q*frames)-1];
    const calls=renderer.info.render.calls;
    for(const {root} of craft)root.visible=false;
    renderer.render(scene,camera);
    const other=renderer.info.render.calls;
    for(const {root} of craft)root.visible=true;
    metrics.push({detail:near?'near':'far',...geometry(),modelDrawCalls:calls-other,totalDrawCalls:calls,medianMs:at(.5),p95Ms:at(.95)});
    capture(near?'chase':'wide');
  }
  if(count===1){
    craft[0].showDetail(true);
    aim(4,2.1,-3.6,1.08,36);
    paint(3);
    capture('front');
    if(asset){
      const mixer=new T.AnimationMixer(craft[0].root);
      mixer.clipAction(animation).play();
      // Both hands should stay on their grips until the release sequence.
      maxGripGapMeters=0;
      const position=name=>craft[0].root.getObjectByName(name).getWorldPosition(new T.Vector3());
      for(let frame=0;frame<=90;frame++){
        mixer.setTime(frame/24);
        for(const prefix of ['','Far'])for(const side of ['L','R']){
          const gap=position(prefix+'Hand'+side).distanceTo(position(prefix+'Grip'+side));
          maxGripGapMeters=Math.max(maxGripGapMeters,gap);
        }
      }
      if(maxGripGapMeters>.01)throw Error('Grip gap above 1 cm: '+maxGripGapMeters);
      aim(6,2.4,-3,1.65,46);
      for(const [name,time] of Object.entries({jump:1.25,reentry:2.25,fall:4.75})){
        mixer.setTime(time);capture(name);
      }
    }
  }
  renderer.dispose();
  return {gpu,maxGripGapMeters,setupMs,firstMs,metrics,snapshots,animationSeconds:animation?.duration};
}

const frames=Number(process.env.FRAMES||60);
assert.ok(Number.isInteger(frames)&&frames>0);
const blob=process.argv.includes('--current')?null:await fs.readFile('qa/racer.glb','base64');
const bundle=await build({stdin:{contents:`
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createArchipelago,openWaterY} from './src/archipelago.js';
import {createRider} from './src/riders.js';
window.run=options=>(${benchmark.toString()})(options,T,GLTFLoader,createRider,createArchipelago,openWaterY);
`,resolveDir:process.cwd()},bundle:true,format:'iife',write:false});
const browser=await chromium.launch({channel:'chrome',headless:true});
const report={
  cpu:os.cpus()[0].model,os:os.platform()+' '+os.release(),chrome:browser.version(),
  viewport:[1280,720],frames,glbBytes:blob?Buffer.byteLength(blob,'base64'):null,
  glbSHA256:blob?createHash('sha256').update(blob,'base64').digest('hex'):null,
  modelSetup:'Current riders use four separate race liveries. The Blender prototype clones the same blue model, sharing geometry. Both variants use static rider poses during timings.',
  method:'Fixed-step arena with static poses and shared bob motion. Synchronous WebGL readback per frame. Timings include arena. Geometry bytes are visible model attributes and indices, deduplicated by typed array. First frame includes model setup in an already rendered venue.',
  results:[]
};
try{
  for(const map of ['coast','storm'])for(const count of [1,4])for(const model of blob?['current','blender']:['current']){
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
    await page.context().setOffline(true);
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    const {snapshots,...result}=await page.evaluate(opts=>window.run(opts),{blob:model==='blender'?blob:null,map,count,frames});
    await page.close();
    assert.deepEqual(errors,[]);
    for(const [name,jpeg] of Object.entries(snapshots))await fs.writeFile(`qa/compare-${map}-${count}-${model}-${name}.jpg`,jpeg,'base64');
    for(const r of result.metrics)assert.ok(r.modelDrawCalls>0&&r.triangles>0);
    report.results.push({map,count,model,...result});
    console.log(map,count,model,result.gpu,result.metrics.map(r=>[r.detail,r.triangles,r.modelDrawCalls,r.medianMs.toFixed(2),r.p95Ms.toFixed(2)]));
  }
  await fs.writeFile('qa/compare-riders.json',JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();}
