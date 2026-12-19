"""Mojie, sculpted in the drawing grid of both three-view sheets."""
from math import exp
import lower
from paw import paws
from sculpt import *

# Honey-coloured coat, dark paws, porcelain muzzle, brass bell.
FUR='e2bd89'
LIGHT='f4d7aa'
SHADE='b36b42'
TIP='301e2a'
SHELL='fff1e2'
INK='372031'
CARMINE='d92542'
GOLD='e9912e'
ROSE='ff8d8c'


def mirrored(s,points):
    return [(s*x,*tail) for x,*tail in points]


def face(scene=None):
    section(0,'01 Face and muzzle')
    # A single surface from the forehead to the chin. Place every facial
    # marking on the same interpolated profile, including the tiny smile.
    profile=cat([(135,9,18,6),(143,30,35,4),(161,50,52,4),
        (181,56,55,2),(201,56.6,54,1),(213,55.9,52,0),
        (225,54.8,50.2,0),(232,53.9,49.6,0),(238,51.4,48.6,0),
        (244,46.6,46.7,0),(250,37,42,0),(256,22,36,1),
        (259.6,10,28,3),(260,2,20,5)],5)
    def taper(x,h):
        # Extend the bridge, rounding off just below the little nose.
        fall=ramp_scalar([(215,0),(225,.7),(230,3.28),(235,7.46),(237,8.63),
                          (240,7.9),(245,5.37),(251,2.83),(257,.69),(260,0)],h)
        w=ramp_scalar([(210,10),(231,12),(237,16.1),(244,26),(259,16)],h)
        return fall*exp(-(x/w)**2)
    def surface(p,a):
        x,d,z=p
        return x,d-taper(x,z)*limit(-d/29),z
    def plane(x,z,offset):
        _,w,d,y=[ramp_scalar([(r[0],r[i]) for r in profile],z) for i in range(4)]
        return x,y-d*sqrt(max(.003,1-(x/w)**2))-taper(x,z)-offset,z
    def paint(p,u,v):
        x,y,h=p
        base=ramp([(144,'aa6a41'),(199,'eab474'),(216,'f3c18b'),(237,'ffdba8'),(256,'e5a372')],h)
        blush=exp(-((abs(x)-33)/16)**2-((h-236.7)/6.77)**2)
        base=tint(base,'ee6a6d',.63*blush)
        light=ramp([(232,'fff7ed'),(244,'ffefe9'),(259,'f7dfdd')],h)
        edge=230.93+abs(x)*.33+.25*sin(x*.53)
        return tint(base,light,limit((h-edge)*.85+.43)*limit((20-y)/22))
    loft('Cheeks and muzzle',paint,[(h,w,d,0,y)for h,w,d,y in profile],n=92,warp=surface)
    def decal(s,label,col,lines,off=1.1,r=.63,steps=2):
        coords=[(*plane(s*x,z,off),w[0] if w else r) for x,z,*w in lines]
        stroke(label,col,coords,steps=steps,finish='Ink',front=(0,0,1))
    for s in SIDES:
        # The controller pose winks. Only the far eye differs between the two.
        section(1 if scene and s==1 else 0,'02 Eye paint and lashes')
        def ink(x,z,dep):
            return plane(s*x,z,dep)
        decal(s,'Eyebrow',SHADE,[(11,209,.28),(21,203,1.57),(29,201,1.59),(39,203,.13)],1.35)
        def top(q):
            # Lift the outer corner, flatten the centre under the fringe.
            return 222.84-12*q-3.04*sin(pi*q)
        def lower(q):
            return 222.84+11.7*max(sin(pi*q),0)**.59-12*q**5.2
        # Pointed eyelid, printed over the rounded cheek.
        rows=[]
        for k in range(9):
            row=[]
            for j in range(21):
                u=j/20
                x=10.6+31.4*u
                row.append(ink(x,top(u)+(lower(u)-top(u))*k/8,1.32))
            rows.append(row)
        patch('Porcelain sclera',lambda p,u,v:ramp([(0,'958090'),(.38,'e9dbe2'),(1,'fff3ec')],v),
            rows,flip=s<0,finish='Ink')
        cx,cy=23.37,223.51
        def iris(q,k):
            x=cx+9.62*k*sin(q)
            w=(x-10.6)/31.4
            h=cy-12.48*k*cos(q)
            return x,min(lower(w)-.12,max(top(w)+.25,h))
        # Several thin painted bands give the amber iris its dark rim and
        # translucent gradient. Highlights sit on the cornea, not the fringe.
        rows=[]
        for k in (0,.11,.28,.55,.68,.76,.87,.94,.98,1):
            rows.append([ink(x,h,1.97+.18*(1-k)) for x,h in [iris(j*TAU/36,k) for j in range(36)]])
        def resin(p,u,v):
            c=ramp([(211,'392439'),(216,'5e3038'),(220,'923c45'),(225,'d46866'),
                    (231,'fc9b83'),(234,'ffe59f')],p[2])
            return tint(c,'502536',limit((v-.765)*4.6)*limit((234.4-p[2])*.13))
        patch('Rose quartz',resin,rows,wrap=True,finish='Ink',flip=s>0)
        def oval_print(label,c,x,z,w,h,off,n=16):
            rows=[[ink(x+sin(a)*w*k,z-cos(a)*h*k,off)
                   for a in (TAU*i/n for i in range(n))] for k in (0,.65,1)]
            patch(label,c,rows,wrap=True,finish='Ink',flip=s>0)
        oval_print('Pupil',lambda p,u,v:ramp([(218,'572337'),(228,'af494c'),(231,'d56656')],p[2]),
                   23.48,224.06,3.24,6.59,2.58)
        oval_print('Tea reflection','faad7c',23.68,230.68,1.13,1.15,2.91,9)
        oval_print('Window reflection','fffad8',18.49,222.27,2.12,2.37,3.07)
        oval_print('Window fleck','fffbc6',28.59,230.91,1.24,1.42,3.01,10)
        oval_print('Window light','ffeeb4',30.24,227.04,.67,.78,2.94,9)
        for j,(x,z) in enumerate([(17,228.76),(18,230.64),(20,231.67),(22,232.33)]):
            oval_print('Honey sparks','ffec9c',x,z,.43,.77,2.8,7)
        decal(s,'Liner',INK,[(10.46,222.71,.11),(16.51,218.39,1.36),(24,214.79,2.24),
              (34,211.84,2.54),(41.46,210.85,2.27),(46.3,206.7,.12)],3.06)
        decal(s,'Vermilion liner','ca2136',[(12.13,220.29,.11),(18,215.26,.95),(24,212.25,1.22),
              (33,209.12,1.17),(40.34,208.18,.82),(45,206.77,.12)],3.1)
        decal(s,'Outer lash',INK,[(40,210.4,1.79),(42.88,214.6,1.37),(46.31,213,.11)],2.54)
        decal(s,'Eye corner',CARMINE,[(42,211.75,1.21),(40.9,218.08,1.47),(36.46,227.2,1.12),
              (31.74,232.6,.15)],2.21)
        decal(s,'Soft lower lash','93434b',[(24,234.36,.13),(30,233.49,.56),(34.77,230.11,.11)],1.67)
        for x in (29,32.5,36):
            decal(s,'Blush','e88573',[(x-1,238.7,.19),(x+.55,236.25,.47),(x+1.4,235,.15)],1.2)
    if scene:
        scene.expression(plane,decal)
    section(0,'03 Whiskers and whisker pads')
    loft('Nose',lambda p,u,v:tint('683b37','362436',v),[
        (235.4,2.49,1.78,0,-56.49),(235.9,3.95,2.13,0,-57.35),
        (236.8,3.74,2.33,0,-57.79),(239.14,.41,1.66,0,-56.15)
    ],n=17,steps=3,finish='Enamel')
    oval('Nose glint','fbd8b6',(-1.25,-59.47,236.39),(.93,.22,.43),n=9,m=6,finish='Ink')
    for s in SIDES:
        if not scene:
            decal(s,'Smile','63373d',[(0,246.3,.32),(1.78,247.5,.46),
                (3.97,247.72,.48),(6.14,246.46,.18)],.5,steps=4)
        for x,h,r in ((31.5,238.6,.55),(35.93,237.51,.74),(34.1,240.97,.44)):
            oval('Freckle','94543e',plane(s*x,h,.49),(r,r,r*.91),n=7,m=5,finish='Ink')
        for i in range(2):
            decal(s,'Whisker','ad684b',[(38+i,239.7+1.72*i,.24),(42,239+2.11*i,.32),
                (47,238.5+2.17*i,.05)],.62)
        for i in range(2):
            stroke('Cheek tuft',FUR,mirrored(s,[(41,0,222+i*9,9,14),(48,-6,232+i*8,6,10),
                (60-i*2,-5,234+i*5,.21,.32)]),n=8)


    return plane,paint,top,lower


