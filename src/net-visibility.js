import {Vector4} from 'three';
import {openWaterY} from './seascape.js';
import {waterY} from './water.js';
import {ballAltitude} from './swell.js';

// Two soft apertures in view space. Comparing depths keeps the far net
// intact when a ball flies in front of it. Perspective scales the radius
// continuously, including when looking along the tape or through a post.
const fragment=`
  varying vec3 netPosition;
  uniform vec4 netRider, netBall;
  float clearance(vec4 subject){
    if(subject.z>=-.05)return 1.;
    float scale=netPosition.z/subject.z;
    float distanceToRay=length(netPosition.xy-subject.xy*scale);
    float radius=max(.001,subject.w*scale);
    float behind=smoothstep(0.,.5*subject.w,subject.z-netPosition.z);
    return max(behind,smoothstep(.70,1.,distanceToRay/radius));
  }
`;

// Use a separate material variant so shared paint, opaque depth writes
// and the normal replay and chase shaders are restored exactly on exit.
export function netVisibility(meshes){
  const rider=new Vector4(),ball=new Vector4(),variants=new Map();
  const originals=meshes.map(mesh=>mesh.material);
  let active=false;
  function variant(source){
    if(variants.has(source))return variants.get(source);
    const mat=source.clone();
    mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true;
    mat.customProgramCacheKey=()=>source.customProgramCacheKey()+'-ball-camera';
    mat.onBeforeCompile=(shader,renderer)=>{
      // Preserve goal flex, impact uniforms and the existing goal fade.
      source.onBeforeCompile(shader,renderer);
      shader.uniforms.netRider={value:rider};
      shader.uniforms.netBall={value:ball};
      shader.vertexShader='varying vec3 netPosition;\n'+shader.vertexShader.replace(
        '#include <project_vertex>','#include <project_vertex>\n netPosition=mvPosition.xyz;');
      shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <opaque_fragment>',`
        diffuseColor.a*=mix(.035,1.,min(clearance(netRider),clearance(netBall)));
        #include <opaque_fragment>
      `);
    };
    variants.set(source,mat);
    return mat;
  }
  function project(point,m,camera,obj,radius){
    const {x,y,z}=obj;
    const water=m.open?openWaterY(x,z,m.time,m.wave,m.map):waterY(x,z,m.time,m.wave,m.premier);
    const center=point===rider?water+y+1.1:
      m.open?ballAltitude(y,water):y+Math.max(0,Math.min(1,1.95-y))*water;
    point.set(x,center,z,1).applyMatrix4(camera.matrixWorldInverse);
    point.w=radius;
  }
  return (m,camera)=>{
    const enabled=!!(camera.userData.ballCam&&m);
    if(active!==enabled){
      active=enabled;
      meshes.forEach((mesh,i)=>{mesh.material=active?variant(originals[i]):originals[i];});
    }
    if(!active)return;
    for(const [source,mat] of variants)mat.opacity=source.opacity;
    project(rider,m,camera,m.ps[0],m.ps[0].titan>0?4.1:2.9);
    project(ball,m,camera,m.b,1.85);
  };
}
