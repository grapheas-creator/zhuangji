"""Editable expression targets in drawing coordinates. The cornea stays round
under moving lids. Mouth shapes share a lip contour, tongue and upper fangs.
"""
from math import pi, sin, cos, exp
from sculpt import S, SIDES, V, section, sections, patch, tint, limit, stroke

targets = {}
LABELS = ('Blink.L','Blink.R','Smile','Ah','Oh','Pout','BrowUp','BrowSad','Look.L','Look.R','Wide','Worried')


def base(ob):
    return [V((v.co.x/S, v.co.y/S, 844-v.co.z/S)) for v in ob.data.vertices]


def key(ob, name, points, source=None):
    if source is None:
        source=base(ob)
    assert name in LABELS and len(source)==len(points)==len(ob.data.vertices)
    targets.setdefault(ob,{})[name]=[V(q)-p for p,q in zip(source,points)]


def sculpt(plane,paint,upper,lower):
    def project(p,x,z,offset=0):
        return plane(x,z,plane(p.x,p.z,0)[1]-p.y+offset)

    def edge(x):
        u=limit((abs(x)-10.6)/31.4)
        a,b=upper(u),lower(u)
        # The two lashes meet on a shallow arc. Keep the outer flick.
        mid=a+(b-a)*(.41+.08*cos(2*pi*u))
        return a,b,mid

    section(0,'02 Eye paint and lashes')
    for ob in list(sections[0,'02 Eye paint and lashes'].objects):
        part=ob.name.split('.')[0]
        ps=base(ob)
        side=1 if ps[0].x>0 else -1
        blink='Blink.L' if side>0 else 'Blink.R'
        if part=='Eyebrow':
            key(ob,'BrowUp',[project(p,p.x,p.z-4.1) for p in ps],ps)
            key(ob,'BrowSad',[project(p,p.x,p.z+(abs(p.x)-25)*.39+2) for p in ps],ps)
        elif part in ('Liner','Vermilion liner','Outer lash','Eye corner','Soft lower lash'):
            def meet(p):
                a,b,m=edge(p.x)
                if part in ('Liner','Vermilion liner','Outer lash'):
                    return project(p,p.x,p.z+m-a,1.95)
                if part=='Eye corner':
                    return project(p,p.x,m+(p.z-a)*.045,1.64)
                return project(p,p.x,p.z+m-b,.43)
            key(ob,blink,[meet(p) for p in ps],ps)
        elif part=='Blush':
            key(ob,'Smile',[project(p,p.x+side*.23,p.z-1.54,.32) for p in ps],ps)
        else:
            # Recess the eye a fraction when the lids meet. Catchlights and
            # pupils keep their width and height throughout the blink.
            key(ob,blink,[(p.x,p.y+1.83,p.z) for p in ps],ps)
            if part!='Porcelain sclera':
                for d,k in ((1,'Look.L'),(-1,'Look.R')):
                    def gaze(p):
                        x=p.x+d*2.28
                        a,b,_=edge(x)
                        z=min(b-.18,max(a+.23,p.z))
                        return project(p,x,z)
                    key(ob,k,[gaze(p) for p in ps],ps)

    # Widen the centre while softening the sharp outer liner. Worry
    # raises the inner edge. Move highlights along with the irises.
    def expression(ob,side,ps):
        name=ob.name.split('.')[0]
        if name=='Blush':return
        def wide(p):
            inner,outer,_=edge(p.x)
            xx=abs(p.x)
            w=sin(pi*limit((xx-10.2)/32))
            if name in ('Liner','Vermilion liner','Outer lash','Eye corner','Porcelain sclera',
                        'Upper lid','Lower lid','Soft lower lash'):
                t=limit((p.z-inner)/max(.01,outer-inner))
                if name in ('Lower lid','Soft lower lash'):t=1.
                if name in ('Upper lid','Liner','Vermilion liner','Outer lash'):t=0.
                h=p.z+w*(-5.95+7.96*t)+.157*(xx-23.37)
                return project(p,p.x,h)
            if name=='Eyebrow':return project(p,p.x,p.z-2.21*w)
            return project(p,side*(.83*(xx-23.37)+23.37),222.24+.872*(p.z-223.51))
        def worry(p):
            x=abs(p.x)
            if name in ('Eyebrow','Liner','Vermilion liner','Outer lash','Eye corner','Porcelain sclera',
                         'Upper lid','Lower lid','Soft lower lash'):
                influence=.5 if name=='Eyebrow' else 1
                z=p.z+(.414*(x-23.31)+1.92)*influence
            else:
                # Clip against the new lids, but keep the pupil vertical.
                a,b,_=edge(x)
                z=min(b-.13,max(a+.18,p.z+1.77-.414*(x-23.31)-1.92))+.414*(x-23.31)+1.92
            return project(p,p.x,z)
        key(ob,'Wide',[wide(p) for p in ps],ps)
        key(ob,'Worried',[worry(p) for p in ps],ps)

    for side in SIDES:
        k='Blink.L' if side>0 else 'Blink.R'
        for bottom in (False,True):
            # Start just inside the lash. At contact the rims overlap by a
            # fraction of a grid unit, including at shallow viewing angles.
            rows,closed,colors=[],[],[]
            for i in range(6):
                v=i/5
                row=[]
                for j in range(35):
                    u=j/34
                    x=side*(9.01+34.34*u)
                    a,b,mid=edge(x)
                    outer=b if bottom else a
                    sign=-1 if bottom else 1
                    outer-=sign*1.42
                    end=outer+(mid+.34*sign-outer)*v
                    rest=outer+sign*(1.37+.11*v)
                    off=2.95 if bottom else 3.19
                    row.append(plane(x,rest,off))
                    # Roll the edge back into the cheek. A flat sheet would
                    # expose a white crescent when looking across the face.
                    depth=.03 if i==0 else off+.15*v
                    point=plane(x,end,depth)
                    closed.append(point)
                    color=paint(point,u,v)
                    colors.append(tint(color,'b95143',(.04 if bottom else .21)*sin(pi*u)*v**2))
                rows.append(row)
            def shade(p,u,v):
                return colors[round(34*u)+35*round(v*5)]
            lid=patch('Lower lid' if bottom else 'Upper lid',shade,rows,
                      finish='Ink',flip=(side<0)^bottom)
            key(lid,k,closed)

    for ob in list(sections[0,'02 Eye paint and lashes'].objects):
        ps=base(ob)
        expression(ob,1 if ps[0].x>0 else -1,ps)

    # The fine mouth line already follows the muzzle in the rest sculpt.
    # Use the same coordinates to open the lips and reveal the inside.
    section(0,'03 Whiskers and whisker pads')
    def lip(x,w,top,curve):
        return top+curve*abs(sin(pi*x/w))
    def shape(u,v,k):
        w,h,top,curl={
            'Basis':(6.11,.09,246.33,1.51),
            'Ah':(9.41,10.71,243.78,1.03),
            'Oh':(4.31,7.93,245.59,.21),
            'Smile':(9.42,.13,246.17,1.53),
            'Pout':(4.94,.16,246.3,.31)
        }[k]
        arch=abs(u)**2.36*(-2.16 if k=='Smile' else 2.24 if k=='Pout' else 0)
        base_z=lip(u*w,w,top,curl)+arch
        end_z=top+h*max(0,1-u*u)**.72+arch
        if k in ('Basis','Smile','Pout'):
            end_z=base_z+h
        return u*w,base_z+(end_z-base_z)*v
    for ob in list(sections[0,'03 Whiskers and whisker pads'].objects):
        if ob.name.split('.')[0]!='Smile':continue
        ps=base(ob)
        for k in ('Ah','Oh','Smile','Pout'):
            def point(p):
                u=p.x/6.14
                x,h=shape(u,0,k)
                shift=p.z-(246.36+1.51*abs(sin(pi*u)))
                f=1.35 if k in ('Ah','Oh') else .21
                return project(p,x,h+shift,f)
            key(ob,k,[point(p) for p in ps],ps)

    def mouth(name,ink,grid,depth):
        def at(u,v,k):
            x,t=shape(u,v,k)
            off=depth if k in ('Ah','Oh') else .36
            if name=='Fang' and k=='Oh':off=.14
            return plane(x,t,off)
        ob=patch(name,ink,[[at(u,v,'Basis') for u,v in row] for row in grid],finish='Ink')
        for k in ('Ah','Oh','Smile','Pout'):
            key(ob,k,[at(u,v,k) for row in grid for u,v in row])

    mouth('Inner lip',lambda p,u,v:tint('642337','b84554',v**1.8),
          [[(j/14,i/7) for j in range(-14,15)]for i in range(8)],1.12)
    mouth('Tongue pad',lambda p,u,v:tint('ffab9b','e67783',v),
          [[(j*.081,.39+.4*(j/9)**2+(.59-.4*(j/9)**2)*i/5) for j in range(-9,10)]
           for i in range(6)],1.32)
    for s in SIDES:
        tri=[[(s*.37,.06),(s*.572,.04),(s*.784,.027)],
             [(s*.542,.36),(s*.573,.451),(s*.634,.35)]]
        mouth('Fang','fff7dd',tri if s>0 else [row[::-1] for row in tri],1.54)
    # A softly rounded chin under the lower lip, weighted below the nose.
    ob=sections[0,'01 Face and muzzle'].objects[0]
    ps=base(ob)
    for name,height in (('Ah',2.27),('Oh',1.68),('Smile',-.33)):
        def chin(p):
            f=limit((p.z-248)/10)*limit(-p.y/25)*exp(-(p.x/18)**2)
            return p.x,p.y+.41*f,p.z+height*f
        key(ob,name,[chin(p) for p in ps],ps)