def ramp_scalar(stops,t):
    for (a,x),(b,y) in zip(stops,stops[1:]):
        if t<=b:return x+(y-x)*limit((t-a)/(b-a))
    return stops[-1][1]


def ears():
    section(0,'04 Tall ears')
    for s in SIDES:
        # The front edge is almost vertical in profile. Scoop the inside out
        # and roll both cushions towards the viewer on the same continuous mesh.
        profile=[(68.2,.77,1,69.76,-11.1),(73,6.33,4.5,64.2,-8),
            (84,14.4,8.41,56.3,-4.63),(100,22.3,14,47.72,.55),
            (118,28.4,19,40.57,6.44),(136,30.7,23.7,37.1,10.3),
            (152,29.57,24,36.3,11),(166,23,18,38,11),(175,14,9,41,7)]
        def turn(p,q):
            x,d,z=p
            a=(q+pi)%TAU-pi
            height=limit((z-70)/31)*limit((174-z)/23)
            fold=3.9*exp(-((a-.235)/.68)**2)-1.9*exp(-((a+.54)/.24)**2)
            lip=3.31*exp(-((a-1.14)/.36)**2)
            return s*x,d-(x-50)*.245+(fold-lip)*height,z
        def paint(p,u,v):
            x,d,t=p
            a=(u*TAU+pi)%TAU-pi
            end=limit((102-t+(abs(x)-60)*.57)/14)
            gold=ramp([(80,'be8962'),(114,'eaca98'),(135,'f9d49a'),(167,'c69068')],t)
            gold=tint(gold,'a4653d',.31*max(sin(a),0)**2)
            fur=tint(gold,'583834',end)
            blush=ramp([(71,'e4b499'),(101,'f0b4a6'),(135,'f6c2ac'),(161,'f5ded1')],t)
            blush=tint(blush,'b36d61',.47*limit((.05-a)*2.7))
            inside=limit((1.14-a)*13)*limit((a+.57)*14)*limit((t-69)*.5)
            return tint(fur,blush,inside)
        loft('Fox ear · auricle',paint,profile,n=50,steps=4,warp=turn,flip=s<0)
        # Separate, fine overlapping tufts; the tips lean down at the base.
        for i,(x,t,span,drop,r) in enumerate(((38,117,14,-9,4.1),(36,125,23,-11,4.8),
                 (35,133,26,-8.3,6.4),(32.2,139,29,1.4,7.14),(29,145,27,10.51,7.8))):
            d=-12-i*.43
            def soft(p,u,v):
                base=tint('d6a58d','fff3df',limit(v*2.2))
                return tint(base,'ddb39d',.34*limit(-cos(TAU*u)+.23))
            sweep('Ear down',soft,mirrored(s,[
                (x-5,d+5,t+5,r*.34,1.32),(x+1,d+.65,t,r,3.2),
                (x+.45*span,d-1.88,t+drop*.61-3.1,r*.86,2.53),
                (x+.77*span,d-.58,t+drop*.84-2.48,r*.44,1.68),
                (x+span,d+1.67,t+drop,.16,.097)
            ]),n=10,steps=3)


