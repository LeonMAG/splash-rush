import {build} from 'esbuild';
import {chromium} from 'playwright';
const out=await build({stdin:{contents:`
import * as T from 'three';
import {createBay} from './src/bay.js';
import {createWater} from './src/water.js';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,16/9,.1,220),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setSize(1366,768);document.body.style='margin:0';document.body.appendChild(r.domElement);
const t=performance.now(),update=createBay(scene);
console.log('load ms',performance.now()-t);
const water=createWater(scene,true);water(4,0);
window.render=(x,y,z,pitch,yaw=0,goal=false)=>{
 const m={score:[3,1],time:29,phase:goal?'point':'live',timer:2.33,winner:yaw>1?1:0,b:{x:-2,y:4,z:goal?(yaw>1?39:-39):0},remaining:78};
 camera.fov=y>40?53:61;camera.updateProjectionMatrix();camera.position.set(x,y,z);camera.rotation.order='YXZ';camera.rotation.set(-pitch,yaw,0);
 update(m,.016,camera,false);r.render(scene,camera);console.log(JSON.stringify(r.info.render));
}
`,resolveDir:process.cwd()},bundle:true,format:'iife',write:false});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1366,height:768}});
const errors=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('console',e=>{
  if(e.type()==='error')errors.push(e.text());
  else console.log(e.text().slice(0,3200));
});
try{
 await page.addScriptTag({content:out.outputFiles[0].text});
 for(const [name,...args] of [['preview',0,7,33,.335],['center',5,9,10,.37,.11],['goal',2,6,-14,.25,.06,true],['rear',0,10,49,.52,0],['wide',0,82,33.3,1.245,0],['replay',18,7,25,.31,2.18,true]]){
   await page.evaluate(args=>render(...args),args);
   await page.screenshot({path:'/tmp/bay-'+name+'.jpg',quality:94});
 }
 if(errors.length)throw new Error(errors.join('\n'));
}finally{await browser.close();}
