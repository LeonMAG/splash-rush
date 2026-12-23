// Splash Rush · custom race craft and articulated rider. Metres, +Y up, -Z forward.
// Each rigid assembly is a single indexed mesh, including all its painted details.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const {sin,cos,abs,pow} = Math;
const mix = (a,b,f) => a+(b-a)*f;
const blend = (a,b,f) => a.map((v,i)=>mix(v,b[i],f));
const signedPow = (x,k) => Math.sign(x)*pow(abs(x),k);
const colors = new Map();
const color = c => {
  if(!colors.has(c)) colors.set(c,new THREE.Color(c));
  return colors.get(c);
};
// Paint and polycarbonate reflect the HDR stadium. Cloth and rubber
// deliberately keep a broad highlight so the plates and visor read first.
const common={vertexColors:true,side:THREE.DoubleSide};
const paint=new THREE.MeshPhysicalMaterial({...common,metalness:.24,roughness:.32,clearcoat:.77,clearcoatRoughness:.17,envMapIntensity:.81});
const neoprene=new THREE.MeshStandardMaterial({...common,metalness:.03,roughness:.71,envMapIntensity:.56});
const visor=new THREE.MeshPhysicalMaterial({...common,metalness:.62,roughness:.14,clearcoat:.92,clearcoatRoughness:.073,envMapIntensity:1.04});
const metal=new THREE.MeshStandardMaterial({...common,metalness:.67,roughness:.28,envMapIntensity:.82});
const luminous = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});

