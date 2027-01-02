import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {createReplay,replayTail} from '../src/camera.js';
import {Match} from '../src/sim.js';

const {PI,hypot,sin,cos,atan2}=Math;
const wrap=a=>atan2(sin(a),cos(a));

function clip(poses){
  const film=createReplay();
  const m=new Match({map:'coast',mode:1,balance:true,jumpStyle:'normal'});
  const last=poses.length-1;
  for(let i=0;i<=last;i++){
    m.time=i/60;
    m.phase=i===last?'point':'live';
    Object.assign(m.ps[0],poses[i]);
    m.b.spin=7*i;
    film.record(m);
  }
  return frame=>{
    m.timer=replayTail+(last-frame)/60;
    return film.sample(m,false);
  };
}

// Compare the rendered orientation, since the two opposite vectors at
// exactly half a revolution describe the very same inverted hull.
function orientation({angle,bank,pitch}){
  const axis=new Vector3(pitch,0,-bank);
  const tilt=new Quaternion().setFromAxisAngle(axis.clone().normalize(),axis.length());
  return new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle).multiply(tilt);
}

test('Rolling, pitching and diagonal half-turns stay continuous through the replay seam',()=>{
  for(const direction of [-1,1])for(const axis of [0,PI/2,PI/4,-PI/4]){
    function pose(frame,recorded){
      const tilt=direction*(PI+.105*(frame-2.5)),heading=-PI+.043*(frame-2.5);
      const r=recorded?wrap(tilt):tilt;
      return {bank:r*cos(axis),pitch:r*sin(axis),angle:recorded?wrap(heading):heading};
    }
    const sample=clip(Array.from({length:6},(_,i)=>pose(i,true)));
    for(let i=0;i<=40;i++){
      const frame=i/8,p=sample(frame).ps[0];
      assert.ok(hypot(p.bank,p.pitch)<=PI+1e-10);
      assert.ok(orientation(p).angleTo(orientation(pose(frame,false)))<1e-6,
        'unexpected spin at frame '+frame+', axis '+axis);
    }
  }
});

test('A changing rotation axis crosses the rim without passing through upright',()=>{
  const pose=(r,a)=>({bank:r*cos(a),pitch:r*sin(a)});
  const sample=clip([pose(3.02,.68),pose(3.10,.71),pose(-3.09,.75),pose(-3.01,.78)]);
  let last=orientation(sample(1).ps[0]);
  for(let i=1;i<=16;i++){
    const p=sample(1+i/16).ps[0],next=orientation(p);
    assert.ok(hypot(p.bank,p.pitch)>3);
    assert.ok(last.angleTo(next)<.02);
    last=next;
  }
});

test('Launch and landing preserve the kick boundary and small corrections cross upright',()=>{
  const sample=clip([
    {bank:0,pitch:0,y:0,flip:0,dodgeStyle:null},
    {bank:.04,pitch:.02,y:.4,flip:.46,dodgeStyle:'normal'},
    {bank:-.04,pitch:-.02,y:.2,flip:.44,dodgeStyle:'normal'},
    {bank:0,pitch:0,y:0,flip:0,dodgeStyle:null}
  ]);
  assert.equal(sample(.5).ps[0].flip,0);
  const mid=sample(1.5),p=mid.ps[0];
  assert.ok(hypot(p.bank,p.pitch)<1e-8);
  assert.ok(Math.abs(p.flip-.45)<1e-8);
  assert.ok(Math.abs(mid.b.spin-10.5)<1e-8);
  assert.equal(sample(2.5).ps[0].flip,.44);
  const landing=sample(3).ps[0];
  assert.equal(landing.flip,0);
  assert.equal(landing.dodgeStyle,null);
  assert.equal(hypot(landing.bank,landing.pitch),0);
});