def hair():
    def shade(p,u=0,v=0):
        x,d,z=p
        back=limit((d+10)/74)
        c=ramp([(115,'c0935f'),(134,'ab8456'),(160,'c29a6b'),(172,'d3ad7f'),
          (191,'b38859'),(206,'936439'),(222,'704529'),(235,'815532'),
          (242,'ad7646'),(293,'8e552e')],z)
        rear=ramp([(120,'bd8e5d'),(168,'d1ab76'),(209,'c29862'),(240,'bb8a51'),
            (269,'965d35'),(289,'975e35'),(316,'cc975a'),(341,'a46938'),
            (366,'834b28'),(393,'5b3925')],z)
        return tint(c,rear,back)
    def lock(name,path,glow=True,count=11,axis=(0,-1,0),steps=3):
        def fill(p,u,v):
            c=shade(p,u,v)
            # Brush a soft crown of highlights and a warm shadow into each lock.
            ring=exp(-((p[2]-169+7*sin(p[0]*.09))/10)**2)
            if glow:
                c=tint(c,'ffe698',ring*.46)
            c=tint(c,'5e2924',limit(v-.64)*.77+.15*abs(sin(u*TAU))**6)
            return c
        sweep(name,fill,path,count,steps,front=axis)
    section(0,'05 Hair · long layers')
    # Two continuous mantles. Angular ridges and points form combed locks
    # without intersecting a bouquet of individual tubes at the crown.
    def mantle(label,profile,ends,root,split,count,rows,base=False):
        shape=cat(profile,6)
        def cut(b):
            return ramp_scalar(ends,b)
        def point(a,v,inside=False):
            b=abs(pi-a)
            z=root+(split-root)*v*2 if v<=.5 else split+(cut(b)-split)*(v-.5)*2
            _,rx,ry,dy=[ramp_scalar([(r[0],r[i]) for r in shape],z) for i in range(4)]
            edge=limit((v-.5)*2)
            splitAt=(.42,.92,1.41,1.88) if not base else (.375,.76,1.29,1.94)
            seam=min(abs(b-t) for t in splitAt)
            groove=exp(-((seam/.036)**2))
            ridge=(1.84*sin(8.3*b+.19)**2+1.16*cos(6.3*b)-1.9*groove)*limit(v*3)
            extra=0
            if not base:
                # Separated temple wings grow out of the main silhouette.
                extra=9*exp(-((b-1.90)/.24)**2)+9*exp(-((b-1.41)/.21)**2)
            else:
                extra=27*exp(-((b-1.75)/.36)**2)+13*exp(-((b-1.23)/.27)**2)
            rim=.57*edge**3+(5.77 if inside else 0)
            r=ridge+extra*edge**3.1-rim
            x=(rx+r)*sin(a)
            y=dy-(ry+r)*cos(a)
            if not base:y+=6*edge*edge*max(0,cos(b))**5
            return (x,y,z-(1.06 if inside else 0))
        def brush(p,u,v):
            x,d,h=p
            b=abs(u*TAU-pi)
            stop=limit((v-.86)*8)
            shade0=shade(p)
            if not base and d>-16:
                shade0=ramp([(130,'ac7f53'),(152,'c49a65'),(180,'cfa56c'),(216,'c29764'),
                    (247,'b27d50'),(270,'9d6842'),(300,'895734')],h)
                glow=limit(.86-abs(h-163)/21)*max(0,cos(56.4*b))**8
                shade0=tint(shade0,'ffe2ae',glow*.19)
            return tint(shade0,'663b29',.22*stop+.06*max(0.,cos(b*15-.25))**8)
        surface=[[point(j*TAU/count,v/rows) for j in range(count)] for v in range(rows+1)]
        surface.append([point(j*TAU/count,1,True) for j in range(count)])
        patch(label,brush,surface,wrap=True)
        # The underside folds back under the next layer, dark at the tips.
        inner=[]
        for k in range(7):
            row=[]
            for x,y,z in surface[-1]:
                w=1-(k/6)**1.86
                # Fold each strand back towards the neck in depth. The base
                # and point converge; the underside stays smoothly rounded.
                low=limit((z-318)/74)
                fy=(1-k/6)*y+(k/6)*profile[-1][-1]*.44
                row.append((x*w,fy,z-(k/6)**1.38*(20+48*low)))
            inner.append(row)
        patch(label+' tips','824b29',inner,wrap=True)
    mantle('Honey crown',[(127.5,1,1,9),(131,23,25,8),(140,39,42,10),
                (156,53,54,10),(174,60,63,10),(190,62,65,15),
                (205,65,60,23),(222,66,55,32),(239,69,51,42),
                (255,66,49,52),(275,68,48,61),(301,69,42,81)],
        [(0,298),(.19,291),(.38,282),(.444,271),(.63,278),(.98,281),
         (1.069,268),(1.18,273),(1.375,279),(1.52,266),(1.66,227),(1.8,232),
         (1.905,241),(2.06,226),(2.21,213),(2.42,194),(2.66,189),(pi,184)],
        127.5,178,124,26)
    mantle('Long honey locks',[(211,41,23,39),(231,56,27,46),(255,62,29,55),
                (285,67,33,66),(303,73,33,74),(329,75,33,96),
                (349,68,31,114),(370,55,24,130),(391,43,15,145)],
        [(0,389),(.15,386),(.31,378),(.383,365),(.472,392),(.584,380),(.729,363),(.76,350),
         (.964,358),(1.267,361),(1.37,328),(1.443,320),(1.76,335),(2.2,319),(2.55,313),(pi,342)],
        211,271,116,22,True)
    for s in SIDES:
        def fan(name,controls):
            sections=cat(controls,4)
            rows=[]
            for x,d,t,w,depth,lean in sections:
                row=[]
                for j in range(22):
                    a=TAU*j/22
                    row.append((s*(x+w*sin(a)),d-depth*cos(a),t+lean*sin(a)))
                rows.append(row)
            patch(name,lambda p,u,v:tint('c29761','784325',limit(v-.25)*.84),
                  rows,wrap=True,flip=s<0)
        fan('Cheek fan',[(46,5,180,7,10,0),(51,7,205,13,17,0),(57,10,223,14,22,-1),
            (62,14,236,15,23,-4),(75,21,241,13,16,-2),(91.2,24,241,.12,.17,0)])
        fan('Nape fan',[(46,10,204,7,8,0),(52,17,228,13,24,0),(56,21,249,16,30,-3),
            (62,28,268,17,29,-5),(75,32,277,12,19,-3),(90,36,278,.13,.15,0)])
        lock('Sideburn',mirrored(s,[(44,-21,180,10,16),(51,-26,207,11.2,17),
             (50.5,-22,235,10.54,17.37),(49,-26.52,262,9.1,17.32),
             (42.8,-37.5,283,6.35,11.3),(33,-50.8,295,.15,.13)]),False,16,steps=4)
    section(0,'06 Hair · fringe')
    lock('Cowlick',[(-11,-24,148,7.1,5.3),(-13,-20,130,6.8,5.2),(-10,-18,119,6.7,4.9),
        (-2.1,-20,114.9,5.47,3.57),(7,-26,115.9,3.83,2.9),(13,-37,123,1.54,1.26),
        (16,-53,140,.24,.2)],False,15,steps=4)

    def bang(name,path,s=1,tip=False):
        # Horizontal sections follow the drawn curve without twisting the
        # front of a lock towards the crown when it bends away from the face.
        sections=cat(path,5)
        count=16 if tip else 28
        rows=[]
        for i,(x,y,t,w,d) in enumerate(sections):
            x1,_,t1,*_=sections[max(0,i-1)]
            x2,_,t2,*_=sections[min(i+1,len(sections)-1)]
            length=max(.01,sqrt((t2-t1)**2+(x2-x1)**2))
            ax=(t2-t1)/length
            az=(x1-x2)/length
            row=[]
            for j in range(count):
                a=TAU*j/count
                h=sin(a)*max(.06,w)
                wave=(.42*cos(a*9)+.16*cos(a*5))*min(1,max(0,w/7))
                row.append((s*(x+h*ax),y-(max(.08,d)+wave)*cos(a),t+h*az))
            rows.append(row)
        def paint(p,u,v):
            x,d,h=p
            a=u*TAU
            wave=sin(a)
            shine=exp(-((h-169+5*sin(.124*x+.9))/6.4)**2)
            glint=exp(-((h-165+6*sin(.3*x-.2))/3.68)**2)
            c=shade(p)
            c=tint(c,'ffe6a6',.14*shine+.34*glint*max(cos(9*a+.55),0)**2)
            c=tint(c,'6e3e29',.033*(.5+.48*cos(a*9))+.25*wave**6+.16*limit((v-.68)*4))
            return c
        ob=patch(name,paint,rows,wrap=True,flip=s<0)
        # Use the underlying surface for thin tapered, unbroken catchlights.
        if tip:return
        for m,(q,span,off) in enumerate(((-.32,6,1.1),(-.14,3.9,2.1),(.34,4.6,-1.8),(.53,2.03,-3))):
            a=TAU+q
            j=int(a*count/TAU)%count
            z=167+off+sin(abs(path[2][0])*.233+m)*2
            pts=[]
            for i,row in enumerate(rows):
                p=V(row[j])
                if abs(z-p.z)>span*1.9:continue
                tangent=V(rows[min(i+1,len(rows)-1)][j])-V(rows[max(0,i-1)][j])
                if tangent.z<=0:continue
                pts.append(p)
            if len(pts)<2:continue
            def at(t):
                return tuple(ramp_scalar([(p.z,p[n]) for p in pts],t) for n in range(3))
            controls=[]
            for zz,rad in ((z-span,.036),(z,.68 if m==0 else .49),(z+span,.02)):
                x,d,h=at(zz)
                controls.append((x,d-.24,h,rad))
            stroke('Glaze','fce2ac',controls,n=5,steps=2,finish='Ink')

    for s in SIDES:
        bang('Side fringe',[(10,-11,137,7.6,7.1),(21,-30,146,17,13),
             (32,-41,165,21,17),(37.6,-43,184,20,15.9),(44,-42,204,16.7,14.68),
             (56,-39,215,12.1,14.4),(72,-34,222,6.5,9.7),(88,-29,222,.12,.11)],s)
        bang('Feathered tip',[(28,-16,145,9.12,6.8),(43,-20,162,12.76,14.3),
             (53,-27,186,12,15.2),(62,-22.5,205,7,11),(80,-20,215,.22,.2)],s,True)
    bang('Central forelock',[(-4,-7,132,5.4,6.6),(-5,-31,141,14.3,13),
            (-4,-49,156,20.13,16.61),(-2,-54,176,23.8,18.42),
            (-1,-56,194,20.51,15.1),(-.6,-54,210,13.49,12.5),
            (2,-52.7,221,6.32,6.72),(9,-49.9,230,.108,.11)])


