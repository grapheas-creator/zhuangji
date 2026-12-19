"""Lower limbs and tailoring in the same units as mojie.py."""
from math import exp
from sculpt import *


# Height, horizontal radius, sagittal radius, lateral centre, depth.
# The heel stays off the ground. Only the pads meet the turntable at 844.
LEG=cat([
    (486,31,31,39,1),(508,37.5,39.6,40.1,-.1),(534,39.5,40,39.7,-.5),
    (549,39,39.1,40,-1.2),(562,37.75,38.65,40,-2.1),(580,37.5,37.9,40,-2.33),
    (597,34.93,34.5,39,-3.7),(614,31.31,31.72,37.21,-4.7),
    (625,30.34,30.7,36.66,-4.88),(636,30.6,31.32,36.62,-4.64),
    (645,29.7,30.37,37.36,-3.49),(657,30.53,31,39.25,.7),
    (673,33.26,32.44,40.44,5.34),(688,34.27,33.61,40.93,7.38),
    (702,32.6,32.6,41.1,8.53),(720,29.4,29.94,41.33,8.47),
    (739,26.44,26.12,40.5,7.77),(760,23.72,23.6,39.56,6.22),
    (777,21.65,21.48,39.13,5.82),(788,21.32,21.76,38.87,4.14),
    (795,21.68,22.46,38.51,3.25),(801,22.44,23.09,38.29,1.65),
    (809,23.04,23.17,38.13,-4.15),(816,23.57,22.91,38.25,-10.91),
    (822,24.24,22.14,38.4,-17.69),(830,24.8,21.53,38.38,-26.2),
    (835,24.56,19.9,38.55,-31.7),(839.16,22.86,17.06,38.7,-35.64),
    (841.4,19.56,14.62,38.73,-38.34),(842.16,15.4,12.95,38.77,-38.64)
],3)


def dims(table,h):
    for a,b in zip(table,table[1:]):
        if h<=b[0]:
            t=limit((h-a[0])/(b[0]-a[0]))
            return [x+(y-x)*t for x,y in zip(a[1:],b[1:])]
    return table[-1][1:]


def leg_shape(s,h,a,puff=0):
    w,d,x,y=dims(LEG,h)
    # Round the kneecap while bringing the hollow behind the knee forward.
    front=cos(a)
    side=sin(a)
    knee=exp(-((h-634.5)/12.3)**2)
    calf=exp(-((h-678)/26.2)**2)
    ridge=exp(-((h-717)/49)**2)
    w+=puff+.66*knee+calf*(.37-.56*side)+.96*sin(2*a)*ridge
    d+=puff+3.47*knee*max(0,front)**6-1.9*knee*max(0,-front)**3
    d+=2.51*calf*max(0.,-front)**3+.91*ridge*max(0.,front)**10
    # Taper at the heel, widen across the metatarsals.
    heel=exp(-((h-806)/19)**2)
    w+=heel*(1.44*front-1)
    d+=2.72*heel*(max(0,-front)**4+max(0,front)**4)
    return s*(x+w*side),y-d*front,h


