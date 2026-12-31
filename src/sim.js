import {driveStats} from './craft-stats.js';
import {propel,jumpHull,resetReverse,turnHelm,usesHelm} from './drive.js';
import {volleyBanks} from './volley-banks.js';
import {LONG,OPEN} from './pitch.js';
import {deckNormal,deckScale,endHullThrust,secondJump} from './aerial.js';
import {classicAir,rideHull,resetBalance} from './balance.js';
import {setupItems,stepItems,capsize} from './items.js';
import {rideWave,crestDistance} from './swell.js';
import {steerReef,OPEN_REEFS} from './navigation.js';
import {setupPremier,boundSki,boostFlip,footballStep,planPremier,planDuel} from './football.js';
// Fixed-step aquatic sports simulation. World units are metres and seconds.
export const DT=1/120, R=1.18, G=17.6, NET=3.15;
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,k)=>a+(b-a)*k;
export const idle={x:0,z:0,boost:false,jump:false};
const length=Math.hypot;
function pilot(id) {
  return {id,x:0,y:0,z:id%2?-14:14,vx:0,vy:0,vz:0,angle:id%2?Math.PI:0,reversing:false,reverseHold:0,
    turn:0,flip:0,flipSide:1,impact:0,canFlip:false,boost:false,tank:100,jumpLock:0,held:false,kick:0,hitLock:0,empty:false,overdrive:0};
}
function ball() {return {x:0,y:5,z:0,vx:0,vy:0,vz:0,last:-1,spin:0,hot:0,curve:0,wallLock:0};}
const volleyJet=13.45; // Outside the widest unassisted corner (11.75 × 1.139).
function waterTime(b){
  return (b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*G*Math.max(0,b.y-R))))/G;
}
// The prediction runs the very same lateral pressure on a private copy.
// The fans leave the lob height, time over the net and scoring side alone.
function volleyFlight(b,dt,match){
  const depth=Math.abs(b.x)-volleyJet,side=Math.sign(b.x),outward=side*b.vx;
  b.fanCooldown=Math.max(0,(b.fanCooldown||0)-dt);
  if(depth<=0)b.fanReturn=0;
  else if(outward>0||b.fanReturn===side){
    const lane=clamp(12*Math.floor(b.z/12)+6,-18,18);
    const spread=1/(1+(b.z-lane)**2/110);
    const pressure=depth*(175+215*depth)*spread;
    b.vx-=side*dt*pressure*(outward>0?1:.58);
    if(outward>0&&side*b.vx<=0){
      b.fanReturn=side;
      if(match){
        b.fanX=side*18.25;b.fanZ=lane;b.fanCooldown=.5;
        match.emit('fan',-1,b);
      }
    }
  }
  b.x+=b.vx*dt;b.z+=b.vz*dt;
}
export class Match {
  constructor({mode=0,map='classic',open=map!=='classic',local=false,level=1,waves=true,emit=()=>{},circuit=null,reef=false,premier=false,longPitch=false,demolition=null,balance=false,ride='map',jumpStyle='flip',shotStyle='free',seed=45253}={}){
    this.ride=ride;
    this.jumpStyle=jumpStyle==='normal'?'normal':'flip';
    this.inertia=balance;this.balance=!!(open&&balance);this.open=open;this.map=open?(map==='classic'?'coast':map):'classic';
    this.pitch=longPitch&&open&&mode===1&&!reef?LONG:OPEN;
    this.halfX=open?(mode===0?16:mode===1?this.pitch.x:32):premier?24:14;
    this.halfZ=open?(mode===0?24:mode===1?this.pitch.z:52):premier?38:22;
    this.reefs=open&&reef?OPEN_REEFS:null;
    this.premier=mode===1&&premier;this.remaining=120;this.overtime=false;
    this.mode=mode; this.local=local&&mode<2;this.reef=mode===1&&reef&&!this.premier;this.demolition=demolition; this.level=level;this.waves=waves;this.emit=emit;this.circuit=circuit;
    this.shotStyle=this.balance&&mode===1&&!this.reef&&(shotStyle==='rail'||shotStyle==='combo')?shotStyle:'free';
    this.driveStats=driveStats(this);
    this.seed=seed;this.time=0;this.playTime=0;this.wave=+(open&&waves);this.waveClock=0;this.score=[0,0];this.goal=mode===0?5:3;
    this.round=0; this.serve=0;this.winner=-1;this.circuitState={time:45,score:0,combo:0};this.begin();
  }
  random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  begin(){
    this.ps=[pilot(0),pilot(1)];this.b=ball();
    this.pads=[[-9,-9],[9,-9],[-9,9],[9,9]].map(([x,z])=>({x,z,wait:0}));this.phase='count';this.timer=this.round?1.55:2.85;
    if(this.reef)for(const pad of this.pads){pad.x=Math.sign(pad.x)*10;pad.z=Math.sign(pad.z)*12.5;}
    this.rally=0;this.think=0;this.aiTarget={x:0,z:-11};this.aiInput=idle;this.lastCount=4;
    if(this.mode===0){ this.b.z=this.serve?-1:1; this.b.y=7; }
    if(this.premier){this.b.y=R;setupPremier(this,pilot);}
    else if(this.mode===1){ this.b.y=R;this.ps[0].z=12;this.ps[1].z=-12;
      if(!this.local){this.ps[1].x=(this.random()-.5)*8;this.ps[1].z=-11.2-this.random()*3;}
      if(this.round)this.b.x=(this.random()-.5)*(this.open?4.3:10); }
    if(this.open){
      if(this.mode===1&&!this.premier){this.ps[0].z=46;this.ps[1].z=-46;}
      if(this.mode>=2)this.ps[0].z=36;
      setupItems(this);
    }
    if(this.inertia)for(const p of this.ps)resetBalance(p);
    if(this.mode===2){
      this.circuit.reset(this);
      this.circuitState=this.open?this.circuit.update(0,this.ps[0]):{time:45,score:0,combo:0,target:null};
    }
  }
  dispose(){
    this.ballPhysics?.dispose();this.ballPhysics=null;
    this.demolition?.dispose();this.demolition=null;
  }
  serveBall(){
    this.phase='live';const b=this.b;
    // The away starter sits at z=-52, on the very first breaker. Give
    // both sides a moment to move before a passing wave can roll a hull.
    if(this.open&&(this.mode===1||this.balance))this.breakerGrace=this.time+1.15;
    if(this.mode===0){
      const dur=2.05;
      b.vx=(this.round?(this.random()-.5)*12:0)/dur;
      b.vz=((this.serve?-1:1)*(this.round?10+this.random()*7:14)-b.z)/dur;
      b.vy=(R-b.y+.5*G*dur*dur)/dur;
      this.aimCPU();
    }
    this.emit('go');
  }
  showLanding(){
    if(this.mode!==0||this.phase!=='live')return false;
    return (!this.local&&this.level===0)||this.landing().t<=(this.local?1.05:this.level===2?.63:1.05);
  }
  landing(){
    const b=this.b,t=waterTime(b);
    if(this.balance&&this.mode===0&&(b.sideBank||b.endBank||Math.abs(b.x)>13||
        Math.abs(b.x+b.vx*t)>13||Math.abs(b.z)>21||Math.abs(b.z+b.vz*t)>21)){
      const path={...b};
      for(let left=t;left>1e-9;left-=DT)volleyBanks(path,Math.min(left,DT));
      return {x:path.x,z:path.z,t};
    }
    if(this.open&&this.mode===0&&(Math.abs(b.x)>volleyJet||Math.abs(b.x+b.vx*t)>volleyJet)){
      const path={x:b.x,z:b.z,vx:b.vx,vz:b.vz,fanReturn:b.fanReturn};
      for(let left=t;left>1e-9;left-=DT)volleyFlight(path,Math.min(left,DT));
      return {x:path.x,z:clamp(path.z,-this.halfZ+R,this.halfZ-R),t};
    }
    return {x:clamp(b.x+b.vx*t,-this.halfX+R,this.halfX-R),z:clamp(b.z+b.vz*t,-this.halfZ+R,this.halfZ-R),t};
  }
  aimCPU(){
    const c=this.landing(),wide=Math.abs(c.x)>8.3,hot=this.b.hot>.34;
    const err=this.b.last===-1?1.2:[3.35,1.65,.85][this.level]+(hot?.6:0);
    const misread=(this.random() < [0.26,.07,.019][this.level]+(wide&&hot?.13:0)+Math.min(.33,this.rally*.023));
    if(misread&&this.b.last!==-1)c.x+=Math.sign(-c.x||1)*(4+this.random()*1.25);
    this.aiTarget={x:c.x+(this.random()*2-1)*err,z:c.z+(this.random()*2-1)*err};
    this.aiDelay=[.60,.31,.16][this.level]+(hot?.12:0); this.aiLeap=this.random()<[.10,.52,.86][this.level];
  }
  cpu(dt){
    const p=this.ps[1],b=this.b;this.think-=dt;this.aiDelay-=dt;
    if(this.think>0)return this.aiInput;
    this.think=[.13,.09,.055][this.level];
    if(this.open&&this.mode===1)return this.aiInput=planDuel(this);
    let x=0,z=-12,jump=false,boost=false,go=false;
    if(this.mode===0){
      if(b.vz<0 && this.aiDelay<=0) {
        x=this.aiTarget.x; z=this.aiTarget.z;go=true;
        const t=this.landing().t;
        jump=this.aiLeap&&t<.53&&t>.2&&length(x-p.x,z-p.z)<4.2;
        boost=t<.84 && this.level>0 && (this.level===2||this.aiLeap);
      }else x=b.x*.35;
    }else{
      const k=[.14,.20,.27][this.level];
      x=clamp(b.x+k*b.vx,1.6-this.halfX,this.halfX-1.6); z=clamp(b.z+k*b.vz,1.7-this.halfZ,this.halfZ-1.7);go=true;
      const back=p.z>z+.3;
      if(back && Math.abs(z-p.z)<5.4&&z>4-this.halfZ){x+=p.x>x?2.45:-2.45;z-=2.7;}
      else if(z-p.z>3.9&&z>4-this.halfZ){x+=x*.13;z-=1.4;}
      boost=this.level>0&&(b.z<-6||b.z>p.z+(this.level===2?5:9));
      jump=b.y>2.65&&b.vy<0&&length(b.x-p.x,b.z-p.z)<3.9;
    }
    if(this.reef){
      const aim=steerReef(p,x,z,b,this.level,this.open);x=aim.x;z=aim.z;
      if(aim.detour)boost=false;
    }
    const dx=x-p.x,dz=z-p.z,d=length(dx,dz)||.001;
    const speed=(go?[.59,.86,.98][this.level]:.56)*clamp(d/2.5,0,1);
    if(this.open&&this.map==='storm'&&this.waves&&this.level){
      const t=crestDistance(p.x,p.z,this.time);
      if(t>0&&t<Math.max(1.6,(11.6-p.vz)*.27))jump=true;
    }
    return this.aiInput={x:dx/d*speed,z:dz/d*speed,boost:boost&&d>4.5,jump};
  }
  drive(p,a,dt){
    if(this.open){
      if(p.out>0||p.tumble>0)resetReverse(p);
      if(p.out>0)return;
      if(!this.balance)rideWave(this,p,dt);
      if(p.tumble>0){
        p.x+=p.vx*dt;p.z+=p.vz*dt;
        p.vx*=Math.exp(-2.2*dt);p.vz*=Math.exp(-2.2*dt);
        this.bound(p);return;
      }
    }
    const id=p.id,helm=usesHelm(this,p),d=length(a.x,a.z),mag=Math.min(1,d);
    let dx=d>.06?a.x/d:0,dz=d>.06?a.z/d:0;
    p.flip=Math.max(0,p.flip-dt);p.impact=Math.max(0,p.impact-dt*3.8);
    p.jumpLock-=dt; p.kick-=dt;p.hitLock-=dt;
    if(p.tank>=this.driveStats.boostRestart||!a.boost) p.empty=false;
    const turbo=!!a.boost&&!p.empty&&p.tank>.05&&!(a.brake>.6);
    if(turbo&&!p.boost)this.emit('turbo',id,p);
    p.boost=turbo;
    if(!helm&&!d&&turbo){dx=-Math.sin(p.angle);dz=-Math.cos(p.angle);}
    p.overdrive=Math.max(0,p.overdrive-dt);
    const stats=this.driveStats;
    // A dodge draws from the base speed scale. Unlocking a faster top
    // speed on the water must not buff a standing flip.
    const speed=turbo?(p.overdrive>0?stats.overdriveSpeed:stats.boostSpeed):stats.cruise;
    p.tank=clamp(p.tank+(turbo?(p.overdrive>0?0:-stats.drain):stats.recharge)*dt,0,100);
    if(p.tank<=.05)p.empty=true;
    const launched=this.inertia&&jumpHull(this,p,a,dt);
    if(!this.inertia&&a.jump&&!p.held&&p.jumpLock<=0&&p.y<.03){
      p.canFlip=this.mode===1||this.open;
      p.vy=(!this.open&&this.wave>.4?10.7:8.55)+(turbo?.82:0);p.kick=.67;p.jumpLock=.87; this.emit('jump',id,p);
    }else if(!launched&&(this.inertia||this.mode===1||this.open)&&a.jump&&!p.held&&p.canFlip&&p.y>.035){
      if(this.inertia&&(id===0||this.local&&id===1))secondJump(this,p,a);
      else boostFlip(this,p,dx,dz,speed);
    }
    p.held=!!a.jump;
    let yaw=0;
    if(helm)yaw=turnHelm(p,a.helmX??a.x,dt,stats);
    else if(dx||dz){
      let diff=Math.atan2(-dx,-dz)-p.angle;diff=Math.atan2(Math.sin(diff),Math.cos(diff));
      yaw=diff*(1-Math.exp(-(this.inertia?stats.steering:12)*dt));
      p.angle+=yaw;p.turn=mix(p.turn,clamp(-diff*1.3,-1,1),dt*8.6);
    }else p.turn*=1-6*dt;
    if(this.inertia){
      propel(p,a,dt,speed,stats,mag,yaw,helm);
    }else{
      const v=speed*(turbo?1:mag),turnEase=1-Math.exp(-dt*(p.flip>.2?1.05:p.impact>.44?2.75:p.y>.1?3.9:turbo?6.6:d?7:4.7));
      p.vx=mix(p.vx,dx*v,turnEase);p.vz=mix(p.vz,dz*v,turnEase);
    }
    if(!this.open&&this.wave>.05){p.vz+=dt*this.wave*4.8*Math.sin(.85*p.z-this.time*3.7+.23*p.x);}
    p.x+=p.vx*dt;p.z+=p.vz*dt;
    if(this.balance){
      this.bound(p);
      if(rideHull(this,p,a,dt))capsize(this,p,p.bank,Math.abs(p.bankRate)/7+.3);
      if(p.reverseHold&&(p.y>0||p.out>0||p.impact>0))resetReverse(p);
      return;
    }
    if(this.inertia)classicAir(p,a,stats,dt,this);
    if(p.vy||p.y>0){
      p.vy-=22*dt;p.y+=p.vy*dt;
      if(p.y<=0){
        if(this.inertia){
          p.landing=Math.min(1,-p.vy/12);
          endHullThrust(p);p.secondSpin=false;p.spinBrake=0;p.jumpLock=.1;p.lift=0;
        }
        p.y=p.vy=0;p.canFlip=false;
        this.emit('splash',id,p);
      }
    }
    this.bound(p);
  }
  bound(p){
    if(this.mode===1)return boundSki(this,p);
    const edgeX=this.halfX-1.42,edgeZ=this.halfZ-1.54;
    let lo=this.mode===0&&p.id===0?1.55:-edgeZ,hi=this.mode===0&&p.id===1?-1.55:edgeZ;
    if(Math.abs(p.x)>edgeX){p.x=clamp(p.x,-edgeX,edgeX);p.vx*=-.23;}
    if(p.z<lo||p.z>hi){p.z=clamp(p.z,lo,hi);p.vz*=-.23;}
  }
  strike(p,a){
    const b=this.b,s=p.id?1:-1;this.rally++;
    const smash=p.kick>0||p.boost;
    let x,z;
    const deck=p.flip>.075&&p.dodgeStyle==='normal'&&p.y>0?deckNormal(p):null;
    if(p.id&&!this.local) {
      // The first exchange is readable, then the opponent starts finding corners.
      const k=this.rally<3&&this.round<2?.56:1;
      x=clamp(k*((this.random()-.5)*17-this.ps[0].x*.5),-11.4,11.4);
      if(this.level&&this.rally+this.round>3){
        const away=this.ps[0].x>0?-1:1;
        x=mix(x,away*11.3,this.level===2?.70:.47);
      }
      z=7.4+this.random()*10;
    }else{
      const helm=usesHelm(this,p);
      const aiming=p.flip>.075&&p.dodgeStyle;
      let aim=aiming?p.airX:helm?-Math.sin(p.angle):a.x;
      let depth=aiming?p.airZ:helm?-Math.cos(p.angle):a.z;
      if(deck){
        aim=mix(aim,deck.x,.8);
        depth=mix(depth,deck.z,.8);
      }
      const side=clamp(aim*1.08+(b.x-p.x)*.18,-1,1);
      x=clamp(side*11.7+(1-Math.abs(side))*(b.x*.48+Math.sin(this.time*1.7)*3.25),-11.75,11.75);
      z=clamp(13.6+5.25*s*depth,6.6,19.65);
    }
    if(this.open){
      x*=1.139;z*=1.08;b.fanReturn=0;
      if(this.balance)b.sideBank=b.endBank=0;
      // Only a smash aimed right at the sideline can bank off a turbine.
      if(smash&&x*(x-b.x)>0)x+=(x-b.x)*.34*clamp((Math.abs(x)-12.4)/.8,0,1);
    }
    const dist=Math.abs(b.z)+z, fraction=Math.abs(b.z)/dist;
    const low=b.y*(1-fraction)+R*fraction;
    const perfect=(p.boost||p.flip>0||p.pulse>0)&&p.kick>0&&p.y>.45;
    let duration=(perfect?1.30:smash?1.47:2.03)+.009*(dist-23);
    if(this.local||this.level>0)duration*=1-Math.min(.17,.019*(this.rally-1)+.009*this.round);
    // Give receivers a little more time without changing the target.
    if(this.balance){
      // A hard, directed run-up is needed to cut the receiver's time.
      const speed=length(p.vx,p.vz);
      const closing=(p.vx*(x-b.x)+p.vz*(s*z-b.z))/length(x-b.x,s*z-b.z);
      const power=p.boost?clamp((closing-14)/7,0,1)*clamp((closing/Math.max(1,speed)-.7)/.24,0,1):0;
      duration*=1.17-.14*power;
      if(smash)duration=Math.max(duration,1.71-.44*power);
    }
    if(deck)duration+=.29*clamp(.8*p.pitch*deckScale(p.bank,p.pitch)+.2*p.scoop,0,1);
    else if(p.flip>.075&&p.dodgeStyle)duration+=.29*p.scoop;
    // Raise the lob on close shots so that the ball can clear the tape.
    if(fraction>.035&&fraction<.97)
      duration=Math.max(duration,Math.min(2.35,Math.sqrt(Math.max(0,(NET+R+.26-low)*2/(G*fraction*(1-fraction))))));
    b.vx=(x-b.x)/duration;b.vz=(s*z-b.z)/duration;
    b.vy=(R-b.y+.5*G*duration*duration)/duration;
    b.last=p.id;b.hot=perfect?1.05:smash?.72:.17; p.hitLock=.38;
    this.emit(smash?'smash':'hit',p.id,b);
    if(!p.id)this.aimCPU();
  }
  point(id){
    resetReverse(this.ps[0]);
    this.score[id]++;this.winner=id;this.round++;this.serve=1-id;
    this.phase='point';this.timer=this.premier||this.open&&this.mode===1?2.6:1.84;this.emit('point',id,this.b);
  }
  volley(dt,inputs){
    const b=this.b,old=b.z;
    const y=b.y+(b.vy*dt-.5*G*dt*dt);
    if(this.balance)volleyBanks(b,y<=R?Math.min(dt,waterTime(b)):dt,this);
    else if(this.open)volleyFlight(b,y<=R?Math.min(dt,waterTime(b)):dt,this);
    else{b.x+=b.vx*dt;b.z+=b.vz*dt;}
    b.y=y;b.vy-=G*dt;
    if(old*b.z<=0&&b.vz&&b.y<NET+R-.05){
      b.z=Math.sign(old)*.35;b.vz*=-.4;b.vy*=.48;this.emit('hit',b.last,b);
    }
    for(const p of this.ps){
      if(p.tumble>0||p.out>0||(p.id?b.z>0:b.z<0)||b.vy>0||p.hitLock>0||b.last===p.id)continue;
      const reach=(p.boost?3.35:2.88)+(p.kick>0?.48:0)+(p.titan>0?1.2:0)+(p.pulse>0?2:0);
      if(b.y>R && b.y<3.48+p.y+.3*this.wave && length(b.x-p.x,b.z-p.z)<reach){this.strike(p,inputs[p.id]);return;}
    }
    if(b.y<=R){
      b.y=R;this.point(b.z<0?0:1);
    }
  }
  soccer(dt){
    footballStep(this,dt);
    // Impacts resolve after propulsion. Drop the HUD state on this tick.
    const p=this.ps[0];
    if(p.reverseHold&&(p.impact>0||p.out>0))resetReverse(p);
  }
  finishPremier(){
    resetReverse(this.ps[0]);
    this.winner=this.score[0]>this.score[1]?0:1;
    this.phase='over';this.emit(this.winner&&!this.local?'lose':'win',this.winner);
  }
  goldenGoal(){
    this.overtime=true;this.emit('overtime',-1,this.b);
  }
  step(dt,a=idle,other=idle){
    if(this.phase==='over')return;
    this.time+=dt;
    if(this.phase==='point'){
      if((this.timer-=dt)<=0){
        if(this.premier){
          if(this.remaining<=0&&this.score[0]!==this.score[1])this.finishPremier();
          else{this.begin();if(this.remaining<=0)this.goldenGoal();}
        }
        else if(this.score[this.winner]>=this.goal){this.phase='over';this.emit(this.winner&&!this.local?'lose':'win',this.winner);}
        else this.begin();
      }
      return;
    }
    if(this.phase==='count'){
      this.timer-=dt;
      if(Math.ceil(this.timer)<this.lastCount&&this.timer>0){this.lastCount=Math.ceil(this.timer);this.emit('count');}
      if(this.timer<=0)this.serveBall();
      return;
    }
    this.playTime+=dt;
    if(this.open){
      this.wave=+this.waves;
      const p=this.ps[0],distance=crestDistance(p.x,p.z,this.time);
      if(this.wave&&this.map!=='lagoon'&&distance<22&&distance>0&&this.waveClock>=22)this.emit('wave');
      this.waveClock=distance;
    }else{
      const prev=this.waveClock;this.waveClock=this.waves?(this.playTime+6)%20:0;
      if(prev<14&&this.waveClock>=14)this.emit('wave');
      this.wave=clamp(Math.min((this.waveClock-14)*1.6,(20-this.waveClock)*1.15),0,1);
    }
    const bots=this.premier?planPremier(this,dt,a,other):null;
    if(this.open)stepItems(this,dt,[a,other]);
    this.drive(this.ps[0],a,dt);
    if(this.mode===3){
      const d=this.demolition;
      d.step(dt,this.ps[0]);this.score[0]=d.score;
      if(d.time<=0){resetReverse(this.ps[0]);this.phase='over';this.winner=0;this.emit('win',0);}
      return;
    }
    if(this.mode===2){
      const c=this.circuitState=this.circuit.update(dt,this.ps[0]);
      this.score[0]=c.score;
      if(c.pickup){this.ps[0].tank=clamp(this.ps[0].tank+24,0,100);this.emit('pickup',0,this.ps[0]);}
      if(c.done){resetReverse(this.ps[0]);this.phase='over';this.winner=0;this.emit('win',0);}
      return;
    }
    const a2=this.local?other:bots?bots[1]:this.cpu(dt);this.drive(this.ps[1],a2,dt);
    if(bots){this.drive(this.ps[2],bots[2],dt);this.drive(this.ps[3],bots[3],dt);}
    this.b.hot=Math.max(0,this.b.hot-dt);this.b.spin+=dt*(2+length(this.b.vx,this.b.vz)*.27);
    if(this.mode===0)this.volley(dt,[a,a2]);else this.soccer(dt);
    if(this.premier&&!this.overtime){
      this.remaining=Math.max(0,this.remaining-dt);
      if(this.remaining<1e-8){
        this.remaining=0;
        if(this.phase==='live'){
          if(this.score[0]!==this.score[1])this.finishPremier();else this.goldenGoal();
        }
      }
    }
  }
}