// Indexed parametric patches preserve smooth, rounded fairings. Separate patches
// on the same assembly give hard edges at the chines and the painted seams.
class Part {
  constructor() {this.positions=[];this.indices=[];this.rgb=[];}
  patch(c,nu,nv,point) {
    const start=this.positions.length/3, stride=nu+1;
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){
      const u=i/nu, v=j/nv;
      this.positions.push(...point(u,v,i,j));
      const rgb=typeof c==='function'? c(u,v,i,j):c;
      const tint=typeof rgb==='number'?color(rgb):rgb;
      this.rgb.push(tint.r,tint.g,tint.b);
      if(i && j) {
        const d=start+j*stride+i;
        this.indices.push(d-stride-1,d-stride,d,d-stride-1,d,d-1);
      }
    }
  }
  quad(c,a,b,d,e) {
    this.patch(c,1,1,(u,v)=>v?(u?d:e):(u?b:a));
  }
  // Loft a series of transverse sections [z, half width, bottom, top].
  loft(c,sections,k=.62,n=16) {
    this.patch(c,n,sections.length-1,(u,v,i,j)=>{
      const [z,w,b,t]=sections[j];
      return [w*signedPow(sin(u*TAU),k), (t+b)/2+(t-b)*.5*signedPow(cos(u*TAU),k), z];
    });
    for(const j of [0,sections.length-1]){
      const [z,w,b,t]=sections[j];
      this.patch(c,n,1,(u,v)=>[v*w*signedPow(sin(u*TAU),k), (t+b)/2+v*(t-b)*.5*signedPow(cos(u*TAU),k),z]);
    }
  }
  oval(c,[x,y,z],[a,b,d],k=1,n=14,m=8){
    this.patch(c,n,m,(u,v)=>{
      const h=(v-.5)*Math.PI, r=cos(h);
      return [x+a*signedPow(r*sin(u*TAU),k),y+b*signedPow(sin(h),k),z+d*signedPow(r*cos(u*TAU),k)];
    });
  }
  // Revolved profiles in any direction. [distance ratio,radius] includes end caps.
  rod(c,a,b,r1,r2=r1,n=10){
    const ax=new THREE.Vector3(...a), dir=new THREE.Vector3(...b).sub(ax);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    const tmp=new THREE.Vector3();
    this.patch(c,n,3,(u,v,i,j)=>{
      const f=j<2?0:1, r=j===1?r1:j===2?r2:0;
      return tmp.set(r*cos(TAU*u),0,r*sin(TAU*u)).applyQuaternion(q).add(ax).addScaledVector(dir,f).toArray();
    });
  }
  bake(name,mat=paint){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.rgb,3));
    g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new THREE.Mesh(g,mat);
    mesh.name=name;mesh.castShadow=mat!==luminous;
    return mesh;
  }
}
const ink=0x07132d, graphite=0x192947, steel=0x5d7391, silver=0xadc2db, ice=0xf5ffff;
const sides=[-1,1];
const palettes=[
  {main:0x0b54fb, deep:0x122492, light:0x04deff, hot:0xe5ff25, glass:0x11eafa, digits:'07'},
  {main:0xff4821, deep:0x9f1443, light:0xff1562, hot:0xffeb54, glass:0xffad29, digits:'23'}
];
function makeHull(p) {
  const b=new Part();
  // Bow rail to stern. The deck tapers toward the prow and rises above the spray.
  const stations=[
    [-1.84,.045,.400,-.01,.44],[-1.71,.304,.361,-.10,.54],
    [-1.43,.545,.305,-.195,.67],[-1.02,.697,.263,-.257,.74],
    [-.59,.77,.23,-.27,.53],[-.16,.779,.202,-.26,.34],
    [.42,.763,.182,-.22,.303],[1.06,.722,.168,-.16,.305],
    [1.50,.65,.195,-.11,.314],[1.72,.529,.233,-.06,.31]
  ];
  for (const s of sides) {
    const strip=(c,edgeA,edgeB)=>{
      b.patch(c,1,stations.length-1,(u,v,i,j)=>{
        const [z,w,y,keel,top]=stations[j], [f,h]= (i?edgeB:edgeA)(w,y,keel,top,j);
        return [s*f,h,z];
      });
    };
    const keel=(w,y,k)=>[0,k], chine=(w,y,k)=>[.69*w,k+.113];
    const lip=(w,y)=>[.985*w,y-.066], rub=(w,y)=>[w+.008,y-.022];
    const deck=(w,y)=>[w,y+.019], cap=(w,y,k,t)=>[.84*w,t-.02], mid=(w,y,k,t)=>[0,t+.016];
    strip(graphite,keel,chine);strip(p.deep,chine,lip);strip(ink,lip,rub);
    strip(p.hot,rub,deck);strip(p.main,cap,mid);
    for(const j of [0,stations.length-1]){
      const [z,w,y,k,t]=stations[j];
      b.patch(ink,6,1,(u,v,i)=>{
        const [x,h]=[keel,chine,lip,rub,deck,cap,mid][i](w,y,k,t);
        return [s*x*v,h,z];
      });
    }
    // Cut the race stripes into the shell itself, so no layers can z-fight.
    const stripes=[
      [-3,ice],[-1.661,p.main],[-1.465,p.light],[-1.261,ink],[-1.204,p.main],
      [-1.144,p.hot],[-1.033,p.main],[-.83,p.deep],[-.653,p.main],[-.566,ice],[3,ice]
    ];
    for(let j=1;j<stations.length;j++) {
      const a=stations[j-1],d=stations[j];
      for(let i=1;i<stripes.length;i++){
        const [start,c]=stripes[i-1],[end]=stripes[i];
        if(start>d[0]||end+.224<a[0]) continue;
        b.patch(c,1,7,(u,v)=>{
          const z=THREE.MathUtils.clamp((u?end:start)+v*.224,a[0],d[0]);
          const [,w,y,,t]=blend(a,d,(z-a[0])/(d[0]-a[0]));
          return [s*mix(w,.84*w,v),mix(y+.019,t-.02,v),z];
        });
      }
    }
    // Recessed footwell and outer spray guard.
    const foot=(x,y,z)=>[x*s,y,z];
    b.quad(ink,foot(.264,.357,-.205),foot(.628,.357,-.205),foot(.562,.338,1.31),foot(.235,.338,1.31));
    b.rod(p.deep,foot(.625,.359,-.24),foot(.599,.351,1.25),.044,.045,7);
    for(let i=0;i<7;i++) b.rod(graphite,foot(.331,.364,.02+i*.175),foot(.583,.364,.02+i*.175),.013,.013,6);
    // Rear quarter fairings rise alongside the saddle.
    const topFin=[[.4,.315,.36],[.7,.454,.54],[1.25,.53,.626],[1.57,.558,.406]];
    const bottomFin=[[.4,.54,.322],[.7,.628,.299],[1.25,.606,.292],[1.57,.579,.264]];
    const fin=(arr,j)=>foot(arr[j][1],arr[j][2],arr[j][0]);
    b.patch(p.main,1,3,(u,v,i,j)=>fin(i?topFin:bottomFin,j));
    b.patch(p.light,1,3,(u,v,i,j)=>{
      const [x,y,z]=fin(topFin,j);
      return [x-s*i*.131,y+.022*i,z];
    });
    for(let j=0;j<3;j++){
      const q=fin(topFin,j),r=fin(topFin,j+1);
      b.rod(p.hot,q,r,.021,.021,7);
    }
    for (let j=0;j<3;j++){
      const z=1.008+j*.10;
      b.rod(ink,foot(.552+j*.008,.488,z),foot(.601+j*.003,.358,z-.05),.018,.02,6);
    }
  }
  // Forward fairing, centre intake, two translucent-looking visor facets.
  b.loft(p.main,[[-1.818,.047,.386,.455],[-1.54,.314,.44,.662],[-1.135,.49,.508,.887],[-.786,.49,.492,1.015],[-.49,.382,.312,.928],[-.18,.265,.279,.758],[.28,.287,.251,.769]],.74);
  b.loft(ink,[[-1.72,.028,.48,.502],[-1.403,.132,.575,.8],[-1.042,.193,.692,.979],[-.789,.219,.741,1.059],[-.611,.178,.801,1.025]],.75);
  b.loft(p.light,[[-1.652,.008,.535,.566],[-1.393,.044,.771,.815],[-1.037,.067,.954,.998],[-.784,.085,1.031,1.08]],.72,10);
  b.loft(0x102751,[[-1.095,.175,.857,.925],[-.906,.344,.828,1.104],[-.624,.309,.928,1.225],[-.533,.242,1.036,1.259]],.71);
  for (const s of sides) {
    b.quad(0x29629b,[.033*s,.967,-1.072],[.267*s,.938,-.992],[.273*s,1.192,-.649],[.033*s,1.255,-.55]);
    b.rod(p.light,[s*.295,1.167,-.65],[s*.243,1.25,-.53],.014,.016,7);
    b.rod(ink,[s*.298,1.05,-.752],[s*.5,1.109,-.736],.038,.029);
    b.oval(p.main,[s*.524,1.116,-.706],[.113,.065,.09],.65,10,6);
    b.oval(silver,[s*.532,1.12,-.634],[.083,.042,.022],.57,10,6);
    b.rod(ink,[s*.18,.695,-1.478],[s*.467,.65,-1.186],.042,.071);
    b.rod(ice,[s*.182,.71,-1.493],[s*.477,.673,-1.204],.028,.051);
  }
  // Sewn saddle, moulded cowling and stern platform.
  b.loft(p.deep,[[-.4,.263,.283,.76],[-.15,.297,.311,.909],[.36,.281,.264,.931],[.8,.301,.249,1.01],[1.2,.355,.287,.87],[1.49,.305,.262,.67],[1.602,.235,.266,.524]],.63);
  b.loft(ice,[[-.297,.213,.663,.897],[-.078,.257,.794,.946],[.31,.274,.821,.939],[.772,.307,.881,1.049],[1.18,.322,.714,.956],[1.479,.257,.549,.812],[1.537,.231,.514,.7]],.64);
  b.loft(ink,[[-.287,.188,.806,.93],[-.131,.207,.87,.997],[.312,.235,.88,.997],[.687,.263,.961,1.125],[.958,.29,.88,1.111],[1.21,.304,.815,1.062],[1.438,.27,.711,.919],[1.495,.214,.663,.795]],.71);
  b.loft(p.main,[[.799,.235,.928,1.13],[1.147,.271,.877,1.118],[1.396,.265,.759,1.01],[1.537,.236,.633,.864],[1.577,.212,.532,.755]],.69);
  b.loft(p.light,[[.828,.065,1.092,1.144],[1.154,.081,1.003,1.13],[1.409,.065,.931,1.022],[1.546,.041,.752,.881],[1.582,.032,.7,.785]],.62,10);
  // Raised rear handrail and engine cooling slots.
  for(const s of sides) {
    b.rod(ink,[.277*s,.674,1.175],[.375*s,.72,1.453],.047,.044);
    b.rod(ink,[.375*s,.72,1.453],[.328*s,.69,1.599],.044,.04);
    b.rod(p.hot,[.324*s,.688,1.6],[.093*s,.687,1.62],.034,.035);
    b.rod(ink,[s*.075,.541,1.579],[s*.354,.494,1.5],.072,.075);
    b.rod(0xff1748,[s*.076,.552,1.625],[s*.354,.51,1.553],.036,.042);
    b.rod(ice,[s*.078,.566,1.648],[s*.237,.541,1.604],.012,.013);
    b.rod(steel,[.392*s,.251,1.641],[.431*s,.25,1.703],.073,.063);
    b.rod(ink,[.431*s,.25,1.705],[.456*s,.25,1.751],.046,.044);
  }
  b.rod(graphite,[-.11,.688,1.617],[.113,.688,1.617],.045);
  b.loft(ink,[[1.478,.58,.21,.33],[1.671,.562,.211,.341],[1.74,.499,.211,.311]],.52,12);
  for (let i=-3;i<=3;i++) b.rod(graphite,[i*.116,.333,1.543],[i*.116,.341,1.688],.011,.013,6);
  b.rod(ink,[0,.124,1.533],[0,.124,1.741],.242,.224,16);
  b.rod(steel,[0,.124,1.732],[0,.124,1.798],.21,.202,16);
  b.rod(ink,[0,.124,1.797],[0,.124,1.808],.171,.168,16);
  b.rod(p.light,[0,.124,1.809],[0,.124,1.815],.099,.098,14);
  const hull=b.bake('Monocoque · '+p.digits);
  const c=new Part(),run=new Part();
  for(const s of sides){
    // Curved shoulder intake, machined lip and carbon-fibre vanes.
    const flank=(t,u,out=0)=>{
      const x=.618+.159*t-.056*t*t-.068*u+.035*sin(t*Math.PI)+out;
      return [s*x,.422-.117*t+u*(.235-.079*t),-1.144+.746*t-.046*u];
    };
    c.patch(0x293d53,10,5,(t,u)=>flank(t,u,.012));
    c.patch(0x081329,8,4,(t,u)=>flank(.044+.91*t,.075+.85*u,.018));
    for(let i=0;i<5;i++){
      const v=.155+.153*i;
      c.rod(i%2?steel:silver,flank(v,.1,.025),flank(v-.048,.9,.025),.018,.01,8);
    }
    run.patch(p.light,10,1,(t,u)=>flank(t,.925+.065*u,.018));
    for(let j=0;j<2;j++){
      const q=flank(.055+j*.87,.55,.033);
      c.oval(ice,q,[.009,.014,.014],.85,8,5);
    }
    // Side deflectors follow the slightly curved waterline.
    const rail=(t,u,d=0)=>[s*(.765+.031*sin(t*Math.PI)-.08*t*t+d),.113+.062*u+.031*(1-t),-.62+t*1.98+.08*u];
    c.patch(0x192442,24,2,(t,u)=>rail(t,u));
    run.patch(p.light,22,1,(t,u)=>rail(.085+.81*t,.58+.23*u,.006));
    for(let j=0;j<3;j++){
      c.rod(silver,rail(.15+j*.32,.5,.006),rail(.15+j*.32,.5,.017),.017,.014,7);
    }
    // Swept headlamps and tips on both rear grab handles.
    run.rod(ice,[s*.172,.731,-1.498],[s*.482,.687,-1.198],.019,.026,10);
    run.rod(p.light,[s*.242,.686,-1.465],[s*.475,.635,-1.212],.018,.009,8);
    run.rod(0xff214c,[s*.093,.543,1.655],[s*.345,.491,1.594],.025,.027,10);
    // White number plate on the rear haunch.
    const plate=(x,y,d)=>[s*(.609-.051*y+.045*d),.337+.224*y,1.175-s*.146*x-.041*y];
    c.patch(ink,3,3,(u,v)=>plate((u-.5)*2.8,v,1.26));
    number(run,p.digits,ice,(x,y)=>plate(x,.13+.74*y,1.34));
    run.patch(p.hot,2,1,(u,v)=>plate((u-.5)*2.77,v*.082,1.36));
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12,x=.188*cos(a),y=.124+.188*sin(a);
    c.rod(silver,[x,y,1.79],[x,y,1.811],.012,.011,7);
    c.rod(steel,[x*.56,y*.56+.054,1.816],[x*.86,y*.86+.017,1.817],.012,.008,6);
  }
  hull.add(c.bake('Rejillas, aletas y tobera',metal),run.bake('Dorsal y pilotos LED',luminous));
  return hull;
}

