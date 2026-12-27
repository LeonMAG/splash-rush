import {prepareBall} from './ball-physics.js';
import {createSiege} from './siege.js';

let instance,J;
export function prepareDemolition(){
  return instance??=prepareBall().then(api=>{J=api;}).catch(err=>{instance=null;throw err;});
}

// Three contact layers. Only the dynamic bricks interact with the kinematic
// hull. The pilot can skim across the little rafts that support the towers.
function physics(){
  const cfg=new J.JoltSettings();
  cfg.mMaxBodies=512;cfg.mMaxBodyPairs=4096;cfg.mMaxContactConstraints=3072;cfg.mMaxWorkerThreads=0;
  const pairs=new J.ObjectLayerPairFilterTable(3);
  pairs.EnableCollision(0,1);pairs.EnableCollision(1,1);pairs.EnableCollision(1,2);
  const broad=new J.BroadPhaseLayerInterfaceTable(3,2);
  for(let i=0;i<3;i++){
    const layer=new J.BroadPhaseLayer(i?1:0);
    broad.MapObjectToBroadPhaseLayer(i,layer);J.destroy(layer);
  }
  cfg.mObjectLayerPairFilter=pairs;cfg.mBroadPhaseLayerInterface=broad;
  cfg.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(broad,2,pairs,3);
  const engine=new J.JoltInterface(cfg);J.destroy(cfg);
  const world=engine.GetPhysicsSystem(),api=world.GetBodyInterface();
  const v=new J.Vec3(),pos=new J.RVec3(),rot=new J.Quat(0,0,0,1);
  v.Set(0,-16,0);world.SetGravity(v);
  function box(x,y,z,w,h,d,angle,layer){
    pos.Set(x,y,z);rot.Set(0,Math.sin(.5*angle),0,Math.cos(.5*angle));
    v.Set(w/2,h/2,d/2);
    const shape=layer===2?new J.SphereShape(w/2):new J.BoxShape(v,.025);
    const motion=layer===0?J.EMotionType_Static:layer===1?J.EMotionType_Dynamic:J.EMotionType_Kinematic;
    const def=new J.BodyCreationSettings(shape,pos,rot,motion,layer);
    def.mFriction=.52;def.mRestitution=layer===2?.32:.08;
    def.mLinearDamping=.16;def.mAngularDamping=.25;
    const body=api.CreateBody(def);J.destroy(def);
    api.AddBody(body.GetID(),layer===2?J.EActivation_Activate:J.EActivation_DontActivate);
    return body;
  }
  function remove(body){
    if(!body)return;
    const id=body.GetID();api.RemoveBody(id);api.DestroyBody(id);
  }
  return {box,remove,engine,api,pos,rot,v,dispose(){
    J.destroy(pos);J.destroy(rot);J.destroy(v);J.destroy(engine);
  }};
}

