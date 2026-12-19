"""Story poses for the cabinet, built on the same drawing grid as the maquettes.

The two scenes share hair, ears, head, socks and a swept tail. A raised lamp
and paired controllers need different wrist pivots and closed grips.
"""
import math
from math import radians, exp
from mathutils import Matrix
from sculpt import *
from paw import grip, paws
from mojie import TIP, INK, CREAM, GOLD, CARMINE, SHELL, mirrored, ribbed_cuff


def move(items,transform):
    """Apply a drawing-space transform. Keep painted vertices attached."""
    for ob in items:
        for v in ob.data.vertices:
            x,d,h=v.co
            x,d,h=transform(x/S,d/S,844-h/S)
            v.co=(x*S,d*S,(844-h)*S)
        ob.data.update()


def rotation(rx=0,ry=0,rz=0):
    return (Matrix.Rotation(radians(rz),3,'Z') @ Matrix.Rotation(radians(ry),3,'Y') @
            Matrix.Rotation(radians(rx),3,'X'))


def around(pivot,rot,dest=None):
    src=V(pivot)
    target=V(dest if dest else pivot)
    return lambda x,d,h:target+rot@(V((x,d,h))-src)


def expression(plane,decal):
    section(2,'05 A wink')
    decal(1,'Arched brow','945331',[(10,209,.16),(21.5,204.7,1.39),(33.7,203,.55)],1.3)
    decal(1,'Wink',INK,[(10.25,226.42,.14),(17.87,221.61,1.34),(26.83,220,2.17),
                        (35.86,221,2.38),(41.73,220,1.53),(46,216,.09)],2.65,steps=5)
    decal(1,'Red lash','d42943',[(14,222.54,.09),(24,217.21,.96),(36,217.95,1.46),
                        (41,216.86,.94),(44.7,214.33,.09)],2.56,steps=4)
    decal(1,'Lash corner',TIP,[(36,221,1.29),(41.35,223.31,1.21),(45,223,.07)],2.51,steps=4)
    for i in range(4):
        x=20+4*i
        decal(1,'Blush','e6836d',[(x,236.54,.16),(x+1.84,233.81,.6),(x+3,231.04,.16)],.84)
    section(0,'03 Whiskers and whisker pads')
    def mouth(x,t,offset):
        top=243.98+1.07*sin(pi*abs(x/9.9))
        bottom=243.98+10.68*max(0.,1-(x/9.9)**2)**.78
        return plane(x,top+(bottom-top)*t,offset)
    def smile(p,u,v):
        return tint('6f263c','c6535c',limit(v*1.22))
    patch('Smile',smile,[[mouth(-9.9+j*.66,t/9,.92)for j in range(31)]for t in range(10)],finish='Ink')
    patch('Tongue',lambda p,u,v:tint('ffad99','e27a77',v),
          [[mouth(j*.93,.375+.45*(j/8)**2+(.616-.45*(j/8)**2)*t/5,1.26)
             for j in range(-8,9)]for t in range(6)],finish='Ink')
    for sign in SIDES:
        decal(sign,'Smile edge','572839',[(0,243.98,.25),(3,244.83,.48),(6,244.97,.58),(9.96,243.92,.34)],
              1.31,steps=4)
        patch('Little fang',SHELL,[[mouth(sign*x,t,1.61)for x,t in row] for row in
          (((3.73,.02),(5.67,.02),(7.91,.02)),((5.43,.37),(5.91,.49),(6.22,.37)))],finish='Ink',flip=sign<0)


MILK='f7ebe9'
LILAC='c3afc4'
FOAM='453448'
INDIGO='2b2238'
CORAL='ff747d'


