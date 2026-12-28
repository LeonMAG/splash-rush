// Build with node build.mjs --dev. Runs in Chrome with its normal GPU selection.
// node qa/performance.mjs --smoke          6 seconds per map after the countdown
// node qa/performance.mjs --adaptive       opt into the experimental resolution profile
// node qa/performance.mjs                  20 minutes per map, four fresh pages
// MODE=football MAP=coast SECONDS=30 OUT=qa/football.json node qa/performance.mjs --wake
// Add --maneuvers to --balance for both jumps, camera changes and reverse.
// Use --sr18 or --sr18-high for the matching trial builds (optionally with --wake).
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {arch,platform,release,cpus,totalmem} from 'node:os';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const {MAP,WIDTH,HEIGHT,SECONDS,OUT,MODE='premier'}=process.env;
assert.ok(['football','premier'].includes(MODE),'MODE must be football or premier');
const football=MODE==='football';
const adaptive=process.argv.includes('--adaptive');
const trial=process.argv.includes('--rider');
const wake=process.argv.includes('--wake'),balance=process.argv.includes('--balance');
const maneuvers=process.argv.includes('--maneuvers');
assert.ok(!maneuvers||balance,'The maneuver run requires --balance');
const variants=['--rider','--sr18','--sr18-high'].filter(flag=>process.argv.includes(flag));
assert.ok(variants.length<=1,'Select one rider build');
const rider=({'--rider':'SR17','--sr18':'SR18','--sr18-high':'SR18-High'})[variants[0]]||'';
const target=pathToFileURL('dist/lab'+(rider?'-'+rider:'')+(wake?'-Wake':'')+(balance?'-Balance':'')+'.html');
if(adaptive)target.searchParams.set('adaptive','1');
const maps=['coast','lagoon','storm','classic'];
const seconds=Number(SECONDS??(process.argv.includes('--smoke')?6:1200));
const viewport={width:Number(WIDTH??1366),height:Number(HEIGHT??768)};
assert.ok(!MAP || maps.includes(MAP));
assert.ok(seconds>=1 && seconds<=7200);
const browser=await chromium.launch({channel:'chrome',args:['--enable-precise-memory-info']});
try {
  const {gpu}=await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo');
  const report={date:new Date().toISOString(),os:[platform(),release(),arch()].join(' '),
    cpu:cpus()[0].model,ramGiB:Math.round(totalmem()/2**30),chrome:browser.version(),
    webgl:gpu.featureStatus.webgl,trial,rider:rider||'original',wake,balance,adaptive,viewport,secondsPerMap:seconds,mode:football?'Football':'Premier',results:[]};
  for(const map of MAP?[MAP]:maps){
    const page=await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      let seed=8148;
      // The game picks its match seed on Play. Ignore random draws made
      // earlier by the menu, asset decoding or an optional model variant.
      document.addEventListener('click',e=>{if(e.target.closest('#play'))seed=8148;},true);
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    try {
      await page.goto(target.href);
      await page.waitForSelector('#sport-0',{state:'attached'});
      const loadMs=await page.evaluate(async()=>{await document.fonts.ready;return Math.round(performance.now());});
      for(const id of ['mapChoice','map-'+map,football?'sport-1':'sport-5'])await page.click('#'+id);
      await page.evaluate(()=>{
        document.querySelector('#play').addEventListener('click',()=>window.clicked=performance.now(),{capture:true});
      });
      await page.click('#play');
      await page.waitForFunction(()=>window.lab?.state==='playing');
      const result=await page.evaluate(({seconds,map,football,balance,maneuvers})=>{
        const {match,view}=window.lab;
        const playReadyMs=Math.round(performance.now()-window.clicked);
        if(match.premier===football||match.mode!==1||match.reef||match.balance!==(balance&&map!=='classic')||match.ps.length!==(football?2:4)||
            !match.waves||match.map!==map)throw Error('Incorrect scenario');
        // Extend the match without skipping scores, kickoffs or replays.
        if(football)match.goal=Infinity;
        else match.remaining=Math.max(120,seconds+60);
        const {renderer}=view,gl=renderer.getContext();
        const debug=gl.getExtension('WEBGL_debug_renderer_info');
        const gpuName=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'Unknown';
        const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const queue=[],frame=[],simulation=[],submission=[],samples=[],calls=[],triangles=[],memory=[],resolutions={};
        const step=match.step,draw=view.draw,emit=match.emit;
        // Keep diagnostics bounded. The game passes through its callback interval
        // clamped at 115 ms. This is separate from draw and GPU times.
        const events=[],counts={},worst=[],raf=[],ticksPerFrame={};
        let firstStep=null;
        let ticks=0,previousDraw=0,previousCount=renderer.info.programs.length;
        match.emit=function(name,id,p){
          counts[name]=(counts[name]||0)+1;
          if(events.length===8)events.shift();
          events.push({name,id,time:this.time});
          return emit.call(this,name,id,p);
        };
        let physics=0,start=0,last=0,live=0,steps=0,nextMemory=0;
        let driving=0,switches=0,reverseTicks=0,flips=0,thrusts=0;
        // Steer P1 at the moving ball, pulsing jump, items and boost.
        match.step=function(dt,input,other){
          const x=this.b.x-this.ps[0].x,z=this.b.z-this.ps[0].z,d=Math.hypot(x,z)||1;
          const control={x:x/d,z:z/d,throttle:balance?1:undefined,boost:this.time%4<2,jump:this.time%3<.1,item:this.time%2<.1};
          if(balance&&this.ride!=='map'){
            // Use the short turn to the ball from the current bow.
            const p=this.ps[0],diff=p.angle-Math.atan2(-x,-z);
            control.x=Math.max(-1,Math.min(1,Math.atan2(Math.sin(diff),Math.cos(diff))*1.45));
            control.z=-1;
            control.lean=p.correction||control.x*.65;
          }
          if(maneuvers&&this.phase==='live'){
            driving+=dt;
            if(driving>=(switches+1)*2.5){
              document.getElementById('cam').click();
              switches++;
            }
            const cycle=driving%8;
            this.jumpStyle=cycle<3?'flip':'normal';
            const phase=cycle%3;
            control.jump=cycle<6&&(phase<.26||phase>.34&&phase<.42);
            if(cycle<6&&phase<.44){
              control.trim=phase>.3?.65:-.35;
              control.lean=cycle<3?.56:-.55;
              control.boost=true;
            }else if(this.ps[0].y>0)control.lean=0;
            if(cycle>6.2)Object.assign(control,{throttle:0,brake:1,boost:false,jump:false});
          }
          const before=performance.now();
          step.call(this,dt,control,other);
          if(maneuvers&&this.ps[0].reversing)reverseTicks++;
          if(maneuvers&&this.ps[0].flip===.46&&this.phase==='live'){
            if(this.ps[0].dodgeStyle==='flip')flips++;
            else thrusts++;
          }
          physics+=performance.now()-before;
          if(last){steps++;ticks++;}
        };
        function snapshot(elapsed){
          memory.push({elapsedMs:Math.round(elapsed),jsHeapMiB:performance.memory?.usedJSHeapSize/2**20||null,
            ...renderer.info.memory});
          nextMemory=elapsed+10000;
        }
        function stats(a){
          if(!a.length)return null;
          a.sort((a,b)=>a-b);
          const quantile=q=>Number(a[Math.ceil(q*a.length)-1].toFixed(3));
          return {count:a.length,p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),max:quantile(1)};
        }
        return new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Benchmark stalled or game paused')),(seconds+45)*1000);
          view.draw=function(...args){
            // Sample GPU elapsed time asynchronously. CPU submission includes the scene update.
            if(ext&&queue.length){
              const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
              while(queue.length&&(disjoint||gl.getQueryParameter(queue[0],gl.QUERY_RESULT_AVAILABLE))){
                const query=queue.shift();
                if(!disjoint)samples.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);
                gl.deleteQuery(query);
              }
            }
            const query=ext&&last&&frame.length%6===0&&queue.length<8?gl.createQuery():null;
            if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
            const before=performance.now();
            draw.apply(this,args);
            const now=performance.now();
            if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);queue.push(query);}
            if(!start){
              physics=0;
              if(match.phase==='live'){
                start=last=now;
                previousCount=renderer.info.programs.length;previousDraw=now-before;
                snapshot(0);
              }
              return;
            }
            const interval=now-last,rafMs=args[1]*1000;
            raf.push(rafMs);
            const programs=renderer.info.programs.length;
            ticksPerFrame[ticks]=(ticksPerFrame[ticks]||0)+1;
            const outlier=(interval>25||rafMs>25) && (worst.length<12||worst.at(-1).ms<interval);
            if(!firstStep||outlier){
              const round=n=>+n.toFixed(2);
              const info={ms:round(interval),rafMs:round(rafMs),elapsedMs:Math.round(now-start),ticks,
                simulationMs:round(physics),drawMs:round(now-before),previousDrawMs:round(previousDraw),
                programs,newPrograms:programs-previousCount,drawCalls:renderer.info.render.calls,
                phase:match.phase,replay:!!view.replay,
                events:events.filter(e=>match.time-e.time<.25).map(e=>e.name)};
              firstStep??=info;
              if(outlier)worst.push(info);
              worst.sort((a,b)=>b.ms-a.ms);
              if(worst.length>12)worst.pop();
            }
            previousCount=programs;previousDraw=now-before;ticks=0;
            frame.push(interval);last=now;
            simulation.push(physics);physics=0;
            submission.push(now-before);
            calls.push(renderer.info.render.calls);
            triangles.push(renderer.info.render.triangles);
            if(match.phase==='live')live++;
            const size=gl.drawingBufferWidth+'x'+gl.drawingBufferHeight;
            resolutions[size]=(resolutions[size]||0)+1;
            const elapsed=now-start;
            if(elapsed>=nextMemory||elapsed>=seconds*1000)snapshot(elapsed);
            if(elapsed<seconds*1000)return;
            view.draw=draw;match.step=step;match.emit=emit;clearTimeout(timeout);
            for(const q of queue)gl.deleteQuery(q);
            resolve({map,playReadyMs,gpuName,...(maneuvers?{switches,reverseTicks,flips,thrusts}:{}),timerQuery:!!ext,elapsedMs:Math.round(elapsed),
              riders:match.ps.length,liveFrames:live,steps,resolutions,memory,events:counts,worstFrames:worst,ticksPerFrame,firstStep,
              rafMs:stats(raf),rafOver25ms:raf.filter(x=>x>25).length,
              fps:Number((1000*frame.length/elapsed).toFixed(1)),over33ms:frame.filter(x=>x>33.34).length,
              frameMs:stats(frame),simulationMs:stats(simulation),submissionMs:stats(submission),
              gpuMs:stats(samples),drawCalls:stats(calls),triangles:stats(triangles)});
          };
        });
      },{seconds,map,football,balance,maneuvers});
      assert.deepEqual(errors,[]);
      assert.ok(result.liveFrames>0);
      report.results.push({loadMs,...result});
      writeFileSync(OUT||'qa/performance.json',JSON.stringify(report,null,2)+'\n');
      console.log(map,result.gpuName,result.fps,'fps',result.frameMs.p95,'ms p95');
    } finally {await page.close();}
  }
} finally {await browser.close();}