export function createDemolition(emit=()=>{},open=false){
  if(!J)throw new Error('Initialize Jolt first.');
  if(open)return createSiege(physics(),emit);
  const world=physics(),{box,remove,engine,api,pos,rot,v}=world;
  const hull=box(0,.84,14,2.52,0,0,0,2);
  const blocks=[],platforms=[],supports=[];
  let cooldown=0,chain=0,next=0,disposed=false,sinceHit=0,lastFX=0;
  const state={score:0,combo:1,stage:1,cleared:0,goal:0,blocks,platforms,time:18,limit:18,between:false,target:null,step,dispose};
  const H=.86;
  function platform(x,z,w,d){
    platforms.push({x,z,w,d});
    supports.push(box(x,-.29,z,w,.58,d,0,0));
  }
  function brick(x,z,row,w,d,a,kind){
    const y=H*(row+.5),body=box(x,y,z,w,H,d,a,1);
    blocks.push({x,y,z,ox:x,oy:y,oz:z,qx:0,qy:Math.sin(a/2),qz:0,qw:Math.cos(a/2),w,h:H,d,kind,
      active:true,down:false,body,age:0});
  }
  // Alternate a half brick between layers. The upper course bridges the
  // joints below it, so taking out the foot can send a whole side tumbling.
  function turret(x,z,rows,n=8){
    const r=n===8?1.98:2.43,d=1.04,w=(r-d/2)*2*Math.tan(Math.PI/n)-.034;
    platform(x,z,2*r+1.6,2*r+1.6);
    for(let row=0;row<rows;row++){
      for(let j=0;j<n;j++){
        if(row===rows-1&&j%2)continue;
        const a=(j+.5*(row%2))*Math.PI*2/n;
        const kind=row===rows-1?3:row%4===1?2:row%4===2?1:0;
        brick(x+r*Math.sin(a),z+r*Math.cos(a),row,w,d,a,kind);
      }
    }
  }
  function wall(x,z,cols,rows,sideways=false){
    const span=1.73;
    platform(x,z,sideways?2.36:span*cols+.5,sideways?span*cols+.5:2.36);
    for(let row=0;row<rows;row++)for(let j=0;j<cols-(row%2);j++){
      const offset=(j-.5*(cols-1-row%2))*span;
      brick(x+(sideways?0:offset),z+(sideways?offset:0),row,span-.025,1.18,sideways?Math.PI/2:0,
        row===rows-1&&j%2===0?3:row===1?2:(j+row)%2);
    }
  }
  function empty(){
    for(const b of blocks)if(b.active)remove(b.body);
    for(const s of supports)remove(s);
    blocks.length=platforms.length=supports.length=0;
  }
  function load(p){
    empty();state.cleared=0;state.combo=1;sinceHit=0;chain=0;cooldown=0;
    const level=state.stage,sign=p.z>=0?-1:1;
    // The following wave always appears on the unoccupied half of the pool.
    if(level===1){
      turret(0,-1.5,8,10);
    }else if(level%4===2){
      turret(-6.3,sign*8,6);turret(6.3,sign*8,6);
      wall(0,sign*8,4,4);
    }else if(level%4===3){
      wall(0,sign*4,11,5);turret(0,sign*14,8,10);
    }else if(level%4===0){
      turret(-8,sign*5,6);turret(8,sign*5,6);turret(0,sign*13,8);
    }else{
      turret(0,sign*8,10,10);wall(-7,sign*8,6,5,true);wall(7,sign*8,6,5,true);
    }
    state.between=false;
    state.time=state.limit=Math.max(3.5,Math.round(180*Math.pow(.88,level-1))/10);
    state.goal=Math.ceil(blocks.length*(level===1?.44:Math.min(.94,.49+level*.048)));
    if(level>1)emit('stage',level,{limit:state.limit,goal:state.goal});
    chooseTarget(p);
  }
  function chooseTarget(p){
    let best=Infinity,focus=null;
    for(const b of blocks){
      if(b.down||!b.active)continue;
      const d=(b.x-p.x)**2+(b.z-p.z)**2+b.y*b.y*.55;
      if(d<best){best=d;focus=b;}
    }
    state.target=focus;
  }
  function score(b,p){
    b.down=true;state.cleared++;
    chain=sinceHit>0?chain+1:1;sinceHit=1.6;
    state.combo=Math.min(5,1+Math.floor((chain-1)/7));
    const gold=b.kind===3,points=(gold?75:20)*state.combo;
    state.score+=points;
    if(gold){p.tank=Math.min(100,p.tank+9);p.empty=false;}
    if(lastFX<=0||gold){
      emit('break',state.combo,{x:b.x,y:b.y,z:b.z,points,gold,count:state.cleared});lastFX=.041;
    }
  }
  function step(dt,p){
    if(disposed||state.time<=0)return;
    if(!next){
      const before=Math.ceil(state.time);
      state.time=Math.max(0,state.time-dt);
      if(state.time<.00001){state.time=0;return;}
      if(before<=4&&Math.ceil(state.time)<before)emit('count');
    }
    sinceHit-=dt;if(sinceHit<=0)state.combo=1;cooldown-=dt;lastFX-=dt;
    pos.Set(p.x,.84+p.y,p.z);rot.Set(0,0,0,1);
    api.MoveKinematic(hull.GetID(),pos,rot,dt);
    const speed=Math.hypot(p.vx,p.vz);
    // The turbo's pressure wave kicks neighbouring blocks just before contact.
    if(p.boost&&speed>9&&cooldown<=0&&!next){
      const x=p.x+p.vx/speed,z=p.z+p.vz/speed,y=p.y+.82;
      const touch=blocks.some(b=>b.active&&!b.down&&(b.x-x)**2+(b.z-z)**2+(b.y-y)**2<2.1**2);
      if(touch){
        cooldown=Math.min(.52,.24+.025*(state.stage-1));
        const radius=Math.max(2.65,4.05-.15*(state.stage-1));
        for(const b of blocks){
          if(!b.active)continue;
          const dx=b.x-x,dz=b.z-z,dy=b.y-y,dist=Math.hypot(dx,dz,dy);
          if(dist>=radius)continue;
          const f=1-dist/radius;
          v.Set((p.vx*.6+dx*4.5)*f,(7.3+Math.max(0,dy)*2.1)*f,(p.vz*.6+dz*4.5)*f);
          api.SetLinearVelocity(b.body.GetID(),v);
        }
        emit('smashHull',0,p);
      }
    }
    engine.Step(dt,1);
    for(const b of blocks){
      if(!b.active)continue;
      const u=b.body.GetPosition(),q=b.body.GetRotation();
      b.x=u.GetX();b.y=u.GetY();b.z=u.GetZ();
      b.qx=q.GetX();b.qy=q.GetY();b.qz=q.GetZ();b.qw=q.GetW();
      if(!b.down&&((b.oy-b.y)>.48||Math.abs(b.x-b.ox)+Math.abs(b.z-b.oz)>.94||b.qx*b.qx+b.qz*b.qz>.18))score(b,p);
      if(b.down)b.age+=dt;
      if(b.y< -1.72||b.age>2.65){
        remove(b.body);b.body=null;b.active=false;
      }
    }
    if(!next&&state.cleared>=state.goal){
      next=1.46;state.between=true;state.target=null;
      const points=500+100*state.stage;state.score+=points;
      emit('clear',state.stage,{x:p.x,y:p.y,z:p.z,points});
    }
    if(next){
      next-=dt;
      if(next<=0){next=0;state.stage++;p.tank=Math.min(100,p.tank+Math.max(20,105-9*state.stage));p.empty=false;load(p);}
    }else chooseTarget(p);
  }
  function dispose(){
    if(disposed)return;disposed=true;empty();remove(hull);world.dispose();
  }
  load({x:0,z:14});return state;
}