def headset():
    section(2,'01 Headset')
    # Wrap the foam pad over the bangs, leaving both eyes clear.
    def edge(x,y,z):
        return (x,y+15*(x/63)**2+max(0.,162-z)*.32,z)
    def frame(name,c,levels,curve=0,n=64):
        rows=[]
        for y,w,h,t in levels:
            row=[]
            for k in range(n):
                a=TAU*k/n
                x=w*math.copysign(abs(sin(a))**.62,sin(a))
                z=t+h*math.copysign(abs(cos(a))**.78,cos(a))+curve*exp(-(x/17)**2)*limit(-cos(a)*4)
                row.append(edge(x,y,z))
            rows.append(row)
        patch(name,c,rows,wrap=True,cap=True,flip=True)
    frame('Soft gasket',lambda p,u,v:tint(INDIGO,'665470',.49+.42*cos(TAU*u*2)),
          [(-43,48,16,163),(-55,59,25,163),(-68,64,27,163),(-75,62,26,163)],-8)
    frame('Warm shell',lambda p,u,v:tint(LILAC,MILK,limit(v+.43*cos(TAU*u))),
          [(-66,59,23,159),(-72,64,26,159),(-79,64,26,159),(-92,62,25,159),
           (-98,61,24,159),(-102.8,55,21.3,159),(-103.7,51,16.5,159),(-104,2,1,159)],-3.05)
    frame('Joint',LILAC,[(-99.89,59.13,23.62,159),(-101.06,58.61,23.14,159)],-3.12)
    for i in (-1,0,1):
        x=i*29.6
        intro=len(objects[2])
        panel('Inset lens frame',LILAC,(0,0,0),(11.13,4.8,21.9),4.9)
        panel('Tracking lens',INDIGO,(0,-1.3,0),(8.5,4,19.2),3.7)
        for j in (-1,1):
            oval('Camera','504660',(0,-3.17,4.65*j),(2.86,.9,2.92),n=12,m=6,finish='Enamel')
            oval('Pupil','1c1929',(0,-3.91,4.65*j),(1.97,.53,1.99),n=11,m=5)
            oval('Glass reflection','e4cbd4',(-.89,-4.23,4.65*j-.91),(.66,.41,.64),8,5,finish='Light')
        move(objects[2][intro:],around((0,0,0),rotation(rx=6,rz=i*12),edge(x,-103.5,160)))
    for s in SIDES:
        band=mirrored(s,[(55,-66,160,11,4),(63,-55,165,12,5),(69,-37,175,12,5),
                          (67,0,186,12,5),(59,29,188,10,3)])
        sweep('Elastic',lambda p,u,v:tint('8a6b99','c6a6d1',.51+.4*cos(2*TAU*u)),
              band,n=16,steps=5,front=(1,0,0))
        sweep('Clip',MILK,mirrored(s,[(56,-66,161,12,5),(65,-51,167,13,6),
                (68,-39,174,12,6)]),n=16,steps=4,front=(1,0,0))
        oval('Headphone',LILAC,(68*s,-44,173),(4.82,8.2,9.37),n=16,m=9)
        oval('Adjustment knob',MILK,(70*s,-44,173),(4.18,5.9,6.83),n=14,m=7)
    oval('LED','97fffd',(13.6,-104,159),(1.03,.66,.89),n=9,m=6,finish='Light')


