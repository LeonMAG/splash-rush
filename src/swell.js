import {mixedSeas,crossHeight,crossGLSL} from './cross-seas.js';
export {crossing} from './cross-seas.js';
// The simulation and the vertex shader share the same travelling wave.
// A positive distance means the crest has not reached that point yet.
const {sin,cos,exp,abs,floor}=Math;
const period=172;
export function crestDistance(x,z,t){
  const lane=z+86-t*11.6+3.4*sin(.119*x+.41*t)+1.4*cos(.22*x-.18*t);
  return lane-period*floor(lane/period+.5);
}
export function swellY(x,z,t,wave,map){
  if(!wave)return 0;
  const d=crestDistance(x,z,t),ocean=map==='storm',lake=map==='lagoon';
  const power=lake?.29:ocean?3.87:1.55;
  const v=d/(d>0?3.5:6.5);
  const lip=exp(-v*v)-.19*exp(-((d-6)**2)/24)+.34*exp(-((d+16)**2)/39);
  const roll=.093*sin(.31*z+.13*x-1.78*t)+.06*cos(.43*x-.16*z-1.22*t);
  const extra=mixedSeas&&map!=='classic'?crossHeight(x,z,t):0;
  return wave*power*(lip*(.97+.16*sin(.16*x-.67*t))+roll+extra);
}
export const swellGLSL=`
  float crestDistance(vec2 p,float t){
    float lane=p.y+86.-t*11.6+3.4*sin(.119*p.x+.41*t)+1.4*cos(.22*p.x-.18*t);
    return mod(lane+86.,172.)-86.;
  }
  float primarySwell(vec2 p,float t,float wave,float map){
    float d=crestDistance(p,t);
    float power=map<.5?.29:(map>1.5?3.87:1.55);
    float v=d/(d>0.?3.5:6.5);
    float lip=exp(-v*v)-.19*exp(-(d-6.)*(d-6.)/24.)+.34*exp(-(d+16.)*(d+16.)/39.);
    float roll=.093*sin(.31*p.y+.13*p.x-1.78*t)+.06*cos(.43*p.x-.16*p.y-1.22*t);
    return wave*power*(lip*(.97+.16*sin(.16*p.x-.67*t))+roll);
  }
  ${mixedSeas?crossGLSL:''}
  float swellY(vec2 p,float t,float wave,float map){
    return primarySwell(p,t,wave,map)${mixedSeas?'+crossSurface(p,t,wave,map).x':''};
  }
`;
export function rideWave(m,p,dt){
  p.tumble=Math.max(0,(p.tumble||0)-dt);
  p.surf=Math.max(0,(p.surf||0)-dt);
  const d=crestDistance(p.x,p.z,m.time),last=p.crest;
  p.crest=d;
  if(!m.wave||m.map==='lagoon'||m.time<m.breakerGrace||p.out>0||p.tumble>0)return;
  const storm=m.map==='storm';
  if(d<5&&d>-6&&p.y<.2)p.vz+=dt*(storm?7.3:3.1)*Math.cos(d*.26);
  if(last===undefined||last<=0||d>0||d< -3)return;
  if(p.y>.24||p.vy>1.6){
    p.vy=Math.max(p.vy,storm?7.6:5.25);
    p.surf=1.1;p.tank=Math.min(100,p.tank+25);
    m.emit('surf',p.id,p);
  }else if(storm&&!(p.safe>0||p.shield>0||p.titan>0)){
    // Hit the crest nose first at speed to cut through, or jump it.
    if(p.boost&&p.vz< -11){p.surf=.72;m.emit('surf',p.id,p);return;}
    p.tumble=1.12;p.vx*=.29;p.vz=6.2;p.vy=0;p.y=0;p.flip=0;p.boost=false;p.canFlip=false;
    m.emit('capsize',p.id,p);
  }
}

// A ball floating at y = radius follows the surface. Blend back to a
// world-space arc over a distance longer than the crest itself. Otherwise
// an ascending ball can move down on screen or disappear inside a breaker.
export function ballAltitude(y,water){
  const gap=Math.max(0,y-1.18);
  return y+water*Math.max(0,1-gap/(1+Math.max(0,water)));
}