def body(scene=None):
    section(0,'07 Collar and bell')
    loft('Ruff',lambda p,u,v:tint(FUR,SHELL,limit((27-abs(p[0])-(p[1]+19)*.55)/6)),[
        (235,21,19),(251,21,21),(269,18,18),(285,27,21),(307,43,31),(328,38,26)
    ],n=24,steps=2)
    loft('Collar',lambda p,u,v:ramp([(258,'a82135'),(260,'e94431'),(267,'c31527'),(272,'7d1128')],p[2]),
        [(258,20,22),(260,22,23),(269,21,22),(272,21,21.3)],n=28)
    for y in (260,269):
        line_ring('Edge stitching','f88252',y,21.39,22.65,.47)
    panel('Brass buckle',GOLD,(-9,-21.9,264),(8.4,3.17,9),1.24,finish='Enamel')
    panel('Tongue','b52325',(-9,-23.54,264),(5,1,5),.4)
    stroke('Pendant ring',GOLD,[(-2,-22,266),(0,-25,271),(2,-23,266)],r=1.56,finish='Enamel')
    oval('Lucky bell',lambda p,u,v:ramp([(269,'ffdb65'),(274,'ffbb39'),(280,'c26824'),(285,'8e4219')],p[2]),
        (0,-25.4,275.7),(7.3,7.1,7.6),n=19,m=13,finish='Enamel')
    line_ring('Bell rim','ffd070',275.7,7.34,7.12,.79,0,-25.4,finish='Enamel')
    oval('Keyhole',TIP,(0,-31.8,278.65),(1.18,.68,1.25),n=10,m=6)
    stroke('Slit',TIP,[(0,-31.62,279),(0,-30.03,281.34),(0,-27.65,282.32)],r=.5)
    oval('Shine','fffad0',(-3.15,-30.33,272.39),(1.36,.95,.98),n=9,m=6,finish='Light')
    if not scene:
        section(0,'08 Paws')
        paws()
    lower.feet()
    section(0,'10 Brush tail')
    def tail_paint(p,u,v):
        edge=570+7.1*sin(21*TAU*u)+4.23*cos(12*TAU*u)+4.8*cos(7*TAU*u+v*8)
        coat=ramp([(400,'9b5c35'),(479,'d59e67'),(535,'eec184'),(612,'d79657')],p[2])
        dark=ramp([(551,'855942'),(612,'684335'),(686,'48282a')],p[2])
        c=tint(coat,dark,limit((p[2]-edge)*.56+.3))
        return tint(c,'4c281b',.05*max(0,sin(TAU*u*12+v*2))**5)
    def roughen(p,a,v):
        strength=sin(pi*v)*(.33+v*1.1)
        return p+V((sin(11*a+1)*.67,cos(16*a-v*7)*.65,cos(11*a-v*7)*.81))*strength
    if scene:
        scene.tail(roughen)
    else:
        sweep('Foxtail',tail_paint,[(0,23,414,12,10),(0,56,431,23,21),
            (0,88,454,32,29),(0,110,496,43,39),(0,128,541,49,47),
            (0,156,588,52,52),(0,197,631,44,41),(0,245,664,26,24),
            (0,287,682,.42,.42)],n=60,steps=8,front=(0,0,-1),warp=roughen)


CHARCOAL='272133'
SLATE='42384b'
DENIM='322a3f'
SUN='ffac3c'
CITRUS='f98324'
PIPING='ffd583'
ZIP='ffeded'