def controller(side):
    loft('Handle',lambda p,u,v:tint(LILAC,MILK,.64+.28*cos(TAU*u)),
        [(-29,13,12,0,2),(-24,10,10,0,0),(-11,8.81,9,0,0),(11,8.5,8.8),
         (29,7.55,7,0,-2),(34,6.8,6.1,0,-3),(36,3,3,0,-3)],n=20,steps=3)
    line_ring('Charging port',LILAC,31,7.6,7,.47,0,-2)
    mark=len(objects[2])
    loft('Tracking ring',lambda p,u,v:tint('b59fb5','fff5f3',limit(.65+.48*cos(TAU*u)-.3*v)),
        [(-6,25.35,23),(-5,26.2,24.14),(-2,26.46,24.39),(3,26.25,24.1),(5.6,26,24),
         (6,24,22),(5,22.5,20.5),(-4,22.7,20.69),(-6,23.57,21.76),(-6,25.35,23)],n=38,cap=False)
    sweep('Bridge',MILK,[(0,-23,0,9,5),(0,-15,3,13,5),(0,-5,6,11,5)],n=12,front=(0,0,1))
    loft('Controller',LILAC,[(-3,15,14,0,2),(2,16,15,0,1),(7,14,12),(10,10,10)],n=24)
    loft('Touchpad',FOAM,[(-4,13.8,12.6,0,2),(-2.55,14.8,13.52,0,2)],n=24)
    loft('Joystick',INDIGO,[(-10,5,5,-4,-3),(-8,5.3,5.3,-4,-3),
                             (-7,2,2,-4,-3),(-2,2,2,-4,-3)],n=17)
    for i in (-1,1):
        oval('Button',CORAL if i==-1 else MILK,(6+1.5*i,i*4,-4),(2.56,2.48,1.31),n=10,m=6)
    move(objects[2][mark:],around((0,0,0),rotation(-19 if side<0 else -12,0,0),(0,-1,-29)))
    oval('Lanyard ring',LILAC,(0,-3,36),(4.31,3.65,3.12),n=12,m=7)



def jacket_arm(s,fabric):
    section(2,'06 Arcade controllers')
    if s<0:
        arm=[(-55,0,314,22),(-81,-4,326,28),(-110,-14,348,31.8),(-125,-30,350,32),
             (-137,-46,341,35),(-140,-55,331,35),(-140,-59,324,32),(-141,-65,316,35.8),
             (-142,-73,305,31.46),(-142,-78,299,24)]
        target=(-148,-102,263)
        angles=(17,12,-11)
    else:
        arm=[(57,3,314,23),(83,4,333,28),(104,2,359,30),(112,-16,375,33),
             (113,-28,378,34),(114,-38,374,34),(115,-43,369,30),(116,-51,367,34),
             (116,-59,363,32),(116,-66,357,24)]
        target=(119,-100,335)
        angles=(14,-8,-15)
    def pleat(p,a,v):
        # Ease the fabric into the elbow. Carry the folds around it on the
        # bias instead of pinching the whole sleeve at one cross-section.
        crease=v+.057*sin(2*a)+.016*sin(5*a+5*v)
        depth=2.4*exp(-((crease-.34)/.036)**2)+2.7*exp(-((crease-.69)/.041)**2)
        ridge=1.34*cos(6*a+8*v)+.58*sin(10*a)
        q=sin(v*pi)*(ridge-depth)
        return p+V((s*q,-cos(a)*q,.57*q))
    def shade(p,u,v):
        fold=exp(-((v-.69+.06*sin(2*TAU*u))/.052)**2)
        return tint(fabric(p,u,v),'b25635',.19*fold+.063*max(0,sin(u*TAU*6+v*7)))
    sweep('Gathered sleeve',shade,arm,n=32,steps=6,warp=pleat)
    start=V(arm[-1][:3])
    axis=(V(target)-start).normalized()
    ribbed_cuff(start+axis*12.4,axis)
    mark=len(objects[2])
    controller(s)
    grip(s)
    matrix=rotation(*angles)
    if s>0:
        matrix=matrix @ Matrix.Diagonal(V((-1,1,1)))
    move(objects[2][mark:],around((0,0,0),matrix,target))
    if s>0:
        for ob in objects[2][mark:]:
            ob.data.flip_normals()
    # A loose loop fixed to the base of the controller. It drops under
    # gravity in world space, without cutting back through the grip.
    p=V(target)+matrix@V((0,-3,35.9))
    oval('Clasp',LILAC,p,(2.86,2.42,3.45),n=10,m=7,finish='Enamel')
    offsets=[(0,0,0),(9,-9,13),(13,-16,32),(6,-19,41),(-2,-17,26),(-2,-9,13),(0,0,0)]
    stroke('Wrist loop','ecd9de',[p+V((s*x,d,z))for x,d,z in offsets],1.27,n=8,steps=5)
    section(2,'03 Bomber jacket')