// Geometric, slanted race numerals on a curved surface. No canvas or font dependency.
const glyphs={
  0:[[0,0,1,.21],[0,.79,1,1],[0,.21,.27,.79],[.73,.21,1,.79]],
  2:[[0,0,1,.2],[0,.4,1,.6],[0,.8,1,1],[.73,.6,1,.8],[0,.2,.27,.4]],
  3:[[0,0,1,.2],[.12,.4,1,.6],[0,.8,1,1],[.73,.2,1,.4],[.73,.6,1,.8]],
  7:[[0,.793,1,1],[.71,0,1,.795]]
};
function number(b,digits,c,surface) {
  [...digits].forEach((num,i)=>{
    for (const [x0,y0,x1,y1] of glyphs[num]){
      b.patch(c,3,3,(u,v)=>{
        const y=mix(y0,y1,v),x=mix(x0,x1,u)+(num==='7'&&y1<.8?(y-.795)*.59:0);
        return surface((x+i*1.14-1.07)+(y-.5)*.212,y);
      });
    }
  });
}
function makeBody(p){
  const b=new Part();
  // Cross sections of the life vest. All piping follows the same pattern as the jersey.
  const vest=[
    [-.09,.178,.13,.013],[.048,.214,.163,.012],[.153,.201,.154,.002],
    [.231,.221,.162,0],[.409,.255,.185,-.007],[.558,.304,.191,-.012],
    [.647,.331,.174,-.008],[.711,.269,.145,-.002],[.781,.105,.103,-.015]
  ];
  const profile=y=>{
    const j=Math.max(1,vest.findIndex(s=>s[0]>=y));
    const a=vest[j-1],d=vest[j];
    return blend(a,d,(y-a[0])/(d[0]-a[0]));
  };
  const at=(t,y,off=0)=>{
    const [,w,h,z]=profile(y);
    return [(w+off)*signedPow(sin(t),.824),y,z+(h+off)*signedPow(cos(t),.824)];
  };
  const back=(x,y,off=0)=>{
    const [,w,h,z]=profile(y);
    return [x,y,z+h*pow(Math.max(0,1-pow(abs(x/w),2/.824)),.824/2)+off];
  };
  b.patch(ink,24,vest.length-1,(u,v,i,j)=>at(u*TAU,vest[j][0]));
  b.patch(p.main,18,12,(u,v)=>at((u-.5)*2.54,.133+.564*v,.009));
  b.patch(p.deep,18,12,(u,v)=>at((u-.5)*2.5+Math.PI,.154+.533*v,.011));
  b.patch(graphite,24,1,(u,v)=>at(u*TAU,.04+.069*v,.008));
  b.patch(p.hot,24,1,(u,v)=>at(u*TAU,.114+.032*v,.012));
  b.patch(ink,16,4,(u,v)=>at((u-.5)*1.46,.21+abs(u-.5)*.045+v*.388,.015));
  b.patch(p.light,16,1,(u,v)=>at((u-.5)*1.439,.183+abs(u-.5)*.045+v*.023,.017));
  for (const s of sides) {
    b.patch(ice,4,8,(u,v)=>at(s*(.718+.17*u+.12*v),.234+.407*v+.047*u,.017));
    b.patch(p.light,4,8,(u,v)=>at(s*(.892+.33*u+.125*v),.283+.363*v+.049*u,.017));
    b.patch(p.hot,8,2,(u,v)=>at(s*(u*.926),.637+.049*v-.055*u,.014));
    b.patch(ice,5,6,(u,v)=>at(s*(2.01+u*.36),.19+.44*v+.048*u,.019));
    b.patch(p.main,7,3,(u,v)=>at(Math.PI+s*u*.82,.336+.131*u+.183*v,.019));
    b.patch(p.hot,7,2,(u,v)=>at(Math.PI+s*u*.82,.492+.131*u+.035*v,.022));
    b.patch(ice,7,2,(u,v)=>at(Math.PI+s*u*.755,.405+.127*u+.063*v,.022));
  }
  // Raised shoulder binding and individual seams follow the rigged torso.
  for(const s of sides){
    for(let i=0;i<2;i++){
      b.patch(i?steel:ink,3,16,(u,v)=>at(s*(1.055+.135*u+.11*v),.16+.42*v-.025*u,.021+i*.001));
    }
    for(let j=0;j<9;j++){
      b.patch(ice,1,1,(u,v)=>at(s*(1.114+.029*u+.087*j/9),.197+j*.039+.016*v,.026));
    }
    b.patch(graphite,3,4,(u,v)=>at(s*(.972+u*.44+.15*v),.343+.091*v,.032));
    b.patch(silver,2,1,(u,v)=>at(s*(1.104+u*.116),.356+.067*v,.042));
  }
  number(b,p.digits,ice,(x,y)=>back(x*.132,.292+.248*y,.026));
  b.rod(ink,[0,.683,-.015],[0,.901,-.04],.125,.114);
  b.rod(p.light,[0,.737,-.013],[0,.768,-.015],.153,.15,16);
  b.rod(ink,[0,.764,-.015],[0,.796,-.021],.145,.136,16);
  return b.bake('Chaleco · '+p.digits,neoprene);
}
function makeHelmet(p){
  const b=new Part();
  const polar=(a,h,d=0)=>[(.237+d)*sin(a)*cos(h),(.245+d)*sin(h),(.27+d)*cos(a)*cos(h)];
  b.patch(p.main,32,18,(u,v)=>polar(u*TAU,(v-.5)*Math.PI));
  // Swept decals curve over the shell, from brow to nape.
  const arc=(a,h,d)=>[(.237+d)*sin(a),(.245+d)*cos(a)*sin(h),(.27+d)*cos(a)*cos(h)];
  for(const s of sides){
    b.patch(ice,3,22,(u,v)=>arc(s*(.157+u*.243+.081*sin(v*4)),mix(-.5,2.77,v),.004));
    b.patch(p.light,4,19,(u,v)=>arc(s*(.399+.215*u+.081*sin(v*4)),mix(-.5,2.77,v),.004));
    b.patch(p.hot,8,2,(u,v)=>polar(s*(.44+u*1.185),-.312+.241*v+.608*u,.007));
    b.patch(ink,7,2,(u,v)=>polar(s*(.574+u*.84),-.463+.105*v+.448*u,.006));
    b.patch(ink,2,6,(u,v)=>arc(s*(.243+u*.091),mix(1.532,2.108,v),.009));
  }
  b.patch(p.hot,5,24,(u,v)=>arc((u-.5)*.298,mix(-.51,2.78,v),.004));
  b.patch(ink,26,2,(u,v)=>polar(u*TAU,-.9+v*.199,.006));
  b.patch(ice,26,2,(u,v)=>polar(u*TAU,-.703+v*.144,.007));
  // Face shield and goggle frame. The gradient suggests a reflected horizon.
  const mask=(u,v,d)=>{
    const a=(u-.5)*2.971,h=mix(-.295,.484,v)+.113*(1-cos(a));
    const [x,y,z]=polar(a+Math.PI,h,d);
    return [x,y,z-.022*cos(a)];
  };
  b.patch(ink,26,6,(u,v)=>mask(u,v,.013));
  const glass=new Part();
  const reflected=[0x0b163d,0x2376a5,0x032957,0x031a37,p.glass,0xb7e8ff,0x3875aa];
  glass.patch((u,v,i,j)=>reflected[j],42,6,(u,v)=>mask(.047+u*.906,.089+.824*v,.018));
  b.patch(ice,2,5,(u,v)=>mask(.268+.032*u+.087*v,.286+.437*v,.022));
  b.patch(ice,1,4,(u,v)=>mask(.337+.011*u+.064*v,.447+.276*v,.022));
  b.loft(p.main,[[-.298,.091,-.155,-.093],[-.253,.154,-.187,-.082],[-.131,.2,-.18,-.07],[.024,.207,-.145,-.055]],.7,14);
  b.loft(ink,[[-.31,.054,-.138,-.104],[-.28,.116,-.153,-.086],[-.234,.137,-.162,-.093]],.69,10);
  b.rod(p.hot,[-.061,-.133,-.311],[.061,-.133,-.311],.009,.009,7);
  for(const s of sides){
    b.rod(ink,[s*.203,-.03,-.034],[s*.249,-.03,-.034],.072,.066,14);
    b.rod(silver,[s*.248,-.03,-.034],[s*.257,-.03,-.034],.044,.044,12);
    b.rod(ink,[s*.257,-.03,-.034],[s*.259,-.03,-.034],.025,.023,8);
  }
  b.patch(ink,10,3,(u,v)=>polar((u-.5)*1.103,-.394+v*.298,.013));
  b.patch(p.hot,8,1,(u,v)=>polar((u-.5)*.867,-.267+.044*v,.018));
  for(const s of sides){
    // Visor latches, intake ports, flowing occipital ridges and crown vents.
    b.patch(0x0d2757,16,2,(u,v)=>polar(s*(.055+1.36*u),.357+.27*u+.095*v,.009));
    b.patch(p.light,16,2,(u,v)=>polar(s*(.035+1.36*u),.381+.27*u+.021*v,.011));
    b.patch(ink,3,10,(u,v)=>arc(s*(.285+.111*u),mix(1.69,2.4,v),.014));
    for(let i=0;i<3;i++)b.patch(steel,2,1,(u,v)=>arc(s*(.285+.11*u),1.78+i*.23+v*.039,.016));
    b.rod(ice,[.251*s,-.022,-.032],[.264*s,-.022,-.032],.015,.014,10);
    b.patch(p.light,10,3,(u,v)=>polar(s*(1.73+.74*u),-.49+.136*u+.087*v,.014));
    b.rod(ink,[s*.12,-.106,-.286],[s*.152,-.112,-.229],.014,.011,7);
  }
  const cover=b.bake('Casco integral');
  cover.add(glass.bake('Visera polarizada',visor));
  return cover;
}
function makeLegs(p) {
  const b=new Part();
  b.oval(ink,[0,1.099,.409],[.237,.145,.207],.83);
  for (const s of sides){
    const hip=[s*.163,1.116,.409],knee=[s*.387,.798,-.024],ankle=[s*.453,.493,.345];
    b.rod(graphite,hip,knee,.147,.116,14);
    b.oval(graphite,hip,[.146,.146,.143]);
    const panel=(start,end,c,r0,r1)=>b.rod(c,blend(hip,knee,start),blend(hip,knee,end),r0,r1,12);
    panel(.12,.45,p.deep,.149,.143);panel(.45,.534,p.light,.142,.139);
    panel(.534,.614,ice,.139,.135);
    b.rod(ink,knee,ankle,.109,.081,12);
    b.oval(ink,knee,[.127,.138,.143],.95,12,8);
    b.oval(p.main,[s*.436,.812,-.06],[.093,.129,.124],.82,12,7);
    b.rod(p.hot,[s*.529,.847,-.1],[s*.524,.775,-.045],.012,.013,6);
    b.rod(p.main,blend(knee,ankle,.287),blend(knee,ankle,.602),.111,.108,10);
    b.rod(ice,blend(knee,ankle,.608),blend(knee,ankle,.688),.108,.104,10);
    b.rod(ink,blend(knee,ankle,.682),ankle,.105,.096);
    b.oval(graphite,[s*.46,.446,.238],[.111,.089,.222],.65);
    b.oval(ink,[s*.459,.394,.225],[.118,.041,.234],.51,12,6);
    b.oval(p.light,[s*.459,.445,.087],[.115,.067,.088],.68,12,6);
    b.rod(p.hot,[s*.563,.431,.204],[s*.56,.469,.32],.013,.018,7);
  }
  return b.bake('Botines y rodilleras',neoprene);
}
function makeBars(p) {
  const b=new Part();
  b.rod(ink,[0,-.339,-.068],[0,-.016,0],.115,.079);
  b.rod(steel,[-.245,0,0],[.245,0,0],.032,.032);
  b.oval(ink,[0,.02,0],[.182,.113,.108],.69);
  b.oval(p.light,[0,.054,.084],[.104,.044,.024],.57,10,6);
  for (const s of sides) {
    b.rod(ink,[.177*s,0,0],[.405*s,.056,.055],.037,.035);
    b.rod(graphite,[.373*s,.05,.052],[.574*s,.05,.064],.044,.044);
    b.rod(p.hot,[.572*s,.05,.064],[.59*s,.05,.065],.045,.042);
    b.oval(ink,[s*.471,.049,.059],[.104,.083,.09],.74,12,7);
    b.oval(p.main,[s*.47,.099,.063],[.098,.056,.083],.77,12,6);
    b.rod(ice,[s*.418,.145,.045],[s*.515,.143,.056],.012,.011,7);
    b.oval(graphite,[s*.407,.041,.099],[.049,.054,.063]);
  }
  return b.bake('Manillar y guantes');
}
function makeArm(p,forearm){
  const b=new Part();
  const section=(c,a,d,r0,r1)=>b.rod(c,[0,a,0],[0,d,0],r0,r1,12);
  if (forearm) {
    b.oval(ink,[0,.02,0],[.104,.237,.104],1,12,8);
    section(ink,0,.261,.098,.106);
    section(p.main,.245,.579,.108,.094);
    section(p.light,.57,.65,.096,.091);
    section(ice,.648,.775,.092,.084);
    section(ink,.765,1,.084,.076);
    section(p.hot,.87,.936,.083,.081);
  } else {
    b.oval(p.main,[0,.045,0],[.139,.34,.134],1,14,9);
    section(p.main,.069,.29,.135,.122);
    section(p.hot,.276,.37,.127,.122);
    section(ice,.37,.518,.123,.114);
    section(p.deep,.51,.73,.116,.103);
    section(ink,.724,1,.105,.093);
  }
  return b.bake(forearm?'Antebrazo':'Manga',neoprene);
}

