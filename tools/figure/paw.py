"""Continuous four-digit paws. The wrist, webbing and thumb share one cage."""
from mathutils.bvhtree import BVHTree
from sculpt import V, sin, cos, sqrt, TAU, SIDES, build, patch, sweep, tint, limit

# Wrist coordinates across the paw, toward the pads and along the fingers.
SINE=.485
COSINE=sqrt(1-SINE*SINE)


def place(s,p):
    u,d,h=p
    return V((s*(154+u*COSINE+h*SINE),-3+d,429-u*SINE+h*COSINE))


def local(x,d,h):
    u=abs(x)-154
    return (u*COSINE-(h-429)*SINE,d+3,u*SINE+(h-429)*COSINE)


# Thumb, index, middle and outside digit. Keep the joint centres shared with
# the armature so the pads and tips bend with the last phalanx.
JOINTS=(
    ((-16,2,11),(-26,4,19),(-29.2,9,30.6)),
    ((-12.7,0,27),(-14.1,1,39),(-14.3,4.5,51.7)),
    ((0,-1,28),(0,0,41.6),(.2,3.7,55.1)),
    ((12.5,0,25.3),(14.1,2,36.6),(14.2,6.1,48.7))
)


def smooth(points,faces):
    """One Catmull–Clark pass over an oriented, closed control cage."""
    def mean(ps):
        return sum(ps,V())/len(ps)
    neighbours=[[] for p in points]
    centres=[[] for p in points]
    edges={}
    result=[None]*len(points)
    out=[]
    for f in faces:
        c=mean([points[i] for i in f])
        mid=len(result)
        result.append(c)
        border=[]
        for i,j in zip(f,f[1:]+f[:1]):
            neighbours[i].append(points[j])
            centres[i].append(c)
            if (j,i) in edges:
                k=edges.pop((j,i))
                result[k]=(points[i]+points[j]+result[k]+c)*.25
            else:
                assert (i,j) not in edges
                k=edges[i,j]=len(result)
                result.append(c)
            border.append(k)
        for k,i in enumerate(f):
            out.append([i,border[k],mid,border[k-1]])
    assert not edges
    for i,ps in enumerate(neighbours):
        n=len(ps)
        assert n>=3
        result[i]=(mean(centres[i])+mean(ps)+(n-2)*points[i])/n
    return result,out


def open_ring(i,u,y):
    h,w,r,d=((-58,16,15.6,3),(-33,14.3,13.5,1.6),(-17,12.95,12,1),(-6,12.9,11.2,.3),
             (3,14,11.4,0),(12,17.6,12,.1),(21,19.8,11.3,.3),
             (26.8,20.4,9.4,-.2),(31.4,20.4,8.1,-.12))[i+2]
    curve=limit(i/5)*u*u
    return (u*w+.21*min(0,h+5),d+r*y+1.87*curve,h-(2.5+1.54*u)*curve)


def open_digit(j):
    root,mid,tip=map(V,JOINTS[j])
    first=root.lerp(mid,.63) if j else V((-22,2.42,12.47))
    w=(7.06,6.28,6.31,6.02)[j]
    unit=(tip-mid).normalized()
    profile=[(first,.964),(mid,1.),(tip-unit*6,.97),(tip-unit*2.63,.82),
             (tip-unit*.63,.53),(tip+unit*.34,.22)]
    for k,(p,r) in enumerate(profile):
        axis=unit if k>=2 else (profile[k+1][0]-root).normalized()
        if not j and not k:axis=V((-1,.05,.14)).normalized()
        width=V((axis.z,0,-axis.x)).normalized()
        depth=axis.cross(width)
        yield p,width*(r*w*1.1),depth*(r*w*1.177)


