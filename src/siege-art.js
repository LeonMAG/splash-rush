import * as T from 'three';
import {mesh,texture} from './arena.js';
import {openWaterY} from './seascape.js';

const {PI,sin,cos}=Math;
const lit=color=>new T.MeshBasicMaterial({color});
function sprite(g,map,w,h){
  const n=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  n.scale.set(w,h,1);g.add(n);return n;
}
function ring(g,geo,mat,y){
  const o=mesh(g,geo,mat,0,y,0);
  o.rotation.x=-PI/2;return o;
}
function batteryArt(){
  return texture(192,192,c=>{
    c.lineJoin='round';c.lineCap='round';
    c.translate(96,96);
    c.fillStyle='#061842';c.strokeStyle='#82ffd4';c.lineWidth=7;
    c.beginPath();c.arc(0,0,85,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle='#2bf690';c.fillRect(-18,-60,36,13);
    c.beginPath();c.roundRect(-39,-45,78,100,10);c.fill();
    c.fillStyle='#061842';c.fillRect(-32,-37,64,84);
    c.fillStyle='#54ffb3';c.fillRect(-27,20,54,22);c.fillRect(-27,-5,54,19);
    c.fillStyle='#fff';c.fillRect(-4,-34,8,24);c.fillRect(-16,-26,32,8);
  });
}
function armourArt(layers){
  return texture(256,112,c=>{
    c.lineJoin='round';c.lineWidth=6;c.strokeStyle='#fff4c9';
    c.beginPath();c.moveTo(11,10);c.lineTo(245,10);c.lineTo(230,77);c.lineTo(151,77);
    c.lineTo(128,101);c.lineTo(105,77);c.lineTo(26,77);c.closePath();
    c.fillStyle='#101644';c.fill();c.stroke();
    c.fillStyle='#ffae22';
    for(let i=0;i<layers;i++){
      const n=(186-8*(layers-1))/layers;
      const x=35+(n+8)*i;
      c.beginPath();c.moveTo(x+7,24);c.lineTo(x+n,24);c.lineTo(x+n-7,64);c.lineTo(x,64);c.fill();
      c.fillStyle='#ffeb6d';c.fillRect(x+8,26,n-9,6);c.fillStyle='#ffae22';
    }
  });
}
function shieldArt(){
  const m=texture(256,256,c=>{
    c.fillStyle='#47e5ff13';c.fillRect(0,0,256,256);
    c.lineWidth=3;c.strokeStyle='#72eaff76';
    const hex=(x,y)=>{
      c.beginPath();
      for(let j=0;j<=6;j++){
        const a=PI*j/3;c.lineTo(x+42.667*cos(a),y+36.95*sin(a));
      }
      c.stroke();
    };
    for(let j=-1;j<5;j++)for(let i=-1;i<5;i++)hex(i*64,j*64+(i%2?32:0));
    c.fillStyle='#d9faff';c.fillRect(0,0,256,6);c.fillRect(0,248,256,8);
    c.fillStyle='#1bbaff';c.fillRect(0,10,256,6);c.fillRect(0,232,256,9);
  });
  m.wrapS=T.RepeatWrapping;m.repeat.x=6;return m;
}
export function siegeArt(parent,cover){
  const group=new T.Group();parent.add(group);
  const shields=[],cells=[],popups=[];
  const health=[null,armourArt(1),armourArt(2),armourArt(3)];
  const shield=shieldArt(),battery=batteryArt(),texts=new Map();
  const navy=new T.MeshPhongMaterial({color:0x091941,shininess:47});
  const green=lit(0x32ff96),white=lit(0xd5fffc),warm=lit(0xffcc24);
  const cellBase=new T.CylinderGeometry(1.48,1.34,.66,24);
  const cellBand=new T.TorusGeometry(1.28,.136,7,30);
  const circle=new T.RingGeometry(1.61,1.73,44);
  const shell=new T.CylinderGeometry(1,1,1,42,1,true);
  const shellEdge=new T.TorusGeometry(1,.018,6,36);
  cover(warm);
  const aimArt=texture(256,256,c=>{
    c.translate(128,128);
    for(let i=0;i<12;i++){
      c.rotate(PI/6);c.fillStyle='#071c4a';c.beginPath();c.moveTo(-20,-120);c.lineTo(20,-120);c.lineTo(0,-96);c.fill();
      c.fillStyle='#fffa48';c.beginPath();c.moveTo(-15,-117);c.lineTo(15,-117);c.lineTo(0,-101);c.fill();
    }
  });
  const aim=ring(group,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:aimArt,transparent:true,depthWrite:false,side:T.DoubleSide}),.21);
  function addShield(){
    const g=new T.Group();group.add(g);
    const mat=new T.MeshBasicMaterial({map:shield,transparent:true,opacity:.57,depthWrite:false,side:T.FrontSide});
    const veil=mesh(g,shell,cover(mat));
    const rim=ring(g,shellEdge,warm,0);
    const badge=sprite(g,health[1],3.7,1.62);
    cover(badge.material);
    return {g,veil,rim,badge};
  }
  function addCell(){
    const g=new T.Group();group.add(g);
    mesh(g,cellBase,navy);
    const band=ring(g,cellBand,green,.37),cap=ring(g,cellBand,white,.28);cap.scale.setScalar(1.1);
    const sign=sprite(g,battery,3.8,3.8);
    const pulse=ring(g,circle,new T.MeshBasicMaterial({color:0x83ffcc,transparent:true,depthWrite:false}),.15);
    return {g,band,cap,sign,pulse};
  }
  function points(n){
    if(!texts.has(n))texts.set(n,texture(384,144,c=>{
      c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=18;
      c.font='italic 900 106px Arial';c.strokeStyle='#081438';c.fillStyle='#f8ff4c';
      c.strokeText('+'+n,192,80,345);c.fillText('+'+n,192,80,345);
    }));
    return texts.get(n);
  }
  return (m,d,heights,reduce)=>{
    group.visible=!!d?.open;if(!group.visible)return;
    const t=reduce?0:m.time;
    const surface=o=>openWaterY(o.x,o.z,m.time,m.wave,m.map);
    while(shields.length<d.forts.length)shields.push(addShield());
    while(cells.length<d.cells.length)cells.push(addCell());
    while(popups.length<d.pings.length)popups.push(sprite(group,points(300),3.1,1.16));
    for(let i=0;i<shields.length;i++){
      const f=d.forts[i],{g,veil,rim,badge}=shields[i];
      g.visible=!!f&&f.hp>0;if(!g.visible)continue;
      const r=f.radius+.35;
      g.position.set(f.x,heights[i],f.z);
      veil.position.y=.95;veil.scale.set(r,2.25,r);
      veil.rotation.y=.27*t;veil.material.opacity=.4+.09*sin(t*3+i)+.5*f.hit;
      veil.material.color.setHex(f.hit>.05?0xff7037:0xffffff);
      rim.position.y=2.1;rim.scale.setScalar(r);
      badge.material.map=health[f.hp];
      badge.position.y=f.top+1.53+.16*sin(2*t+i);
      const size=d.target===f?1.18:1;
      badge.scale.set(3.7*size,1.62*size,1);
    }
    for(let i=0;i<cells.length;i++){
      const a=d.cells[i],{g,band,cap,sign,pulse}=cells[i];
      g.visible=!!a;if(!a)continue;
      g.position.set(a.x,surface(a),a.z);
      const phase=(t*.84+i*.35)%1;
      sign.visible=band.visible=pulse.visible=cap.visible=a.wait<=0;
      sign.position.y=2.72+.24*sin(t*3.4+i);
      pulse.scale.setScalar(1+phase*.6);pulse.material.opacity=(1-phase)*.82;
    }
    const rider=m.ps[0];
    for(let i=0;i<popups.length;i++){
      const q=d.pings[i],n=popups[i];n.visible=!!q;if(!q)continue;
      const life=q.age/1.16;
      n.material.map=points(q.points);n.material.opacity=Math.min(1,(1-life)*4);
      n.material.depthTest=false;n.renderOrder=19;
      n.position.set(rider.x+2.07,rider.y+surface(rider)+3.88+(reduce?0:life*1.25),rider.z-3.85);
    }
    aim.visible=!!d.target;
    if(aim.visible){
      const o=d.target,r=o.radius?o.radius+2.17:3.58;
      aim.position.set(o.x,surface(o)+.26,o.z);aim.scale.setScalar(r*2);
      aim.rotation.z=t*.34;
    }
  };
}

