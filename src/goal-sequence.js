export const impact=1.61,flip=2.87,change=3.07,exit=4.9,duration=5.45;
const beats=[[0,'breaker'],[impact,'waterSlam'],[flip,'flapOpen'],[change,'flapLock'],[exit,'backwash']];

export function goalSequence(){
  let goal=null;
  return {
    reset(){goal=null;},
    get score(){return goal&&(goal.time<change?goal.before:goal.after);},
    start(m){
      if(m.mode!==1)return;
      // The scoring frame starts the wave; the replay clock stays untouched until release.
      const before=m.score.slice();
      before[m.winner]--;
      goal={before,after:m.score.slice(),side:m.winner,time:0,next:0};
    },
    tick(m,dt,sound){
      if(m.phase!=='point')goal=null;
      if(!goal)return null;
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
