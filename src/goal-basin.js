export const plateWidth=6.94, plateHeight=2.9, corner=.34, thickness=1.18;
export const cells=193, spacing=.1, span=(cells-1)*spacing;
const step=1/90, speed=22.5;
export const maxDrops=1280;
export const fallTime=.2;

// Signed depth of the underside. Match entry velocity across the transition
// from free fall to a damped buoyancy spring around the resting draft.
export function draft(age,velocity=speed){
  if(age<0)return velocity*age*(1+age/(2*fallTime));
  const rest=.24;
  return rest+Math.exp(-5*age)*((velocity-5*rest)/17*Math.sin(17*age)-rest*Math.cos(17*age));
}

export function createBasin(){
  const count=cells*cells;
  let height=new Float32Array(count),previous=new Float32Array(count);
  const foam=new Float32Array(count),pixels=new Uint8Array(count*4);
  const rim=[],drops=[],drag=new Float32Array(count);
  let frame=0,seed;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const index=(x,y)=>Math.round((y+span/2)/spacing)*cells+Math.round((x+span/2)/spacing);
  // Distribute the swept volume over a narrow strip outside the rounded hull.
  // Uneven outflow breaks up the crest without changing the total volume.
  let weight=0;
  seed=3761;
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
    const x=i*spacing-span/2,y=j*spacing-span/2;
    const edge=Math.min(i,j,cells-1-i,cells-1-j);
    drag[j*cells+i]=.973*Math.min(1,.7+edge*.025);
    const dx=Math.max(0,Math.abs(x)-plateWidth/2+corner);
    const dy=Math.max(0,Math.abs(y)-plateHeight/2+corner);
    const r=Math.hypot(dx,dy),d=r-corner;
    if(d<0||d>.7)continue;
    const w=Math.sin(Math.PI*d/.7)*(.48+random());
    rim.push({x,y,nx:Math.sign(x)*dx/r,ny:Math.sign(y)*dy/r,k:j*cells+i,w});
    weight+=w;
  }
  const area=plateWidth*plateHeight-(4-Math.PI)*corner**2;
  const gain=area/(spacing*spacing*weight);

  function reset(){
    frame=0;seed=4921;drops.length=0;
    height.fill(0);previous.fill(0);foam.fill(0);
    pixels.fill(128);
    for(let i=2;i<pixels.length;i+=4)pixels[i]=0;
  }

  function tick(velocity){
    const from=frame*step,to=++frame*step;
    const displacement=draft(to,velocity)-draft(from,velocity);
    for(const p of rim){
      const push=p.w*gain*displacement;
      height[p.k]+=push;
      previous[p.k]+=push;
      if(push<=.06||random()>.145||drops.length>=maxDrops)continue;
      const v=Math.sqrt(push)*12;
      const drift=(random()-.5)*v,jet=v*(.6+random());
      drops.push({x:p.x,y:p.y,z:Math.max(0,height[p.k]),vx:p.nx*jet-p.ny*drift,
        vy:p.ny*jet+p.nx*drift,vz:v*(.35+random()),size:.012+.066*random()**3});
    }
    for(let i=drops.length-1;i>=0;i--){
      const p=drops[i];
      p.x+=p.vx*step;p.y+=p.vy*step;p.vz-=24*step;p.z+=p.vz*step;
      const outside=Math.max(Math.abs(p.x),Math.abs(p.y))>=span/2-spacing;
      const k=index(p.x,p.y);
      if(outside||p.vz<0&&p.z<=height[k]){
        if(!outside){height[k]-=p.size*.45;foam[k]=1;}
        drops.splice(i,1);
      }
    }
    // Wave equation, c*dt/dx=.59 (below the 2D stability limit of 1/sqrt(2)).
    for(let j=1;j<cells-1;j++)for(let k=j*cells+1;k<(j+1)*cells-1;k++){
      const h=height[k],lap=height[k-1]+height[k+1]+height[k-cells]+height[k+cells]-4*h;
      const v=(h-previous[k])*drag[k]+.35*lap;
      previous[k]=h+v;
      foam[k]=Math.max(.963*foam[k],Math.min(1,Math.abs(v)*6+Math.max(0,h-.09)*1.17));
    }
    [height,previous]=[previous,height];
  }

  function advance(age,velocity=speed){
    // Emit the first spray on the slam frame, even just inside a solver step.
    const target=age<0?0:Math.max(1,Math.floor(age/step));
    if(frame>=target)return false;
    while(frame<target)tick(velocity);
    for(let k=cells;k<count-cells;k++){
      const o=k*4;
      pixels[o]=128+Math.round(110*Math.max(-1,Math.min(1,height[k+1]-height[k-1])));
      pixels[o+1]=128+Math.round(110*Math.max(-1,Math.min(1,height[k+cells]-height[k-cells])));
      pixels[o+2]=Math.round(255*foam[k]);
      pixels[o+3]=128+Math.round(112*Math.max(-1,Math.min(1,height[k])));
    }
    return true;
  }
  reset();
  return {advance,reset,pixels,drops,get height(){return height;}};
}
