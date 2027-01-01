// The replay owns the point timer. Freeze its last pose rather than
// extending that timer, which would change the sampled replay frames.
export const impact=1.08,flip=1.96,change=2.16,exit=3.64,duration=4.18;
const beats=[[0,'breaker'],[impact,'waterSlam'],[flip,'flapOpen'],[change,'flapLock'],[exit,'backwash']];

export function goalSequence(){
  let goal=null;
  return {
    reset(){goal=null;},
    get score(){return goal&&(goal.time<change?goal.before:goal.after);},
    start(m){
      if(m.mode!==1)return;
      const before=m.score.slice();
      before[m.winner]--;
      goal={before,after:m.score.slice(),side:m.winner,time:0,next:0};
    },
    tick(m,dt,sound){
      if(m.phase!=='point')goal=null;
      // The largest frame (115 ms) cannot jump past this window.
      if(!goal||m.timer>.12)return null;
      goal.reveal=goal.time<change&&goal.time+dt>=change;
      goal.time+=dt;
      while(goal.next<beats.length&&goal.time>=beats[goal.next][0]){
        sound.event(beats[goal.next++][1],goal.side);
      }
      if(goal.time>=duration)goal=null;
      return goal;
    }
  };
}
