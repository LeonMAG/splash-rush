import * as T from 'three';
import {impact} from './goal-sequence.js';
import {waterAtlas} from './water.js';
import {cells,span,spacing,plateWidth,plateHeight,corner,maxDrops,createBasin} from './goal-basin.js';

const common=/* glsl */`
  uniform sampler2D field, atlas;
  uniform vec2 size, center;
  uniform float t, elevation;
  varying vec2 p;
  varying float ridge;
  float hull(vec2 q){
    vec2 d=abs(q)-vec2(${plateWidth/2-corner},${plateHeight/2-corner});
    return min(max(d.x,d.y),0.)+length(max(d,0.))-${corner};
  }
  vec4 sampleWater(vec2 q){
    vec2 uv=q/${cells*spacing}+.5;
    float margin=max(abs(q.x),abs(q.y))/${span/2};
    return (texture2D(field,uv)-vec4(128.,128.,0.,128.)/255.)*(1.-smoothstep(.88,1.,margin));
  }
`;

const vertexShader=common+/* glsl */`
  void main(){
    p=position.xy*size*1.12;
    float x=p.x/size.x;
    ridge=p.y/size.y+.565-1.32*min(t/${impact},1.)+.087*sin(7.*x+3.*t)+.045*sin(17.*x-4.*t)+.024*cos(32.*x+8.*t);
    float h=sampleWater(p).a*2.28+.51*exp(-190.*ridge*ridge);
    h+=.044*sin(dot(p,vec2(2.4,1.3))-3.*t)+.038*sin(dot(p,vec2(-.8,3.8))+2.*t);
    // The displaced surface meets the casing rather than cutting through its face.
    h=mix(min(h,elevation-.1),h,smoothstep(-.18,.16,hull(p-center)));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,h,1.);
  }
`;

const fragmentShader=common+/* glsl */`
  void main(){
    vec4 wave=sampleWater(p);
    vec4 a=texture2D(atlas,p*.104+vec2(.01,-.038)*t);
    vec4 b=texture2D(atlas,mat2(.23,.18,-.18,.23)*p+vec2(.042,.023)*t);
    vec4 fine=texture2D(atlas,p*.93+.17*a.rg+.11*b.rg+wave.rg*.18+vec2(-.09,.075)*t);
    float noise=.48*a.a+.32*b.a+.2*fine.a;
    float edge=ridge+.114*(noise-.5)+.026*(b.b-.5);
    if(edge>.028+.055*fine.a)discard;
    vec2 slope=(a.rg-.5)*.54+(b.rg-.5)*.31+wave.rg*5.5;
    slope+=(fine.rg-.5)*(.08+.52*wave.b);
    slope+=vec2(.105,.057)*cos(dot(p,vec2(2.4,1.3))-3.*t)
          +vec2(-.03,.144)*cos(dot(p,vec2(-.8,3.8))+2.*t);
    slope.y+=.62*sin(edge*21.)*exp(-edge*edge*52.);
    vec3 n=normalize(vec3(-slope,1.));
    vec3 eye=normalize(cameraPosition-vec3(p,wave.a*2.28));
    vec3 ray=reflect(-eye,n);
    float fresnel=pow(1.-clamp(dot(eye,n),0.,1.),3.);
    vec2 bed=p-.56*eye.xy-.78*n.xy;
    vec4 light=texture2D(atlas,bed*.146+vec2(.012,-.015)*t);
    vec4 caustic=texture2D(atlas,mat2(.14,.08,-.08,.14)*bed-.013*t);
    float glow=light.b*caustic.a+caustic.b*light.a;
    float shoal=clamp(.57+.57*p.y/size.y+.27*light.a-.17*length(p/size)+wave.a,0.,1.);
    vec3 water=mix(vec3(.002,.021,.102),vec3(.002,.54,.52),shoal*shoal);
    water+=vec3(.018,.125,.14)*glow*shoal;
    vec3 sun=normalize(vec3(-.44,.58,.82));
    float spec=max(dot(ray,sun),0.);
    water*=.46+.68*max(dot(n,sun),0.);
    vec3 sky=mix(vec3(.052,.51,.86),vec3(1.,.79,.65),smoothstep(.39,.91,ray.y));
    water=mix(water,sky,.05+.61*fresnel+.13*max(0.,ray.y));
    water+=vec3(1.,.88,.75)*(.20*pow(spec,14.)+2.4*pow(spec,234.));
    vec2 local=p-center;
    float shadow=hull(local+sun.xy*elevation);
    water*=.37+.63*smoothstep(-.18,.51+elevation*.2,shadow);
    float reflection=hull(local+ray.xy*.94);
    vec3 team=mix(vec3(.01,.25,1.),vec3(1.,.038,.14),step(0.,local.x));
    water=mix(water,team,(1.-smoothstep(-.25,.25,reflection))*.48*exp(-elevation));
    float foam=max(wave.b,1.-smoothstep(.016,.117,abs(edge)));
    float froth=foam*(.12+.4*fine.a+.5*noise+.19*fine.b+.09*b.b+.34*abs(wave.r));
    water=mix(water,vec3(.17,.79,.92),smoothstep(.14,.66,froth)*.84);
    water=mix(water,vec3(.93,1.,1.),smoothstep(.5,.84,froth));
    gl_FragColor=vec4(water,1.);
    #include <colorspace_fragment>
  }
`;

export function createSurface(scene){
  const basin=createBasin();
  const field=new T.DataTexture(basin.pixels,cells,cells,T.RGBAFormat);
  field.needsUpdate=true;
  field.minFilter=field.magFilter=T.LinearFilter;
  const uniforms={field:{value:field},atlas:{value:waterAtlas()},t:{value:0},
    size:{value:new T.Vector2()},center:{value:new T.Vector2()},elevation:{value:0}};
  const sea=new T.Mesh(new T.PlaneGeometry(1,1,160,160),
    new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}));
  sea.frustumCulled=false;
  scene.add(sea);
  const spray=new T.InstancedMesh(new T.SphereGeometry(1,7,5),
    new T.MeshPhongMaterial({color:0xb6faff,specular:0xffffff,shininess:33}),maxDrops);
  spray.frustumCulled=false;
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(spray);
  const bead=new T.Object3D();
  return {
    reset(){basin.reset();field.needsUpdate=true;},
    set visible(show){sea.visible=spray.visible=show;},
    draw(w,h,t,age,board){
      if(basin.advance(age))field.needsUpdate=true;
      uniforms.t.value=t;
      uniforms.size.value.set(w,h);
      uniforms.center.value.copy(board.position);
      uniforms.elevation.value=board.position.z;
      spray.count=0;
      for(const p of basin.drops){
        bead.position.set(p.x,p.y,p.z);
        const streak=Math.max(0,1-age/.29)*Math.hypot(p.vx,p.vy)*.24;
        bead.scale.set(p.size,p.size,p.size*(1+streak+Math.abs(p.vz)*.14));
        bead.lookAt(p.x+p.vx,p.y+p.vy,p.z+p.vz);
        bead.updateMatrix();
        spray.setMatrixAt(spray.count++,bead.matrix);
      }
      if(spray.count)spray.instanceMatrix.needsUpdate=true;
    }
  };
}
