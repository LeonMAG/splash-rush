import {chromium,webkit} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const target=pathToFileURL(resolve(process.argv[2]||'dist/Splash-Rush.html')).href;
const venues={coast:'Coral Coast',lagoon:'Emerald Lake',storm:'Storm Cape',classic:'Classic arenas'};
const names=['Volley','Football','Circuit','Demolition','Reef','Premier'];
async function test(engine,name,options){
  const browser=await engine.launch({headless:true,...options});
  const p=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1});
  p.setDefaultTimeout(25000);
  const errors=[],network=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,600));});
  p.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url());});
  await p.context().setOffline(true);
  const by=id=>p.locator('#'+id),click=id=>by(id).click(),key=k=>p.keyboard.press(k);
  const snap=async label=>{
    await p.screenshot({path:'qa/'+name+'-5-'+label+'.jpg',quality:94});
    console.log('Screenshot',name,label);
  };
  const home=async()=>{
    await key('Escape');await click('exit');await by('home').waitFor({state:'visible'});
  };
  async function map(id){
    await click('mapChoice');
    await by('modal').waitFor({state:'visible'});
    assert.equal(await p.locator('#modal .destination').count(),4);
    assert.equal(await p.locator('#modal .destination.chosen').count(),1);
    assert.equal(await p.locator('#modal .chosen b').textContent(),await by('mapName').textContent());
    await click('map-'+id);
    await by('modal').waitFor({state:'hidden'});
    assert.equal(await by('mapName').textContent(),venues[id]);
    assert.equal(await by('location').getAttribute('class'),id);
  }
  async function framed(ids){
    const viewport=p.viewportSize();
    for(const id of ids){
      const box=await by(id).boundingBox();
      assert.ok(box&&box.width>0&&box.height>0&&box.x>=-1&&box.y>=-1&&
        box.x+box.width<=viewport.width+1&&box.y+box.height<=viewport.height+1,
        id+' off screen at '+viewport.width+'×'+viewport.height+' '+JSON.stringify(box));
    }
  }
  async function start(i){
    const timed=i===2||i===3;
    await click('sport-'+i);
    assert.equal(await by('sport-'+i).getAttribute('aria-pressed'),'true');
    assert.equal(await by('play').getAttribute('aria-label'),'Play · '+names[i]);
    assert.equal(await by('record').isVisible(),timed);
    assert.equal(await by('players').isVisible(),!timed);
    const open=await by('location').getAttribute('class')!=='classic';
    if(open)assert.ok((await by('mood').textContent()).includes(i===0?'32 × 48':timed?'64 × 104':'128 × 208'));
    await framed(['play','mapChoice','sport-'+i]);
    await click('play');
    await by('hud').waitFor({state:'visible'});
    assert.equal(await by('timing').isVisible(),timed);
    assert.equal(await by('stage').isVisible(),i===3);
    if(!timed){
      assert.equal(await by('goal').textContent(),i===5?'2:00':i===0?'To 5':'To 3');
      assert.equal(await by('points1').textContent(),'0');
      assert.equal(await by('points2').textContent(),'0');
    }
    await p.waitForFunction(()=>document.querySelector('#callout').hidden);
    await framed(['world','hud','pause','cam','turbo1',timed?'timing':'scoreboard']);
    assert.equal(await by('charge').isVisible(),open&&i===3);
    const helm=await p.locator('#turbo1 .skiSpeed').count()>0;
    assert.equal(await by('radar').isVisible(),i===5||open&&(i!==0||helm));
    if(open&&i===3)await framed(['charge','stage']);
    if(open&&i!==0)await framed(['radar']);
    assert.deepEqual(errors,[]);
  }
  async function light(label){
    await click('opt-light');
    assert.ok((await by('opt-light').textContent()).includes(label));
  }
  try{
    await p.goto(target);
    await by('sport-0').waitFor({state:'attached'});
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.evaluate(()=>typeof window.lab),'undefined');
    assert.equal(await by('sports').getByRole('button').count(),6);
    assert.equal(await by('sport-5').getAttribute('aria-pressed'),'true');
    assert.match(await p.title(),/Splash Rush 5/);
    assert.equal(await by('mapName').textContent(),venues.coast);
    await snap('home');
    await click('mapNext');assert.equal(await by('mapName').textContent(),venues.lagoon);
    await click('mapPrev');assert.equal(await by('mapName').textContent(),venues.coast);
    await click('mapChoice');await snap('arenas');await key('Escape');
    await by('modal').waitFor({state:'hidden'});
    await click('audio');assert.equal(await by('audio').getAttribute('aria-pressed'),'false');await click('audio');
    await click('prefs');await click('opt-waves');await click('opt-waves');await click('ok');

    // Keep this path on the standalone release bundle. No test hooks or
    // simulated clock, including when switching map with an existing scene.
    await map('coast');await start(5);await snap('coast-premier');
    if(await by('cam').getAttribute('aria-pressed')==='true'){
      await key('c');
      assert.equal(await by('cam').getAttribute('aria-pressed'),'false');
      await snap('coast-chase');
      await key('Escape');await click('opts');await click('opt-wide');
      assert.match(await by('opt-wide').textContent(),/Wide/);
      await click('ok');await click('resume');
    }else await key('c');
    await by('radar').waitFor({state:'hidden'});await snap('coast-panorama');
    await key('c');await by('radar').waitFor({state:'visible'});await home();
    await map('lagoon');await p.setViewportSize({width:1024,height:768});
    await start(0);await snap('lagoon-volley');await home();
    await map('storm');await p.setViewportSize({width:1280,height:720});
    await start(5);await snap('storm-premier');await home();
    await start(3);assert.match(await by('charge').textContent(),/Charges [0-9]+ \/ [0-9]+/);
    await snap('storm-demolition');await home();
    await p.setViewportSize({width:1366,height:768});
    await map('classic');
    await start(5);
    await p.waitForFunction(()=>document.querySelector('#goal').textContent!=='2:00');
    await snap('premier');await click('cam');await snap(await by('cam').getAttribute('aria-pressed')===null?'premier-wide':'premier-chase');await click('cam');await home();
    await start(3);
    assert.equal(await by('stageName').textContent(),'Wave 1');
    assert.equal(parseInt(await by('ptsNum').textContent()),0);
    await p.waitForFunction(()=>document.querySelector('#hint').hidden);
    await snap('demolition');
    await p.keyboard.down('w');await p.keyboard.down('ShiftLeft');
    await p.waitForFunction(()=>parseInt(document.querySelector('#ptsNum').textContent)>0);
    assert.ok(parseInt(await p.locator('#turbo1 b').textContent())<100);
    await snap('ram');
    await p.keyboard.up('ShiftLeft');await p.keyboard.up('w');
    await click('pause');await click('again');
    await p.waitForFunction(()=>document.querySelector('#loading').hidden&&
      parseInt(document.querySelector('#ptsNum').textContent)===0&&
      parseInt(document.querySelector('#timeNum').textContent)===18);
    await home();

    await start(4);await snap('reef');
    await click('pause');await click('opts');await light('Noon');
    await click('ok');await click('resume');
    await p.waitForFunction(()=>document.querySelector('#hint').hidden);
    await snap('noon');await home();
    await click('prefs');await light('Sunset');await light('By mode');await click('ok');

    await start(0);await snap('volley');
    await p.keyboard.down('d');await p.keyboard.down('ShiftLeft');await p.keyboard.down('Space');
    await p.waitForFunction(()=>parseInt(document.querySelector('#turbo1 b').textContent)<96);await snap('turbo');
    await p.keyboard.up('Space');await p.keyboard.up('ShiftLeft');await p.keyboard.up('d');await home();

    await start(1);await snap('football');await home();
    await start(2);await p.keyboard.down('w');
    await p.waitForFunction(()=>parseInt(document.querySelector('#ptsNum').textContent)>0);
    await p.keyboard.up('w');await snap('circuit');
    await click('pause');await click('again');
    await p.waitForFunction(()=>document.querySelector('#loading').hidden&&
      parseInt(document.querySelector('#ptsNum').textContent)===0&&
      parseInt(document.querySelector('#timeNum').textContent)===45);
    await home();
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log('PASS',name,browser.version(),'offline, three open arenas, six classic modes, navigation, cameras, HUD, lighting, jump, boost, score, pause and restart');
  }catch(e){
    console.error('FAIL',name,e.stack,errors,network);
    await p.screenshot({path:'qa/'+name+'-5-error.png'});process.exitCode=1;
  }finally{await browser.close();}
}
if(!process.env.WEBKIT_ONLY)await test(chromium,'chrome',{channel:'chrome',args:['--enable-unsafe-swiftshader']});
if(!process.env.CHROME_ONLY)await test(webkit,'webkit',{executablePath:process.env.WEBKIT_PATH});
