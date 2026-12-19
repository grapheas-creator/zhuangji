"""FK skeleton and analytic skin weights for Mojie's two sets of outfits."""
from mathutils import Vector as V
import paw
from sculpt import S, SIDES, sections, limit, objects


def world(p):
    x,d,h=p
    return V((S*x,S*d,S*(844-h)))


def drawing(p):
    return V((p.x/S,p.y/S,844-p.z/S))


def suffix(side):
    # Character left appears on the right when seen from the front.
    return '.L' if side>0 else '.R'


def fade(t):
    t=limit(t)
    return t*t*(3-2*t)


def blend(a,b,t):
    t=fade(t)
    if t<.001:return {a:1.}
    if t>.999:return {b:1.}
    return {a:1.-t,b:t}


def create(pose):
    bones={}
    def identity(*p):return V(p)
    turn=pose.lean() if pose else identity
    def head(*p):
        return pose.head_angle()(*turn(*p)) if pose else V(p)

    def add(name,parent,start,end,warp=turn):
        assert not parent or parent in bones
        assert name not in bones
        bones[name]=(parent,world(warp(*start)),world(warp(*end)))

    add('Root',None,(0,0,844),(0,0,800),identity)
    add('Hips','Root',(0,0,451),(0,0,407))
    add('Spine','Hips',(0,0,407),(0,0,350))
    add('Chest','Spine',(0,0,350),(0,0,282))
    add('Neck','Chest',(0,0,282),(0,0,253))
    add('Head','Neck',(0,0,253),(0,0,148),head)
    add('Bell','Neck',(0,-24,268),(0,-25,282))
    add('Mane','Head',(0,37,218),(0,68,328),head)
    add('Tuft','Head',(0,0,128),(2,0,90),head)
    for s in SIDES:
        side=suffix(s)
        def chain(parent,labels,pts,warp=turn):
            for k,p,q in zip(labels,pts,pts[1:]):
                add(k+side,parent,p,q,warp)
                parent=k+side
        chain('Head',('Ear','EarTip'),[(40*s,0,147),(53*s,-2,106),(69*s,-11,68)],head)
        chain('Head',('Lock',),[(52*s,-19,223),(55*s,-43,297)],head)
        leg=pose.footwork(s) if pose else identity
        chain('Hips',('Thigh','Shin','Hock','Foot','Toe'),[(40*s,0,463),(37*s,-4,636),
              (41*s,8,714),(39*s,3,797),(39*s,-41,836),(39*s,-66,841)],leg)
        chain('Hips',('Ribbon','RibbonTip'),[(32*s,60,384),(94*s,106,562),(140*s,106,704)])
        chain('Chest',('Shoulder',),[(9*s,0,301),(57*s,1,314)])
        if pose:
            # The two poses share head, torso and feet but the bent elbows
            # and gripping hands are in different bind poses.
            for tag,pts in (
              ('Festival',[(-52,2,314),(-112,-17,300),(-159,-70,213),(-164,-82,189)] if s<0 else
                         [(52,2,308),(102,-3,367),(132,-24,432),(141,-28,465)]),
              ('Arcade',[(-55,0,314),(-125,-30,350),(-145,-90,281),(-148,-104,252)] if s<0 else
                        [(57,3,314),(112,-27,376),(119,-84,345),(119,-101,322)])):
                chain('Shoulder'+side,('UpperArm'+tag,'Forearm'+tag,'Hand'+tag),pts)
            if s<0:
                delta=turn(-164,-85,198)-V((-164,-85,198))
                add('Lantern','HandFestival.R',(-164,-85,198),(-164,-85,334),lambda *p:V(p)+delta)
        else:
            chain('Shoulder'+side,('UpperArm','Forearm','Hand'),
                  [(57*s,1,314),(108*s,0,374),(154*s,-3,429),(170*s,-5,456)])
            for i,centres in enumerate(paw.JOINTS,1):
                chain('Hand'+side,('Digit'+str(i),'Pad'+str(i)),
                      [paw.place(s,q) for q in centres])
    tail=([(0,30,411),(0,87,432),(14,141,468),(54,179,516),(118,191,559),
           (176,167,565),(208,129,542),(216,102,508),(210,87,478)] if pose else
          [(0,23,414),(0,56,431),(0,88,454),(0,110,496),(0,128,541),(0,156,588),
           (0,197,631),(0,245,664),(0,287,682)])
    for i,(p,q) in enumerate(zip(tail,tail[1:])):
        add('Tail'+str(i+1),'Tail'+str(i) if i else 'Hips',p,q)
    return bones


