"""Bake the rigged Mogu collectible to the intermediate form used by nocturne.mjs.
blender -b Mogu-studio.blend --disable-autoexec --python-exit-code 1 -P tools/figure/nocturne.py -- build-directory
"""
import bpy
from mathutils import Matrix
import json
import sys
from pathlib import Path
import numpy as np

out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True,parents=True)
scene=bpy.data.scenes['某菇 · 听见了']
bpy.context.window.scene=scene
rig=bpy.data.objects['Mogu · Rig']
assert len(rig.pose.bones)==73
axes=Matrix(((1.,0.,0.,0.),(0.,0.,1.,0.),(0.,-1.,0.,0.),(0.,0.,0.,1.)))
def vector(data,key,n=3):
    arr=np.empty(len(data)*n,dtype='<f4')
    data.foreach_get(key,arr)
    return arr.reshape(-1,n)

def vertices(obj,mesh):
    # The approved chin is a non-zero shape key in the source file.
    # Keep it in the neutral mesh, then store the lip movements as offsets.
    mat=np.array(axes@obj.matrix_world,dtype='<f4')
    points=vector(mesh.vertices,'co')@mat[:3,:3].T+mat[:3,3]
    normal=vector(mesh.vertices,'normal')@np.linalg.inv(mat[:3,:3])
    normal/=np.maximum(1.e-9,np.linalg.norm(normal,axis=1,keepdims=True))
    attr=mesh.color_attributes['Color']
    colors=vector(attr.data,'color_srgb',4)[:,:3].copy()
    if attr.domain=='CORNER':
        vi=np.empty(len(mesh.loops),dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',vi)
        rgb=np.zeros_like(points)
        rgb[vi]=colors
        colors=rgb
    warm=np.zeros(len(points),np.float32)
    if 'Warmth' in mesh.color_attributes:
        warm=vector(mesh.color_attributes['Warmth'].data,'color',4)[:,0]
    indices=np.empty(len(mesh.loop_triangles)*3,dtype='<i4')
    mesh.loop_triangles.foreach_get('vertices',indices)
    if np.linalg.det(mat[:3,:3])<0:
        indices=indices.reshape(-1,3)[:,::-1].reshape(-1).copy()
    deltas={}
    keys=obj.data.shape_keys
    if keys:
        for key in keys.key_blocks[1:]:
            if key.name=='柔和下颌':
                assert key.value>.99
                continue
            diff=vector(key.data,'co')-vector(key.relative_key.data,'co')
            deltas[key.name]=(diff@mat[:3,:3].T).astype('<f4')
            channels[key.name]=key
    return points,normal,colors,warm,indices,deltas

# Keep the articulated right hand. The left stays wrapped around the sleeve.
def right_hand(out):
    names=['Palm.R']
    names.extend(f'{finger}.{i:02d}.R' for finger in ('Index','Middle','Ring','Little','Thumb') for i in range(1,4))
    fingers=[]
    for name in names[1:]:
        b=rig.pose.bones[name]
        assert (b.matrix@b.bone.matrix_local.inverted()).to_quaternion().angle<.0001
        def xyz(point):
            return [round(c,6) for c in axes@rig.matrix_world@point]
        fingers.append([*xyz(b.head),*xyz(b.tail)])
    skin=bpy.data.objects['FoldedArms_skin']
    bind={skin.vertex_groups[name].index:i for i,name in enumerate(names)}
    # Two packed pairs of 4-bit indices. The largest weight is implicit.
    raw=np.zeros((len(skin.data.vertices),5),dtype=np.uint8)
    for i,v in enumerate(skin.data.vertices):
        groups=sorted(((g.weight,bind[g.group]) for g in v.groups if g.group in bind),reverse=True)
        if not groups:
            continue
        assert 1<=len(groups)<=4 and abs(sum(w for w,_ in groups)-1)<.0001
        (w0,j0),(w1,j1),(w2,j2),(w3,j3)=(groups+[(0,0)]*3)[:4]
        raw[i]=[j0*16+j1,j2*16+j3,round(255*w1),round(255*w2),round(255*w3)]
    raw.tofile(out/'digits.raw')
    return fingers

# Only the posed figure is exported. The in-game renderer supplies the camera
# and turntable, and adds arm gestures to the breathing and facial performance.
parts=[o for o in scene.objects if o.type=='MESH' and not o.hide_render and 'Color' in o.data.color_attributes]
for obj in parts:
    for m in obj.modifiers:
        if m.type=='SUBSURF':
            m.show_viewport=False
scene.frame_set(0)
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
chunks=[]
channels={}
groups={}
raw=out/'mesh.raw'
with raw.open('wb') as stream:
    for obj in parts:
        node='FoldedArms' if obj.parent==rig else obj.parent.name
        if node not in groups:
            groups[node]=(axes@bpy.data.objects[node].matrix_world).inverted()
        mesh=obj.evaluated_get(deps).data
        assert len(mesh.vertices)==len(obj.data.vertices),obj.name
        pts,norm,rgb,warm,idx,morph=vertices(obj,mesh)
        assert len(pts) and len(idx) and all(np.isfinite(v).all() for v in (pts,norm,rgb,warm))
        chunks.append(dict(name=obj.name,group=node,material=obj.data.materials[0].name,
                           n=len(pts),count=len(idx),keys=list(morph)))
        for buf in [pts,norm,rgb,warm,idx,*morph.values()]:
            stream.write(buf.tobytes())
print('MESH',len(parts),len(groups),len(channels),raw.stat().st_size,flush=True)
assert len(channels)==11
meta={'parts':chunks,'groups':list(groups),'keys':[*channels,'Warmth'],'fps':15,'length':180,
      'fingers':right_hand(out)}
(out/'layout.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1))
# Relative world transforms of rigid controls keep the CPU cost independent of mesh resolution.
# Store a sampled blink curve as well as the directional eyelid shape keys.
samples=[]
for start in (0,720):
    clip=[]
    for frame in range(start,start+361,2):
        scene.frame_set(frame)
        row=[]
        for name,base in groups.items():
            mat=axes@bpy.data.objects[name].matrix_world@base
            position,q,scale=mat.decompose()
            assert max(abs(x-1) for x in scale)<.0001
            row.extend([*position,q.x,q.y,q.z,q.w])
        row.extend(k.value for k in channels.values())
        row.append(rig.pose.bones['Auto.Face']['Blush'])
        clip.append(row)
        if (frame-start)%90==0:
            print('FRAME',frame,flush=True)
    assert np.max(np.abs(np.subtract(clip[0],clip[-1])))<.0002
    samples.extend(clip)
samples=np.asarray(samples,dtype='<f4')
assert np.max(np.abs(samples))<1.00001
samples.tofile(out/'motion.raw')
print('PASS',samples.shape,flush=True)
