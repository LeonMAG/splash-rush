import {init, NavMeshQuery} from '@recast-navigation/core';
import {generateSoloNavMesh} from '@recast-navigation/generators';
import {ShapeUtils,Vector2} from 'three';

// Same centres and dimensions for the renderer, rigid contacts and the navigation mesh.
export const REEFS=[-1,1].flatMap(a=>[-1,1].map(b=>({x:a*6.1,z:b*6.5,r:1.95,h:1.27})));
const pilotRadius=1.14, ballRadius=1.18;
const limit=(v,d)=>Math.min(d,Math.max(-d,v));
let ready,query;

async function buildPool(){
  // The default Recast JS WASM package contains its binary, so file:// works offline.
  await init();
  const pool=[[-14,-22],[-14,22],[14,22],[14,-22]].map(([x,z])=>new Vector2(x,z));
  // A little extra room here compensates for steering inertia around the inflatables.
  const holes=REEFS.map(o=>Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12,r=o.r+.35;
    return new Vector2(o.x+r*Math.cos(a),o.z+r*Math.sin(a));
  }));
  const triangles=ShapeUtils.triangulateShape(pool,holes).flat().reverse(); // normals +Y
  const vertices=[...pool,...holes.flat()].flatMap(p=>[p.x,0,p.y]);
  const result=generateSoloNavMesh(vertices,triangles,{
    cs:.15,ch:.15,walkableHeight:4,walkableClimb:1,walkableRadius:8,
    maxSimplificationError:1,maxEdgeLen:34
  });
  if(!result.success)throw new Error('No se pudo trazar la piscina: '+result.error);
  query=new NavMeshQuery(result.navMesh);
}

// The pool is static. All matches reuse one navigation mesh and query.
export function prepareReef(){
  return ready??=buildPool().catch(error=>{ready=null;throw error;});
}

function clearLine(p,x,z){
  const dx=x-p.x,dz=z-p.z,len2=dx*dx+dz*dz||1;
  for(const o of REEFS){
    const t=Math.min(1,((o.x-p.x)*dx+(o.z-p.z)*dz)/len2);
    if(t>0&&Math.hypot(p.x+dx*t-o.x,p.z+dz*t-o.z)<o.r+pilotRadius+.17)return false;
  }
  return true;
}

export function steerReef(p,x,z,ball,level=0){
  if(ball&&level>0){
    // Coral attacks towards +Z. Approach the far side of the projected ball
    // instead of driving it towards our own goal when returning from attack.
    const lead=level===2?.27:.20;
    const bx=ball.x+ball.vx*lead,bz=ball.z+ball.vz*lead;
    const back=p.z-bz;
    if(back>-.5&&bz>-19){
      const side=Math.abs(bx)>8.4?-Math.sign(bx):(p.x>bx?1:-1);
      x=bx+side*3.4;
      z=bz+(back>1&&Math.abs(p.x-bx)<=2.85?.4:-3.1);
    }else if(back<-.5&&back> -5.3){
      x=bx+limit(bx*.17,1.3);z=bz;
    }
  }
  x=limit(x,12.58);z=limit(z,20.46);
  // A predicted ball position can be inside an obstacle even though the ball isn't.
  for(const o of REEFS){
    const dx=x-o.x,dz=z-o.z,r=o.r+pilotRadius+.25;
    if(dx*dx+dz*dz<r*r){
      const a=dx||dz?Math.atan2(dz,dx):Math.atan2(p.z-o.z,p.x-o.x);
      x=o.x+r*Math.cos(a);z=o.z+r*Math.sin(a);
    }
  }
  if(clearLine(p,x,z))return {x,z,detour:false};
  if(!query)throw new Error('Inicializa el arrecife antes de iniciar la partida.');
  const {success,path}=query.computePath({x:p.x,y:0,z:p.z},{x,y:0,z},{
    halfExtents:{x:4,y:2,z:4},maxPathPolys:96,maxStraightPathPoints:32
  });
  if(!success||path.length<2)return {x,z,detour:true};
  // Skip redundant corners and look ahead through tightly spaced rim vertices.
  // This keeps the AI from braking to a stop on every small turn.
  let i=path.length-1;
  while(i>1&&!clearLine(p,path[i].x,path[i].z))i--;
  let aim=path[i],dist=Math.hypot(aim.x-p.x,aim.z-p.z);
  while(dist<2.7&&i+1<path.length){
    const next=path[++i],len=Math.hypot(next.x-aim.x,next.z-aim.z);
    const t=Math.min(1,(2.7-dist)/(len||1));
    aim={x:aim.x+(next.x-aim.x)*t,z:aim.z+(next.z-aim.z)*t};
    dist+=len;
  }
  return {x:aim.x,z:aim.z,detour:true};
}

export function collideReef(body,isBall,emit){
  const radius=isBall?ballRadius:pilotRadius;
  const foot=body.y-(isBall?radius:0);
  for(const o of REEFS){
    if(foot>=o.h)continue;
    const dx=body.x-o.x,dz=body.z-o.z,d=Math.hypot(dx,dz),reach=o.r+radius;
    if(d>=reach)continue;
    const nx=d?dx/d:0,nz=d?dz/d:1;
    // A landing on top should spring the rider forward rather than teleport them
    // sideways to the rim. Lobbed balls can jump the obstacle or ricochet off it.
    if(foot>o.h-.18&&body.vy<0&&d<o.r+.32){
      body.y=o.h+(isBall?radius:0);
      body.vy=Math.max(4,-body.vy*.68);
      body.vx+=nx*2.7;body.vz+=nz*2.7;
      emit('bumper',isBall?-1:body.id,body);
      return true;
    }
    const normal=body.vx*nx+body.vz*nz;
    body.x=o.x+reach*nx;body.z=o.z+reach*nz;
    if(normal<0){
      const impulse=-normal*(isBall?1.98:1.52);
      body.vx+=impulse*nx;body.vz+=impulse*nz;
      if(normal< -3){
        if(isBall){
          body.vy=Math.max(body.vy,Math.min(5,-normal*.25));
          body.hot=Math.max(body.hot||0,.38);
        }
        emit('bumper',isBall?-1:body.id,body);
      }
    }
    return true;
  }
  return false;
}
