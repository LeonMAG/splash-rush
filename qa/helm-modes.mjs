// Run against the standalone page or pass the deployed trial URL.
// Exercise selection, controls and saved preferences without the dev hooks.
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2]||new URL('../dist/Splash-Rush-SR18-Wake-Balance.html',import.meta.url).href;
const browsers=[[chromium,{channel:'chrome'}],[webkit,{executablePath:process.env.WEBKIT_PATH}]];
for(const [engine,cfg] of browsers){
  const browser=await engine.launch(cfg);
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      const pad={id:'GameSir Nova Lite (simulated)',index:0,connected:true,mapping:'standard',
        axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
      window.press=(id,n)=>pad.buttons[id]={pressed:!!n,value:n};
      window.steer=x=>pad.axes[0]=x;
      window.throttle=v=>pad.axes[3]=-v;
    });
    const set=(id,n)=>page.evaluate(([id,n])=>press(id,n),[id,n]);
    const tap=async id=>{await set(id,1);await page.waitForTimeout(140);await set(id,0);await page.waitForTimeout(110);};
    for(const [ride,name] of [['manual','Handlebars'],['assist','Auto lean'],['map','Map steering']]){
      const target=new URL(url);target.searchParams.set('ride',ride);
      const response=await page.goto(target.href);
      if(target.protocol!=='file:')assert.equal(response.status(),200);
      await page.click('#sport-1');
      await page.click('#prefs');
      assert.ok((await page.textContent('#opt-ride')).includes(name));
      await page.click('#ok');
      await page.click('#play');
      await page.waitForSelector('#hud');
      await page.waitForFunction(()=>document.querySelector('#callout').hidden);
      if(ride==='manual'){
        const locked=()=>page.getAttribute('#cam','aria-pressed');
        assert.equal(await locked(),'true');
        await tap(3);assert.equal(await locked(),'false');
        await tap(3);assert.equal(await locked(),'true');
        await page.evaluate(()=>throttle(1));
        await page.waitForFunction(()=>Number(document.querySelector('#turbo1 .skiSpeed strong').textContent)>79);
        await page.evaluate(()=>steer(-1));
        await page.waitForTimeout(290);
        await page.evaluate(()=>steer(0));
        await page.evaluate(()=>throttle(0));
        await page.screenshot({path:'qa/helm-pad-'+engine.name()+'.jpg',quality:94});
      }
      await tap(9);
      await page.waitForSelector('#ride');
      assert.ok((await page.textContent('#ride')).includes(name));
      if(ride==='manual'){
        await tap(13);await tap(0);
        assert.ok((await page.textContent('#ride')).includes('Auto lean'));
        await tap(9);
        await page.waitForFunction(()=>document.body.classList.contains('autoLean')&&!document.querySelector('#modal').open);
      }
      console.log(engine.name(),ride,'OK');
    }
    await page.goto(url);
    await page.click('#prefs');
    assert.ok((await page.textContent('#opt-ride')).includes('Auto lean'));
    await page.click('#ok');
    await page.click('#sport-0');
    await page.click('#play');
    await page.waitForSelector('#hud');
    await page.waitForFunction(()=>document.querySelector('#callout').hidden);
    await page.screenshot({path:'qa/helm-volley-'+engine.name()+'.jpg',quality:94});
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
