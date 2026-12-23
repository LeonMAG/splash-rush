import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {OPEN} from '../src/pitch.js';
import {chromium,webkit} from 'playwright';
const result=await build({stdin:{contents:`
import * as T from 'three';
import {createArchipelago,openWaterY} from './src/archipelago.js';
import {createRider} from './src/riders.js';
import {matchBall} from './src/matchball.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),camera=new T.PerspectiveCamera(61,16/9,.15,800);
r.setSize(1280,720);document.body.style='margin:0';document.body.appendChild(r.domElement);
const scenes={};
window.render=(map,mode,x,y,z,pitch,t,yaw=0)=>{
 if(!scenes[map]){
  const scene=new T.Scene(),start=performance.now();
  const draw=createArchipelago(scene,map);
  const jet=createRider(0);scene.add(jet);const ball=matchBall(scene);
  console.log('load',map,Math.trunc(performance.now()-start));
  scenes[map]={scene,draw,ball,jet};
 }
 const {scene,draw,ball,jet}=scenes[map];
 const p={id:0,x:0,y:0,z:30,vx:0,vz:-11};
 const m={map,mode,open:true,score:[2,1],time:t,wave:1,phase:'live',timer:1.75,remaining:78,ps:[p],b:{x:-2,y:1.18,z:0,vx:0,vz:3},premier:true};
 if(yaw>.1)Object.assign(m.b,{fanX:-66,fanZ:-24,fanCooldown:.48,x:-57,z:-23});
 p.x=x;p.z=z-10.7;
 camera.position.set(x,y,z);camera.fov=y>40?53:61;camera.updateProjectionMatrix();camera.rotation.set(-pitch,yaw,0,'YXZ');
 draw(m,1/60,camera,false);
 jet.visible=y<24&&yaw===0;jet.userData.animate(t,.7,.25,false,0,0,0);jet.position.set(p.x,openWaterY(p.x,p.z,t,1,map),p.z);
 ball.visible=mode===1;ball.position.set(m.b.x,1.18+openWaterY(m.b.x,m.b.z,t,1,map),m.b.z);
 r.render(scene,camera);
 const fans=[],goals=[],buoys=[];
 const matrix=new T.Matrix4(),point=new T.Vector3();
 scene.traverseVisible(mesh=>{
   if(mesh.name==='Ventilador de banda')fans.push([Math.abs(mesh.position.x),Math.abs(mesh.position.z)]);
   if(mesh.name==='Portería'){
     const bbox=new T.Box3().setFromObject(mesh);
     goals.push([bbox.max.x,bbox.max.y,Math.min(Math.abs(bbox.min.z),Math.abs(bbox.max.z))]);
   }
   if(mesh.name==='Balizas de la zona de juego')for(let j=0;j<mesh.count;j++){
     mesh.getMatrixAt(j,matrix);
     if(matrix.elements[0]<.01)continue;
     point.setFromMatrixPosition(matrix);
     buoys.push([Math.abs(point.x),Math.abs(point.z)]);
   }
 });
 return {calls:r.info.render.calls,fans,goals,buoys};
}
`,resolveDir:process.cwd()},bundle:true,format:'iife',external:['node:module'],define:{'globalThis.process':'undefined','import.meta.url':'document.baseURI'},write:false});
const browser=process.env.WEBKIT_PATH?await webkit.launch({headless:true,executablePath:process.env.WEBKIT_PATH}):await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text());else console.log(e.text().slice(0,3200));});
await page.context().setOffline(true);
try{
 await page.addScriptTag({content:result.outputFiles[0].text});
 for(const map of ['lagoon','coast','storm']){
  for(const [name,...args] of [['preview',1,0,7,67,.335,3.8],['wide',1,0,230,85,1.235,5.4],['wave',1,3,7,18,.345,7.3],['volley',0,0,9,24,.399,4.2],['gust',1,-53,6,6,.35,3.92,.58],['solo',3,9,7,33,.37,4.8],['rear',1,0,9,111,.38,4.1],['near',1,0,6,-65,.29,5.03]]){
    if(process.env.SHOT&&!process.env.SHOT.includes(name))continue;
    const {calls,fans,goals,buoys}=await page.evaluate(a=>render(...a),[map,...args]);
    const mode=args[0],compact=mode===0,football=mode===1;
    const x=compact?16:football?OPEN.x:32,z=compact?24:football?OPEN.z:52;
    assert.equal(Math.max(...buoys.map(p=>p[0])),x);
    assert.equal(Math.max(...buoys.map(p=>p[1])),z);
    assert.equal(goals.length,football?2:0);
    if(football){
      assert.ok(buoys.every(([u,v])=>v<OPEN.z||u>=OPEN.mouth+.8));
      for(const [w,h,front] of goals){
        assert.ok(Math.abs(w-OPEN.mouth-OPEN.post)<.05);
        assert.ok(Math.abs(h-OPEN.bar-OPEN.post)<.05);
        assert.ok(Math.abs(front-OPEN.z+OPEN.post)<.05);
      }
    }
    assert.equal(fans.length,8);
    assert.ok(fans.every(([u,v])=>u===(compact?18.25:football?66:34)&&[1,3].includes(v/(compact?6:football?24:12))));
    console.log(map,name,calls+' llamadas de dibujo');
    if(errors.length)throw Error(errors.join('\n'));
    await page.screenshot({path:'qa/light5-'+(process.env.WEBKIT_PATH?'wk-':'')+map+'-'+name+'.jpg',quality:90});
  }
 }
}finally{await browser.close();}