def goggles():
    section(2,'01 Sunset visor')
    # One continuous curved lens. The top follows the forehead and the inside
    # of the bottom rim is cut away in an arc for the bridge of the nose.
    def lens(x,k,offset=0):
        f=abs(x)/56
        top=140.3+10.33*f**2+2.86*f**6
        bottom=179.27+3.6*f**2-22.87*exp(-(x/12.62)**2)-3.58*f**11
        h=top+(bottom-top)*k
        # Follow the slope of the forehead. Both ends turn inwards towards
        # the soft liner, leaving just enough space above the forelock.
        d=-76.79+18.38*max(0,(182-h)/42)**1.55+13.31*f**2+2.4*f**6
        return (x,d-offset,h)
    def lacquer(p,u,v):
        x,y,z=p
        c=ramp([(0,'ffd398'),(.33,'f49880'),(.69,'e7768f'),(1,'bd4882')],v)
        c=tint(c,'b84d78',limit(u-.48)*1.23)
        c=tint(c,'ffd98f',.82*exp(-((u+.15*v-.279)/.19)**2))
        c=tint(c,'fffbd0',.482*exp(-((u+.092*v-.475)/.105)**2))
        c=tint(c,'ffda8d',.28*limit(1-v*5))
        return tint(c,'fff8ee',.11*limit(1-abs(v-.67)*11))
    def shield(u,v,offset=1.1):
        q=u*2-1
        x=q*(51-3.1*abs(2*v-1)**6*abs(q)**7)
        t=.042+v*(.811+.09*exp(-(x/14)**2))
        return lens(x,t,offset)
    patch('Apricot frame','f49a55',[[lens(x,j/16)for x in range(-56,57,2)] for j in range(17)],finish='Enamel')
    patch('Iridescent lens',lacquer,[[shield(i/56,j/16) for i in range(57)] for j in range(17)],finish='Glass')
    for k in (0,1):
        patch('Cream lip','da703e',[
            [(x,y+a,z+a*(1 if not k else -1)*.42) for x,y,z in
                (lens(x,k,-.1) for x in range(-56,57,2))] for a in (0,3.61)],flip=k==1)
        patch('Cushion','49323c',[
            [(x,y+a,z+a*(1 if not k else -1)*.42) for x,y,z in
                (lens(x,k,-.1) for x in range(-56,57,2))] for a in (3.56,7,11,14.2)],flip=k==1)
        stroke('Frame bevel','f79d52',[lens(x,k,-.1) for x in range(-56,57,2)],
              1.38 if k==0 else 1.85,n=8,steps=1,finish='Enamel',front=(0,0,1))
        stroke('Lens rim','bf5b4c',[shield(i/56,k,1) for i in range(57)],
              .58,n=6,steps=1,finish='Enamel')
    for s in SIDES:
        stroke('Lens rim','bf5b4c',[shield((s+1)/2,i/12,1) for i in range(13)],.58,n=6,steps=1)
        sweep('Visor hinge','ef9750',mirrored(s,[(51,-58,165,13,4.86),
            (55,-54,165.4,16.6,5.78),(57,-47,168,17,5.72),(58,-40,171,14.68,4.44)]),
            n=16,steps=3,front=(s,0,0))
        sweep('Headband',lambda p,u,v:tint('241d2c','433342',.44*max(0.,cos(2*TAU*u))),
            mirrored(s,[(58,-48,167,10.72,3),(62,-40,171,10.53,2.58),
            (65,-30,176,10.61,2.4),(66,-20,181,10.63,2.39),(65,-13,184,10,2.1),
            (62,-6,187,9,1.87),(55,3,191,9,2)]),
            n=12,front=(s,0,0))
        for i in (-1,1):
            at=165.9+i*10.9
            stroke('Hinge slot','402736',mirrored(s,[(58.64,-51-i*4,at),
                 (60.05,-48-i*4,at+1.3),(61.12,-45-i*4,at+2.55)]),1.37,n=7,steps=2)
        oval('Stud',TIP,lens(s*53.17,.727,1.12),(2.22,1.77,2.85),n=12,m=7,finish='Enamel')
    for k in range(4):
        a=.016+k*.054
        stroke('Window glint','fffaed',[(*shield(a+.071*t,.39-.34*t,1.68),r)
            for t,r in ((0,.13),(.51,1.17-k*.09),(1,.1))],n=6,steps=3,finish='Light')


def ribbed_cuff(wrist,axis):
    # Turn back the rim over the wrist. The flat end of a capped
    # cylinder would slice diagonally through the waving palm.
    across=axis.cross(V((0,-1,0))).normalized()
    out=across.cross(axis)
    profile=[(-16,23.8),(-11,24.6),(-6,22.1),(-3.6,21.7),(-1,21.3),
             (.7,20),(1.1,18.6),(.65,16.8),(-1,16),(-7,15.8),(-12,14)]
    rows=[]
    for t,r in profile:
        row=[]
        for i in range(36):
            a=TAU*i/36
            rib=.42*cos(12*a)*limit((r-17)/3)
            row.append(wrist+axis*t+(across*sin(a)+out*cos(a))*(r+rib))
        rows.append(row)
    def knit(p,u,v):
        c=ramp([(0,'d56122'),(.19,'ee8e32'),(.2,'ffb147'),(.3,'ffb64f'),
                (.39,'ed8c32'),(.61,'ffae48'),(.8,'af4022'),(1,'75272c')],v)
        return tint(c,'a34621',.093*(1-cos(12*u*TAU)))
    patch('Ribbed cuff',knit,rows,wrap=True)


