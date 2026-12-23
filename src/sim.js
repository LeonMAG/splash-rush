import {steerReef} from './navigation.js';
import {setupPremier,boundSki,boostFlip,footballStep,planPremier} from './football.js';
// Fixed-step aquatic sports simulation. World units are metres and seconds.
export const DT=1/120, R=1.18, G=17.6, NET=3.15;
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,k)=>a+(b-a)*k;
export const idle={x:0,z:0,boost:false,jump:false};
const length=Math.hypot;
function pilot(id) {
  return {id,x:0,y:0,z:id%2?-14:14,vx:0,vy:0,vz:0,angle:id%2?Math.PI:0,
    turn:0,flip:0,flipSide:1,impact:0,canFlip:false,boost:false,tank:100,jumpLock:0,held:false,kick:0,hitLock:0,empty:false,overdrive:0};
}
function ball() {return {x:0,y:5,z:0,vx:0,vy:0,vz:0,last:-1,spin:0,hot:0,curve:0,wallLock:0};}
export class Match {
  constructor({mode=0,local=false,level=1,waves=true,emit=()=>{},circuit=null,reef=false,premier=false,demolition=null,seed=45253}={}){
    this.premier=mode===1&&premier;this.remaining=120;this.overtime=false;
    this.mode=mode; this.local=local&&mode<2;this.reef=mode===1&&reef&&!this.premier;this.demolition=demolition; this.level=level;this.waves=waves;this.emit=emit;this.circuit=circuit;
    this.seed=seed;this.time=0;this.playTime=0;this.wave=0;this.waveClock=0;this.score=[0,0];this.goal=mode===0?5:3;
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
      if(this.round)this.b.x=(this.random()-.5)*10; }
    if(this.mode===2){this.circuit.reset(); this.circuitState={time:45,score:0,combo:0,target:null};}
  }
  serveBall(){
    this.phase='live';const b=this.b;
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
    const b=this.b;
    const t=(b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*G*Math.max(0,b.y-R))))/G;
    return {x:clamp(b.x+b.vx*t,-14+R,14-R),z:clamp(b.z+b.vz*t,-22+R,22-R),t};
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
      x=clamp(b.x+k*b.vx,-12.4,12.4); z=clamp(b.z+k*b.vz,-20.3,20.3);go=true;
      const back=p.z>z+.3;
      if(back && Math.abs(z-p.z)<5.4&&z>-18){x+=p.x>x?2.45:-2.45;z-=2.7;}
      else if(z-p.z>3.9&&z>-18){x+=x*.13;z-=1.4;}
      boost=this.level>0&&(b.z<-6||b.z>p.z+(this.level===2?5:9));
      jump=b.y>2.65&&b.vy<0&&length(b.x-p.x,b.z-p.z)<3.9;
    }
    if(this.reef){
      const aim=steerReef(p,x,z,b,this.level);x=aim.x;z=aim.z;
      if(aim.detour)boost=false;
    }
    const dx=x-p.x,dz=z-p.z,d=length(dx,dz)||.001;
    const speed=(go?[.59,.86,.98][this.level]:.56)*clamp(d/2.5,0,1);
    return this.aiInput={x:dx/d*speed,z:dz/d*speed,boost:boost&&d>4.5,jump};
  }
  drive(p,a,dt){
    const id=p.id, d=length(a.x,a.z), mag=Math.min(1,d);
    let dx=d>.06?a.x/d:0,dz=d>.06?a.z/d:0;
    p.flip=Math.max(0,p.flip-dt);p.impact=Math.max(0,p.impact-dt*3.8);
    p.jumpLock-=dt; p.kick-=dt;p.hitLock-=dt;
    if(p.tank>=24||!a.boost) p.empty=false;
    const turbo=a.boost&&!p.empty&&p.tank>.05;
    if(turbo&&!p.boost)this.emit('turbo',id,p);
    p.boost=turbo;
    if(!d&&turbo){dx=-Math.sin(p.angle);dz=-Math.cos(p.angle);}
    p.overdrive=Math.max(0,p.overdrive-dt);
    const speed=this.premier?(turbo?(p.overdrive>0?31:26.8):15.65):turbo?(p.overdrive>0?25.5:21.8):12.45;
    p.tank=clamp(p.tank+(turbo?(p.overdrive>0?0:-34):16)*dt,0,100);
    if(p.tank<=.05)p.empty=true;
    if(a.jump&&!p.held&&p.jumpLock<=0&&p.y<.03){
      p.canFlip=this.mode===1;
      p.vy=(this.wave>.4?10.7:8.55)+(turbo?.82:0);p.kick=.67;p.jumpLock=.87; this.emit('jump',id,p);
    }else if(this.mode===1&&a.jump&&!p.held&&p.canFlip&&p.y>.035){
      boostFlip(this,p,dx,dz);
    }
    p.held=!!a.jump;
    const v=speed*(turbo?1:mag),turnEase=1-Math.exp(-dt*(p.flip>.2?1.05:p.impact>.44?2.75:p.y>.1?3.9:turbo?6.6:d?7:4.7));
    p.vx=mix(p.vx,dx*v,turnEase);p.vz=mix(p.vz,dz*v,turnEase);
    if(this.wave>.05){p.vz+=dt*this.wave*4.8*Math.sin(.85*p.z-this.time*3.7+.23*p.x);}
    if(dx||dz){
      let diff=Math.atan2(-dx,-dz)-p.angle;diff=Math.atan2(Math.sin(diff),Math.cos(diff));
      p.angle+=diff*(1-Math.exp(-12*dt));p.turn=mix(p.turn,clamp(-diff*1.3,-1,1),dt*8.6);
    }else p.turn*=1-6*dt;
    p.x+=p.vx*dt;p.z+=p.vz*dt;
    if(p.vy||p.y>0){
      p.vy-=22*dt;p.y+=p.vy*dt;
      if(p.y<=0){p.y=p.vy=0;p.canFlip=false;this.emit('splash',id,p);}
    }
    this.bound(p);
  }
  bound(p){
    if(this.mode===1)return boundSki(this,p);
    let lo=this.mode===0&&p.id===0?1.55:-20.46,hi=this.mode===0&&p.id===1?-1.55:20.46;
    if(Math.abs(p.x)>12.58){p.x=clamp(p.x,-12.58,12.58);p.vx*=-.23;}
    if(p.z<lo||p.z>hi){p.z=clamp(p.z,lo,hi);p.vz*=-.23;}
  }
  strike(p,a){
    const b=this.b,s=p.id?1:-1;this.rally++;
    const smash=p.kick>0||p.boost;
    let x,z;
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
      const side=clamp(a.x*1.08+(b.x-p.x)*.18,-1,1);
      x=clamp(side*11.7+(1-Math.abs(side))*(b.x*.48+Math.sin(this.time*1.7)*3.25),-11.75,11.75);
      z=clamp(13.6+5.25*s*a.z,6.6,19.65);
    }
    const dist=Math.abs(b.z)+z, fraction=Math.abs(b.z)/dist;
    const low=b.y*(1-fraction)+R*fraction;
    const perfect=p.boost&&p.kick>0&&p.y>.45;
    let duration=(perfect?1.30:smash?1.47:2.03)+.009*(dist-23);
    if(this.local||this.level>0)duration*=1-Math.min(.17,.019*(this.rally-1)+.009*this.round);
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
    this.score[id]++;this.winner=id;this.round++;this.serve=1-id;
    this.phase='point';this.timer=this.premier?2.6:1.84;this.emit('point',id,this.b);
  }
  volley(dt,inputs){
    const b=this.b,old=b.z;
    b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt-.5*G*dt*dt;b.vy-=G*dt;
    if(old*b.z<=0&&b.vz&&b.y<NET+R-.05){
      b.z=Math.sign(old)*.35;b.vz*=-.4;b.vy*=.48;this.emit('hit',b.last,b);
    }
    for(const p of this.ps){
      if((p.id?b.z>0:b.z<0)||b.vy>0||p.hitLock>0||b.last===p.id)continue;
      const reach=(p.boost?3.35:2.88)+(p.kick>0?.48:0);
      if(b.y>R && b.y<3.48+p.y+.3*this.wave && length(b.x-p.x,b.z-p.z)<reach){this.strike(p,inputs[p.id]);return;}
    }
    if(b.y<=R){
      b.y=R;this.point(b.z<0?0:1);
    }
  }
  soccer(dt){footballStep(this,dt);}
  finishPremier(){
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
    const prev=this.waveClock;this.waveClock=this.waves?(this.playTime+6)%20:0;
    if(prev<14&&this.waveClock>=14)this.emit('wave');
    this.wave=clamp(Math.min((this.waveClock-14)*1.6,(20-this.waveClock)*1.15),0,1);
    const bots=this.premier?planPremier(this,dt,a,other):null;
    this.drive(this.ps[0],a,dt);
    if(this.mode===3){
      const d=this.demolition;
      d.step(dt,this.ps[0]);this.score[0]=d.score;
      if(d.time<=0){this.phase='over';this.winner=0;this.emit('win',0);}
      return;
    }
    if(this.mode===2){
      const c=this.circuitState=this.circuit.update(dt,this.ps[0]);
      this.score[0]=c.score;
      if(c.pickup){this.ps[0].tank=clamp(this.ps[0].tank+24,0,100);this.emit('pickup',0,this.ps[0]);}
      if(c.done){this.phase='over';this.winner=0;this.emit('win',0);}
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
