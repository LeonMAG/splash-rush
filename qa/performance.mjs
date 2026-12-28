// Build with node build.mjs --dev. Runs in Chrome with its normal GPU selection.
// node qa/performance.mjs --smoke          6 seconds per map after the countdown
// node qa/performance.mjs --adaptive       opt into the experimental resolution profile
// node qa/performance.mjs                  20 minutes per map, four fresh pages
// MAP=storm WIDTH=1280 HEIGHT=720 SECONDS=30 OUT=qa/storm.json node qa/performance.mjs
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {arch,platform,release,cpus,totalmem} from 'node:os';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const {MAP,WIDTH,HEIGHT,SECONDS,OUT}=process.env;
const adaptive=process.argv.includes('--adaptive');
const trial=process.argv.includes('--rider');
const wake=process.argv.includes('--wake');
const target=pathToFileURL('dist/lab'+(trial?'-SR17':'')+(wake?'-Wake':'')+'.html');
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
    webgl:gpu.featureStatus.webgl,trial,wake,adaptive,viewport,secondsPerMap:seconds,mode:'Premier',results:[]};
  for(const map of MAP?[MAP]:maps){
    const page=await browser.newPage({viewport,deviceScaleFactor:1,reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      let seed=8148;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    try {
      await page.goto(target.href);
      const loadMs=await page.evaluate(async()=>{await document.fonts.ready;return Math.round(performance.now());});
      for(const id of ['mapChoice','map-'+map,'sport-5'])await page.click('#'+id);
      await page.evaluate(()=>{
        document.querySelector('#play').addEventListener('click',()=>window.clicked=performance.now(),{capture:true});
      });
      await page.click('#play');
      await page.waitForFunction(()=>window.lab?.state==='playing');
      const result=await page.evaluate(({seconds,map})=>{
        const {match,view}=window.lab;
        const playReadyMs=Math.round(performance.now()-window.clicked);
        if(!match.premier||match.ps.length!==4||!match.waves||match.map!==map)throw Error('Incorrect scenario');
        // Keep Premier active past two minutes without skipping scores, kickoffs or replays.
        match.remaining=Math.max(120,seconds+60);
        const {renderer}=view,gl=renderer.getContext();
        const debug=gl.getExtension('WEBGL_debug_renderer_info');
        const gpuName=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'Unknown';
        const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const queue=[],frame=[],simulation=[],submission=[],samples=[],calls=[],triangles=[],memory=[],resolutions={};
        const step=match.step,draw=view.draw;
        let physics=0,start=0,last=0,live=0,steps=0,nextMemory=0;
        // Steer P1 at the moving ball, pulsing jump, items and boost.
        match.step=function(dt,input,other){
          const x=this.b.x-this.ps[0].x,z=this.b.z-this.ps[0].z,d=Math.hypot(x,z)||1;
          const control={x:x/d,z:z/d,boost:this.time%4<2,jump:this.time%3<.1,item:this.time%2<.1};
          const before=performance.now();
          step.call(this,dt,control,other);
          physics+=performance.now()-before;
          if(last)steps++;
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
              if(match.phase==='live'){start=last=now;snapshot(0);}
              return;
            }
            frame.push(now-last);last=now;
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
            view.draw=draw;match.step=step;clearTimeout(timeout);
            for(const q of queue)gl.deleteQuery(q);
            resolve({map,playReadyMs,gpuName,timerQuery:!!ext,elapsedMs:Math.round(elapsed),
              riders:match.ps.length,liveFrames:live,steps,resolutions,memory,
              fps:Number((1000*frame.length/elapsed).toFixed(1)),over33ms:frame.filter(x=>x>33.34).length,
              frameMs:stats(frame),simulationMs:stats(simulation),submissionMs:stats(submission),
              gpuMs:stats(samples),drawCalls:stats(calls),triangles:stats(triangles)});
          };
        });
      },{seconds,map});
      assert.deepEqual(errors,[]);
      assert.ok(result.liveFrames>0);
      report.results.push({loadMs,...result});
      writeFileSync(OUT||'qa/performance.json',JSON.stringify(report,null,2)+'\n');
      console.log(map,result.gpuName,result.fps,'fps',result.frameMs.p95,'ms p95');
    } finally {await page.close();}
  }
} finally {await browser.close();}