def feet():
    section(0,'09 Socks and toes')
    for s in SIDES:
        # Rows follow the gold-to-brown fur boundary, so the sawtooth tips stay
        # crisp even in close-up. The transition has no overlapping cylinders.
        n=90
        levels=[h for i,(h,*_) in enumerate(LEG) if (h<679 or h>702) and
                (i%3!=2 or h<518 or 619<h<647 or h>801)]+[680,684,687,689.5,690.4,690.87,692,694,697,701]
        levels.sort()
        def tuft(a):
            return (1.43*sin(14*a+1.8*s)+1.62*cos(38*a+.5)+1.1*cos(26*a+.6*s)
                    +.47*sin(8*a-1)+.66*cos(5*a))
        rows=[]
        for h in levels:
            row=[]
            for j in range(n):
                a=j*TAU/n
                t=h+tuft(a)*limit((h-678)/10.5)*limit((703-h)/10.8)
                puff=.36*sin(10*a+t/46)*exp(-((t-702)/42)**2)
                # Carry the tapered white patch along a real contour in the
                # coat, instead of quantising its edge at the ring height.
                if 510<h<582:
                    target=sin(a)
                    t+=limit((h-510)/18)*limit((582-h)/20)*limit(-target*2)*(
                        1.36*sin(a*19)+.98*cos(27*a)+.64*sin(a*38))
                row.append(leg_shape(s,t,a,puff))
            rows.append(row)
        def paint(p,u,v):
            h=painting[round(v*(len(painting)-1))]
            x,d,t=p
            a=u*TAU
            f=cos(a)
            # Warm patella, cool hollow, directional short fur on the shin.
            knee=exp(-((t-636)/12.7)**2)
            hollow=exp(-((t-649)/7.4)**2)
            shade=.56+.35*f+.09*sin(3*a-.42)+.039*cos(9*a+t*.015)
            c=tint('d39c69','ecc58d',shade)
            c=tint(c,'ffe4b5',.46*knee*max(0,f)**4)
            c=tint(c,'f2a77b',.23*knee*.5*(1+sin(a)*s))
            c=tint(c,'b87752',.23*hollow*(.25+.75*f*f))
            c=tint(c,'a06a54',.36*limit((544-t)/23))
            spine=562+1.18*(13-abs(x))+1.94*sin(a*17)+2.32*sin(21*a)
            c=tint(c,'fff2e1',limit((33-abs(x))/8)*limit((spine-t)*.19+.35))
            dark=ramp([(680,'78513b'),(710,'674331'),(763,'52332f'),(803,'583733'),
                       (816,'56312e'),(835,'462927'),(843,'301c22')],t)
            grain=max(0,sin(12*a+t*.016))**3+.29*sin(19*a+.035*t)
            dark=tint(dark,'ae7655',.038*grain+.118*max(0.,cos(a+.26))**7)
            dark=tint(dark,'8c5640',.21*exp(-((t-796)/9)**2)*max(0.,-cos(a))**5)
            dark=tint(dark,'261925',.12*max(0.,-cos(a))**4+.093*max(0.,sin(5*a+t*.015))**6)
            return tint(c,dark,limit((h-688.91)*.428+.08*sin(a*38)))
        # Dress and trousers share the ankle. The upper leg only belongs to
        # the dress. Use exactly the same ring at the split for both meshes.
        start=levels.index(720)
        section(1,'06 Leg trim')
        painting=levels[:start+1]
        patch('Knee and calf',paint,rows[:start+1],wrap=True,flip=s<0)
        section(0,'09 Socks and toes')
        painting=levels[start:]
        patch('Hock',paint,rows[start:],wrap=True,cap=True,flip=s<0)
        forefoot(s)


