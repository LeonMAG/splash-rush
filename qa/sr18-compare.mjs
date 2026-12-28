// Fixed-camera rider cost, including the animated pose, in a real arena.
// Use qa/performance.mjs separately to measure the game and actual frame pacing.
import {build} from 'esbuild';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {sr18Bundle} from '../tools/sr18-bundle.mjs';

async function measure({map,count,frames},T,createArchipelago,openWaterY,createRider,ready){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setSize(1280,720);
  const gl=renderer.getContext(),pixel=new Uint8Array(4);
  const sync=()=>gl.readPixels(640,360,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.15,800);
  const draw=createArchipelago(scene,map);
  const ps=Array.from({length:count},(_,id)=>({id,x:(id-(count-1)/2)*3,y:0,z:30,vx:0,vz:-11}));
  const match={map,mode:1,open:true,score:[2,1],time:3,wave:0,phase:'live',timer:1.75,remaining:78,ps,b:{x:-2,y:1.18,z:0,vx:0,vz:3},premier:true};
  function aim(x,y,z,target=1.1,fov=54){
    camera.position.set(x,y,30+z);camera.lookAt(0,target,30);
    camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  aim(0,4,10.7);draw(match,0,camera);
  renderer.render(scene,camera);sync();
  const start=performance.now();
  await ready();
  const prepared=performance.now();
  const jets=ps.map((p,i)=>createRider(i%2,i>1));
  scene.add(...jets);
  const setup=performance.now();
  function paint(time,dist){
    match.time=time;
    draw(match,1/60,camera);
    jets.forEach((root,i)=>{
      const {x,z}=ps[i],turn=Math.sin(time*3+i);
      root.position.set(x,openWaterY(x,z,time,0,map)+.012,z);
      root.rotation.set(.03,0,-.17*turn);
      root.userData.detail(dist<44,dist);
      root.userData.animate(time,.78,turn,false,0,0,0,1/60,false);
    });
    renderer.render(scene,camera);
  }
  paint(3,10);sync();
  const firstPaint=performance.now(),shots={},metrics=[];
  const capture=name=>{shots[name]=renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];};
  for(const [tier,dist,height,z] of [['near',10,4,10.7],['mid',25,9,23],['far',60,24,48]]){
    aim(0,height,z);
    for(let i=0;i<10;i++){paint(3+i/60,dist);sync();}
    const samples=[];
    for(let i=0;i<frames;i++){
      const before=performance.now();paint(4+i/60,dist);sync();samples.push(performance.now()-before);
    }
    capture(tier);
    samples.sort((a,b)=>a-b);
    const {calls,triangles}=renderer.info.render;
    const buffers=new Set();
    for(const root of jets){
      root.traverseVisible(obj=>{
        if(!obj.geometry)return;
        for(const a of [obj.geometry.index,...Object.values(obj.geometry.attributes)])if(a)buffers.add(a.array.buffer);
      });
      root.visible=false;
    }
    renderer.render(scene,camera);
    metrics.push({tier,calls:calls-renderer.info.render.calls,triangles:triangles-renderer.info.render.triangles,
      bufferBytes:[...buffers].reduce((n,a)=>n+a.byteLength,0),
      p50:samples[Math.ceil(frames*.5)-1],p95:samples[Math.ceil(frames*.95)-1]});
    for(const root of jets)root.visible=true;
  }
  if(count===1){
    aim(4,2.1,-3.6,1.08,36);
    paint(6.26,5);capture('intro');
    // Force both sides of each switch without moving the observer.
    for(const [key,distance,lods] of [['first',16,[10,26]],['second',46,[25,55]]]){
      aim(0,distance*.3,distance);
      for(const d of lods){paint(6.26,d);capture(key+'-'+d);}
    }
  }
  renderer.dispose();
  return {prepareMs:prepared-start,cloneMs:setup-prepared,firstDrawMs:firstPaint-setup,metrics,shots};
}

const frames=Number(process.env.FRAMES||90);
const browser=await chromium.launch({channel:'chrome'});
const results=[];
try{
  for(const variant of ['current','sr18','sr18-high']){
    const test=variant!=='current';
    const js=await build({stdin:{contents:`
import * as T from 'three';
import {createArchipelago,openWaterY} from './src/archipelago.js';
import {createRider${test?',prepare':''}} from '${test?'./tools/sr18-runtime.js':'./src/riders.js'}';
window.measure=options=>(${measure.toString()})(options,T,createArchipelago,openWaterY,createRider,${test?'prepare':'()=>{}'});
`,resolveDir:process.cwd()},plugins:test?[sr18Bundle(variant==='sr18-high')]:[],bundle:true,write:false});
    for(const map of ['coast','storm'])for(const count of [1,4]){
      const page=await browser.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,240));});
      await page.context().setOffline(true);
      await page.addScriptTag({content:js.outputFiles[0].text});
      const {shots,...cost}=await page.evaluate(opts=>window.measure(opts),{map,count,frames});
      await page.close();
      assert.deepEqual(errors,[]);
      for(const [view,data] of Object.entries(shots))await fs.writeFile(`qa/race-${variant}-${map}-${count}-${view}.jpg`,data,'base64');
      results.push({map,count,variant,...cost});
      console.log(map,count,variant,cost.metrics.map(m=>[m.triangles,m.p50.toFixed(2),m.p95.toFixed(2)]));
    }
  }
  await fs.writeFile('qa/sr18-compare.json',JSON.stringify({frames,chrome:browser.version(),results},null,2));
}finally{await browser.close();}
