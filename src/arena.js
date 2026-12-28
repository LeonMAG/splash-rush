import * as T from 'three';
import { R,NET } from './sim.js';
import {netVisibility} from './net-visibility.js';
const PI=Math.PI, TAU=2*PI;
export function mesh(parent,g,m,x=0,y=0,z=0){
  const n=new T.Mesh(g,m);n.position.set(x,y,z);parent.add(n);return n;
}
export function texture(w,h,paint) {
  const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
const solid=color=>new T.MeshBasicMaterial({color});
const coated=color=>new T.MeshPhongMaterial({color,shininess:30,specular:0x373a55});
export function createCourt(scene){
  scene.fog=new T.Fog(0x9fe5ff,49,133);
  scene.background=new T.Color(0x70d6ff);
  const dome=mesh(scene,new T.SphereGeometry(185,32,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;void main(){ vec3 d=normalize(dir);float h=pow(max(0.,d.y),.52);vec3 c=mix(vec3(.43,.88,1.),vec3(.001,.154,.95),min(1.,h*1.35)); c+=.28*pow(max(0.,dot(d,normalize(vec3(-.72,.44,-.76)))),9.);gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`
  }));dome.renderOrder=-99;
  scene.add(new T.HemisphereLight(0xfffcff,0xa0e7ff,1.94));
  const sun=new T.DirectionalLight(0xfff0cc,2.13);sun.position.set(-20,30,12);scene.add(sun);
  const rim=new T.DirectionalLight(0x96edff,.63);rim.position.set(6,7,-14);scene.add(rim);
  const net=new T.Group(),goals=new T.Group(),closed=new T.Group();scene.add(net,goals,closed);
  const navy=coated(0x10235b),white=solid(0xfffcf4),lemon=solid(0xfff029),blue=coated(0x1561f7),red=coated(0xff3654);
  function box(g,x,y,z,w,h,d,m){return mesh(g,new T.BoxGeometry(w,h,d),m,x,y,z);}
  function post(g,x,y,z,r,h,m){return mesh(g,new T.CylinderGeometry(r,r,h,16),m,x,y,z);}
  const fabric=(s,w,h,color,thick=2.1)=> {
    const tex=texture(64,64,c=>{
      c.fillStyle=color;c.fillRect(0,0,thick*2,64);c.fillRect(0,0,64,thick*2);
    });tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(w/s,h/s);
    return new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.78,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
  };
  mesh(net,new T.PlaneGeometry(27.5,2.48),fabric(.50,27.5,2.48,'#062960',3.3),0,1.86,0);
  box(net,0,NET,0,27.7,.17,.11,lemon);box(net,0,NET-.131,0,27.7,.094,.1,navy);
  box(net,0,.60,0,27.7,.115,.09,white);
  for(const s of [-1,1]){
    const x=s*13.68,z=s*22.05,m=s===1?blue:red;
    post(net,x,1.78,0,.215,4.16,navy);post(net,x,1.07,0,.34,2.48,blue);
    post(net,x,2.25,0,.36,.19,lemon);post(net,x,3.54,0,.23,.55,white);post(net,x,3.86,0,.26,.17,lemon);
    box(closed,0,-.17,z,10.88,1.34,.73,navy);box(closed,0,.539,z,10.88,.18,.77,white);
    box(closed,0,.63,z,10.88,.15,.43,m);
    const goal=new T.Group();goals.add(goal);goal.position.z=z;goal.rotation.y=s===1?PI:0;
    for(const k of [-1,1]){
      post(goal,k*5.45,2.74,0,.21,5.91,m);post(goal,k*5.45,1.34,0,.23,.51,white);
      post(goal,k*5.45,4.55,0,.23,.51,white);post(goal,k*5.45,2.6,-2.36,.097,5.3,navy);
      mesh(goal,new T.PlaneGeometry(2.4,5.48),fabric(.49,2.4,5.48,'#e6faff',3.4),k*5.45,2.66,-1.2).rotation.y=PI/2;
    }
    const bar=post(goal,0,5.65,0,.22,11.3,m);bar.rotation.z=PI/2;
    box(goal,0,5.65,.21,10.76,.10,.03,white);
    mesh(goal,new T.PlaneGeometry(10.9,5.5),fabric(.49,10.9,5.5,'#e5ffff',3.4),0,2.68,-2.36);
    mesh(goal,new T.PlaneGeometry(10.9,2.4),fabric(.49,10.9,2.4,'#e5ffff',3.4),0,5.5,-1.2).rotation.x=PI/2;
    const mark=mesh(goal,new T.PlaneGeometry(10.78,5.55),new T.MeshBasicMaterial({color:s===1?0x006aff:0xff3546,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide}),0,2.72,-2.37);
    // Keep the near goal transparent so a player defending it is always visible.
    if(s===1)goal.children.forEach(n=>{n.material=n.material.clone();n.material.transparent=true;n.material.depthWrite=false;n.material.opacity*=.30;});
  }
  const volleySight=netVisibility(net.children);
  const goalSight=netVisibility(goals.children.flatMap(goal=>goal.children));
  return (mode,cam,m)=>{
    dome.position.copy(cam.position);net.visible=mode===0;goals.visible=mode===1;closed.visible=mode!==1;
    if(net.visible)volleySight(m,cam);
    if(goals.visible)goalSight(m,cam);
  };
}
// A sewn, six-region volleyball texture with bent panel seams.
export function makeBall(scene){
  const group=new T.Group();scene.add(group);
  const tex=texture(1024,512,(c,w,h)=>{
    const data=c.createImageData(w,h),a=data.data,cols=[[255,213,16],[255,255,248],[15,85,236]];
    for(let i=0;i<h;i++){
      const lat=(.5-(i+.5)/h)*PI,cos=Math.cos(lat),y=Math.sin(lat);
      for(let j=0;j<w;j++){
        const lon=TAU*(j+.5)/w-.48*y,x=Math.cos(lon)*cos,z=Math.sin(lon)*cos;
        let l=Math.abs(x),m=Math.abs(y),n=Math.abs(z),u,v,f;
        if(l>=m&&l>=n){u=y/l;v=z/l;f=x>0?0:1;}
        else if(m>=n){u=z/m;v=x/m;f=y>0?1:0;}
        else{u=x/n;v=y/n;f=z>0?0:1;}
        const bend=u+.19*(1-u*u)*(1-v*v),strip=bend<-.34?0:bend>.34?2:1;
        const seam=Math.min(1-Math.max(Math.abs(u),Math.abs(v)),Math.abs(Math.abs(bend)-.34));
        const col=cols[f?2-strip:strip],k=(i*w+j)*4;
        const dim=seam<.012?.39:seam<.026?.77:1;
        for(let channel=0;channel<3;channel++)a[k+channel]=col[channel]*dim;
        a[k+3]=255;
      }
    }c.putImageData(data,0,0);
  });
  const shell=mesh(group,new T.SphereGeometry(R,48,32),new T.MeshPhongMaterial({map:tex,shininess:30,specular:0x272727}));
  mesh(group,new T.SphereGeometry(R*1.029,40,28),new T.MeshBasicMaterial({color:0x112651,side:T.BackSide}));
  return group;
}
export function makeMarks(scene) {
  const shadow=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(0,11,45,.85)');g.addColorStop(.63,'rgba(0,41,95,.56)');g.addColorStop(1,'rgba(0,62,107,0)');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function mark(tex,w,h){
    const n=mesh(scene,new T.PlaneGeometry(w,h,17,17),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));
    n.rotation.x=-PI/2;return n;
  }
  const shade=[...Array.from({length:4},()=>mark(shadow,3.5,5.5)),mark(shadow,3.1,3.1)];
  const target=mark(texture(256,256,(c)=>{
    c.translate(128,128);
    function arc(r,s,e,color,w){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(0,0,r,s,e);c.stroke();}
    arc(103,0,TAU,'#033168cc',18);arc(103,0,TAU,'#f9ff55',10);
    for(let j=0;j<4;j++){c.rotate(PI/2);arc(85,.24,1.3,'white',5);c.fillStyle='#fffe44';c.beginPath();c.moveTo(-12,-124);c.lineTo(12,-124);c.lineTo(0,-95);c.fill();}
    arc(8,0,TAU,'white',10);
  }),5.8,5.8);
  target.material.depthTest=true;target.renderOrder=2;
  return {shade,target};
}