def forefoot(s):
    def sock(p,u,v):
        shade=.052*cos(TAU*u-.5)+.048*sin(5*TAU*u)
        return tint(ramp([(811,'4f2d2c'),(829,'4c2d2a'),(835,'54322d'),
            (840,'402426'),(844,'301b25')],p[2]),'996047',limit(shade))
    for j in range(4):
        # A higher pair of central digits, round on top and flattened below.
        k=j-1.5
        centre=38.71+k*11.66
        x=s*centre
        off=abs(k)-.5
        d=-51+off*4.6+(.74 if j in (1,3) else 0)
        r=7.52-.39*off
        lift=2.08*off
        loft('Toe',sock,[
            (814+lift,3,3,(centre-k*3.8)*s,-15),
            (820+lift,r*.61,7.41,(centre-k*2.99)*s,-24.1),
            (824+lift,r*.77,8.43,(centre-k*1.81)*s,d+21.27),
            (828+lift,r*.92,10.15,(centre-k*.83)*s,d+15.36),
            (833+lift,r,12.41,(centre-k*.24)*s,d+3.88),
            (837+.5*lift,r*.95,12.71,x,d),
            (840.61,r*.84,10.35,x,d+.73),(842.4,r*.62,7.16,x,d+1.61),
            (842.67,r*.21,3.3,x,d+1.97)
        ],n=16,steps=2)
        x2=x+s*k*.65
        sweep('Claw',lambda p,u,v:tint('442824','211928',v),
              [(x,d-8,835+lift*.55,1.91,2.1),(x,d-11.86,835.88+lift*.62,2.06,2.09),
               (x2,d-13.96,838.31+lift*.55,1.43,1.45),(x2,d-14.83,841.44,.2,.34)],
              n=11,steps=3,front=(0,0,-1),finish='Enamel')
        loft('Toe pad',lambda p,u,v:tint('913e44','dc9186',v),[
            (840.61,3.72,5.7,x,d),(842.43,4.01,5.81,x,d+.43),
            (843.52,3.86,5.47,x,d+.77),(844,3.01,4.93,x,d)
        ],n=12)
    for k in (-1,0,1):
        x=s*(38.7+8.29*k)
        d=-37.65+4.1*abs(k)
        loft('Paw pad','d27b75',[(839,6,5,x,d),(842.34,7.13,8.4,x,d),
            (843.46,6.46,6.9,x,d),(844,4.7,5.62,x,d)],n=14)

def ribbon():
    section(1,'06 Ribbon')
    n=112
    angles=[i*TAU/n for i in range(n)]
    def collar(a,h,puff):
        return leg_shape(1,h+1.72*sin(a-.38),a,puff)
    def band(label,c,values):
        patch(label,c,[[collar(a,h,r)for a in angles]for h,r in values],wrap=True)
    band('Velvet',lambda p,u,v:tint('191622','403949',.5+.35*cos(TAU*u)+.11*sin(TAU*u*16)),[
          (555,1.1),(557,2.36),(560,2.44),(577,2.64),(580,2.3),(582,.7)])
    band('Satin cord',lambda p,u,v:tint('6c1430','c02b42',sin(pi*v)),[
          (566.5,2.91),(567.3,3.32),(568.11,3.47),(569.42,2.92)])
    for edge,d in [(558,-1),(579,1)]:
        def lace(a,row):
            h,r=row
            fold=sin(a*32)
            return collar(a,edge+d*(h+1.32*fold*(h/7)**2),r+fold*.51)
        sts=[(0,2.36),(2,2.99),(4.9,3.82),(6,3.94),(6.7,2.5),(6.7,1.64)]
        patch('Lace',lambda p,u,v:tint('dcbba6','fff9da',.66+.23*cos(TAU*u*32)+.12*sin(pi*v)),
          [[lace(a,k)for a in angles]for k in sts],wrap=True,flip=d<0)
        # Scalloped eyelets and one line of fine red piping.
        for j in range(29):
            a=TAU*j/29
            edge_pts=[collar(a+i*.026,edge+d*(3.23+2*cos(pi*i/4)),4.05)for i in range(-4,5)]
            stroke('Picot', 'fff6de',edge_pts,.52,n=5,steps=1,cap=False)
        line=[collar(a,edge-d*.23,2.81)for a in angles+[TAU]]
        stroke('Thread','946057',line,r=.51,n=5,steps=1,cap=False,front=(0,0,-1))
    # Fine ribbon tied around a little brass bell. The tails hug the leg.
    centre=.158
    for s in SIDES:
        def knot(p,u,v):
            return tint('601630','df3447',.58+.22*cos(TAU*u)+.19*sin(TAU*u*2+4*v))
        def bow_point(a,t,r):
            return collar(centre+s*a,t,r)
        sweep('Folded loop',knot,[
            (*bow_point(.024,568,5.01),1.21,1.17),(*bow_point(.18,564,7.4),2.16,1.13),
            (*bow_point(.289,564,7.65),2.41,1.2),(*bow_point(.32,567.5,7.4),1.92,1.19),
            (*bow_point(.262,570.46,6.49),1.66,.93),(*bow_point(.104,569.84,4.18),1.47,.96),
            (*bow_point(.048,568,4.1),.71,.7)],n=9,steps=3)
        tail=[(.012,568,6.71),(.046,574,6.32),(.125,583,5),(.15,593,2.8),(.162,601-s*5,2.26)]
        silk=[(*bow_point(*pt),w,1 if w>1 else .84) for pt,w in zip(tail,(1.32,1.52,1.34,.92,.76))]
        sweep('Ribbon tail',knot,silk,n=8,steps=3)
        a,t,r=tail[-1]
        oval('Ribbon tip','db9146',bow_point(a,t,r),(1.08,1.1,2.66),9,6,finish='Enamel')
    p=V(collar(centre,568,7.1))
    oval('Bell','efb448',p,(3.39,2.78,3.22),12,8,finish='Enamel')
    oval('Cabochon','c62a43',p+V((.34,-2.1,-.1)),(1.96,1.22,2.04),12,7,finish='Enamel')
    oval('Gleam','fff5c7',p+V((-.32,-3.19,-1.12)),(.61,.4,.61),8,5,finish='Light')

    section(1,'06 Leg trim')
    # Short tufts along the calf are part of the coat, not a straight cuff.
    for s in SIDES:
        for i,a in enumerate([-.94,-.77,-.51,-.24,.14,.24,.69,.78,.89,1.3,1.41,1.63,2.1,
                              2.27,2.49,2.52,2.83,3,3.5,3.96,4.2,4.41,4.71,4.76,4.99]):
            h=690+2*sin(i*11)+1.7*cos(a*9+s)
            tilt=.042+.051*sin(a*24)
            colour=tint('d5a06d','f0c28a',.54+.38*cos(a))
            sweep('Calf tuft',colour,[(*leg_shape(s,h-7,a,-1.5),2.13,1.83),
                  (*leg_shape(s,h-1,a-.012,.26),1.67,1.04),
                  (*leg_shape(s,h+2.4,a+.34*tilt,.68),1.29,.86),
                  (*leg_shape(s,h+4.62+1.61*sin(5*a),a+tilt,1.23),.06,.13)],
                  n=6,steps=2,front=(s*sin(a),-cos(a),0))

