import * as T from 'three';

// The sky and its reflection share a sun direction. The camera can move
// across the court without the sun sticking to a building or to the ball.
const sunsetDirection=new T.Vector3(-.086,.034,-1).normalize();
const skyFragment=/* glsl */`
  uniform vec3 sunset;
  uniform float seconds;
  varying vec3 dir;
  void main(){
    vec3 d=normalize(dir);
    float h=d.y+.026;
    float dist=length(d-sunset);
    vec3 apricot=vec3(1.,.345,.087);
    vec3 coral=vec3(.99,.106,.183);
    vec3 lavender=vec3(.388,.085,.441);
    vec3 ink=vec3(.030,.022,.265);
    vec3 col=mix(apricot,coral,smoothstep(-.02,.148,h));
    col=mix(col,lavender,smoothstep(.103,.302,h));
    col=mix(col,ink,smoothstep(.23,.58,h));
    float glow=exp(-dist*4.6);
    col+=vec3(.75,.49,.068)*glow;
    // Wisps of high cloud catch the sun above the sculpted cumulus.
    float x=d.x+.003*seconds;
    float y=h+.008*sin(12.*x)+.003*cos(31.*x);
    float wisp=(1.-smoothstep(.0,.017,abs(y-.143)))*smoothstep(.1,.77,sin(17.*x));
    wisp+=(1.-smoothstep(.0,.011,abs(y-.198)))*smoothstep(.04,.87,cos(14.*x));
    col+=wisp*vec3(.25,.135,.05);
    float radius=.059;
    float disc=1.-smoothstep(radius-.0016,radius+.0016,dist);
    vec3 sunColor=mix(vec3(1.,.48,.085),vec3(1.,1.,.83),smoothstep(-.045,.036,d.y-sunset.y));
    col=mix(col,sunColor,disc);
    col+=vec3(.43,.26,.088)*exp(-abs(dist-radius)*97.);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

const cloudVertex=/* glsl */`
  varying vec3 tint;
  uniform vec3 sunset;
  void main(){
    vec3 w=(modelMatrix*vec4(position,1.)).xyz;
    // Let the low cloud bank slip behind the hills as the sun drops.
    w.y+=mix(-5.4,1.9,smoothstep(13.9,17.4,w.y));
    vec3 d=normalize(w-cameraPosition);
    float h=d.y+color.r*.074;
    float glow=exp(-length(d-sunset)*3.9);
    vec3 a=mix(vec3(.71,.077,.155),vec3(.241,.055,.34),smoothstep(.093,.37,h));
    vec3 b=mix(vec3(1.,.37,.144),vec3(.94,.181,.42),smoothstep(.155,.45,h));
    tint=mix(a,b,smoothstep(.61,.99,color.r)*.88);
    tint+=vec3(.63,.35,.079)*glow;
    gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`;
const cloudFragment=/* glsl */`
  varying vec3 tint;
  void main(){
    gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
  }`;

// Reuse the daytime vertex displacement, time and wave atlas. Dusk keeps
// the floor markings visible under the warm reflection and the stadium LEDs.
const poolFragment=/* glsl */`
  uniform sampler2D atlas;
  uniform vec3 sunset;
  uniform float t;
  varying vec3 surface;
  varying vec2 slope;
  varying float crest;
  float lineAt(float d,float w){
    float aa=max(.006,.6*fwidth(d));
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  void main(){
    vec2 p=surface.xz;
    vec3 eye=normalize(cameraPosition-surface);
    vec2 bounds=vec2(14.,22.)-abs(p);
    float wall=min(bounds.x,bounds.y);
    vec4 a=texture2D(atlas,p*vec2(.055,.078)+t*vec2(.007,-.023));
    vec4 b=texture2D(atlas,mat2(.14,.07,-.09,.24)*p+t*vec2(.049,.021));
    vec2 warp=a.rg-.5,tiny=b.rg-.5;
    vec2 n=slope+warp*.30+tiny*.18;
    vec3 normal=normalize(vec3(-n.x,1.,-n.y));
    vec3 ray=reflect(-eye,normal);
    float grazing=1.-clamp(dot(eye,normal),0.,1.);
    float fresnel=grazing*grazing;

    vec2 bed=p-(.76+.15*surface.y)*eye.xz+.92*slope+.23*warp+.079*tiny;
    vec2 uv=bed*.077+warp*.031+t*vec2(.004,.006);
    vec4 c=texture2D(atlas,uv);
    vec4 d=texture2D(atlas,mat2(.61,-.95,.95,.61)*uv+.018*tiny+vec2(.04,-.013*t));
    float glow=c.b*(.25+.75*d.a)+d.b*(.18+.65*c.a);
    vec2 tile=abs(fract(bed*2.+.5)-.5);
    vec2 aa=clamp(fwidth(bed)*1.3,vec2(.008),vec2(.23));
    vec2 seam=1.-smoothstep(vec2(.0),.033+aa,tile);
    float grid=max(seam.x,seam.y)*(1.-smoothstep(.085,.38,max(aa.x,aa.y)));
    float across=abs(mod(bed.x,6.)-3.);
    float lane=max(lineAt(across,.083)*(1.-smoothstep(18.9,19.1,abs(bed.y))),
                   lineAt(abs(bed.y)-19.,.103)*(1.-smoothstep(.73,.84,across)));
    float shelf=1.-smoothstep(.3,8.,wall);
    float depth=clamp(.19+.55*shelf+.17*a.a+.21*surface.y-.9*slope.y,0.,1.);
    vec3 water=mix(vec3(.009,.051,.314),vec3(.003,.423,.646),depth);
    water*=1.-.092*grid-.29*lane;
    water+=vec3(.018,.138,.18)*glow*(1.-.76*fresnel);

    // Low clouds, the opposite bank and the setting sun break into separate
    // bands. Reflections follow the normal of the displaced surface.
    float skyH=smoothstep(.01,.53,ray.y);
    vec3 sky=mix(vec3(.89,.135,.18),vec3(.179,.042,.335),skyH);
    sky+=vec3(.27,.075,.04)*smoothstep(.56,.81,a.a+.19*b.a+.08*ray.y);
    sky=mix(vec3(.031,.011,.147),sky,smoothstep(-.07,.15,ray.y));
    water=mix(water,sky,min(.86,.06+.94*fresnel));
    float path=abs(ray.x-sunset.x+.058*warp.y);
    float light=exp(-path*6.)*smoothstep(.36,.97,-ray.z);
    float glint=pow(max(0.,dot(ray,sunset)),94.);
    float spark=smoothstep(.54,.89,b.a+.28*a.b+.18*warp.x);
    water+=vec3(.46,.104,.047)*light*(.34+.84*spark);
    water+=vec3(1.,.59,.188)*glint*(.48+.92*spark);
    water+=vec3(.12,.18,.25)*smoothstep(.08,.26,n.y+.16*warp.x)*(.35+.65*b.a);

    float led=exp(-max(0.,bounds.x+.62*n.x)*.69);
    float strip=.15+.85*smoothstep(-.45,.89,cos(p.y*1.57-1.6*warp.y+2.7*n.x));
    water+=mix(vec3(.004,.52,.86),vec3(.69,.021,.166),step(0.,p.x*p.y))*led*strip;
    float noise=b.a*.36+a.a*.28+.18*a.b+.18*b.b;
    float rim=1.-smoothstep(.045,.15,wall-.29*noise+.08);
    float froth=(1.-smoothstep(.15,.83,wall))*smoothstep(.49,.65,noise);
    float cap=smoothstep(.78,1.07,crest+.22*(a.a-.5))*smoothstep(.31,.64,noise);
    water=mix(water,vec3(.75,.91,1.),clamp(.92*rim+froth+cap,0.,1.));
    gl_FragColor=vec4(water,1.);
    #include <colorspace_fragment>
  }`;

// A single batch of soft light sources, depth tested against stadium geometry.
function floodlights(scene){
  const pos=[],size=[],uv=[],colors=[],indices=[];
  function flare(x,y,z,w,h,color){
    const c=new T.Color(color),i=pos.length/3;
    for(const a of [-1,1])for(const b of [-1,1]){
      pos.push(x,y,z);uv.push(a,b);size.push(w,h);colors.push(c.r,c.g,c.b);
    }
    indices.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      flare(s*22.87,11.8,k*18.6,4.6,3.8,0xc0e2ff);
      flare(s*22.87,11.8,k*18.6,5.6,.64,0xd1e7ff);
    }
    flare(s*23.9,10.4,-31.97,5.9,3.3,0xffdbac);
    flare(s*23.9,10.4,-31.97,6.6,.6,0xffe6d2);
    for(let j=-5;j<=5;j++)flare(s*13.91,.54,4*j,1.28,.76,s*j<0?0x37efff:0xff5381);
  }
  for(let i=-4;i<=4;i++)flare(i*1.28,7.9,-29.53,1.15,.85,0xffcb76);
  const geom=new T.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['radiusXY',size,2],['uv',uv,2],['color',colors,3]])
    geom.setAttribute(name,new T.Float32BufferAttribute(data,n));
  geom.setIndex(indices);
  const shader=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,vertexColors:true,
    depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`attribute vec2 radiusXY; varying vec2 coord; varying vec3 tint;
      void main(){
        coord=uv;tint=color;
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=uv*radiusXY;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec2 coord; varying vec3 tint;
      void main(){
        float r=dot(coord,coord);
        float a=(.42*exp(-7.*r)+.52*exp(-52.*r))*(1.-smoothstep(.5,1.,r));
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`
  });
  const lights=new T.Mesh(geom,shader);
  lights.name='Atardecer · luces de pista';lights.frustumCulled=false;
  lights.renderOrder=1;lights.visible=false;scene.add(lights);return lights;
}

// Warm window panes are emissive, independent of the direction of sunlight.
// The stands, palms and hotel are one mesh, so use the glazing's original
// vertex colours and distance from the pool to isolate only the windows.
function hotelAtDusk(day){
  const mat=day.clone();
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n site=position;');
    shader.fragmentShader='varying vec3 site;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      if((site.z < -39. || abs(site.x)>36.) && vColor.r<.042 && vColor.g>.118 && vColor.g<.29 && vColor.b>.30 && vColor.b<.46){
        vec2 room=floor(vec2((abs(site.x)>36.?site.z:site.x)*.37,site.y/2.78));
        float lit=fract(sin(dot(room,vec2(19.1601,41.313)))*251.718);
        outgoingLight=mix(vec3(.044,.018,.162),vec3(1.,.462,.09),smoothstep(.47,.67,lit));
      }
      #include <opaque_fragment>`);
  };
  return mat;
}

export function createSunset(scene){
  const dome=scene.children.find(o=>o.renderOrder===-99&&o.material?.isShaderMaterial);
  const water=scene.getObjectByName('Agua · piscina de competición');
  const clouds=scene.getObjectByName('Nubes');
  const hotel=scene.getObjectByName('Gradas · palmeras · hotel');
  const ambient=scene.children.find(o=>o.isHemisphereLight);
  const [key,fill]=scene.children.filter(o=>o.isDirectionalLight);
  const original=[ambient,key,fill].map(o=>({color:o.color.clone(),intensity:o.intensity,position:o.position.clone()}));
  const ground=ambient.groundColor.clone(),fog=scene.fog,background=scene.background;
  const haze=new T.Fog(0xff937d,42,128),horizon=new T.Color(0xff9f64);
  const sunset={value:sunsetDirection},seconds={value:0};
  const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sunset,seconds},
    vertexShader:dome.material.vertexShader,fragmentShader:skyFragment});
  const cloud=new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{sunset},
    vertexShader:cloudVertex,fragmentShader:cloudFragment});
  const duskWater=new T.ShaderMaterial({uniforms:{...water.material.uniforms,sunset},
    vertexShader:water.material.vertexShader,fragmentShader:poolFragment,toneMapped:false});
  const lamps=floodlights(scene);
  const surfaces=[[dome,sky],[clouds,cloud],[water,duskWater],[hotel,hotelAtDusk(hotel.material)]]
    .map(([node,dusk])=>({node,dusk,day:node.material}));
  let active=false;
  return (enabled,time)=>{
    seconds.value=time;
    if(active===!!enabled)return;
    active=!!enabled;
    for(const {node,dusk,day} of surfaces)node.material=active?dusk:day;
    scene.fog=active?haze:fog;scene.background=active?horizon:background;
    lamps.visible=active;
    if(active){
      ambient.color.setHex(0xf7b7ef);ambient.groundColor.setHex(0x7796ff);ambient.intensity=1.28;
      key.color.setHex(0xffa45d);key.intensity=3.0;key.position.set(-11,11,-29);
      fill.color.setHex(0xd6ddff);fill.intensity=1.75;fill.position.set(10,18,16);
    }else{
      [ambient,key,fill].forEach((light,i)=>{
        light.color.copy(original[i].color);light.intensity=original[i].intensity;
        light.position.copy(original[i].position);
      });
      ambient.groundColor.copy(ground);
    }
  };
}
