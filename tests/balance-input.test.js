import test from 'node:test';
import assert from 'node:assert/strict';

// Exercise the exact opt-in branch without exporting test hooks.
globalThis.__BALANCE__=true;
const {preset,decode}=await import('../src/pads.js');
const {createInputs}=await import('../src/input.js');
delete globalThis.__BALANCE__;

function pad(id='GameSir Nova Lite',mapping='standard',axes=[0,0,0,0],buttons=17){
  return {index:0,id,mapping,axes,buttons:Array.from({length:buttons},()=>({pressed:false,value:0}))};
}
test('Both sticks and boost can be used together, with neutral drift filtered out',()=>{
  const p=pad(),{map}=preset(p);
  p.axes=[-.75,.45,.16,-1];p.buttons[4].pressed=true;
  const c=decode(p,map);
  assert.deepEqual([c.x,c.z,c.lean,c.boost],[-.75,.45,0,true]);
  for(const x of [-1,-.595,-.2,0,.2,.595,1]){
    p.axes[2]=x;
    const c=decode(p,map);
    assert.ok(Math.abs(c.lean-Math.sign(x)*Math.max(0,Math.abs(x)-.19)/.81)<1e-8);
    assert.equal(c.x,-.75);assert.equal(c.z,.45);
  }
});
test('Raw stick profiles leave the D-pad and signed triggers independent',()=>{
  for(const [id,axes,i] of [
    ['GameSir Nova Lite',[0,0,.02,0,0,-1,0,0],2],
    ['GameSir Nova Lite',[0,0,-1,0,0,-1,0,0],3],
    ['Xbox XInput',[0,0,-1,0,0,-1,0,0],3],
    ['DualSense',[0,0,0,-1,-1,0,0,0],2],
    ['Pro Controller',[0,0,0,0],2],
    ['USB Controller',[0,0,0,0],2],
  ]){
    const p=pad(id,'',axes,12),{map}=preset(p);
    assert.equal(decode(p,map).lean,0);
    if(axes.length===8){
      if(axes[5]===-1){
        axes[5]=.74;
        assert.equal(decode(p,map).throttle,.87);
        assert.equal(decode(p,map).boost,false);
      }
      axes[6]=-1;axes[7]=1;
      assert.deepEqual([decode(p,map).x,decode(p,map).z],[-1,1]);
      assert.equal(decode(p,map).lean,0);
    }
    axes[i]=-1;assert.equal(decode(p,map).lean,-1);
    axes[i]=1;assert.equal(decode(p,map).lean,1);
  }
});
test('Unknown raw layouts can bind tilt without guessing a trigger axis',()=>{
  const p=pad('USB Joystick','',[0,0,0,0,0,0,0,0,0,3.28],12),{map}=preset(p);
  p.axes[2]=p.axes[5]=1;p.axes[9]=-1;
  assert.equal(decode(p,map).lean,0);
  assert.equal(decode(p,map).z,-1);
  map.leanLeft=['b10'];map.leanRight=['+3/0'];
  p.buttons[10].pressed=true;assert.equal(decode(p,map).lean,-1);
  p.buttons[10].pressed=false;p.axes[3]=1;assert.equal(decode(p,map).lean,1);
});