function makeBoost(p){
  const shell=new Part();
  // A short, tapered, pulsing water jet. Foam and spray are world-space effects.
  shell.rod(p.light,[0,0,0],[0,.03,.45],.155,.079,12);
  shell.rod(ice,[0,.03,.43],[0,.084,.91],.084,.005,12);
  for (let i=0;i<5;i++){
    const a=TAU*i/5;
    shell.rod(i%2?p.hot:ice,[.111*cos(a),.111*sin(a),.02],[.176*cos(a),.06+.16*sin(a),.491+i*.071],.038,.002,6);
  }
  const jet=shell.bake('Chorro de turbo',luminous);
  jet.position.set(0,.124,1.816);
  return jet;
}

const axisY=new THREE.Vector3(0,1,0);
function articulation(s,p) {
  const upper=makeArm(p,false),lower=makeArm(p,true);
  const a=new THREE.Vector3(),hand=a.clone(),elbow=a.clone(),axis=a.clone(),dir=a.clone();
  function align(mesh,start,end){
    dir.subVectors(end,start);
    mesh.position.copy(start);
    mesh.scale.y=dir.length();
    mesh.quaternion.setFromUnitVectors(axisY,dir.normalize());
  }
  // Two-bone inverse kinematics. Both hands stay locked to the rotating grips.
  function pose(trunk,bars) {
    a.set(s*.294,.616,-.003).applyQuaternion(trunk.quaternion).add(trunk.position);
    hand.set(s*.47,.056,.075).applyQuaternion(bars.quaternion).add(bars.position);
    axis.subVectors(hand,a);
    const dist=axis.length(); axis.normalize();
    dir.set(.711*s,-.6,.956);
    dir.addScaledVector(axis,-dir.dot(axis)).normalize();
    const length=Math.max(.387,dist*.504);
    elbow.lerpVectors(a,hand,.51).addScaledVector(dir,Math.sqrt(Math.max(.003,length*length-dist*dist*.25)));
    align(upper,a,elbow);
    align(lower,elbow,hand);
  }
  return {upper,lower,pose};
}

