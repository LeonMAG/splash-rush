import {chromium} from 'playwright';
import fs from 'node:fs';
import {build} from 'esbuild';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
page.on('pageerror',err=>console.error(err.message));
await page.context().setOffline(true);
await page.addInitScript(()=>{
  let todo=[],now=0;
  window.requestAnimationFrame=fn=>todo.push(fn);
  window.tick=(s=1/30)=>{now+=s*1000;const work=todo;todo=[];work.forEach(fn=>fn(now));};
  performance.now=()=>now;
  let seed=754895;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  window.logAudio=[];window.frameNo=0;
  window.keys=new Set();
  window.control=(codes)=>{
    for(const k of keys)if(!codes.includes(k))document.body.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,code:k}));
    for(const k of codes)if(!keys.has(k))document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:k}));
    keys=new Set(codes);
  };
});
try{
  await page.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important}'});
  fs.mkdirSync('qa/take3',{recursive:true});
  let frame=0;
  const shot=async()=>{await page.screenshot({path:'qa/take3/'+String(frame++).padStart(4,'0')+'.jpg',type:'jpeg',quality:94,timeout:14000})};
  const take=JSON.parse(fs.readFileSync('qa/take3.json','utf8'));
  await page.evaluate(()=>{
    for(const id of ['mapChoice','map-classic'])document.getElementById(id).click();
    document.getElementById('sport-5').click();document.getElementById('play').click();tick();tick();
  });
  await page.waitForFunction(()=>lab.state==='playing',null,{polling:40,timeout:15000});
  await page.evaluate(seed=>{
    const m=lab.match;
    if(m.map!=='classic'||m.open||!m.premier)throw Error('La toma necesita el estadio clásico de Premier');
    m.seed=seed;m.begin();
    const orig=m.emit;
    m.emit=(n,id,pos)=>{
      logAudio.push([window.frameNo,n,id]);
      if(n==='point')logAudio.push([window.frameNo,'goalCrowd',id]);
      orig(n,id,pos);
    };
    for(let i=0;i<18;i++)tick(.1);
    tick(.0001);
    logAudio.length=0;
  },take.seed);
  for(let i=-33;i<take.commands.length+77;i++){
    const state=await page.evaluate(([i,frame,keys])=>{
      window.frameNo=frame;control(keys);tick(1/30);
      const m=lab.match,p=m.ps[0];
      logAudio.push([frame,'speed',Math.hypot(p.vx,p.vz)/21.8,p.boost&&m.phase==='live',p.y/2]);
      return [m.phase,m.score,m.time.toFixed(3),m.b.z.toFixed(2),lab.view.replay?.speed];
    },[i,frame,take.commands[i]||[]]);
    if(i%30===0||i===199)console.log(frame,i,state);
    if(i===take.commands.length+3&&state[0]!=='point')throw Error('El gol no se reprodujo');
    await shot();
  }
  const codes=(await build({entryPoints:['src/sound.js'],format:'iife',globalName:'SongModule',bundle:true,write:false})).outputFiles[0].text;
  await page.addScriptTag({content:codes});
  const audio=await page.evaluate(async count=>{
    const real=new OfflineAudioContext(2,Math.ceil(count/30*44100),44100);let time=0;
    window.AudioContext=function(){return new Proxy(real,{get(obj,k){if(k==='currentTime')return time;if(k==='state')return 'running';const r=obj[k];return typeof r==='function'?r.bind(obj):r;}});};
    const sound=SongModule.createSound();sound.unlock();
    for(let i=0;i<count;i++){
      time=i/30;
      for(const [f,k,id,boost,air] of logAudio.filter(e=>e[0]===i)){
        if(k==='speed')sound.update(1/30,{playing:true,speed:id,boost,air});else sound.event(k,id);
      }
      
    }
    const b=await real.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1);
    const pcm=new Int16Array(l.length*2);
    for(let i=0;i<l.length;i++){pcm[i*2]=Math.max(-32767,Math.min(32767,42000*l[i]));pcm[2*i+1]=Math.max(-32767,Math.min(32767,42000*r[i]));}
    let s='';const a=new Uint8Array(pcm.buffer);for(let i=0;i<a.length;i+=16000)s+=String.fromCharCode(...a.subarray(i,i+16000));return btoa(s);
  },frame);
  fs.writeFileSync('qa/sound3.pcm',Buffer.from(audio,'base64'));
  console.log(frame,'frames');
}finally{await browser.close();}
