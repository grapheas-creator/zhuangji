import bpy as b, sys,os,math,random
from pathlib import Path
from mathutils import Vector
from math import pi,sin,cos,radians
b.ops.wm.read_factory_settings(use_empty=True)
root=Path(os.environ.get('WC_FIGURE_DIR',Path(__file__).resolve().parents[2]/'build'/'figure'))
sc=b.context.scene
rand=random.Random(421135)
def linear(n):
 a=tuple(int(n[i:i+2],16)/255 for i in [0,2,4])
 return tuple(((k+.055)/1.055)**2.4 if k>.04045 else k/12.92 for k in a)
def mat(name,hex,rough=.48,metal=0,lit=0):
 m=b.data.materials.new(name);m.use_nodes=True
 bs=m.node_tree.nodes['Principled BSDF']
 bs.inputs['Base Color'].default_value=(*linear(hex),1)
 bs.inputs['Roughness'].default_value=rough
 bs.inputs['Metallic'].default_value=metal
 if lit:
  bs.inputs['Emission Color'].default_value=(*linear(hex),1)
  bs.inputs['Emission Strength'].default_value=lit
 return m
plum=mat('Berry lacquer','5d2446',.28,.27)
wine=mat('Plum shadow','3d2240',.45)
rose=mat('Rose quartz','f082a2',.32,.12)
pale=mat('Petal pearl','ffdae2',.29,.2)
gold=mat('Antique gold','ffa862',.26,.7)
spark=mat('Starlight','ffb77d',.26,.3,3.2)
warm=mat('Glaze','ffe7cd',.38,.1)
ivory=mat('Ivory rim','fff2dd',.2,.35)
white=mat('Halo','fff1bb',.3,.1,4)
dusk=mat('Blue hour','633965')
sky=mat('Denim','4f497d')
green=mat('Sea glass','65a4b5',.35,.1)
twilight=mat('Heather','98668b')
inner=mat('Deep night','392949')
def place(obj,where,ma,bevel=0):
 if ma:obj.data.materials.append(ma)
 obj.location=where
 if bevel:
  q=obj.modifiers.new('Soft edges','BEVEL');q.width=bevel;q.segments=4;q.harden_normals=True
 return obj
def mesh(verts,idx,ma):
 m=b.data.meshes.new('ornament');m.from_pydata(verts,[],idx);m.update()
 o=b.data.objects.new('Ornament',m);sc.collection.objects.link(o);return place(o,(0,0,0),ma)
def box(p,span,ma,bevel=.012):
 x,y,z=[i/2 for i in span]
 verts=[(a*x,b*y,c*z)for c in (-1,1)for b in (-1,1)for a in(-1,1)]
 idx=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
 return place(mesh(verts,idx,None),p,ma,bevel)
def oval(p,r,ma):
 b.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1)
 o=place(b.context.object,p,ma);o.scale=r if isinstance(r,tuple)else (r,r,r)
 for f in o.data.polygons:f.use_smooth=True
 return o
def cyl(p,r,h,ma,bevel=.012):
 b.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=h)
 return place(b.context.object,p,ma,bevel)
def wire(points,r,ma):
 d=b.data.curves.new('wire','CURVE');d.dimensions='3D';d.bevel_depth=r;d.bevel_resolution=3
 sp=d.splines.new('POLY');sp.points.add(len(points)-1)
 for v,p in zip(sp.points,points):v.co=(*p,1)
 o=b.data.objects.new('Wire',d);sc.collection.objects.link(o);place(o,(0,0,0),ma)
def arch(x,y,z,r,w,ma):
 points=[(x-r,y,z-.965)]+[(x-r*cos(a*pi/70),y,z+sin(a*pi/70)*r)for a in range(71)]+[(x+r,y,z-.965)]
 wire(points,w,ma)
def star(x,y,z,r,ma,angle=0):
 arcs=[i*pi/4+angle for i in range(8)]
 v=[(x,y-.28*r,z),(x,y+.08*r,z)]
 for i,t in enumerate(arcs):
  k=(.26 if i%2 else 1.)*r
  v.append((x+sin(t)*k*.76,y,z+cos(t)*k))
 mesh(v,[(j,2+i,2+(i+1)%8)for j in range(2)for i in range(8)],ma)
def moon(x,y,z,r):
 for i in range(38):
  a=i*pi/19;oval((x+r*cos(a),y,z+r*sin(a)),.011 if i%3 else .022,white if i%3==0 else gold)
def light(name,pt,color,power,r,target=None):
 a=b.data.lights.new(name,'AREA' if target else 'POINT');a.color=linear(color);a.energy=power
 if target:a.shape='DISK';a.size=r
 else:a.shadow_soft_size=r
 o=b.data.objects.new(name,a);sc.collection.objects.link(o);o.location=pt
 if target:o.rotation_euler=(Vector(target)-Vector(pt)).to_track_quat('-Z','Y').to_euler()
def model(name,x,z,frame,yaw):
 with b.data.libraries.load(str(root/('mojie-'+name+'.blend')))as (src,dst):
  dst.objects=[n for n in src.objects if n in ('Face','Fur','Mojie',name)]
 for o in dst.objects:sc.collection.objects.link(o)
 sc.frame_set(frame);b.context.view_layer.update();dg=b.context.evaluated_depsgraph_get()
 for o in dst.objects:
  if o.type!='MESH':continue
  me=b.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
  new=b.data.objects.new(name,me);sc.collection.objects.link(new)
  new.location=(x,0,z);new.rotation_euler.z=radians(yaw)
 for o in dst.objects:b.data.objects.remove(o,do_unlink=True)
