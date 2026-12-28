"""SR-18 race trim. Use Blender in background mode, never in an open project.

Blender X is starboard, Y points toward the bow, and Z is up. A single
skeleton serves all three LODs. Grip and boot empties are IK targets.
"""
from pathlib import Path
from math import sin, cos, tau, copysign, radians
import bpy
from mathutils import Vector, Quaternion
import sys
sys.path.insert(0,str(Path(__file__).parent))
from sr18_trim import helmet, motorsport, kit, jacket

OUT = Path(__file__).resolve().parents[2] / "qa"
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "SR-18"
scene.render.fps = 24
scene.unit_settings.system = "METRIC"
ink, carbon, steel, silver = 0x091328, 0x223555, 0x526e91, 0xafd6f5
blue, deep, cyan, lime, white = 0x1451ff, 0x112481, 0x00dffa, 0xe9ff1a, 0xf6fdff
red = 0xff1d44
palette = (ink,carbon,steel,silver,blue,deep,cyan,lime,white,red)

def material(name, metal, rough, coat):
    mat = bpy.data.materials.new(name)
    if not mat.use_nodes:
        mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    attr = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Livery"
    mat.node_tree.links.new(attr.outputs["Color"], shader.inputs["Base Color"])
    for key, value in (("Metallic", metal), ("Roughness", rough), ("Coat Weight", coat), ("Coat Roughness", .14)):
        shader.inputs[key].default_value = value
    return mat

shell = material("Ceramic lacquer", .28, .27, .73)
rubber = material("Neoprene", .04, .64, .02)
alloy = material("Machined alloy", .74, .29, .15)
lens = material("Dichroic visor", .65, .12, .95)

def linear(rgb):
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 3294.6
                 for v in rgb.to_bytes(3, 'big')) + (1.,)

def power(x, exponent):
    return copysign(abs(x) ** exponent, x)

def node(name, parent=None, pivot=(0, 0, 0), mesh=None):
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.parent = parent
    obj.location = Vector(pivot) - origins.get(parent, Vector())
    origins[obj] = Vector(pivot)
    if not mesh:
        obj.empty_display_size = .08
    return obj

origins = {}

# Heads and tails are independent of mesh density. The inverse bind matrices
# and neutral pose are identical in the two exports.
def armature():
    rig = node("Rig", mesh=bpy.data.armatures.new("Pilot"))
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def make(name, start, end, parent=None):
        bone = rig.data.edit_bones.new(name)
        bone.head, bone.tail = Vector(start), Vector(end)
        if parent:
            bone.parent = rig.data.edit_bones[parent]
            bone.use_connect = (bone.head - bone.parent.tail).length < .00001
        return end

    root = make("Pelvis", (0,-.372,1.10), (0,-.324,1.255))
    body = make("Spine", root, (0,-.245,1.452), "Pelvis")
    neck = make("Chest", body, (0,-.126,1.757), "Spine")
    head = make("Neck", neck, (0,-.093,1.893), "Chest")
    make("Head", head, (0,-.048,2.184), "Neck")
    for s,k in sides_lr:
        hip = (s*.163,-.36,1.119)
        knee = make("Thigh"+k, hip, (s*.385,.063,.831), "Pelvis")
        ankle = make("Shin"+k, knee, (s*.46,-.304,.51), "Thigh"+k)
        toe = make("Foot"+k, ankle, (s*.46,-.055,.43), "Shin"+k)
        make("Toe"+k, toe, (s*.46,.041,.448), "Foot"+k)
        node("Boot"+k, pivot=ankle)
        shoulder = make("Clavicle"+k, (s*.052,-.188,1.642), (s*.281,-.152,1.676), "Chest")
        elbow = make("UpperArm"+k, shoulder, (s*.52,-.082,1.365), "Clavicle"+k)
        hand = make("Forearm"+k, elbow, (s*.463,.319,1.335), "UpperArm"+k)
        make("Hand"+k, hand, (s*.463,.39,1.34), "Forearm"+k)
        for i in range(5):
            x = s*(.396+.032*i)
            a = (x,.321,1.383) if i else (x,.297,1.334)
            b = (x,.371,1.355) if i else (x,.305,1.29)
            c = (x,.351,1.304) if i else (x,.343,1.297)
            name = ("Thumb","Index","Middle","Ring","Little")[i]
            make(name+k,a,b,"Hand"+k)
            make(name+"Tip"+k,b,c,name+k)
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig

sides_lr = [(-1,"L"),(1,"R")]
rig = armature()
steering = node("Steering", pivot=(0,.377,1.298))
for side,label in sides_lr:
    node("Grip"+label,steering,(side*.463,.319,1.335))
node("Seat",pivot=(0,-.372,.979))

def body_weight(x,y,z):
    levels = [(1.135,"Pelvis"),(1.342,"Spine"),(1.525,"Chest"),(1.717,"Chest"),(1.84,"Neck")]
    for (a,pa),(b,pb) in zip(levels,levels[1:]):
        if z <= b:
            if pa == pb or z < a:
                return pa
            k = round(32*(z-a)/(b-a))/32
            return {pa:1-k,pb:k}
    return "Neck"

def limb(parent,bone,child,a,b):
    v,base = Vector(b)-Vector(a),Vector(a)
    def weight(x,y,z):
        t = round(32*(Vector((x,y,z))-base).dot(v)/v.length_squared)/32
        if t < .17:
            f = min(.55,max(0.,(.17-t)*2.))
            return {parent:f,bone:1-f}
        if t > .82:
            f = min(.55,max(0.,(t-.82)*2.))
            return {child:f,bone:1-f}
        return bone
    return weight

class Batch:
    """One indexed mesh and one draw per moving part and finish."""
    def __init__(self):
        self.vertices, self.faces, self.colors = [], [], []
        self.weights, self.bind = [], None

    def surface(self, color, rows, closed=True, cap=False):
        start = len(self.vertices)
        n = len(rows[0])
        for i, row in enumerate(rows):
            self.vertices.extend(row)
            self.weights.extend(self.bind(*p) if callable(self.bind) else self.bind for p in row)
            self.colors.extend([linear(color)] * n)
            if i:
                a = start + (i-1)*n
                for j in range(n if closed else n-1):
                    k = (j+1) % n
                    self.faces.append((a+j, a+k, a+k+n, a+j+n))
        if cap:
            self.faces.extend([tuple(reversed(range(start, start+n))),
                               tuple(range(len(self.vertices)-n, len(self.vertices)))])

    def sweep(self, color, stations, exponent=.75, axis="z", count=None):
        # Cross-section axes follow a right-handed coordinate frame.
        n = count or sides
        rings = []
        if near and axis=="y":
            stations = smooth(stations,3)
        for x,y,z,w,d in stations:
            row = []
            for j in range(n):
                u, v = w*power(cos(tau*j/n), exponent), d*power(sin(tau*j/n), exponent)
                row.append((x+u,y+v,z) if axis=="z" else (x+u,y,z-v))
            rings.append(row)
        self.surface(color,rings,cap=True)

    def form(self,color,center,radii,e=.88):
        x,y,z = center
        a,b,c = radii
        m = bands
        profile = []
        for i in range(m+1):
            t = (i/m-.5)*3.11
            s = power(cos(t),e)
            profile.append((x,y,z+c*power(sin(t),e),a*s,b*s))
        self.sweep(color,profile,e)

    def bar(self,color,a,b,r,end=None,n=None):
        start, stop = Vector(a), Vector(b)
        normal = (stop-start).normalized()
        u = normal.orthogonal().normalized()
        v = normal.cross(u)
        n = n or sections
        ring = [cos(tau*j/n)*u + sin(tau*j/n)*v for j in range(n)]
        self.surface(color,[[p+radius*d for d in ring] for p,radius in
                            ((start,r),(stop,end or r))],cap=True)

    def bake(self,name,parent,finish):
        if not self.vertices:
            return
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([Vector(p)-origins.get(parent,Vector()) for p in self.vertices],[],self.faces)
        mesh.materials.append(finish)
        attr = mesh.color_attributes.new(name="Livery",type='BYTE_COLOR',domain='POINT')
        attr.data.foreach_set("color",[f for c in self.colors for f in c])
        for poly in mesh.polygons:
            poly.use_smooth = len(poly.vertices)==4
        mesh.update()
        obj = node(name,parent,origins.get(parent,Vector()),mesh)

        # Repeat a textile weave in object space. Use point UVs to avoid
        # splitting the shared geometry along every triangle in the GLB.
        layer = mesh.uv_layers.new(name="Weave")
        uv = [(2.4*(x+.47*y),2.4*(z+.61*y)) for x,y,z in self.vertices]
        layer.data.foreach_set("uv",[v for loop in mesh.loops for v in uv[loop.vertex_index]])
        if parent is rig:
            buckets = {}
            for i,weights in enumerate(self.weights):
                if isinstance(weights,str):
                    weights = {weights:1}
                for key,w in weights.items():
                    if w > 0:
                        buckets.setdefault((key,w),[]).append(i)
            for (key,w),indices in buckets.items():
                group = obj.vertex_groups.get(key) or obj.vertex_groups.new(name=key)
                group.add(indices,w,'REPLACE')
            modifier = obj.modifiers.new(name="Skin",type='ARMATURE')
            modifier.object = rig