# The loose fabric sits away from the leg at the knee, then gathers into
# an elasticated cuff. All seams and the pocket follow this same surface.
TROUSER=cat([(445,24,28,34,-1),(456,33.4,35,36,0),(475,39,42,40,0),
    (493,43.24,44.7,42.78,0),(528,43.7,45.48,44.93,0),(576,43.5,45,45.6,-.7),
    (602,43,44,45,-1.6),(628,42.6,44,44.7,-3.1),(650,42.11,43.4,44.6,-1.7),
    (678,43.7,44,45.63,2.65),(704,43.14,44,45.4,4.4),(717,41,43,45.2,6),
    (727,36.3,38.17,44.3,7.4),(730,34,35.75,43.57,8.15)],3)


def folds(s,h,a):
    front=cos(a)
    along=sin(a)
    t=h+.87*sin(a+2.4*s)
    def pinch(centre,width):
        return exp(-((t-centre)/width)**2)
    # Tension radiates out of the hip pockets and across the bent knee.
    f=1.92*pinch(495-18*along,5)-1.43*pinch(503-19*along,4.4)
    f+=1.42*pinch(514-19*along,8.7)*max(front,0.)
    f+=(1.28*sin(a*6+.012*h)+.76*sin(9*a+.014*h))*exp(-((h-571)/79)**2)
    f+=1.68*pinch(589-18*along+4*s,7.2)*max(front,0)
    f-=1.13*pinch(595-19*along+4*s,3.92)*max(front,0)
    f+=1.53*pinch(629+18*along,6.28)-.88*pinch(635+17*along,5.33)
    # Alternating diagonal folds overlap without making horizontal hoops.
    p=651-14*along+4*s*front+4*sin(2*a)
    q=680+9*along-7*front+3.2*cos(3*a)
    r=704-6.62*along+9.1*front+3.74*sin(3*a)
    f+=4.53*pinch(p,8.41)-3.66*pinch(p+9.81,4.52)
    f+=4.88*pinch(q,9.44)-3.57*pinch(q+9.53,4.41)
    f+=4.43*pinch(r,9.61)-3.07*pinch(r-9,4)
    f+=2.59*sin(7*a-.19*h)*pinch(694,28)+1.49*cos(13*a+.04*h)*pinch(716,15)
    return f*limit((h-455)/31)*limit((729-h)/11)