def pilot(scene=None):
    if scene:
        scene.headset()
    else:
        goggles()
    section(2,'02 Tank and pendant')
    def bodice(p,u,v):
        side=limit((abs(p[0])-36+(p[1]+10)*.34)/17)
        wedge=limit((abs(p[0])-23)/4)*limit((333-p[2])/33)
        return tint('fff4eb','e7b374',limit(side+wedge))
    body_lines=cat([(264,16,18,0),(275,24,22,0),(283,48,26,0),(294,61,31,-1),
        (307,68,34,-2),(328,57,36,-6),(341,51,32,-5),(354,46,29,-2),
        (379,47,31,-1),(404,51,33,0),(427,61,35,0),(438,65,36,0),(456,65,37,0),
        (478,65,34,0)],4)
    loft('Coat',bodice,[(h,w,d,0,y)for h,w,d,y in body_lines],n=44)
    # Drape the jersey from a continuous, scooped neckline and bring the
    # shoulder seams under the jacket, around the upper arm openings.
    measurements=cat([(275,31,24,-4.1),(286,38,28,-9.51),(300,44,34,-10.91),
         (310,47,39,-10.2),(323,49,45,-8),(337,50,47,-6),
         (348,49,43,-4),(361,47,39,-3),(373,47,35,-2)],6)
    def jersey(a,v):
        start=275.9+40*sqrt(max(0,1-(sin(a)/.482)**2))*limit(cos(a)*3)
        start+=47*limit((abs(sin(a))-.736)/.264)**1.31
        h=start+(373.56-start)*v
        w,d,y=[ramp_scalar([(r[0],r[i]) for r in measurements],h) for i in range(1,4)]
        return (w*sin(a),y-d*cos(a),h)
    def rib(p,u,v):
        c=tint('211f29','38343a',.68*cos(TAU*u)**2+.15*sin(v*8)+.1*cos(TAU*u*14))
        return tint(c,'17121b',.43*limit((v-.88)*10))
    angles=[TAU*j/86 for j in range(86)]
    patch('Ribbed cotton',rib,[[jersey(a,i/16)for a in angles] for i in range(17)],wrap=True)
    line_ring('Hem',CHARCOAL,373.4,47,35,1.41,0,-2)
    stroke('Binding','28242f',[jersey(j*.026,.001)for j in range(-22,23)],1.06,n=6,steps=1,front=(0,0,-1))
    def collar(x,t,off=1):
        w,d,y=[ramp_scalar([(r[0],r[i])for r in body_lines],t)for i in range(1,4)]
        return x,y-d*sqrt(1-(x/w)**2)-off,t
    for s in SIDES:
        chain=cat([(19.3,273),(21.4,282.6),(17,292.1),(9,298),(1.23,301.1)],4)
        stroke('Silver chain','d7c5c9',[collar(x*s,h,1.24)for x,h in chain],
               r=.66,n=6,steps=1,finish='Enamel')
        for i,(x,t)in enumerate(chain[2:-1:2]):
            oval('Link','fff3ed',collar(s*x,t,1.69),(.63,.43,.77),7,4,finish='Enamel')
    oval('Charm bail','cf9e67',collar(0,301.8,2.18),(1.89,1.78,2.62),n=10,m=6,finish='Enamel')
    for s in SIDES:
        tag=panel('Dog tag','f0dada' if s<0 else 'fffffe',collar(3.5*s,307.3,2.81),
                  (6.9,1.84,10.2),1.46,finish='Enamel')
        for v in tag.data.vertices:
            v.co.x+=(S*(844-307.3)-v.co.z)*.52*s
        tag.data.update()
        oval('Charm stud','534453',collar(s*2.11,304.6,4.74),(.84,.42,.89),7,4,finish='Enamel')

    section(2,'03 Bomber jacket')
    def fabric(p,a,v):
        base=tint('e58e37','f6b452',limit(.5+.58*cos(a*TAU)+.12*sin(v*17)))
        return tint(base,'b5572b',.31*limit((v-.69)*5))
    arc=(.53,TAU-.53)
    def open_zip(p,a):
        x,d,h=p
        edge=limit((341-h)/32)
        delta=limit((1.4-min(a,TAU-a))/.88)
        return x+(-1 if x<0 else 1)*delta*edge*20,d+edge*5,h+edge*delta*14
    loft('Cropped jacket',fabric,[(298,69,36),(315,69,42),(335,69,48),
        (354,71,50),(366,69,46),(382,73,43),(394,69,40),(398,65,38),(407,67,39),
        (411,64,37)],n=48,arc=arc,steps=3,cap=False,warp=open_zip)
    for z in (397,410):
        line_ring('Ribbed band',CITRUS,z,66,39,1.52,arc=arc)
    for s in SIDES:
        if not scene:
            sweep('Balloon sleeve',fabric,mirrored(s,[(56,1,314,24,26),(73,1,325,28,29),
                 (92,2,350,30,33),(109,0,373,32,35),(119,0,383,37,36),
                 (125,-1,394,33.7,35),(130,-2,399,32.6,34.7),(136,-2,405,36,36),
                 (144,-2,417,32,32),(147,-2,422,23,24)]),n=24,steps=3)
            ribbed_cuff(V((s*154,-3,429)),V((s*.61,-.044,.79)).normalized())
        else:
            scene.jacket_arm(s, fabric)
        # Raised collar bending over each shoulder.
        sweep('Sherpa trim',lambda p,u,v:tint('ffdfd6','fff8ee',limit(1-.5*v+.35*cos(u*TAU))),
             mirrored(s,[(27,22,294,9),(53,22,295,13),(75,9,305,15),(80,-12,312,14),
               (72,-25,315,14),(62,-35,321,14),(54,-38,332,11),(47,-42,338,8),(38,-45,351,.76)]),
             n=12,steps=3)
        for j in range(7):
            x,d,h,rad=[(79,-20,308,12),(70,-25,319,12),(68,-28,330,9),(55,-33,323,10),
                       (58,-33,337,9),(48,-39,334,7),(44,-38,345,6)][j]
            oval('Fleece',SHELL,(s*x,d,h),(rad,rad*.86,rad),n=9,m=6)
        line=mirrored(s,[(51,-40,331),(38,-44,351),(35,-40.1,372),(34,-36,394),(33,-34.7,411)])
        stroke('Zip guard','c55c2a',line,2.67,n=7,steps=3)
        stroke('Zip teeth',ZIP,[(x,d-1.93,z) for x,d,z in line],1.21,n=6,steps=2)
    panel('Zip pull',GOLD,(34,-42,377),(4,3,9),finish='Enamel')
    oval('Pull ring','ffd786',(34,-43.4,374),(1.49,1,2.01),n=9,m=5,finish='Enamel')

    section(2,'04 Cargo trousers')
    def canvas(p,u,v):
        shade=.47+.31*cos(TAU*u)+.06*sin(TAU*u*6)+.12*sin(.16*p[2]+u*7)
        return tint('181421','302c37',shade)
    loft('Waist',canvas,[(427,63,36),(443,66,38),(453,72,40),(472,74,42),(486,69,42),
              (498,51,33),(508,23,17),(511,9,10)],n=22,steps=2)
    lower.trousers()
    section(2,'05 Utility belt')
    def cinch(p,a):
        x,y,h=p
        return x,y,h-7.2*sin(a)**2
    loft('Tangerine belt',lambda p,u,v:tint('bc6d2f','fbb957',cos(u*TAU)*.42+.58),
        [(433,64,40),(435,65,41),(447,69,42),(450,70,41)],n=48,warp=cinch)
    for h,rx,d in ((432,64,40),(450,70,41)):
        stroke('Leather edge','342530',[cinch((rx*sin(a*TAU/60),-d*cos(a*TAU/60),h),a*TAU/60)
               for a in range(61)],.95,steps=1,n=6,front=(0,0,-1))
    for x in (-56,-29,29,56):
        stroke('Belt loop',CHARCOAL,[(x,-41*sqrt(1-(x/68)**2)-2,z-7*(x/68)**2) for z in [431,440,452]],
               2.55,n=7,steps=2)
    panel('Brushed buckle',ZIP,(0,-44,442),(25,5,16),1.9,finish='Enamel')
    panel('Buckle inset','927380',(0,-46.62,442),(18,2,11),1,finish='Enamel')
    panel('Buckle face','e1cfcd',(2,-48.2,442),(15,1.5,9),.7,finish='Enamel')
    sweep('Loose strap',SUN,[(41,-36.3,438,7.7,2.1),(47,-43,451,7.2,2),(51,-48,481,7,2),
          (58,-46,504,7,2),(69,-40,520,7,2)],n=9,steps=3)
    stroke('Pocket chain','dfccd2',[(-55,-26,442),(-73,-22,468),(-82,-17,495),
           (-87,-7,523),(-85,3,500),(-70,12,462)],.96,n=6,steps=4,finish='Enamel')