def raceplate(batch, at, invert=False):
    """Digit 8 has three tagged segments to give players 18, 19, 16 or 10."""
    def quad(color, x0, x1, z0, z1, layer, shear=.10):
        rows = [[at(x+shear*z,z,layer) for x in (x0,x1)] for z in (z0,z1)]
        batch.surface(color,rows[::-1] if invert else rows,False)
    quad(carbon,-.75,.71,-.22,1.22,0)
    quad(ink,-.69,.67,-.18,1.18,.004)
    quad(lime,-.75,.71,1.11,1.18,.008)
    quad(cyan,-.75,.71,-.18,-.12,.008)
    quad(white,-.481,-.275,0,1,.011)
    quad(white,-.59,-.41,.76,1,.011)
    for z,col in ((0,white),(.414,0xfedcee),(.828,white)):
        quad(col,-.128,.51,z,z+.172,.011)
    for x,bottom,top in ((-.128,0xdefef0,white),(.324,white,0xdedfff)):
        quad(bottom,x,x+.186,.172,.414,.011)
        quad(top,x,x+.186,.586,.828,.011)

def smooth(stations,n):
    # Interpolate center lines and radii at intermediate loft stations.
    result = []
    for i,(p,q) in enumerate(zip(stations,stations[1:])):
        p0,p3 = stations[max(0,i-1)],stations[min(i+2,len(stations)-1)]
        for j in range(n):
            t = j/n
            result.append(tuple(b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-a-3*c+d)))
                                for a,b,c,d in zip(p0,p,q,p3)))
    return result+[stations[-1]]