// A tower seen from the reverse approach can completely block the rider.
// Feather just the part of the foreground covering the hull. The dithered
// cut keeps the usual depth ordering of the many overlapping solid bricks.
export function riderWindow(){
  const target=new T.Vector4();
  function cover(mat){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.pilotPoint={value:target};
      shader.vertexShader='uniform vec4 pilotPoint; varying vec4 vCover;\n'+shader.vertexShader.replace(
        '#include <logdepthbuf_vertex>',`
        #include <logdepthbuf_vertex>
        vec3 eyePilot=(viewMatrix*vec4(pilotPoint.xyz,1.)).xyz;
        vCover=vec4(mvPosition.xy*eyePilot.z-eyePilot.xy*mvPosition.z,
          pilotPoint.w>.5?mvPosition.z-eyePilot.z:-2.,-mvPosition.z);
      `);
      shader.fragmentShader='varying vec4 vCover;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if(vCover.z>-.3){
          float radius=length(vCover.xy)/max(.1,vCover.w);
          float pattern=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if(radius<1.53+.96*pattern)discard;
        }
      `);
    };
    return mat;
  }
  return {cover,follow(m){
    const p=m.ps[0];
    target.set(p.x,p.y+openWaterY(p.x,p.z,m.time,m.wave,m.map)+1,p.z,+!!m.open);
  }};
}