def head_angle():
    return around((0,0,253),rotation(1,-7.5,-9))


def finish():
    ornament()
    stance()
    # Angle the face from the nape. The hair and everything on the brow turn
    # together, including the tiny painted reflections in the eyes.
    rot=head_angle()
    for (i,label),layer in sections.items():
        if (i==0 and int(label[:2])<=6) or (i==1 and label in ('02 Eye paint and lashes','08 Blossom pin')) or (
                 i==2 and label in ('05 A wink','01 Headset')):
            move(layer.objects,rot)



def flower(x,d,h,size,palette):
    for j in range(5):
        a=j*TAU/5
        mark=len(objects[1])
        oval('Petal',palette,(0,0,-size*.55),(size*.35,.52,size*.57),n=8,m=5,finish='Light')
        move(objects[1][mark:],around((0,0,0),rotation(0,a*180/pi),(x,d,h)))
    oval('Pollen','ffcd59',(x,d-.52,h),(.24*size,.56,.24*size),n=8,m=5,finish='Light')


def lantern():
    section(1,'07 After sundown')
    # Two braided cords hang from the knot between her fingers. The lamp is
    # a rounded paw silhouette with a low bezel on each side.
    mark=len(objects[1])
    def shell(name,c,rings,contour,centre,finish='Enamel'):
        ox,oz=centre
        rows=[[(ox+x*r,d,oz+z*r)for x,z in contour]for r,d in rings]
        patch(name,c,rows,wrap=True,cap=False,finish=finish)
    def border(name,c,outline,center=(0,0),size=1,thick=1.45,d=-6):
        x,z=center
        stroke(name,c,[(x+u*size,d,z+t*size)for u,t in outline+[outline[0]]],thick,
               n=7,steps=1,cap=False)
    def silhouette(points):
        return cat(points[-1:]+points+points[:2],4)[4:-5]
    # Seen from the front the contour goes clockwise from the notch at the top.
    outline=silhouette([(0,-36),(12,-43),(24,-37),(29,-21),(41,-22),
            (49,-11),(47,3),(34,16),(33,31),(19,41),(0,39),(-19,41),(-33,31),(-34,16),
            (-47,3),(-49,-11),(-41,-22),(-29,-21),(-24,-37),(-12,-43)])
    shell('Foil backing',lambda p,u,v:tint('92344a','ffaf80',limit(.6+.48*cos(TAU*u*5))),
          [(.01,6),(.96,6.4),(1,5),(1.02,1),(1.01,-4),(.964,-6),(.01,-6)],outline,(0,0))
    border('Outer gold wire','ffbb59',outline,thick=1.73,d=4)
    border('Rim light','ffedca',outline,thick=1.48,d=-5.9)
    for j in SIDES:
        stroke('Loop',GOLD,[(j*12,0,-42),(j*8,-1,-48),(j*14,-2,-50),(j*16,0,-43)],1.92,finish='Enamel')
    def pigment(p,u,v):
        return ramp([(0,'ffc99f'),(.28,'fa7a90'),(.68,'dc2958'),(1,'c9325f')],v)
    shell('Rose glass',pigment,[(r,-8.16+1.41*r*r)for r in (.02,.36,.64,.87,.95)],outline,(0,0),'Light')
    back=[(r,7.46-.87*r*r)for r in (.947,.7,.34,.02)]
    shell('Engraved back','eb5770',back,outline,(0,0))
    border('Back edge','ffeaa4',outline,thick=1.21,d=6.75)
    palm=silhouette([(0,-6),(10,-1),(17,8),(25,16),(24,27),(16,32),(0,30),
                     (-16,32),(-24,27),(-25,16),(-17,8),(-10,-1)])
    def jewel(o,x,z):
        shell('Carved pad',lambda p,u,v:ramp([(0,'ffba90'),(.33,'ff959b'),(.68,'fe4b7b'),
              (.92,'ff84a3'),(1,'ffeece')],v),
              [(.005,-12),(.52,-11.52),(.84,-10.55),(.95,-9.3),(1,-8)],o,(x,z),'Light')
        border('Inset','ffe7a8',o,(x,z),thick=1.2,d=-8.54)
        border('Emboss','ffbc8f',o,(x,z),thick=1.,d=7.03)
    jewel(palm,0,0)
    for j in SIDES:
        for x,h,w,l in ((12,-21,10.1,14.79),(34,-6,9.4,12.39)):
            q=(-.16 if x==12 else .43)*j
            o=[]
            for i in range(24):
                a=i*TAU/24
                dx=w*sin(a)
                dz=-l*cos(a)
                o.append((dx*cos(q)-dz*sin(q),dz*cos(q)+dx*sin(q)))
            jewel(o,j*x,h)
            oval('Pin light','fff8e0',(j*x-3.23,-12.13,h-l*.32),(1.95,.44,2.48),8,5,finish='Light')
    # Wangcai's stray tuft, tucked under the blossom on the front and
    # holding down the lead on the reverse.
    stroke('Keepsake','ffdea5',[(-15,-11,13),(-22,-10,10),(-26,-9,4),(-24,-9,12),(-19,-9,15)],1.04,
          n=6,steps=3,finish='Light')
    stroke('Lead','bc5347',[(12,7,-42),(3,7,-21),(-13,7,7),(-21,7,16),(-24,7,20)],1.07)
    stroke('Pin','ffd488',[(-11,8,16),(-18,8,10),(-23,8,1),(-21,8,12),(-17,8,14)],1.32,finish='Light')
    flower(-10,-12,15,6.18,'ffe7d0')
    flower(10,-12,21,4.4,'ffc6b7')
    flower(0,7.6,12,9,'ffd1c2')
    for x,h,r in ((3,10,1.07),(-4,23,1.58),(8,4,1.34),(17,15,.91),(-31,9,.91)):
        oval('Spark','ffefd2',(x,-12.23,h),(r,.37,r),n=8,m=5,finish='Light')
    pivot=(-162,-102,345)
    move(objects[1][mark:],around((0,0,0),rotation(0,0,-9),pivot))
    for side in SIDES:
        pts=[(-164,-85,198),(-164+3.3*side,-94.83,215),(-164+6.4*side,-99,248),
             (-162+12*side,-102-2*side,298)]
        stroke('Silk cord','b02543',pts,1.78,n=9,steps=5)
        stroke('Twist','ff9a61',[(x+.6,d-1.27,h)for x,d,h in pts],.51,n=6,steps=5)
        oval('Bead',GOLD,pts[-1],(3.4,3.2,4.41),n=12,m=7,finish='Enamel')