def map_skin(bones,pose):
    lookup={ob:label for (_,label),collection in sections.items() for ob in collection.objects}
    groups={ob:g for g,ls in enumerate(objects) for ob in ls}
    def paint(ob):
        label=lookup[ob]
        part=ob.name.split('.')[0]
        verts=ob.data.vertices
        g=groups[ob]
        sign=1 if sum(v.co.x for v in verts)>=0 else -1
        side=suffix(sign)
        def rigid(k):
            assert k in bones,k
            return [{k:1.}]*len(verts)
        def apply(f):
            return [f(*drawing(v.co))for v in verts]
        if g==0 and label.startswith(('01 ','02 ','03 ')) or label in (
           '01 Sunset visor','01 Headset','08 Blossom pin'):
            return rigid('Head')
        if label=='04 Tall ears':
            return apply(lambda x,d,h:blend('Ear'+side,'EarTip'+side,(119-h)/28))
        if label.startswith('05 Hair'):
            if part=='Sideburn':
                return apply(lambda x,d,h:blend('Head','Lock'+side,(h-215)/40))
            return apply(lambda x,d,h:blend('Head','Mane',(h-211)/92))
        if label.startswith('06 Hair'):
            if part=='Cowlick':
                return apply(lambda x,d,h:blend('Head','Tuft',(131-h)/19))
            return rigid('Head')
        if label=='07 Collar and bell':
            if part=='Ruff':return apply(lambda x,d,h:blend('Neck','Chest',(h-269)/26))
            if part in ('Collar','Edge stitching','Brass buckle','Tongue','Pendant ring'):
                return rigid('Neck')
            return rigid('Bell')
        if label=='10 Brush tail':
            if part=='Brush tip':return rigid('Tail7' if max(v.co.z for v in verts)>.62 else 'Tail6')
            n,sub=(74,9) if pose else (60,8)
            def tail(i):
                if i>=n*(sub*8+1):return {'Tail8' if i>=(sub*8+2)*n+1 else 'Tail1':1.}
                k=max(0,min(7,(i//n)/sub-.5))
                j=int(k)
                return blend('Tail'+str(j+1),'Tail'+str(min(8,j+2)),k-j)
            return [tail(i)for i in range(len(verts))]
        if label=='09 Socks and toes':
            if part!='Hock':return rigid(('Foot' if part=='Paw pad' else 'Toe')+side)
            def foot(x,d,h):
                if h<770:return {'Hock'+side:1.}
                if h<811:return blend('Hock'+side,'Foot'+side,(h-781)/27)
                return blend('Foot'+side,'Toe'+side,(h-820)/17)
            return apply(foot)
        if label=='06 Ribbon':return rigid('Thigh.L')
        if label in ('06 Leg trim','06 Trouser legs'):
            def leg(x,d,h):
                if h<509:return blend('Hips','Thigh'+side,(h-450)/54)
                if h<666:return blend('Thigh'+side,'Shin'+side,(h-599)/66)
                return blend('Shin'+side,'Hock'+side,(h-688)/29)
            return apply(leg)
        if label=='04 Obi and split streamers' and part in (
           'Paper silk','Silk reverse','Ink edging','Cyan halftone','Glint'):
            def obi(x,d,h):
                if h<485:return blend('Spine','Ribbon'+side,(h-405)/80)
                return blend('Ribbon'+side,'RibbonTip'+side,(h-496)/121)
            return apply(obi)
        if label=='07 After sundown':
            return rigid('Lantern')
        if label=='08 Paws':
            if part in ('Toe bean','Claw'):
                pads=[q for q in sections[0,label].objects if q.name.split('.')[0]==part]
                index=pads.index(ob)%4
            elif part!='Paw':
                return rigid('Hand'+side)
            else:
                index=None
            def finger(x,d,h):
                u,y,t=paw.local(x,d,h)
                if index is None and t<9:
                    return blend('Forearm'+side,'Hand'+side,(t+17)/26)
                j=index
                if j is None:
                    j=0 if u<min(-13.7,-14.5-.32*(t-12)) else 1 if u<-6.7 else 3 if u>6.7 else 2
                root,mid,tip=map(V,paw.JOINTS[j])
                axis=(tip-root).normalized()
                delta=(V((u,y,t))-root).dot(axis)
                digit='Digit'+str(j+1)+side
                if delta<7:return blend('Hand'+side,digit,(delta+2.2)/9.2)
                return blend(digit,'Pad'+str(j+1)+side,((V((u,y,t))-mid).dot(axis)+5.2)/10.4)
            return apply(finger)
        if label in ('02 Bell sleeves','06 Arcade controllers') or part in (
            'Balloon sleeve','Ribbed cuff','Fitted sleeve cap'):
            tag=('Arcade' if g==2 else 'Festival') if pose else ''
            arm,fore,hand=[k+tag+side for k in ('UpperArm','Forearm','Hand')]
            if part in ('Cuff pearl','Ribbed cuff','Lace','Lace binding','Ivory binding'):
                return rigid(fore)
            if pose and part not in ('Draped silk','Gathered sleeve','Lining','Brocade','Gripping paw'):
                return rigid(hand)
            origin=bones[arm][1]
            elbow=bones[arm][2]
            wrist=bones[fore][2]
            axis=((elbow-origin).normalized()+(wrist-elbow).normalized()).normalized()
            foreaxis=(wrist-elbow).normalized()
            def sleeve(p):
                if part=='Gripping paw':
                    return blend(fore,hand,((p-wrist).dot(foreaxis)/S+14)/16)
                root=(p-origin).dot((elbow-origin).normalized())/S
                if root<23:
                    return blend('Shoulder'+side,arm,(root+11)/34)
                return blend(arm,fore,((p-elbow).dot(axis)/S+32)/64)
            return [sleeve(v.co)for v in verts]
        if label in ('04 Cargo trousers','05 Utility belt'):return rigid('Hips')
        def torso(x,d,h):
            if h<380:return blend('Chest','Spine',(h-320)/60)
            return blend('Spine','Hips',(h-383)/43)
        return apply(torso)

    skin={ob:paint(ob)for ob in groups}
    for ob,rows in skin.items():
        for row in rows:
            assert row.keys()<=bones.keys() and abs(sum(row.values())-1)<.0001,ob.name
    return skin
