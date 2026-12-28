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
  p.axes=[-.75,.45,.16,-1];p.buttons[7].pressed=true;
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
        assert.ok(decode(p,map).boost);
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
  const events={},elements={};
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
  const input=createInputs($,()=>{},()=>{});
  return {input,$,key:(code,down=true)=>events[down?'keydown':'keyup']({code,preventDefault(){}})};
}
test('Keyboard lean is independent for both players and released on pause',t=>{
  const {input,key}=inputs(t);
  key('KeyZ');key('KeyD');key('KeyK');key('ArrowUp');
  const a=input.read(0,true),b=input.read(1,true);
  assert.deepEqual([a.lean,a.x,a.z,b.lean,b.x,b.z],[-1,1,0,1,0,-1]);
  key('KeyZ',false);
  assert.equal(input.read(0,true).lean,0);
  assert.equal(input.read(0,false,true).lean,1);
  key('KeyX');key('KeyK',false);key('KeyJ');
  assert.equal(input.read(0,true).lean,1);assert.equal(input.read(1,true).lean,-1);
  input.clear();
  assert.equal(input.read(0,true).lean,0);assert.equal(input.read(1,true).lean,0);
});
test('Two controllers stay separate, including the second turn and combined keyboard input',t=>{
  const a=pad(),b=pad();b.index=1;a.axes[2]=1;b.axes[2]=-1;
  const {input,key}=inputs(t,[a,b]);
  input.poll();key('KeyX');
  assert.equal(input.read(0,true).lean,1);
  assert.equal(input.read(1,true).lean,-1);
  key('KeyX',false);
  assert.equal(input.read(0,false,true).lean,-1);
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
  tilt.onpointerdown(point(4,99));input.clear();
  tilt.onpointermove(point(4,3));
  assert.equal(input.read(0,false).lean,0);
});