function inputs(t,pads=[],saved=null){
  const events={},elements={},commands=[];
  const el=()=>({
    setAttribute(){},setPointerCapture(){},firstElementChild:{style:{}},
    append(node){elements[node.id]=node;},
    getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})
  });
  const $=id=>elements[id]??=el();
  for(const [name,value] of Object.entries({
    document:{createElement:el},navigator:{getGamepads:()=>pads},
    localStorage:{getItem:()=>JSON.stringify(saved)},addEventListener:(k,fn)=>events[k]=fn
  })){
    const before=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>before?Object.defineProperty(globalThis,name,before):delete globalThis[name]);
  }
  // Replay SR-18 trigger-throttle bindings and their migration in Classic.
  const input=createInputs($,code=>commands.push(code),()=>{},'classic');
  return {input,$,commands,key:(code,down=true)=>events[down?'keydown':'keyup']({code,target:{matches:()=>false},preventDefault(){}})};
}
test('Keyboard lean is independent for both players and released on pause',t=>{
  const {input,key}=inputs(t);
  key('KeyZ');key('KeyD');key('KeyK');key('ArrowUp');key('KeyN');
  const a=input.read(0,true),b=input.read(1,true);
  assert.deepEqual([a.lean,a.x,a.z,b.lean,b.x,b.z],[-1,1,0,1,0,-1]);
  assert.deepEqual([a.throttle,b.throttle,a.brake,b.brake],[undefined,undefined,0,1]);
  assert.equal(input.read(0,false,true).brake,1);
  key('KeyN',false);key('KeyB');
  assert.equal(input.read(0,true).brake,1);
  assert.equal(input.read(1,true).brake,0);
  key('KeyZ',false);
  assert.equal(input.read(0,true).lean,0);
  assert.equal(input.read(0,false,true).lean,1);
  key('KeyX');key('KeyK',false);key('KeyJ');
  assert.equal(input.read(0,true).lean,1);assert.equal(input.read(1,true).lean,-1);
  input.clear();
  assert.equal(input.read(0,true).lean,0);assert.equal(input.read(1,true).lean,0);
  assert.equal(input.read(0,true).brake,0);
});
test('Two controllers stay separate, including the second turn and combined keyboard input',t=>{
  const a=pad(),b=pad();b.index=1;a.axes[2]=1;b.axes[2]=-1;
  a.buttons[7].value=.2;b.buttons[6].value=.3;
  const {input,key}=inputs(t,[a,b]);
  input.poll();key('KeyX');
  assert.equal(input.read(0,true).lean,1);
  assert.equal(input.read(1,true).lean,-1);
  key('KeyX',false);
  assert.equal(input.read(0,false,true).lean,-1);
  assert.equal(input.read(0,true).throttle,.2);assert.equal(input.read(1,true).brake,.3);
  assert.equal(input.read(0,false,true).brake,.3);
  assert.equal(input.read(0,false,true).throttle,0);
});
test('An earlier custom axis keeps its original assignment',t=>{
  const p=pad();p.axes[2]=.87;
  const {input}=inputs(t,[p],{item:['+2/0']});
  input.poll();
  const c=input.read(0,false);
  assert.equal(c.lean,0);assert.ok(c.item);
});
test('Touch steering, tilt and boost use independent pointers and cancel cleanly',t=>{
  const {input,$}=inputs(t);
  const tilt=$('leanTouch'),point=(pointerId,clientX)=>({pointerId,clientX,clientY:50,preventDefault(){}});
  $('stick').onpointerdown(point(1,16));
  tilt.onpointerdown(point(2,67));
  $('boost').onpointerdown(point(3,50));
  tilt.onpointermove(point(3,50));tilt.onlostpointercapture(point(3,50));
  let c=input.read(0,false);
  assert.deepEqual([c.x,c.lean,c.boost],[-1,.5,true]);
  tilt.onpointermove(point(2,0));
  assert.equal(input.read(0,false).lean,-1);
  tilt.onpointercancel(point(2,0));
  c=input.read(0,false);
  assert.deepEqual([c.x,c.lean,c.boost],[-1,0,true]);
  $('brakeTouch').onpointerdown(point(4,50));
  assert.equal(input.read(0,false).brake,1);assert.equal(input.read(0,false).throttle,undefined);
  $('brakeTouch').onpointercancel(point(4,50));
  assert.equal(input.read(0,false).brake,0);
  tilt.onpointerdown(point(4,99));input.clear();
  tilt.onpointermove(point(4,3));
  assert.equal(input.read(0,false).lean,0);
});
test('Standard and raw GameSir put each driving action on a distinct control',()=>{
  for(const mapping of ['standard','']){
    const p=pad('GameSir Nova Lite',mapping),{map}=preset(p);
    for(const [i,k] of [[7,'throttle'],[6,'brake'],[0,'jump'],[2,'item'],[4,'boost']]){
      p.buttons[i].pressed=true;
      for(const v of [.15,.51,.89,1]){
        p.buttons[i].value=v;
        const c=decode(p,map);
        for(const name of ['throttle','brake','jump','item','boost','camera','pause','back']){
          const analog=name==='throttle'||name==='brake';
          assert.equal(c[name],analog?(name===k?v:0):name===k);
        }
      }
      p.buttons[i]={pressed:false,value:0};
    }
  }
});
test('Raw Xbox and PS triggers normalize their entire signed range, independently of roll',()=>{
  for(const [id,axes,l,r,roll] of [
    ['Xbox XInput',[0,0,-1,0,0,-1,0,0],2,5,3],
    ['GameSir Nova Lite',[0,0,-1,0,0,-1],2,5,3],
    ['GameSir Nova Lite',[0,0,0,0,-1,-1],4,5,2],
    ['DualSense',[0,0,0,-1,-1,0],3,4,2],
  ]){
    const p=pad(id,'',axes,11),{map}=preset(p);
    for(const v of [-1,-.8,0,.4,1]){
      p.axes[l]=v;p.axes[r]=-v;p.axes[roll]=-1;
      const c=decode(p,map);
      assert.deepEqual([c.brake,c.throttle,c.lean,c.boost],[(1+v)/2,(1-v)/2,-1,false]);
    }
    p.axes[l]=p.axes[r]=-1;p.buttons[7].pressed=true;
    const c=decode(p,map);
    assert.deepEqual([c.brake,c.throttle],[0,0]);
  }
});
test('Raw Xbox and GameSir keep throttle and lean separate when RT wakes the device',t=>{
  const pads=[pad('GameSir Nova Lite','',[0,0,-1,0,0,1,0,0],11),pad('Xbox XInput','',[0,0,-1,0,0,.5],11)];
  pads[1].index=1;
  const {input}=inputs(t,pads);
  for(const [rt,lt,lean] of [[null,-1,0],[-1,-1,0],[.5,0,-1],[1,-1,1]]){
    for(const p of pads){
      if(rt!==null)p.axes[5]=rt;
      p.axes[2]=lt;p.axes[3]=lean;
    }
    input.poll();
    for(const p of pads){
      const c=input.read(p.index,true);
      assert.deepEqual([c.throttle,c.brake,c.lean],[(p.axes[5]+1)/2,(lt+1)/2,lean],p.id);
    }
  }
});
test('An older raw profile saved at rest also works when RT is down on reconnect',t=>{
  const p=pad('GameSir Nova Lite','',[0,0,-1,0,0,-1,0,0],11),saved=preset(p,false).map;
  saved.camera=['b10'];
  p.axes[5]=1;
  const {input}=inputs(t,[p],saved);
  input.poll();
  const c=input.read(0,false);
  assert.deepEqual([c.throttle,c.brake,c.lean,c.boost],[1,0,0,false]);
});
test('Standard controllers retain stick and trigger positions even with six reported axes',()=>{
  const p=pad('GameSir Nova Lite','standard',[0,0,-1,0,0,1]),{map}=preset(p);
  p.buttons[7].value=.37;
  const c=decode(p,map);
  assert.deepEqual([c.throttle,c.brake,c.lean],[.37,0,-1]);
});
test('A stick steers without throttle and a plugged-in pad never blocks keyboard propulsion',t=>{
  const p=pad(),{input,key}=inputs(t,[p]);
  p.axes[0]=1;input.poll();
  const c=input.read(0,false);
  assert.deepEqual([c.x,c.throttle,c.brake],[1,0,0]);
  p.axes[0]=0;input.poll();key('KeyW');
  assert.equal(input.read(0,false).throttle,undefined);
  key('KeyW',false);p.buttons[7].value=.38;input.poll();
  assert.equal(input.read(0,false).throttle,.38);
  assert.equal(input.itemKey(0),'X');
});
test('Triggerless joysticks retain auto throttle',t=>{
  const p=pad('USB Joystick','',[0,1],2),{input}=inputs(t,[p]);
  input.poll();
  const c=input.read(0,false);
  assert.deepEqual([c.z,c.throttle,c.brake],[1,undefined,0]);
});
test('A and X taps survive an extra poll, while holding A spans every simulation step',t=>{
  const p=pad(),{input}=inputs(t,[p]);
  input.poll();p.buttons[0].pressed=p.buttons[2].pressed=true;input.poll();
  p.buttons[0].pressed=p.buttons[2].pressed=false;input.poll();
  assert.equal(input.read(0,false).jump,true);assert.equal(input.read(0,false).item,true);
  input.endStep();
  assert.equal(input.read(0,false).jump,false);assert.equal(input.read(0,false).item,false);
  p.buttons[0].pressed=true;input.poll();
  for(let i=0;i<36;i++){assert.equal(input.read(0,false).jump,true);input.endStep();}
  p.buttons[0].pressed=false;input.poll();
  assert.equal(input.read(0,false).jump,false);
});
test('Migrating a full older profile replaces defaults without rebinding a custom camera',t=>{
  const p=pad(),saved=preset(p,false).map;
  saved.camera=['b10'];
  const {input,commands}=inputs(t,[p],saved);
  p.buttons[10].pressed=true;p.buttons[7].value=.73;p.buttons[4].pressed=true;p.buttons[2].pressed=true;input.poll();
  const c=input.read(0,false);
  assert.deepEqual([c.throttle,c.brake,c.item,c.boost],[.73,0,true,true]);
  assert.ok(commands.includes('KeyC'));
  assert.equal(input.itemKey(0),'X');
});
test('Custom item and brake remain exclusive when upgrading a controller',t=>{
  const p=pad(),saved=preset(p,false).map;
  saved.item=['b6'];
  const {input}=inputs(t,[p],saved);
  p.buttons[6].pressed=true;input.poll();
  const c=input.read(0,false);
  assert.deepEqual([c.brake,c.item,c.boost],[0,true,false]);
  assert.equal(input.itemKey(0),'LT');
});

