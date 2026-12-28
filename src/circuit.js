import * as THREE from 'three';
import {openWaterY} from './seascape.js';

// A figure eight. The long diagonals cross in open water, with room to
// turn well before each wall. The two far bends end in a time gate.
const tracks = {
  lagoon:[[0,22],[-11,6],[-20,-9],[-23,-28],[-12,-41],[7,-42],[22,-33],[22,-15],[9,-4],[-8,4],[-22,16],[-20,34],[-4,43],[15,39],[21,22]],
  coast:[[0,22],[10,7],[20,-9],[21,-28],[9,-40],[-8,-41],[-21,-30],[-21,-12],[-8,-1],[10,6],[23,19],[20,36],[4,43],[-15,40],[-24,22]],
  storm:[[0,22],[-9,7],[7,-7],[20,-23],[15,-41],[-3,-44],[-20,-33],[-23,-15],[-11,0],[6,9],[22,19],[23,36],[7,44],[-10,41],[-22,26]]
};
const classic = [
  [0, 3.5], [-7.6, -5], [-5.2, -14.4], [4.6, -15], [7.8, -6.8],
  [0, 0], [-7.8, 6.8], [-4.6, 15], [5.2, 14.4], [7.6, 7.2]
];
function makeRoute(points){
return points.map(([x, z], i, points) => {
  const [ax, az] = points[(i + points.length - 1) % points.length];
  const [bx, bz] = points[(i + 1) % points.length];
  // Face the racing line, but keep the opening readable from the +Z camera.
  let yaw = Math.atan2(bx - ax, bz - az);
  if (yaw > Math.PI / 2) yaw -= Math.PI;
  if (yaw < -Math.PI / 2) yaw += Math.PI;
  yaw = i === 0 ? 0 : THREE.MathUtils.clamp(yaw, -.58, .58);
  return {x, z, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), clock: i % 5 === 4};
});
}
const routes=Object.fromEntries(Object.entries({classic,...tracks}).map(([name,pts])=>[name,makeRoute(pts)]));
export const openGates=map=>routes[map]||routes.coast;
const wideFactor=1.38,openWindow=2.5;
const fit=(open,lap)=>open?Math.max(.61,1-.085*lap)*wideFactor:Math.max(.48,1-.10*lap);

// A fast turbo lap takes just under four seconds. Two one-second awards
// keep the run finite while leaving the number of laps unrestricted.
const WINDOW = 2, MAX_COMBO = 5, BONUS = 1, BURST = .4;
const HALF_WIDTH = 2.6, HALF_DEPTH = 1.25;

// First entry into an elliptical trigger in the gate's local XZ plane.
// Sweeping the whole step catches turbo passes and lets a last-second
// clock pickup count only if it happened before the timer reached zero.
function entry(g, x, z, dx, dz, scale) {
  const u = ((x - g.x) * g.cos - (z - g.z) * g.sin) / (HALF_WIDTH*scale);
  const v = ((x - g.x) * g.sin + (z - g.z) * g.cos) / (HALF_DEPTH*scale);
  const a = (dx * g.cos - dz * g.sin) / (HALF_WIDTH*scale);
  const b = (dx * g.sin + dz * g.cos) / (HALF_DEPTH*scale);
  const c = u*u + v*v - 1;
  if (c <= 0) return 0;
  const dot = u*a + v*b, len2 = a*a + b*b;
  if (dot >= 0) return Infinity;
  const disc = dot*dot - len2*c;
  if (disc < 0) return Infinity;
  const f = c / (-dot + Math.sqrt(disc));
  return f <= 1 ? f : Infinity;
}

const navy = 0x0b1952, blue = 0x2142ae, white = 0xfffef4, ice = 0x83fcff;
const lime = 0xdfff22, gold = 0xffbc0e, coral = 0xff4558;
const height = 1.08, radius = 3.04, span = 2.23;

// Bake the coloured trim, LED rails and floats together. No texture loads,
// extra lights or bloom pass, even when the game is bundled for offline use.
function batch() {
  const pos = [], rgba = [], indices = [];
  const color = new THREE.Color();
  function quad(a, b, c, d, tint, end = tint, alpha = 1, endAlpha = alpha) {
    const n = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    color.setHex(tint);
    for (let i = 0; i < 2; i++) rgba.push(color.r, color.g, color.b, alpha);
    color.setHex(end);
    for (let i = 0; i < 2; i++) rgba.push(color.r, color.g, color.b, endAlpha);
    indices.push(n,n+1,n+2, n,n+2,n+3);
  }
  function mesh(name, transparent = false, additive = false) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    geo.setIndex(indices);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, toneMapped: false,
      transparent, depthWrite: !transparent, forceSinglePass: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const m = new THREE.Mesh(geo, mat);
    m.name = name;
    return m;
  }
  return {quad, mesh};
}