def cloth_point(s,h,a,r=0):
    w,d,x,y=dims(TROUSER,h)
    k=folds(s,h,a)
    # Keep the inseams clear of one another.
    u=sin(a)
    inset=max(0.,-u)**5
    w+=(k+r)*(.99-.52*inset)
    p=(x+w*u)
    if u<-.67:
        p+=1.02*inset*limit((h-563)/65)
        p=max(.42,p)
    return (s*p,y-(d+k+r)*cos(a),h)


def trousers():
    section(2,'06 Trouser legs')
    for s in SIDES:
        def denim(p,u,v):
            a=TAU*u
            f=folds(s,p[2],a)
            seam=.22*max(0.,sin(a))**24
            shine=.45+.23*cos(a)+.14*sin(4*a+p[2]*.013)+.043*sin(9*a-.067*p[2])
            c=tint('141421','383446',shine+f*.035-seam)
            return tint(c,'12101c',.34*max(0.,-sin(a))**5)
        n=46
        levels=list(range(445,622,6))+list(range(622,729,3))+[730]
        patch('Twilled cargo leg',denim,[[cloth_point(s,h,j*TAU/n)for j in range(n)]
              for h in levels],wrap=True,cap=True,flip=s<0)
        # A recessed outseam with two rows of topstitching.
        for off,col,width in ((0,'14131f',1.35),(-.061,'443949',.56),(.054,'373241',.58)):
            line=[cloth_point(s,h,1.644+off,.74)for h in range(463,727,4)]
            stroke('Side seam',col,line,r=width,n=5,steps=1,cap=False,front=(1,0,0))
        # Slanted pocket opening at the hip.
        def pocket_curve(t,shift=0):
            return cloth_point(s,455+57*t,.52+.92*t**1.21+shift,1.13)
        for off,r,col in ((0,1.78,'15141c'),(.05,.86,'433949'),(-.064,.53,'574657')):
            stroke('Slant seam',col,[pocket_curve(i/18,off)for i in range(19)],r,n=6,steps=1,front=(0,0,1))
        for t in (.06,.955):
            oval('Rivet','c38855',pocket_curve(t),(1.71,1.67,1.69),9,5,finish='Enamel')

        # Elastic cuff with a pair of narrow stitched welts.
        def hem(a,t,r):
            h=t+2.19*cos(2*a+s*.79)+1.77*sin(4*a)
            w,d,x,y=dims(TROUSER,min(728,t))
            gather=.47*sin(16*a)*limit((t-713)/9)
            return s*(x+(r+gather)*sin(a)),y-(r+1.69+gather)*cos(a),h
        ring=[j*TAU/48 for j in range(48)]
        patch('Gathered hem',lambda p,u,v:tint('1c1725','342d3e',.34+.21*cos(16*TAU*u)+.38*sin(pi*v)),
           [[hem(a,t,r)for a in ring]for t,r in ((713,35),(722.1,37),(725,37.7),
             (731,37.3),(734,35.6),(735,33.92),(734.5,32.79),(732.47,31.69),(728,26.3))],
             wrap=True,flip=s<0)
        for t,r in ((724.39,37.61),(731.2,37.17)):
            stroke('Cuff seam','494052',[hem(a,t,r)for a in ring+[TAU]],.62,
                   n=6,steps=1,cap=False,front=(0,0,1))
        cargo_pocket(s)

