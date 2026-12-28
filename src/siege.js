// Assault mode. A shield keeps a fort rigid until its last layer breaks.
// Once breached, each piece enters Jolt with a portion of the hull's impulse.
// Points belong to deliberate hits, not to the random path of the debris.
const {hypot,min,max,sin,cos,PI}=Math;
const H=.94;
export function createSiege(world,emit){
  const {box,remove,engine,v,api}=world;
  const blocks=[],platforms=[],forts=[],cells=[],pings=[],supports=[];
  let disposed=false,next=0,streak=0,alert=0,impact=0;
  const state={open:true,score:0,combo:1,stage:1,cleared:0,goal:0,blocks,platforms,forts,cells,pings,
    time:22,limit:22,charges:2,maxCharges:3,lastGain:0,between:false,target:null,step,dispose};

  function empty(){
    for(const b of blocks)if(b.body)remove(b.body);
    for(const base of supports)remove(base);
    blocks.length=platforms.length=forts.length=cells.length=supports.length=pings.length=0;
  }

  function fort(x,z,hp,rows,index){
    const n=index%2?10:12, radius=n===10?2.77:3.13;
    const d=1.3,span=radius*2+d+1.14,w=2*(radius-d/2)*Math.tan(PI/n)-.04;
    const f={x,z,hp,maxHp:hp,rows,hit:0,age:0,radius:radius+d/2,stand:platforms.length,
      top:rows*H,first:blocks.length,last:0,armed:true};
    forts.push(f);platforms.push({x,z,w:span,d:span,fort:f});
    supports.push(box(x,-.3,z,span,.6,span,0,0));
    for(let i=0;i<rows;i++){
      const crenel=i===rows-1;
      for(let j=0;j<n;j++){
        if(crenel&&j%2)continue;
        const a=(j+.5*(i%2))*2*PI/n;
        const kind=crenel?3:i===0||i===rows-3?4:i===1?5:i%3===0?2:(index+state.stage)%2;
        const ox=x+radius*sin(a),oz=z+radius*cos(a),oy=(i+.5)*H;
        blocks.push({x:ox,y:oy,z:oz,ox,oy,oz,a,w,h:H,d,kind,stand:f.stand,
          qx:0,qy:sin(a/2),qz:0,qw:cos(a/2),active:true,down:false,body:null,age:0});
      }
    }
    f.last=blocks.length;
  }

  function load(p){
    empty();next=streak=alert=impact=0;
    state.combo=1;state.cleared=0;state.charges=2;state.between=false;
    const s=state.stage,sign=p.z<0?-1:1;
    const layout=s===1?[[0,14],[-20,-15],[20,-15]]:
      s===2?[[-18,19],[18,19],[-18,-20],[18,-20]]:
      s%2?[[0,0],[-21,26],[21,26],[-21,-26],[21,-26]]:
      [[0,31],[-21,11],[21,11],[-16,-24],[16,-24]];
    for(let i=0;i<layout.length;i++){
      let [x,z]=layout[i];z*=sign;
      // Do not spawn a new shield on the pilot at the end of a wave.
      if(hypot(p.x-x,p.z-z)<9){
        const dz=p.z<z?14:-14;
        z=Math.abs(z+dz)<=43?z+dz:z-dz;
      }
      const hp=s===1?1:s===2?i===3?2:1:s<5?1+(i+s)%2:s<7?2:2+Number(i<min(5,s-6));
      fort(x,z,hp,i?6+(i+s)%2:8,i);
    }
    // Place enough batteries to support several routes. Picking one up early
    // wastes any charge above the cap. A missed impact consumes nothing.
    const sockets=s===1?[[-10,0],[10,0],[0,-32]]:
      s%2?[[-12,10],[12,10],[-12,-11],[12,-11],[0,-38]]:
      [[0,0],[-10,26],[10,26],[-12,-7],[12,-7]];
    for(const [x,z] of sockets){
      if(forts.some(f=>hypot(f.x-x,f.z-z*sign)<7))continue;
      cells.push({x,z:z*sign,wait:0});
    }
    state.time=state.limit=max(8.5,Math.round(220*.91**(s-1))/10);
    state.goal=forts.length;
    target(p);
    if(s>1)emit('stage',s,{limit:state.limit,goal:state.goal});
  }

  function target(p){
    let best=Infinity,focus=null;
    for(const f of state.charges?forts:cells){
      if(f.hp===0)continue;
      const cost=hypot(f.x-p.x,f.z-p.z)+(f.wait||0)*22;
      if(cost<best){best=cost;focus=f;}
    }
    state.target=focus;
  }

  function collapse(f,p){
    const x=p.x+p.vx*.052,z=p.z+p.vz*.052;
    for(let i=f.first;i<f.last;i++){
      const b=blocks[i];b.down=true;
      b.body=box(b.x,b.y,b.z,b.w,b.h,b.d,b.a,1);
      const dx=b.x-x,dz=b.z-z,dy=b.y-p.y;
      const dist=hypot(dx,dz,dy),weight=max(0,1-dist/7.8);
      // The first courses take most of the force. The upper stones are
      // undermined by the fast ones, and topple under their own weight.
      const radial=(11.9+2.7*sin(i*13.53)+4.8*weight)*(1-.03*b.oy);
      const side=sin(b.a)*p.vz-cos(b.a)*p.vx;
      const split=(Math.abs(side)<1?i%2?.24:-.24:Math.sign(side)*.20);
      v.Set(radial*sin(b.a)+p.vz*split+(p.vx*.48+dx*.88)*weight,
        2.25+(6.6+dy*.82)*weight+3.1*cos(i*4.3),
        radial*cos(b.a)-p.vx*split+(p.vz*.48+dz*.88)*weight);
      api.SetLinearVelocity(b.body.GetID(),v);
      v.Set(3.47*sin(i*2.7),3.8*cos(i*7),4.4*sin(i*19.7));
      api.SetAngularVelocity(b.body.GetID(),v);
    }
  }

  function hit(f,p){
    const aerial=p.y>.72,damage=min(f.hp,aerial?2:1);
    f.hp=max(0,f.hp-damage);f.hit=1;f.armed=false;
    state.charges--;impact=.23;
    state.combo=streak>0?min(5,state.combo+1):1;streak=4.5;
    const points=((f.hp?100:300)+(aerial?100:0))*state.combo;
    state.lastGain=points;state.score+=points;
    const pos={x:p.x,y:p.y+1,z:p.z,points,gold:aerial,fort:true,aerial,damage};
    pings.push({...pos,age:0});
    emit('smashHull',0,p);emit('armor',f.hp,pos);
    if(f.hp===0){
      state.cleared++;collapse(f,p);
      emit('break',state.combo,pos);
    }
  }

  function drive(p){
    for(const cell of cells){
      if(cell.wait>0||p.y>2.65||state.charges===state.maxCharges||hypot(cell.x-p.x,cell.z-p.z)>2.58)continue;
      const count=min(2,state.maxCharges-state.charges);
      state.charges+=count;
      p.tank=100;p.empty=false;cell.wait=7.5;
      emit('reload',0,{x:cell.x,y:1,z:cell.z,count});
    }
    for(const f of forts){
      if(!f.hp)continue;
      let dx=p.x-f.x,dz=p.z-f.z;
      const dist=hypot(dx,dz),reach=f.radius+1.38;
      if(dist>reach+1.25)f.armed=true;
      if(dist>=reach)continue;
      if(dist<1e-6){dx=0;dz=1;}else{dx/=dist;dz/=dist;}
      const approach=-p.vx*dx-p.vz*dz;
      const fast=p.boost&&hypot(p.vx,p.vz)>=13.5&&approach>8;
      if(fast&&state.charges&&f.armed&&impact<=0){
        hit(f,p);
        if(!f.hp)continue;
      }else if(alert<=0&&approach>4&&impact<=0){
        alert=1.1;
        emit(state.charges?'ramSlow':'dry',0,p);
      }
      // A shield reflects the normal component, leaving tangential drift
      // so a glancing blow can carry the rider towards another objective.
      p.x=f.x+dx*reach;p.z=f.z+dz*reach;
      if(approach>0){
        const recoil=approach*(fast?1.88:1.55);
        p.vx+=recoil*dx;p.vz+=recoil*dz;
        if(approach>6)p.impact=min(1,approach/17);
      }
    }
  }

  function debris(dt){
    if(!state.cleared)return;
    engine.Step(dt,1);
    for(const b of blocks){
      if(!b.body)continue;
      b.age+=dt;
      const u=b.body.GetPosition(),q=b.body.GetRotation();
      b.x=u.GetX();b.y=u.GetY();b.z=u.GetZ();
      b.qx=q.GetX();b.qy=q.GetY();b.qz=q.GetZ();b.qw=q.GetW();
      if(b.y< -2.25||b.age>2.7){
        remove(b.body);b.body=null;b.active=false;
      }
    }
  }

  function step(dt,p){
    if(disposed||state.time<=0)return;
    if(!next){
      const seconds=Math.ceil(state.time);
      state.time=max(0,state.time-dt);
      if(state.time<.00001){state.time=0;return;}
      if(seconds<=4&&Math.ceil(state.time)<seconds)emit('count');
    }
    impact-=dt;alert-=dt;streak-=dt;
    if(streak<=0)state.combo=1;
    for(const f of forts){f.hit=max(0,f.hit-dt*3);if(!f.hp)f.age+=dt;}
    for(const c of cells)c.wait=max(0,c.wait-dt);
    for(let i=pings.length-1;i>=0;i--)if((pings[i].age+=dt)>1.16)pings.splice(i,1);
    if(!next&&!(p.out>0))drive(p);
    debris(dt);
    if(!next&&state.cleared>=state.goal){
      next=1.5;state.between=true;state.target=null;
      const points=500+100*state.stage+100*state.charges;
      state.score+=points;state.lastGain=points;
      emit('clear',state.stage,{x:p.x,y:p.y,z:p.z,points});
    }
    if(next){
      next-=dt;
      if(next<=0){state.stage++;p.tank=100;p.empty=false;load(p);}
    }else target(p);
  }
  function dispose(){
    if(disposed)return;disposed=true;empty();world.dispose();
  }
  load({x:0,z:36});return state;
}
