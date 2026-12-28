import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__BALANCE__=true;
const {decode,preset,gamepads}=await import('../src/pads.js?helm');
delete globalThis.__BALANCE__;
const original=await import('../src/pads.js?original');

function pad(mapping='standard',axes=[0,0,0,0],n=17){
  return {id:'GameSir Nova Lite',index:0,connected:true,mapping,axes,
    buttons:Array.from({length:n},()=>({pressed:false,value:0}))};
}
function near(actual,expected){
  assert.ok(Math.abs(actual-expected)<1e-10,actual+' vs '+expected);
}

test('Relative steering is continuous, symmetric and independent of left stick Y',()=>{
  const p=pad(),{map}=preset(p);
  for(const z of [-1,0,1]){
    p.axes[1]=z;
    let last=-1;
    for(let i=-1000;i<=1000;i++){
      p.axes[0]=i/1000;
      const {x,z:vertical,helmX}=decode(p,map);
      assert.equal(vertical,z);
      assert.equal(x,Math.abs(i)>190?i/1000:0);
      assert.ok(helmX>=last&&helmX-last<.00126);
      last=helmX;
      if(Math.abs(i)<=100)assert.equal(helmX,0);
      if(Math.abs(i)>=500)assert.equal(helmX,i/1000);
    }
  }
  for(const side of [-1,1]){
    p.axes[0]=side*.14;
    const c=decode(p,map);
    near(c.helmX,side*.05);assert.equal(c.x,0);
    assert.ok(!('helmX' in original.decode(p,original.preset(p).map)));
  }
});

test('Raw GameSir triggers and right-stick lean remain independent of fine steering',()=>{
  const p=pad('',[0,0,-1,0,0,-1,0,0],11),{map}=preset(p);
  p.axes=[-.18,1,-.7,.595,0,.7,0,0];
  const c=decode(p,map);
  near(c.helmX,-.1);near(c.lean,.5);near(c.throttle,.85);near(c.brake,.15);
  assert.equal(c.x,0);assert.equal(c.z,1);
  p.axes[0]=.08;p.axes[6]=-1;
  assert.equal(decode(p,map).helmX,-1);
});

test('Learned neutral offsets and discrete directions keep their full travel',()=>{
  const p=pad(),{map}=preset(p);
  map.left=['-0/0.125','b14'];map.right=['+0/0.125','b15'];
  for(const [x,expected] of [[-1,-1],[-.4375,-.5],[.125,0],[.5625,.5],[1,1]]){
    p.axes[0]=x;
    near(decode(p,map).helmX,expected);
  }
  p.axes[0]=.125;
  p.buttons[15].pressed=true;assert.equal(decode(p,map).helmX,1);
  p.buttons[14].pressed=true;assert.equal(decode(p,map).helmX,0);
  p.buttons[15].pressed=false;assert.equal(decode(p,map).helmX,-1);
  const raw=pad('',[0,0,0,0,0,0,0,0,0,3.28],12),hat=preset(raw).map;
  for(let i=0;i<8;i++){
    raw.axes[9]=i*2/7-1;
    assert.equal(decode(raw,hat).helmX,Math.round(Math.sin(i*Math.PI/4))||0);
  }
});

test('The latest poll reaches the first and all subsequent fixed steps without a delayed frame',t=>{
  const p=pad(),nodes={},keys=[];
  let polls=0;
  for(const [k,value] of Object.entries({
    addEventListener:()=>{},localStorage:{getItem:()=>null},
    navigator:{getGamepads(){polls++;return [p];}}
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
  }
  const input=gamepads(k=>nodes[k]??={setAttribute(){}},k=>keys.push(k),()=>{});
  const turns=[[0,0],[.14,.05],[-.14,-.05],[1,1],[-1,-1],[0,0]];
  for(const [x,expected] of turns){
    p.axes[0]=x;
    input.poll();
    for(let i=0;i<2;i++){
      near(input.read(0).helmX,expected);
      input.endStep();
    }
  }
  assert.equal(polls,turns.length);
  assert.deepEqual(keys,['ArrowRight','ArrowLeft']);
});