test('Right stick up applies positive trim without changing the bars, brake or throttle',()=>{
  const p=pad(),{map}=preset(p);
  p.axes[0]=-.7;p.axes[1]=.9;p.axes[2]=.595;
  p.buttons[6].value=.2;p.buttons[7].value=.75;
  for(const [y,trim] of [[-1,1],[-.595,.5],[-.19,0],[0,0],[.1,0],[.595,-.5],[1,-1]]){
    p.axes[3]=y;
    const c=decode(p,map);
    assert.ok(Math.abs(c.trim-trim)<1e-8);
    assert.ok(Math.abs(c.lean-.5)<1e-8);
    assert.deepEqual([c.helmX,c.z,c.brake,c.throttle],[-.7,.9,.2,.75]);
  }
});
test('Both right stick axes stay clear of signed triggers on raw profiles',()=>{
  for(const [id,axes,l,r,x,y] of [
    ['Xbox XInput',[0,0,-1,0,0,-1,0,0],2,5,3,4],
    ['GameSir Nova Lite',[0,0,-1,0,0,.8],2,5,3,4],
    ['GameSir Nova Lite',[0,0,0,-1,-1,-1],4,5,2,3],
    ['DualSense',[0,0,0,-1,-1,0],3,4,2,5],
    ['DualSense',[0,0,0,-1,.3,0],3,4,2,5],
    ['DualShock 4',[0,0,0,.6,-1,0],3,4,2,5]
  ]){
    const p=pad(id,'',axes,11),{map}=preset(p);
    for(const v of [-1,0,1]){
      p.axes[x]=-v;p.axes[y]=-v;p.axes[l]=v;p.axes[r]=-v;
      const c=decode(p,map);
      assert.deepEqual([c.lean,c.trim,c.brake,c.throttle],[v===0?0:-v,v,(1+v)/2,(1-v)/2],id);
    }
  }
});
test('Ambiguous right sticks can learn trim directions and a nonzero neutral point',()=>{
  const p=pad('USB Joystick','',[0,0,0,.2,0,0,0,0,0,3.28],12),{map}=preset(p);
  p.axes[3]=-1;assert.equal(decode(p,map).trim,0);
  map.leanForward=['-3/0.2'];map.leanBack=['+3/0.2'];
  for(const [value,expected] of [[-1,1],[.2,0],[1,-1]]){
    p.axes[3]=value;assert.equal(decode(p,map).trim,expected);
  }
  map.leanForward=['b10'];p.axes[3]=.2;p.buttons[10].pressed=true;
  assert.equal(decode(p,map).trim,1);
});
test('Earlier right stick bindings retain priority when adding trim',t=>{
  const p=pad(),saved=preset(p).map;
  delete saved.leanForward;delete saved.leanBack;
  saved.item=['-3/0'];
  const {input}=inputs(t,[p],saved);
  p.axes[3]=-1;input.poll();
  const c=input.read(0,false);
  assert.ok(c.item);assert.equal(c.trim,0);
  p.axes[3]=1;input.poll();assert.equal(input.read(0,false).trim,-1);
});
test('Saved signed pedals keep the entire axis when upgrading to two-axis balance',t=>{
  const p=pad(),saved=preset(p).map;
  delete saved.leanForward;delete saved.leanBack;
  saved.brake=['+3/-1'];
  const {input}=inputs(t,[p],saved);
  for(const v of [-1,0,1]){
    p.axes[3]=v;input.poll();
    const c=input.read(0,false);
    assert.equal(c.trim,0);assert.equal(c.brake,(v+1)/2);
  }
});
test('Solo IJKL and both local keyboard layouts aim independently of throttle and jump',t=>{
  const {input,key}=inputs(t);
  const solo=()=>input.read(0,false,false,true);
  for(const [code,x,y] of [['KeyI',0,1],['KeyK',0,-1],['KeyJ',-1,0],['KeyL',1,0]]){
    key(code);
    const c=solo();
    assert.deepEqual([c.lean,c.trim,c.helmX,c.throttle,c.brake],[x,y,0,0,0]);
    key(code,false);
  }
  key('KeyW');key('KeyL');key('KeyI');key('Space');
  const c=solo();
  assert.ok(c.jump&&c.throttle===1&&c.helmX===0);
  assert.ok(Math.abs(c.lean-Math.SQRT1_2)<1e-8&&c.trim===c.lean);
  input.clear();
  key('KeyT');key('KeyH');
  assert.equal(input.read(0,true).trim,1);assert.equal(input.read(1,true).trim,-1);
  assert.equal(input.read(0,false,true).trim,0);
  key('KeyT',false);key('KeyH',false);key('KeyG');key('KeyU');
  assert.equal(input.read(0,true).trim,-1);assert.equal(input.read(1,true).trim,1);
  input.clear();
  assert.equal(solo().trim,0);
});
test('The touch oval normalizes diagonals and keeps its pointer during a second jump',t=>{
  const {input,$}=inputs(t);
  const oval=$('leanTouch'),point=(pointerId,clientX,clientY)=>({pointerId,clientX,clientY,preventDefault(){}});
  oval.getBoundingClientRect=()=>({left:10,top:15,width:140,height:80});
  oval.onpointerdown(point(1,80,31));
  $('leap').onpointerdown(point(2,0,0));
  oval.onpointerdown(point(3,10,95));
  let c=input.read(0,false);
  assert.deepEqual([c.lean,c.trim,c.jump],[0,1,true]);
  oval.onpointermove(point(1,150,95));
  c=input.read(0,false);
  assert.ok(c.lean>0&&c.trim<0&&Math.abs(Math.hypot(c.lean,c.trim)-1)<1e-8);
  oval.onpointerup(point(1,150,95));
  c=input.read(0,false);assert.deepEqual([c.lean,c.trim],[0,0]);
  oval.onpointerdown(point(5,80,79));input.clear();
  assert.equal(input.read(0,false).trim,0);
});