def festival_arm(s):
    section(1,'02 Bell sleeves')
    if s<0:
        path=[(-51,2,315,17,20),(-75,-3,314,26,28),(-109,-16,302,30,29),
              (-127,-23,284,30,31),(-144,-34,260,33,36),(-151,-43,248,38,39)]
    else:
        path=[(52,2,305,17,21),(68,1,314,26,29),(89,0,337,28,30),
              (108,-4,375,31,33),(119,-7,403,35,36),(122,-13,421,40,39)]
    # Build the lining and brocade bands from the same rings. The underside
    # of the raised sleeve hangs vertically even when the arm is bent.
    def drape(p,a,v):
        drop=limit((v-.36)/.64)**1.8
        gather=cos(7*a+v)*drop
        return p+V((s*(6+2*gather)*drop,-2.18*cos(a*3)*drop,
                   drop*((35 if s<0 else 9)*(.5+.5*cos(a-.7))**2+1.4*gather)))
    def silk(p,u,v):
        c=tint('9e452a','c77341',.43+.31*cos(TAU*u)+.18*sin(TAU*u*7+v))
        return tint(c,'823829',.12*max(0.,cos(5*u*TAU+v*4)))
    sleeve=sweep('Draped silk',silk,path,n=32,steps=8,warp=drape,cap=False)
    def ring(t,offset=0):
        pts=[]
        for j in range(32):
            v=sleeve.data.vertices[t*32+j]
            x,y,z=v.co+v.normal*(offset*S)
            pts.append((x/S,y/S,844-z/S))
        return pts
    patch('Lining',lambda p,u,v:tint('773444','b56145',.76*v**2),[ring(i,-2.36)for i in range(19,41)],wrap=True,flip=True)
    patch('Ivory binding',CREAM,[ring(40,.5),ring(40,-2.36)],wrap=True)
    for i,k,c in ((14,16,'963825'),(19,20,'a74529'),(29,30,'93402b'),(30,36,'f0a441'),
                  (36,37,'a2472d'),(38,39,'ffba4c')):
        patch('Brocade',c,[ring(t,.73) for t in range(i,k+1)],wrap=True)
    bands=ring(40)
    for j in range(24):
        a=j*32/24
        p=V(bands[int(a)]).lerp(V(bands[(int(a)+1)%32]),a%1)
        oval('Cuff pearl',CREAM,p,(4.31,3.91,4.13),n=8,m=5)
    if s<0:
        mark=len(objects[1])
        grip()
        loft('Grip',CARMINE,[(-19,6,7),(-15,10,8),(1,8,7),(16,7,6),(19,4,3)],n=16)
        oval('Spindle',GOLD,(0,0,-18),(7.1,6.73,5.48),n=13,m=7,finish='Enamel')
        move(objects[1][mark:],around((0,0,0),rotation(-4,6,17),(-164,-81,194)))
        lantern()
    else:
        mark=len(objects[1])
        paws([1])
        move(objects[1][mark:],around((158,-4,432),rotation(14,-8,18),(135,-27,434)))

