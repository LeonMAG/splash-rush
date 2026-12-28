import test from 'node:test';
import assert from 'node:assert/strict';
import {preset as mappingFor,decode} from '../src/pads.js';

// These profiles cover the original RT-to-boost controls, including when
// the SR-18 importer reads an existing save. See balance-input for RT gas.
const preset=p=>mappingFor(p,false);
const pad=(id,n=17,mapping='')=>({id,mapping,buttons:Array.from({length:n},()=>({pressed:false,value:0})),axes:[0,0,0,0]});
for(const [id,type,jump] of [['GameSir-Nova Lite','raw',0],['Wireless Controller','ps',1],['Pro Controller','ns',0],['Xbox 360','xbox',0],['USB Joystick','raw',0],['DualSense','standard',0]]){
  test('Profile '+id+' · '+type,()=>{
    const p=pad(id,17,type==='standard'?type:'');const a=preset(p);assert.equal(a.type,type);
    p.buttons[jump].pressed=true;p.buttons[7].value=.65;p.buttons[14].pressed=true;p.axes[1]=.08;
    const c=decode(p,a.map);assert.ok(c.jump&&c.boost&&!c.pause);assert.equal(c.x,-1);assert.equal(c.z,0);
  });
}
test('D-pad supports eight directions and neutral',()=>{
 const p=pad('GameSir',12);p.axes=Array(10).fill(0);p.axes[9]=3.28;
 const {map}=preset(p);assert.equal(decode(p,map).z,0);
 for(let i=0;i<8;i++){p.axes[9]=i*2/7-1;const c=decode(p,map);assert.deepEqual([c.x,c.z],[Math.round(Math.sin(i*Math.PI/4))||0,-Math.round(Math.cos(i*Math.PI/4))||0]);}
});
test('Analog trigger rests at -1 and D-pad uses two axes',()=>{
 const p=pad('Xbox',11);p.axes=[0,0,-1,0,0,-1,0,0];const {map}=preset(p);assert.equal(decode(p,map).boost,false);
 p.axes[5]=.5;p.axes[6]=-1;p.axes[7]=1;const c=decode(p,map);assert.ok(c.boost);assert.deepEqual([c.x,c.z],[-1,1]);
});
