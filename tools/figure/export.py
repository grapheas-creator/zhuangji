"""Small static maquette for the client, editable source and two portable GLBs."""
import bpy
import gzip
from math import sqrt, cos, sin, pi
import struct
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from sculpt import objects


def occluders(group):
    points,faces=[],[]
    for obj in group:
        mesh=obj.data
        # Thin screen-printed decals should not cast a second, dark line.
        if mesh.materials[0].name in ('Ink','Light'):
            continue
        offset=len(points)
        points.extend(v.co for v in mesh.vertices)
        faces.extend(tuple(offset+i for i in face.vertices) for face in mesh.polygons)
    return BVHTree.FromPolygons(points,faces)


def kernel(count):
    for i in range(count):
        r=sqrt((i+.5)/count)
        t=2*pi*i*.61803398875
        yield Vector((r*cos(t),r*sin(t),sqrt(1-r*r)))


def ambient(tree,p,n,samples):
    # Fixed, short hemispherical rays give the folds, fringe and overlapping
    # pieces contact shadows without a per-frame shadow pass on Android.
    rotate=n.to_track_quat('Z','Y')
    origin=p+n*.001
    total=0
    for d in samples:
        dist=tree.ray_cast(origin,rotate@d,.110)[3]
        if dist is not None:
            total+=1-dist/.110
    return 1-.36*(total/len(samples))


def runtime(path,passes=28):
    data=bytearray(b'MJ48')
    samples=list(kernel(passes))
    for group_index,group in enumerate(objects):
        tree=occluders(objects[0]+(group if group_index else [])) if passes else None
        packed=bytearray()
        indices=[]
        count=0
        for obj in group:
            mesh=obj.data
            paint=mesh.color_attributes['Paint'].data
            finish=mesh.materials[0].name
            for i,v in enumerate(mesh.vertices):
                factor=1.
                if tree and finish not in ('Light','Ink','Glass') and v.normal.length_squared>.5:
                    factor=ambient(tree,v.co,v.normal,samples)
                rgb=paint[i].color_srgb
                x,y,z=v.co
                a,b,c=v.normal
                # Right handed, Y up. Store position, normal and shaded sRGB.
                packed.extend(struct.pack('<3h3b3B',round(x*16384),round(z*16384),round(-y*16384),
                                          round(a*127),round(c*127),round(-b*127),
                                          *(round(channel*255*factor) for channel in rgb[:3])))
            mesh.calc_loop_triangles()
            indices.extend(count+i for face in mesh.loop_triangles for i in face.vertices)
            count+=len(mesh.vertices)
        assert max(indices)<count<=65535
        data.extend(struct.pack('<II',count,len(indices)))
        data.extend(packed)
        # Difference between adjacent triangle indices compresses well.
        prev=0
        for i in indices:
            data.extend(struct.pack('<H',(i-prev)&65535))
            prev=i
    path.write_bytes(gzip.compress(bytes(data),compresslevel=9,mtime=0))
    print('Maquette:',path.stat().st_size,'bytes')


def source(folder,show):
    for i,label in ((1,'lantern'),(2,'pilot')):
        show(i)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects[0]+objects[i]:
            obj.select_set(True)
            obj.data.color_attributes.active_color=obj.data.color_attributes['Paint']
        bpy.ops.export_scene.gltf(filepath=str(folder/('mojie-'+label+'.glb')),use_selection=True,
                export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_cameras=False,
                export_lights=False,export_animations=False)
        bpy.ops.object.select_all(action='DESELECT')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sv=area.spaces.active
                sv.shading.type='SOLID'
                sv.shading.color_type='VERTEX'
                sv.shading.show_cavity=True
                sv.overlay.show_overlays=False
                sv.region_3d.view_perspective='CAMERA'
                sv.region_3d.view_camera_zoom=4
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'mojie.blend'),compress=True)
