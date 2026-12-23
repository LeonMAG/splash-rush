import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:1280,height:720}});p.setDefaultTimeout(7500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   window.pad={connected:true,index:0,id:'GameSir Nova Lite',mapping:'',buttons:Array.from({length:12},()=>({pressed:false,value:0})),axes:[0,0,.03,0,0,-1,0,0]};
   window.connected=false;
   Object.defineProperty(navigator,'getGamepads',{value:()=>connected?[null,pad]:[]});
 });
 await p.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
 await p.click('#mapChoice');await p.click('#map-classic');
 await p.click('#pads');await p.waitForSelector('#padName');assert.match(await p.innerText('#padName'),/Sin mando/);
 await p.evaluate(()=>window.connected=true);
 await p.waitForSelector('#bind-jump');await p.click('#bind-jump');
 await p.evaluate(()=>pad.buttons[10].pressed=true);await p.waitForSelector('#bind-jump.lit');assert.match(await p.innerText('#bind-jump'),/B10/);
 await p.evaluate(()=>pad.buttons[10].pressed=false);await p.click('#bind-boost');await p.evaluate(()=>pad.axes[5]=1);await p.waitForSelector('#bind-boost.lit');
 await p.screenshot({path:'qa/pad-panel.jpg',quality:86});
 await p.reload();await p.evaluate(()=>window.connected=true);await p.click('#pads');await p.waitForSelector('#bind-boost');
 assert.match(await p.innerText('#bind-boost'),/E5/);assert.match(await p.innerText('#bind-jump'),/B10/);
 await p.click('#padDone');await p.evaluate(()=>pad.buttons[10].pressed=true);
 await p.waitForFunction(()=>lab.state==='playing');
 assert.deepEqual(await p.evaluate(()=>[lab.match.map,lab.match.open]),['classic',false]);
 await p.evaluate(()=>{pad.buttons[10].pressed=false;lab.step(2.94);pad.axes[0]=1;pad.axes[5]=1;});
 await p.waitForFunction(()=>lab.match.ps[0].boost&&lab.match.ps[0].x>0);
 await p.evaluate(()=>pad.buttons[10].pressed=true);await p.waitForFunction(()=>lab.match.ps[0].y>0);
 assert.deepEqual(errors,[]);console.log('PASS perfil sin mapping, enlace en caliente, panel, asignación, persistencia, movimiento, turbo y salto');
}finally{await b.close()}
