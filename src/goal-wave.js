import {impact,flip,change,exit,duration,goalSequence} from './goal-sequence.js';

const {PI,sin,cos,min,max,pow}=Math;
const unit=v=>max(0,min(1,v));
const ease=v=>{v=unit(v);return v*v*(3-2*v);};
const tau=2*PI;
const ink='#041333',ice='#a5fbff',acid='#edff17';

// Use a separate deterministic spray pattern. Drawing extra frames must
// never advance the match's random source.
function pattern(count){
  let seed=3819;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  return Array.from({length:count},()=>({u:rand(),v:rand(),a:rand()*tau,r:rand(),z:rand()}));
}

function ellipse(c,x,y,rx,ry,color,angle=0){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);c.fill();
}

function gradient(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}

// Bake the refraction ridges once at low resolution, then drift them
// under the crest instead of evaluating water noise per screen pixel.
function caustics(){
  const tile=document.createElement('canvas');
  const n=320;tile.width=tile.height=n;
  const c=tile.getContext('2d'),image=c.createImageData(n,n);
  for(let i=0;i<n*n;i++){
    const x=(i%n)/n*tau,y=Math.floor(i/n)/n*tau;
    const a=sin(5*x+2*sin(3*y)+sin(4*x-2*y));
    const b=cos(6*y+1.6*sin(3*x+y)+sin(2*x-5*y));
    const light=pow(1-min(1,Math.abs(a+b+.32*sin(9*x+7*y))),6);
    const j=i*4;
    image.data[j]=102;image.data[j+1]=image.data[j+2]=255;
    image.data[j+3]=12+light*99+22*(1+a);
  }
  c.putImageData(image,0,0);
  return tile;
}

function breaker(c,w,h,t,foam,tile){
  const crest=x=>h*(1.31-1.67*min(1,t/.64)+.095*sin(5*x+t*3)+.048*sin(13*x-t*4)+.022*cos(29*x+t*9)+.011*sin(63*x));
  const size=min(w,h);
  c.save();
  c.beginPath();c.moveTo(0,h);
  for(let i=0;i<=120;i++)c.lineTo(w*i/120,crest(i/120));
  c.lineTo(w,h);c.closePath();c.clip();
  c.fillStyle=gradient(c,0,h,['#00daca','#007bbd','#02458e','#031f61']);
  c.fillRect(0,0,w,h);
  c.save();c.scale(size/320,size/320);
  c.translate(25*sin(t*.71),-24*t);
  c.fillStyle=tile;c.fillRect(-60,0,320*w/size+120,320*h/size+130);
  c.restore();c.restore();
  if(t>.75)return;
  for(let j=3;j>=0;j--){
    c.beginPath();
    for(let i=0;i<=160;i++){
      const u=i/160;
      c.lineTo(u*w,crest(u)+size*(.025*j*j+.012*sin(51*u+j+7*t)));
    }
    c.lineWidth=size*[.085,.15,.13,.082][j];
    c.strokeStyle=['#eaffff','#69f8ff','#00b9e7','#007eb890'][j];c.stroke();
  }
  for(const p of foam){
    const x=p.u*w,y=crest(p.u)+size*(p.v-.42)*(.1+p.r*.25);
    ellipse(c,x,y,size*(.004+.026*p.z),size*(.002+.016*p.z),
      p.v<.5?'#ffffffdd':'#baffff88',p.a+t);
  }
}

function burst(c,w,h,age,drops){
  const u=unit(age/1.48);
  if(u===0||u===1)return;
  const spread=1-pow(1-u,4),s=min(w,h);
  const scale=min(w/810,h/572);
  c.save();c.translate(w/2,h/2);
  for(let i=0;i<4;i++){
    const r=spread*(1-i*.11);
    c.globalAlpha=(1-u)*.55;c.strokeStyle=i%2?'#0071ba':'#baffff';
    c.lineWidth=s*(.024-i*.005);c.beginPath();
    c.ellipse(0,0,w*(.19+.45*r),h*(.1+.61*r),0,0,tau);c.stroke();
  }
  // Jets leave the edges of the plate before breaking up into beads.
  for(const p of drops){
    const x=cos(p.a)*w,y=sin(p.a)*h;
    const reach=spread*(.09+.48*p.u);
    const radius=scale/max(Math.abs(cos(p.a))/338,Math.abs(sin(p.a))/126);
    const sx=radius*cos(p.a),sy=radius*sin(p.a);
    const dx=sx+x*reach,dy=sy+y*reach+h*u*u*.28;
    const r=s*(.002+.018*p.r*p.r)*(1-.5*u);
    const a=Math.atan2(y,x);
    c.globalAlpha=(1-ease((u-.36)/.64))*(.62+.38*p.z);
    if(p.v<.2&&u<.52){
      const k=ease(u/.52);
      c.beginPath();c.moveTo(sx*(1-k)+dx*k,sy*(1-k)+dy*k);
      c.quadraticCurveTo(dx-x*.04-y*.03,dy-y*.04+x*.018,dx,dy);
      c.lineCap='round';c.lineWidth=r*4*(1-k)+1;c.strokeStyle='#55f6ff';c.stroke();
      c.lineWidth=r*1.6*(1-k)+.5;c.strokeStyle='white';c.stroke();
    }
    ellipse(c,dx,dy,r*(1+2*(1-spread)),r,p.v<.63?'#eeffff':'#55eaff',a);
    if(p.r>.7)ellipse(c,dx-r*.28,dy-r*.28,r*.44,r*.33,'white');
  }
  c.restore();
}

