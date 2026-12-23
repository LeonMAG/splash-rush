import * as THREE from 'three';
import {compactResort} from './optimizer.js';
export {resortReady} from './optimizer.js';

// The pool is 28 × 44 metres. In each bank's local coordinates, u runs
// along the wall and d increases away from the pool. Everything below is
// generated once and baked into a few vertex-coloured meshes.
export function createResort(scene) {
  const group = new THREE.Group();
  group.name = 'Bahía · estadio y costa';
  scene.add(group);

  const PI = Math.PI, TAU = 2*PI;
  const {sin,cos} = Math;
  let seed = 0x7d27201;
  const rnd = () => {seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296};
  const pick = a => a[Math.floor(rnd()*a.length)];
  const navy=0x102961, deep=0x13245a, dark=0x13214a, indigo=0x3c44cd,
    blue=0x1465f8, sea=0x08d8dc, cyan=0x21cef4, ice=0xb6f8ff, white=0xfffdf3,
    chalk=0xe7f4ff, steel=0x799ab9, coral=0xff4353, pink=0xf91c70,
    mango=0xffad25, lime=0xd7fc38, sun=0xffe041, sand=0xf2d6ae;
  const palette = new Map();
  function rgb(col) {
    if (!palette.has(col)) palette.set(col, new THREE.Color(col).toArray());
    return palette.get(col);
  }
  function batch(){return {p:[],c:[],uv:[]}}
  const stat=batch(), vivid=batch(), signage=batch(), cloth=batch(), clouds=batch(), shade=batch(), audience=batch();
  const movement=[];
  let qx=0,qz=-1, out=stat;
  const frame=(x,z)=>{qx=x;qz=z};
  const pos=(u,y,d)=>[-qz*u+qx*d,y,qx*u+qz*d];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const unit=a=>mul(a,1/(Math.hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function tri(a,b,c,col,cl2=col,cl3=col) {
    out.p.push(...a,...b,...c);
    out.c.push(...rgb(col),...rgb(cl2),...rgb(cl3));
  }
  function quad(a,b,c,d,col,clTop=col) {
    tri(a,b,c,col,col,clTop); tri(a,c,d,col,clTop,clTop);
  }
  function box(u,y,d,w,h,l,col,top=col){
    let a=u-w/2,b=u+w/2,i=y-h/2,j=y+h/2,r=d-l/2,s=d+l/2;
    const A=pos(a,i,r),B=pos(b,i,r),C=pos(b,i,s),D=pos(a,i,s),
          E=pos(a,j,r),F=pos(b,j,r),G=pos(b,j,s),H=pos(a,j,s);
    quad(A,B,F,E,col);quad(B,C,G,F,col);quad(C,D,H,G,col);quad(D,A,E,H,col);
    quad(E,F,G,H,top);quad(A,D,C,B,col);
  }
  // Polygonal tubes with independent radii, also used for poles and palms.
  function tube(a,b,r,s,col,n=6,cap=false) {
    const v=unit(sub(b,a)), h=unit(cross(v,Math.abs(v[1])>.9?[0,0,1]:[0,1,0])), w=cross(v,h);
    let lastA=add(a,mul(h,r)),lastB=add(b,mul(h,s));
    for(let i=1;i<=n;i++){
      const t=TAU*i/n,k=add(mul(h,cos(t)),mul(w,sin(t)));
      const nextA=add(a,mul(k,r)),nextB=add(b,mul(k,s));
      if(s>0)quad(lastA,nextA,nextB,lastB,col);
      else tri(lastA,nextA,b,col);
      if(cap) {tri(a,nextA,lastA,col); if(s>0)tri(b,lastB,nextB,col)}
      lastA=nextA;lastB=nextB;
    }
  }
  const ico=new THREE.IcosahedronGeometry(1,0), smooth=new THREE.IcosahedronGeometry(1,1);
  function blob(u,y,d,w,h,l,col,high=false) {
    const pts=(high?smooth:ico).attributes.position.array;
    for(let i=0;i<pts.length;i+=3) {
      out.p.push(...pos(u+pts[i]*w,y+pts[i+1]*h,d+pts[i+2]*l));out.c.push(...rgb(col));
    }
  }
  function shadow(u,y,d,w,l){
    const was=out;out=shade;
    for(let i=0;i<12;i++){
      let a=i*TAU/12,b=a+TAU/12;
      tri(pos(u,y,d),pos(u+w*sin(a),y,d+l*cos(a)),pos(u+w*sin(b),y,d+l*cos(b)),0x233d67);
    }
    out=was;
  }
  // Single 4:1 atlas with separate gutters. Only the opaque signage uses it.
  function paintAtlas(){
    const c=document.createElement('canvas');c.width=1024;c.height=512;
    const pen=c.getContext('2d');
    for(let i=0;i<4;i++){
      pen.save();pen.translate(0,i*128);
      pen.beginPath();pen.rect(0,0,1024,128);pen.clip();
      const colors=[['#101b54','#187aff','#ceff28'],['#e91c62','#ff6549','#fff658'],
                    ['#163dba','#04bfe9','#fbff51'],['#101d4c','#3d42c7','#1eeeea']][i];
      const grad=pen.createLinearGradient(0,0,1024,70);
      grad.addColorStop(0,colors[0]);grad.addColorStop(1,colors[1]);pen.fillStyle=grad;
      pen.fillRect(0,0,1024,128);
      pen.fillStyle=colors[2];
      if(i>=2){
        // Repeating crest of the two squads, visible without small text.
        for(let k=0;k<12;k++){
          pen.save();pen.translate(k*96-24,0);
          pen.fillStyle=k%2===0?colors[2]:'#ffffff';
          pen.globalAlpha=.52+.44*Math.cos(.82*k);
          pen.beginPath();pen.moveTo(-2,120);pen.lineTo(58,8);pen.lineTo(89,8);
          pen.lineTo(38,120);pen.closePath();pen.fill();pen.restore();
        }
        pen.save();pen.translate(512,64);
        pen.fillStyle='#102868';pen.beginPath();pen.arc(0,0,85,0,TAU);pen.fill();
        pen.strokeStyle='#fff';pen.lineWidth=12;
        for(let k=0;k<3;k++){
          pen.beginPath();pen.moveTo(-60,-15+19*k);pen.bezierCurveTo(-20,-59+19*k,14,18+19*k,60,-26+19*k);pen.stroke();
        }
        pen.restore();pen.restore();continue;
      }
      for(const x of [6,54,102,850,898,946]){
        pen.beginPath();pen.moveTo(x,7);pen.lineTo(x+31,7);pen.lineTo(x+73,64);
        pen.lineTo(x+31,121);pen.lineTo(x,121);pen.lineTo(x+40,64);pen.closePath();pen.fill();
      }
      pen.translate(512,64);pen.transform(1,0,-.21,1,0,0);
      pen.fillStyle='#fff';pen.font='1000 91px Arial Black, Arial, sans-serif';
      pen.lineWidth=3;pen.strokeStyle='#fff';pen.textAlign='center';pen.textBaseline='middle';
      const text='SPLASH RUSH';
      pen.strokeText(text,0,4,625);pen.fillText(text,0,4,625);pen.restore();
    }
    const tex=new THREE.CanvasTexture(c);
    tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
    return tex;
  }
  function board(u,y,d,w,h,style) {
    const a=pos(u-w/2,y-h/2,d),b=pos(u+w/2,y-h/2,d),c=pos(u+w/2,y+h/2,d),e=pos(u-w/2,y+h/2,d);
    signage.p.push(...a,...b,...c,...a,...c,...e);
    const v=1-(style+1)*.25+.006,top=1-style*.25-.006;
    signage.uv.push(0,v,1,v,1,top,0,v,1,top,0,top);
  }
  function parapet(u,len,d,team) {
    const accent=team===1?coral:blue, second=team===1?mango:cyan;
    box(u,-.28,d+.32,len,1.51,.64,deep);
    box(u,.505,d+.34,len,.17,.72,white);
    box(u,.59,d+.345,len,.15,.41,accent);
    box(u,.34,d-.01,len,.06,.035,ice);
    const n=Math.max(2,Math.round(len/2.6)),step=len/n;
    for(let i=0;i<n;i++){
      const x=u-len/2+step*(i+.5);
      box(x,.24,d+.032,step-.04,.38,.102,i%2?accent:navy);
      box(x,.591,d+.35,step-.045,.18,.46,i%2?accent:second);
      if(i%2===0) {
        for(let j=-1;j<2;j++){
          const a=x+j*.27;
          quad(pos(a-.13,.09,d-.03),pos(a+.015,.09,d-.03),pos(a+.18,.4,d-.03),pos(a+.035,.4,d-.03),second);
        }
      }
    }
  }

  // Crowd figures share one mesh even though their clothes and poses vary.
  const tops=[0x026dce,0x04c9dc,coral,0xf5f8ff,sun,0xe5feeb,0x6948cc,pink,navy,lime];
  const skin=[0xffcf9a,0xffb57d,0xad6247,0x683824,0xf8a17c,0xcf7f54];
  function spectator(u,y,d) {
    const k=.83+.33*rnd(),shirt=pick(tops),face=pick(skin),hat=rnd()<.42;
    const cap=hat?pick(tops):pick([0x59322e,0x391f2c,0xefaf48,0x202542]);
    const neck=y+.68*k,prev=out,start=audience.p.length;
    const wave=rnd()<.42,sign=rnd()<.5?1:-1;
    out=audience;
    tube(pos(u,y-.03,d),pos(u,y+.19*k,d),.151*k,.167*k,navy,5);
    tube(pos(u,y+.12*k,d),pos(u,neck,d-.06),.17*k,.228*k,shirt,6,true);
    blob(u,neck+.157*k,d-.08,.175*k,.206*k,.173*k,face);
    if(rnd()<.9)blob(u,neck+.266*k,d-.06,.185*k,.125*k,.183*k,cap);
    if(hat)box(u,neck+.217*k,d-.243,.26,.034,.145,cap);
    for(const dir of [-1,1]){
      const armUp=wave&&(dir===sign||rnd()<.29);
      const hand=armUp?pos(u+dir*(.27+rnd()*.16),neck+.26+rnd()*.22,d-.19):
                      pos(u+dir*.17,neck-.33*k,d-.255);
      const shoulder=pos(u+dir*.16*k,neck-.103*k,d-.036);
      const elbow=pos(u+dir*.26*k,neck+(armUp?.104:-.265)*k,d-.123);
      tube(shoulder,elbow,.101*k,.073*k,shirt,4);
      tube(elbow,hand,.076*k,.061*k,face,4,true);
    }
    const phase=u*.68+d*.32,amount=wave?.18:.055;
    for(let i=start;i<audience.p.length;i+=3)movement.push(phase,amount*Math.min(1,Math.max(0,(audience.p[i+1]-y)*2.8)));
    out=prev;
  }
  function stand(u,d,len,rows,team,roof=true) {
    const tint=team?coral:blue,trim=team?mango:cyan;
    const base=1.48;
    // Concrete risers, dark seat band and scattered spectators.
    for(let j=0;j<rows;j++){
      const top=base+j*.61,depth=d+j*.94;
      box(u,(top+.4)/2,depth,len,top-.4,.965,j%2?navy:deep,0x5276aa);
      const n=Math.floor(len/.64);
      for(let i=0;i<n;i++) {
        const a=(i+.5)/n;
        if(Math.abs(a-.5)<.055||rnd()<.09)continue;
        spectator(u+(a-.5)*len+.11*(rnd()-.5),top,depth+.08);
      }
      box(u,top+.011,depth,len*.092,.055,.953,chalk);
      box(u,top+.313,depth+.2,len*.092,.12,.43,steel);
      box(u,top+.373,depth+.2,len*.092,.027,.43,chalk);
    }
    box(u,1.065,d-.598,len+.16,1.31,.27,navy);
    box(u,1.75,d-.596,len+.21,.13,.31,trim);
    const b=Math.max(1,Math.round(len/8));
    for(let i=0;i<b;i++)board(u+len*((i+.5)/b-.5),1.11,d-.742,len/b-.12,.99,((b===1||i===(qx>0?1:0))?2:0)+team);
    for(const side of [-1,1]) {
      const px=u+side*(len/2+.06);
      tube(pos(px,1.7,d-.4),pos(px,rows*.61+1.92,d+rows*.94-.46),.055,.055,white);
      for(let j=0;j<=rows;j++) tube(pos(px,.47,d+j*.94-.42),pos(px,1.73+.61*j,d+j*.94-.42),.047,.047,steel,4);
    }
    out=shade;
    quad(pos(u-len*.5,.459,d-.72),pos(u+len*.5,.459,d-.72),
         pos(u+len*.5+.52,.459,d-1.42),pos(u-len*.5+.53,.459,d-1.42),0x1c4179);
    out=stat;
    if(!roof)return;
    const height=base+rows*.61+2.42,back=d+rows*.94-.15,front=d-.96;
    for(const side of [-1,1]){
      const x=u+side*(len/2-.23);
      tube(pos(x,.43,back+.4),pos(x,height+1.5,back),.16,.11,white,8);
      tube(pos(x,height-1.6,back),pos(x,height+.8,front),.078,.06,steel);
      tube(pos(x,height+1.45,back),pos(x,height+.8,front),.033,.033,white);
    }
    // Tensioned fabric canopy, scalloped edge and underside piping.
    const N=16;
    function sail(i,j){
      const t=i/N,s=j/3;
      return pos(u+len*(t-.5)*1.055,height+.79*Math.pow(2*t-1,2)-.33*sin(PI*s)+.29*s,
                 front+(back-front)*s+.45*sin(t*PI)*(1-s));
    }
    for(let i=0;i<N;i++){
      const color=i<2||i>N-3?trim:i%4<2?tint:(team?0xff654b:0x187ef7);
      for(let j=0;j<3;j++)quad(sail(i,j),sail(i+1,j),sail(i+1,j+1),sail(i,j+1),color);
      const a=sail(i,0),b=sail(i+1,0);
      quad(add(a,[0,-.18,0]),add(b,[0,-.18,0]),b,a,white);
      if(i%4===0)tube(a,sail(i,3),.038,.032,white,4);
    }
  }

  function palm(u,d,h,sway=1,base=.44){
    const shift=(.7+rnd()*1.32)*sway,tilt=(rnd()-.55)*1.17;
    const trunk=t=>pos(u+shift*t*(1.85-.85*t),base+h*t,d+tilt*t*t);
    const r=h*.031;
    for(let i=0;i<9;i++){
      const s=i/9,t=(i+1)/9;
      tube(trunk(s),trunk(t),r*(1.04-.42*s),r*(.94-.42*t),i%2?0xa35d3f:0xc78750,7);
    }
    const cx=u+shift,cz=d+tilt,cy=base+h;
    for(let i=0;i<3;i++)blob(cx+.22*cos(i*2),cy-.19,cz+.22*sin(i*2),.2,.23,.2,0x75492f);
    const offset=rnd()*TAU;
    for(let i=0;i<12;i++){
      const angle=offset+i*2.39996,dx=cos(angle),dz=sin(angle);
      const upper=i>=7,reach=h*(.34+.13*rnd())*(upper?.74:1);
      const w=reach*(.135+.04*rnd()),rise=upper?.53:.34,fall=upper?.24:.58;
      const a=upper?pick([0x88ca34,0x55cf57,0x94d947]):pick([0x09905b,0x10ac67,0x38bf54]);
      const b=upper?0x37ad48:pick([0x087352,0x0b9863,0x108756]);
      function leaf(t,side){
        const half=side*w*Math.pow(Math.sin(t*PI),.64);
        const length=reach*t;
        return pos(cx+dx*length-dz*half,cy+reach*(rise*sin(PI*t*.84)-fall*t*t)-Math.abs(half)*.54,cz+dz*length+dx*half);
      }
      for(let j=0;j<5;j++){
        const s=j/5,t=(j+1)/5;
        // Tapered notches along both sides of each curved frond.
        for(const sign of [-1,1]){
          const A=leaf(s,0),B=leaf(t,0),C=leaf(Math.min(1,t+.045),sign),D=leaf(Math.min(1,s+.072),sign*(j%2?.86:1));
          const col=sign>0?a:b;
          if(j===0)tri(A,B,C,col);
          else if(j===4)tri(A,B,D,col);
          else quad(A,B,C,D,col);
        }
      }
    }
    if(base<.6)shadow(u+.18,base+.009,d-.05,1.42,.78);
  }
  function planter(u,d,w,l){
    box(u,.76,d,w,.76,l,0xe3edeb,0xb89c75);box(u,1.136,d,w+.13,.14,l+.1,white);
    for(let j=0;j<w*1.25;j++){
      const a=u+(rnd()-.5)*w*.87,b=d+(rnd()-.5)*l*.69;
      blob(a,1.17,b,.56+rnd()*.41,.37+rnd()*.48,.6,pick([0x128665,0x37b750,0x63c945,0x1d9a64]));
      if(rnd()<.42)blob(a+.12,1.62,b-.08,.37,.22,.46,pick([coral,pink,mango]));
    }
  }
  function umbrella(u,d,col,h=3.12,r=1.84){
    const base=.435;
    tube(pos(u,base,d),pos(u,h+.08,d),.052,.049,white);
    tube(pos(u,base,d),pos(u,.64,d),.35,.28,chalk,8,true);
    const edge=(t,y)=>pos(u+cos(t)*r,y,d+sin(t)*r);
    const tip=pos(u,h,d);
    for(let i=0;i<12;i++){
      const t=TAU*i/12,j=t+TAU/12,A=edge(t,h-.61),B=edge(j,h-.61);
      const c=(i%2?white:col);
      tri(tip,A,B,c);
      quad(edge(t,h-.77),edge(j,h-.77),B,A,c);
    }
    blob(u,h+.055,d,.115,.11,.115,white);
    shadow(u+.25,base+.013,d-.22,r*.89,r*.73);
  }
  function lounger(u,d,col) {
    box(u,.69,d,.9,.13,1.67,white);
    box(u,.786,d,.78,.08,1.51,col);
    for(const s of [-1,1]){
      tube(pos(u+s*.39,.46,d-.72),pos(u+s*.39,.68,d+.54),.05,.05,steel,4);
      tube(pos(u+s*.39,.46,d+.72),pos(u+s*.39,.68,d-.54),.05,.05,steel,4);
    }
    quad(pos(u-.425,.77,d+.54),pos(u+.425,.77,d+.54),pos(u+.425,1.36,d+1.07),pos(u-.425,1.36,d+1.07),white);
    shadow(u+.09,.452,d,.57,1.03);
  }
  function flag(u,d,h,col,side=1) {
    const top=pos(u,h,d);
    tube(pos(u,.45,d),top,.079,.049,white,6);
    blob(u,h+.05,d,.094,.1,.094,lime);
    tube(pos(u,.43,d),pos(u,.74,d),.28,.19,navy,7,true);
    const old=out;out=cloth;
    function pt(i,j) {
      let a=i/6;
      return pos(u+side*(.04+2.25*a),h-.05-j*.47-.22*a*a,d+.14*sin(a*7));
    }
    for(let i=0;i<6;i++)for(let j=0;j<3;j++)
      quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),i===0?white:j===2?lime:col);
    out=old;
  }
  function lights(u,d,h) {
    tube(pos(u,.43,d),pos(u,h,d),.18,.117,steel,8);
    box(u,h,d,3.98,1.42,.35,navy);
    box(u,h+.76,d,4.04,.13,.43,white);
    for(let i=0;i<6;i++)for(let j=0;j<2;j++){
      out=vivid;
      box(u+(i-2.5)*.64,h+(j-.5)*.63,d-.204,.54,.48,.082,j?white:ice);
      out=stat;
    }
  }

  // A low illuminated pool-side rail and walkable terrace. No geometry crosses
  // the playing area, including both 10.8 m wide goal openings.
  for(const s of [-1,1]){
    frame(s,0);
    box(0,-.31,26.8,44,1.48,24.38,sand,0xf5dfbd);
    box(0,.438,14.95,44,.018,.56,white);
    box(0,.442,15.43,44,.02,.22,0x76dce2);
    for(let i=-21;i<=21;i+=2)box(i,.439,15.99,.022,.017,2,0xcdbeaa);
    parapet(-11,22,14,s===1?1:0);parapet(11,22,14,s===1?0:1);
    // Two crowd blocks separated by the officials' lane.
    stand(-10.2,17.92,16.75,5,s===1?1:0);
    stand(10.2,17.92,16.75,5,s===1?0:1);
    planter(0,19,3.22,2.1);
    palm(.1,19.1,7.23,s,1.15);
    for (const i of [-1,1]){
      planter(i*20.55,18.95,3.12,2.72);
      palm(i*20.47,18.87,8.52+rnd()*1.4,-i,1.12);
      flag(i*19.56,16.46,5.3,(s*i>0?blue:coral),-i);
      lights(i*18.6,23.2,11.8);
      for(let j=0;j<3;j++)flag(i*(4+j*5.2),22.85,8.38+.17*j,pick([coral,lime,sea,blue]),s);
    }
  }
  for(const s of [-1,1]){
    frame(0,s);
    // Beyond each opening the tiled deck drops down into the goal recess.
    box(0,-1.7,30.6,78,1.1,17.2,deep);
    box(0,-.31,32.5,78,1.48,13,sand,0xf5dfbd);
    for(const k of [-1,1]){
      box(k*22.2,-.31,24,33.6,1.48,4,sand,0xf5dfbd);
      parapet(k*10.04,9.28,22,s===-1?1:0);
      box(k*9.98,.439,22.94,9.1,.018,.54,white);
      box(k*9.98,.44,23.38,9.1,.018,.18,0x76dce2);
      if(s===-1){
        planter(k*11.87,25.24,3.96,2);
        palm(k*12.01,25.63,7.13+rnd()*.94,k,1.17);
        flag(k*8.15,24.66,6.17,k===-1?coral:blue,k);
        // Spare rings on the low lifeguard rail.
        const x=k*6.63;
        for(const o of [-1,1])tube(pos(x+o*.5,.436,24.05),pos(x+o*.5,1.86,24.05),.058,.058,steel);
        tube(pos(x-.54,1.68,24.05),pos(x+.54,1.68,24.05),.06,.06,steel);
        for(let j=0;j<16;j++){
          const point=t=>pos(x+.47*cos(t),1.26+.47*sin(t),23.94);
          tube(point(j*PI/8-.012),point((j+1)*PI/8+.012),.126,.126,j%4?coral:white,6);
        }
        stand(k*19.98,28.27,10.36,4,k>0?0:1,false);
        lights(k*23.9,32.26,10.4);
      }else{
        // Deliberately low foreground for the chase camera.
        for(let j=0;j<3;j++)lounger(k*(7.55+j*2.5),24.38,j%2?cyan:coral);
      }
    }
  }

  frame(0,-1);
  // A terraced beach club with a central graphic and a pair of roof bars.
  box(0,1.98,33,23,3.1,8.35,0xd7e9f4);
  box(0,2.38,28.75,22.64,1.95,.36,0x126799);
  for(let i=-5;i<=5;i++)box(i*2.15,2.15,28.46,.21,2.48,.41,white);
  box(0,3.62,32.65,24.32,.56,9.78,white);
  box(0,3.36,27.75,24.37,.13,.22,cyan);
  box(0,3.99,28.03,24.1,.39,.38,ice);
  for(const k of [-1,1]){
    umbrella(k*8.46,30.23,k<0?mango:cyan,6.43,2.33);
    // White-rimmed rooftop pennant masts flank the main sign.
    tube(pos(k*5.61,3.74,30),pos(k*6.66,8.8,30),.21,.115,chalk,7);
    tube(pos(k*5.61,3.74,30),pos(k*4.82,7.15,30),.14,.11,steel,7);
    flag(k*10.83,32.14,8.4,k>0?pink:blue,k);
    planter(k*8.32,27.24,5.27,1.26);
    for(let i=0;i<2;i++)palm(k*(10.3+i*5.9),36.5+i*1.1,8.6+rnd()*3,k);
  }
  box(0,6.11,29.9,12.2,3.15,.84,navy);
  box(0,6.11,29.43,11.92,2.84,.17,indigo);
  board(0,6.09,29.326,11.7,2.56,0);
  box(0,7.73,29.93,12.32,.16,.99,white);
  box(0,4.52,29.93,12.28,.14,.95,lime);
  for(let i=-4;i<=4;i++)box(i*1.28,7.92,29.93,.77,.24,.55,dark);
  for(let i=-4;i<=4;i++){out=vivid;box(i*1.28,7.9,29.63,.66,.16,.1,white);out=stat}

  // Set-back towers use aqua glazing and deep, sunlit cantilever balconies.
  function hotel(u,d,w,floors,trim,base=0){
    const floor=2.78;
    for(let i=0;i<floors;i++){
      const cut=i>floors*.58?(i-Math.floor(floors*.58))*1.65:0;
      const len=w-cut,depth=8.12-cut*.42,y=base+i*floor;
      box(u,y+floor/2,d,len,floor,depth,0xe3eff2);
      box(u,y+1.53,d-depth/2-.05,len-.47,2.12,.15,i%3?0x318eaf:0x206b9d);
      // Alternating mullions break the wide reflective facade.
      const count=Math.floor(len/2.5);
      for(let j=0;j<=count;j++)box(u+(len-.6)*(j/count-.5),y+1.42,d-depth/2-.2,.17,2.48,.19,white);
      box(u,y+.19,d-.28,len+1.59,.41,depth+1.75,white);
      box(u,y+.84,d-depth/2-1.11,len+1.29,.78,.115,i%3?0x7ad4de:0x62bfd2);
      box(u,y+1.23,d-depth/2-1.11,len+1.42,.09,.16,white);
      box(u+(.49*len),y+1.47,d-.55,.46,2.71,depth+.46,trim);
      if(i===floors-1) {
        box(u,y+floor+.09,d-.16,len+1.78,.44,depth+2.01,white);
        box(u-.1*len,y+floor+.88,d+.48,len*.64,1.38,4,trim);
        box(u-.1*len,y+floor+1.66,d+.48,len*.7,.19,4.45,white);
        for(let j=0;j<4;j++)blob(u+(rnd()-.5)*len,y+floor+.53,d-depth/2,.87,.79,.75,0x259966);
      }
    }
  }
  hotel(-32,46,19,7,0xf59271);
  hotel(-18,50,12,5,0xf8bc69);
  hotel(32,54.2,22,6,0x4ab7df);
  hotel(17,58,14,4,0xf8bb6b);
  hotel(-43.8,56.2,12,4,0xf8bb6b);
  for(const k of [-1,1]){
    frame(k,0);
    hotel(0,44,21,5,0xf79161);
    for(let j=0;j<8;j++){
      const x=-25+6.84*j;
      palm(x,27+rnd()*4,7.4+rnd()*4,j%2?-1:1);
      blob(x,1,25.9,4.3,1.9+rnd(),2.63,0x229661,true);
    }
    for(let i=0;i<5;i++)umbrella(-15+i*7.64,25,pick([coral,mango,cyan]));
  }
  frame(0,-1);

  // Twisting flumes at the water park behind the eastern stand. Parallel
  // transport of the tube frame keeps the painted bands continuous.
  function flume(rad,drop,col,shift){
    let prev=null,side=[0,1,0];
    const center=t=>{
      let angle=t*TAU*1.43+.75;
      return pos(20.8+cos(angle)*rad,12.9-drop-t*10.7+sin(t*12)*.38,43.6+sin(angle)*rad);
    };
    for(let i=0;i<=86;i++) {
      const t=i/86,p=center(t),v=unit(sub(center(t+.001),center(t-.001)));
      const b=unit(cross(side,v));side=cross(v,b);
      const ring=[];
      for(let j=0;j<10;j++){
        const a=j*TAU/10;
        ring.push(add(p,add(mul(b,.715*cos(a)),mul(side,.715*sin(a)))));
      }
      if(prev)for(let j=0;j<10;j++){
        const n=(j+1)%10;
        quad(prev[j],prev[n],ring[n],ring[j],(i+shift)%14===0?white:col);
      }
      if(i%13===0)tube([p[0],.25,p[2]],p,.134,.119,white,6);
      prev=ring;
    }
  }
  flume(5.5,0,0xff7844,1);flume(3.83,.21,0x01c2f4,2);
  box(24.77,6.81,47.51,2.52,13.43,2.37,0x74afbc);
  box(24.77,13.3,47.51,4.2,.53,4.23,white);
  for(const a of [-1,1])for(const b of [-1,1])tube(pos(24.77+a*1.72,13.34,47.51+b*1.69),pos(24.77+a*1.72,15.92,47.51+b*1.69),.087,.077,white);
  box(24.77,15.96,47.51,4.18,.39,4.21,lime);
  // Distant irregular mountain silhouettes in two planes.
  for(let layer=0;layer<=1;layer++){
    const n=77,levels=[];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,r=61+layer*21+rnd()*8;
      const H=(3.92+layer*4+3.45*sin(5*a+2)+2.36*cos(a*8)+rnd()*4.6)
              *(.42+.58*Math.min(1,Math.abs(sin(a))*3.6));
      levels.push([pos(r*sin(a)*.67,-4,r*cos(a)*.67),
                   pos((r*.81)*sin(a+.016),H*.42,(r*.81)*cos(a+.016)),
                   pos(r*sin(a),H,r*cos(a))]);
    }
    for(let i=0;i<n;i++){
      const A=levels[i],B=levels[(i+1)%n];
      const top=layer?pick([0x86c3cd,0x6bb2cd,0x77bcd5]):pick([0x44a391,0x4bb694,0x51af9b]);
      const low=layer?0x62aaba:0x2a9287;
      quad(A[0],B[0],B[1],A[1],low,top);
      quad(A[1],B[1],B[2],A[2],top,layer?0x9ac9dc:0x73c0a3);
    }
  }
  // Flowering garden borders soften the transition to the hills.
  for(const k of [-1,1]){
    frame(k,0);
    for(let i=0;i<30;i++){
      const u=-37+i*2.15,d=30.6+rnd()*3,h=1.15+rnd()*1.89;
      blob(u,h*.48,d,2.52,h,2.1,pick([0x0d9067,0x24af72,0x249857,0x4ab957]),true);
      if(i%3===0)blob(u+.47,h,d-1.6,1.08,.46,.7,pick([0xff6090,0xf5b82b,0xff8167]));
    }
  }
  frame(0,-1);
  // White crowns, flatter cool-blue bases and scattered trailing puffs.
  out=clouds;
  for(let i=0;i<16;i++){
    const a=TAU*i/16+.07*rnd(),r=73+rnd()*10,x=sin(a)*r,z=cos(a)*r,
          y=18+rnd()*12,s=.58+rnd()*.82;
    for(let j=-3;j<=3;j++){
      const h=(1-Math.abs(j)*.235)*(4.7+rnd()*3.8)*s;
      const u=x+cos(a)*j*4*s,d=z-sin(a)*j*4*s;
      blob(u,y+h*.54,d,(4.31+rnd())*s,h,4.38*s,j%2?0xfffdfb:0xecfaff,true);
    }
    blob(x,y-.8*s,z,14*s,1.83*s,5*s,0xdaeffa,true);
  }
  for(let i=0;i<12;i++){
    const s=1+sin(i*.67)*.31, x=(i-6)*4;
    blob(x,10.06+sin(i*.9)*1.12,69+sin(i)*3,5*s,(1.33+rnd()*1.56)*s,4,
         i%2?0xfefeff:0xecfbff,true);
  }
  ico.dispose();smooth.dispose();

  function bake(batch,name,material) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(batch.p,3));
    if(batch.c.length)g.setAttribute('color',new THREE.Float32BufferAttribute(batch.c,3));
    if(batch.uv.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));
    if(batch===audience)g.setAttribute('cheer',new THREE.Float32BufferAttribute(movement,2));
    // Sharing vertices across faces requires per-face lighting, just like the
    // original unindexed geometry. Flags retain their ordered animation stream.
    if(batch===stat||batch===audience||batch===vivid||batch===clouds){
      if(compactResort(g)&&material.isMeshLambertMaterial)material.flatShading=true;
    }
    if(material.isMeshLambertMaterial&&!material.flatShading)g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,material);mesh.name=name;group.add(mesh);
    // Release the temporary number arrays once the typed arrays are ready.
    batch.p.length=0;batch.c.length=0;batch.uv.length=0;
    return mesh;
  }
  const opts={side:THREE.DoubleSide,vertexColors:true};
  bake(stat,'Gradas · palmeras · hotel',new THREE.MeshLambertMaterial(opts));
  const fansMat=new THREE.MeshLambertMaterial(opts);
  const crowdTime={value:0};
  fansMat.onBeforeCompile=shader=>{
    shader.uniforms.uCrowdTime=crowdTime;
    shader.vertexShader='uniform float uCrowdTime; attribute vec2 cheer;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.y += cheer.y * max(0.0, sin(uCrowdTime * 4.7 + cheer.x));'
    );
  };
  bake(audience,'Afición',fansMat);
  movement.length=0;
  bake(vivid,'Iluminación del estadio',new THREE.MeshBasicMaterial(opts));
  bake(signage,'Paneles de competición',new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map:paintAtlas()}));
  bake(shade,'Sombras de terraza',new THREE.MeshBasicMaterial({...opts,transparent:true,opacity:.2,depthWrite:false,forceSinglePass:true}));
  const flags=bake(cloth,'Banderas',new THREE.MeshBasicMaterial(opts));
  const sky=bake(clouds,'Nubes',new THREE.MeshBasicMaterial(opts));
  const verts=flags.geometry.attributes.position,rest=verts.array.slice();
  verts.setUsage(THREE.DynamicDrawUsage);
  return function update(t){
    crowdTime.value=t;
    // Each flag has six columns with three quads apiece.
    for(let i=0;i<rest.length;i+=3){
      const f=Math.floor(i/324)*324,j=(i-f)/3,k=Math.floor(j/18);
      const index=j%6,a=(k+((index===1||index===2||index===4)?1:0))/6;
      const wave=sin(8*a-4.3*t+f*.02);
      verts.array[i]=rest[i]+a*.21*wave;
      verts.array[i+1]=rest[i+1]+a*.124*sin(7*a-4.96*t+f*.015);
      verts.array[i+2]=rest[i+2]+a*.26*wave;
    }
    verts.needsUpdate=true;
    sky.rotation.y=.028*sin(t*.054);
  };
}