def cage(section,digit,bridges,passes=2):
    points=[]
    faces=[]
    def pt(x,y,z):
        points.append(V((x,y,z)))
        return len(points)-1
    def join(a,b,skip=()):
        for i in range(len(a)):
            if i not in skip:
                j=(i+1)%len(a)
                faces.append([a[i],b[i],b[j],a[j]])
    # A hollow at the base of the index finger receives the thumb. The two
    # extra bridge vertices at the knuckles close the crotches between digits.
    rows=[]
    for i in range(-2,7):
        t=.91 if i==6 else .87 if i==5 else .84
        row=[]
        for j,(u,y) in enumerate(((-1,0),(-t,-.74),(-.62,-.91),(-.335,-.98),(0,-1),
                (.335,-.98),(.62,-.91),(t,-.74),(1,0),(t,.74),(.62,.91),(.335,.98),
                (0,1),(-.335,.98),(-.62,.91),(-t,.74))):
            if i==3 and j==0:
                row.append(None)
                continue
            if i>=5 and j in (3,5,11,13):
                y*=.86 if i==5 else .68
            row.append(pt(*section(i,u,y)))
        if rows:join(rows[-1],row,(0,15) if i in (3,4) else ())
        else:faces.append(row)
        rows.append(row)
    a,b,c=rows[4:7]
    roots=[[a[0],a[1],b[1],c[1],c[0],c[15],b[15],a[15]]]
    q=rows[-1]
    v=[q[0],pt(*bridges[0]),pt(*bridges[1]),q[8]]
    for j in range(3):
        i=2*j
        roots.append([v[j],q[i+1],q[i+2],q[i+3],v[j+1],q[13-i],q[14-i],q[15-i]])
    for j,ring in enumerate(roots):
        for p,width,depth in digit(j):
            rim=[]
            for i in range(8):
                a=TAU*i/8
                rim.append(pt(*(p-width*cos(a)-depth*sin(a))))
            join(ring,rim)
            ring=rim
        faces.append(ring[::-1])
    for _ in range(passes):points,faces=smooth(points,faces)
    # The closed cage can still fold back through itself at the thumb base
    # or in a finger web. Check both open and prop-specific rest poses.
    surface=BVHTree.FromPolygons(points,faces)
    for i,j in surface.overlap(surface):
        if i<j and set(faces[i]).isdisjoint(faces[j]):
            raise ValueError(f'Paw self-intersection at faces {i}, {j}')
    return points,faces,surface


def paws(sides=SIDES):
    points,faces,bvh=cage(open_ring,open_digit,[(-6.87,0,32.32),(6.87,.4,31.83)])
    def coat(p):
        x,d,h=p
        c=tint('614036','744935',limit((h-8)/22)*.24)
        return tint(c,'402530',.61*limit((h-33+max(0,-x-16)*1.4)/25))
    # Project each pad onto the actual curved skin. The rims sink into it,
    # even as the bean rolls from the underside to the end of a fingertip.
    def bean(s,name,p,axis,w,h,bulge,lobes=0):
        width=V((axis.z,0,-axis.x)).normalized()
        normal=axis.cross(width).normalized()
        rows=[]
        for t,height in ((1.,-.67),(.96,.07),(.83,.61),(.51,.917),(0.,1.)):
            row=[]
            for i in range(28 if lobes else 14):
                a=TAU*i/(28 if lobes else 14)
                b=t*(1-.136*lobes*sin(3*a)+.07*lobes*cos(2*a))
                height_at_edge=b*sin(a)+lobes*t*.27*max(0.,-sin(a))**12
                start=p+width*(w*b*cos(a))+axis*(h*height_at_edge)
                hit,_,_,_=bvh.ray_cast(start+normal*32,-normal,44)
                assert hit is not None,(name,start)
                row.append(place(s,hit+normal*(height*bulge)))
            rows.append(row)
        def pink(p,u,v):
            return tint('d86e69','ffafa2',.19+.76*sqrt(v)-.068*sin(u*TAU))
        patch(name,pink,rows,wrap=True,flip=s>0)
    for s in sides:
        build('Paw',[place(s,p) for p in points],faces,[coat(p) for p in points],flip=s<0)
        bean(s,'Palm pad',V((-.9,0,19.6)),V((0,0,1)),10.25,8.72,2.55,1)
        for j,(_,mid,tip) in enumerate(JOINTS):
            tip=V(tip)
            axis=(tip-V(mid)).normalized()
            bean(s,'Toe bean',tip-axis*6.96,axis,4.33 if j==0 else 4.,5.07,1.85)
            up=axis.cross(V((axis.z,0,-axis.x)).normalized())
            path=[(*place(s,tip+axis*t+up*d),w,w*.83) for t,d,w in (
                (-4,-3.29,1.72),(-1.84,-2.69,2.05),(.31,-2,1.49),(1.9,-.85,.84),(2.66,.22,.25))]
            sweep('Claw',lambda p,u,v:tint('39232a','533734',v),path,n=10,steps=2)


