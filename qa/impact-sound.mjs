// Render effects in memory at a fixed sample rate. This leaves system
// output alone and does not start the game's engine or music loops.
import {chromium} from 'playwright';
import {build} from 'esbuild';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  const {outputFiles}=await build({entryPoints:['src/sound.js'],bundle:true,
    write:false,format:'iife',globalName:'effects'});
  await page.addScriptTag({content:outputFiles[0].text});
  const result=await page.evaluate(async()=>{
    const audio={};
    for(const name of ['perfect','landBoost','crateBreak','splash','hit','smash','unsteady','righted']){
      for(const force of [.25,1]){
        let seed=8148,context;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        window.AudioContext=class extends OfflineAudioContext{
          constructor(){super(2,48000,48000);context=this;}
        };
        const fx=effects.createSound();
        fx.unlock();
        fx.event(name,0,{pan:name==='unsteady'?(force===1?.88:-.88):0,volume:1,force});
        const rendered=await context.startRendering();
        const data=rendered.getChannelData(0),other=rendered.getChannelData(1);
        let sum=0,peak=0;
        for(const v of data){sum+=v*v;peak=Math.max(peak,Math.abs(v));}
        let right=0;
        for(const v of other){right+=v*v;peak=Math.max(peak,Math.abs(v));}
        audio[name+force]={peak,rms:Math.sqrt(sum/data.length),right:Math.sqrt(right/data.length)};
      }
    }
    return audio;
  });
  for(const [name,{peak,rms,right}] of Object.entries(result)){
    assert.ok(peak>.02&&peak<1&&Math.max(rms,right)>.003,name);
  }
  assert.ok(result.unsteady1.right>3*result.unsteady1.rms);
  assert.ok(result['unsteady0.25'].rms>3*result['unsteady0.25'].right);
  for(const name of ['splash','hit','smash'])assert.ok(result[name+1].rms>result[name+.25].rms,name);
  console.table(result);
}finally{await browser.close();}