JADE='3d5b5e'
BORDER='668184'
MOSS='23333e'
RUST='b8522d'
HONEY='e58e35'
CREAM='fff1cf'


def streamers(scene=None):
    section(1,'04 Obi and split streamers')
    for s in SIDES:
        sweep('Bow · loop',lambda p,u,v:tint(MOSS,'557378',.3+.56*cos(TAU*u)),mirrored(s,[
            (1,46,375,10,11),(37,52,376,29,21),(69,48,373,42,23),
            (85,46,371,39,14),(89,45,370,29,10),(91,43,371,15,.6)
        ]),n=15,steps=2,front=(0,1,0))
        stroke('Fold',BORDER,mirrored(s,[(10,64,378,1.1),(44,73,361,3),
                             (79,72,362,.5)]),n=6,steps=3,front=(0,1,0))
        # Each tail is a concave ribbon surface. Its print is in the same
        # UV coordinates so the halftone dots keep their shape when turned.
        def ribbon(u,v,offset=0):
            width=ramp_scalar([(0,12),(.32,38),(.63,50),(.74,53),(.90,34),(1,10)],v)
            x=24+115*sin(v*1.3)+13*v
            y=51+84*sin(v*1.61)-33*limit((v-.72)/.28)**2
            if scene and s>0:
                x-=42*v
                y-=21*v
            slit=33*exp(-((u-.29)/.215)**2)*limit((v-.80)/.2)**2
            h=379+333*v-slit
            return (s*(x+width*u),y-12*u*u+5*sin(v*10+u*.7)+offset,h)
        def base(p,u,v):
            fac=.5+.32*cos(u*2*pi)+.11*sin(v*8)
            return tint(tint('36545d','4c6266',fac),'5be9e4',limit((v-.53)*8.5))
        uv=[[ribbon(j/9-1,i/36) for j in range(19)] for i in range(37)]
        patch('Paper silk',base,uv,flip=s==1)
        # Thin backing for legibility from the side.
        patch('Silk reverse',base,[[ribbon(j/9-1,i/36,-2.2) for j in range(19)] for i in range(37)],flip=s!=1)
        for sign in SIDES:
            patch('Ink edging',MOSS,[[ribbon(sign,i/36,off) for off in (-2.24,.04)]
                                     for i in range(37)],flip=s*sign<0)
        points=[]
        faces=[]
        colors=[]
        for j in range(19):
            t=.446+j*.0283
            for i in range(-4,5):
                u=(i+(j%2)*.45)/4.68
                if abs(u)>.925 or t>.91 and abs(u-.29)<.22:continue
                size=ramp_scalar([(.44,.028),(.545,.084),(.63,.062),(.9,.025),(.97,.019)],t)
                color='42f5ef' if t<.574 else '425d62'
                for off in (1.15,-3.47):
                    f=[]
                    for k in range(7):
                        a=k*TAU/7
                        f.append(len(points))
                        points.append(ribbon(u+size*sin(a),t+size*.139*cos(a),off))
                        colors.append(color)
                    faces.append(tuple(f if (s*off)<0 else f[::-1]))
        build('Cyan halftone',points,faces,colors,finish='Glass',flat=True)
        for u,t in ((-.41,.419),(.24,.455),(.59,.393)):
            x,y,z=ribbon(u,t,2)
            for angle in (0,pi/2):
                stroke('Glint','9affff',[(x+a*sin(angle),y,z+a*cos(angle),d)
                    for a,d in ((-5,.38),(0,1.83),(5,.38))],steps=1,n=5,finish='Light')
    panel('Bow · clasp',MOSS,(0,62,385),(44,32,40),7)
    oval('Bow · coin',GOLD,(0,79,392),(9,4,9),n=12,m=7,finish='Enamel')


