// The same pitch dimensions as the boards. Distance is positive on the water.
// Short side recesses behind each goal let the ball cross the line.
export const bayShape=/* glsl */`
  float inset(vec2 p) {
    vec2 d=abs(p)-vec2(16.,30.);
    return 8.-length(max(d,0.))-min(max(d.x,d.y),0.);
  }
  float poolEdge(vec2 p) {
    vec2 goal=vec2(7.5,41.5)-abs(p);
    return max(inset(p),min(goal.x,goal.y));
  }
`;

// The backdrop reflected in the water is analytic. Intersect the reflected
// view ray with the stadium walls to keep the highlights anchored to the
// lights even as the camera swings. No mirrored scene, cubemap or extra pass.
export const bayFragment=/* glsl */`
  vec3 club(float z) {
    return mix(vec3(1.,.049,.135),vec3(.012,.56,1.),smoothstep(-2.,2.,z));
  }
  float glowLine(float delta,float radius) {
    float x=delta/radius;
    return 1./(1.+x*x);
  }
  vec3 reflectArena(vec3 pos,vec3 ray, float glitter){
    vec2 extent=vec2(24.,38.);
    vec2 hit=(extent-sign(ray.xz)*pos.xz)/max(abs(ray.xz),vec2(.0001));
    float path=max(.01,min(hit.x,hit.y));
    vec3 wall=pos+ray*path;
    float h=wall.y;
    vec3 team=club(wall.z);
    float side=step(hit.x,hit.y);
    float along=mix(wall.x,wall.z,side);
    float pulse=smoothstep(.22,.85,cos(along*.79+1.23*t));
    float ribbon=(.61+.39*pulse)*glowLine(h-.7,.45);
    float bleacher=glowLine(h-4.8,.82);
    vec3 crowd=vec3(.024,.024,.126)+vec3(.105,.058,.274)*glitter;
    vec3 sky=mix(vec3(.217,.031,.33),vec3(.012,.026,.153),smoothstep(.06,.48,ray.y));
    vec3 col=mix(crowd,sky,smoothstep(7.,15.,h));
    col+=team*(.95*ribbon+(.12+.37*glitter)*bleacher);
    float front=1.-side;
    float frame=smoothstep(-1.2,.35,h)*max(glowLine(abs(wall.x)-7.5,.57)*(1.-smoothstep(6.6,7.6,h)),
                    glowLine(h-6.8,.52)*(1.-smoothstep(7.3,8.4,abs(wall.x))));
    col+=front*team*(1.9*frame+.13*glowLine(wall.x,6.)*glowLine(h-3.,3.));
    // The corner floodlights cross two banks of the arena. Use their
    // actual directions so the reflection does not split at the corner.
    float sx=sign(wall.x);
    vec3 endLight=normalize(vec3(sx*24.5,15.5,-38.5)-pos);
    vec3 sideLight=normalize(vec3(sx*27.,15.5,14.*sign(wall.z))-pos);
    float lamps=glowLine(1.-dot(endLight,ray),.0023)+glowLine(1.-dot(sideLight,ray),.0032);
    col+=vec3(.51,.81,1.)*lamps*(.48+2.28*glitter);
    float moonDist=length(ray-normalize(vec3(.285,.15,-1.)));
    col+=vec3(.51,.81,1.)*(.31*glowLine(moonDist,.15)+2.96*glowLine(moonDist,.053));
    return col;
  }

  vec3 pitch(vec2 bed,float grain,float depth,float shimmer) {
    float edge=inset(bed);
    vec2 q=abs(bed);
    float circle=length(bed);
    // Turquoise shelf, dark tiled patches on the bed and a soft wash of
    // team colour on each side. All geometry is in refracted pool space.
    vec3 team=club(bed.y);
    vec3 col=mix(vec3(.001,.043,.202),vec3(.001,.443,.464),depth);
    float tile=abs(fract(bed.y*.125+.5)-.5);
    float stripe=smoothstep(.21,.29,tile);
    vec2 panel=abs(fract(bed*.5+.5)-.5);
    float grid=max(rule(panel.x,.009),rule(panel.y,.009));
    col*=.94+.08*stripe-.071*grid;
    col+=vec3(.018,.138,.166)*shimmer*(.41+.84*depth);
    float bank=1.-smoothstep(.15,6.,edge);
    float area=length(vec2(max(0.,q.x-6.2),max(0.,37.-q.y)));
    float zone=1.-smoothstep(8.15,8.5,area);
    col=mix(col,col*.70+team*.132,zone);
    col+=team*(bank*.09+.022*grain);
    col*=1.-.15*(1.-smoothstep(6.8,7.1,circle));

    // The lines are wide enough to survive the panoramic, shared camera.
    float halfway=rule(bed.y,.122)*(1.-smoothstep(22.4,22.7,q.x));
    float spot=1.-smoothstep(.39,.54,circle);
    float center=max(max(rule(circle-7.,.135),spot),halfway);
    float penalty=rule(area-8.3,.145)*(1.-smoothstep(36.5,36.8,q.y));
    float goalLine=rule(q.y-37.9,.13)*(1.-smoothstep(7.4,7.7,q.x));
    float dotAtGoal=1.-smoothstep(.24,.35,length(vec2(bed.x,q.y-28.7)));
    float edgeLine=rule(edge-1.42,.09)*(1.-smoothstep(36.22,36.65,q.y)*(1.-smoothstep(7.37,7.53,q.x)));
    float marks=max(max(penalty,edgeLine),max(goalLine,dotAtGoal));
    col+=vec3(.298,.63,.70)*center;
    col+=(vec3(.175,.245,.324)+.52*team)*marks;
    col+=team*(.072*glowLine(area-8.3,.66)+.06*glowLine(circle-7.,.68));
    return col;
  }
  void main(){
    vec2 p=surface.xz;
    float wall=poolEdge(p);
    if(wall<-.055)discard;
    vec3 eye=normalize(cameraPosition-surface);
    vec4 a=texture2D(atlas,p*vec2(.043,.074)+t*vec2(.007,-.021));
    vec4 b=texture2D(atlas,mat2(.142,.075,-.094,.265)*p+t*vec2(.049,.021));
    vec2 warp=a.rg-.5,tiny=b.rg-.5;
    // Refraction is smoother than the small, high-frequency capillaries
    // in the reflected image. Keep the shape of the goal areas readable.
    vec2 n=slope*.85+warp*.246+tiny*.145;
    vec3 normal=normalize(vec3(-n.x,1.,-n.y));
    vec3 ray=reflect(-eye,normal);
    float grazing=1.-clamp(dot(eye,normal),0.,1.);
    float fresnel=grazing*grazing;
    vec2 bed=p-(.53+.10*surface.y)*eye.xz+.59*slope+.158*warp+.054*tiny;
    vec2 uv=bed*.058+warp*.029+t*vec2(.003,.005);
    vec4 c=texture2D(atlas,uv);
    vec4 d=texture2D(atlas,mat2(.61,-.95,.95,.61)*uv+.018*tiny+vec2(.04,-.013*t));
    float caustic=c.b*(.23+.72*d.a)+d.b*(.17+.59*c.a);
    float depth=clamp(.19+.225*a.a+.52*(1.-smoothstep(0.,9.,wall))+.22*surface.y-.74*n.y,0.,1.);
    vec3 water=pitch(bed,a.a,depth,caustic);
    float sparkle=smoothstep(.38,.93,b.a+.28*a.b+.18*warp.x);
    vec3 arena=reflectArena(surface,ray,sparkle);
    water=mix(water,arena,min(.85,.125+.86*fresnel));
    float broken=glowLine(wall+1.12*dot(n,p/max(.01,length(p)))-.19,1.08);
    water+=club(p.y)*broken*(.17+.42*sparkle);
    water+=vec3(.055,.218,.275)*smoothstep(.12,.33,n.y+.16*warp.x)*(.18+.82*sparkle);
    float noise=b.a*.36+a.a*.28+.18*a.b+.18*b.b;
    float rim=1.-smoothstep(.035,.145,wall-.29*noise+.08);
    float froth=(1.-smoothstep(.10,.99,wall))*smoothstep(.49,.69,noise);
    float cap=smoothstep(.78,1.07,crest+.22*(a.a-.5))*smoothstep(.31,.64,noise);
    water=contactColor(water,noise,n);
    water=mix(water,vec3(.55,.924,1.),clamp(.84*rim+.76*froth+cap,0.,1.));
    gl_FragColor=vec4(water,1.);
    #include <colorspace_fragment>
  }`;