def grip(side=None):
    """Wrap the same webbed cage around the handle, in prop coordinates.
    The wrist approaches from above the cuff. The thumb opposes the other
    fingers from the far side, leaving a channel for the cord below."""
    lamp=side is None
    if lamp:
        shaft=[(26,31,98,15,15,-.22),(19,22,62,14,14,-.27),
               (12,17,38,12.4,12.6,-.33),(7,15.6,23,12,11.8,-.39)]
    elif side<0:
        shaft=[(-6,34,27,12,12,-.71),(-5,29,22,12,12,-.73),
               (-3,24,18,12.4,12,-.76),(-.4,20,13,12,11,-.74)]
    else:
        shaft=[(8.5,37,15,12,12,-.82),(6.8,30,12,12,12,-.84),
               (5,25,9,12.4,12,-.82),(4,21,7,12,11,-.76)]
    radius=13.18 if lamp else 14.32
    def polar(a,r,z=0):
        a*=TAU/360
        return V((-r*sin(a),r*cos(a),z))
    def ring(i,u,y):
        if i<2:
            x,d,h,w,r,a=shaft[i+2]
            b=sqrt(1-a*a)
            width=V((-b,0,-a))
            depth=V((0,-1,0))
            if not lamp:
                # The controllers tilt toward the viewer. Keep the wrist
                # section perpendicular to the approaching forearm.
                axis=-V(shaft[0][:3]).normalized()
                normal=(width-axis*width.dot(axis)).normalized()
                k=limit((1.4-i)/3.1)
                width=width.lerp(normal,k)
                depth=depth.lerp(normal.cross(axis),k)
            return V((x,d,h))+width*(u*w)+depth*(r*y)
        if i==2:return 3.6-u*9,16.8-y*10.2,6.8+11.5*u
        if i==3:return -3-u*6,15.95-y*9,.3+14.7*u
        a,w,r=[(44,18,8),(78,18.1,7.35),(109,17.8,6.57)][i-4]
        return polar(a-4*u,radius+6-i-r*y,u*w+1.24)
    bridges=[polar(113,radius,-4.4),polar(110,radius,7.05)]
    nails=[]
    def digit(j):
        if j==0:
            if lamp:
                line=[(6.2,15.9,-15.1,6.93),(13.1,10.7,-13.5,7.1),(15.3,3,-8.6,6.72),
                      (16,-1,-6.9,6.1),(15.9,-4,-5.6,5.1),(15.2,-6.6,-5,3),(14.66,-7.4,-4.7,1.3)]
            else:
                line=[(6.3,15.6,-16.3,6.93),(12.1,11.8,-14.1,7.1),(15,6,-12,6.85),
                      (15.8,1,-13,6.4),(15.2,-2.8,-14.8,5.6),(14,-4.9,-16,3.76),(13,-6,-16.3,1.3)]
            path=[V(p[:3]) for p in line]
            width=V((-1,-.2,-1)).normalized()
            for k,p in enumerate(path):
                axis=(path[min(k+1,len(path)-1)]-path[max(0,k-1)]).normalized()
                depth=width.cross(axis).normalized()
                width=axis.cross(depth).normalized()
                r=line[k][3]
                yield p,width*r,depth*r
        else:
            i=j-2
            # The outside finger is shorter and curls in first.
            z=1.12+11.48*i
            for k,(a,r) in enumerate(((131,1.07),(156,1.01),(179,.97),(202,.92),
                                      (217,.68),(222,.21))):
                a+=k*1.48-i*(1+k*1.38)
                p=polar(a,radius-.36*i,z-(1.53+.29*i)*sin(TAU*k/10)+.85*(k-2)-.23*i*k)
                width=V((0,0,1))
                depth=polar(a,-1)
                w=(6.14-.35*max(0,i))*r
                yield p,width*(w*.875),depth*(w*1.06)
                axis=polar(a+90,1)
        nails.append((p,axis,depth))
    points,faces,_=cage(ring,digit,bridges)
    def colour(p):
        x,d,h=p
        return tint('624036','412730',.62*limit((4-d)/20)*limit((x+16)/26))
    build('Gripping paw',points,faces,[colour(p) for p in points],flip=True)
    for p,axis,depth in nails:
        sweep('Claw','39232a',[(*(p+axis*t-depth*d),w) for t,d,w in (
                (-4,2.48,1.7),(-1.65,2.05,1.86),(.34,1.35,1.14),(1.79,.33,.3))],n=8)
