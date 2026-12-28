"""SR-18 fairings, cockpit, hydrojet and layered helmet shell."""
from math import sin, cos, tau, pi

def helmet(b,lens,near,sides,palette):
    ink,carbon,steel,silver,blue,deep,cyan,lime,white,red = palette
    # Superbike profile with a forward chin guard and pitched brow.
    n = sides*2 if near else sides
    crown = [(1.794,.113,.154,-.021),(1.832,.168,.192,-.032),
        (1.902,.212,.225,-.065),(1.977,.229,.235,-.079),
        (2.083,.222,.223,-.091),(2.153,.191,.198,-.104),
        (2.202,.132,.141,-.109),(2.229,.072,.076,-.109),(2.236,.015,.015,-.112)]
    def arc(profile,a,d):
        h,w,r,y = profile
        return (-(w+d)*sin(a),y+(r+d)*cos(a),h)
    def layer(batch,c,profile,start,end,d=0):
        m = max(4,round(n*(end-start)/tau))
        batch.surface(c,[[arc(station,start+(end-start)*i/m,d) for i in range(m+1)]
                         for station in profile],False)
    b.sweep(blue,[(0,y,h,w,r) for h,w,r,y in crown],1.,count=n)
    layer(b,ink,[(1.783,.128,.145,-.025),(1.813,.169,.207,-.017)],0,tau)
    layer(b,white,[(1.812,.17,.208,-.017),(1.856,.206,.242,-.023),
                   (1.912,.214,.232,-.038)],-1.68,1.68)
    layer(b,ink,[(1.827,.188,.226,-.012),(1.864,.2,.239,-.012),(1.89,.217,.227,-.02)],-.44,.44)
    layer(b,carbon,[(1.884,.201,.217,-.027),(1.928,.224,.239,-.031),
                     (2.065,.233,.244,-.05),(2.102,.224,.215,-.052)],-1.7,1.7,.008)
    # A single curved lens. The tinted gradient still reflects the venue.
    visor = [(1.906,.19,.221,-.018),(1.935,.216,.247,-.021),
             (1.998,.233,.257,-.032),(2.055,.231,.249,-.043),(2.077,.219,.234,-.048)]
    layer(lens,0x1e82a1,visor,-1.47,1.47,.012)
    layer(b,lime,[(2.077,.219,.234,-.046),(2.098,.213,.222,-.05)],-1.56,1.56,.014)
    layer(b,white,[(2.099,.213,.22,-.046),(2.138,.19,.2,-.073)],-1.56,1.56,.014)
    for s in (-1,1):
        # Side pivots and swept jawline.
        for start,end,radius,c in [(.208,.24,.064,ink),(.24,.244,.052,cyan),(.244,.246,.041,deep),(.246,.248,.02,silver)]:
            b.bar(c,(s*start,-.065,1.982),(s*end,-.065,1.982),radius)
        b.bar(ink,(s*.208,-.01,1.932),(s*.117,.177,1.848),.018,.012)
        b.bar(cyan,(s*.199,-.011,1.904),(s*.104,.173,1.833),.008,.011)
        if near:
            for j in range(4):
                z=1.838+j*.013
                b.bar(steel,(s*.066,.211+j*.006,z),(s*.011,.223+j*.004,z),.004,n=5)
            b.bar(ink,(s*.147,.013,2.155),(s*.125,-.206,2.186),.026,.018)
            b.bar(cyan,(s*.154,.017,2.173),(s*.13,-.195,2.204),.012,.013)
    # Rear livery follows the shell cross sections instead of planar decals.
    for a,c,w in [(0,lime,.11),(-.21,ink,.05),(.21,ink,.05),(-.56,white,.14),(.56,white,.14)]:
        layer(b,c,crown[2:],pi+a-w,pi+a+w,.004)
    for sign in (-1,1):
        def ribbon(color,shift,width):
            rows=[]
            for j in range(11):
                u=j/10
                a=pi+sign*(.39+u*1.12)
                z=1.924+.14*u+shift
                rows.append([(-.235*sin(a),-.08+.244*cos(a),z+h) for h in (0,width)])
            b.surface(color,rows if sign<0 else rows[::-1],False)
        ribbon(ink,0,.063)
        ribbon(cyan,.008,.035)
        ribbon(white,.069,.021)
    b.sweep(ink,[(0,y,z,w,h) for y,z,w,h in [(-.362,2.082,.175,.012),
            (-.326,2.11,.204,.031),(-.259,2.128,.162,.024),(-.186,2.143,.101,.01)]],.48,'y')
    b.bar(lime,(-.157,-.365,2.085),(.157,-.365,2.085),.009,n=8)
    if near:
        for i in range(6):
            x=(i-2.5)*.043
            b.bar(red,(x-.015,-.349,2.066),(x+.015,-.349,2.066),.006,n=6)
        for j in range(3):
            y=-.341+j*.005
            b.bar(ink,(-.068,y,1.989+.018*j),(.068,y,1.989+.018*j),.006,n=5)

