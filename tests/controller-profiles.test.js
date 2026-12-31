import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__BALANCE__=true;
const {controllerPreset,decode}=await import('../src/pads.js');
const {createInputs}=await import('../src/input.js');
const {readController,nextController}=await import('../src/controller-options.js');
const {Match,DT}=await import('../src/sim.js');
delete globalThis.__BALANCE__;

function pad(id='GameSir Nova Lite',index=0,axes=[0,0,0,0],mapping='standard',n=17){
  return {id,index,axes,mapping,buttons:Array.from({length:n},()=>({pressed:false,value:0}))};
}
function sample(p,choice){
  const {map,layout}=controllerPreset(p,choice);
  return ()=>decode(p,map,layout);
}
function connect(t,pads,choice='auto'){
  const elements={},saved=new Map(),commands=[];
  const el=()=>({firstElementChild:{style:{}},classList:{add(){},toggle(){}},style:{},
    append(node){if(node.id)elements[node.id]=node;},
    appendChild(node){elements[node.id]=node;},setAttribute(){},replaceChildren(){}});
  const $=id=>elements[id]??=el();
  for(const [name,value] of Object.entries({
    document:{createElement:el},navigator:{getGamepads:()=>pads},location:{search:''},
    localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,v)=>saved.set(key,v)},addEventListener(){}
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
  }
  const input=createInputs($,key=>commands.push(key),()=>{},choice);
  const ride=()=>{input.poll();return input.read(0,false,false,true);};
  return {input,commands,saved,$,ride};
}

test('Auto recognizes Nintendo lettering even when the browser maps positions to standard',()=>{
  for(const id of ['Pro Controller','Nintendo Switch Pro Controller','057e-2009','Switch Gamepad']){
    for(const mapping of ['standard','']){
      const p=pad(id,0,undefined,mapping);
      assert.equal(controllerPreset(p).layout,'switch');
      assert.equal(controllerPreset(p,'xbox').layout,'xbox');
    }
  }
  assert.equal(controllerPreset(pad('GameSir Nova Lite')).layout,'xbox');
  assert.equal(controllerPreset(pad('DualSense')).layout,'classic');
  assert.equal(controllerPreset(pad('Tiny stick',0,[0,0],'',2),'switch').layout,'classic');
});

test('Controller links are temporary and changing the option saves only valid choices',t=>{
  const {saved}=connect(t,[]);
  assert.equal(readController(),'auto');
  assert.equal(nextController('auto'),'xbox');
  assert.equal(nextController('xbox'),'switch');
  location.search='?pad=classic';
  assert.equal(readController(),'classic');
  assert.equal(saved.get('splashrush.controller'),'switch');
  location.search='?pad=invalid';
  assert.equal(readController(),'switch');
  saved.set('splashrush.controller','missing');
  assert.equal(readController(),'auto');
  localStorage.getItem=()=>{throw Error('disabled');};
  assert.equal(readController(),'auto');
});

test('Right X is unused, including at the extremes and while reversing or banking',()=>{
  for(const layout of ['switch','xbox']){
    const p=pad(),read=sample(p,layout);
    p.buttons[7].value=.75;
    p.buttons[5].pressed=true;
    for(const y of [-1,-.62,-.09,0,.09,.62,1]){
      p.axes=[-.4,-.55,0,y];
      const base=read();
      assert.equal(base.lean,.75);
      assert.ok(base.helmX<0&&base.trim>0&&base.jump&&!base.boost);
      assert.equal(base.throttle,y<=-.1?-y:0);
      assert.equal(base.brake,y>=.1?y:0);
      for(const x of [-1,-.4,.4,1]){p.axes[2]=x;assert.deepEqual(read(),base);}
    }
    p.buttons[6].value=.75;
    assert.equal(read().lean,0);
    p.buttons[7].value=0;
    assert.equal(read().lean,-.75);
  }
});

