import JoltFactory from 'jolt-physics/wasm-compat';

// The WebAssembly module is shared with Demolition. Each match owns its
// small physics world; recreating a world never recompiles the module.
let loading,J;
export function prepareBall(){
  return loading??=JoltFactory().then(api=>J=api).catch(error=>{loading=null;throw error;});
}

// A single dynamic sphere with continuous collision detection. The surface
// is the local zero of the swell. Goal frames and buoys are solid bodies,
// while the side jets are force fields, so no wall boxes surround the pool.
export function createBallPhysics(field,reefs=[]){
  if(!J)throw new Error('Prepara Jolt antes de iniciar el fútbol en aguas abiertas.');
  const cfg=new J.JoltSettings();
  cfg.mMaxBodies=64;cfg.mMaxBodyPairs=128;cfg.mMaxContactConstraints=64;cfg.mMaxWorkerThreads=0;
  const pairs=new J.ObjectLayerPairFilterTable(2);
  pairs.EnableCollision(0,1);
  const broad=new J.BroadPhaseLayerInterfaceTable(2,2);
  for(let i=0;i<2;i++){
    const layer=new J.BroadPhaseLayer(i);
    broad.MapObjectToBroadPhaseLayer(i,layer);J.destroy(layer);
  }
  cfg.mObjectLayerPairFilter=pairs;cfg.mBroadPhaseLayerInterface=broad;
  cfg.mObjectVsBroadPhaseLayerFilter=new J.ObjectVsBroadPhaseLayerFilterTable(broad,2,pairs,2);
  const engine=new J.JoltInterface(cfg);J.destroy(cfg);
  const world=engine.GetPhysicsSystem(),api=world.GetBodyInterface();
  const v=new J.Vec3(),pos=new J.RVec3(),rot=new J.Quat(0,0,0,1);
  const all=[];
  v.Set(0,-17.6,0);world.SetGravity(v);
  function add(shape,x,y,z,bounce,across=false,dynamic=false){
    pos.Set(x,y,z);
    if(across)rot.Set(0,0,Math.SQRT1_2,Math.SQRT1_2);
    else rot.Set(0,0,0,1);
    const def=new J.BodyCreationSettings(shape,pos,rot,dynamic?J.EMotionType_Dynamic:J.EMotionType_Static,dynamic?1:0);
    // Hydrodynamic drag and spin act in the game layer, without dry friction.
    def.mFriction=0;def.mRestitution=bounce;
    if(dynamic){
      def.mLinearDamping=0;def.mAngularDamping=0;def.mAllowSleeping=false;
      def.mMotionQuality=J.EMotionQuality_LinearCast;
    }
    const body=api.CreateBody(def);J.destroy(def);
    api.AddBody(body.GetID(),dynamic?J.EActivation_Activate:J.EActivation_DontActivate);
    all.push(body);
    return body;
  }
  const {x,z,mouth,bar,post}=field;
  v.Set(x+10,1,z+10);
  const water=add(new J.BoxShape(v,.02),0,-1,0,.58);
  for(const s of [-1,1]){
    for(const side of [-1,1])add(new J.CapsuleShape(bar*.5,post),side*mouth,bar*.5,s*z,.86);
    add(new J.CapsuleShape(mouth,post),0,bar,s*z,.86,true);
  }
  for(const o of reefs)add(new J.CylinderShape(o.h*.5,o.r,.12),o.x,o.h*.5,o.z,.98);
  const sphere=add(new J.SphereShape(1.18),0,1.18,0,.03,false,true);
  const id=sphere.GetID();
  let disposed=false;
  return {step(b,dt){
    pos.Set(b.x,b.y,b.z);v.Set(b.vx,b.vy,b.vz);
    // Only resynchronise positions after a game-driven discontinuity (serve,
    // a magnet release, a wave correction or a respawn). Keep the solver's
    // persistent contact cache intact during ordinary motion.
    const before=sphere.GetPosition();
    if(Math.abs(before.GetX()-b.x)+Math.abs(before.GetY()-b.y)+Math.abs(before.GetZ()-b.z)>.0005)
      api.SetPosition(id,pos,J.EActivation_Activate);
    // A steep entry loses more energy to spray than a skip. Set the
    // coefficient on the water only, before Jolt creates the contact.
    // The posts and buoys keep their independent material response.
    if(b.vy<0&&b.y+b.vy*dt<1.38){
      const plunge=Math.min(1,Math.max(0,(-b.vy-5)/17));
      water.SetRestitution(.58-.14*plunge);
    }
    api.SetLinearVelocity(id,v);
    engine.Step(dt,1);
    const loc=sphere.GetPosition(),vel=sphere.GetLinearVelocity();
    b.x=loc.GetX();b.y=Math.max(1.18,loc.GetY());b.z=loc.GetZ();
    b.vx=vel.GetX();b.vy=vel.GetY();b.vz=vel.GetZ();
    if(b.y<1.185&&Math.abs(b.vy)<1.25){b.y=1.18;b.vy=0;}
  },dispose(){
    if(disposed)return;disposed=true;
    for(const body of all){const key=body.GetID();api.RemoveBody(key);api.DestroyBody(key);}
    J.destroy(pos);J.destroy(rot);J.destroy(v);J.destroy(engine);
  }};
}
