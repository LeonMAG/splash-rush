"""Check the rider's attachments and separation in the saved Blender source."""
import bpy
from mathutils.bvhtree import BVHTree

scene = bpy.context.scene
objects = bpy.data.objects

def surface(name):
    obj = objects[name]
    return BVHTree.FromPolygons(
        [obj.matrix_world @ p.co for p in obj.data.vertices],
        [f.vertices[:] for f in obj.data.polygons])

def distance(a,b):
    return (objects[a].matrix_world.translation-objects[b].matrix_world.translation).length

for prefix in ("","Far"):
    hull = ["Bars","Monocoque"] + ([] if prefix else ["Hardware"])
    rider = ["Suit","Shell","Visor"]
    worst = 0.
    for frame in range(145):
        scene.frame_set(frame)
        if frame <= 91:
            error = max(distance(prefix+"Grip"+s,prefix+"Hand"+s) for s in ("L","R"))
            worst = max(worst,error)
            assert error < .0001, (prefix,frame,error)
        # Glove/handle, boot/footwell and hip/saddle contacts are expected
        # through takeoff and landing and as the rider releases the bars.
        if frame >= 94:
            geometry = {name:surface(prefix+name) for name in hull+rider}
            for a in hull:
                for b in rider:
                    assert not geometry[a].overlap(geometry[b]), (prefix,frame,a,b)
    print(f"{prefix or 'Near'}: max hand / grip offset {worst:.7f} m, "
          "no rider / craft surface crossings from frames 94 through 144")
