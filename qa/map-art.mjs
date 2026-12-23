import {build} from 'esbuild';
import {chromium,webkit} from 'playwright';
const result=await build({stdin:{contents:`
import * as T from 'three';
import {createArchipelago,openWaterY} from './src/archipelago.js';
import {createRider} from './src/riders.js';
import {matchBall} from './src/matchball.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),camera=new T.PerspectiveCamera(61,16/9,.15,380);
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
 if(yaw>.1)Object.assign(m.b,{fanX:-34,fanZ:-12,fanCooldown:.48,x:-27,z:-11});
 p.x=x;p.z=z-10.7;
 camera.position.set(x,y,z);camera.fov=y>40?53:61;camera.updateProjectionMatrix();camera.rotation.set(-pitch,yaw,0,'YXZ');
 draw(m,1/60,camera,false);
 jet.visible=y<24&&yaw===0;jet.position.set(p.x,openWaterY(p.x,p.z,t,1,map),p.z);
 ball.visible=mode===1;ball.position.set(m.b.x,1.18+openWaterY(m.b.x,m.b.z,t,1,map),m.b.z);
 r.render(scene,camera);console.log(JSON.stringify(r.info.render));
}
`,resolveDir:process.cwd()},bundle:true,format:'iife',external:['node:module'],define:{'globalThis.process':'undefined','import.meta.url':'document.baseURI'},write:false});
const browser=process.env.WEBKIT_PATH?await webkit.launch({headless:true,executablePath:process.env.WEBKIT_PATH}):await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
try{
  await page.addScriptTag({content:result.outputFiles[0].text});
  for(const map of ['coast','lagoon','storm']){
    await page.evaluate(map=>render(map,2,6,6.6,13,.258,3.8,-.25),map);
    await page.screenshot({path:'assets/'+map+'.jpg',quality:92,clip:{x:0,y:0,width:1280,height:295}});
  }
}finally{await browser.close();}
