"""Mesh tools for the two Mojie maquettes. Run from build.py, inside Blender.

The drawing grid uses x across the front, depth towards the back, and the
reference sheet's row number down. One grid unit is 2 mm in the .blend.
"""
import bpy
from functools import lru_cache
from math import pi, sin, cos, sqrt, floor
from mathutils import Vector as V

TAU = 2*pi
SIDES = (-1,1)
GROUPS = ('01 Common', '02 Lantern', '03 Pilot')
objects = [[] for _ in GROUPS]
S = .002
part = 0
sections = {}
brushes = {}


def section(index, label):
    global part, layer
    part=index
    if (index,label) not in sections:
        parent=bpy.data.collections.get(GROUPS[index])
        if not parent:
            parent=bpy.data.collections.new(GROUPS[index])
            bpy.context.scene.collection.children.link(parent)
        group=bpy.data.collections.new(label)
        parent.children.link(group)
        sections[index,label]=group
    layer=sections[index,label]


def material(finish):
    if finish in brushes:
        return brushes[finish]
    m=bpy.data.materials.new(finish)
    m.use_nodes=True
    tree=m.node_tree
    shader=tree.nodes.get('Principled BSDF')
    col=tree.nodes.new('ShaderNodeVertexColor')
    col.layer_name='Paint'
    col.location=(-260,220)
    tree.links.new(col.outputs[0],shader.inputs['Base Color'])
    if finish=='Enamel':
        shader.inputs['Metallic'].default_value=.24
        shader.inputs['Roughness'].default_value=.21
    else:
        shader.inputs['Roughness'].default_value=.76
        shader.inputs['Specular IOR Level'].default_value=.17
    # Keep printed colours legible even under the brim of the fringe.
    if finish in ('Glass','Light','Ink'):
        tree.links.new(col.outputs[0],shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value={'Ink':.46,'Glass':.20,'Light':.84}[finish]
    brushes[finish]=m
    return m


def limit(t):
    return min(1,max(0,t))


@lru_cache(None)
def srgb(code):
    return tuple(int(code[i:i+2],16)/255 for i in (0,2,4))


def rgb(c):
    return srgb(c) if isinstance(c,str) else c


def tint(c,other,t):
    k=limit(t)
    return tuple(x+(y-x)*k for x,y in zip(rgb(c),rgb(other)))


def ramp(stops,t):
    for (a,ca),(b,cb) in zip(stops,stops[1:]):
        if t<=b:
            return tint(ca,cb,(t-a)/(b-a))
    return rgb(stops[-1][1])


def build(name,points,faces,cols,finish='Satin',flat=False,flip=False):
    pts=[(S*x,S*y,S*(844-z)) for x,y,z in points]
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pts,[],[f[::-1] for f in faces] if flip else faces)
    mesh.update()
    mesh.materials.append(material(finish))
    if not flat:
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
    attr=mesh.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='POINT')
    attr.data.foreach_set('color_srgb',[v for c in cols for v in (*rgb(c),1.)])
    ob=bpy.data.objects.new(name,mesh)
    layer.objects.link(ob)
    objects[part].append(ob)
    return ob


def patch(name,col,rows,wrap=False,cap=False,finish='Satin',flat=False,flip=False):
    points=[]
    faces=[]
    colors=[]
    n=len(rows[0])
    for i,row in enumerate(rows):
        assert len(row)==n
        for k,p in enumerate(row):
            points.append(p)
            colors.append(col(p,k/(n if wrap else n-1),i/(len(rows)-1)) if callable(col) else col)
            if i>0 and (k<n-1 or wrap):
                a=(i-1)*n+k
                b=(i-1)*n+(k+1)%n
                faces.append((a,a+n,b+n,b))
    if wrap and not cap and (len(set(map(tuple,rows[0])))==1 or len(set(map(tuple,rows[-1])))==1):
        # Share a single vertex at each pole of an ellipsoid or printed disk.
        # A ring of coincident vertices produces pinholes after quantisation.
        keep=[]
        remap=[]
        for i,row in enumerate(rows):
            single=i in (0,len(rows)-1) and all(p==row[0] for p in row)
            offset=len(keep)
            keep.extend(i*n+j for j in range(1 if single else n))
            remap.extend(offset+(0 if single else j) for j in range(n))
        faces=[tuple(dict.fromkeys(remap[v] for v in face)) for face in faces]
        points=[points[i] for i in keep]
        colors=[colors[i] for i in keep]
    if cap and wrap:
        for end in (0,1):
            j=(len(rows)-1)*end*n
            # Cap disks have separate rims. Never smooth across a cuff or hem.
            q=len(points)
            points.extend(points[j:j+n])
            colors.extend(colors[j:j+n])
            points.append(tuple(sum(v)/n for v in zip(*points[q:q+n])))
            colors.append(colors[j])
            for k in range(n):
                f=(q+n,q+k,q+(k+1)%n)
                faces.append(f[::-1] if end else f)
    return build(name,points,faces,colors,finish,flat,flip)