def motorsport(b,metal,near,sides,palette):
    ink,carbon,steel,silver,blue,deep,cyan,lime,white,red = palette
    # Swept tail, recessed tail lamps and twin hard chines.
    for s in (-1,1):
        def spine(c,x,stations,e=.56):
            b.sweep(c,[(s*(x+dx),y,z,w,h) for dx,y,z,w,h in stations],e,'y')
        spine(ink,.443,[(0,-1.728,.428,.114,.04),(.028,-1.612,.452,.154,.088),
              (.04,-1.396,.474,.19,.137),(.012,-1.174,.482,.191,.122),
              (-.02,-.938,.421,.146,.069),(-.032,-.779,.398,.072,.028)])
        spine(blue,.46,[(.055,-1.709,.531,.088,.013),(.04,-1.626,.526,.136,.05),
              (.032,-1.298,.564,.169,.087),(-.005,-1.039,.516,.149,.061),(-.032,-.858,.429,.073,.017)])
        spine(cyan,.437,[(.028,-1.724,.539,.12,.007),(.025,-1.627,.543,.133,.008),
              (.03,-1.391,.584,.131,.012)])
        b.bar(carbon,(s*.177,-1.72,.408),(s*.631,-1.675,.45),.073,.048)
        b.bar(red,(s*.21,-1.783,.429),(s*.622,-1.716,.464),.032,.021)
        b.bar(0xffc7ba,(s*.235,-1.811,.438),(s*.587,-1.742,.47),.009,.006)
        # Painted fin and the black edge strip converge ahead of the cockpit.
        spine(blue,.36,[(-.037,.315,.453,.071,.089),(.054,.505,.646,.199,.159),
              (.055,.797,.69,.195,.213),(.019,1.012,.692,.169,.184),
              (-.042,1.307,.662,.136,.111),(-.172,1.607,.524,.029,.03)])
        spine(ink,.344,[(.028,.493,.702,.061,.057),(.063,.623,.808,.142,.093),
              (.061,.789,.852,.134,.072),(.034,.952,.834,.11,.053),
              (.015,1.222,.746,.071,.038),(-.171,1.602,.534,.039,.015)])
        b.bar(white,(s*.233,1.578,.608),(s*.452,1.121,.828),.008,.031)
        b.bar(lime,(s*.473,.639,.89),(s*.41,1.151,.818),.018,.015)
        if near:
            for j in range(4):
                z=.802+j*.026
                b.bar(steel,(s*.352,.569+j*.023,z),(s*.495,.57+j*.028,z),.008,.007,n=8)
            # Rear radiator slats, grabs and reinforced toe straps.
            for j in range(6):
                y=-1.477+j*.084
                z=.641-.094*((j-2.15)/3.2)**2
                b.bar(carbon,(s*.389,y,z),(s*.567,y+.041,z+.005),.014,.016,n=8)
                b.bar(silver,(s*.387,y,z+.009),(s*.565,y+.041,z+.015),.006,n=6)
            metal.bar(steel,(s*.289,-1.51,.478),(s*.289,-1.351,.701),.023)
            metal.bar(silver,(s*.289,-1.351,.701),(s*.335,-.794,.772),.023)
            b.bar(ink,(s*.292,-1.299,.708),(s*.334,-.84,.769),.034)
            for j in range(7):
                x=.274+j*.046
                metal.bar(steel,(s*x,-1.715,.278),(s*x,-1.737,.278),.009,n=8)
            b.bar(white,(s*.351,-.127,.562),(s*.555,-.111,.557),.021,.011)
        # Dark wing blades in the forward deck. Keep the strip wide
        # enough to read as a separate intake at race camera distances.
        spine(carbon,.382,[(.115,.606,.839,.047,.015),(.075,.806,.88,.124,.063),
             (.047,1.053,.832,.131,.053),(-.029,1.247,.772,.103,.034),
             (-.164,1.52,.62,.077,.022),(-.309,1.717,.521,.02,.018)])
        spine(cyan,.379,[(.115,.696,.903,.012,.007),(.083,.845,.94,.045,.009),
             (.039,1.047,.888,.03,.008),(-.02,1.25,.803,.026,.008),(-.175,1.55,.608,.016,.005)])
        spine(white,.379,[(.115,.696,.916,.008,.005),(.083,.845,.948,.016,.008),
             (.039,1.047,.894,.014,.007),(-.02,1.25,.811,.012,.008)])
        if near:
            for j in range(3):
                x=.327-.03*j
                y=1.332+.058*j
                z=.743-.039*j
                b.bar(ink,(s*x,y,z),(s*(x+.046),y+.041,z-.022),.013,n=8)
    # Recessed impeller, bronze stator ring and inspection fasteners.
    if near:
        def torus(r,w,y,c):
            rings=[]
            for i in range(sides+1):
                a=tau*i/sides
                rings.append([((r+w*cos(u))*cos(a),y+w*sin(u),.103+(r+w*cos(u))*sin(a))
                              for u in [tau*j/8 for j in range(8)]])
            metal.surface(c,rings,True)
        torus(.184,.017,-1.78,silver)
        torus(.135,.011,-1.855,0xb1774a)
        torus(.039,.008,-1.866,steel)
        for j in range(12):
            a=tau*j/12
            x,z=.154*sin(a),.103+.154*cos(a)
            metal.bar(silver,(x,-1.831,z),(x,-1.849,z),.009,n=6)
            metal.bar(ink,(x,-1.849,z),(x,-1.851,z),.005,n=6)
    b.sweep(blue,[(0,y,z,w,h) for y,z,w,h in [(-1.596,.423,.177,.09),(-1.473,.573,.276,.162),
        (-1.285,.716,.295,.176),(-1.036,.722,.322,.155),(-.729,.661,.26,.081)]],.58,"y")
    for s in (-1,1):
        b.bar(lime,(0,-1.595,.487),(s*.232,-1.359,.786),.016,.031)
        b.bar(cyan,(0,-1.628,.452),(s*.224,-1.414,.712),.019,.034)
    # Triangular tail badge and a textured saddle bolster.
    b.bar(carbon,(-.154,-1.433,.788),(.154,-1.433,.788),.031)
    if near:
        for i in range(5):
            y=-1.207+i*.087
            b.bar(steel,(-.207,y,1.022),(.207,y,1.022),.008,n=6)

