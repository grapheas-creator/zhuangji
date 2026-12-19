"""Build an editable armature, shape keys and matching animated glTF."""
from collections import defaultdict
from math import radians

import bpy
import numpy as np
from mathutils import Matrix, Vector as V
import expressions
import motion
from sculpt import GROUPS, objects

AXES=Matrix(((1,0,0),(0,0,-1),(0,1,0)))
TITLES={'idle':'听风','hello':'招手','laugh':'偷笑','startled':'吓一跳','shy':'委屈'}


def armature(layer,bones):
    rig=bpy.data.armatures.new('Mojie')
    rig.display_type='OCTAHEDRAL'
    ob=bpy.data.objects.new('Mojie',rig)
    layer.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    ob.show_in_front=True
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(p,head,tail) in bones.items():
        b=rig.edit_bones.new(name)
        b.head=head
        b.tail=tail
        if p:
            b.parent=rig.edit_bones[p]
            b.use_connect=(head-b.parent.tail).length<1e-6 and name!='Hips'
    bpy.ops.object.mode_set(mode='OBJECT')
    # The heads define the rotations. Rolls affect manual editing only.
    for b in rig.bones:
        name=b.name
        group='Body'
        if name.startswith(('Tail','Ear','Lock','Tuft','Mane','Bell','Ribbon')):group='Secondary'
        elif name.endswith(('.L','.R')):group='Left' if name.endswith('.L') else 'Right'
        elif name=='Lantern':group='Props'
        coll=rig.collections.get(group) or rig.collections.new(group)
        coll.assign(b)
        b.color.palette={'Body':'THEME04','Secondary':'THEME09','Left':'THEME03',
                         'Right':'THEME02','Props':'THEME05'}[group]
    return ob


def painted_mesh(layer,name,parts,rig,skin,morph=None):
    """Join the painted islands without welding cuffs, hard edges or eyelids."""
    pos,polys,indices,smooth,paint=[],[],[],[],[]
    mats={}
    groups=defaultdict(list)
    offsets={}
    for ob in parts:
        mesh=ob.data
        offset=offsets[ob]=len(pos)
        material=mesh.materials[0]
        label=mats.setdefault(material,len(mats))
        pos.extend(v.co[:] for v in mesh.vertices)
        for p in mesh.polygons:
            polys.append(tuple(offset+i for i in p.vertices))
            indices.append(label)
            smooth.append(p.use_smooth)
        src=mesh.color_attributes['Paint'].data
        colors=np.empty(len(src)*4,'f')
        src.foreach_get('color_srgb',colors)
        paint.append(colors)
        for i,row in enumerate(skin[ob]):
            for bone,w in row.items():
                weight=round(255*w)
                if weight:groups[bone,weight].append(offset+i)

    data=bpy.data.meshes.new(name)
    data.from_pydata(pos,[],polys)
    for mat in mats:data.materials.append(mat)
    data.polygons.foreach_set('material_index',indices)
    data.polygons.foreach_set('use_smooth',smooth)
    data.update()
    color=data.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='POINT')
    color.data.foreach_set('color_srgb',np.concatenate(paint))
    data.color_attributes.active_color=color
    obj=bpy.data.objects.new(name,data)
    layer.objects.link(obj)
    obj.parent=rig
    for (bone,weight),ids in groups.items():
        g=obj.vertex_groups.get(bone) or obj.vertex_groups.new(name=bone)
        g.add(ids,weight/255,'REPLACE')
    deform=obj.modifiers.new('Mojie','ARMATURE')
    deform.object=rig
    deform.use_deform_preserve_volume=False
    if morph:
        obj.shape_key_add(name='Basis',from_mix=False)
        for key in expressions.LABELS:
            co=np.asarray(pos,'f')
            for ob,offset in offsets.items():
                for i,v in morph[ob].get(key,{}).items():
                    co[offset+i]+=v[:]
            shape=obj.shape_key_add(name=key,from_mix=False)
            shape.data.foreach_set('co',co.ravel())
        data.shape_keys.name='Expression'
    return obj