def cat(data,steps):
    if steps<=1:
        return data
    out=[]
    for i in range(len(data)-1):
        a,b,c,d=data[max(i-1,0)],data[i],data[i+1],data[min(i+2,len(data)-1)]
        for j in range(steps):
            t=j/steps
            out.append(tuple(y+.5*t*(z-x+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x)))
                             for x,y,z,w in zip(a,b,c,d)))
    return out+[data[-1]]


def loft(name,col,rings,n=20,steps=1,warp=None,arc=None,cap=True,**kw):
    rows=[]
    rr=cat([(*r,*[0]*(5-len(r))) for r in rings],steps)
    for t,w,d,x,y in rr:
        row=[]
        for j in range(n):
            a=arc[0]+(arc[1]-arc[0])*j/(n-1) if arc else j*TAU/n
            p=(x+max(.03,w)*sin(a),y-max(.03,d)*cos(a),t)
            row.append(warp(p,a) if warp else p)
        rows.append(row)
    return patch(name,col,rows,wrap=not arc,cap=cap,**kw)


def oval(name,col,c,r,n=14,m=9,**kw):
    rows=[]
    for i in range(m+1):
        a=pi*(i/m-.5)
        f=0 if i in (0,m) else cos(a)
        rows.append([(c[0]+r[0]*f*sin(TAU*j/n),c[1]-r[1]*f*cos(TAU*j/n),
                      c[2]+r[2]*sin(a)) for j in range(n)])
    return patch(name,col,rows,wrap=True,**kw)


def sweep(name,col,path,n=10,steps=2,front=(0,-1,0),warp=None,cap=True,**kw):
    # Rotation-minimising frames prevent twists on curled fur, ribbons and the tail.
    rr=cat([(*p,p[3]) if len(p)==4 else p for p in path],steps)
    pts=[V(a[:3]) for a in rr]
    axis=V(front).normalized()
    rows=[]
    for i,c in enumerate(pts):
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        side=tangent.cross(axis)
        if side.length<.01:
            side=tangent.orthogonal()
        side.normalize()
        axis=side.cross(tangent).normalized()
        rx,ry=max(.04,rr[i][3]),max(.04,rr[i][4])
        row=[]
        for k in range(n):
            a=TAU*k/n
            p=c+side*(rx*sin(a))+axis*(ry*cos(a))
            row.append(warp(p,a,i/(len(pts)-1)) if warp else p)
        rows.append(row)
    return patch(name,col,rows,wrap=True,cap=cap,**kw)


def stroke(name,col,points,r=1.,n=6,steps=2,**kw):
    return sweep(name,col,[(*p,r) if len(p)==3 else p for p in points],n,steps,**kw)


def line_ring(name,col,t,rx,ry,r=1.,cx=0,cy=0,n=24,arc=None,**kw):
    lo,hi=arc or (0,TAU)
    return stroke(name,col,[(cx+rx*sin(a),cy-ry*cos(a),t)
                 for a in (lo+i*(hi-lo)/n for i in range(n+1))],r,steps=1,front=(0,0,-1),cap=bool(arc),**kw)


def panel(name,col,c,d,r=1.5,**kw):
    x,y,z=c
    a,b,h=(e*.5 for e in d)
    r=min(r,a*.9,b*.9,h*.9)
    def corner(p,u):
        sx,sy=sin(u),-cos(u)
        return (p[0]+(a-r)*(1 if sx>0 else -1),p[1]+(b-r)*(1 if sy>0 else -1),p[2])
    rows=[]
    for t,l in ((-h,.10),(-h+r*.32,.78),(-h+r,1),(h-r,1),(h-r*.32,.78),(h,.1)):
        row=[]
        for k in range(12):
            angle=(k//3+(k%3+.01)/2.02)*pi*.5
            row.append(corner((x+r*l*sin(angle),y-r*l*cos(angle),z+t),angle))
        rows.append(row)
    return patch(name,col,rows,wrap=True,cap=True,**kw)