def cargo_pocket(s):
    # Expanding side pocket. Both gussets and flap use the same curved guide
    # as the thigh so the front stitching stays on top when the leg turns.
    def face(u,h,r):
        return cloth_point(s,h,1.29+.73*u,r)
    def patch_point(u,v,offset=0):
        h=553+69*v+1.72*u-2.61*u*u
        a=u*(1.-.034*cos(v*TAU))
        return face(a,h,10.83+1.7*cos(2*u)+.43*sin(4*u)-4.49*abs(2*v-1)**6+offset)
    sides=[j/7 for j in range(-7,8)]
    rows=[0,.024,.058,.14,.31,.53,.64,.75,.91,.965,1]
    def dye(p,u,v):
        c=tint('201f2d','3a3546',.42+.21*sin(7*u+v)+.11*cos(v*17)+.19*max(0,cos(9*u-.74)))
        return tint(c,'12101e',.49*limit((.48-v)*3.54))
    patch('Cargo pocket',dye,[[patch_point(u,v)for u in sides]for v in rows],flip=s<0)
    def gusset(u,v,sink):
        x,d,h=patch_point(u,v)
        x2,d2,_=face(u*.966,h,-3.12)
        return x+(x2-x)*sink,d+(d2-d)*sink,h
    for j in SIDES:
        patch('Pocket gusset',lambda p,u,v:tint('171626','373242',abs(2*u-1)),
           [[gusset(j,t,x)for x in [0,.09,.43,.54,.72,1]]for t in rows],flip=s*j<0)
        stroke('Pocket edge','514455',[patch_point(j*.94,v,.33)for v in rows],.61,
               n=5,steps=2,front=(s,0,0))
    for end in (0,1):
        patch('Pocket facing','231f2a',[[gusset(u,end,r)for u in sides]for r in (0,.41,.79,1)],
              flip=s!=2*end-1)
    # A centre pleat, a narrow welt and box stitch near the bottom.
    for r in (-.136,.136):
        stroke('Pocket pleat','191721',[patch_point(r,v,.39)for v in rows],.97,
               n=5,steps=2,front=(s,0,0))
    for j in range(-8,8):
        stroke('Pocket stitch','716171',[patch_point((j+t)/9,.932,.24)for t in (0,.67)],
              .48,n=5,steps=1,cap=False,front=(s,0,0))
    def flap(u,v,off=0):
        h=548.5+23.53*v+1.33*u-4.96*u*u*v
        r=15.33-15.84*(1-v)**4+1.52*cos(2*u)
        return face(u*(1.027-.046*v**8),h,r+off)
    levels=[0,.04,.13,.26,.39,.63,.91,.959,1]
    patch('Flap',lambda p,u,v:tint('211e2b','483e51',.41+.31*cos(6*u+1)+.23*sin(pi*v)),
          [[flap(u,v)for u in sides]for v in levels],flip=s<0)
    for j in SIDES:
        patch('Flap binding','1c1828',[[flap(j,v,-t)for t in (0,1,3.61)]for v in levels],flip=j*s<0)
    patch('Flap back','1d1926',[[flap(u,1,d)for u in sides]for d in (0,-.4,-5.17)],flip=s>0)
    stroke('Binding','64515b',[flap(u,.912,.48)for u in sides],.47,n=5,steps=2,front=(s,0,0))
    for off in (-.65,.65):
        sweep('Snap','a86538',[(*flap(off,.59,h),r) for r,h in ((3.01,-.6),(3.24,.7),(2.28,1.8))],
              n=13,steps=2,front=(0,0,-1),finish='Enamel')
        oval('Brass snap','ffcd87',flap(off,.59,2.08),(1.46,1.92,1.76),8,5,finish='Enamel')
    if s<0:
        patch('Woven tab','e88338',[[patch_point(u,v,1.22)for u in (-.91,-.82,-.73)]
             for v in (.65,.708,.78,.85,.941)],flip=True)
        for i in range(2):
            stroke('Tab','ffc981',[patch_point(u,.74+.066*i,1.84)for u in (-.884,-.744)],.67,
                   n=5,steps=1,cap=False)
