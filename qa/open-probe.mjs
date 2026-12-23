import {Match,DT,idle} from '../src/sim.js';
import {prepareBall} from '../src/ball-physics.js';
import {prepareReef} from '../src/navigation.js';
await Promise.all([prepareBall(),prepareReef(true)]);
const N=Number(process.env.N||8);
const input=(m,t,type)=>{
 const p=m.ps[0],b=m.b;
 if(type==='idle')return idle;
 if(type==='straight')return {...idle,z:-1,boost:true};
 const x=b.x+b.vx*.12-p.x,z=b.z+b.vz*.12-p.z+1,d=Math.hypot(x,z)||1;
 return {x:x/d,z:z/d,boost:d>2&&z<1,jump:b.y>2.65&&d<5.4,item:t%35===0};
};
for(const mode of ['premier','football','reef'])for(const type of ['chase','idle','straight'])for(const level of [0,1,2]){
 let total=[0,0],over=0,timed=0,local=0,fans=0,ko=0,loot=0,use=0,stuck=0,games=[];
 for(let i=0;i<N;i++){
   const m=new Match({map:['lagoon','coast','storm'][i%3],mode:1,premier:mode==='premier',reef:mode==='reef',level,seed:i*783+145,emit:(name,id)=>{
     if(name==='fan')fans++;
     if(name==='knockout')ko++;
     if(name==='loot')loot++;
     if(name==='use')use++;
   }});
   let t=0,last=0;
   while(m.phase!=='over'&&t++<120*180){
     m.step(DT,input(m,t,type));
     const b=m.b;
     if(!Number.isFinite(b.x+b.z+b.y+b.vx+b.vy+b.vz))throw new Error('Divergencia');
     if(m.phase==='live'&&Math.hypot(b.vx,b.vy,b.vz)<.12){if(++last===600)stuck++;}else last=0;
   }
   games.push(m.score.join('-'));over+=+m.overtime;
   timed+=+(m.phase!=='over');total[0]+=m.score[0];total[1]+=m.score[1];
   m.dispose();
 }
 console.log(mode,type,level,{total,over,timed,stuck,ko,fans,loot,use},games.join(' '));
}
