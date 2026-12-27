// Lab experiment. Only change the drawing buffer. CSS, camera and the 120 Hz
// simulation stay independent of the number of pixels drawn.
export function adaptiveResolution(){
  const scales=[1,.88,.76,.66];
  let tier=0,elapsed=0,samples=0,late=0,slow=0,healthy=0;
  return function sample(seconds){
    if(!(seconds>0 && seconds<.1))return;
    elapsed+=seconds;
    samples++;
    if(seconds>1/50)late++;
    if(elapsed<1)return;
    const fraction=late/samples;
    slow=fraction>.18?slow+1:0;
    healthy=fraction<.035?healthy+1:0;
    elapsed=samples=late=0;
    // Avoid sacrificing detail for one shader compile or one splash.
    if(slow>=2 && tier<scales.length-1)tier++;
    else if(healthy>=12 && tier>0)tier--;
    else return;
    slow=healthy=0;
    return scales[tier];
  };
}