def ease(t):
    t=limit(t)
    return t*t*(3-2*t)


def tail(warp):
    def colour(p,u,v):
        t=TAU*u
        edge=.632+.052*sin(t*11)+.018*cos(t*8+.32)+.015*sin(t*19)
        c=ramp([(0,'895637'),(.48,'edbf7e'),(.68,'d8a066')],v)
        c=tint(c,tint('784631','402526',limit((v-.68)/.32)),limit(94*(v-edge)+.51))
        return tint(c,'573024',.14*max(0.,cos(t*11+v*8))**6)
    path=[(0,30,411,12),(0,87,432,20),(14,141,468,29),(54,179,516,40),
          (118,191,559,52),(176,167,565,51),(208,129,542,31),
          (216,102,508,13),(210,87,478,.35)]
    def flyaway(p,a,v):
        r=warp(p,a,v)
        return r+V((.53*cos(16*a),.87*sin(11*a),.59*sin(18*a)))*sin(pi*v)
    sweep('Curled brush',colour,path,n=74,steps=9,front=(0,0,-1),warp=flyaway)
    # A few soft split tips break the silhouette on the outside of the curl.
    def end_colour(p,u,v):
        return tint('794531','402526',limit(.19+v*.65+cos(TAU*u)*.15))
    for stream in (
        [(156,173,578,18,19),(194,169,577,24,18),(217,157,564,17,11),
          (232,142,541,9,6),(237,133,518,.27,.21)],
        [(198,148,542,14,11),(213,128,519,15,9),(217,107,500,8,6),
          (213,90,480,.23,.19)],
        [(156,168,588,18,16),(193,157,596,17,12),(218,144,587,12,8),
          (234,124,565,.32,.26)]):
        sweep('Brush tip',end_colour,stream,n=15,steps=4,front=(0,1,0))