const polar = (a, r, z) => [Math.sin(a)*r, height + Math.cos(a)*r, z];
function rail(b, r1, z1, r2, z2, color, end = color, from = -span, to = span, alpha = 1, fade = alpha) {
  const n = Math.ceil((to - from) * 21);
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * i/n, d = from + (to - from) * (i+1)/n;
    b.quad(polar(a,r1,z1), polar(d,r1,z1), polar(d,r2,z2), polar(a,r2,z2), color, end, alpha, fade);
  }
}

function arch(clock) {
  const b = batch(), hot = clock ? gold : lime, edge = clock ? coral : 0x8bee00;
  // A bevelled dark housing and a continuous band of hot, white-centred light.
  const profile = [
    [2.78, -.10, hot], [2.78, .10, white], [2.84, .18, white],
    [2.90, .18, hot], [3.02, .18, hot], [3.09, .16, edge], [3.11, .16, navy],
    [3.23, .16, navy], [3.29, .10, blue], [3.29, -.10, navy],
    [3.22, -.16, navy], [3.06, -.16, hot], [2.88, -.16, white], [2.78, -.10, hot]
  ];
  for (let i = 1; i < profile.length; i++) {
    const [r,z,c] = profile[i-1], [r2,z2,c2] = profile[i];
    rail(b,r,z,r2,z2,c,c2);
  }
  // Twin sets of speed stripes, and a short chequered band at the crown.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = sign * (.83 + i*.12), w = sign * .068, slant = sign * .073;
      b.quad(polar(a,3.10,.17), polar(a+w,3.10,.17),
             polar(a+w+slant,3.275,.17), polar(a+slant,3.275,.17), i === 2 ? hot : white);
    }
    const point = (a,r,y) => [sign*2.99 + r*Math.sin(a), y, r*Math.cos(a)];
    const float = [[-.6,.43,navy],[.14,.46,navy],[.22,.47,blue],[.26,.47,white],
      [.36,.47,white],[.39,.47,navy],[.57,.45,navy],[.59,.45,hot],
      [.73,.44,hot],[.83,.34,white],[.84,0,navy]];
    for (let i=1; i<float.length; i++) {
      const [y,r,c] = float[i-1], [y2,r2,c2] = float[i];
      for (let j=0; j<18; j++) {
        const a = j*Math.PI/9, d = (j+1)*Math.PI/9;
        b.quad(point(a,r,y),point(d,r,y),point(d,r2,y2),point(a,r2,y2),c,c2);
      }
    }
  }
  for (let i=-5; i<5; i++) {
    const r = 3.08 + (i & 1)*.097;
    rail(b,r,.184,r+.097,.184,white,white,i*.032,(i+1)*.032);
  }
  return b.mesh(clock ? 'Time ring' : 'Score ring');
}

function previewArch() {
  const b = batch();
  for (let i=-12; i<=12; i++) {
    const a = i*.163;
    rail(b,2.92,.01,3.06,.01,white,ice,a-.057,a+.057);
    rail(b,3.06,.01,3.15,.01,blue,navy,a-.057,a+.057);
    rail(b,3.15,.01,3.15,-.13,navy,0x098fff,a-.057,a+.057);
  }
  return b.mesh('Next ring preview', true);
}

// Chevron tips point down in local XY. The same geometry reads as a
// navigation arrow when laid on the water and turned towards the target.
function chevron(b, x, y, z, width, depth, thickness, color) {
  for (const s of [-1,1]) {
    b.quad([x,y,z],[x+s*width,y+depth,z],
           [x+s*width,y+depth+thickness,z],[x,y+thickness,z],color);
  }
}

function arrows() {
  const b = batch();
  for (const y of [0,.49]) {
    chevron(b,0,y,0,.79,.43,.45,navy);
    chevron(b,0,y+.105,.018,.695,.38,.244,y ? white : lime);
  }
  return b.mesh('Next ring direction');
}

function clockFace() {
  const b = batch();
  const dot = (a,r,z) => [r*Math.sin(a), .59+r*Math.cos(a), z];
  for (let i=0; i<32; i++) {
    const a = i*Math.PI/16, d = (i+1)*Math.PI/16;
    b.quad(dot(a,0,0),dot(d,0,0),dot(d,.67,0),dot(a,.67,0),navy);
    b.quad(dot(a,.46,.02),dot(d,.46,.02),dot(d,.565,.02),dot(a,.565,.02),gold);
  }
  b.quad([-.06,.54,.04],[.06,.54,.04],[.06,.948,.04],[-.06,.948,.04],white);
  b.quad([-.06,.54,.04],[.25,.36,.04],[.31,.47,.04],[.01,.65,.04],white);
  return b.mesh('Clock · +' + BONUS + ' s');
}

