import test from 'node:test';
import assert from 'node:assert/strict';
import {DT,Match,idle} from '../src/sim.js';
import {deckNormal} from '../src/aerial.js';

function setup(options={}){
  const events=[];
  const m=new Match({map:'coast',mode:1,waves:false,balance:true,ride:'manual',jumpStyle:'normal',
    emit:(e,id)=>{if(!id)events.push(e);},...options});
  m.serveBall();events.length=0;
  const p=m.ps[0];
  Object.assign(p,{z:12,vz:0,x:0,angle:0});
  function step(input,n=1){
    for(let i=0;i<n;++i){m.time+=DT;m.drive(p,{...idle,...input},DT);}
  }
  return {p,step,events};
}

test('Preloading the rails with the actual stick redirects the launch in both pools',()=>{
  for(const map of ['classic','coast'])for(const lean of [-1,1]){
    const {p,step}=setup({map});
    step({lean},240);
    assert.ok(lean*p.bank>.7&&lean*p.bank<.9&&!p.y);
    step({jump:true,lean});
    assert.ok(p.y>0&&p.vx*lean>1.35);
    step({jump:true,lean},29);
    assert.ok(p.vx*lean>5&&p.vy>0);
  }
});

// Integrate consecutive deck normals, independent of how angles are stored.
function turn(lean,trim,second=0,jumpStyle='normal'){
  const {p,step,events}=setup({jumpStyle});
  let previous=0,sweep=0,full=0;
  const length=Math.hypot(lean,trim);
  for(let i=0;i<320;i++){
    step({jump:i<30||second&&i===second,lean,trim});
    const n=deckNormal(p);
    const angle=Math.atan2((n.x*lean-n.z*trim)/length,n.y);
    const delta=Math.atan2(Math.sin(angle-previous),Math.cos(angle-previous));
    assert.ok(delta>=-1e-6&&delta<.11,'no reversal or discontinuity at inversion');
    sweep+=delta;previous=angle;
    if(!full&&sweep>=2*Math.PI)full=(i+1)*DT;
    if(full&&second)break;
    if(!p.y)break;
  }
  return {full,p,sweep,events};
}

test('A high jump clears one full rotation on either axis and on a diagonal',()=>{
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,-1]]){
    const {full,p,sweep,events}=turn(x,y);
    assert.ok(full>1.3&&full<1.43&&sweep<2.25*Math.PI);
    assert.ok(!p.out&&!p.y&&!p.secondSpin);
    assert.deepEqual(events,['jump','splash']);
  }
});

test('A second press speeds up a held roll without adding an animated flip',()=>{
  for(const style of ['flip','normal'])for(const side of [-1,1]){
    const {p,full}=turn(side,0,34,style);
    assert.ok(full>.78&&full<1&&p.y>0);
    assert.ok(p.manualSpin&&p.secondSpin&&!p.canFlip);
    assert.ok(p.bankRate*side>8&&p.bankRate*side<8.5);
  }
});

test('Neutral arrests a roll, holds the angle briefly and then rights the craft',()=>{
  for(const second of [false,true]){
    const {p,step}=setup();
    step({jump:true,lean:1},30);
    step({lean:1},4);
    if(second)step({lean:1,jump:true},4);
    const release=p.bank;
    step({},10);
    const caught=p.bank;
    assert.ok(caught>release&&caught-release<.2);
    step({},7);
    assert.ok(Math.abs(p.bank-caught)<.01&&Math.abs(p.bankRate)<.04);
    step({},26);
    assert.ok(p.bank<caught-.3&&p.y>0);
  }
});

test('Partial stick trims the rotation and a counter input reverses it immediately',()=>{
  for(const jumpStyle of ['normal','flip']){
    const {p,step,events}=setup({jumpStyle});
    step({lean:.28,jump:true},30);
    step({lean:.28},4);
    assert.ok(p.bankRate>.9&&p.bankRate<1.2);
    step({lean:.28,jump:true});
    assert.equal(p.manualSpin,true);
    step({lean:1},24);
    assert.ok(p.bankRate>7);
    step({lean:-1},4);
    assert.ok(p.bankRate<0);
    step({lean:-1,jump:true},8);
    assert.ok(p.bankRate<-5);
    assert.equal(events.filter(e=>e==='dodge').length,1);
    step({},300);
    assert.ok(!p.secondSpin&&!p.out&&!p.y);
  }
});

test('A fresh directional flick keeps the original one-shot trick',()=>{
  const {p,step}=setup({jumpStyle:'flip'});
  step({jump:true},30);step({},5);step({jump:true,lean:1});
  assert.ok(p.flip>0&&p.flipRight===1&&!p.manualSpin);
  step({lean:1},24);
  assert.ok(Math.abs(p.bank)<.01);
});

test('The landing dip cannot steer a neutral follow-up jump',()=>{
  for(const map of ['classic','coast'])for(const ride of ['manual','assist']){
    const {p,step}=setup({map,ride});
    step({jump:true},30);
    for(let i=0;i<240&&p.y>0;i++)step({});
    assert.ok(!p.y&&p.landing>0);
    step({},11);
    step({jump:true},30);
    assert.ok(p.y>1&&Math.hypot(p.vx,p.vz)<1e-8);
  }
});
