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

test('A stick click keeps every direction of weight transfer independent of steering and throttle',()=>{
  for(const layout of ['switch','xbox']){
    const p=pad(),read=sample(p,layout);
    p.buttons[7].value=.75;
    for(const y of [-1,-.595,-.09,0,.09,.595,1])for(const x of [-1,0,1]){
      p.axes=[-.4,-.55,x,y];
      const base=read();
      assert.equal(base.lean,x);
      assert.ok(Math.abs(base.trim-(Math.abs(y)<.19?0:-Math.sign(y)*(Math.abs(y)-.19)/.81))<1e-8);
      assert.ok(base.helmX<0&&base.z===-.55&&!base.jump&&!base.boost&&!base.confirm);
      assert.equal(base.throttle,.75);assert.equal(base.brake,0);
      p.buttons[11].pressed=true;
      assert.deepEqual(read(),{...base,jump:true});
      p.buttons[11].pressed=false;
    }
    p.buttons[6].value=.4;p.buttons[7].value=0;
    assert.equal(read().brake,.4);assert.equal(read().throttle,0);
    assert.deepEqual([read().lean,read().trim],[1,-1]);
  }
});

test('A is for menus, Y switches camera, RB uses an item and R3 never selects a menu entry',t=>{
  const p=pad(),{input,commands,ride}=connect(t,[p],'xbox');
  for(const [layout,confirm,camera] of [['xbox',0,3],['switch',1,2]]){
    input.setController(layout);ride();commands.length=0;
    for(const [index,key] of [[11,'jump'],[confirm,'confirm'],[camera,'camera'],[5,'item'],[4,'boost']]){
      p.buttons[index].pressed=true;
      const frame=ride();
      for(const field of ['jump','item','boost'])assert.equal(frame[field],key===field);
      p.buttons[index].pressed=false;input.endStep();ride();
    }
    assert.deepEqual(commands,['Enter','KeyC','KeyQ','KeyE']);
    assert.equal(input.itemKey(0),layout==='xbox'?'RB':'R');
  }
});

test('A brief R3 click between physics steps survives exactly one step with the stick held',t=>{
  const p=pad(),{input,ride}=connect(t,[p]);
  p.axes[2]=1;p.buttons[7].pressed=true;
  p.buttons[11].pressed=true;input.poll();p.buttons[11].pressed=false;
  const tap=ride();
  assert.ok(tap.jump&&tap.lean===1&&tap.throttle===1&&!tap.item);
  input.endStep();assert.equal(input.read(0,false,false,true).jump,false);
});

test('Older saved defaults cannot restore shoulder jump on the new profiles',t=>{
  const p=pad(),{saved,ride,input}=connect(t,[p],'switch');
  const key='splash.pad.3.switch.'+JSON.stringify([p.id,p.mapping,p.axes.length,p.buttons.length]);
  const old=JSON.stringify({jump:['b5','b1'],item:['b3'],throttle:['-3'],leanRight:['b7']});
  saved.set(key,old);p.buttons[5].pressed=true;p.axes[3]=-1;
  const cmd=ride();
  assert.ok(cmd.item&&!cmd.jump&&cmd.trim===1&&!cmd.throttle);
  assert.equal(saved.get(key),old);
  assert.ok(input.hasStickClick());
});

test('Pads without a right click retain a reachable jump button',t=>{
  const p=pad('Pro Controller',0,[0,0,0,0],'',10);
  const {input,ride}=connect(t,[p]);
  p.buttons[1].pressed=true;
  assert.ok(ride().jump&&!input.hasStickClick());
});

test('Compact raw GameSir has independent signed triggers, right stick, click and Start',()=>{
  const p=pad('GameSir Nova Lite',0,[0,0,-1,0,0,-1,0,0],'',11),read=sample(p,'xbox');
  assert.equal(read().lean,0);
  p.axes=[.5,0,-1,-1,-.8,.5,0,0];
  p.buttons[7].pressed=true;
  const c=read();
  assert.ok(c.pause&&!c.brake&&!c.jump);
  assert.equal(c.throttle,.75);assert.equal(c.lean,-1);assert.equal(c.helmX,.5);
  p.axes[3]=1;p.buttons[7].pressed=false;p.buttons[10].pressed=true;
  assert.deepEqual(read(),{...c,lean:1,pause:false,jump:true});
});

test('Waking a raw pad with the left trigger down keeps steering, brake and pause separate',()=>{
  for(const name of ['GameSir Nova Lite','Xbox Wireless Controller']){
    const p=pad(name,0,[0,0,1,0,0,-1],'',11),read=sample(p,'xbox');
    assert.equal(read().brake,1);assert.equal(read().lean,0);
    p.buttons[7].pressed=true;
    p.axes[2]=-1;p.axes[3]=-1;p.axes[4]=.7;
    const c=read();
    assert.ok(c.pause&&c.lean===-1&&c.trim<0&&!c.brake&&!c.throttle);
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
  assert.match(input.driveHint(),/ZR .*ZL .*RS .*R3/);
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
    assert.equal(input.itemKey(0),{switch:'B10',classic:'X',xbox:'RB'}[profile]);
  }
});

test('Two automatic profiles steer by map and can bank, pitch or reverse independently',t=>{
  const a=pad('Pro Controller'),b=pad('Xbox Wireless Controller',1);
  const {input}=connect(t,[a,b]);
  a.axes[1]=-1;a.axes[2]=-1;a.buttons[7].pressed=true;a.buttons[5].pressed=true;
  b.axes[1]=1;b.axes[3]=-1;b.buttons[5].pressed=true;
  input.poll();
  const blue=input.read(0,true),coral=input.read(1,true);
  assert.equal(blue.z,-1);assert.equal(blue.trim,0);assert.equal(blue.lean,-1);
  assert.equal(coral.z,1);assert.equal(coral.trim,1);assert.equal(coral.lean,0);
  assert.ok(blue.item&&coral.item&&!blue.jump&&!coral.jump);
  assert.equal(blue.throttle,1);assert.equal(coral.throttle,0);
  a.buttons[5].pressed=b.buttons[5].pressed=false;
  a.axes[1]=b.axes[1]=a.axes[2]=b.axes[3]=0;b.buttons[6].pressed=true;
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