function createView(group) {
  const ring = arch(false), timed = arch(true), preview = previewArch();
  const mark = arrows(), guide = arrows(), clock = clockFace();
  const light = batch();
  rail(light,2.84,.19,2.20,.19,0xeaff50,0xeaff50,-span,span,.53,0);
  rail(light,3.23,.10,3.67,.10,0xdcff39,0xdcff39,-span,span,.29,0);
  const glow = light.mesh('Halo',true,true);
  // Paired light segments count down the remaining combo window on the
  // next arch. Draw the innermost pair last in time, closest to the crown.
  const strips = batch(), ticks = 12;
  for (let i=0; i<ticks; i++) {
    for (const sign of [-1,1]) {
      const a = sign*(.17+.125*i), d = a+sign*.095;
      strips.quad(polar(a,3.35,0),polar(d,3.35,0),polar(d,3.46,0),polar(a,3.46,0),white);
    }
  }
  const meter = strips.mesh('Combo timer');
  const current = new THREE.Group();
  current.name = 'Active gate';
  current.add(ring,timed,glow,meter);
  mark.rotation.x = clock.rotation.x = -.52;
  guide.geometry.rotateX(-Math.PI/2);
  group.add(current,preview,mark,clock,guide);
  // One short-lived spray of light. Reuse its buffers on every pass.
  const burst = batch();
  for (let i=0; i<34; i++) {
    const a = (i/33-.5)*3.66, r = radius + .23*Math.sin(7.7*i);
    const z = .35*Math.sin(5.1*i+1.6), w = .008+.013*(i%3);
    const color = [white,lime,gold,white,ice][i%5];
    burst.quad(polar(a-w,r,z),polar(a,r-.27,z),polar(a+w,r,z),
               polar(a,r+.21+.13*(i%4),z),color);
  }
  const flash = burst.mesh('Gate sparks',true);
  group.add(flash);

  const diamond=new THREE.Group(),beacons=new THREE.Group();
  const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.55),new THREE.MeshPhongMaterial({
    color:0x50faff,emissive:0x038dca,specular:0xf2ffff,shininess:54,flatShading:true}));
  const wire=new THREE.LineSegments(new THREE.EdgesGeometry(crystal.geometry),new THREE.LineBasicMaterial({color:white}));
  diamond.add(crystal,wire);group.add(diamond,beacons);
  const road=[];
  for(let i=0;i<6;i++){
    const a=arrows();a.geometry.rotateX(-Math.PI/2);a.material.transparent=true;a.material.depthWrite=false;
    beacons.add(a);road.push(a);
  }

  function place(index,route) {
    const g = route[index], n = route[(index+1) % route.length];
    current.position.set(g.x,0,g.z);
    current.rotation.y = g.yaw;
    ring.visible = mark.visible = !g.clock;
    timed.visible = clock.visible = g.clock;
    glow.material.color.setHex(g.clock ? 0xff9623 : 0xffffff);
    preview.position.set(n.x,0,n.z);
    preview.rotation.y = n.yaw;
  }
  function draw(t,state,route,m) {
    const open=state.open;
    const g=route[state.index],next=route[(state.index+1)%route.length];
    const yAt=(x,z)=>open?openWaterY(x,z,t,m?.wave??0,m?.map??state.map):0;
    const sea=yAt(g.x,g.z);
    const tall=open?1.32:1;
    current.scale.y=tall;preview.scale.y=tall;
    current.scale.x=state.scale;
    preview.scale.x=fit(open,state.lap+(state.index===route.length-1?1:0));
    current.position.y = sea+.052*Math.sin(2.6*t);
    preview.position.y = yAt(next.x,next.z)+.05*Math.sin(2.6*t+.6);
    preview.material.opacity = .68+.08*Math.sin(3.1*t);
    glow.material.opacity = .82+.18*Math.sin(t*5);
    meter.visible = state.combo > 0 && state.time > 0;
    if (meter.visible) {
      const left = Math.ceil(ticks*(1-state.gap/state.window));
      meter.geometry.setDrawRange(0,12*left);
      meter.material.color.setHex(left <= 3 ? coral : g.clock ? gold : lime);
    }
    const badge = g.clock ? clock : mark;
    badge.position.set(g.x,sea+4.58*tall+.105*Math.sin(4.5*t),g.z);
    badge.scale.setScalar(tall);
    diamond.visible=beacons.visible=open;
    if(open){
      diamond.position.set(g.x,sea+2.04+.24*Math.sin(t*3.3),g.z);
      diamond.rotation.set(.16*Math.sin(3*t),t*2,.1);
      diamond.scale.set(1,1.52,1);
      // Six travelling marks give a readable bend even when the next
      // checkpoint is outside the camera or hidden behind a large wave.
      const ax=next.x-g.x,az=next.z-g.z;
      for(let i=0;i<road.length;i++){
        const f=.1+.78*((i+t*1.1)%road.length)/road.length;
        const x=g.x+ax*f,z=g.z+az*f,a=road[i];
        a.position.set(x,yAt(x,z)+.39,z);
        a.rotation.y=Math.atan2(ax,az);
        a.scale.setScalar(.78);a.material.opacity=.88*Math.sin(Math.PI*f);
      }
    }
    const dx = g.x-state.x, dz = g.z-state.z, distance = Math.hypot(dx,dz);
    const size = THREE.MathUtils.clamp((distance-2.65)/2.3,0,1);
    guide.visible = size > .05 && state.time > 0;
    if (guide.visible) {
      const f = Math.min((open?6.6:4.5)+.15*Math.sin(5.5*t),distance-.7)/distance;
      const x=state.x+dx*f,z=state.z+dz*f;
      guide.position.set(x,yAt(x,z)+.78+.035*Math.sin(t*6),z);
      guide.rotation.y = Math.atan2(dx,dz);
      guide.scale.setScalar(size);
    }
    flash.visible = state.burstAge < BURST;
    if (flash.visible) {
      const prev = route[(state.index+route.length-1) % route.length];
      const u = state.burstAge/BURST;
      flash.position.set(prev.x,yAt(prev.x,prev.z)+.8*u-1.3*u*u,prev.z);
      flash.rotation.y = prev.yaw;
      flash.scale.set(state.scale*(1+.36*u),tall*(1+.28*u),1+4*u);
      flash.material.opacity = 1-u*u;
    }
  }
  return {place,draw};
}

