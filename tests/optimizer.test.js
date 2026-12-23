import test from 'node:test';
import assert from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute,Scene} from 'three';
import {compactResort,resortReady} from '../src/optimizer.js';
import {createResort} from '../src/resort.js';

test('La compactación conserva el orden de las caras, los colores y la animación',async()=>{
  await resortReady;
  const g=new BufferGeometry();
  const streams={
    position:[3,[0,0,0, 0,1,0, 1,1,0, 0,0,0, 1,1,0, 1,0,0, 0,0,0, 1,0,0, 1,1,0]],
    color:[3,[1,0,0, 1,0,0, 1,0,0, 1,0,0, 1,0,0, 1,0,0, 0,0,1, 1,0,0, 1,0,0]],
    cheer:[2,[1,1, 1,1, 1,1, 1,1, 1,1, 1,1, 1,1, 1,1, 2,1]]
  };
  for(const [key,[size,values]] of Object.entries(streams))
    g.setAttribute(key,new Float32BufferAttribute(values,size));
  assert.ok(compactResort(g));
  assert.equal(g.attributes.position.count,6);
  for(const [key,[size,values]] of Object.entries(streams)){
    const restored=[];
    for(const i of g.index.array)restored.push(...g.attributes[key].array.subarray(i*size,(i+1)*size));
    assert.deepEqual(restored,values);
  }
});

test('El estadio mantiene las caras originales y usa menos de 4 MB de geometría',async()=>{
  await resortReady;
  const pen=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{
    get:(obj,key)=>obj[key]??(()=>{})
  });
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>pen})};
  try{
    const scene=new Scene(),draw=createResort(scene);
    draw(.5);
    let bytes=0,faces=0;
    scene.traverse(o=>{
      if(!o.isMesh)return;
      const {attributes,index}=o.geometry;
      for(const a of Object.values(attributes)){
        assert.equal(a.count,attributes.position.count);
        bytes+=a.array.byteLength;
      }
      bytes+=index?.array.byteLength||0;
      faces+=(index?.count||attributes.position.count)/3;
    });
    assert.equal(faces,119728);
    assert.ok(bytes<4_000_000);
    assert.equal(scene.getObjectByName('Banderas').geometry.index,null);
    assert.ok(scene.getObjectByName('Afición').geometry.attributes.cheer);
  }finally{
    if(old===undefined)delete globalThis.document;
    else globalThis.document=old;
  }
});