function plate(c,w,h,g,labels,reduced){
  const t=g.time,age=t-impact;
  if(t<.68)return;
  c.save();
  const scale=min(w/810,h/572);
  const fall=unit((t-.68)/(impact-.68));
  const y=reduced?0:age<0?-(h*.5+scale*174)*(1-fall*fall): -26*scale*Math.abs(sin(age*15))*Math.exp(-age*7);
  c.translate(w/2,h/2+y);
  c.scale(scale,scale*(reduced||age<0?1:1-.125*cos(age*21)*Math.exp(-age*8)));
  if(reduced)c.globalAlpha*=ease(fall);
  function box(x,y,w,h,r,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function text(str,x,y,size,color,width,race=true){
    c.font=race?`italic 900 ${size}px Race,Archivo,sans-serif`:`900 ${size}px Archivo,sans-serif`;
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
    c.fillText(str,x,y,width);
  }
  box(-347,-118,694,288,34,'#00184066');
  box(-347,-141,694,294,34,ink);
  box(-344,-144,688,285,32,gradient(c,-144,285,['#ffffff','#86f7ff','#238cbe','#a8f4ff']));
  box(-337,-136,674,270,27,ink);
  for(let i=0;i<2;i++){
    const x=i?160:-160,active=i===g.side;
    const colors=i?['#ff715c','#f82354','#a20846']:['#29baff','#1064f6','#092aaf'];
    box(x-145,-119,290,236,16,gradient(c,-119,236,colors));
    box(x-133,-110,266,3,1,'#ffffff75');
    const changed=t>=change,delta=t-change;
    const fold=active&&!reduced?ease((t-flip)/.20)-ease(delta/.22):0;
    const pop=active&&!reduced&&changed?.22*sin(14*delta)*Math.exp(-delta*4):0;
    c.save();c.translate(x,-16);c.scale(1+pop,1-fold+pop);
    const n=(changed?g.after:g.before)[i];
    text(n,0,8,186,'#00144988',236);
    text(n,0,0,186,active&&changed?acid:'white',236);
    c.restore();
    box(x-145,-23,290,4,0,'#000b3540');
    for(const edge of [-145,134]){
      box(x+edge,-34,11,26,3,ink);
      box(x+edge+2,-30,7,18,2,gradient(c,-30,18,[ice,'#147196','#043160']));
    }
    box(x-145,70,290,47,[0,0,16,16],'#010e3ba8');
    text(labels[i].toUpperCase(),x,94,26,'white',246,false);
    if(active&&changed){
      box(x-89,127,178,6,3,acid);
      if(!reduced&&delta<.44){
        c.save();c.globalAlpha=.6*(1-ease(delta/.44));
        box(x-145,-119,290,236,16,'#ffffffaa');c.restore();
      }
    }
  }
  for(const y of [-38,-4])ellipse(c,0,y,7,7,ice);
  if(t>=change){
    const f=reduced?1:1-pow(1-unit((t-change)/.22),3);
    c.save();c.translate(0,-195);c.scale(f,f);c.rotate(-.048);
    c.font='italic 900 91px Race,Archivo,sans-serif';
    const span=min(245,c.measureText(labels[2].toUpperCase()).width*.5);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.translate(span,0);
      for(let j=-1;j<=1;j++){
        c.save();c.rotate(j*.27);
        box(18,-4,j?40:76,8,4,j?'white':acid);c.restore();
      }
      c.restore();
    }
    text(labels[2].toUpperCase(),0,7,91,ink,490);
    text(labels[2].toUpperCase(),0,0,91,acid,490);
    c.restore();
  }
  c.restore();
}

export function createGoalWave(canvas,sound,labels){
  const c=canvas.getContext('2d'),seq=goalSequence(),spray=pattern(650);
  let tile;
  function reset(){canvas.hidden=true;seq.reset();}
  return {
    reset,start:seq.start,
    get score(){return seq.score;},
    update(m,dt,reduce){
      const g=seq.tick(m,dt,sound);
      if(!g){
        if(!canvas.hidden)canvas.hidden=true;
        return null;
      }
      const scale=min(devicePixelRatio,1440/max(innerWidth,innerHeight));
      const w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      if(canvas.hidden)canvas.hidden=false;
      c.clearRect(0,0,w,h);
      const t=g.time;
      canvas.style.opacity=String(1-ease((t-exit)/(duration-exit)));
      c.globalAlpha=reduce?ease(t/.45):1;
      if(reduce){c.fillStyle='#063976';c.fillRect(0,0,w,h);}
      else{
        tile??=c.createPattern(caustics(),'repeat');
        breaker(c,w,h,t,spray,tile);
        burst(c,w,h,t-impact,spray);
      }
      plate(c,w,h,g,labels,reduce);
      return g;
    }
  };
}