def lean():
    return around((0,0,443),rotation(-1.6,-4.34,3.4),(-13,0,443))


def footwork(side):
    # The left foot carries the weight. Pivot the upper body at the hips, then
    # place the free foot slightly forward, bending its knee to meet it.
    turn=lean()
    def point(x,d,h):
        k=ease((h-469)/294)
        angle=radians((16 if side>0 else -9)*k)
        dx=x-side*40
        x=side*40+dx*cos(angle)-d*sin(angle)
        d=dx*sin(angle)+d*cos(angle)
        x+=k*(34 if side>0 else -15)
        d+=k*(-51 if side>0 else 11)
        if side>0:
            d-=19*sin(k*pi)
            x-=9*sin(k*pi)
        return V(turn(x,d,h)).lerp(V((x,d,h)),ease((h-456)/328))
    return point


def stance():
    turn=lean()
    legs={s:footwork(s) for s in SIDES}
    for (g,name),layer in sections.items():
        for ob in layer.objects:
            lower=(g==0 and name.startswith('09')) or name in ('06 Leg trim','06 Trouser legs')
            # The scallops on the inner side of the band cross x=0. They
            # must move with the band, including when the legs move apart.
            if name=='06 Ribbon':
                move([ob],legs[1])
            elif lower:
                side=1 if sum(v.co.x for v in ob.data.vertices)>0 else -1
                move([ob],legs[side])
            elif g==1 and name=='07 After sundown':
                # Hang the sign vertically by its knot.
                delta=turn(-164,-85,198)-V((-164,-85,198))
                move([ob],lambda x,d,t:(x+delta.x,d+delta.y,t+delta.z))
            else:
                move([ob],turn)

def ornament():
    section(1,'08 Blossom pin')
    mount=len(objects[1])
    # Sakura comb. Each petal is folded gently along the centre line.
    for x,d,z,r,base,top in ((0,0,0,16.5,'ce3351','ffbaa6'),
         (-12,-2,-12,9.4,'f0757f','ffebcd'),(12,-1,6,9.61,'b8234c','ff8781')):
        for j in range(5):
            a=j*TAU/5+r*.7
            def petal(u,v):
                dx=u*sqrt(max(0,1-(v*2-1)**2))*.316
                dz=v-.17*exp(-((u/.27)**2))*v**3
                return (x+r*(cos(a)*dx+sin(a)*dz),d-r*(.102+v**2*.245-.09*abs(u)),
                        z+r*(sin(a)*dx-cos(a)*dz))
            def silk(p,u,v):
                return tint(tint(base,top,v),'ffe8d5',.39*abs(2*u-1)**4)
            patch('Sakura',silk,[[petal(i/5,k/9)for i in range(-5,6)]for k in range(10)])
        oval('Gilt centre',GOLD,(x,d-r*.175,z),(.21*r,.18*r,.21*r),n=13,m=7,finish='Enamel')
        for k in range(5):
            a=k*TAU/5+.43
            oval('Stamen','ffecaa',(x+.24*r*cos(a),d-r*.26,z+.24*r*sin(a)),(1.02,1.15,1.05),7,4)
    for j in (0,1):
        d=-1.4
        for k in range(7+j*3):
            oval('Drop',GOLD if k%3==2 else CREAM,(12+j*7,d+2-.41*k,15+3.58*k),
                 (1.75,1.81,1.92),n=8,m=5)
        oval('Garnet','c12746',(12+j*7,d-1.7,19+3.58*k),(3.17,3.4,6.16),n=10,m=8,finish='Enamel')
    stroke('Pin','c68835',[(0,2,0),(15,4,12),(25,3,17)],1.21)
    move(objects[1][mount:],around((0,0,0),rotation(0,0,27),(53,-45.4,158)))
