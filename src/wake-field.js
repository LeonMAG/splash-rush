// An optional optical response, independent of the authoritative wave heights.
// The optical grid has a fixed simulation cost, even on the longest pitch.
export const WIDTH=160, DEPTH=240, STEP=1/30;
const count=WIDTH*DEPTH, damping=.92, propagation=.09;

export function createWakeField(){
  const pixels=new Uint8Array(count*4);
  let current=new Float32Array(count),previous=new Float32Array(count);
  const foam=new Float32Array(count);
  let remainder=0,life=0,scale=1;

  function reset(halfX=0,halfZ=0){
    // Leave room for the absorbing border. A single scale keeps rings round.
    scale=Math.min(1,(WIDTH/2-16)/Math.max(1,halfX),(DEPTH/2-16)/Math.max(1,halfZ));
    clear();
    return scale;
  }

  function clear(){
    current.fill(0);previous.fill(0);foam.fill(0);
    for(let i=0;i<pixels.length;i+=4){
      pixels[i]=pixels[i+1]=128;
      pixels[i+2]=0;pixels[i+3]=255;
    }
    life=remainder=0;
  }
  reset();

  function disturb(x,z,strength){
    const cx=x*scale+(WIDTH-1)*.5,cz=z*scale+(DEPTH-1)*.5;
    if(cx<3||cz<3||cx>WIDTH-4||cz>DEPTH-4||!(strength>0))return;
    life=4;
    // A pressure depression and a counteracting rim. Fractional centres
    // prevent the trail from snapping between rows as a rider turns.
    const left=Math.round(cx)-2,top=Math.round(cz)-2;
    for(let j=top;j<=top+4;j++)for(let i=left;i<=left+4;i++){
      const r2=(cx-i)**2+(cz-j)**2;
      if(r2>=6.25)continue;
      const k=j*WIDTH+i,q=1-r2/6.25;
      const push=strength*q*q*(4*q-3);
      current[k]=Math.max(-1,Math.min(1,current[k]-push));
      foam[k]=Math.min(1,foam[k]+strength*q*q*2.7);
    }
  }

  function tick(){
    // Damped finite differences. propagation is (speed * dt / cell size)^2.
    // The old height buffer becomes the next one after this stencil.
    for(let z=1;z<DEPTH-1;z++){
      const fadeZ=Math.min(1,.125*Math.min(z,DEPTH-1-z));
      for(let x=1,k=z*WIDTH+1;x<WIDTH-1;x++,k++){
        const h=current[k];
        const lap=current[k-1]+current[k+1]+current[k-WIDTH]+current[k+WIDTH]-4*h;
        const fade=Math.min(fadeZ,.125*Math.min(x,WIDTH-1-x));
        const v=damping*(h-previous[k])+propagation*lap;
        previous[k]=fade*Math.max(-1,Math.min(1,h+v));
        foam[k]=Math.max(foam[k]*.96,Math.abs(v)*1.6);
      }
    }
    const swap=previous;previous=current;current=swap;
  }

  function encode(){
    for(let k=WIDTH+1;k<count-WIDTH-1;k++){
      const i=k*4;
      pixels[i]=128+Math.round(63*(current[k+1]-current[k-1]));
      pixels[i+1]=128+Math.round(63*(current[k+WIDTH]-current[k-WIDTH]));
      pixels[i+2]=Math.min(255,Math.round(foam[k]*255));
    }
  }

  function advance(dt,actors,wet){
    // Limit catch-up to three steps after a stall. Landing impulses arrive
    // separately so their initial locations survive fractional frame steps.
    remainder+=Math.min(.1,Math.max(0,dt));
    let changed=false;
    while(remainder>=STEP){
      remainder-=STEP;
      for(let i=0;i<5;i++){
        const immersion=wet[i*2];
        if(!(immersion>0))continue;
        const k=i*4,vx=actors[k+2],vz=actors[k+3],speed=Math.hypot(vx,vz);
        if(speed<2)continue;
        const intensity=Math.min(1,(speed-2)/24)*immersion;
        disturb(actors[k]-vx*remainder,actors[k+1]-vz*remainder,intensity*(i===4?.12:.23));
      }
      if(life<=0)continue;
      changed=true;
      life-=STEP;
      if(life<=0){clear();return true;}
      tick();
    }
    if(changed)encode();
    return changed;
  }
  return {pixels,reset,advance,disturb};
}