box((0,.692,1.955),(4,.15,5.4),plum)
for z in [-.12,1.83,3.82]:
 box((0,.02,z),(2.81,1.31,.12),rose,.04)
 box((0,-.626,z+.025),(2.76,.028,.022),gold,.009)
 box((0,.17,z+.065),(2.60,.76,.03),warm,.016)
for x in [-1.284,1.284]:
 box((x,.43,1.86),(.11,.51,4.3),rose,.03)
 box((x,.165,1.86),(.021,.025,4.38),gold)
for k,(key,frame,yaw,bg) in enumerate([('pilot',240,14,twilight),('lantern',360,-14,dusk),('vr',459,13,sky),('lamp',604,-12,inner)]):
 left=k%2==0
 x=-.61 if left else .61
 base=1.92 if k<2 else -.03
 box((x,.531,base+.91),(1.202,.15,1.856),bg,.14)
 arch(x,.427,base+1.074,.55,.019,gold)
 arch(x,.414,base+1.074,.519,.008,spark)
 arch(x,.419,base+1.074,.489,.006,gold)
 for ix in range(-4,5):
  if abs(ix)<3:continue
  xx=x+ix*.111
  z=base+1.073+.511*math.sqrt(1-(ix*.111/.511)**2)
  l=(.34 if abs(ix)==3 else .65)*rand.uniform(.6,1.3)
  wire([(xx,.373,z),(xx,.373,z-l)],.0027,gold)
  star(xx,.373,z-l,.051 if abs(ix)==3 else .064,spark,k*.2)
 for i in range(15):
  xp=rand.choice((-1,1))*rand.uniform(.252,.5)
  oval((x+xp,.402,base+rand.uniform(.196,1.147)),rand.uniform(.006,.014),white if i%4==0 else gold)
 for r,h,m,z in [(.451,.054,gold,.036),(.438,.102,plum,.088),(.447,.025,gold,.132),(.428,.033,ivory,.157)]:
  cyl((x,0,base+z),r,h,m,.009)
 for t in range(-4,5):
  a=t*.285
  p=x+.44*sin(a);dep=-.44*cos(a)
  if not t:star(p,dep,base+.093,.037,white)
  else:oval((p,dep,base+.091),.009,gold)
 model(key,x,base+.176,frame,yaw)
 light('Uplight',(x,.252,base+1.41),'ffc3ad' if left else 'eaabff',15,.3)
 light('Back edge',(x,.347,base+.36),'ff87b2',7,.23)
 if key=='lamp':light('Paw',(x-.327,-.29,base+1.156),'ff5e63',4,.1)
 for j in (0,1):
  star(x+(.451 if j else -.47),0,base+.365+.225*j,.049 if j else .064,gold if j else white,.3)
for z in [1.818,3.842,-.17]:
 for i in range(-4,5):
  a=i*.31
  star(a,-.664,z,.038 if i else .086,spark)
  if i<4:
   wire([(a+t*.31/24,-.661+.046*sin(t*pi/24),z-.091*sin(t*pi/24))for t in range(25)],.004,gold)
for sign in (-1,1):
 for i in range(7):
  x=sign*(1.005+.25*sin(i*1.7));z=4.14-.558*i
  star(x,-.64,z,.035+.028*rand.random(),white,rand.random())
for i in range(55):
 x=rand.uniform(-1.2,1.2);z=rand.choice([rand.uniform(-.46,-.19),rand.uniform(3.9,4.44)])
 oval((x,-.19,z),rand.random()*.018+.005,spark if i%2 else gold)
for z in [-.329,4.073]:
 wire([(1.33*cos(a*.021),-.26,z+.12*sin(a*.021*4))for a in range(151)],.015,gold)
 for i in range(-3,4):star(i*.34,-.31,z,.038 if i else .102,white,i*.162)
light('Softbox',(-2.6,-3.85,5.1),'ffebde',367,3.15,(0,0,1.85))
light('Peach',(3.06,-2.68,2.68),'ffe1f3',246,3.0,(0,0,1.85))
light('Fill',(0,-2.78,1.31),'ffeffd',95,3.5,(0,0,1.85))
sc.world=b.data.worlds.new('Night');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.17,.09,.16,1)
cam=b.data.objects.new('Camera',b.data.cameras.new('Camera'));sc.collection.objects.link(cam)
cam.location=(0,-13.4,3.55);cam.rotation_euler=(Vector((0,0,1.91))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=4.75;sc.camera=cam
sc.use_nodes=True
n=sc.node_tree;n.nodes.clear()
view=n.nodes.new('CompositorNodeRLayers')
soft=n.nodes.new('CompositorNodeGlare');soft.glare_type='FOG_GLOW';soft.threshold=1.53;soft.quality='HIGH';soft.size=7;soft.mix=-.51
comp=n.nodes.new('CompositorNodeComposite');n.links.new(view.outputs[0],soft.inputs[0]);n.links.new(soft.outputs[0],comp.inputs[0])
sc.render.engine='CYCLES';sc.cycles.samples=int(os.getenv('SAM',5));sc.cycles.max_bounces=4;sc.cycles.use_denoising=True
sc.render.threads_mode='FIXED';sc.render.threads=2
sc.cycles.adaptive_threshold=.017
sc.render.resolution_y=int(os.getenv('RES',864));sc.render.resolution_x=round(sc.render.resolution_y*9/16)
sc.render.resolution_percentage=100;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
sc.render.filepath=str(root/os.getenv('NAME','quartet.png'));sc.render.image_settings.file_format='PNG'
b.ops.render.render(write_still=True)