def kit(b,rig,s,label,near,sections,palette):
    """Combine leg armor, cuffs, and articulated boot panels in one skin."""
    ink,carbon,steel,silver,blue,deep,cyan,lime,white,red = palette
    def segment(part, colors, profile):
        bone=rig.data.bones[part+label]
        normal=(bone.tail_local-bone.head_local).normalized()
        u=normal.orthogonal().normalized()
        v=normal.cross(u)
        b.bind = part+label
        rows=[]
        for t,r in profile:
            center=bone.head_local.lerp(bone.tail_local,t)
            rows.append([center + r*(cos(tau*i/sections)*u+sin(tau*i/sections)*v)
                         for i in range(sections)])
        for j,color in enumerate(colors):
            b.surface(color,rows[j:j+2],True)
    segment("UpperArm",[carbon,ink,white,blue,deep,lime,ink ],
            [(.12,.124),(.28,.136),(.41,.133),(.53,.13),(.65,.124),(.74,.11),(.79,.109),(.92,.099)])
    segment("Forearm",[carbon,cyan,blue,ink,carbon,ink,white ],
            [(.04,.104),(.14,.115),(.197,.116),(.42,.113),(.59,.105),(.76,.086),(.84,.088),(.894,.083)])
    segment("Thigh",[ink,carbon,ink,blue,deep,white ],
            [(.13,.135),(.25,.149),(.39,.152),(.56,.145),(.75,.137),(.828,.128),(.916,.121)])
    segment("Shin",[deep,carbon,ink,blue,white,carbon ],
            [(.12,.128),(.192,.128),(.32,.132),(.55,.126),(.68,.114),(.725,.11),(.86,.102)])
    b.bind = "Shin"+label
    b.bar(ink,(s*.494,.112,.873),(s*.514,-.094,.699),.049,.026)
    b.bar(cyan,(s*.525,.124,.866),(s*.531,-.08,.684),.016,.009)
    b.bind = "Foot"+label
    b.sweep(ink,[(s*.46,y,z,w,h) for y,z,w,h in [(-.403,.446,.079,.049),
             (-.36,.448,.121,.071),(-.127,.442,.119,.068),(.039,.426,.117,.037),
             (.060,.421,.099,.026)]],.47,"y")
    b.sweep(lime,[(s*.46,y,z,w,.012) for y,z,w in [(-.4,.405,.095),(-.33,.396,.124),
                (-.079,.391,.12),(.04,.406,.113)]],.42,"y")
    if not near:
        return
    for j in range(3):
        y=-.245+j*.058
        z=.584-.019*j
        b.bar(ink,(s*.362,y,z),(s*.56,y,z-.009),.021,n=8)
        b.bar(silver,(s*.524,y,z+.012),(s*.559,y,z+.011),.014,n=8)
    b.bind = "UpperArm"+label
    for j in range(3):
        x=s*(.475+j*.02)
        b.bar(white,(x,-.15,1.58-.026*j),(x,-.103,1.59-.026*j),.008,n=6)
    b.bind = "Thigh"+label
    b.bar(lime,(s*.384,-.31,1.108),(s*.48,-.077,.942),.012,.019)
    b.bar(cyan,(s*.41,-.255,1.048),(s*.493,-.143,.949),.018,.011)
    b.bind = "Forearm"+label
    for j in range(4):
        y=.027+j*.038
        b.bar(white,(s*.555,y,1.433),(s*.597-.008*s*j,y+.023,1.372),.008,n=6)
    b.bind = "Hand"+label
    for j in range(4):
        x=s*(.428+j*.026)
        b.bar(lime,(x,.302,1.411),(x,.335,1.403),.007,n=6)
        b.bar(ink,(x,.293,1.404),(x,.347,1.394),.01,n=6)

