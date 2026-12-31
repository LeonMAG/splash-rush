import {Match,R,idle} from './sim.js';

// Solo drill. Approach a short, repeatable feed without a keeper. Only
// the feed is scripted. From launch to goal the regular solver owns it.
export class ShotPractice extends Match {
  begin(){
    super.begin();
    this.practice=true;
    this.waves=false;
    this.wave=0;
    this.firstDrop=Infinity;
    this.feedAt=null;
    this.runAt=null;
    this.b.x=0;
    this.b.z=23-this.halfZ;
    this.b.y=R;
    this.ps[0].z=this.b.z+42;
    this.ps[1].z=this.halfZ-8;
    this.ps[1].x=this.halfX*.75;
    if(this.round)this.timer=1;
  }
  cpu(){return idle;}
  step(dt,a=idle){
    super.step(dt,a);
    if(this.phase!=='live')return;
    const p=this.ps[0],distance=p.z-this.b.z;
    if(this.runAt===null&&Math.hypot(p.vx,p.vz)>1)this.runAt=this.time;
    // Feed slower approaches nearer the ball. Allow for the final part
    // of the run-up above cruise, then leave the rest to the player.
    const closing=Math.max(0,-p.vz);
    const reach=3.2+.92*closing+.45*Math.max(0,closing-16);
    if(this.feedAt===null&&distance<Math.min(p.boost?36:26,reach)){
      this.feedAt=this.time;
      this.b.vy=9.55;
      this.emit('splash',-1,this.b);
    }
    // A wide miss must leave room for a bank shot, then reset promptly.
    if(this.feedAt!==null?this.time-this.feedAt>3.1:
        this.runAt!==null&&this.time-this.runAt>8){
      this.score[1]++;
      this.round++;
      this.begin();
    }
  }
}
