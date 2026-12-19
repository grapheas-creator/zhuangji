"""Build the client assets, editable .blend and matching GLB files with Blender 4.3."""
import os
import sys
from pathlib import Path
import bpy
from math import radians,cos,sin
from mathutils import Vector as V

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
sys.dont_write_bytecode=True
from sculpt import S, GROUPS, objects
import mojie

ROOT=HERE.parents[1]
OUT=Path(os.environ.get('WC_FIGURE_DIR',str(ROOT/'build'/'figure')))
OUT.mkdir(exist_ok=True,parents=True)
MODE=os.getenv('MAKE','head')

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.environ.get('SAMPLES',5))
scene.cycles.use_denoising=False
scene.cycles.max_bounces=3
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=2
scene.cycles.use_adaptive_sampling=True
scene.world=bpy.data.worlds.new('Ivory')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(1.,.91,.86,1.)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.68
scene.view_settings.view_transform='Standard'
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG'
scene.render.resolution_percentage=100
studio=bpy.data.collections.new('04 Photography')
scene.collection.children.link(studio)
cam=bpy.data.cameras.new('Portrait')
cam.type='ORTHO'
camera=bpy.data.objects.new('Portrait',cam)
studio.objects.link(camera)
scene.camera=camera

def light(name,loc,w,size,color):
    l=bpy.data.lights.new(name,type='AREA')
    l.energy=w
    l.shape='DISK'
    l.size=size
    l.color=color
    ob=bpy.data.objects.new(name,l)
    studio.objects.link(ob)
    ob.location=loc
    ob.rotation_euler=(V((0.,0.,.91))-ob.location).to_track_quat('-Z','Y').to_euler()

light('Peach',(-1.6,-2.3,3.1),64,2,(1.,.88,.77))
light('Skylight',(2.3,-1,1.8),49,1.8,(.83,.87,1.))
light('Window',(1.3,1.53,2.8),115,1.25,(1.,.82,.68))

def show(which):
    for i,g in enumerate(GROUPS):
        coll=bpy.data.collections.get(g)
        if coll:
            coll.hide_render=coll.hide_viewport=i not in (0,which)
    bpy.context.view_layer.update()


def camera_pose(yaw,down,target):
    a=radians(yaw)
    b=radians(down)
    camera.location=V((3*sin(a)*cos(b),-3*cos(a)*cos(b),3*sin(b)))+V(target)
    camera.rotation_euler=(V(target)-camera.location).to_track_quat('-Z','Y').to_euler()


def render(name,yaw=0,down=4,detail=False,res=720):
    target=(0,0,S*(844-187)) if detail else (0,.004,.785)
    camera_pose(yaw,down,target)
    cam.ortho_scale=.555 if detail else 1.718
    scene.render.resolution_y=res
    scene.render.resolution_x=int(res*(1 if detail else .75))
    scene.render.filepath=str(OUT/(name+'.png'))
    bpy.ops.render.render(write_still=True)


pose=None
if os.getenv('POSE')=='story':
    import pose
animated=MODE in ('bind','actor','act')
# On a rig the wink and smile are poses of the same face.
face=mojie.face(None if animated else pose)
if animated:
    import expressions
    expressions.sculpt(*face)
mojie.ears()
mojie.hair()

if MODE=='head':
    render('face',0,2,True,640)
    render('three',36,5,True,546)
    render('side',90,0,True,500)

else:
    mojie.body(pose)
    mojie.pilot(pose)
    mojie.lantern(pose)
    if pose:
        pose.finish()
    print('VERTICES', [sum(len(o.data.vertices) for o in group) for group in objects])
    if animated:
        import puppet
        camera_pose(7,3,(0,.004,.785))
        cam.ortho_scale=1.74
        scene.render.resolution_x=1080
        scene.render.resolution_y=1440
        scene.render.filepath='//mojie.png'
        puppet.assemble(OUT,MODE,pose)
    elif MODE in ('pilot','lantern'):
        show(2 if MODE=='pilot' else 1)
        render('front',0,0,res=944)
        render('angle',29,8,res=880)
        render('rear',158,3,res=768)
        render('side',90,0,res=780)
    elif MODE in ('export','source','preview','review'):
        import export
        if MODE in ('export','review'):
            export.runtime(OUT/'figure.bin',int(os.environ.get('OCCLUSION','56')))
        if MODE in ('export','preview'):
            for i,name in ((1,'lantern'),(2,'pilot')):
                show(i)
                render(name,18 if i==1 else -21,5,res=1440)
        if MODE in ('export','source'):
            camera_pose(10,3,(0,.004,.785))
            cam.ortho_scale=1.74
            scene.render.resolution_x=1080
            scene.render.resolution_y=1440
            scene.render.filepath='//mojie.png'
            export.source(OUT,show)
    else:
        raise ValueError(MODE)