test('Raw GameSir triggers share neither stick axis nor the Start button',()=>{
  const p=pad('GameSir Nova Lite',0,[0,0,-1,0,0,-1,0,0],'',11),read=sample(p,'xbox');
  assert.equal(read().lean,0);
  p.axes=[.5,0,-1,-1,-.8,.5,0,0];
  p.buttons[7].pressed=true;
  const c=read();
  assert.ok(c.pause&&!c.brake&&!c.jump);
  assert.equal(c.throttle,.8);assert.equal(c.lean,.75);assert.equal(c.helmX,.5);
  p.axes[3]=1;
  assert.deepEqual(read(),c);
});

test('Waking a raw pad with the left trigger down keeps steering, brake and pause separate',()=>{
  for(const name of ['GameSir Nova Lite','Xbox Wireless Controller']){
    const p=pad(name,0,[0,0,1,0,0,-1],'',11),read=sample(p,'xbox');
    assert.equal(read().lean,-1);
    p.buttons[7].pressed=true;
    p.axes[2]=-1;p.axes[3]=-1;p.axes[4]=.7;
    const c=read();
    assert.ok(c.pause&&c.lean===0&&c.brake===.7&&!c.throttle);
  }
});

test('A held confirm cannot become a Back press while switching profiles',t=>{
  const p=pad(),{input,commands}=connect(t,[p],'xbox');
  p.buttons[0].pressed=true;input.poll();
  input.setController('switch');input.poll();input.poll();
  assert.deepEqual(commands,['Enter']);
  p.buttons[0].pressed=false;input.poll();p.buttons[0].pressed=true;input.poll();
  assert.deepEqual(commands,['Enter','Escape']);
  assert.equal(input.layout(),'switch');
  assert.match(input.driveHint(),/ZL\/ZR/);
});

test('Custom assignments survive profile changes without changing the other layouts',t=>{
  const p=pad(),{input,ride,$}=connect(t,[p],'switch');
  ride();$('modal').open=true;input.openPads();
  $('bind-item').onclick();
  p.buttons[10].pressed=true;input.poll();
  $('modal').open=false;
  p.buttons[10].pressed=false;input.endStep();ride();
  for(const profile of ['xbox','classic','switch']){
    input.setController(profile);ride();
    p.buttons[10].pressed=true;
    assert.equal(ride().item,profile==='switch');
    p.buttons[10].pressed=false;input.endStep();ride();
    assert.equal(input.itemKey(0),profile==='switch'?'B10':'X');
  }
});

test('Two automatic profiles steer by map and can bank, pitch or reverse independently',t=>{
  const a=pad('Pro Controller'),b=pad('Xbox Wireless Controller',1);
  const {input}=connect(t,[a,b]);
  a.axes[1]=-1;a.axes[3]=-1;a.buttons[6].pressed=true;a.buttons[3].pressed=true;
  b.axes[1]=1;b.buttons[12].pressed=true;b.buttons[2].pressed=true;
  input.poll();
  const blue=input.read(0,true),coral=input.read(1,true);
  assert.equal(blue.z,-1);assert.equal(blue.trim,0);assert.equal(blue.lean,-1);
  assert.equal(coral.z,1);assert.equal(coral.trim,1);assert.equal(coral.lean,0);
  assert.ok(blue.item&&coral.item&&!blue.jump&&!coral.jump);
  assert.equal(blue.throttle,1);assert.equal(coral.throttle,0);
  a.buttons[6].pressed=b.buttons[12].pressed=false;
  a.axes[1]=b.axes[1]=0;b.axes[3]=1;
  input.endStep();input.poll();
  const m=new Match({map:'coast',mode:1,local:true,ride:'map',balance:true,waves:false});
  m.serveBall();
  for(let i=0;i<60;i++){
    m.time+=DT;
    for(const p of m.ps)m.drive(p,input.read(p.id,true),DT);
  }
  assert.ok(!m.ps[0].reversing&&m.ps[0].vz<0);
  assert.ok(m.ps[1].reversing&&m.ps[1].vz<0);
});
