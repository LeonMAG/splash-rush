import {chromium,webkit} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';

const target=pathToFileURL(resolve(process.argv[2]||'dist/Splash-Rush.html')).href;
const names=['Vóley','Fútbol','Circuito','Demolición','Arrecife','Premier'];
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
    await p.screenshot({path:'qa/'+name+'-3-'+label+'.jpg',quality:94});
    console.log('Foto',name,label);
  };
  const home=async()=>{
    await key('Escape');await click('exit');await by('home').waitFor({state:'visible'});
  };
  async function start(i){
    const timed=i===2||i===3;
    await click('sport-'+i);
    assert.equal(await by('sport-'+i).getAttribute('aria-pressed'),'true');
    assert.equal(await by('play').getAttribute('aria-label'),'Jugar a '+names[i]);
    assert.equal(await by('record').isVisible(),timed);
    assert.equal(await by('players').isVisible(),!timed);
    await click('play');
    await by('hud').waitFor({state:'visible'});
    assert.equal(await by('timing').isVisible(),timed);
    assert.equal(await by('stage').isVisible(),i===3);
    if(!timed){
      assert.equal(await by('goal').textContent(),i===5?'2:00':i===0?'A 5':'A 3');
      assert.equal(await by('points1').textContent(),'0');
      assert.equal(await by('points2').textContent(),'0');
    }
    await p.waitForFunction(()=>document.querySelector('#callout').hidden);
  }
  async function light(label){
    await click('opt-light');
    assert.ok((await by('opt-light').textContent()).includes(label));
  }
  try{
    await p.goto(target);await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.evaluate(()=>typeof window.lab),'undefined');
    assert.equal(await by('sports').getByRole('button').count(),6);
    assert.equal(await by('sport-5').getAttribute('aria-pressed'),'true');
    await snap('portada');
    await click('audio');assert.equal(await by('audio').getAttribute('aria-pressed'),'false');await click('audio');
    await click('prefs');await click('opt-waves');await click('opt-waves');await click('ok');

    await start(5);
    await p.waitForFunction(()=>document.querySelector('#goal').textContent!=='2:00');
    await snap('premier');await click('cam');await snap('premier-wide');await click('cam');await home();
    await start(3);
    assert.equal(await by('stageName').textContent(),'Oleada 1');
    assert.equal(parseInt(await by('ptsNum').textContent()),0);
    await p.waitForFunction(()=>document.querySelector('#hint').hidden);
    await snap('demolicion');
    await p.keyboard.down('w');await p.keyboard.down('ShiftLeft');
    await p.waitForFunction(()=>parseInt(document.querySelector('#ptsNum').textContent)>0);
    assert.ok(parseInt(await p.locator('#turbo1 b').textContent())<100);
    await snap('embestida');
    await p.keyboard.up('ShiftLeft');await p.keyboard.up('w');
    await click('pause');await click('again');
    await p.waitForFunction(()=>document.querySelector('#loading').hidden&&
      parseInt(document.querySelector('#ptsNum').textContent)===0&&
      parseInt(document.querySelector('#timeNum').textContent)===18);
    await home();

    await start(4);await snap('arrecife');
    await click('pause');await click('opts');await light('Mediodía');
    await click('ok');await click('resume');
    await p.waitForFunction(()=>document.querySelector('#hint').hidden);
    await snap('mediodia');await home();
    await click('prefs');await light('Atardecer');await light('Según el modo');await click('ok');

    await start(0);await snap('voley');
    await p.keyboard.down('d');await p.keyboard.down('ShiftLeft');await p.keyboard.down('Space');
    await p.waitForFunction(()=>parseInt(document.querySelector('#turbo1 b').textContent)<96);await snap('turbo');
    await p.keyboard.up('Space');await p.keyboard.up('ShiftLeft');await p.keyboard.up('d');await home();

    await start(1);await snap('futbol');await home();
    await start(2);await p.keyboard.down('w');
    await p.waitForFunction(()=>parseInt(document.querySelector('#ptsNum').textContent)>0);
    await p.keyboard.up('w');await snap('circuito');
    await click('pause');await click('again');
    await p.waitForFunction(()=>document.querySelector('#loading').hidden&&
      parseInt(document.querySelector('#ptsNum').textContent)===0&&
      parseInt(document.querySelector('#timeNum').textContent)===45);
    await home();
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log('PASS',name,browser.version(),'sin red, seis modos, luz, salto, turbo, puntos, pausa y reinicios');
  }catch(e){
    console.error('FAIL',name,e.message,errors,network);
    await p.screenshot({path:'qa/'+name+'-3-error.png'});process.exitCode=1;
  }finally{await browser.close();}
}
if(!process.env.WEBKIT_ONLY)await test(chromium,'chrome',{channel:'chrome',args:['--enable-unsafe-swiftshader']});
if(!process.env.CHROME_ONLY)await test(webkit,'webkit',{executablePath:process.env.WEBKIT_PATH});