export function createCircuit(scene) {
  const group = new THREE.Group();
  group.name = 'Splash Rush · Time trial';
  scene.add(group);
  const view = createView(group);
  let state,route;

  function reset(m) {
    const open=!!m?.open,map=open?m.map||'coast':'classic';
    route=openGates(map);
    state = {open,map,index:0, lap:0, scale:fit(open,0), window:open?openWindow:WINDOW, score:0, time:45, combo:0, gap:0, x:0, z:open?36:14, burstAge:BURST};
    view.place(0,route);
    draw(0);
  }

  function update(dt, p) {
    const s = state;
    let pickup=false,perfect=false,gain=0;
    if (s.time > 0) {
      const g = route[s.index];
      const dx=p.x-s.x,dz=p.z-s.z;
      // Do not award gates along the teleport back to a safe corner.
      const fraction = p.out>0||p.safe>=1.55?Infinity:entry(g,s.x,s.z,dx,dz,s.scale);
      if(s.open&&fraction<=1){
        const cross=(s.x+fraction*dx-g.x)*g.cos-(s.z+fraction*dz-g.z)*g.sin;
        perfect=Math.abs(cross)<.82*s.scale;
      }
      s.x = p.x;
      s.z = p.z;
      s.burstAge += dt;
      if (fraction <= 1 && fraction*dt < s.time) {
        const elapsed = fraction*dt;
        pickup = true;
        s.combo = s.gap + elapsed <= s.window ? Math.min(MAX_COMBO,s.combo+1) : 1;
        gain=(perfect?150:100)*s.combo;
        s.score+=gain;
        if (g.clock) s.time += BONUS;
        s.gap = s.burstAge = dt - elapsed;
        s.index = (s.index + 1) % route.length;
        if(!s.index){
          s.lap++;
          s.scale=fit(s.open,s.lap);
          s.window=s.open?Math.max(1.05,openWindow-.22*s.lap):Math.max(.88,WINDOW-.22*s.lap);
        }
        view.place(s.index,route);
      } else {
        s.gap += dt;
      }
      if (s.gap > s.window) s.combo = 0;
      s.time -= dt;
      if (s.time < 1e-9) s.time = 0;
    }
    const {x,z} = route[s.index],n=route[(s.index+1)%route.length];
    return {index:s.index,total:route.length,next:{x:n.x,z:n.z},perfect:pickup&&perfect,gain,lap:s.lap+1,window:s.window,scale:s.scale,score:s.score, time:s.time, combo:s.combo, pickup, done:s.time===0, target:{x,z}};
  }

  function draw(t,m) {
    view.draw(t,state,route,m);
  }

  reset();
  return {reset, update, draw, group};
}
