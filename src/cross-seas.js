// Alternate between two travelling packets. Index them by match time, so
// seeking a replay or querying a predicted contact gives exactly the same sea.
export const mixedSeas=typeof __BALANCE__!=='undefined'&&__BALANCE__;
const {abs,cos,exp,floor,hypot,max,min,sin}=Math;
const interval=9,first=12;
const packets=[{},{}];
let sampledAt,seaSeed=0;

// The game hosts one arena at a time. Both turns of a local challenge
// initialise it with the same seed. No stateful RNG to save with a replay.
export function setSeaSeed(seed){
  seaSeed=seed>>>0;
  sampledAt=undefined;
  packets[0].id=packets[1].id=undefined;
}

function describe(f,id){
  // A low-discrepancy sweep plus jitter avoids a long run of parallel fronts.
  // Randomness is local to the packet and never consumes match RNG.
  let seed=Math.imul(id+17,747796405)^seaSeed;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const phase=seaSeed*(2*Math.PI/4294967296);
  const a=phase+id*2.39996323+(rand()-.5)*1.48;
  f.id=id;f.nx=cos(a);f.nz=sin(a);
  // Stagger the arrival without moving the zero-amplitude handoff.
  f.delay=1.35*sin(phase*(id+1));
  f.speed=11.6+rand()*3.5;
  f.lateral=(rand()-.5)*21;
  f.power=.56+.25*rand();
  const mound=id%3===1;
  f.width=mound?7+rand()*10:32+rand()*50;
  f.bend=id%3===2?0:(rand()<.5?-1:1)*(.21+.35*rand())/f.width;
  f.invDepth=1/(mound?7+rand()*3:5+rand()*2);
}

// Scratch array only. One update per tick, including all five hull probes,
// CPU ball prediction, camera, radar and the shader uniforms.
export function frontsAt(t){
  if(t===sampledAt)return packets;
  sampledAt=t;
  for(let i=0;i<2;i++){
    const f=packets[i];
    const id=2*floor(((t-first)/interval+1-i)*.5)+i;
    if(f.id!==id)describe(f,id);
    const age=t-first-id*interval;
    const edge=max(0,min(1,(interval-abs(age))/2));
    f.offset=(age-f.delay)*f.speed;
    f.amplitude=id<0?0:f.power*edge*edge*(3-2*edge);
  }
  return packets;
}

// The positive lobe has a trough on either side. Adding the signed heights
// makes two crests reinforce and a trough subtract from a crossing crest.
export function crossHeight(x,z,t){
  const fronts=frontsAt(t);
  let y=0;
  for(let i=0;i<2;i++){
    const f=fronts[i];
    if(!f.amplitude)continue;
    const q=f.nx*z-f.nz*x-f.lateral;
    const r=(f.nx*x+f.nz*z-f.offset+f.bend*q*q)*f.invDepth;
    if(abs(r)>4)continue;
    const lateral=q/f.width;
    y+=f.amplitude*(1-2*r*r)*exp(-r*r-lateral*lateral);
  }
  return y;
}

// Crossing is sampled per body, never per render frame. Reject a first
// observation, a seek, a teleport or a freshly recycled packet.
export function crossing(body,x,z,t,wave,map){
  if(!mixedSeas||!wave||map==='lagoon'||map==='classic'){
    if(body.crossCrest)body.crossCrest=undefined;
    return null;
  }
  const track=body.crossCrest??={time:t,x,z,fronts:[{},{}]};
  const elapsed=t-track.time,dx=x-track.x,dz=z-track.z;
  const jump=elapsed<0||elapsed>.1||dx*dx+dz*dz>9;
  track.time=t;track.x=x;track.z=z;
  const fronts=frontsAt(t);
  let event=null;
  for(let i=0;i<2;i++){
    const f=fronts[i],state=track.fronts[i];
    const q=f.nx*z-f.nz*x-f.lateral;
    const d=f.nx*x+f.nz*z-f.offset+f.bend*q*q;
    const last=state.d,same=state.id===f.id;
    state.d=d;state.id=f.id;
    if(!same||jump){state.hit=-Infinity;continue;}
    if(!elapsed||abs(d-last)>3||f.amplitude<.3)continue;
    if(!(last>0&&d<=0||last<0&&d>=0)||t-state.hit<.42)continue;
    const strength=f.amplitude*exp(-((q/f.width)**2));
    if(strength<.3)continue;
    state.hit=t;
    // The local normal rotates along a bowed front. Its speed falls off
    // towards the ends because the packet itself moves as a rigid shape.
    const slope=2*f.bend*q,len=hypot(1,slope);
    if(!event||strength>event.strength){
      event={nx:(f.nx-f.nz*slope)/len,nz:(f.nz+f.nx*slope)/len,speed:f.speed/len,strength};
    }
  }
  return event;
}

// Feed the mesh the same coefficients as the fixed step, without generating
// a random direction or a trigonometric basis per vertex.
export function bindFronts(uniforms){
  const axes=new Float32Array(8),shapes=new Float32Array(8),clock=new Float32Array(3);
  uniforms.crossAxis={value:axes};
  uniforms.crossShape={value:shapes};
  uniforms.crossClock={value:clock};
  return t=>{
    const fronts=frontsAt(t);
    clock[0]=t;
    for(let i=0;i<2;i++){
      const f=fronts[i],j=i*4;
      axes[j]=f.nx;axes[j+1]=f.nz;axes[j+2]=f.offset;axes[j+3]=f.lateral;
      shapes[j]=1/f.width;shapes[j+1]=f.bend;shapes[j+2]=f.invDepth;shapes[j+3]=f.amplitude;
      clock[i+1]=f.speed;
    }
  };
}

// Height and its analytic X/Z derivatives in one pass. Spray samples at
// droplet birth time, so rewind the travelling centre along the packet axis.
export const crossGLSL=/* glsl */`
  uniform vec4 crossAxis[2],crossShape[2];
  uniform vec3 crossClock;
  vec3 crossSurface(vec2 p,float t,float wave,float map){
    vec3 surfaceDelta=vec3(0.);
    for(int i=0;i<2;i++){
      vec4 a=crossAxis[i],k=crossShape[i];
      if(k.w<=0.)continue;
      vec2 side=vec2(-a.y,a.x);
      float q=dot(side,p)-a.w;
      float travel=a.z+crossClock[i+1]*(t-crossClock.x);
      float r=(dot(a.xy,p)-travel+k.y*q*q)*k.z;
      if(abs(r)>4.)continue;
      float l=q*k.x,amp=k.w*exp(-r*r-l*l),h=1.-2.*r*r;
      vec2 dr=(a.xy+side*(2.*k.y*q))*k.z;
      vec2 slope=(2.*r*(2.*r*r-3.))*dr-(2.*l*k.x*h)*side;
      surfaceDelta+=amp*vec3(h,slope);
    }
    return surfaceDelta*wave*(map<.5?.29:(map>1.5?3.87:1.55));
  }
`;