def curves(action,path,values,group):
    if not any(any(x!=0. for x in row) for row in values):return
    for index,axis in enumerate(zip(*values)):
        f=action.fcurves.new(data_path=path,index=index,action_group=group)
        keys=f.keyframe_points
        keys.add(len(axis))
        coords=np.stack((np.arange(1,len(axis)+1),axis),axis=1).astype('f')
        keys.foreach_set('co',coords.ravel())
        for k in keys:k.interpolation='LINEAR'
        f.update()


def animate(scene,actor,face,look,bones):
    scene.render.fps=motion.FPS
    scene.frame_start=1
    points={name:tuple(AXES.transposed()@p) for name,(_,p,q) in bones.items()}
    keys=face.data.shape_keys
    keys.animation_data_create()
    actor.animation_data_create()
    body=actor.animation_data.action=bpy.data.actions.new('Mojie - gestures')
    masks=keys.animation_data.action=bpy.data.actions.new('Mojie - expressions')
    samples=[]
    for clip,n in motion.DURATION.items():
        scene.timeline_markers.new(clip+' · '+TITLES[clip],frame=1+len(samples))
        segment=list(motion.take(look,clip,points))
        # Adjacent clips share a neutral pose.
        samples.extend(segment[:-1])
    samples.append(segment[-1])
    scene.frame_end=len(samples)
    for bone in actor.pose.bones:
        bone.rotation_mode='QUATERNION'
        local=bone.bone.matrix_local.to_3x3().transposed()@AXES
        if bone.name=='Hips':
            curves(body,bone.path_from_id('location'),[tuple(local@V(r['Shift'])) for r,s in samples],bone.name)
        if not any(bone.name in r for r,s in samples):continue
        rots=[]
        for r,s in samples:
            x,y,z=[radians(a) for a in r.get(bone.name,(0,0,0))]
            rot=Matrix.Rotation(x,3,'X')@Matrix.Rotation(y,3,'Y')@Matrix.Rotation(z,3,'Z')
            q=(local@rot@local.transposed()).to_quaternion()
            if rots and q.dot(rots[-1])<0:q.negate()
            rots.append(q)
        curves(body,bone.path_from_id('rotation_quaternion'),rots,bone.name)
    for k in expressions.LABELS:
        curves(masks,keys.key_blocks[k].path_from_id('value'),[(s[k],) for r,s in samples],k)
    scene.frame_set(1)


def build(folder,look,bones,skin,morph,save_glb):
    scene=bpy.context.scene
    for name in GROUPS:
        scene.collection.children.unlink(bpy.data.collections[name])
    layer=bpy.data.collections.new('01 Mojie · '+look)
    scene.collection.children.link(layer)
    # Keep only the current arm chains in the individual Blender files.
    ignore={'lamp':'Arcade','vr':'Festival'}.get(look,'-')
    bones={k:v for k,v in bones.items() if ignore not in k and (k!='Lantern' or look=='lamp')}
    rig=armature(layer,bones)
    base=[x for x in objects[0] if x not in morph]
    face=painted_mesh(layer,'Face',list(morph),rig,skin,morph)
    body=painted_mesh(layer,'Fur',base,rig,skin)
    cloth=painted_mesh(layer,look,objects[1 if look in ('lamp','lantern') else 2],rig,skin)
    for ob in (rig,face,body,cloth):ob.select_set(True)
    animate(scene,rig,face,look,bones)
    print(look,len(bones),'bones',sum(len(x.data.polygons) for x in (face,body,cloth)),
          'polygons',scene.frame_end,'frames',flush=True)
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
    stem=folder/('mojie-'+look)
    # Discard construction meshes after the joined copies have inherited
    # their paint and weights. The .blend contains one outfit only.
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(stem.with_suffix('.blend')),compress=True)
    if save_glb:
        bpy.ops.export_scene.gltf(filepath=str(stem.with_suffix('.glb')),use_selection=True,
            export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',
            export_cameras=False,export_lights=False,export_animations=True,
            export_animation_mode='SCENE',export_anim_scene_split_object=False,
            export_frame_range=True,export_force_sampling=True,
            export_skins=True,export_morph=True,export_morph_normal=False,
            export_morph_animation=True,export_rest_position_armature=True)
        import clips
        clips.split(stem.with_suffix('.glb'))
