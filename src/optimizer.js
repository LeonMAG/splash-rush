import {BufferAttribute} from 'three';
import {MeshoptSimplifier} from 'meshoptimizer/simplifier';

// Warm up during the menu. If WebAssembly is unavailable the original
// triangle soup still renders, including on browsers with restricted policies.
let available=false;
export const resortReady=MeshoptSimplifier.ready?.then(()=>{
  available=true;
},()=>{})??Promise.resolve();

// Resort meshes have position, colour and (for the audience) a motion channel.
// The remap is only valid for equal attributes. Do not weld a jersey to the
// adjoining skin, or two vertices with different cheering phases, for example.
export function compactResort(g){
  if(!available)return false;
  const {position,color,cheer}=g.attributes;
  const c=color.array,m=cheer?.array;
  const indices=MeshoptSimplifier.generatePositionRemap(position.array,3);
  for(let i=0;i<indices.length;i++){
    const j=indices[i];
    if(i===j)continue;
    if(c[3*i]!==c[3*j]||c[3*i+1]!==c[3*j+1]||c[3*i+2]!==c[3*j+2]||
       (m&&(m[2*i]!==m[2*j]||m[2*i+1]!==m[2*j+1])))indices[i]=i;
  }
  const [remap,count]=MeshoptSimplifier.compactMesh(indices);
  const packed=count<65535?new Uint16Array(indices):indices;
  for(const [key,attr] of Object.entries(g.attributes)){
    const size=attr.itemSize,src=attr.array,dst=new Float32Array(count*size);
    for(let i=0;i<remap.length;i++){
      const j=remap[i];
      if(j===0xffffffff)continue;
      for(let k=0;k<size;k++)dst[j*size+k]=src[i*size+k];
    }
    g.setAttribute(key,new BufferAttribute(dst,size));
  }
  g.setIndex(new BufferAttribute(packed,1));
  return true;
}