def jacket(b,near,palette):
    ink,carbon,steel,silver,blue,deep,cyan,lime,white,red = palette
    for s in (-1,1):
        p=(s*.249,-.329,1.705)
        q=(s*.252,-.433,1.549)
        b.bar(ink,p,q,.052,.04)
        b.bar(white,(s*.25,-.361,1.725),(s*.247,-.458,1.552),.031,.02)
        b.bar(carbon,(s*.253,-.421,1.558),(s*.197,-.497,1.31),.039,.028)
        if near:
            for j in range(4):
                z=1.34+.055*j
                x=.223+.012*j
                b.bar(lime if j==3 else cyan,(s*x,-.5+.029*j,z),(s*(x+.051),-.421+.019*j,z+.025),.012,n=6)
                b.bar(ink,(s*(x+.051),-.421+.019*j,z+.025),(s*(x+.064),-.241,z+.001),.025,n=8)
        # Stabilizer straps over the hips.
        b.bar(carbon,(s*.19,-.449,1.282),(s*.237,-.278,1.239),.038)
        b.bar(steel,(s*.216,-.403,1.27),(s*.221,-.359,1.259),.04,n=8)
        b.bar(white,(s*.131,-.526,1.286),(s*.064,-.541,1.269),.016)
        if near:
            for j in range(7):
                x=.019+.011*j
                b.bar(silver,(s*x,-.546,1.28),(s*x,-.548,1.318),.003,n=5)