def hull():
    b, hardware = Batch(), Batch()
    # Stern to bow. Each station tracks beam, keel, gunwale and deck crown.
    stations = [
        (-1.72,.47,-.065,.205,.28),(-1.61,.62,-.13,.205,.32),
        (-1.23,.72,-.18,.181,.32),(-.78,.762,-.226,.183,.32),
        (-.34,.783,-.256,.191,.32),(.03,.79,-.274,.20,.35),
        (.35,.79,-.272,.22,.46),(.72,.751,-.26,.24,.70),
        (1.11,.671,-.222,.285,.735),(1.39,.532,-.151,.319,.662),
        (1.64,.327,-.057,.363,.563),(1.81,.102,.146,.418,.485),
        (1.84,.025,.288,.436,.466)]
    count = 5 if near else 2 if prefix=="Mid" else 1
    stations = smooth(stations,count)
    for s in (-1,1):
        rings = []
        for y,w,k,g,h in stations:
            rings.append([(s*x,y,z) for x,z in [(0,k),(.62*w,k+.084),(.93*w,g-.118),
                (w,g-.052),(1.016*w,g-.04),(1.016*w,g),(w,g+.012),(.85*w,h-.04),(.58*w,h),(0,h+.016)]])
        for j,c in enumerate([carbon,deep,blue,ink,ink,lime,blue,cyan,blue]):
            if j != 6:
                faces = [row[j:j+2] for row in rings]
                b.surface(c,faces if s<0 else faces[::-1],False)
                continue
            for i in range(len(rings)-1):
                color = c
                if j==6:
                    color = [deep,blue,white,ink,blue,white,cyan,deep,blue,white,cyan,blue][i//count]
                rows = [r[j:j+2] for r in rings[i:i+2]]
                b.surface(color,rows if s<0 else rows[::-1],False)
        # A tapered carbon strake marks the rising water line.
        for color,t0,t1 in ((ink,.20,.71),(cyan,.73,.798),(blue,.09,.16)):
            rows=[]
            for j,r in enumerate(rings):
                u=j/(len(rings)-1)
                a,edge=Vector(r[1]),Vector(r[2])
                rows.append([a.lerp(edge,t*(1-u**6))+Vector((s*.005,0,-.006))
                             for t in (t0,t1)])
            b.surface(color,rows if s<0 else rows[::-1],False)
        for i in (0,-1):
            r = rings[i]
            rows = [[(0,y,z),(x,y,z)] for x,y,z in r[1:-1]]
            b.surface(ink,rows if (s==1)==(i==0) else rows[::-1],False)
        # Recessed footwell and shoulder of the rear deck.
        b.sweep(ink,[(s*.49,y,.353,w,.028) for y,w in
                     [(-1.54,.12),(-1.38,.166),(-.3,.185),(.27,.159)]],.43,'y')
        b.sweep(blue,[(s*.464,y,z,w,d) for y,z,w,d in
                 [(-1.63,.365,.071,.047),(-1.49,.435,.145,.105),(-1.16,.47,.153,.127),
                  (-.96,.437,.141,.09),(-.76,.387,.11,.031)]],.58,'y')

        b.bar(white,(s*.18,1.58,.603),(s*.5,1.154,.704),.021,.034)
        b.bar(cyan,(s*.24,1.54,.559),(s*.544,1.13,.661),.017,.02)
        if near:
            for j in range(9):
                y = -.76+j*.107
                hardware.bar(steel,(s*.346,y,.379),(s*.61,y-.046,.379),.008,n=5)
            # Port and starboard plates tilt to match the lateral chine.
            def side(x,z,layer):
                y = .892 + s*x*.29+.093*z
                return (s*(.72-.079*z-.187*(y-.892)+layer),y,.361+.227*z)
            raceplate(b,side,s<0)
            for j in range(3):
                y = .431+.055*j
                b.bar(ink,(s*(.744-j*.004),y,.31),(s*(.681-j*.004),y+.083,.468),.019,.011)
            # Stepped carbon intake and running lights framing the windshield.
            b.bar(ink,(s*.309,.624,.916),(s*.307,1.217,.776),.094,.04)
            b.bar(cyan,(s*.372,.585,.97),(s*.35,1.164,.846),.031,.006)
            b.bar(white,(s*.353,.742,1.006),(s*.304,1.263,.82),.019,.007)
            b.bar(lime,(s*.225,1.228,.867),(s*.05,1.608,.571),.024,.009)
            b.bar(ink,(s*.135,1.583,.534),(s*.492,1.24,.627),.042,.058)
            b.bar(cyan,(s*.144,1.606,.551),(s*.493,1.276,.643),.014,.024)
            for j in range(4):
                x = .149+j*.04
                b.bar(carbon,(s*x,1.114,.911),(s*(x+.035),1.06,.931),.012,.013,n=5)
            b.bar(white,(s*.463,-1.676,.361),(s*.59,-1.594,.37),.023)
            b.bar(red,(s*.139,-1.734,.278),(s*.47,-1.738,.259),.023)
            b.bar(cyan,(s*.38,-1.61,.417),(s*.404,-1.254,.568),.014)

            # Outboard rails tie the deck to the side panels.
            b.bar(carbon,(s*.665,-1.275,.274),(s*.732,.046,.265),.04,.034)
            b.bar(cyan,(s*.69,-1.254,.282),(s*.753,.068,.271),.013,.018)
            for j in range(3):
                b.bar(lime,(s*.624,-1.39+j*.088,.457),(s*.559,-1.28+j*.088,.583),.016,.01)
            hardware.bar(steel,(s*.305,-1.605,.426),(s*.253,-1.128,.655),.026)
    # Continuous saddle base, two-tone upholstery, cowl, then windshield.
    b.sweep(deep,[(0,y,z,w,h) for y,z,w,h in [(-1.54,.408,.154,.086),(-1.24,.553,.302,.252),
        (-.8,.576,.313,.268),(-.38,.578,.231,.284),(.13,.616,.222,.33),
        (.56,.764,.351,.31),(.911,.78,.342,.18),(1.534,.576,.079,.041)]],.61,'y')
    for color,offset,depth in [(cyan,.0,.042),(ink,.072,.088)]:
        b.sweep(color,[(0,y,z+offset,w,depth) for y,z,w in [(-1.42,.746,.128),
            (-1.23,.864,.283),(-.89,.878,.29),(-.633,.822,.221),(-.369,.819,.203),
            (-.065,.85,.177),(.24,.922,.138)]],.59,'y')
    b.sweep(blue,[(0,y,z,w,d) for y,z,w,d in [(.22,.887,.148,.135),(.444,.903,.325,.237),
        (.712,.907,.372,.226),(1.22,.753,.327,.121),(1.589,.562,.104,.051)]],.6,'y')
    b.sweep(ink,[(0,y,z,w,d) for y,z,w,d in [(.46,1.112,.299,.049),(.59,1.159,.27,.112),
        (.78,1.09,.204,.088),(1.18,.868,.097,.022)]],.66,'y')
    for s in (-1,1):
        b.bar(lime,(s*.237,.685,1.124),(s*.113,1.12,.907),.019,.008)
    for y,r,c in [(-1.69,.211,ink),(-1.75,.194,silver),(-1.82,.166,carbon),(-1.843,.14,cyan),(-1.85,.119,ink)]:
        b.bar(c,(0,y+.082,.103),(0,y,.103),r,r,16 if near else 8)
    if near:
        for i in range(10):
            a = tau*i/10
            hardware.bar(silver,(.033*cos(a),-1.855,.103+.033*sin(a)),
                         (.11*cos(a+.42),-1.855,.103+.11*sin(a+.42)),.011,.006,5)
    motorsport(b,hardware,near,sides,palette)
    b.bake(prefix+"Hull",None,shell)
    hardware.bake(prefix+"Hardware",None,alloy)
    b = Batch()
    b.bar(carbon,(0,.418,1.041),(0,.377,1.298),.118,.077)
    b.form(ink,(0,.377,1.298),(.187,.092,.087),.55)
    b.form(cyan,(0,.29,1.322),(.085,.021,.036),.5)
    for s,label in [(-1,"L"),(1,"R")]:
        b.bar(steel,(0,.377,1.297),(s*.423,.319,1.335),.035)
        b.bar(ink,(s*.35,.319,1.335),(s*.571,.319,1.335),.042)
        b.bar(lime,(s*.57,.319,1.335),(s*.59,.319,1.335),.044)
        if near:
            for j in range(7):
                x = .401+j*.025
                b.bar(carbon,(s*x,.319,1.335),(s*(x+.009),.319,1.335),.045,n=10)
            b.bar(ink,(s*.358,.327,1.313),(s*.399,.443,1.288),.017)
            b.bar(silver,(s*.399,.443,1.288),(s*.549,.397,1.284),.014,.009)
            b.bar(red,(s*.362,.279,1.351),(s*.36,.269,1.356),.016,n=10)
    b.bake(prefix+"Bars",steering,shell)

def rider():
    b = Batch()
    b.bind = "Pelvis"
    b.form(ink,(0,-.372,1.112),(.234,.211,.144))
    for s,label in [(-1,"L"),(1,"R")]:
        hip,knee,ankle = (s*.163,-.36,1.119),(s*.385,.063,.831),(s*.46,-.304,.51)
        b.bind = limb("Pelvis","Thigh"+label,"Shin"+label,hip,knee)
        b.bar(carbon,hip,knee,.145,.116)
        b.bind = limb("Thigh"+label,"Shin"+label,"Foot"+label,knee,ankle)
        b.bar(blue,knee,ankle,.119,.086)
        b.bind = "Shin"+label
        b.form(ink,knee,(.13,.14,.132))
        b.form(blue,(s*.439,.09,.838),(.087,.131,.118))
        b.bind = "Foot"+label
        b.form(ink,(s*.46,-.18,.469),(.115,.219,.092),.57)
        b.bind = "Toe"+label
        b.form(cyan,(s*.46,-.03,.473),(.112,.081,.069))
        b.bind = "Foot"+label
        b.bar(ink,ankle,(s*.454,-.22,.596),.095,.102)
        if near:
            b.bind = "Thigh"+label
            b.bar(white,(s*.316,-.089,.935),(s*.338,-.044,.901),.134,.129)
            b.bind = "Shin"+label
            b.bar(lime,(s*.534,.053,.884),(s*.533,.112,.786),.012)
            b.bind = "Foot"+label
            b.bar(lime,(s*.56,-.276,.498),(s*.57,-.14,.453),.011)
        shoulder,elbow,hand = (s*.281,-.152,1.676),(s*.52,-.082,1.365),(s*.463,.319,1.335)
        b.bind = limb("Clavicle"+label,"UpperArm"+label,"Forearm"+label,shoulder,elbow)
        b.bar(blue,shoulder,elbow,.126,.098)
        b.bind = {"Clavicle"+label:.45,"UpperArm"+label:.55}
        b.form(blue,shoulder,(.125,.141,.129))
        if near:
            b.form(ink,(s*.311,-.159,1.69),(.149,.155,.137),.74)
            b.form(blue,(s*.316,-.159,1.715),(.151,.158,.131),.75)
            b.bar(lime,(s*.456,-.211,1.692),(s*.421,-.081,1.791),.019,.014)
            b.bar(cyan,(s*.336,-.299,1.748),(s*.412,-.251,1.719),.018,.014)
            b.bar(steel,(s*.467,-.182,1.734),(s*.482,-.182,1.734),.017)
            b.bind = "Forearm"+label
            b.bar(ink,(s*.423,.257,1.429),(s*.512,.27,1.423),.014)
            b.bar(ink,(s*.45,.156,1.328),(s*.523,.144,1.386),.024)
            b.bar(cyan,(s*.51,.066,1.452),(s*.5,.185,1.439),.014)
        b.bind = {"UpperArm"+label:.5,"Forearm"+label:.5}
        b.form(ink,elbow,(.112,.109,.106))
        b.bind = limb("UpperArm"+label,"Forearm"+label,"Hand"+label,elbow,hand)
        b.bar(carbon,elbow,hand,.105,.07)
        b.bar(blue,(s*.48,.058,1.371),(s*.466,.218,1.348),.104,.092)
        kit(b,rig,s,label,near,sections,palette)
        b.bind = "Hand"+label
        b.form(ink,hand,(.079,.054,.052),.63)
        b.form(blue,(s*.463,.308,1.382),(.082,.043,.027),.63)
        if near:
            b.bind = "UpperArm"+label
            b.bar(white,(s*.355,-.118,1.578),(s*.402,-.096,1.509),.127,.116)
            b.bind = "Forearm"+label
            b.bar(lime,(s*.48,.053,1.372),(s*.48,.082,1.37),.11,.106)
            for name in ("Thumb","Index","Middle","Ring","Little"):
                bone = rig.data.bones[name+label]
                tip = rig.data.bones[name+"Tip"+label]
                b.bind = name+label
                b.bar(ink,bone.head_local,bone.tail_local,.021,.017)
                b.bar(blue,bone.head_local,bone.head_local.lerp(bone.tail_local,.45),.021,.020)
                b.bar(carbon,bone.tail_local,bone.tail_local.lerp(bone.head_local,.28),.018,.019)
                b.bind = name+"Tip"+label
                b.bar(carbon,tip.head_local,tip.tail_local,.018,.014)
                b.bar(ink,tip.tail_local.lerp(tip.head_local,.23),tip.tail_local,.016,.012)
                b.bar(white,tip.head_local,tip.head_local+Vector((0,.012,.008)),.013,.01,n=8)
    b.bind = body_weight
    b.sweep(ink,[(0,y,z,w,d) for y,z,w,d in [(-.37,1.102,.213,.162),
        (-.315,1.266,.202,.152),(-.194,1.57,.294,.206),(-.152,1.704,.302,.183),
        (-.119,1.799,.136,.111),(-.097,1.86,.107,.099)]])
    b.sweep(blue,[(0,y,z,w,d) for y,z,w,d in [(-.34,1.225,.222,.185),
        (-.271,1.401,.249,.207),(-.212,1.583,.307,.221),(-.157,1.706,.314,.204),
        (-.142,1.77,.194,.164)]],.61)
    b.sweep(lime,[(0,-.345,1.205,.23,.19),(0,-.329,1.248,.229,.191)],.68)
    def back(x,z):
        return (x,-.545+.32*(z-1.22),z)
    for s in (-1,1):
        b.bar(cyan,back(s*.165,1.31),back(s*.243,1.698),.026,.041)
        b.bar(lime,back(s*.232,1.688),back(0,1.653),.023)
        b.bar(white,(s*.252,-.015,1.696),(s*.189,.039,1.538),.035,.021)
        b.bar(ink,(s*.283,-.044,1.744),(s*.208,.029,1.437),.025,.028)
        if near:
            b.bar(lime,(s*.238,-.016,1.666),(s*.202,.041,1.583),.016)
            b.bar(white,(s*.135,-.49,1.301),(s*.168,-.496,1.269),.014)
            b.bar(cyan,(s*.207,-.238,1.371),(s*.21,-.055,1.344),.033,.013)
    jacket(b,near,palette)
    raceplate(b,lambda x,z,d: (x*.251,-.535+.078*z-d,1.351+.263*z))
    raceplate(b,lambda x,z,d: (-x*.202,.011+.071*z+d,1.433+.196*z))
    b.bake(prefix+"Suit",rig,rubber)
    b = Batch()
    b.bind = "Head"
    glass = Batch()
    glass.bind = "Head"
    helmet(b,glass,near,sides,palette)
    b.bake(prefix+"Helmet",rig,shell)
    glass.bake(prefix+"Visor",rig,lens)


def scan():
    # The seated rider checks the course, dips the visor and settles before
    # launch. The head and neck motion leaves both hands on the handlebars.
    scene.frame_start,scene.frame_end = 0,72
    for name,f in [("Neck",.37),("Head",.63)]:
        bone = rig.pose.bones[name]
        bone.rotation_mode = 'QUATERNION'
        basis = rig.data.bones[name].matrix_local.to_quaternion()
        for frame,look,pitch in [(0,0,0),(11,23,2),(23,29,-5),(37,-15,3),(44,-21,2),
                                  (54,1,-13),(65,0,3),(72,0,0)]:
            yaw = Quaternion((0,0,1),radians(f*look))
            tilt = Quaternion((1,0,0),radians(f*pitch))
            bone.rotation_quaternion = basis.inverted() @ yaw @ tilt @ basis
            bone.keyframe_insert(data_path="rotation_quaternion",frame=frame)
    rig.animation_data.action.name = "CourseScan"
    scene.frame_set(0)
    bpy.context.view_layer.update()


def generate(level,res):
    global prefix,near,sides,bands,sections
    prefix,near = level,level=="Near"
    sides,bands,sections = res
    hull()
    rider()
    meshes = [o for o in scene.objects if o.type=='MESH' and o.name.startswith(level)]
    print(level, sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes))
    return meshes

def export(name):
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format='GLB',export_yup=True,
        export_vertex_color='ACTIVE',export_skins=True,export_animations=True,export_animation_mode="ACTIONS",export_all_influences=False)

scan()
mid = generate("Mid",(20,8,10))
far = generate("Far",(7,4,6))
normal = generate("Near",(34,14,19))
export("sr18")
for obj in mid + far:
    obj.hide_set(True)
    obj.hide_render = True
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"sr18.blend"))
for obj in mid + far:
    obj.hide_set(False)
    obj.hide_render = False
for obj in normal:
    mesh = obj.data
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.meshes.remove(mesh)
generate("Near",(47,20,23))
export("sr18-high")