export function createRider(team=0,wing=false) {
  const p={...palettes[team===1?1:0]};
  if(wing)Object.assign(p,team?{digits:'32',hot:0xffcbec,light:0xff865a}:{digits:'70',hot:0xe9ffff,light:0x16ffe9});
  const craft=new THREE.Group();
  craft.name='Sport Jet '+p.digits;
  const trunk=makeBody(p), helmet=makeHelmet(p), bars=makeBars(p), jet=makeBoost(p);
  bars.position.set(0,1.26,-.493);
  helmet.position.set(0,1.004,-.064);
  trunk.add(helmet);
  const hull=makeHull(p);
  craft.add(hull,makeLegs(p),bars,trunk,jet);
  // Fine hardware and the clear visor are sub-pixel at long range.
  craft.userData.detail=on=>{
    for(const node of hull.children)node.visible=on;
    for(const node of helmet.children)node.visible=on;
  };
  const arms=sides.map(s=>articulation(s,p));
  for (const {upper,lower} of arms) craft.add(upper,lower);
  // Animation time is absolute. Calls only update pose and never move the root.
  craft.userData.animate=(t=0,speed01=0,steer=0,boost=false,airborne01=0,impact=0,roll=0)=>{
    const speed=THREE.MathUtils.clamp(speed01,0,1);
    const turn=THREE.MathUtils.clamp(steer,-1,1);
    const air=THREE.MathUtils.clamp(airborne01,0,1);
    const breathing=sin(t*3+team)*.008+.012*speed*sin(t*16.5+team);
    // Load the outside arm through the bend and keep the shoulders over the grips
    // in the air. This avoids stretching the elbows during a jump at full lock.
    const crouch=.339+impact*.22+roll*.135+.145*speed+(boost ? .136 : 0)+air*.018+.118*abs(turn)*(1-.68*speed);
    trunk.position.set(.056*turn,1.125+air*.055+breathing-impact*.115-roll*.062,.408-speed*.052-air*.036);
    trunk.rotation.set(-crouch,-.117*turn,-turn*(.183+.099*speed),'ZXY');
    helmet.rotation.set(crouch*.76+.024*sin(t*4.1)+.09*(1-speed)*sin(t*2.7),-.248*turn+.28*(1-speed)*sin(2.35*t+team),-.046*turn-.09*roll,'YXZ');
    bars.rotation.y=-turn*.172;
    for(const arm of arms) arm.pose(trunk,bars);
    jet.visible=!!boost;
    if(boost) jet.scale.set(1+.127*sin(t*36),1+.125*cos(t*34),1+.158*sin(t*42));
  };
  craft.userData.animate(0,0,0,false,0);
  return craft;
}