def lantern(scene=None):
    section(1,'01 Wrapped top')
    loft('Kimono',lambda p,u,v:tint('93472d','bf703e',limit(.5+.5*cos(TAU*u))),[
         (287,35,22),(300,59,29),(320,65,41),(335,65.42,49.4,0,-4),
         (354,63,53.15,0,-6),(363,60.8,52,0,-6.4),(374,54,46,0,-6.8)],n=44,steps=4)
    loft('Chest fur',lambda p,u,v:tint(SHELL,'e9bc81',limit((abs(p[0])-23)/4)),[
        (273,22,22),(280,41,25),(295,65,29),(309,69,35),(327,51,36)],n=42,steps=3)
    # A tailored sleeveless overlap. Both pieces follow the same outline.
    # The folded edge follows the curve of the vest down to the seam.
    measurements=cat([(273,26,22,-3),(282,29,26.6,-5),(291,33,32.5,-5),
        (302,37,37,-6),(317,43,45,-8),(328,48,54,-10.54),
        (336,47.3,55.4,-11.33),(347,39,53.71,-10.99),
        (356,25,51.9,-10.6),(364,7.65,47.82,-8.7),(367,2,46.87,-8)],6)
    def radii(h):
        return [ramp_scalar([(r[0],r[i])for r in measurements],h)for i in range(1,4)]
    def fold(a,k):
        top=274+22.67*max(0,1-abs(sin(a))*1.52)*limit(cos(a)*4)
        t=top+(367-top)*k
        w,r,d=radii(t)
        return w*sin(a),d-r*cos(a),t
    def overlap(x,h,off):
        w,r,d=radii(h)
        return x,d-r*sqrt(max(.005,1-(x/w)**2))-off,h
    def wrap(p,u,v):
        x,y,t=p
        color=tint('1d1c23','373339',.43+.36*cos(u*TAU))
        return tint(color,'13131e',.46*limit((t-333)/28))
    patch('Crossed vest',wrap,[[fold(TAU*i/64,j/26)for i in range(64)]for j in range(27)],wrap=True)
    seam=cat([(19,274.3),(14,281.1),(2,294.32),(-14,310.41),(-29,322.68),(-40,335.3)],5)
    patch('Overlapping collar',lambda p,u,v:tint('241f29','343036',.71*u),
          [[overlap(x+j*.92,h+j*.41,.94)for j in range(9)]for x,h in seam])
    stroke('Twill seam','201c26',[overlap(x,h,1.04)for x,h in seam],.58,n=5,steps=1,front=(0,0,1))
    for s in SIDES:
        stroke('Trim','27222d',[fold(s*a/32,0)for a in range(24)],1.09,n=6,steps=1)
        if not scene:
            sweep('Fitted sleeve cap','b66033',mirrored(s,[(49,1,308,18,21),
                (65,3,302,17,29),(85,5,300,4,23)]),n=15)
            section(1,'02 Bell sleeves')
            path=mirrored(s,[(50,1,304,17,17),(67,0,318,25,29),(85,1,343,30,32),
                (112,0,385,35,35),(131,0,413,38,37),(135,-1,427,39,38)])
            def turn(p,a,t):
                return p+V((s*4.8*t*t,2*sin(a*4)*t*t,8.5*t*t*cos(a*.5)**2))
            def silk(p,u,v):
                shade=tint('9f492d','b9663b',.46+.53*cos(TAU*u))
                stripe=.10*cos(v*27)
                return tint(shade,'873426',max(0,stripe))
            # Reuse the sleeve's frame for the brocade. Recomputing a short sweep
            # from each stripe's endpoints lets gold edges sink into the fabric.
            cuff=cat(path,8)
            sleeve=sweep('Silk sleeve',silk,path,n=28,steps=8,warp=turn,cap=False)
            def band(t):
                y=t*(len(cuff)-1)
                i=min(len(cuff)-2,int(y))
                row=[]
                for j in range(28):
                    a,b=[sleeve.data.vertices[(i+k)*28+j] for k in (0,1)]
                    p=(a.co+a.normal*.0011).lerp(b.co+b.normal*.0011,y-i)
                    row.append((p.x/S,p.y/S,844-p.z/S))
                return row
            for t,b,c in ((.21,.264,'aa5030'),(.336,.394,'a85033'),
                          (.62,.692,'ce7f38'),(.716,.768,'d38436'),(.812,.828,HONEY),(.95,.985,'ffdb97'),(.986,1,CREAM)):
                times=[t]+[j/40 for j in range(1,40) if t<j/40<b]+[b]
                patch('Woven stripe',c,[band(y) for y in times],wrap=True)
            d=(V(cuff[-1][:3])-V(cuff[-2][:3])).normalized()
            e=d.cross(V((0,-1,0))).normalized()
            f=e.cross(d).normalized()
            for j in range(21):
                a=j*TAU/21
                p=turn(V(path[-1][:3])+e*(38.6*sin(a))+f*(37.9*cos(a)),a,1)
                oval('Lace',CREAM,p,(5,4,4.25),n=7,m=4)
            # Inset the hollow cuff from the actual outer rings, including their
            # twist. The lining cannot clip the gold bands when viewed from behind.
            def lining(index):
                row=[]
                for i in range(28):
                    q=sleeve.data.vertices[index*28+i]
                    p=q.co-q.normal*.0052
                    row.append((p.x/S,p.y/S,844-p.z/S))
                return row
            patch('Lining','8f412b',[lining(i)for i in range(26,41)],wrap=True,flip=True)
            patch('Lace binding',CREAM,[band(1),lining(40)],wrap=True)
        else:
            scene.festival_arm(s)
        section(1,'01 Wrapped top')
    streamers(scene)
    section(1,'03 Pleats and ivory lining')
    lower.ribbon()
    section(1,'03 Pleats and ivory lining')
    def flare(p,a):
        x,y,z=p
        t=limit((z-381)/145)
        f=.018*sin(18*a)*t+.02*sin(12*a)*t
        return x*(1+f),y*(1+f)-9,z+t*(11*cos(a)-5)
    def skirt(p,u,v):
        c=tint('28464e',BORDER,.39+.23*cos(TAU*u*18)+.29*v)
        if .73<v<.78:
            c=tint(c,'9aa6a8',.4)
        return c
    def round_at(z):
        t=(z-378)/142
        return 63+t*47,53+t*26
    levels=(377,394,418,462,480,485,489,493,497,502,512,521,524)
    loft('Pleated skirt',skirt,[(t,*round_at(t)) for t in levels],n=90,warp=flare,cap=False)
    loft('Lace underskirt',CREAM,[(514,102,74),(521,108,77),(524,110,78),(529,111,79.8)],n=90,
         warp=flare,cap=False)
    loft('Petticoat',MOSS,[(469,79,66),(519,104.3,73.1)],n=36,cap=False,
         warp=flare,flip=True)
    def locate(z,a,k=1):
        w,d=round_at(z)
        return flare(((w+k)*sin(a),-(d+k)*cos(a),z),a)
    patch('Pleat inset',CREAM,[[locate(t,-.626+(j-3)*.029*limit((t-378)/145),2.6) for j in range(7)]
                for t in range(385,530,4)])
    for j,z in enumerate((393,436,482)):
        for s in SIDES:
            stroke('Cross stitch',TIP,[locate(z+s*i*.9,-.626+.009*i,4.1) for i in (-7,0,7)],
                   .95,n=5,steps=2)
        oval('Bead',GOLD,locate(z,-.626,4.8),(1.74,1.99,1.9),n=7,m=5)
    for i in range(26):
        a=TAU*i/26
        if abs(a-TAU+.626)<.192:continue
        stroke('Hem stitching',JADE,[locate(504+18*abs(j/6),a+.115*j/6,1.58)
               for j in range(-6,7)],r=.78,n=5,steps=1,front=(0,0,-1),cap=False)
    loft('Obi',JADE,[(362,62,54,0,-9),(365,63,55,0,-9),
        (383,67,56,0,-9),(386,66,56,0,-9)],n=48)
    for i in range(36):
        a=i*TAU/36
        oval('Scallop',CREAM,(61*sin(a),-9-53.65*cos(a),363),(6,3.77,3.95),n=7,m=4)
    for t,r in [(365,63),(384,67)]:
        line_ring('Obi piping','749299',t,r,55 if t==365 else 56,.89,0,-9,n=48)
