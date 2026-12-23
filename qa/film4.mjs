// Run from work/ after building the laboratory. Gameplay is driven solely by
// keyboard input. The six cuts fall on beats of the game's own 116 BPM score.
import {chromium} from 'playwright';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const fps=30, beat=n=>Math.round(n*fps*60/116);
const cuts=[
  {name:'ariete',    map:'coast', mode:1,seed:177151, end:5},
  {name:'circuito',  map:'lagoon',mode:2,seed:143819,  end:10},
  {name:'rompiente', map:'storm', mode:4,seed:1417208, end:15,pre:343},
  {name:'vóley',     map:'coast', mode:0,seed:524185,  end:19,pre:471},
  {name:'demolición',map:'lagoon',mode:3,seed:811592,  end:24},
  {name:'premier',   map:'coast', mode:5,seed:5314530, end:33.5}
];
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
let error;
page.on('pageerror',err=>{error=err;console.error(err.message);});
await page.context().setOffline(true);
await page.addInitScript(()=>{
  let todo=[],now=0,keys=new Set(),seed=754895;
  window.requestAnimationFrame=fn=>todo.push(fn);
  window.tick=s=>{now+=s*1000;const work=todo;todo=[];work.forEach(fn=>fn(now));};
  performance.now=()=>now;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  window.logAudio=[];
  window.control=codes=>{
    for(const k of keys)if(!codes.includes(k))document.body.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,code:k}));
    for(const k of codes)if(!keys.has(k))document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:k}));
    keys=new Set(codes);
  };
  window.driveShot=(i,f,mode)=>{
    const m=lab.match,p=m.ps[0];
    window.frameNo=f;
    let x=0,z=-1,jump=false,item=false,turbo=true,dt=1/30;
    switch(mode){
      case 1:
      case 5:
        jump=i===14||i===22;
        item=i===21||i===42;
        break;
      case 2:{
        const t=m.circuitState.target;
        const dx=t.x-p.x-.125*p.vx,dz=t.z-p.z-.125*p.vz;
        const limit=.38*Math.hypot(dx,dz);
        x=Math.abs(dx)>limit?Math.sign(dx):0;
        z=Math.abs(dz)>limit?Math.sign(dz):0;
        break;
      }
      case 4:
        jump=i===47||i===57;
        item=i===18||i===60;
        if(i>=59)dt=1/60;
        break;
      case 0:
        jump=i===11||i===23;
        x=i>17&&i<29?1:0;z=i>17?-1:0;
        turbo=i>=17&&i<40;
        break;
      case 3:
        jump=i===17;
        if(i>=22&&i<58)dt=1/60;
        x=i>=52?1:0;
        break;
    }
    const keys=[];
    if(x)keys.push(x<0?'KeyA':'KeyD');
    if(z)keys.push(z<0?'KeyW':'KeyS');
    if(turbo)keys.push('ShiftLeft');
    if(jump)keys.push('Space');
    if(item)keys.push('KeyQ');
    control(keys);
    const before=m.demolition?.cleared,charges=m.demolition?.charges;
    tick(dt);
    if(before<m.demolition?.cleared)for(const fx of ['hit','armor','break'])logAudio.push([f,fx,0]);
    if(charges<m.demolition?.charges)logAudio.push([f,'reload',0]);
    document.getElementById('callout').style.visibility=m.phase==='live'?'hidden':'';
    logAudio.push([f,'speed',Math.hypot(p.vx,p.vz)/21.8,p.boost&&m.phase==='live',p.y*.52]);
    return [m.phase,m.score,m.time.toFixed(3),p.x.toFixed(1),p.y.toFixed(1),p.z.toFixed(1),p.active,m.b.z.toFixed(2),lab.view.replay?.speed];
  };
});
try{
  await page.goto(new URL('../dist/laboratorio.html',import.meta.url).href);
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*, *::before,*::after{animation:none!important;transition:none!important} #tools,#hint{display:none!important}'});
  fs.mkdirSync('qa/take4',{recursive:true});
  let frame=0;
  for(const cut of cuts){
    await page.evaluate(({map,mode})=>{
      const click=id=>document.getElementById(id).click();control([]);
      if(lab.state==='playing'){click('pause');click('exit');}
      click('mapChoice');click('map-'+map);click('sport-'+mode);
      if(mode!==2&&mode!==3)click('cpu');
      click('play');tick(1/30);tick(1/30);
    },cut);
    await page.waitForFunction(()=>lab.state==='playing',null,{polling:50,timeout:14000});
    await page.evaluate(({map,mode,seed,pre=343})=>{
      const m=lab.match;
      if(!m.open||m.map!==map||mode!==(m.reef?4:m.premier?5:m.mode))throw Error('Mapa o modalidad equivocados');
      m.seed=seed;m.begin();
      // Skip the countdown in fixed steps, keeping the real kick-off and camera.
      lab.step((pre-1.001)/120);tick(1/120+.000001);
      if(m.phase!=='live')throw Error('El juego no ha arrancado');
      const orig=m.emit;
      m.emit=(n,id=0,pos)=>{
        let field=null;
        if(pos&&Number.isFinite(pos.x+pos.z)&&n!=='point'){
          const dx=pos.x-m.ps[0].x,dz=pos.z-m.ps[0].z;
          field={pan:Math.max(-.82,Math.min(.82,dx/22)),volume:.19+.81/(1+(Math.hypot(dx,dz)/15)**2)};
        }
        logAudio.push([window.frameNo,n,m.premier&&pos===m.ps[id]?id%2:id,field]);
        if(n==='point')logAudio.push([window.frameNo,'goalCrowd',id]);
        orig(n,id,pos);
      };
    },cut);
    const start=frame;
    console.log(cut.name,frame,beat(cut.end));
    for(;frame<beat(cut.end);frame++){
      const i=frame-start;
      const state=await page.evaluate(a=>driveShot(...a),[i,frame,cut.mode]);
      if(error)throw error;
      if(i%15===0||frame===beat(cut.end)-1)console.log(frame,i,JSON.stringify(state));
      if(!process.env.SAMPLE||i%12===0||frame===beat(cut.end)-1){
        await page.screenshot({path:'qa/take4/'+String(frame).padStart(4,'0')+'.jpg',type:'jpeg',quality:94,timeout:14000});
      }
    }
    console.log('events',JSON.stringify(await page.evaluate(start=>logAudio.filter(([f,n,id])=>f>=start&&n!=='speed'&&id<=0).map(([f,n,id])=>[f-start,n,id]),start)));
  }
  if(!process.env.SAMPLE){
    // Reperform the exact captured event stream in Web Audio without including
    // menu clicks, pauses or the computer's render time in the soundtrack.
    const sound=fs.readFileSync('src/sound.js','utf8').replace('export function createSound','function createSound');
    await page.addScriptTag({content:'window.SongModule=(()=>{'+sound+';return {createSound}})();'});
    const audio=await page.evaluate(async count=>{
      const real=new OfflineAudioContext(2,count*1470,44100);let time=0;
      window.AudioContext=function(){return new Proxy(real,{get(obj,k){if(k==='currentTime')return time;if(k==='state')return 'running';const r=obj[k];return typeof r==='function'?r.bind(obj):r;}});};
      const sound=SongModule.createSound();sound.unlock();
      for(const [f,k,id,field,air] of logAudio){
        time=f/30;
        if(k==='speed')sound.update(1/30,{playing:true,speed:id,boost:field,air});
        else sound.event(k,id,field);
      }
      const b=await real.startRendering(),l=b.getChannelData(0),r=b.getChannelData(1);
      const pcm=new Int16Array(l.length*2);
      let peak=.001;
      for(let i=0;i<l.length;i++)peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
      const scale=30200/peak;
      for(let i=0;i<l.length;i++){pcm[i*2]=scale*l[i];pcm[2*i+1]=scale*r[i];}
      let s='';const a=new Uint8Array(pcm.buffer);for(let i=0;i<a.length;i+=16000)s+=String.fromCharCode(...a.subarray(i,i+16000));return btoa(s);
    },frame);
    fs.writeFileSync('qa/sound4.pcm',Buffer.from(audio,'base64'));
    if(error)throw error;
    const fade=(frame/fps-.39).toFixed(3);
    execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i','qa/take4/%04d.jpg','-f','s16le','-ar','44100','-ac','2','-i','qa/sound4.pcm','-vf','scale=iw:ih:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,fade=t=out:st='+((frame-6)/fps).toFixed(3)+':d=0.2','-c:v','libx264','-preset','medium','-crf','18.5','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-frames:v',String(frame),'-c:a','aac','-b:a','192k','-af','afade=t=out:st='+fade+':d=0.38','-movflags','+faststart','-metadata','title=Splash Rush 4 · Aguas abiertas','../outputs/Splash-Rush-4.mp4'],{stdio:'inherit'});
    console.log(frame,'frames');
  }
}finally{await browser.close();}
