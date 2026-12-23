import * as T from 'three';
const {cos,sin,abs,max,min,PI,floor,exp}=Math;
const half=T.DataUtils.toHalfFloat;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const saturate=x=>min(1,max(0,x));
const atten=x=>1/(1+x*x);
const hash=x=>{const a=sin(x*15.361)*74871.127;return a-floor(a);};

// A small linear-HDR radiance map for the physical materials and the sea.
// Bake the distant land, sun, main sources and reflected bounce only once.
// Pitch markings, posts, lightning, wave motion and boats are still dynamic.
export function makeSkyProbe(light){
  const venue=light.venue.value,lake=venue===0,coast=venue===1,storm=venue===2;
  const W=512,H=256,pixels=new Uint16Array(W*H*4);
  const haze=light.haze.value.toArray(),sky=light.skyHigh.value.toArray(),sunlight=light.sunlight.value.toArray();
  const sun=light.sun.value,deep=light.deeps.value.toArray(),surface=light.shallows.value.toArray();
  const flood=storm?[.47,.66,1]:[.86,.94,1],warm=storm?[.22,.44,1]:[1,.51,.22];
  for(let i=0;i<W;i++){
    const a=2*PI*((i+.5)/W-.5),x=cos(a),z=sin(a);
    const crest=.55+.29*sin(a*8.15+.37)+.19*sin(a*19.1)+.08*sin(a*39.4)+.04*hash(i);
    const peak=(lake?.23:coast?.094:.14)*crest;
    const spread=abs(x)/max(.001,abs(z));
    const shore=abs(x)>.72,station=shore&&spread>1.17&&spread<4.2;
    const columns=station?abs((i+12)%15-7):0;
    const hotel=coast&&z<0&&spread>.31&&spread<.91;
    const treeHeight=.067+.045*hash(i);
    const hotelHeight=(spread<.45?.156:spread<.63?.2:.276)*(x>0?.68:1);
    const horizon=max(peak,hotel?hotelHeight:station?.178:lake?treeHeight:.037);
    const sunXZ=x*sun.x+z*sun.z;
    const land=lake?[.018,.123,.14]:coast?[.108,.033,.106]:[.022,.017,.065];
    const LED=z<0?[1,.073,.11]:[.038,.42,1];
    const glint=hash(i+79),room=hash(i>>1);
    for(let j=0;j<H;j++){
      const lat=PI*((j+.5)/H-.5),y=sin(lat),r=cos(lat);
      const sunDot=max(0,y*sun.y+r*sunXZ);
      let c;
      if(y<0){
        c=mix(deep,surface,.075+.24*(1+y)+.06*sin(i*.27)*cos(j*.73));
        for(let k=0;k<3;k++)c[k]*=1.2;
      }else if(y<horizon){
        c=land.slice();
        for(let k=0;k<3;k++)c[k]*=.54+glint*.49+.18*sin(56*a);
        if(hotel&&y<hotelHeight){
          const window=Math.floor(y*134)%3===1&&i%3!==0;
          c=window?(room>.68?[2.1,1.08,.38]:[.033,.048,.12]):[.55,.18,.16];
        }else if(station&&y<.178){
          c=y<.051||y>.157?LED.slice():[.021,.053,.155];
          if(y<.052&&glint>.44)c=flood.slice();
        }else if(lake&&y>treeHeight&&y>.17)c=[.58,.85,1.24];
      }else{
        const v=1-exp(-y*(storm?9:4.7));
        c=mix(haze,sky,v);
        const cirrus=.55+.25*sin(27*a+lat*4)+.2*sin(7*a-lat*36);
        if(coast)c=mix(c,[.98,.068,.15],cirrus*.49*exp(-abs(y-.15)*8));
        if(lake)c=mix(c,[1,1,1],saturate((cirrus-.58)*2)*.78);
      }
      const lamps=station?atten(columns/.85)*atten((y-.218)/.012)*8.4:0;
      const strip=shore?atten((y-.031)/.014)*(.42+.74*glint):0;
      const flare=exp((sunDot-1)*24)*.67+exp((sunDot-1)*1820)*(storm?5.4:15.5);
      const k=(i+j*W)*4;
      for(let d=0;d<3;d++){
        const radiance=c[d]+sunlight[d]*flare+flood[d]*lamps+warm[d]*strip;
        pixels[k+d]=half(max(0,radiance));
      }
      pixels[k+3]=half(1);
    }
  }
  const probe=new T.DataTexture(pixels,W,H,T.RGBAFormat,T.HalfFloatType);
  probe.name='Sonda de luz · '+['Lago','Costa','Temporal'][venue];
  probe.mapping=T.EquirectangularReflectionMapping;
  probe.colorSpace=T.LinearSRGBColorSpace;
  probe.wrapS=T.RepeatWrapping;
  probe.magFilter=T.LinearFilter;probe.minFilter=T.LinearMipmapLinearFilter;probe.generateMipmaps=true;
  probe.needsUpdate=true;
  return probe;
}
