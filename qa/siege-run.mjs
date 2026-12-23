import {prepareDemolition,createDemolition} from '../src/demolition.js';
import {Match,DT} from '../src/sim.js';
await prepareDemolition();
for(const map of ['lagoon','coast','storm']){
for(const type of ['hold','turbo','aim','air']){
 let hits=0,reloads=0,stages=[],slow=0;
 const d=createDemolition((n,id,o)=>{
   if(n==='armor')hits++;
   if(n==='reload')reloads++;
   if(n==='ramSlow')slow++;
   if(n==='clear')stages.push(d.time.toFixed(1));
 },true);
 const m=new Match({mode:3,map,demolition:d});m.serveBall();
 for(let i=0;i<120*180&&m.phase!=='over';i++){
    const p=m.ps[0],goal=d.target,dx=goal?goal.x-p.x:0,dz=goal?goal.z-p.z:0,k=Math.max(.01,Math.hypot(dx,dz));
    const input=type==='hold'?{x:0,z:-1,boost:true}:{x:dx/k,z:dz/k,boost:!!goal&&(type==='turbo'||p.tank>35||k<15),jump:type==='air'&&k<13&&goal?.hp>0};
    m.step(DT,input);
 }
 console.log(map,type,d.stage,d.goal,d.cleared,d.charges,hits,reloads,d.score,slow,stages);
 m.dispose();
}}
