import {Match,DT,idle} from '../src/sim.js';
import fs from 'node:fs';
const candidates=[];
for(let seed=1;seed<65;seed++){
  for(let trial=0;trial<16;trial++){
    let rnd=seed*100+trial,events=[],i=0;
    const random=()=>((rnd=Math.imul(rnd,1664525)+1013904223>>>0)/4294967296);
    const m=new Match({mode:1,premier:true,waves:true,seed,emit:(name,id,p)=>{events.push([i,name,id,Math.round(p?.z||0)]);}});
    for(let n=0;n<348;n++)m.step(DT,idle);
    const commands=[];
    let input=idle,dodge=-10;
    for(i=0;i<270&&m.phase==='live';i++){
      const p=m.ps[0],b=m.b;
      if(i%3===0){
        const dx=b.x+b.vx*.085-p.x-p.vx*.055,dz=b.z+b.vz*.09-p.z-p.vz*.045+1.25,d=Math.hypot(dx,dz);
        const dir=u=>Math.abs(u)>Math.max(.25,d*.36)?Math.sign(u):0;
        input={x:dir(dx),z:dir(dz),boost:d>3||random()<.63,jump:false};
        if(trial%2===0&&i===12||d<5&&i>36&&p.y===0&&random()<.5){input.jump=true;dodge=i+9+3*Math.floor(random()*2);}
        if(i===dodge)input.jump=true;
      }
      commands.push(Object.entries(input).flatMap(([k,v])=>v?[k==='x'?v<0?'KeyA':'KeyD':k==='z'?v<0?'KeyW':'KeyS':k==='boost'?'ShiftLeft':'Space']:[]));
      for(let j=0;j<4;j++)m.step(DT,input);
    }
    if(!m.score[0]||i<118)continue;
    const speed=Math.hypot(m.b.vx,m.b.vy,m.b.vz)*3.6;
    const points=events.some(e=>e[1]==='dodge'&&!e[2])*50+events.some(e=>e[1]==='clash')*20+events.filter(e=>e[1]==='smash'&&!e[2]).length*10+speed*.33-Math.abs(i-180)*.47+Number(m.b.last===0)*44;
    candidates.push({seed,trial,i,points,speed,commands,events});
  }
}
candidates.sort((a,b)=>b.points-a.points);
console.log(candidates.length);
for(const {commands,...etc} of candidates.slice(0,2))console.log(etc);
fs.writeFileSync('qa/take3.json',JSON.stringify(candidates[0]));
